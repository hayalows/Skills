// Normalize native CLI responses. A zero exit by itself does not prove a model turn.
// Provider metadata is observed, never inferred from requested model or effort.
const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const str = x => typeof x === 'string' && x.trim() ? x : null;
const sid = x => str(x) && x.length <= 256 && !/[\s\x00-\x1f]/.test(x) ? x : null;
const money = x => typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null;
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
  const warn = s => { error ||= String(s || 'Provider failure').slice(0,400); };
  const takeId = s => { const v=sid(s); if(!v) return; if(id && v!==id) warn('Inconsistent session identifiers in provider response'); else id=v; };
  const lines = () => stdout.split(/\r?\n/).filter(x=>x.trim()).map(line=>{
    const e=JSON.parse(line); if(!obj(e)) throw new Error('Expected JSON event');return e;
  });
  try {
    if(platform === 'codex'){
      let start=false;
      for(const e of lines()){
        if(e.type==='thread.started'){takeId(e.thread_id);start=true;}
        if(e.type==='turn.started'){complete=false;text='';}
        if(e.type==='turn.failed'){const s=detail(e.error)||'Codex turn failed'; rejection(s);warn(s);}
        if(e.type==='error') {const s=detail(e.error)||detail(e.message); if(knownTerminal.test(s)) {rejection(s);warn(s); terminal=true;} }
        if(typeof e.type==='string' && e.type.startsWith('item.'))executed=true;
        if(e.type==='item.completed' && e.item?.type==='agent_message' && str(e.item.text)) text=e.item.text;
        if(e.type==='turn.completed'){complete=true;executed=true;}
      }
      complete = complete && start && !!text;
    } else if(platform==='opencode'){
      let seenTerminal=false, lastMessage=null, starts=0, nonStopTerminal=false, sum=0, costSteps=0, steps=0, finalMessage=null;
      const charged=new Set(); const spoken=new Map();
      for(const e of lines()){
        takeId(e.sessionID || e.part?.sessionID);
        if(e.type==='error'){const s=detail(e.error)||'OpenCode reported an error';rejection(s);warn(s);}
        if(['text','tool_use','step_finish','reasoning'].includes(e.type))executed=true;
        if(e.type==='step_start'){seenTerminal=false;nonStopTerminal=false;starts++;}
        if(e.type==='text' && str(e.part?.text)){text=e.part.text;lastMessage=e.part.messageID; if(e.part.messageID) spoken.set(e.part.messageID,e.part.text);}
        if(e.type==='step_finish'){
          const p=e.part||{}, key=str(p.id);
          if(key && charged.has(key))continue; if(key)charged.add(key);
          steps++; if(money(p.cost)!==null){sum+=p.cost;costSteps++;}
          seenTerminal=p.reason==='stop'; nonStopTerminal=['length','error','content-filter'].includes(p.reason); finalMessage=p.messageID||null;
        }
      }
      if(finalMessage) text=spoken.get(finalMessage)||'';
      complete=seenTerminal && !!str(text);
      if(!error && !seenTerminal && !nonStopTerminal && exit===0 && str(text) && sid(lastMessage) && /^ses_[a-zA-Z0-9]+$/.test(id||''))incompleteNative={messageId:lastMessage};
      // Partial steps are not a known total; callers use their reservation instead.
      if(complete && steps>0 && starts===steps && costSteps===steps)cost=money(sum);
    } else if(platform==='gemini'){
      for(const e of lines()){
        if(e.type==='init'){takeId(e.session_id);reportedModel=str(e.model);}
        if((e.type==='message' && e.role==='assistant')||['tool_use','tool_result'].includes(e.type))executed=true;
        if(e.type==='message' && e.role==='assistant' && typeof e.content==='string') text=e.delta ? text+e.content : e.content;
        if(e.type==='error' && e.severity!=='warning'){const s=detail(e.error)||detail(e.message)||'Gemini reported an error';rejection(s);warn(s);}
        if(e.type==='result'){complete=e.status==='success';if(complete)executed=true; if(!complete)warn(detail(e.error)||'Gemini turn did not succeed');}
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
  return {ok:!error,outcomeUnknown:!!error && (malformed || executed || !admissionRejected),sessionId:id,costUsd:cost,costKnown:cost!==null,text:textTail(text),error,terminal,incompleteNative,providerReportedModel:reportedModel,providerReportedEffort:reportedEffort};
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
    const model=final.model;
    return {...known,ok:true,outcomeUnknown:false,error:null,incompleteNative:null,completionEvidence:'sanitized-session-export',
      costUsd:sum,costKnown:sum!==null,providerReportedModel:str(model?.providerID)&&str(model?.id)?model.providerID+'/'+model.id:null,
      providerReportedEffort:str(model?.variant)};
  }catch{return failed();}
}

