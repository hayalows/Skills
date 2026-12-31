// Trusted-operator CLI adapters. No agent-to-agent or cross-provider login required.
// Native CLI policy and authenticated service may impose additional limits.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { parseWorkerOutput, confirmOpenCodeExport, nativeObservationTracker } from './provider-output.mjs';
import { buildCodexDiagnostics,codexDiagnosticError } from './native-diagnostics.mjs';

const activeChildren=new Set(),activeFakeTokens=new Set();
export function registerChild(c){activeChildren.add(c);}
export function unregisterChild(c){activeChildren.delete(c);}
export function activeCount(){return activeChildren.size+activeFakeTokens.size;}
export function cancelAllActive(reason='cancelled',owner){
  let count=0;
  for(const c of activeChildren){if(owner && c.agoraOwner!==owner)continue;count++;c.agoraCancel?.(reason);}
  for(const t of activeFakeTokens){if(owner && t.owner!==owner)continue;count++;t.cancelled=true;t.reason=reason;}
  return count;
}
const failure=(error,extra={})=>({ok:false,sessionId:null,costUsd:null,costKnown:false,text:'',error,timedOut:false,cancelled:false,outcomeUnknown:false,...extra});
function preflightFailure(platform,error,extra={}){
  const r=failure(error,extra);if(platform!=='codex')return r;
  const d=buildCodexDiagnostics({result:r,processOutcome:'preflight-refused',closure:'not-started'});
  return {...r,error:codexDiagnosticError(d),nativeDiagnostics:d};
}
function killTree(c){
  try {
    if(process.platform==='win32' && c.pid){
      const tool=path.join(process.env.SystemRoot||'C:\\Windows','System32','taskkill.exe');
      execFileSync(tool,['/pid',String(c.pid),'/T','/F'],{stdio:'ignore',timeout:2500,windowsHide:true}); return;
    }
    if(c.pid)process.kill(-c.pid,'SIGKILL'); else c.kill('SIGKILL');
  }catch{try{c.kill('SIGKILL');}catch{}}
}
const packages={codex:['@openai/codex'],gemini:['@google/gemini-cli'],claude:['@anthropic-ai/claude-code'],opencode:['@opencode/cli','opencode-ai']};
const executable=p=>{try{fs.accessSync(p,fs.constants.X_OK);return path.isAbsolute(p)&&fs.statSync(p).isFile();}catch{return false;}};
function native(p){return !/\.(cmd|bat|ps1)$/i.test(p) && executable(p) && (process.platform!=='win32' || /\.exe$/i.test(p));}
export function resolveWorkerCommand(exe){
  if(native(exe))return {bin:exe,prefix:[]};
  if(process.platform!=='win32' || !/\.cmd$/i.test(exe)||!path.isAbsolute(exe))return null;
  // Only known npm packages. Never embed user goals/model names in CMD or invoke batch files.
  const name=path.basename(exe,'.cmd').toLowerCase(), choices=packages[name]; if(!choices)return null;
  for(const pkg of choices)try{
    const root=fs.realpathSync(path.join(path.dirname(exe),'node_modules',pkg));
    const manifest=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
    if(manifest.name!==pkg)return null;
    const rel=typeof manifest.bin==='string'?manifest.bin:manifest.bin?.[name];
    if(typeof rel!=='string'||path.isAbsolute(rel))return null;
    const target=fs.realpathSync(path.resolve(root,rel));
    if(!target.startsWith(root+path.sep) || !fs.statSync(target).isFile())return null;
    if(/\.(?:cjs|mjs|js)$/i.test(target))return {bin:process.execPath,prefix:[target]};
    if(/\.exe$/i.test(target))return {bin:target,prefix:[]};
  }catch{}
  return null;
}
function pathExe(name){
  const dirs=[...(process.env.PATH||'').split(path.delimiter)];
  if(process.platform==='win32'&&process.env.APPDATA)dirs.push(path.join(process.env.APPDATA,'npm'));
  for(const d of dirs.filter(path.isAbsolute))for(const suffix of process.platform==='win32'?['.exe','.cmd']:['']){
    const p=path.join(d,name+suffix); if(executable(p)&&resolveWorkerCommand(p))return p;
  }return null;
}
function providerExe(name){
  const override=process.env['AGORA_'+name.toUpperCase()+'_EXE'] || (name==='opencode' && process.env.OPENCODE_EXE);
  if(override)return native(override)?override:null; // invalid explicit override never falls through
  if(name==='codex'&&native(process.env.CODEX_APP_RUNTIME_CLI_PATH||''))return process.env.CODEX_APP_RUNTIME_CLI_PATH;
  if(name==='opencode'&&process.platform==='win32'&&process.env.APPDATA){
    const base=path.join(process.env.APPDATA,'rune-opencode.stable','cli');
    try{for(const d of fs.readdirSync(base).sort().reverse()){
      const p=path.join(base,d,'opencode-cli.exe');if(native(p))return p;
    }}catch{}
  }
  return pathExe(name)||(name==='opencode'?pathExe('opencode-cli'):null);
}
export function findOpencodeExe(){return providerExe('opencode');}
function probeVersion(exe){
  const cmd=resolveWorkerCommand(exe);if(!cmd)return null;
  try{return execFileSync(cmd.bin,[...cmd.prefix,'--version'],{stdio:['ignore','pipe','ignore'],encoding:'utf8',timeout:3000,maxBuffer:32768,windowsHide:true}).trim().split(/\r?\n/)[0]||null;}catch{return null;}
}
export const MAX_PROVIDER_BYTES=4*1024*1024;
function runProcess(platform,exe,args,{owner,cwd,timeoutMs,input,model,effort,parser,onObservation,onProgress}){
  const cmd=resolveWorkerCommand(exe);if(!cmd)return Promise.resolve(preflightFailure(platform,'Unsupported executable or Windows shim',{terminal:true}));
  if(!Number.isFinite(timeoutMs)||timeoutMs<=0||timeoutMs>2147483647)return Promise.resolve(preflightFailure(platform,'Invalid worker timeout',{terminal:true}));
  return new Promise(resolve=>{
    let child,launched=false,done=false,abort,killWait,timer,bytes=0,stopCause=null,captureLimited=false;
    const stdout=[],stderr=[];
    const tracker=!parser&&['opencode','codex','gemini'].includes(platform)?nativeObservationTracker(platform):null;
    const decoder=new StringDecoder('utf8');let pending='',last=null,lastProgress=0,lastProgressAt=0;
    const publishProgress=(force=false)=>{
      if(typeof onProgress!=='function')return;
      const p=tracker?.progressSnapshot();
      if(!p||p.eventCount===lastProgress||(!force&&lastProgress&&Date.now()-lastProgressAt<1000))return;
      onProgress(p);lastProgress=p.eventCount;lastProgressAt=Date.now();
    };
    const track=b=>{
      if(!tracker)return;
      pending+=decoder.write(b);const end=pending.lastIndexOf('\n');if(end<0)return;
      for(const line of pending.slice(0,end).split('\n'))tracker.observe(line);
      pending=pending.slice(end+1);
      const observation=tracker.snapshot();
      if(typeof onObservation==='function'&&(observation.sessionId||observation.observationStatus==='ambiguous')){
        const identityChanged=!last||last.sessionId!==observation.sessionId||last.observationStatus!==observation.observationStatus;
        // Every changed charge floor must be checkpointed before a hard kill can
        // erase it; stream size already bounds the number of observations.
        if(identityChanged||last.observedCostLowerBoundUsd!==observation.observedCostLowerBoundUsd){
          onObservation(observation);last=observation;
        }
      }
      // Throttle informational events independently of identity/charge evidence.
      publishProgress();
    };
    const finish=(r,transport={})=>{if(done)return;done=true;clearTimeout(timer);clearTimeout(killWait);if(child)unregisterChild(child);
      if(stopCause!=='observation-failed')try{publishProgress(true);}catch{
        stopCause='observation-failed';
        r={...r,ok:false,terminal:true,outcomeUnknown:launched||!!child?.pid,error:'Could not checkpoint native session progress',text:''};
      }
      if(platform==='codex'){
        let d=null;
        try{d=buildCodexDiagnostics({result:r,launchObserved:launched,stdout:Buffer.concat(stdout),stderr:Buffer.concat(stderr),
          observation:tracker?.snapshot(),stopCause,captureLimited,...transport});}catch{/* optional diagnostic cannot change execution evidence */}
        r={...r,...(!r.ok?{error:codexDiagnosticError(d),text:''}:{}),...(d?{nativeDiagnostics:d}:{})};
      }
      // Closing the direct client (even after a process-group kill) is not
      // proof that escaped descendants or remote provider writers stopped.
      const timeoutTransport=r.timedOut?{clientClosure:transport.closure==='closed'?'closed':'unconfirmed',
        phase:parser?'completion-readback':'worker',writerFence:'unproven'}:null;
      resolve({...r,...(timeoutTransport?{timeoutTransport}:{}),requestedModel:model||null,requestedEffort:effort||null});};
    try{child=spawn(cmd.bin,[...cmd.prefix,...args],{cwd,env:{...process.env,AGORA_WORKER_CONTEXT:'1'},shell:false,detached:process.platform!=='win32',windowsHide:true,stdio:[input===undefined?'ignore':'pipe','pipe','pipe']});}
    catch(e){finish(failure('Worker could not start: '+e.message),{processOutcome:'spawn-error',closure:'not-started',osError:e.code});return;}
    const stop=(reason,timedOut=false,cancelled=false,cause=null)=>{
      if(abort||done)return;stopCause=cause;const obs=tracker?.snapshot()??{},sessionId=obs.sessionId??null;
      abort=failure(reason,{timedOut,cancelled,outcomeUnknown:launched||!!child.pid,sessionId,
        ...(sessionId?{completionEvidence:'interrupted-session-start-only',observedCostLowerBoundUsd:obs.observedCostLowerBoundUsd,
          costEvidence:obs.observedCostLowerBoundUsd!=null?'opencode-interrupted-step-floor':null}:{}),
        ...(obs.observationStatus==='ambiguous'?{observationStatus:'ambiguous'}:{})});
      killTree(child);
      // Wait for stdio close before reporting/crossing into the next retry. A remote
      // provider service can outlive its client; a lost close is not proof of cleanup.
      killWait=setTimeout(()=>{child.stdout.destroy();child.stderr.destroy();child.unref();finish({...abort,terminal:true,error:reason+'; process closure not confirmed'},{processOutcome:'closure-unconfirmed',closure:'unconfirmed',captureLimited:true});},3000);
    };
    child.once('spawn',()=>{launched=true;});
    child.agoraOwner=owner;child.agoraCancel=reason=>reason==='goal-deadline'?stop('goal deadline reached',true,false,'timeout'):stop('cancelled: '+reason,false,true,'cancelled');registerChild(child);
    const add=(b,target)=>{if(abort||done)return;bytes+=b.length;if(bytes>MAX_PROVIDER_BYTES){captureLimited=true;stop('Worker output exceeded 4 MiB limit',false,false,'output-limit');return;}target.push(b);};
    child.stdout.on('data',b=>{add(b,stdout);if(!abort&&!done)try{track(b);}catch{
      stop('Could not checkpoint native session observation',false,false,'observation-failed');if(abort)abort.terminal=true;
    }});child.stderr.on('data',b=>add(b,stderr));
    child.on('error',e=>finish(failure('Worker could not start: '+e.message,{terminal:true,outcomeUnknown:launched||!!child.pid}),{processOutcome:'spawn-error',closure:launched||child.pid?'unconfirmed':'not-started',osError:e.code}));
    child.on('close',(code,signal)=>{
      const transport={processOutcome:signal?'signalled':Number.isInteger(code)?'exited':'unknown',closure:'closed',exitCode:code,signal};
      if(abort)return finish(abort,transport);
      const out=Buffer.concat(stdout).toString('utf8');
      try{
        const r=parser?parser(out,code):parseWorkerOutput(platform,out,Buffer.concat(stderr).toString('utf8'),code);
        finish({...r,timedOut:false,cancelled:false},transport);
      }catch{stopCause='receipt-validation-failed';finish(failure('Failed to validate worker receipt',{terminal:true,outcomeUnknown:launched||!!child.pid}),transport);}
    });
    timer=setTimeout(()=>stop('timeout',true,false,'timeout'),timeoutMs);
    if(child.stdin){child.stdin.on('error',()=>{});child.stdin.end(input);}
  });
}
const needsReadOnly=({role,readOnly})=>readOnly===true || role==='verifier';
const effortName=x=>typeof x==='string'&&/^[a-z][a-z0-9_-]{0,30}$/i.test(x);
export function workerInvocation(platform,t) {
  const model=t.model,effort=t.effort, ro=needsReadOnly(t);
  if(model!=null && (typeof model!=='string'||!model.trim()||model.length>256||/[\x00-\x1f]/.test(model)))throw Error('Invalid model ID');
  if(effort!=null&&!effortName(effort))throw Error('Invalid requested reasoning effort');
  if(typeof t.prompt!=='string'||!t.prompt.trim()||Buffer.byteLength(t.prompt)>262144)throw Error('Missing or oversized worker prompt');
  let args,input=t.prompt;
  if(platform==='codex'){
    args=['exec','--skip-git-repo-check','--ephemeral','--sandbox',ro?'read-only':'workspace-write','--json'];
    if(model)args.push('-m',model);
    if(effort)args.push('-c','model_reasoning_effort='+JSON.stringify(effort));
    args.push('-');
  } else if(platform==='opencode'){
    args=['run','--format','json']; if(t.title)args.push('--title',String(t.title));
    if(ro)args.push('--agent','plan');
    if(effort && (!model||model.includes('#')))throw Error('OpenCode reasoning effort requires a pinned model without an existing variant');
    if(model)args.push('--model',effort?model+'#'+effort:model);
    // No implicit --auto; the CLI uses its operator's own permission settings.
    // Stdin, not argv, keeps the task body out of the process list.
    args.push('--','Follow the task instructions supplied on stdin.');
  } else if(platform==='claude'){
    args=['-p','--output-format','json','--no-session-persistence'];
    if(ro)args.push('--permission-mode','plan','--tools','Read,Glob,Grep');
    if(model)args.push('--model',model);if(effort)args.push('--effort',effort);
  } else if(platform==='gemini'){
    if(effort)throw Error('Gemini CLI effort override is not verified on this adapter');
    args=['-p','Follow the task instructions supplied on stdin.','--output-format','stream-json'];
    if(ro)args.push('--approval-mode','plan');if(model)args.push('-m',model);
  } else if(platform==='external'){
    args=[];input=JSON.stringify({prompt:t.prompt,role:t.role,title:t.title,model,effort,readOnly:ro,timeoutMs:t.timeoutMs,cwd:t.cwd,...(t.hostTicket?{hostTicket:t.hostTicket}:{})})+'\n';
  } else throw Error('Unsupported provider');
  return {args,input};
}
const info={
 codex:{reviewBoundary:'CLI read-only workspace sandbox; trusted local user configuration and connected tools still apply.',nativeCost:false},
 opencode:{reviewBoundary:'Plan agent is host-configurable, not OS-enforced. Local CLI cancellation may not stop the shared service.',nativeCost:true},
 claude:{reviewBoundary:'Plan mode with explicit read tools; host settings still apply.',nativeCost:true},
 gemini:{reviewBoundary:'Native plan approval policy; host settings still apply.',nativeCost:false},
 external:{reviewBoundary:'Trusted executable receives the readOnly request; the external host must enforce it.',nativeCost:true}
};
function makeAdapter(id){
  const getExe=()=>id==='external'?(native(process.env.AGORA_WORKER||'')?process.env.AGORA_WORKER:null):providerExe(id);
  return {id, detect(){
    const exe=getExe();
    return {id,available:!!exe,executable:exe,version:exe && id!=='external'?probeVersion(exe):null,
      authStatus:id==='external'?'User-managed executable; identity not independently attested':'Not tested; executable discovery is not authentication or model access',
      capabilities:['fresh-session','bounded-output','local-process-cancellation',...(info[id].nativeCost?['reported-cost-when-present']:[]),
        ...(id==='codex'?['session-id-not-served-identity']:[])],reviewBoundary:info[id].reviewBoundary};
  },async run(t){
    const exe=getExe();if(!exe)return Promise.resolve(preflightFailure(id,id+' executable not available; no fallback',{terminal:true}));
    try{const {args,input}=workerInvocation(id,t),timeoutMs=t.timeoutMs??600000, started=Date.now();
      const r=await runProcess(id,exe,args,{...t,input,timeoutMs});
      const optional=r.ok===true&&!!r.openCodeFinalMessageId;
      if(id!=='opencode'||(!r.incompleteNative&&!optional)||r.cancelled||r.timedOut||!/^ses_[a-zA-Z0-9]+$/.test(r.sessionId||''))return r;
      const left=Math.min(optional?3000:10000,timeoutMs-(Date.now()-started));if(left<=0)return optional?{...r,metadataReadbackStatus:'time-budget-exhausted'}:r;
      const readback=await runProcess(id,exe,['session','export',r.sessionId,'--sanitize'],{...t,input:undefined,timeoutMs:left,parser:(out,code)=>confirmOpenCodeExport(r,out,code)});
      if(readback.cancelled)return {...r,ok:false,text:'',cancelled:true,terminal:true,
        error:'cancelled during OpenCode session metadata readback',metadataReadbackStatus:'cancelled'};
      if(readback.metadataReadbackStatus==='contradictory'||(readback.metadataReadbackStatus==='mixed-identity'&&!readback.ok))return readback;
      if(optional&&!readback.ok)return {...r,metadataReadbackStatus:'unavailable'};
      return readback.ok?readback:{...r,...readback,sessionId:r.sessionId,
        costEvidence:readback.costEvidence??r.costEvidence??null,
        observedCostLowerBoundUsd:readback.observedCostLowerBoundUsd??r.observedCostLowerBoundUsd??null,
        outcomeUnknown:true};}
    catch(e){return Promise.resolve(preflightFailure(id,e.message,{terminal:true}));}
  }};
}
export const adapters={
  ...Object.fromEntries(Object.keys(info).map(id=>[id,makeAdapter(id)])),
  fake: {
    id: 'fake',
    detect() { return { id: 'fake', available: true, executable: null, version: 'deterministic-test-only', authStatus: 'n/a', capabilities: ['scripted-sessions'] }; },
    async run({ owner, cwd, step, script, timeoutMs, role }) {
      let b = script?.[step] || script?.default || {};
      if (b.byRole && role && b.byRole[role]) b = { ...b, ...b.byRole[role] };
      const token = { owner, cancelled: false, reason: null };
      activeFakeTokens.add(token);
      try {
        const waitMs = b.timeoutAfterMs !== undefined ? Math.max(b.delayMs || 0, b.timeoutAfterMs + 50) : (b.delayMs || 0);
        const start = Date.now();
        while (Date.now() - start < waitMs) {
          if (token.cancelled) return { ok: false, sessionId: `fake-${step}-${Date.now()}`, costUsd: null, costKnown: false, text: '', error: `cancelled: ${token.reason}`, timedOut: false, cancelled: true, outcomeUnknown: true };
          await new Promise(r => setTimeout(r, 25));
        }
        if (b.timeoutAfterMs !== undefined && timeoutMs !== undefined && b.timeoutAfterMs >= timeoutMs / 1000 - 0.001) {
          return { ok: false, sessionId: `fake-${step}-${Date.now()}`, costUsd: null, costKnown: false, text: '', error: 'timeout', timedOut: true, cancelled: false, outcomeUnknown: true };
        }
        if (b.fail) return { ok: false, sessionId: `fake-${step}-${Date.now()}`, costUsd: b.costUsd ?? null, costKnown: b.costUsd !== undefined, text: '', error: b.fail, timedOut: false, cancelled: false, outcomeUnknown: b.outcomeUnknown===true };
        for (const [file, content] of Object.entries(b.write || {})) {
          const p = path.join(cwd, file);
          fs.mkdirSync(path.dirname(p), { recursive: true });
          fs.writeFileSync(p, content);
        }
        return { ok: true, sessionId: `fake-${step}-${Date.now()}`, costUsd: b.costUsd ?? null, costKnown: b.costUsd !== undefined, text: b.text || 'fake done', error: null, timedOut: false, cancelled: false };
      } finally { activeFakeTokens.delete(token); }
    },
  },
};

export function getAdapter(id) { return Object.hasOwn(adapters,id) ? adapters[id] : null; }
export function listAdapters() { return Object.values(adapters).map(a => a.detect()); }

