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
    : platform === 'opencode' && result.completionEvidence==='sanitized-session-export' ? 'opencode-session-export'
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
// answer, a candidate verdict, billing or a completion inference.
export function interruptedSessionId(platform,stdout) {
  if(!['codex','gemini','opencode'].includes(platform))return null;
  const lines=stdout.split(/\r?\n/);lines.pop();
  let id=null;
  for(const line of lines){ if(!line.trim())continue;
    let e;try{e=JSON.parse(line);}catch{return null;}
    if(!obj(e))return null;
    if(platform==='opencode'&&e.sessionID!=null&&e.part?.sessionID!=null&&e.sessionID!==e.part.sessionID)return null;
    const candidate=platform==='codex'?(e.type==='thread.started'?e.thread_id:undefined):
      platform==='gemini'?(e.type==='init'?e.session_id:undefined):e.sessionID??e.part?.sessionID;
    if(candidate===undefined)continue;
    if(!sid(candidate)||(id&&id!==candidate))return null;
    id=candidate;
  }
  return id;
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
export function parseWorkerOutput(platform, stdout, stderr, exit) {
  // Failure does not establish absence of side effects. Only an explicit,
  // initial admission rejection may establish a known non-execution.
  let executed=false, admissionRejected=false, malformed=false;
  const rejection=s=>{if(knownTerminal.test(s||'')&&!executed)admissionRejected=true;};
  let incompleteNative=null; let id=null, text='', cost=null, reportedModel=null, reportedEffort=null, error=null, complete=false, terminal=false;
  let observedCostLowerBoundUsd=null,costEvidence=null,costDiscrepancy=null,openCodeStreamCost=null;
  const warn = s => { error ||= String(s || 'Provider failure').slice(0,400); };
  const takeId = s => { const v=sid(s); if(!v) return; if(id && v!==id) warn('Inconsistent session identifiers in provider response'); else id=v; };
  const lines = () => stdout.split(/\r?\n/).filter(x=>x.trim()).map(line=>{
    const e=JSON.parse(line); if(!obj(e)) throw new Error('Expected JSON event');return e;
  });
  try {
    if(platform === 'codex'){
      let start=false, active=false;
      for(const e of lines()){
        if(e.type==='thread.started'){if(start||!sid(e.thread_id))warn('Invalid or repeated Codex thread start');takeId(e.thread_id);start=true;}
        if(e.type==='turn.started'){if(!start||active)warn('Unexpected Codex turn start');active=true;complete=false;text='';}
        if(e.type==='turn.failed'){const s=detail(e.error)||'Codex turn failed'; rejection(s);warn(s);}
        if(e.type==='error') {
          const s=detail(e.error)||detail(e.message);
          if(knownTerminal.test(s)) {rejection(s);warn(s);terminal=true;}
          // Some native builds report a reconnect notice on this channel before
          // recovering. A later complete turn can resolve that specific notice,
          // never an arbitrary fatal stream error.
          else if(!/^reconnecting(?:\s|\.|…|$)/i.test(s))warn(s||'Codex stream error');
        }
        if(typeof e.type==='string' && e.type.startsWith('item.')){executed=true;if(!active)warn('Codex item outside an active turn');}
        // Older CLI versions omit phase. Newer versions distinguish interim
        // commentary from a final answer: commentary must not authorize a verdict.
        if(e.type==='item.completed' && e.item?.type==='agent_message' && (e.item.phase==null||e.item.phase==='final_answer') && str(e.item.text)) text=e.item.text;
        if(e.type==='turn.completed'){if(!active)warn('Unexpected Codex turn completion');complete=active;active=false;executed=true;}
      }
      complete = complete && start && !!text;
    } else if(platform==='opencode'){
      let seenTerminal=false, lastMessage=null, starts=0, nonStopTerminal=false, sum=0, costSteps=0, steps=0, finalMessage=null;
      const charged=new Map(); const spoken=new Map(),messages=new Map();
      let keyedLower=0,unkeyedLower=0,observedCharge=false,unbound=false;
      for(const e of lines()){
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
        if(['step_start','text','reasoning','tool_use','tool_result','step_finish'].includes(e.type)&&sid(e.part?.messageID)&&!messages.has(e.part.messageID))messages.set(e.part.messageID,0);
        if(e.type==='step_start'){starts++;finalMessage=null;text='';lastMessage=null;}
        if(e.type==='text' && str(e.part?.text)){text=e.part.text;lastMessage=e.part.messageID; if(e.part.messageID) spoken.set(e.part.messageID,e.part.text);}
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
          seenTerminal=p.reason==='stop'; nonStopTerminal=['length','error','content-filter'].includes(p.reason); finalMessage=p.messageID||null;
        }
      }
      if(finalMessage) text=spoken.get(finalMessage)||'';
      complete=seenTerminal && !!str(text);
      if(!error && !seenTerminal && !nonStopTerminal && exit===0 && str(text) && sid(lastMessage) && /^ses_[a-zA-Z0-9]+$/.test(id||''))incompleteNative={messageId:lastMessage};
      observedCostLowerBoundUsd=observedCharge?Math.max(keyedLower,unkeyedLower):null;
      if(incompleteNative)openCodeStreamCost={messages:[...messages],unbound};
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
  if(exit!==0){warn((stderr||'').trim().slice(-350)||platform+' exited '+String(exit));}
  if(!id || !complete) warn(platform+' response lacks a completed, identified turn');
  terminal=terminal || (!!error && knownTerminal.test(error));
  return {ok:!error,outcomeUnknown:!!error && (malformed || executed || !admissionRejected),sessionId:id,costUsd:cost,costKnown:cost!==null,text:textTail(text),error,terminal,incompleteNative,providerReportedModel:reportedModel,providerReportedEffort:reportedEffort,observedCostLowerBoundUsd,costEvidence,costDiscrepancy,openCodeStreamCost};
}


// OpenCode v2 may omit the last step_finish from --format json even though the
// session completed. Its documented, sanitized export retains IDs, outcome,
// model and cost while redacting prompts, replies and tool arguments. Only use
// the text already observed for the exact same session + assistant message.
// https://github.com/anomalyco/opencode/issues/53207
export function confirmOpenCodeExport(known,stdout,exit){
  const failed=()=>({...known,ok:false,outcomeUnknown:true,error:'OpenCode completion could not be confirmed from its sanitized session record'});
  try {
    if(exit!==0||!known.incompleteNative || !known.sessionId || !known.text)return failed();
    const data=JSON.parse(stdout);
    if(data?.info?.id!==known.sessionId || !Array.isArray(data.messages))return failed();
    const relevant=data.messages.filter(m=>['assistant','user','synthetic'].includes(m?.type));
    const assistant=relevant.filter(m=>m.type==='assistant'),final=relevant.at(-1);
    if(final?.type!=='assistant'||final.id!==known.incompleteNative.messageId||
       final.finish!=='stop'||final.error||new Set(assistant.map(m=>m.id)).size!==assistant.length)return failed();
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
    const costKnown=covered&&!discrepancy;
    const model=final.model;
    return {...known,ok:true,outcomeUnknown:false,error:null,incompleteNative:null,completionEvidence:'sanitized-session-export',
      costUsd:costKnown?sum:null,costKnown,costEvidence:costKnown?'opencode-sanitized-export-covered':'opencode-sanitized-export-incomplete',
      costDiscrepancy:discrepancy,streamCostLowerBoundUsd:known.observedCostLowerBoundUsd,observedCostLowerBoundUsd:anyCharge?floor:null,
      openCodeStreamCost:null,providerReportedModel:str(model?.providerID)&&str(model?.id)?model.providerID+'/'+model.id:null,
      providerReportedEffort:str(model?.variant)};
  }catch{return failed();}
}

