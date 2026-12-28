// C1 immutable event journal and deterministic proof replay. Local trusted writer only.
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {PROTOCOL,MAX_WITNESS,sha,bytes,digest,strict,exact,uuid,isSha,assert,plan,packet,witness,assess,wrap} from './protocol.mjs';
import {integer,canon} from '../capsule-lab/common.mjs';
export const SCHEMA='agora-c1-host-journal-v1';
export const monotonic=()=>Number(process.hrtime.bigint()/1000000n);
export const own=(o,k)=>Object.hasOwn(o,k);
export const live=z=>z.ledger.filter(g=>!g.settled);
export const pending=z=>live(z).filter(g=>g.intentId&&!g.admissionDigest);
export const unknown=z=>live(z).filter(g=>g.uncertain);
export const charged=z=>z.ledger.length+Object.keys(z.credits).length;
export const expired=(z,at,wall=Date.now())=>at>=z.deadlineAt||wall>=z.deadlineWall;
const find=(z,t)=>{const g=z.ledger.find(x=>x.ticket===t);assert(g,'unknown ticket');return g;};
export const fenced=(z,at,wall=Date.now())=>z.stopped||z.needsResume||z.disputes.length>0||unknown(z).length>0||pending(z).length>0||expired(z,at,wall)||!!z.seal;
export function next(z,at,wall=Date.now()){
 if(fenced(z,at,wall)||live(z).length>=z.plan.width)return null;
 const has=(id,role)=>z.ledger.some(g=>g.criterion===id&&g.role===role);
 if(!live(z).some(g=>g.role==='reviewer')){
   const c=z.plan.criteria.find(c=>own(z.staged,c.id)&&own(z.credits,c.id)&&!has(c.id,'reviewer'));
   if(c)return {criterion:c.id,role:'reviewer'};
 }
 const c=z.plan.criteria.find(c=>!has(c.id,'producer'));
 if(c&&charged(z)+2<=4)return {criterion:c.id,role:'producer'};
 return null;
}
const same=(a,b)=>canon(a)===canon(b);
function rawBytes(w){exact(w,['b64','digest']);assert(typeof w.b64==='string'&&w.b64.length<=Math.ceil(MAX_WITNESS/3)*4&&isSha(w.digest),'bad witness bytes');const b=Buffer.from(w.b64,'base64');assert(b.length>0&&b.length<=MAX_WITNESS&&b.toString('base64')===w.b64&&sha(b)===w.digest,'exact witness bytes changed');return b;}
const decision=(type,reason)=>({type,reason});
function identityConflict(z,g,a){
 for(const k of ['hostRoleId','hostExecutionId']){
  if(!own(a,k))continue;
  if(g[k]!==undefined&&g[k]!==a[k])return true;
  if(z.ledger.some(x=>x!==g&&x[k]===a[k]))return true;
 }
 return false;
}
export function classify(z,g,kind,b){
 const wd=sha(b);if(g.witnesses.some(x=>x.kind===kind&&x.digest===wd))return {type:'duplicate'};
 let a;
 try{a=witness(b,kind);}catch(e){
   return decision(g.settled||!g.intentId?'dispute':'uncertain','unverified '+kind+' witness: '+String(e.message).slice(0,160));
 }
 if(!g.intentId||a.ticket!==g.ticket||a.intentId!==g.intentId||a.packetDigest!==g.packetDigest||a.routeDigest!==z.routeDigest)return decision('dispute','witness outside exact committed ticket/intent/packet/route');
 if(identityConflict(z,g,a))return decision('dispute','conflicting or reused host identity');
 if(kind==='admission'){
   if(g.admissionDigest||g.settled)return decision('dispute','conflicting admission after exact admission or terminal');
   if(a.outcome==='unknown')return {type:'unknown-admission',...('hostRoleId'in a?{hostRoleId:a.hostRoleId}:{}),...('hostExecutionId'in a?{hostExecutionId:a.hostExecutionId}:{}),observationDigest:a.observationDigest};
   if(a.outcome==='not-admitted'){
     if(g.hostRoleId!==undefined||g.hostExecutionId!==undefined)return decision('dispute','negative admission contradicts observed identity');
     return {type:'not-admitted',observationDigest:a.observationDigest};
   }
   return {type:'admitted',hostRoleId:a.hostRoleId,hostExecutionId:a.hostExecutionId,observationDigest:a.observationDigest};
 }
 if(g.settled)return decision('dispute','conflicting terminal observation');
 if(!g.admissionDigest||a.hostRoleId!==g.hostRoleId||a.hostExecutionId!==g.hostExecutionId)return decision('dispute','terminal not bound to exactly admitted host execution');
 if(a.outcome==='unknown')return {type:'unknown-terminal',observationDigest:a.observationDigest};
 if(z.ledger.some(x=>x!==g&&x.finalEventId===a.finalEventId))return decision('dispute','reused terminal event identity');
 const observed={};for(const k of ['startedAtMs','completedAtMs','durationMs'])if(own(a,k))observed[k]=a[k];
 return {type:'terminal',finalEventId:a.finalEventId,observationDigest:a.observationDigest,rawFinalDigest:a.rawFinalDigest??null,outcome:a.outcome,observed,assessment:assess(z,g,a,wd)};
}
function invariant(z){
 assert(charged(z)<=4&&live(z).length<=z.plan.width&&live(z).filter(g=>g.role==='reviewer').length<=1,'role cap invariant');
 assert(new Set(z.ledger.map(g=>g.ticket)).size===z.ledger.length,'duplicate ticket');
 for(const c of z.plan.criteria){
   const ids=z.ledger.filter(g=>g.criterion===c.id);
   assert(ids.filter(g=>g.role==='producer').length<=1&&ids.filter(g=>g.role==='reviewer').length<=1,'attempt cap invariant');
   if(own(z.credits,c.id))assert(ids.some(g=>g.ticket===z.credits[c.id]&&g.role==='producer')&&!ids.some(g=>g.role==='reviewer'),'invalid escrow credit');
 }
 for(const k of ['hostRoleId','hostExecutionId','finalEventId','intentId']){
  const a=z.ledger.map(g=>g[k]).filter(v=>v!==undefined);assert(new Set(a).size===a.length,'identity uniqueness invariant');
 }
}
export function canSeal(z,at,wall=Date.now()){return !z.seal&&!fenced(z,at,wall)&&!live(z).length&&Object.keys(z.credits).length===0&&z.ledger.length===4&&z.plan.criteria.every(c=>own(z.accepted,c.id));}
export function sealBinding(z,previous){return {schema:SCHEMA,protocol:PROTOCOL,runId:z.runId,planDigest:z.planDigest,sourceDigest:z.sourceDigest,routeDigest:z.routeDigest,epoch:z.epoch,width:z.plan.width,deadlineAt:z.deadlineAt,deadlineWall:z.deadlineWall,lastEventDigest:previous,credits:Object.keys(z.credits).length,grants:z.ledger.length,receipts:z.plan.criteria.map(c=>[c.id,z.accepted[c.id].receipt])};}
export function apply(z,e,p,source){
 exact(e,['schema','seq','previous','atMono','atWall','type','data']);assert(e.schema===SCHEMA&&integer(e.atMono,0,Number.MAX_SAFE_INTEGER)&&integer(e.atWall,0,Number.MAX_SAFE_INTEGER),'invalid event metadata');
 const d=e.data;
 if(!z){
   assert(e.type==='genesis'&&e.seq===1&&e.previous===null,'invalid genesis');
   exact(d,['runId','epoch','sourceDigest','planDigest','routeDigest','deadlineAt','deadlineWall']);
   assert(uuid(d.runId)&&isSha(d.epoch)&&d.sourceDigest===source&&d.planDigest===p.hash&&d.routeDigest===digest(p.value.route)&&d.deadlineAt===e.atMono+p.value.deadlineMs&&d.deadlineWall===e.atWall+p.value.deadlineMs,'immutable plan/source/route/epoch pin mismatch');
   return {...d,plan:p.value,createdAt:e.atMono,createdWall:e.atWall,atMono:e.atMono,stopped:false,needsResume:false,ledger:[],staged:Object.create(null),accepted:Object.create(null),credits:Object.create(null),disputes:[],seal:null};
 }
 assert(e.atMono>=z.atMono,'event chronology reversed');z.atMono=e.atMono;z.lastType=e.type;
 if(e.type==='grant'){
   exact(d,['ticket','criterion','role','packet','packetB64','packetDigest']);const n=next(z,e.atMono,e.atWall);
   assert(n&&d.criterion===n.criterion&&d.role===n.role&&uuid(d.ticket),'grant violates schedule or cap');
   const g=packet(z,d.criterion,d.role,d.ticket);assert(same(g,{packet:d.packet,packetB64:d.packetB64,packetDigest:d.packetDigest}),'grant packet changed');
   assert(!z.ledger.some(x=>x.ticket===d.ticket),'duplicate grant');z.ledger.push({...d,grantedAt:e.atMono,grantSeq:e.seq,settled:false,witnesses:[]});
   if(d.role==='producer')z.credits[d.criterion]=d.ticket;else delete z.credits[d.criterion];
 }else if(e.type==='intent'){
   exact(d,['ticket','intentId','packetDigest','routeDigest']);const g=find(z,d.ticket);
   assert(!fenced(z,e.atMono,e.atWall)&&!g.settled&&!g.intentId&&uuid(d.intentId)&&d.packetDigest===g.packetDigest&&d.routeDigest===z.routeDigest,'intent lacks fresh authorized offer');
   g.intentId=d.intentId;g.intentSeq=e.seq;g.intentAt=e.atMono;
 }else if(e.type==='witness'){
   exact(d,['ticket','kind','raw','decision']);assert(['admission','terminal'].includes(d.kind),'unsupported witness kind');const g=find(z,d.ticket),b=rawBytes(d.raw);
   const q=classify(z,g,d.kind,b);assert(q.type!=='duplicate'&&same(q,d.decision),'witness decision replay mismatch');
   g.witnesses.push({kind:d.kind,digest:d.raw.digest,seq:e.seq,type:q.type});
   if(q.type==='dispute'){
     z.disputes.push({ticket:d.ticket,kind:d.kind,digest:d.raw.digest,reason:q.reason,seq:e.seq});z.needsResume=true;
     if(!g.settled){g.uncertain=q.reason;}
   }else if(q.type==='uncertain'||q.type==='unknown-admission'||q.type==='unknown-terminal'){
     if(own(q,'hostRoleId'))g.hostRoleId=q.hostRoleId;if(own(q,'hostExecutionId'))g.hostExecutionId=q.hostExecutionId;
     g.uncertain=q.reason??q.type;z.needsResume=true;
   }else if(q.type==='admitted'){
     g.hostRoleId=q.hostRoleId;g.hostExecutionId=q.hostExecutionId;g.admissionDigest=d.raw.digest;g.admissionSeq=e.seq;g.admissionObservationDigest=q.observationDigest;delete g.uncertain;
   }else if(q.type==='not-admitted'){
     g.settled=true;g.result='not-admitted';g.nonadmissionDigest=d.raw.digest;delete g.uncertain;if(g.role==='producer')delete z.credits[g.criterion];
   }else if(q.type==='terminal'){
     g.settled=true;g.finalEventId=q.finalEventId;g.terminalDigest=d.raw.digest;g.terminalObservationDigest=q.observationDigest;g.rawFinalDigest=q.rawFinalDigest;g.terminalSeq=e.seq;g.observed=q.observed;g.outcome=q.outcome;g.result=q.assessment.result;g.assessment=q.assessment;delete g.uncertain;
     if(g.result==='checked')z.staged[g.criterion]=q.assessment.staged;
     else if(g.result==='accepted'){z.accepted[g.criterion]=q.assessment.accepted;delete z.staged[g.criterion];}
     else if(g.role==='producer')delete z.credits[g.criterion];
   }else throw Error('unsupported witness decision');
 }else if(e.type==='input-unconfirmed'){
   exact(d,['ticket','kind','prefixDigest','prefixBytes']);const g=find(z,d.ticket);
   assert(['admission','terminal'].includes(d.kind)&&isSha(d.prefixDigest)&&[0,MAX_WITNESS+1].includes(d.prefixBytes)&&g.intentId&&!g.settled,'unconfirmed input not tied to a live intent');
   g.uncertain='absent or oversized witness; no complete host observation retained';z.needsResume=true;
 }else if(e.type==='lost-intent'){
   exact(d,['ticket']);const g=find(z,d.ticket);assert(g.intentId&&!g.admissionDigest&&!g.settled&&!g.uncertain,'no unresolved launch intent');g.uncertain='launch intent committed without exact observed admission';z.needsResume=true;
 }else if(e.type==='stop'){
   exact(d,[]);assert(!z.stopped&&!z.seal,'stop is not a new grant');z.stopped=true;
 }else if(e.type==='resume'){
   exact(d,[]);assert((z.stopped||z.needsResume)&&!unknown(z).length&&!pending(z).length&&!z.disputes.length&&!expired(z,e.atMono,e.atWall)&&!z.seal,'resume would bypass a durable fence');z.stopped=false;z.needsResume=false;
 }else if(e.type==='seal'){
   exact(d,['binding','proof']);assert(canSeal(z,e.atMono,e.atWall)&&same(d.binding,sealBinding(z,e.previous))&&d.proof===digest(d.binding),'unverified terminal seal');z.seal={...d,seq:e.seq};
 }else throw Error('unrecognized event type');
 invariant(z);return z;
}
export const safeDir=d=>{const s=fs.lstatSync(d);assert(s.isDirectory()&&!s.isSymbolicLink()&&(s.mode&0o077)===0&&s.uid===process.getuid(),'private owner-only local directory required: '+path.basename(d));};
export function readFile(f,max=MAX_WITNESS){
 const s=fs.lstatSync(f);assert(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1&&s.size<=max&&(s.mode&0o077)===0&&s.uid===process.getuid(),'invalid or nonprivate pinned file: '+path.basename(f));const b=fs.readFileSync(f);assert(b.length>0&&b.length<=max,'invalid pinned byte length');return b;
}
export function fsyncDir(d){const fd=fs.openSync(d,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
export function atomic(file,b,replace=false){
 assert(Buffer.isBuffer(b),'bytes required');if(!replace)assert(!fs.existsSync(file),'exclusive record already exists');
 const tmp=path.join(path.dirname(file),'.tmp-'+randomUUID()),fd=fs.openSync(tmp,'wx',0o600);try{fs.writeFileSync(fd,b);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
 fs.renameSync(tmp,file);fsyncDir(path.dirname(file));
}
const filename=n=>String(n).padStart(6,'0')+'.json';
const RECORD_MAX=256*1024, MAX_RECORDS=256;
export class Journal{
 constructor(dir,source){this.dir=dir;this.work=path.join(dir,'.agora-c1-relay');this.events=path.join(this.work,'events');this.head=path.join(this.work,'head.json');this.planFile=path.join(this.work,'plan.json');this.source=source;}
 make(type,data){return {schema:SCHEMA,seq:this.seq+1,previous:this.headDigest,atMono:monotonic(),atWall:Date.now(),type,data};}
 init(raw,epoch){
   assert(!fs.existsSync(this.work),'existing relay; never create a replacement run');
   this.p={value:plan(raw),hash:sha(raw)};this.seq=0;this.headDigest=null;this.z=null;
   fs.mkdirSync(this.work,{mode:0o700});fsyncDir(this.dir);fs.mkdirSync(this.events,{mode:0o700});fsyncDir(this.work);
   atomic(this.planFile,raw);const e=this.make('genesis',{});e.data={runId:randomUUID(),epoch,sourceDigest:this.source,planDigest:this.p.hash,routeDigest:digest(this.p.value.route),deadlineAt:e.atMono+this.p.value.deadlineMs,deadlineWall:e.atWall+this.p.value.deadlineMs};this.commit(e);
 }
 load(){
   safeDir(this.work);safeDir(this.events);this.p={};const raw=readFile(this.planFile,65536);this.p={value:plan(raw),hash:sha(raw)};
   const h=exact(strict(readFile(this.head,1024),1024),['schema','seq','digest']);
   assert(h.schema===SCHEMA&&integer(h.seq,1,MAX_RECORDS)&&isSha(h.digest),'invalid ledger anchor');
   const names=fs.readdirSync(this.events);for(const n of names){
     if(/^\.tmp-[a-f0-9-]{36}$/.test(n)){const s=fs.lstatSync(path.join(this.events,n));assert(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1&&s.uid===process.getuid()&&(s.mode&0o077)===0&&s.size<=RECORD_MAX,'invalid orphan temporary');continue;}
     assert(/^\d{6}\.json$/.test(n),'unexpected event file');
   }
   const records=names.filter(n=>/^\d{6}\.json$/.test(n)).sort();
   assert(records.length>=h.seq&&records.length<=h.seq+1&&records.every((n,i)=>n===filename(i+1)),'missing or noncontiguous event record');
   this.seq=0;this.headDigest=null;this.z=null;this.prepared=null;
   for(let i=0;i<records.length;i++){
     const b=readFile(path.join(this.events,records[i]),RECORD_MAX), e=strict(b,RECORD_MAX);
     assert(e.seq===i+1&&e.previous===this.headDigest,'event hash chain broken');const sh=sha(b);
     if(i>=h.seq){this.prepared={e,sh};apply(structuredClone(this.z),e,this.p,this.source);break;}
     this.z=apply(this.z,e,this.p,this.source);this.seq=e.seq;this.headDigest=sh;
   }
   assert(this.seq===h.seq&&this.headDigest===h.digest,'event anchor mismatch');
   return this;
 }
 commit(e){
   assert(e.seq===this.seq+1&&e.previous===this.headDigest&&e.seq<=MAX_RECORDS,'event limit or stale writer');const nextState=apply(structuredClone(this.z),e,this.p,this.source),b=bytes(e),sh=sha(b);
   assert(b.length<=RECORD_MAX,'event too large');atomic(path.join(this.events,filename(e.seq)),b);
   atomic(this.head,bytes({schema:SCHEMA,seq:e.seq,digest:sh}),true);
   this.z=nextState;this.seq=e.seq;this.headDigest=sh;
 }
 append(type,data){this.commit(this.make(type,data));}
 recover(){
   assert(this.prepared,'no prepared transition');const {e,sh}=this.prepared,nextState=apply(structuredClone(this.z),e,this.p,this.source);
   atomic(this.head,bytes({schema:SCHEMA,seq:e.seq,digest:sh}),true);this.z=nextState;this.seq=e.seq;this.headDigest=sh;this.prepared=null;
 }
}
