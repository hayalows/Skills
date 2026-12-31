// Normalize native CLI responses. A zero exit by itself does not prove a model turn.
// Provider metadata is observed, never inferred from requested model or effort.
const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const str = x => typeof x === 'string' && x.trim() ? x : null;
const sid = x => str(x) && x.length <= 256 && !/[\s\x00-\x1f]/.test(x) ? x : null;
const money = x => typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null;
const label = x => str(x) && x === x.trim() && x.length <= 256 && !/[\x00-\x1f\x7f]/.test(x) ? x : null;
// A session ID is evidence of a session, not the served model or reasoning effort.
// These are statements by the local CLI or configured bridge, not signed upstream attestations.
export function providerIdentityEvidence(platform, requestedModel, requestedEffort, result={}) {
  const source = platform === 'external' ? 'external-host-envelope'
    : platform === 'opencode' && (result.identityEvidenceSource==='opencode-session-export'||result.completionEvidence==='sanitized-session-export') ? 'opencode-session-export'
    : platform === 'gemini' ? 'gemini-init-envelope'
    : platform === 'claude' ? 'claude-result-envelope' : null;
  const value=(requested, raw, allowed)=>{
    const reported=allowed && source ? label(raw) : null;
    return {requested:label(requested),reported,source:reported?source:null,
      status:reported?(requested?(requested===reported?'match':'mismatch'):'reported'):(requested?'unknown':'not-requested')};
  };
  return {model:value(requestedModel,result.providerReportedModel,true),effort:value(requestedEffort,result.providerReportedEffort,platform==='external'||platform==='opencode'),
    independentlyAttested:false};
}
// On cancel/timeout a native CLI may already have emitted its ID. Extract only
// complete native envelope lines: never retain partial output, a claim inside the
// answer, a candidate verdict or a completion inference.
const openEventTypes=new Set(['session','step_start','step_finish','text','reasoning','tool_use','tool_result','error']);
const progressEvents={
  opencode:openEventTypes,
  codex:new Set(['thread.started','turn.started','turn.completed','turn.failed','item.started','item.updated','item.completed','error']),
  gemini:new Set(['init','message','tool_use','tool_result','result','error'])
};
export function validNativeProgress(platform,p){
  return p?.source==='local-cli-observation'&&Object.hasOwn(progressEvents,platform)&&progressEvents[platform].has(p.lastEvent)&&
    Number.isSafeInteger(p.eventCount)&&p.eventCount>0&&p.eventCount<=4194304&&
    Number.isSafeInteger(p.observedAtMs)&&p.observedAtMs>0;
}
// Receives complete native JSONL lines only. No prompt, reply, tool arguments
// or speculative model identity crosses this boundary. A charge on an
// interrupted session is only a lower bound, never a completed total.
export function nativeObservationTracker(platform){
  let id=null,invalid=false,lower=null,unkeyed=0,keyed=0,progress=null;
  const charges=new Map();
  const observe=line=>{
    if(invalid||!line.trim()||!['codex','gemini','opencode'].includes(platform))return;
    let e;try{e=JSON.parse(line);}catch{invalid=true;return;}
    if(!obj(e)){invalid=true;return;}
    if(platform==='opencode'&&!openEventTypes.has(e.type))return;
    if(platform==='opencode'&&e.sessionID!=null&&e.part?.sessionID!=null&&e.sessionID!==e.part.sessionID){invalid=true;return;}
    const candidate=platform==='codex'?(e.type==='thread.started'?e.thread_id:undefined):
      platform==='gemini'?(e.type==='init'?e.session_id:undefined):e.sessionID??e.part?.sessionID;
    if(candidate!==undefined){
      if(!sid(candidate)||(id&&id!==candidate)){invalid=true;return;}
      id=candidate;
    }
    // Retain only a known event label, not tool names, arguments, output,
    // reasoning, token contents or any claim of substantive completion.
    if(id&&progressEvents[platform]?.has(e.type))progress={source:'local-cli-observation',lastEvent:e.type,
      eventCount:Math.min(4194304,(progress?.eventCount??0)+1),observedAtMs:Date.now()};
    if(candidate===undefined)return;
    if(platform!=='opencode'||e.type!=='step_finish'||money(e.part?.cost)===null)return;
    const cost=e.part.cost,key=sid(e.part.id);
    // One occurrence per part, never count a replay twice. Conflicting
    // observations bound the same step by their maximum, not their sum.
    if(key){const old=charges.get(key)??0;charges.set(key,Math.max(old,cost));
      keyed=Math.min(Number.MAX_VALUE,keyed+Math.max(0,cost-old));}
    else unkeyed=Math.max(unkeyed,cost);
    lower=Math.max(keyed,unkeyed);
  };
  const snapshot=()=>({sessionId:invalid?null:id,observedCostLowerBoundUsd:invalid?null:lower,
    observationStatus:invalid?'ambiguous':'observed'});
  return {observe,snapshot,progressSnapshot:()=>invalid||!progress?null:{...progress}};
}
export function interruptedSessionId(platform,stdout) {
  const tracker=nativeObservationTracker(platform),lines=stdout.split(/\r?\n/);lines.pop();
  for(const line of lines)tracker.observe(line);
  return tracker.snapshot().sessionId;
}
const textTail = x => String(x || '').slice(-12000);
const knownTerminal = /model_not_found|model_not_in_accessible_catalog|model unavailable|model not found|not supported when using|authentication required|not logged in|invalid_api_key|insufficient_quota/i;
function detail(x) {
  if (typeof x === 'string') {
    try { const j = JSON.parse(x); if (obj(j)) return detail(j); } catch {}
    return x;
  }
  if (!obj(x)) return '';
  return [str(x.code),str(x.subreason),str(x.message),x.error && detail(x.error)].filter(Boolean).join(': ');
}
// A quota failure is terminal for this automatic run, but not proof that no
// model or tool work occurred. Match only native error envelopes or failed CLI
// diagnostics, never ordinary assistant messages or a generic transient 429.
const quotaCode=/^(?:insufficient_quota|usage_limit_reached|usage_limit_exceeded)$/i;
const quotaMessage=/^(?:Error:\s*)?you(?:['’]ve| have) hit your usage limit\b/i;
function quotaDetail(value,depth=0){
  if(depth>6)return false;
  if(typeof value==='string'){
    const v=value.trim();if(quotaCode.test(v)||quotaMessage.test(v))return true;
    try{return quotaDetail(JSON.parse(v),depth+1);}catch{return false;}
  }
  if(!obj(value))return false;
  return [value.code,value.subreason,value.type].some(v=>typeof v==='string'&&quotaCode.test(v))||quotaDetail(value.message,depth+1)||quotaDetail(value.error,depth+1);
}
function codexUsageLimited(stdout,stderr,exit){
  if(exit!==0&&String(stderr||'').split(/\r?\n/).some(v=>quotaDetail(v)))return true;
  // Scan complete structured errors even if an unrelated malformed event would
  // otherwise obscure the diagnostic. No raw diagnostic leaves this classifier.
  for(const line of stdout.split(/\r?\n/))try{
    const e=JSON.parse(line);
    if(obj(e)&&['error','turn.failed'].includes(e.type)&&(quotaDetail(e.error)||quotaDetail(e.message)||(typeof e.code==='string'&&quotaCode.test(e.code))))return true;
  }catch{/* malformed data is not quota evidence */}
  return false;
}
// The verified native Windows CLI emits this non-fatal configuration notice
// as an error item before its first turn. Do not generalize that exception to
// other settings (especially authorization/sandbox), other warning text, or
// errors encountered during a task; the warning includes a private local path.
const knownCodexStartupWarning=/^Codex is ignoring 1 unrecognized configuration setting\. Check for typos or deprecated settings\.\r?\n {2}user \([^\r\n\x00-\x1f()]{1,1024}[\\/]\.codex[\\/]config\.toml\): `computer_use\.windows\.always_allowed_app_ids` is ignored\.$/;
const codexStartupWarning=e=>e.type==='item.completed'&&e.item?.type==='error'&&sid(e.item.id)&&Object.keys(e.item).every(k=>['id','type','message','severity'].includes(k))&&
  typeof e.item.message==='string'&&knownCodexStartupWarning.test(e.item.message)&&(e.item.severity==null||['warning','warn','error','info'].includes(String(e.item.severity).toLowerCase()));
// Only a typed structured admission refusal before any turn started proves a
// Codex attempt was not executed; a later quoted error string never does.
const codexAdmissionCode=/^(?:model_not_found|model_not_in_accessible_catalog|invalid_api_key|authentication_required|not_logged_in)$/i;
function codexAdmissionRefusal(v,depth=0){
  if(depth>6)return false;
  if(typeof v==='string'){try{return codexAdmissionRefusal(JSON.parse(v),depth+1);}catch{return false;}}
  if(!obj(v))return false;
  return (typeof v.code==='string'&&codexAdmissionCode.test(v.code))||codexAdmissionRefusal(v.error,depth+1)||codexAdmissionRefusal(v.message,depth+1);
}
export function parseWorkerOutput(platform, stdout, stderr, exit) {
  // Failure does not establish absence of side effects. Only an explicit,
  // initial admission rejection may establish a known non-execution.
  let executed=false, admissionRejected=false, malformed=false, ambiguousId=false,startupWarnings=0;
  const rejection=s=>{if(knownTerminal.test(s||'')&&!executed)admissionRejected=true;};
  let incompleteNative=null; let id=null, text='', cost=null, reportedModel=null, reportedEffort=null, error=null, complete=false, terminal=false;
  let observedCostLowerBoundUsd=null,costEvidence=null,costDiscrepancy=null,openCodeStreamCost=null,openCodeFinalMessageId=null;
  const warn = s => { error ||= String(s || 'Provider failure').slice(0,400); };
  const takeId = s => { if(s==null)return;const v=sid(s); if(!v || (id&&v!==id)){ambiguousId=true;warn('Invalid or inconsistent session identifiers in provider response');} else id=v; };
  const lines = () => stdout.split(/\r?\n/).filter(x=>x.trim()).map(line=>{
    const e=JSON.parse(line); if(!obj(e)) throw new Error('Expected JSON event');return e;
  });
  try {
    if(platform === 'codex'){
      let start=false, active=false,hadTurn=false;
      for(const e of lines()){
        if(e.type==='thread.started'){if(start||!sid(e.thread_id))warn('Invalid or repeated Codex thread start');takeId(e.thread_id);start=true;}
        if(e.type==='turn.started'){if(!start||active)warn('Unexpected Codex turn start');hadTurn=true;executed=true;active=true;complete=false;text='';}
        if(e.type==='turn.failed'){const s=detail(e.error)||'Codex turn failed';if(!hadTurn&&!executed&&codexAdmissionRefusal(e.error))admissionRejected=true;warn(s);}
        if(e.type==='error') {
          const s=detail(e.error)||detail(e.message);
          if(knownTerminal.test(s)) {if(!hadTurn&&!executed&&(codexAdmissionRefusal(e.error)||codexAdmissionRefusal(e.message)||codexAdmissionRefusal(e)))admissionRejected=true;warn(s);terminal=true;}
          // Some native builds report a reconnect notice on this channel before
          // recovering. A later complete turn can resolve that specific notice,
          // never an arbitrary fatal stream error.
          else if(!/^reconnecting(?:\s|\.|…|$)/i.test(s))warn(s||'Codex stream error');
        }
        if(typeof e.type==='string' && e.type.startsWith('item.')){
          if(start&&id&&!hadTurn&&codexStartupWarning(e)&&startupWarnings<10000){startupWarnings++;continue;}
          executed=true;
          if(e.item?.type==='error')warn('Codex reported an unrecognized error item');
          if(!active)warn('Codex item outside an active turn');
        }
        // Older CLI versions omit phase. Newer versions distinguish interim
        // commentary from a final answer: commentary must not authorize a verdict.
        if(e.type==='item.completed' && e.item?.type==='agent_message' && (e.item.phase==null||e.item.phase==='final_answer') && str(e.item.text)) text=e.item.text;
        if(e.type==='turn.completed'){if(!active)warn('Unexpected Codex turn completion');complete=active;active=false;executed=true;}
      }
      complete = complete && start && !!text;
    } else if(platform==='opencode'){
      let seenTerminal=false, lastMessage=null, starts=0, nonStopTerminal=false, sum=0, costSteps=0, steps=0, finalMessage=null;
      const charged=new Map(),messages=new Map();
      let anyMessageId=false,finalBound=false,textEvents=0;
      let keyedLower=0,unkeyedLower=0,observedCharge=false,unbound=false;
      for(const e of lines()){
        if(!openEventTypes.has(e.type))continue;
        takeId(e.sessionID);takeId(e.part?.sessionID);
        if(e.type==='error'){const s=detail(e.error)||'OpenCode reported an error';rejection(s);warn(s);}
        if(['text','tool_use','step_finish','reasoning'].includes(e.type))executed=true;
        // Retried delivery of the identical step-finish record is harmless.
        // A different record reusing its ID is conflicting evidence, not a replay.
        if(e.type==='step_finish' && str(e.part?.id) && charged.has(e.part.id)){
          if(charged.get(e.part.id)!==JSON.stringify(e)){warn('Conflicting OpenCode step completion');costDiscrepancy='Conflicting streamed step charge records';}
          continue;
        }
        // tool-calls can legitimately be followed by another step. A terminal
        // stop, length or failure cannot be rewritten by a later text or restart.
        if((seenTerminal||nonStopTerminal)&&['step_start','step_finish','text','reasoning','tool_use','tool_result'].includes(e.type)){
          warn('OpenCode semantic event after terminal completion');continue;
        }
        if(['step_start','text','reasoning','tool_use','tool_result','step_finish'].includes(e.type)){
          if(e.part?.messageID!=null){
            anyMessageId=true;
            if(!sid(e.part.messageID))warn('Invalid OpenCode message identifier');
            else if(!messages.has(e.part.messageID))messages.set(e.part.messageID,0);
          }
          if(['text','step_finish'].includes(e.type)&&!sid(e.sessionID??e.part?.sessionID))warn('Unbound OpenCode semantic event');
        }
        if(e.type==='step_start'){starts++;finalMessage=null;text='';lastMessage=null;}
        if(e.type==='text' && str(e.part?.text)){textEvents++;text=e.part.text;lastMessage=sid(e.part.messageID);}
        if(e.type==='step_finish'){
          const p=e.part||{}, key=str(p.id), message=sid(p.messageID), charge=money(p.cost);
          if(key)charged.set(key,JSON.stringify(e));
          steps++;
          // Unique step IDs give a defensible partial charge floor. Unkeyed
          // deliveries may be duplicates; their maximum can establish a floor,
          // but not an additive total or complete message coverage.
          if(!key||!message)unbound=true;
          if(charge!==null){
            observedCharge=true;sum+=charge;costSteps++;
            if(key){keyedLower=Math.min(Number.MAX_VALUE,keyedLower+charge);
              if(message)messages.set(message,Math.min(Number.MAX_VALUE,messages.get(message)+charge));}
            else unkeyedLower=Math.max(unkeyedLower,charge);
          }
          seenTerminal=p.reason==='stop'; nonStopTerminal=['length','error','content-filter'].includes(p.reason); finalMessage=message;
          if(seenTerminal){
            // A terminal step may certify only the current step's observed
            // assistant message, never text from a prior tool-call turn.
            finalBound=anyMessageId?!!finalMessage&&lastMessage===finalMessage:starts===1&&steps===1&&textEvents===1;
            if(!finalBound)warn('OpenCode final text is not bound to its terminal step');
          }else {text='';lastMessage=null;}
        }
      }
      complete=seenTerminal && finalBound && !!str(text);
      if(!error && !seenTerminal && !nonStopTerminal && exit===0 && str(text) && sid(lastMessage) && /^ses_[a-zA-Z0-9]+$/.test(id||''))incompleteNative={messageId:lastMessage};
      observedCostLowerBoundUsd=observedCharge?Math.max(keyedLower,unkeyedLower):null;
      if(incompleteNative||complete)openCodeStreamCost={messages:[...messages],unbound};
      if(complete)openCodeFinalMessageId=sid(finalMessage);
      // Partial steps are not a known total; callers use their reservation instead.
      if(!error && complete && !unbound && steps>0 && starts===steps && costSteps===steps)cost=money(sum);
      costEvidence=cost!==null?'opencode-complete-step-stream':'opencode-partial-step-stream';
    } else if(platform==='gemini'){
      let initialized=false, ended=false;
      for(const e of lines()){
        const semantic=['init','message','tool_use','tool_result','result'].includes(e.type);
        if((e.type==='message' && e.role==='assistant')||['tool_use','tool_result'].includes(e.type))executed=true;
        if(ended&&semantic){warn('Gemini semantic event after result completion');continue;}
        if(!initialized&&semantic&&e.type!=='init'){warn('Gemini event before session initialization');continue;}
        if(e.type==='init'){
          if(initialized||!sid(e.session_id)){warn('Invalid or repeated Gemini initialization');continue;}
          initialized=true;takeId(e.session_id);reportedModel=str(e.model);
        }
        if(e.type==='message' && e.role==='assistant' && typeof e.content==='string') text=e.delta ? text+e.content : e.content;
        if(e.type==='error' && e.severity!=='warning'){const s=detail(e.error)||detail(e.message)||'Gemini reported an error';rejection(s);warn(s);}
        if(e.type==='result'){ended=true;complete=e.status==='success';if(complete)executed=true; if(!complete)warn(detail(e.error)||'Gemini turn did not succeed');}
      }
      complete=complete && !!str(text);
    } else if(platform==='claude'){
      const e=JSON.parse(stdout);
      if(!obj(e))throw Error('Expected JSON result');
      takeId(e.session_id);text=str(e.result)||'';cost=money(e.total_cost_usd);
      if(e.type==='result' && e.is_error===true){warn(text||'Claude turn failed');}
      // Claude's result envelope may conceal earlier tool effects; do not infer
      // admission denial from natural-language errors in this final response.
      executed=!!id;
      complete=e.type==='result' && e.subtype==='success' && e.is_error===false && !!text;
      // modelUsage may include subagents/helper models. Never claim those are the primary model.
      reportedModel=str(e.model);
    } else if(platform==='external'){
      const e=JSON.parse(stdout); if(!obj(e))throw Error('Expected JSON result');
      // Legacy, operator-trusted bridges can signal file-only completion without
      // returning prose. Strict independent reviewers still need an actual verdict.
      takeId(e.sessionId);complete=e.ok===true;text=str(e.text)||'';cost=money(e.costUsd);
      if(e.costUsd!=null && cost===null)warn('Invalid reported cost');
      if(!complete){warn(detail(e.error)||'External worker reported failure');
        // A trusted bridge can explicitly attest that its failed request never
        // executed or had a known outcome; absence of that attestation is unknown.
        if(e.ok===false && e.outcomeUnknown===false && str(e.error))admissionRejected=true;}
      reportedModel=str(e.observedModel); reportedEffort=str(e.observedEffort);
    } else throw Error('Unknown adapter');
  }catch{malformed=true;warn('Invalid or truncated '+platform+' output');}
  if(exit!==0){warn(platform==='codex'&&startupWarnings>0?'Codex exited '+String(exit)+' after a recognized startup notice; completion unconfirmed':(stderr||'').trim().slice(-350)||platform+' exited '+String(exit));}
  if(!id || !complete) warn(platform+' response lacks a completed, identified turn');
  terminal=terminal || (!!error && knownTerminal.test(error));
  const providerFailureCategory=platform==='codex'&&error&&codexUsageLimited(stdout,stderr,exit)?'usage-limit':null;
  if(platform==='codex'&&error&&/insufficient_quota/i.test(error))admissionRejected=false;
  if(providerFailureCategory){
    error='Codex reports an account usage limit; wait or change authorized account settings before retrying.';
    terminal=true;admissionRejected=false;text='';
  }
  return {ok:!error,outcomeUnknown:!!error && (malformed || executed || !admissionRejected),sessionId:ambiguousId?null:id,costUsd:cost,costKnown:cost!==null,text:textTail(text),error,terminal,incompleteNative,providerReportedModel:label(reportedModel),providerReportedEffort:label(reportedEffort),observedCostLowerBoundUsd,costEvidence,costDiscrepancy,openCodeStreamCost,openCodeFinalMessageId,...(providerFailureCategory?{providerFailureCategory}:{}),...(startupWarnings?{startupWarnings}:{})};
}


// OpenCode v2 may omit the last step_finish from --format json even though the
// session completed. Its documented, sanitized export retains IDs, outcome,
// model and cost while redacting prompts, replies and tool arguments. Only use
// the text already observed for the exact same session + assistant message.
// https://github.com/anomalyco/opencode/issues/53207
export function confirmOpenCodeExport(known,stdout,exit){
  const alreadyComplete=known.ok===true&&!!sid(known.openCodeFinalMessageId);
  const target=alreadyComplete?known.openCodeFinalMessageId:known.incompleteNative?.messageId;
  // Optional metadata lookup failure must not erase a valid stream result.
  // Contradictory, positively bound terminal evidence is a different case.
  const failed=(status='unavailable')=>alreadyComplete?{...known,metadataReadbackStatus:status}
    :({...known,ok:false,outcomeUnknown:true,metadataReadbackStatus:status,error:'OpenCode completion could not be confirmed from its sanitized session record'});
  try {
    if(exit!==0||!target||!known.sessionId||!known.text)return failed();
    const data=JSON.parse(stdout);
    if(data?.info?.id!==known.sessionId || !Array.isArray(data.messages))return failed('unbound');
    const relevant=data.messages.filter(m=>['assistant','user','synthetic'].includes(m?.type));
    const assistant=relevant.filter(m=>m.type==='assistant'),final=relevant.at(-1);
    if(final?.type!=='assistant'||final.id!==target||new Set(assistant.map(m=>m.id)).size!==assistant.length||
        assistant.some(m=>m.sessionID!=null&&m.sessionID!==known.sessionId))return failed('unbound');
    if(final.finish!=='stop'||final.error){
      if(alreadyComplete&&(final.error||str(final.finish)))return {...known,ok:false,outcomeUnknown:true,terminal:true,
        metadataReadbackStatus:'contradictory',error:'OpenCode terminal stream and exact-session export disagree'};
      return failed('unconfirmed');
    }
    if(!Array.isArray(final.content)||!final.content.some(p=>p?.type==='text'))return failed();
    const sum=assistant.every(m=>money(m.cost)!==null)?money(assistant.reduce((a,m)=>a+m.cost,0)):null;
    const stream=known.openCodeStreamCost,byId=new Map(assistant.map(m=>[m.id,m]));
    const below=(actual,floor)=>actual<floor&&floor-actual>Math.max(1e-12,Math.abs(floor)*Number.EPSILON*16);
    let covered=!!stream&&!stream.unbound&&sum!==null&&assistant.every(m=>sid(m.id)),discrepancy=known.costDiscrepancy||null;
    if(sum!==null&&money(known.observedCostLowerBoundUsd)!==null&&below(sum,known.observedCostLowerBoundUsd)){
      discrepancy='Sanitized export total below observed streamed charge floor';
    }
    for(const [id,floor] of stream?.messages||[]){
      const amount=money(byId.get(id)?.cost);
      if(amount===null)covered=false;
      else if(below(amount,floor))discrepancy='Sanitized export message charge below observed streamed charge floor';
    }
    // Disjoint assistant messages contribute distinct cost. For the same message
    // take the larger observation, never add its stream and export charges.
    // An unbound streamed charge might overlap the export and is only a floor.
    const union=new Map(stream?.messages||[]);
    for(const m of assistant){const amount=money(m.cost);if(sid(m.id)&&amount!==null)union.set(m.id,Math.max(union.get(m.id)||0,amount));}
    const merged=[...union.values()].reduce((a,n)=>Math.min(Number.MAX_VALUE,a+n),0);
    const floor=Math.max(known.observedCostLowerBoundUsd||0,merged,sum||0);
    const anyCharge=known.observedCostLowerBoundUsd!=null||assistant.some(m=>money(m.cost)!==null);
    if(alreadyComplete&&known.costKnown&&sum!==null&&covered&&below(known.costUsd,sum)){
      discrepancy='Sanitized export total above complete streamed charge total';
    }
    // Missing cost in an optional readback cannot invalidate a full priced
    // stream. If we saw a greater partial charge, preserve it as a discrepancy.
    if(alreadyComplete&&known.costKnown&&below(known.costUsd,floor))discrepancy='Sanitized export evidence exceeds complete streamed charge';
    const preserveStream=alreadyComplete&&known.costKnown&&!covered&&!discrepancy;
    const costKnown=(covered||preserveStream)&&!discrepancy;
    const model=final.model;
    const name=m=>label(m?.providerID)&&label(m?.id)?label(m.providerID+'/'+m.id):null;
    // Only a typed, session-bound assistant envelope can report identity;
    // replies, user preferences, defaults and aggregate helper usage cannot.
    const variants=new Set(assistant.map(m=>label(m.model?.variant)).filter(Boolean));
    const models=new Set(assistant.map(m=>name(m.model)).filter(Boolean));
    const mixed=models.size>1, mixedVariant=variants.size>1;
    const pinnedConflict=(mixed&&known.requestedModel)||(mixedVariant&&known.requestedEffort);
    return {...known,ok:true,outcomeUnknown:false,error:null,incompleteNative:null,completionEvidence:alreadyComplete?'completed-step-stream':'sanitized-session-export',
      identityEvidenceSource:'opencode-session-export',metadataReadbackStatus:'matched',
      costUsd:preserveStream?known.costUsd:costKnown?sum:null,costKnown,costEvidence:preserveStream?known.costEvidence:costKnown?'opencode-sanitized-export-covered':'opencode-sanitized-export-incomplete',
      costDiscrepancy:discrepancy,streamCostLowerBoundUsd:known.observedCostLowerBoundUsd,observedCostLowerBoundUsd:anyCharge?(costKnown?Math.min(floor,preserveStream?known.costUsd:sum):floor):null,
      openCodeStreamCost:null,providerReportedModel:mixed?null:name(model),
      providerReportedEffort:mixed||mixedVariant?null:label(model?.variant),
      ...(mixed||mixedVariant?{metadataReadbackStatus:'mixed-identity'}:{}),
      ...(pinnedConflict?{ok:false,terminal:true,outcomeUnknown:true,error:'OpenCode reported mixed identities for a pinned request'}:{})};
  }catch{return failed();}
}

