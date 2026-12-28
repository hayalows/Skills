// Explicit host-neutral, public-data C1 lab; no remote APIs, provider calls, or worker execution.
import fs from 'node:fs';import path from 'node:path';
import {randomUUID} from 'node:crypto';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {hostEpoch} from '../capsule-lab/witness.mjs';
import {PROTOCOL,sha,digest,assert,uuid,plan,packet,wrap,MAX_WITNESS} from './protocol.mjs';
import {Journal,safeDir,fsyncDir,monotonic,next,live,pending,unknown,charged,expired,fenced,canSeal,sealBinding,classify} from './journal.mjs';
const here=fileURLToPath(import.meta.url);
const sourceDigest=()=>digest(['protocol.mjs','journal.mjs','relay.mjs','../capsule-lab/common.mjs','../capsule-lab/witness.mjs','../cli-v1.mjs','../../package.json'].map(rel=>[rel,sha(fs.readFileSync(path.join(path.dirname(here),rel)))]));
const usage='Usage: agora data-relay-lab run DIRECTORY PLAN | advance DIRECTORY | status DIRECTORY | stop DIRECTORY | resume DIRECTORY | host-intent DIRECTORY TICKET | host-admission DIRECTORY TICKET (JSON stdin) | host-final DIRECTORY TICKET (JSON stdin)';
function argsParse(args){
 const [op,d,arg,...more]=args;assert(['run','advance','status','stop','resume','host-intent','host-admission','host-final'].includes(op)&&typeof d==='string'&&!d.startsWith('-')&&!more.length,usage);
 assert(op==='run'?typeof arg==='string'&&!arg.startsWith('-'):op.startsWith('host-')?uuid(arg):arg===undefined,usage);
 const resolved=path.resolve(d);assert(fs.realpathSync(resolved)===resolved,'no linked relay root');safeDir(resolved);return {op,dir:resolved,arg};
}
const out=x=>console.log(JSON.stringify(x));
function show(j,extra={}){
 const z=j.z,t=monotonic(),wall=Date.now(),epoch=hostEpoch(),l=live(z),u=unknown(z),p=pending(z);
 const complete=!!z.seal&&!z.disputes.length&&!u.length&&!l.length&&epoch===z.epoch;
 const status=j.prepared?'recovery-required':epoch!==z.epoch?'hold':z.disputes.length?'disputed':complete?'complete':z.stopped?'stopped':expired(z,t,wall)?'expired':u.length?'unknown':z.needsResume?'hold':p.length?'waiting-admission':l.length?'waiting-host':canSeal(z,t,wall)?'ready-to-seal':next(z,t,wall)?'ready':'incomplete';
 return {protocol:PROTOCOL,status,runId:z.runId,sourceDigest:z.sourceDigest,planDigest:z.planDigest,routeDigest:z.routeDigest,route:z.plan.route,epoch:z.epoch,width:z.plan.width,deadlineMs:z.plan.deadlineMs,remainingLocalMs:epoch===z.epoch?Math.max(0,Math.min(z.deadlineAt-t,z.deadlineWall-wall)):null,
   head:{seq:j.seq,digest:j.headDigest},prepared:j.prepared?{seq:j.prepared.e.seq,digest:j.prepared.sh}:null,
   sessions:z.ledger.length,creditCap:4,reviewCredits:Object.keys(z.credits).length,charged:charged(z),spare:4-charged(z),
   unsettled:l.length,unknown:u.length,pendingAdmission:p.length,knownAdmissions:z.ledger.filter(g=>g.admissionDigest).length,knownTerminal:z.ledger.filter(g=>g.settled).length,
   stopped:z.stopped,requiresExplicitResume:z.needsResume,disputes:z.disputes,staged:z.staged,accepted:z.accepted,
   seal:complete?z.seal:null,historicalSeal:!complete?z.seal:null,
   offers:l.filter(g=>!g.intentId).map(g=>({ticket:g.ticket,criterion:g.criterion,role:g.role,packet:g.packet,packetB64:g.packetB64,packetDigest:g.packetDigest,launchPermitted:false})),
   ledger:z.ledger.map(g=>({ticket:g.ticket,criterion:g.criterion,role:g.role,grantSeq:g.grantSeq,packetDigest:g.packetDigest,intentId:g.intentId??null,intentSeq:g.intentSeq??null,hostRoleId:g.hostRoleId??null,hostExecutionId:g.hostExecutionId??null,admissionDigest:g.admissionDigest??null,finalEventId:g.finalEventId??null,terminalDigest:g.terminalDigest??null,rawFinalDigest:g.rawFinalDigest??null,settled:g.settled,result:g.result??null,uncertain:g.uncertain??null,hostObservedTimes:g.observed??{},witnesses:g.witnesses})),
   controllerProviderCalls:0,providerBilling:null,providerAttested:false,scope:'cooperative host-witnessed public-data lab; no remote cancellation or isolation proof',...extra};
}
function progress(j){
 for(;;){const pick=next(j.z,monotonic());if(!pick)break;
  const ticket=randomUUID(),p=packet(j.z,pick.criterion,pick.role,ticket);j.append('grant',{ticket,...pick,...p});
 }
 if(canSeal(j.z,monotonic())){const binding=sealBinding(j.z,j.headDigest);j.append('seal',{binding,proof:digest(binding)});}
}
function markPending(j){for(const g of pending(j.z))if(!g.uncertain)j.append('lost-intent',{ticket:g.ticket});}
async function readStdin(){
 // Preserve only a bounded prefix when input is oversize. It is not a complete witness.
 const a=[];let n=0;for await(const b of process.stdin){const k=b.subarray(0,MAX_WITNESS+1-n);a.push(k);n+=k.length;if(n>MAX_WITNESS)break;}return Buffer.concat(a);
}
async function controlled(op,dir,arg){
 const j=new Journal(dir,sourceDigest());
 if(op==='run'){
  // The original supplied plan becomes an immutable private copy inside this run.
  const file=path.resolve(arg),stat=fs.lstatSync(file);assert(stat.isFile()&&!stat.isSymbolicLink()&&stat.size<=65536,'invalid plan file');
  const raw=fs.readFileSync(file);plan(raw);j.init(raw,hostEpoch());progress(j);out(show(j));return;
 }
 try{j.load();}catch(e){out({status:'stale',reason:String(e.message),launchPermitted:false,controllerProviderCalls:0});process.exitCode=2;return;}
 if(j.z.epoch!==hostEpoch()){out(show(j,{reason:'local monotonic epoch changed; historical evidence only; no new authority',launchPermitted:false}));return;}
 if(j.prepared){
  if(op!=='resume'){out(show(j,{reason:'prepared journal transition; explicit resume required',launchPermitted:false}));return;}
  // Never return launch authority from a recovered intent. Its possible effect is held.
  j.recover();
 }
 if(op==='status'){out(show(j));return;}
 if(op==='host-admission'||op==='host-final'){
  const g=j.z.ledger.find(x=>x.ticket===arg);assert(g,'unknown witness ticket');
  const b=await readStdin(),kind=op==='host-admission'?'admission':'terminal';
  if(!b.length||b.length>MAX_WITNESS){
    assert(g.intentId&&!g.settled,'incomplete witness without a live intent');
    j.append('input-unconfirmed',{ticket:arg,kind,prefixDigest:sha(b),prefixBytes:b.length});
    out(show(j,{witnessDisposition:'uncertain',reason:'absent/oversized witness; incomplete bytes are not host evidence',launchPermitted:false}));return;
  }
  const decision=classify(j.z,g,kind,b);
  if(decision.type==='duplicate'){out(show(j,{witnessDisposition:'duplicate',launchPermitted:false}));return;}
  j.append('witness',{ticket:arg,kind,raw:wrap(b),decision});
  // A return settles evidence only. An explicit advance authorizes fresh offers.
  out(show(j,{witnessDisposition:decision.type,launchPermitted:false}));return;
 }
 if(op==='stop'){
  if(!j.z.seal&&!j.z.stopped){j.append('stop',{});markPending(j);}
  out(show(j,{remoteCancellationProven:false,launchPermitted:false}));return;
 }
 if(op==='resume'){
  markPending(j);
  if(j.z.disputes.length||unknown(j.z).length||pending(j.z).length||expired(j.z,monotonic())&&!j.z.seal){out(show(j,{reason:'durable uncertainty, dispute, or deadline; no new authority',launchPermitted:false}));return;}
  if(!j.z.seal&&(j.z.stopped||j.z.needsResume))j.append('resume',{});
  progress(j);out(show(j,{launchPermitted:false}));return;
 }
 if(op==='advance'){progress(j);out(show(j,{launchPermitted:false}));return;}
 if(op==='host-intent'){
  const g=j.z.ledger.find(x=>x.ticket===arg);assert(g,'unknown offered ticket');
  if(g.intentId){out(show(j,{reason:'intent already issued; never repeat launch',intentId:g.intentId,ticket:g.ticket,launchPermitted:false}));return;}
  if(fenced(j.z,monotonic())||g.settled){out(show(j,{reason:'stopped, uncertain, stale, expired or nonfresh offer; no launch permission',launchPermitted:false}));return;}
  const intentId=randomUUID();j.append('intent',{ticket:arg,intentId,packetDigest:g.packetDigest,routeDigest:j.z.routeDigest});
  out(show(j,{ticket:arg,intentId,packetDigest:g.packetDigest,routeDigest:j.z.routeDigest,packet:g.packet,packetB64:g.packetB64,launchPermitted:true}));return;
 }
 throw Error(usage);
}
function inheritedLock(file){
 return fs.readdirSync('/proc/self/fd').some(n=>{try{return fs.readlinkSync('/proc/self/fd/'+n)===file&&fs.readFileSync('/proc/self/fdinfo/'+n,'utf8').split('\n').some(l=>l.startsWith('lock:')&&l.includes('FLOCK')&&l.includes(' WRITE '));}catch{return false;}});
}
export async function main(args){
 assert(process.env.AGORA_WORKER_CONTEXT!=='1','nested orchestration disabled');
 const {op,dir,arg}=argsParse(args),file=path.join(dir,'.agora-c1-relay.lock');
 // Linux POSIX-only lab. Same exclusive lock for status, all grants, witnesses, STOP.
 if(op==='run'&&!fs.existsSync(file)){
   try{const fd=fs.openSync(file,'wx',0o600);try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fsyncDir(dir);}catch(e){if(e.code!=='EEXIST')throw e;}
 }
 const s=fs.lstatSync(file);assert(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1&&s.uid===process.getuid()&&(s.mode&0o077)===0,'invalid private relay lock');
 if(!inheritedLock(file)){
   assert(process.env.AGORA_C1_LOCKED!=='1','exclusive lock not inherited');
   // Collect bounded input before taking the writer lock; a slow operator pipe
   // cannot block STOP. The locked child reads only this already collected buffer.
   const input=op==='host-admission'||op==='host-final'?await readStdin():undefined;
   const r=spawnSync('/usr/bin/flock',['-n','-E','75','-F',file,process.execPath,here,...args],{...(input?{input,stdio:['pipe','inherit','inherit']}:{stdio:'inherit'}),env:{...process.env,AGORA_C1_LOCKED:'1'}});
   if(r.error)throw r.error;if(r.status===75)out({status:'busy',launchPermitted:false,reason:'exclusive writer busy; no permission issued'});process.exitCode=r.status??1;return;
 }
 await controlled(op,dir,arg);
}
if(process.argv[1]&&fs.realpathSync(process.argv[1])===here){try{await main(process.argv.slice(2));}catch(e){out({status:'refused',reason:String(e.message),launchPermitted:false,controllerProviderCalls:0});process.exitCode=2;}}
