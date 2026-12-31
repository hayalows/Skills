// Independent review attests declared files, not arbitrary host side effects.
// A trusted operator supplies the check and declares every input it trusts.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
export const hash = value => createHash('sha256').update(value).digest('hex');
// Keep evidence names portable across host filesystems. NTFS/Win32 accepts
// alternate spellings and device paths that Unix treats as ordinary filenames.
// Fail closed instead of reviewing one file and touching another on Windows.
export function safeRelative(name) {
  if (typeof name !== 'string' || !name || name.length>1024 ||
      /[\u0000-\u001f\u007f-\u009f<>:"|?*\\]/.test(name) || path.posix.isAbsolute(name) ||
      name.split('/').some(p => {
        if(!p||p==='.'||p==='..'||/[. ]$/.test(p)||/^\.agora(?:$|-)/i.test(p)||/^\.git$/i.test(p)||/^agora\.json$/i.test(p))return true;
        // DOS device names remain reserved when given a file extension, and
        // include Windows' documented superscript COM/LPT digits.
        const stem=p.split('.')[0].replace(/ +$/,'');
        return /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³]|CONIN\$|CONOUT\$)$/i.test(stem);
      }))
    throw Error('Expected a relative, portable, non-control evidence path: '+String(name));
  return name;
}
export function fileBytes(root,name) {
  let cur=root;
  for(const p of safeRelative(name).split('/')){
    cur=path.join(cur,p);
    if(fs.lstatSync(cur).isSymbolicLink()) throw Error('Linked evidence is not accepted: '+name);
  }
  const st=fs.statSync(cur);
  if(!st.isFile() || st.size>16*1024*1024) throw Error('Evidence must be a regular file up to 16 MiB: '+name);
  return fs.readFileSync(cur);
}
export function fingerprint(root,names) {
  const files=Object.create(null);
  let total=0;
  for(const n of [...new Set(names)].sort()){
    const bytes=fileBytes(root,n);
    if((total+=bytes.length)>64*1024*1024) throw Error('Evidence exceeds 64 MiB');
    files[n]=hash(bytes);
  }
  return {files,digest:hash(JSON.stringify(files))};
}
export function outputs(c) {
  return [...new Set([...(c.artifacts||[]),...(c.deliverable?.file?[c.deliverable.file]:[])])].sort();
}
export function reviewCopy(root,names) {
  const dest=fs.mkdtempSync(path.join(os.tmpdir(),'agora-review-'));
  try {
    for(const n of new Set(names)) {
      const file=path.join(dest,safeRelative(n));
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file,fileBytes(root,n),{mode:0o444,flag:'wx'});
    }
    return dest;
  } catch(e) { fs.rmSync(dest,{recursive:true,force:true});throw e; }
}
// This operator limit is never a promise of runtime or a provider budget.
export const DEFAULT_CHECK_TIMEOUT_SEC=120;
export const MAX_CHECK_TIMEOUT_SEC=3600;
export function validateCheckTimeoutSec(value) {
  if(!Number.isSafeInteger(value)||value<1||value>MAX_CHECK_TIMEOUT_SEC)
    throw Error('Invalid checkTimeoutSec: expected integer seconds from 1 to '+MAX_CHECK_TIMEOUT_SEC);
  return value;
}
export async function boundedCheck(dir,criterion,remainingMs,stopped=()=>false,{ancestorWitness=false,checkTimeoutSec=DEFAULT_CHECK_TIMEOUT_SEC}={}) {
  const timeoutMs=validateCheckTimeoutSec(checkTimeoutSec)*1000;
  const operatorStopped=stopped();
  if(remainingMs<=0||operatorStopped)return {ok:false,reason:'verification deadline or stop',
    interruption:operatorStopped?'operator-stop':'deadline',checkDisposition:'check-interrupted'};
  const [exe,...args]=criterion.check,unix=process.platform!=='win32';
  return new Promise(resolve=>{
    let child,output='',size=0,stopping=false,reason=null,done=false,watch,timer,grace;
    let stdoutSize=0,stdout=[];
    const finish=r=>{
      if(done)return;done=true;clearTimeout(timer);clearTimeout(grace);clearInterval(watch);
      // Node's close event only proves direct process/pipe closure, not that a
      // detached descendant cannot still write the workspace. Only an ordinary
      // exit (the trusted checker contract) or proven non-launch is replayable.
      const started=!!child?.pid;
      const abnormal=started&&!r.ok&&!r.checkRejected;
      resolve({...r,checkStarted:started,...(abnormal?{terminationUnconfirmed:true}:{})});
    };
    try{child=spawn(exe,args,{cwd:dir,stdio:['ignore','pipe','pipe'],shell:false,detached:unix,windowsHide:true});}
    catch(e){finish({ok:false,reason:String(e.message).slice(-400),checkDisposition:'check-error'});return;}
    const stop=why=>{
      if(stopping||done)return;stopping=true;reason=why;
      if(child.pid) {
        if(unix){try{process.kill(-child.pid,'SIGKILL');}catch{try{child.kill('SIGKILL');}catch{}}}
        else{try{const k=spawn('taskkill.exe',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});k.on('error',()=>{try{child.kill('SIGKILL');}catch{}});k.unref();}catch{try{child.kill('SIGKILL');}catch{}}}
      }
      grace=setTimeout(()=>{child.stdout?.destroy();child.stderr?.destroy();child.unref();finish({ok:false,reason:why+' (termination unconfirmed)',checkDisposition:why==='check timeout'?'check-timeout':'check-error',terminationUnconfirmed:true});},750);
    };
    const collect=b=>{size+=b.length;if(size>256*1024){stop('verification output limit');return;}output=(output+b.toString()).slice(-800);};
    child.stdout.on('data',b=>{
      if(ancestorWitness){stdoutSize+=b.length;if(stdoutSize<=4096)stdout.push(b);else stdout=[];}
      collect(b);
    });child.stderr.on('data',collect);
    child.once('error',e=>finish({ok:false,reason:String(e.message).slice(-400),checkDisposition:stopping&&reason==='check timeout'?'check-timeout':'check-error',...(stopping?{terminationUnconfirmed:true}:{})}));
    child.once('close',(code,signal)=>{
      if(!stopping&&code===0&&!signal)return finish({ok:true,checkDisposition:'check-pass'});
      const result={ok:false,reason:reason||output.trim().slice(-400)||'check ended: '+String(signal||code)};
      // A normal nonzero process exit may inform repair guidance. A transport
      // error, signal or limit is not the same observation. Never infer it from prose.
      if(!stopping&&!signal&&Number.isInteger(code)&&code>0){result.checkRejected=true;result.checkDisposition='check-fail';}
      else result.checkDisposition=reason==='check timeout'?'check-timeout':reason==='operator stop'?'check-interrupted':'check-error';
      // Preserve the interruption category, not a writer-termination claim.
      if(stopping&&signal&&code===null){
        if(reason==='operator stop')result.interruption='operator-stop';
        else if(reason==='check timeout'&&remainingMs<=timeoutMs)result.interruption='deadline';
      }
      // Never parse adapter output, stderr, timeout, cancellation, an ordinary
      // failed check, or an oversized/unparseable diagnostic as authority.
      if(ancestorWitness&&!stopping&&!signal&&code===42&&stdoutSize>0&&stdoutSize<=4096){
        try{
          const line=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(stdout)).trim();
          if(line&&!/[\r\n]/.test(line))result.ancestorWitness=JSON.parse(line);
        }catch{/* not a machine witness */}
      }
      finish(result);
    });
    watch=setInterval(()=>{if(stopped())stop('operator stop');},50);
    timer=setTimeout(()=>stop('check timeout'),Math.max(1,Math.min(timeoutMs,Math.floor(remainingMs))));
  });
}
export function externalDigest(paths) {
  const entries=[];
  let total=0;
  for(const n of [...paths].sort()){
    if(typeof n!=='string'||!path.isAbsolute(n)||path.normalize(n)!==n)throw Error('Expected canonical absolute protected external file');
    const root=path.parse(n).root;
    const data=fileBytes(root,path.relative(root,n).split(path.sep).join('/'));
    if((total+=data.length)>64*1024*1024)throw Error('External check evidence exceeds 64 MiB');
    entries.push([n,hash(data)]);
  }
  return hash(JSON.stringify(entries));
}
export function verdict(text) {
  try {const last=String(text||'').trim().split(/\r?\n/).filter(s=>s.trim()).at(-1);
    const v=JSON.parse(last);
    if(!v||!['pass','fail'].includes(v.verdict)||typeof v.reason!=='string'||!v.reason.trim())return null;
    return {pass:v.verdict==='pass',reason:v.reason.trim().slice(0,400)};
  } catch { return null; }
}

