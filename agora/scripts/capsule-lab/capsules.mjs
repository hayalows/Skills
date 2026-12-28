// EXPLICIT OPT-IN SYNTHETIC LAB. Not a replacement for Agora strict-v1 and not a live adapter.
import fs from 'node:fs';import path from 'node:path';import {spawn,spawnSync} from 'node:child_process';import {randomUUID} from 'node:crypto';import {fileURLToPath} from 'node:url';
import {atomic,read,hash,canon,now,nap,validate,oracle} from './common.mjs';
import {journal,verifyCheckpoint,terminalDigest} from './ledger-proof.mjs';
import * as W from './witness.mjs';
const here=fileURLToPath(import.meta.url),base=path.dirname(here),source=()=>hash(['common.mjs','fixture.mjs','broker.mjs','capsules.mjs','ledger-proof.mjs','witness.mjs'].map(f=>[f,hash(fs.readFileSync(path.join(base,f),'utf8'))]));
const goodId=s=>typeof s==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s);
const out=z=>console.log(JSON.stringify(z));const show=(z)=>({status:z.status,reason:z.reason??null,width:z.width,maxConcurrentRoles:z.spec.maxConcurrentRoles??2,serial:z.serial,sessions:z.ledger.length,spent:z.ledger.filter(x=>x.settled).length,held:z.ledger.filter(x=>!x.settled).length+Object.keys(z.credits).length,spare:Math.min(z.spec.maxUnits,z.spec.maxSessions)-z.ledger.length-Object.keys(z.credits).length,accepted:z.accepted,events:z.events,ledger:z.ledger,liveProviderDispatches:0,providerCost:'not incurred; units are local fixture invocations',runtime:'trusted synthetic pure-data fixture; not OS isolation or model attestation'});
async function controller(op,dir,specfile,options){const work=path.join(dir,'.agora-data-pilot'),statefile=path.join(work,'state.json');let z;
const f=(r,n)=>path.join(work,r.ticket,n+'.json'),present=(r,n)=>fs.existsSync(f(r,n));const j=journal(work,s=>die(s));const save=()=>j.save(z);const ev=(type,r={},extra={})=>z.events.push({type,t:now(),ticket:r.ticket,criterion:r.criterion,role:r.role,...extra});
const die=(s)=>{if(options.includes('--crash='+s))process.kill(process.pid,'SIGKILL');};
if(op==='run'){
 if(fs.existsSync(work))throw Error('existing experiment; use resume');let spec;try{spec=validate(read(specfile,65536));}catch(e){out({status:'refused',reason:e.message,sessions:0,liveProviderDispatches:0});return;}const bag=new Set(options);
 const serial=bag.has('--serial'),width=serial?1:spec.maxConcurrentRoles??2;const legal=/^(?:--serial|--barrier|--dev-wrong-twice=[A-Z][A-Z0-9_]*|--dev-bad-review-once=[A-Z][A-Z0-9_]*|--crash=(grant|durable|check|seal|journal-prepared-final|journal-committed-final))$/;if(options.some(o=>!legal.test(o)))throw Error('unsupported authority/option');
 if(bag.has('--barrier')&&(width<2||spec.criteria.filter(c=>!c.deps.length).length<width||Math.min(spec.maxSessions,spec.maxUnits)<2*width))throw Error('rendezvous needs a full width of payable independent roots');
 fs.mkdirSync(work,{mode:0o700});j.create();z={schema:4,epoch:W.hostEpoch(),run:randomUUID(),spec,planHash:hash(spec),planPath:fs.realpathSync(specfile),source:source(),width,serial,barrier:bag.has('--barrier'),dev:{wrong:options.find(v=>v.startsWith('--dev-wrong-twice='))?.split('=')[1]??null,bad:options.find(v=>v.startsWith('--dev-bad-review-once='))?.split('=')[1]??null},ledger:[],events:[],credits:{},staged:{},accepted:{},status:'running',reason:null};save();
 }else{
 try{const loaded=j.load(op==='resume');z=loaded.z;if(loaded.pending)return out({status:'recovery-required',reason:'interrupted journal transition; explicit resume only',liveProviderDispatches:0});verifyCheckpoint(z,work,source());
 if(!W.canResume(z,W.hostEpoch()))return out({...show(z),status:'hold',reason:'local monotonic epoch changed; existing recorded evidence is historical, no new roles allowed'});}
 catch(e){return out({status:'stale',reason:e.message,operationalEvidence:'not-qualified',liveProviderDispatches:0});}
 if(options.some(o=>!/^--crash=(grant|durable|check|seal|journal-prepared-final|journal-committed-final)$/.test(o)))throw Error('unsupported resume option');
 if(op==='status'||z.status==='complete')return out(show(z));z.status='running';z.reason=null;ev('resume');save();}
const crit=id=>z.spec.criteria.find(c=>c.id===id);const input=c=>({values:c.values,weights:c.weights??c.deps.map(()=>1),parents:c.deps.map(id=>({id,value:z.accepted[id].value,receipt:z.accepted[id].receipt}))});const own=(x,k)=>Object.hasOwn(x,k);
const usage=()=>z.ledger.length+Object.keys(z.credits).length;
const alive=()=>z.ledger.filter(r=>!r.settled);const available=()=>Math.min(z.spec.maxUnits,z.spec.maxSessions)-usage();const attempts=(id,role)=>z.ledger.filter(r=>r.criterion===id&&r.role===role&&r.result!=='cancelled').length;const barrierGroup=()=>z.ledger.filter(r=>r.role==='producer').slice(0,z.width);
const active=new Set();let stopping=fs.existsSync(path.join(work,'stop.json'));const requestStop=()=>{stopping=true;atomic(path.join(work,'stop.json'),{run:z.run});};process.once('SIGTERM',requestStop);process.once('SIGINT',requestStop);
if(op==='resume'&&stopping){fs.unlinkSync(path.join(work,'stop.json'));stopping=false;}
function launch(c,role){const st=z.staged[c.id],ticket=randomUUID(),a={ticket,criterion:c.id,role,grant:now(),index:z.ledger.length+1,settled:false,sessionId:null};
const inp=input(c),pkt={ticket,epoch:z.epoch,grantedAt:a.grant,run:z.run,criterion:c.id,role,input:inp,serviceMs:role==='producer'?c.serviceMs:0,...(role==='reviewer'?{artifact:st.artifact,producer:st.sid}:{}),dev:role==='producer'&&z.dev.wrong===c.id&&attempts(c.id,role)<2?'wrong':role==='reviewer'&&z.dev.bad===c.id&&!attempts(c.id,role)?'badreview':null};
pkt.bind=hash(pkt);a.binding=pkt.bind;if(role==='producer')z.credits[c.id]=ticket;else delete z.credits[c.id];z.ledger.push(a);ev('grant',a,{held:usage()-z.ledger.filter(x=>x.settled).length});fs.mkdirSync(path.join(work,ticket),{mode:0o700});atomic(f(a,'packet'),pkt);a.packetDigest=W.raw(f(a,'packet')).digest;save();die('grant');
const b=spawn(process.execPath,[path.join(base,'broker.mjs'),path.join(work,ticket)],{stdio:'ignore',detached:true,env:{LANG:'C'}});a.brokerPid=b.pid??null;active.add(ticket);b.once('error',()=>active.delete(ticket));b.unref();save();}
const roleLive=(id,role)=>alive().some(r=>r.criterion===id&&r.role===role);
function markUnknown(r,why){if(r.unknown!==why){r.unknown=why;ev('unknown',r,{why});save();}}
function scan(r){
 const has=k=>present(r,k),rec=k=>W.raw(f(r,k)),pin=(k,digest)=>{const obj=rec(k);W.sameDigest(obj,digest);return obj.value;};
 let pkt,ex;try{
 const original=rec('packet');W.sameDigest(original,r.packetDigest);pkt=original.value;const {bind,...unsigned}=pkt;W.packet(pkt,r,z);if(bind!==r.binding||hash(unsigned)!==bind)throw Error('ticket drift');
 if(has('arrival')&&!r.sessionId){const ob=rec('arrival'),a=ob.value;W.arrival(a,r,pkt);if(z.ledger.some(x=>x!==r&&x.sessionId===a.sid))throw Error('duplicate identity');r.sessionId=a.sid;r.pid=a.pid;r.brokerPid=a.brokerPid;r.arrivalAt=a.t;r.arrivalReceived=a.received;r.arrivalDigest=ob.digest;ev('arrived',r,{pid:a.pid,childTime:a.t,received:a.received,witness:ob.digest});save();}
 else if(r.sessionId){const a=pin('arrival',r.arrivalDigest);W.arrival(a,r,pkt);}
 if(!r.sessionId&&op==='resume'&&!active.has(r.ticket)&&!r.brokerPid&&!has('exit')){markUnknown(r,'durable grant without observed launch; retained, never replayed');return;}
 if(r.sessionId&&!has('release')&&!stopping){const g=barrierGroup();const ready=!z.barrier||!g.includes(r)||g.length===z.width&&g.every(x=>x.sessionId);if(ready)atomic(f(r,'release'),{ticket:r.ticket,bind:r.binding,epoch:pkt.epoch,t:now()});}
 if(has('release')&&!r.releaseDigest){const ob=rec('release'),a=ob.value;W.release(a,r,pkt);r.releasedAt=a.t;r.releaseDigest=ob.digest;ev('release',r,{releasedAt:a.t,witness:ob.digest});save();}
 else if(r.releaseDigest)W.release(pin('release',r.releaseDigest),r,pkt);
 if(has('durable-return')&&!own(r,'reply')){const ob=rec('durable-return'),m=ob.value;W.returned(m,r,pkt);r.reply=m.answer;r.start=m.begin;r.finish=m.end;r.returnReceived=m.received;r.returnDigest=ob.digest;ev('durable-return',r,{begin:m.begin,end:m.end,received:m.received,witness:ob.digest});save();die('durable');}
 else if(own(r,'reply'))W.returned(pin('durable-return',r.returnDigest),r,pkt);
 if(stopping&&!has('cancel'))atomic(f(r,'cancel'),{ticket:r.ticket,bind:r.binding,epoch:pkt.epoch,t:now()});
 let cancel=null;
 if(has('cancel')&&!r.cancelDigest){const ob=rec('cancel');cancel=ob.value;W.cancellation(cancel,r,pkt);r.cancelDigest=ob.digest;r.cancelRequestedAt=cancel.t;ev('cancel-request',r,{requestedAt:cancel.t,witness:ob.digest});save();}
 else if(r.cancelDigest){cancel=pin('cancel',r.cancelDigest);W.cancellation(cancel,r,pkt);}
 if(!has('exit'))return;
 const exob=rec('exit');ex=exob.value;W.exited(ex,r,pkt,cancel);
 if(!r.exitDigest){r.exitDigest=exob.digest;r.exitedAt=ex.ended;r.exitCode=ex.code;r.exitSignal=ex.signal;r.stopReason=ex.stopReason;r.stopAt=ex.stopAt;ev('observed-exit',r,{ended:ex.ended,exitCode:ex.code,signalled:ex.signal,stopReason:ex.stopReason,witness:exob.digest});save();}
 else W.sameDigest(exob,r.exitDigest);
 }catch(e){return markUnknown(r,'unverified execution source: '+String(e.message).slice(0,180));}
 const success=W.successfulExit(ex,r),operatorStopped=W.operatorSettled(ex);
 if(!success&&!operatorStopped)return markUnknown(r,'unknown role outcome; retained charge and no replay');
 if(r.unknown)return;
 r.settled=true;ev('exit',r,{exitCode:ex.code,signalled:ex.signal,witness:r.exitDigest});
 if(!success){r.result='cancelled';if(r.role==='producer')delete z.credits[r.criterion];ev('cancelled',r);save();return;}
if(r.role==='producer'){
const c=crit(r.criterion),expected=input(c),art={value:oracle(expected),deps:Object.fromEntries(expected.parents.map(p=>[p.id,p.receipt]))};if(hash(pkt.input)!==hash(expected)||canon(r.reply)!==canon(art)){r.result='defect';delete z.credits[c.id];ev('defect',r);save();return;}
z.staged[c.id]={artifact:r.reply,inputHash:hash(expected),sid:r.sessionId,ticket:r.ticket};r.result='checked';ev('check',r);save();die('check');}
else{const id=r.criterion,t=z.staged[id],i=input(crit(id));const evidence=t&&hash([id,i,t.artifact,t.sid]);if(!t||t.sid===r.sessionId||r.reply?.ok!==true||r.reply?.evidence!==evidence||!r.reply.reason||t.inputHash!==hash(i)||oracle(i)!==t.artifact.value){r.result='review-not-accepted';ev('review-not-accepted',r);save();return;}
const receipt=hash([z.run,id,evidence,r.sessionId,t.ticket,r.ticket]);z.accepted[id]={...t.artifact,digest:evidence,receipt,producer:t.ticket,reviewer:r.ticket};delete z.staged[id];r.result='accepted';ev('accept',r,{receipt});save();die('seal');}}
const observedSince=new Map();for(;;){if(fs.existsSync(path.join(work,'stop.json'))&&read(path.join(work,'stop.json')).run===z.run)stopping=true;
for(const r of alive()){scan(r);if(!r.settled&&!r.unknown){const t=observedSince.get(r.ticket)??Date.now();observedSince.set(r.ticket,t);if(Date.now()-t>8500)markUnknown(r,'no observed exit within local deadline');}}
if(stopping){if(alive().some(r=>!r.unknown)){await nap(5);continue;}z.status='stopped';break;}
while(alive().length<z.width){if(fs.existsSync(path.join(work,'stop.json'))&&read(path.join(work,'stop.json')).run===z.run){stopping=true;break;}let c;if(!alive().some(r=>r.role==='reviewer'))c=z.spec.criteria.find(c=>z.staged[c.id]&&!roleLive(c.id,'reviewer')&&attempts(c.id,'reviewer')<z.spec.maxAttempts&&(own(z.credits,c.id)||available()>=1));if(c){launch(c,'reviewer');continue;}
c=z.spec.criteria.find(c=>!z.accepted[c.id]&&!z.staged[c.id]&&!roleLive(c.id,'producer')&&attempts(c.id,'producer')<z.spec.maxAttempts&&c.deps.every(d=>z.accepted[d]));if(c&&available()>=2){launch(c,'producer');continue;}break;}
if(stopping)continue;if(alive().some(r=>!r.unknown)){await nap(5);continue;}if(alive().length){z.status='blocked';z.reason='unresolved possible effect; no automatic replay';break;}
if(z.spec.criteria.every(c=>Object.hasOwn(z.accepted,c.id))){z.status='complete';ev('terminal',{}, {proof:terminalDigest(z)});try{verifyCheckpoint(z,work,source());}catch(e){z.events.pop();z.status='hold';z.reason='terminal proof did not verify: '+e.message;}break;}
if(z.spec.criteria.some(c=>!z.accepted[c.id]&&((!z.staged[c.id]&&attempts(c.id,'producer')>=z.spec.maxAttempts)||(z.staged[c.id]&&attempts(c.id,'reviewer')>=z.spec.maxAttempts)))){z.status='blocked';z.reason='attempt limit';break;}
z.status='capped';z.reason='insufficient reserved producer + fresh review capacity';break;}save();out(show(z));}
export async function main(args){if(process.env.AGORA_WORKER_CONTEXT==='1')throw Error('nested orchestration disabled');let [op,d,...rest]=args;if(!['run','resume','status','stop'].includes(op)||!d)throw Error('Usage: capsule-lab run DIRECTORY PLAN [--serial] | resume DIRECTORY | status DIRECTORY | stop DIRECTORY');if(op==='resume'&&rest.some(o=>!/^--crash=(grant|durable|check|seal|journal-prepared-final|journal-committed-final)$/.test(o)))throw Error('unsupported resume option; width comes from the original plan');const dir=fs.realpathSync(d);if(!fs.statSync(dir).isDirectory())throw Error('private existing directory required');if(op==='stop'){if(rest.length)throw Error('unsupported stop option');const w=path.join(dir,'.agora-data-pilot'),z=read(path.join(w,'state.json'));atomic(path.join(w,'stop.json'),{run:z.run});out({status:'stop-requested'});return;}
const lockfile=path.join(dir,'.agora-data-pilot.lock');const ownLock=fs.readdirSync('/proc/self/fd').some(n=>{try{return fs.readlinkSync('/proc/self/fd/'+n)===lockfile&&fs.readFileSync('/proc/self/fdinfo/'+n,'utf8').split('\n').some(l=>l.startsWith('lock:')&&l.includes('FLOCK')&&l.includes(' WRITE '));}catch{return false;}});if(!ownLock&&process.env.AGORA_LAB_LOCKED==='1')throw Error('exclusive writer lock not inherited');if(!ownLock){const result=spawnSync('/usr/bin/flock',['-n','-E','75','-F',path.join(dir,'.agora-data-pilot.lock'),process.execPath,here,...args],{stdio:'inherit',env:{...process.env,AGORA_LAB_LOCKED:'1'}});if(result.error)throw result.error;process.exitCode=result.status??1;return;}
await controller(op,dir,op==='run'?rest.shift():null,rest);}
if(process.argv[1]&&fs.realpathSync(process.argv[1])===here){try{await main(process.argv.slice(2));}catch(e){out({status:'refused',reason:e.message});process.exitCode=2;}}
