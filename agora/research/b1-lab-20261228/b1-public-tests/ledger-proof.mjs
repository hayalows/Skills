import fs from 'node:fs';import path from 'node:path';
import {atomic,read,hash,canon,validate,oracle} from './common.mjs';
import * as W from './witness.mjs';
const id=v=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v);
function must(v,msg){if(!v)throw Error(msg);}
const eq=(a,b)=>canon(a)===canon(b);
const dent=n=>String(n).padStart(8,'0')+'.json';
const del=file=>{fs.unlinkSync(file);const fd=fs.openSync(path.dirname(file),'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}};
/* Separate, bounded hash chain of canonical checkpoint snapshots. One trusted
 * writer, not an authenticated log against an arbitrary principal that controls
 * all bytes. An immutable marker is written before the materialized state; an
 * interrupted single writer may recover ONLY its exact prepared successor. */
export function journal(work,cut=()=>{}){
 const state=path.join(work,'state.json'),pending=path.join(work,'prepare.json'),dir=path.join(work,'journal');
 let seq=0,head=null;
 const commit=(z,digest)=>{must(z.revision===seq+1&&z.previous===head,'not the exact journal successor');
   const file=path.join(dir,dent(z.revision));must(!fs.existsSync(file),'duplicate journal authority');
   atomic(file,{revision:z.revision,previous:z.previous,digest});seq=z.revision;head=digest;};
 function save(z){z.revision=seq+1;z.previous=head;const digest=hash(z);atomic(pending,z);
   if(z.status==='complete')cut('journal-prepared-final');commit(z,digest);if(z.status==='complete')cut('journal-committed-final');
   atomic(state,z);del(pending);}
 function create(){fs.mkdirSync(dir,{mode:0o700});}
 function load(recover){
  const names=fs.readdirSync(dir).filter(x=>!x.endsWith('.tmp')).sort();
  const entries=[];for(const n of names){
   must(n===dent(seq+1),'missing/unordered journal generation');const e=read(path.join(dir,n),3000);
   must(e.revision===seq+1&&e.previous===head&&/^[0-9a-f]{64}$/.test(e.digest),'invalid journal chain');
   entries.push(e);seq=e.revision;head=e.digest;}
  let z=fs.existsSync(state)?read(state,8*2**20):null;const p=fs.existsSync(pending)?read(pending,8*2**20):null;
  const matches=(x,e)=>!!x&&!!e&&x.revision===e.revision&&x.previous===e.previous&&hash(x)===e.digest;
  const current=seq>0&&matches(z,entries.at(-1));
  if(!p){must(current,'materialized checkpoint does not match durable journal head');return {z};}
  const preparedHash=hash(p),committed=seq>0&&matches(p,entries.at(-1)),successor=p.revision===seq+1&&p.previous===head;
  must(committed||successor,'prepared state is neither durable head nor next generation');
  const previous=committed&&(seq===1?z===null:matches(z,entries.at(-2)));
  must(current||previous||seq===0&&z===null&&successor,'state/prepare relation is not a valid saved transition');
  if(!recover)return {z:z??p,...(!current||successor?{pending:true}:{})};
  if(successor){must(current,'no earlier durable checkpoint to recover');del(pending);return {z};}
  // Only the independently committed digest confers authority.
  if(!current)atomic(state,p);del(pending);return {z:p};
 }
 return {save,load,create};
}

/* A second assertion independent of the snapshot digest. Reconstruct exact
 * accepted authority from plan + event order + actual worker records. */
export function verifyCheckpoint(z,work,source){
 must(z&&z.schema===4&&W.validEpoch(z.epoch)&&z.source===source&&id(z.run)&&z.planHash===hash(z.spec)&&hash(read(z.planPath,65536))===z.planHash,'protected plan/runtime no longer matches');
 validate(z.spec);must(typeof z.serial==='boolean'&&typeof z.barrier==='boolean'&&z.width===(z.serial?1:z.spec.maxConcurrentRoles??2),'effective width or serial selection contradicts immutable plan');
 if(z.barrier)must(z.width>=2&&z.spec.criteria.filter(c=>c.deps.length===0).length>=z.width&&Math.min(z.spec.maxUnits,z.spec.maxSessions)>=2*z.width,'invalid payable rendezvous width');
 const goals=new Map(z.spec.criteria.map(c=>[c.id,c])),has=(o,k)=>Object.hasOwn(o,k);
 must(Array.isArray(z.events)&&Array.isArray(z.ledger)&&z.accepted&&z.staged&&z.credits&&typeof z.status==='string','bad checkpoint shape');
 must(Object.keys(z.accepted).every(k=>goals.has(k))&&Object.keys(z.staged).every(k=>goals.has(k)&&!has(z.accepted,k)),'unexpected/duplicate goal member');
 const rows=new Map(),identities=new Set(),byTicket=new Map(),acceptedByEvent=new Map(),terminal=[];
 const f=(r,n)=>path.join(work,r.ticket,n+'.json'),packets=new Map();
 for(let i=0;i<z.ledger.length;i++){
  const r=z.ledger[i];must(r.index===i+1&&id(r.ticket)&&!rows.has(r.ticket)&&goals.has(r.criterion)&&['producer','reviewer'].includes(r.role)&&typeof r.settled==='boolean','invalid role or duplicate grant');
  rows.set(r.ticket,r);byTicket.set(r.ticket,[]);
  const get=(k,d)=>{const q=W.raw(f(r,k));W.sameDigest(q,d);return q.value;};
  const p=get('packet',r.packetDigest),{bind,...rest}=p;
  W.packet(p,r,z);must(bind===r.binding&&hash(rest)===bind,'changed attempt packet');packets.set(r.ticket,p);
  if(r.sessionId!==null){const a=get('arrival',r.arrivalDigest);W.arrival(a,r,p);must(!identities.has(r.sessionId)&&a.t===r.arrivalAt&&a.received===r.arrivalReceived&&a.brokerPid===r.brokerPid,'changed/duplicate observed identity');identities.add(r.sessionId);}
  if(r.releaseDigest){const a=get('release',r.releaseDigest);W.release(a,r,p);must(a.t===r.releasedAt,'changed release timestamp');}
  if(r.reply!==undefined){const a=get('durable-return',r.returnDigest);W.returned(a,r,p);must(eq(a.answer,r.reply)&&a.begin===r.start&&a.end===r.finish&&a.received===r.returnReceived,'changed returned witness');}
  let cancel=null;if(r.cancelDigest){cancel=get('cancel',r.cancelDigest);W.cancellation(cancel,r,p);must(cancel.t===r.cancelRequestedAt,'changed cancel timestamp');}
  if(r.exitDigest){const a=get('exit',r.exitDigest);W.exited(a,r,p,cancel);must(a.ended===r.exitedAt&&a.code===r.exitCode&&a.signal===r.exitSignal&&a.stopReason===r.stopReason&&a.stopAt===r.stopAt,'changed exit evidence');
    if(r.settled)must(!r.unknown&&(r.result==='cancelled'?W.operatorSettled(a):W.successfulExit(a,r)),'unsettled or contradictory exit witness');
  }else must(!r.settled,'settlement without observed exit');
  if(z.status==='complete')for(const [name,authority] of [['arrival',r.arrivalDigest],['release',r.releaseDigest],['durable-return',r.returnDigest],['cancel',r.cancelDigest],['exit',r.exitDigest]])must(fs.existsSync(f(r,name))===Boolean(authority),'extra/missing operational witness at terminal');
 }
 const live=new Set(),credit=new Map(),produced=new Map(),attempts=new Map();
 const barrierTickets=z.barrier?z.ledger.filter(r=>r.role==='producer').slice(0,z.width).map(r=>r.ticket):[];
 const max=Math.min(z.spec.maxUnits,z.spec.maxSessions);
 let started=0,lastTime=0;
 for(let idx=0;idx<z.events.length;idx++){
  const e=z.events[idx];must(e&&W.tm(e.t)&&e.t>=lastTime&&typeof e.type==='string','invalid or reversed event clock');lastTime=e.t;
  if(e.type==='resume'){must(e.ticket===undefined,'scoped resume not allowed');continue;}
  if(e.type==='terminal'){must(!terminal.length&&live.size===0&&credit.size===0&&acceptedByEvent.size===goals.size&&e.proof===terminalDigest(z),'invalid terminal seal');terminal.push(e);must(idx===z.events.length-1,'event after terminal seal');continue;}
  const r=rows.get(e.ticket);must(r&&e.criterion===r.criterion&&e.role===r.role,'unbound event authority');
  const es=byTicket.get(e.ticket),types=es.map(x=>x.type);must(!types.includes(e.type)||e.type==='unknown','duplicated event');
  if(e.type==='grant'){
    must(!es.length&&!live.has(r.ticket)&&r.index===++started&&e.t>=r.grant&&goals.get(r.criterion).deps.every(k=>acceptedByEvent.has(k)),'premature or duplicate claim');
    const attemptKey=r.criterion+':'+r.role,n=(attempts.get(attemptKey)??0)+1;must(n<=z.spec.maxAttempts,'role attempt overcommit');attempts.set(attemptKey,n);
    if(r.role==='producer'){must(!credit.has(r.criterion)&&!produced.has(r.criterion)&&!acceptedByEvent.has(r.criterion),'double producer authority');credit.set(r.criterion,r.ticket);}
    else{must(![...live].some(t=>rows.get(t).role==='reviewer'),'more than one live reviewer');must(produced.has(r.criterion)&&!acceptedByEvent.has(r.criterion),'review without verified producer');credit.delete(r.criterion);}
    live.add(r.ticket);must(live.size<=z.width&&started+credit.size<=max&&e.held===live.size+credit.size,'role or resource overcommit');
  }else{
   must(types.includes('grant'),'event before grant');
   if(e.type==='arrived')must(live.has(r.ticket)&&id(r.sessionId)&&e.pid===r.pid&&e.childTime===r.arrivalAt&&e.received===r.arrivalReceived&&e.t>=r.arrivalReceived&&e.witness===r.arrivalDigest,'invalid worker arrival event');
   else if(e.type==='release'){must(live.has(r.ticket)&&types.includes('arrived')&&e.releasedAt===r.releasedAt&&e.t>=r.releasedAt&&e.witness===r.releaseDigest,'release without observed arrival');if(barrierTickets.includes(r.ticket))must(barrierTickets.length===z.width&&barrierTickets.every(t=>byTicket.get(t).some(x=>x.type==='arrived')&&rows.get(t).arrivalReceived<=r.releasedAt),'rendezvous released before full width observed');}
   else if(e.type==='durable-return')must(live.has(r.ticket)&&types.includes('arrived')&&types.includes('release')&&r.reply!==undefined&&e.begin===r.start&&e.end===r.finish&&e.received===r.returnReceived&&e.t>=r.returnReceived&&e.witness===r.returnDigest,'return without bound lifecycle');
   else if(e.type==='cancel-request')must(live.has(r.ticket)&&e.requestedAt===r.cancelRequestedAt&&e.t>=r.cancelRequestedAt&&e.witness===r.cancelDigest,'unbound cancellation request');
   else if(e.type==='observed-exit')must(live.has(r.ticket)&&e.ended===r.exitedAt&&e.exitCode===r.exitCode&&e.signalled===r.exitSignal&&e.stopReason===r.stopReason&&e.t>=r.exitedAt&&e.witness===r.exitDigest&&(!r.sessionId||types.includes('arrived'))&&(r.reply===undefined||types.includes('durable-return'))&&(r.stopReason!=='operator-stop'||types.includes('cancel-request')),'invalid observed exit event');
   else if(e.type==='exit'){must(r.settled&&types.includes('observed-exit')&&e.witness===r.exitDigest&&e.exitCode===r.exitCode&&e.signalled===r.exitSignal&&live.delete(r.ticket),'settlement without consistent live exit authority');}
   else if(['check','defect','cancelled','review-not-accepted','accept'].includes(e.type)){
    must(types.includes('exit')&&r.settled,'result before settlement');
    const expectedResult={check:'checked',defect:'defect',cancelled:'cancelled','review-not-accepted':'review-not-accepted',accept:'accepted'}[e.type];
    must(r.result===expectedResult,'result/ledger mismatch');
    if(e.type==='check'){must(r.role==='producer'&&!produced.has(r.criterion),'duplicate checked producer');produced.set(r.criterion,r);}
    if(e.type==='defect')must(r.role==='producer','defective non-producer');if(e.type==='review-not-accepted')must(r.role==='reviewer','invalid review role');
    if(e.type==='cancelled'){const key=r.criterion+':'+r.role;must((attempts.get(key)??0)>0,'cancellation without active attempt accounting');attempts.set(key,attempts.get(key)-1);}
    if(e.type==='defect'||e.type==='cancelled'&&r.role==='producer')credit.delete(r.criterion);
    if(e.type==='accept'){const a=z.accepted[r.criterion],p=produced.get(r.criterion);
      must(r.role==='reviewer'&&p&&a&&a.reviewer===r.ticket&&a.producer===p.ticket&&a.receipt===e.receipt&&!acceptedByEvent.has(r.criterion),'receipt authority missing or duplicate');
      acceptedByEvent.set(r.criterion,r);produced.delete(r.criterion);
    }
   }else if(e.type==='unknown')must(live.has(r.ticket),'unknown outcome is not live');else throw Error('unknown event type');}
  es.push(e);
 }
 for(const r of rows.values()){const types=byTicket.get(r.ticket).map(e=>e.type);must(types.filter(t=>['check','defect','cancelled','review-not-accepted','accept'].includes(t)).length===(r.settled?1:0)&&types.includes('arrived')===(r.sessionId!==null)&&types.includes('durable-return')===(r.reply!==undefined)&&types.includes('release')===Boolean(r.releaseDigest)&&types.includes('cancel-request')===Boolean(r.cancelDigest)&&types.includes('observed-exit')===Boolean(r.exitDigest),'missing or extra witness event');}
 must(started===rows.size&&z.ledger.every(r=>live.has(r.ticket)===!r.settled)&&Object.keys(z.credits).length===credit.size&&Object.keys(z.credits).every(k=>credit.get(k)===z.credits[k]&&rows.get(z.credits[k])?.criterion===k&&rows.get(z.credits[k])?.role==='producer'),'incomplete accounting correspondence');
 must(Object.keys(z.accepted).length===acceptedByEvent.size&&Object.keys(z.staged).length===produced.size,'missing/extra accepted or staged authority');
 const expectedInput=c=>({values:c.values,weights:c.weights??c.deps.map(()=>1),parents:c.deps.map(k=>{must(has(z.accepted,k),'missing predecessor');return {id:k,value:z.accepted[k].value,receipt:z.accepted[k].receipt};})});
 const exactArtifact=inp=>({value:oracle(inp),deps:Object.fromEntries(inp.parents.map(p=>[p.id,p.receipt]))});
 const uniqueReceipts=new Set();
 for(const [k,r] of acceptedByEvent){
  const a=z.accepted[k],pr=rows.get(a.producer),pp=packets.get(a.producer),vp=packets.get(a.reviewer),inp=expectedInput(goals.get(k)),art=exactArtifact(inp);
  must(eq(pp.input,inp)&&eq(vp.input,inp)&&eq(vp.artifact,art)&&vp.producer===pr.sessionId&&pr.sessionId!==r.sessionId&&eq(pr.reply,art)&&a.value===art.value&&eq(a.deps,art.deps),'accepted artifact not bound to exact task/predecessors');
  const digest=hash([k,inp,art,pr.sessionId]),receipt=hash([z.run,k,digest,r.sessionId,a.producer,a.reviewer]);
  must(r.reply?.ok===true&&r.reply.evidence===digest&&typeof r.reply.reason==='string'&&r.reply.reason.length>0&&a.digest===digest&&a.receipt===receipt&&!uniqueReceipts.has(receipt),'missing/incorrect review seal');uniqueReceipts.add(receipt);
 }
 for(const [k,r] of produced){const t=z.staged[k],inp=expectedInput(goals.get(k)),p=packets.get(r.ticket),art=exactArtifact(inp);must(t&&t.ticket===r.ticket&&t.sid===r.sessionId&&t.inputHash===hash(inp)&&eq(p.input,inp)&&eq(r.reply,art)&&eq(t.artifact,art),'staged artifact not bound');}
 if(z.status==='complete')must(terminal.length===1&&acceptedByEvent.size===goals.size&&produced.size===0&&live.size===0&&credit.size===0,'terminal graph/settlement incomplete');
 else must(!terminal.length,'terminal seal with nonterminal status');
 return true;
}
export const terminalDigest=z=>hash([z.schema,z.source,z.width,z.serial,z.barrier,z.run,z.planHash,z.epoch,Object.entries(z.accepted).sort(([a],[b])=>a.localeCompare(b)).map(([id,r])=>[id,r.receipt]),z.ledger.map(r=>[r.ticket,r.result,r.sessionId,r.binding,r.settled,r.packetDigest,r.arrivalDigest??null,r.releaseDigest??null,r.returnDigest??null,r.cancelDigest??null,r.exitDigest??null])]);
