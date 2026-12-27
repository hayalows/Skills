// Local Codex client transport observations, not upstream attestations or
// proof that a remote session executed (or did not). Never persist raw text.
const limit=4*1024*1024;
const origins=['local-codex-cli-process'];
const processes=['exited','signalled','spawn-error','preflight-refused','closure-unconfirmed','unknown'];
const stops=['timeout','cancelled','output-limit','observation-failed','receipt-validation-failed'];
const closures=['closed','not-started','unconfirmed'];
const witnesses=['none','observed','ambiguous'];
const categories=['completed-native-turn','usage-limit','model-rejected','authentication-rejected','conflicting-rejection-codes','no-native-events','malformed-native-stream','native-error-envelope','incomplete-native-turn','nonzero-exit','signalled','spawn-error','preflight-refused','timed-out','cancelled','output-limit','observation-failed','receipt-invalid','unconfirmed-close'];
const signals=['SIGHUP','SIGINT','SIGQUIT','SIGILL','SIGTRAP','SIGABRT','SIGBUS','SIGFPE','SIGKILL','SIGUSR1','SIGSEGV','SIGUSR2','SIGPIPE','SIGALRM','SIGTERM','SIGCHLD','SIGCONT','SIGSTOP','SIGTSTP','SIGTTIN','SIGTTOU','SIGURG','SIGXCPU','SIGXFSZ','SIGVTALRM','SIGPROF','SIGWINCH','SIGIO','SIGPWR','SIGSYS','SIGBREAK'];
const osErrors=['ENOENT','EACCES','EPERM','EINVAL','E2BIG','ETXTBSY','ENOMEM','EMFILE','ENFILE','ENOTDIR','EAGAIN','EIO','EPIPE','ESRCH','EBADF','UNKNOWN'];
const eventKeys=['records','malformed','threadStarted','turnStarted','turnCompleted','turnFailed','error','item','unknown'];
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const int=x=>Number.isSafeInteger(x)&&x>=0&&x<=limit;
const validExit=x=>Number.isInteger(x)&&x>=-2147483648&&x<=4294967295;
const validId=x=>typeof x==='string'&&x.length>0&&x.length<=256&&!/[\s\x00-\x1f]/.test(x);
const one=(v,list)=>list.includes(v)?v:null;
const modelCodes=new Set(['model_not_found','model_not_in_accessible_catalog']);
const authCodes=new Set(['invalid_api_key','authentication_required','not_logged_in']);
function codeKinds(v,kinds,depth=0){
  if(depth>6)return;
  if(typeof v==='string'){
    try{codeKinds(JSON.parse(v),kinds,depth+1);}catch{}
    return;
  }
  if(!obj(v))return;
  if(typeof v.code==='string'){
    const c=v.code.toLowerCase();
    if(modelCodes.has(c))kinds.add('model-rejected');
    if(authCodes.has(c))kinds.add('authentication-rejected');
  }
  codeKinds(v.error,kinds,depth+1);codeKinds(v.message,kinds,depth+1);
}
function profile(stdout){
  const counts=Object.fromEntries(eventKeys.map(k=>[k,0])),kinds=new Set();
  let id=null,ambiguous=false;
  for(const line of stdout.split(/\r?\n/)){
    if(!line.trim())continue;
    counts.records++;
    let e;
    try{e=JSON.parse(line);if(!obj(e))throw Error();}catch{counts.malformed++;ambiguous=true;continue;}
    switch(e.type){
      case 'thread.started':
        counts.threadStarted++;
        if(!validId(e.thread_id)||(id&&id!==e.thread_id))ambiguous=true;else id=e.thread_id;
        break;
      case 'turn.started':counts.turnStarted++;break;
      case 'turn.completed':counts.turnCompleted++;break;
      case 'turn.failed':counts.turnFailed++;codeKinds(e,kinds);break;
      case 'error':counts.error++;codeKinds(e,kinds);break;
      case 'item.started':case 'item.updated':case 'item.completed':counts.item++;break;
      default:counts.unknown++;break;
    }
  }
  return {counts,kinds,id,ambiguous};
}
export function buildCodexDiagnostics({result={},processOutcome='unknown',stopCause=null,closure='unconfirmed',launchObserved=false,exitCode=null,signal=null,osError=null,stdout=Buffer.alloc(0),stderr=Buffer.alloc(0),captureLimited=false,observation=null}={}){
  // Inputs are bounded to the adapter's already captured stream. If impossible
  // metadata is presented, don't retain it. Public output is a fixed vocabulary.
  if(!Buffer.isBuffer(stdout)||!Buffer.isBuffer(stderr)||stdout.length+stderr.length>limit)return null;
  const {counts,kinds,id,ambiguous}=profile(stdout.toString('utf8'));
  const sessionWitness=ambiguous||observation?.observationStatus==='ambiguous'||result.observationStatus==='ambiguous'?'ambiguous':
    id||validId(observation?.sessionId)||validId(result.sessionId)?'observed':'none';
  let category;
  if(processOutcome==='closure-unconfirmed')category='unconfirmed-close';
  else if(stopCause==='timeout')category='timed-out';
  else if(stopCause==='cancelled')category='cancelled';
  else if(stopCause==='output-limit')category='output-limit';
  else if(stopCause==='observation-failed')category='observation-failed';
  else if(stopCause==='receipt-validation-failed')category='receipt-invalid';
  else if(processOutcome==='spawn-error')category='spawn-error';
  else if(processOutcome==='preflight-refused')category='preflight-refused';
  else if(result.providerFailureCategory==='usage-limit')category='usage-limit';
  else if(kinds.size>1)category='conflicting-rejection-codes';
  else if(kinds.size===1)category=[...kinds][0];
  else if(result.ok===true)category='completed-native-turn';
  else if(processOutcome==='signalled')category='signalled';
  else if(counts.malformed)category='malformed-native-stream';
  else if(!counts.records)category='no-native-events';
  else if(counts.error||counts.turnFailed)category='native-error-envelope';
  else if(validExit(exitCode)&&exitCode!==0)category='nonzero-exit';
  else category='incomplete-native-turn';
  return sanitizeNativeDiagnostics({schema:1,origin:origins[0],processOutcome,stopCause,launchObserved:!!launchObserved,closure,
    exitCode:validExit(exitCode)?exitCode:null,signal:one(signal,signals),osError:one(osError,osErrors),stdoutBytes:stdout.length,stderrBytes:stderr.length,
    captureLimited:!!captureLimited,events:counts,sessionWitness,category});
}
// Rebuild only bounded enums and integers even when reading old/restored
// state; never return an arbitrary nested provider object or arbitrary text.
export function sanitizeNativeDiagnostics(v){
  if(!obj(v)||v.schema!==1||!one(v.origin,origins)||!one(v.processOutcome,processes)||!one(v.closure,closures)||
     !(v.stopCause===null||one(v.stopCause,stops))||typeof v.launchObserved!=='boolean'||typeof v.captureLimited!=='boolean'||
     !(v.exitCode===null||validExit(v.exitCode))||!(v.signal===null||one(v.signal,signals))||!(v.osError===null||one(v.osError,osErrors))||
     !int(v.stdoutBytes)||!int(v.stderrBytes)||v.stdoutBytes+v.stderrBytes>limit||!obj(v.events)||!eventKeys.every(k=>int(v.events[k]))||
     v.events.records!==eventKeys.slice(1).reduce((a,k)=>a+v.events[k],0)||v.events.records>v.stdoutBytes||
     !one(v.sessionWitness,witnesses)||!one(v.category,categories))return null;
  if(v.processOutcome==='preflight-refused'&&(v.launchObserved||v.closure!=='not-started'||v.exitCode!==null||v.signal!==null||v.stdoutBytes||v.stderrBytes))return null;
  if(v.closure!=='closed'&&(v.exitCode!==null||v.signal!==null))return null;
  if(v.processOutcome==='exited'&&(v.exitCode===null||v.signal!==null||v.closure!=='closed'))return null;
  if(v.processOutcome==='signalled'&&(v.exitCode!==null||v.closure!=='closed'))return null;
  return {schema:1,origin:origins[0],processOutcome:v.processOutcome,stopCause:v.stopCause,launchObserved:v.launchObserved,closure:v.closure,
    exitCode:v.exitCode,signal:v.signal,osError:v.osError,stdoutBytes:v.stdoutBytes,stderrBytes:v.stderrBytes,captureLimited:v.captureLimited,
    events:Object.fromEntries(eventKeys.map(k=>[k,v.events[k]])),sessionWitness:v.sessionWitness,category:v.category};
}
// A safe message for a failed local native dispatch. Never quote the
// arbitrary raw message of a child/error envelope or a user prompt.
const explanations={
 'usage-limit':'Codex reports an account usage limit; wait or change authorized account settings before retrying.',
 'model-rejected':'Codex model rejected (typed native error; cannot infer execution from this category).',
 'authentication-rejected':'Codex reported a typed authentication error; inspect authorized credentials or sign-in.',
 'conflicting-rejection-codes':'Codex returned conflicting typed rejection categories.',
 'no-native-events':'Codex client returned no captured native events; execution unconfirmed.',
 'malformed-native-stream':'Codex client output had malformed native records; execution unconfirmed.',
 'native-error-envelope':'Codex reported a native error envelope; details omitted.',
 'incomplete-native-turn':'Codex response lacks a completed, identified turn.',
 'nonzero-exit':'Codex client exited nonzero; completion unconfirmed.',
 'signalled':'Codex client closed on a process signal; remote outcome unconfirmed.',
 'spawn-error':'Local Codex child process error; inspect executable and host permissions.',
 'preflight-refused':'Codex adapter refused local preflight; no executable launch observed.',
 'timed-out':'Codex client timed out; remote outcome unconfirmed.',
 'cancelled':'Codex client cancelled; remote outcome unconfirmed.',
 'output-limit':'Codex worker output exceeded 4 MiB limit.',
 'observation-failed':'Could not checkpoint native session observation.',
 'receipt-invalid':'Failed to validate Codex worker receipt; execution unconfirmed.',
 'unconfirmed-close':'Codex process closure not confirmed; reconcile before any retry.'
};
export function codexDiagnosticError(v){return explanations[sanitizeNativeDiagnostics(v)?.category]??'Codex adapter failed; no validated native diagnostic available.';}
