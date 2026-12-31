import {createHash} from 'node:crypto';
import {types} from 'node:util';

const fail = (message) => { throw new Error(message); };
const plain = (o) => !!o && typeof o==='object' && !Array.isArray(o) && Object.getPrototypeOf(o)===Object.prototype;
const integer = (n) => Number.isSafeInteger(n) && n>=0;
const digest = (s) => typeof s==='string' && /^[0-9a-f]{64}$/.test(s);
const label = (s) => typeof s==='string' && s.length>0 && s.length<=256 && !/[\u0000-\u001f\u007f]/.test(s);
const exactKeys = (o,keys) => plain(o) && Object.keys(o).length===keys.length && keys.every(k=>Object.hasOwn(o,k));
const eq = (a,b) => canonical(a)===canonical(b);

// No undefined, getters, inherited fields, nonfinite numbers, cycles, or custom
// serialization. This is a bounded deterministic representation, not source authentication.
function canonical(value){
 let fields=0,total=0;const active=new Set();
 function walk(v,depth){
  if(depth>24 || ++fields>50000) fail('canonical data limit');
  if(v===null||typeof v==='boolean')return JSON.stringify(v);
  if(typeof v==='number'){if(!Number.isSafeInteger(v))fail('canonical number must be a safe integer');return JSON.stringify(v);}
  if(typeof v==='string'){total+=Buffer.byteLength(v);if(total>4*1024*1024)fail('canonical text limit');return JSON.stringify(v);}
  if(!v||typeof v!=='object'||active.has(v))fail('canonical invalid data');
  // This Node intrinsic identifies even revoked proxies without invoking traps.
  if(types.isProxy(v))fail('canonical proxy input is forbidden');
  active.add(v);let result;
  if(Array.isArray(v)){
   if(v.length>50000||Object.keys(v).length!==v.length||Object.getOwnPropertyNames(v).length!==v.length+1||Object.getOwnPropertySymbols(v).length)fail('canonical sparse or extra array fields');
   const items=[];for(let i=0;i<v.length;i++){const p=Object.getOwnPropertyDescriptor(v,String(i));if(!p||!p.enumerable||!('value' in p))fail('canonical invalid array');items.push(walk(p.value,depth+1));}
   result='['+items.join(',')+']';
  }else{
   if(!plain(v)||Object.getOwnPropertySymbols(v).length)fail('canonical invalid object');
   const keys=Object.keys(v).sort();
   if(Object.getOwnPropertyNames(v).length!==keys.length)fail('canonical hidden properties');
   result='{'+keys.map(k=>{const p=Object.getOwnPropertyDescriptor(v,k);if(!p||!('value' in p)||['__proto__','prototype','constructor'].includes(k))fail('canonical unsafe property');return walk(k,depth+1)+':'+walk(p.value,depth+1)}).join(',')+'}';
  }
  active.delete(v);return result;
 }
 return walk(value,0);
}
const hashCanonical = (text) => createHash('sha256').update(text).digest('hex');
// Never read properties from a caller object. Serialize via own data descriptors
// only, then parse a new plain JSON snapshot. Every exported entry point uses it
// (evidenceOf merely hashes the descriptor-validated canonical representation).
const snapshot = (value) => JSON.parse(canonical(value));
export function evidenceOf(v){return hashCanonical(canonical(v));}
export function headOf(state){
 const bytes=canonical(state),safe=JSON.parse(bytes);
 if(!plain(safe)||!integer(safe.revision))fail('invalid state revision');
 return {revision:safe.revision,digest:hashCanonical(bytes)};
}
export function bindingOf(state){
 state=snapshot(state);
 if(!plain(state)||!plain(state.original))fail('invalid binding state');
 const o=state.original;
 return {
  runId:state.runId,planDigest:state.planDigest,index:o.index,criterion:o.criterion,role:o.role,
  logicalAttemptId:o.logicalAttemptId,provider:o.provider,accountScope:o.accountScope,model:o.model,effort:o.effort,
  adapterDigest:o.adapterDigest,sessionId:o.sessionId,inputDigest:o.inputDigest,dependencyDigest:o.dependencyDigest,promptDigest:o.promptDigest,
  writerEpoch:o.writerEpoch,authorityId:o.authorityId
 };
}
const evidenceKeys=['schema','binding','terminalDisposition','returnDigest','artifactDigest','effectScope','settledMicros'];
const witnessKeys=['schema','witnessId','binding','evidenceDigest','fenceDisposition','writerEpoch','authorityId','authorization','observedAtMs'];
const headKeys=['revision','digest'];
export function reconcile(state,intent,ctx){
 state=snapshot(state);intent=snapshot(intent);ctx=snapshot(ctx);
 const actualHead=headOf(state);
 for(const head of [ctx?.head,intent?.expectedHead])
  if(!exactKeys(head,headKeys)||!integer(head.revision)||!digest(head.digest)||!eq(head,actualHead))fail('head mismatch or rollback');
 // ctx.head belongs to the operator authority boundary and must be retained
 // outside the potentially rolled-back state. This pure lab cannot store it.
 if(state.schema!=='reconcile-r1'||state.status!=='incomplete'||!plain(state.original)||state.original.disposition!=='timeout'||state.acceptedReturn!==undefined)fail('state not eligible or replay');
 if(state.stop!==null)fail('operator stop');
 if(!integer(ctx.nowMs)||!integer(state.deadlineMs)||ctx.nowMs>=state.deadlineMs)fail('deadline exceeded');
 // R3 is intentionally one original tail dispatch and ONE reconciliation.
 // An externally retained head authenticates only which bytes are current,
 // not the provenance of arbitrary historical records. This lab has no
 // full multi-dispatch history validator, so it refuses any prior history.
 if(state.policy?.maxReconciliations!==1)fail('recovery quota must authorize exactly one recovery');
 if(state.reconciliationCount!==0||!Array.isArray(state.recoveries)||state.recoveries.length!==0)fail('prior reconciliation history is outside one-recovery scope');
 // Projection contract: product attempts and transport-continuation segments
 // are disjoint subsets of previously admitted physical dispatches. Their
 // sum cannot exceed physical count. We do not claim a complete ledger audit.
 if(!integer(state.revision+1)||!integer(state.dispatchCount)||state.dispatchCount!==state.original.index||
    !integer(state.productAttempts)||!integer(state.transportContinuations)||
    state.transportContinuations>state.dispatchCount||state.productAttempts>state.dispatchCount-state.transportContinuations||
    !Array.isArray(state.receipts))fail('invalid immutable physical accounting projection');
 const o=state.original;
 if(o.observedIdentity!=='exact'||!label(o.sessionId)||!integer(o.index)||o.index===0||!integer(o.writerEpoch)||!['producer','verifier'].includes(o.role))fail('original identity not exact');
 const binding=bindingOf(state);
 for(const k of ['runId','criterion','logicalAttemptId','provider','accountScope','model','effort','authorityId'])if(!label(binding[k]))fail('invalid binding identity: '+k);
 for(const k of ['planDigest','adapterDigest','inputDigest','dependencyDigest','promptDigest'])if(!digest(binding[k]))fail('invalid binding digest: '+k);
 const e=intent.evidence;
 if(!exactKeys(e,evidenceKeys)||e.schema!=='terminal-return-v1'||e.terminalDisposition!=='complete')fail('exact original terminal success required');
 if(e.effectScope!=='local-declared-artifact')fail('effect scope unsupported');
 if(o.cost?.known!==true||!integer(o.cost.settledMicros)||!integer(state.spentMicros)||state.spentMicros<o.cost.settledMicros||state.reservedMicros!==0||e.settledMicros!==o.cost.settledMicros)fail('cost unresolved or contradictory');
 if(!digest(e.returnDigest)||!digest(e.artifactDigest)||!eq(e.binding,binding))fail('original binding or return digest mismatch');
 const w=ctx.trustedWitness;
 if(!w)fail('trusted witness required');
 if(!exactKeys(intent,['expectedHead','evidence']))fail('unexpected intent fields');
 if(!exactKeys(w,witnessKeys)||w.schema!=='trusted-fence-witness-v1'||!label(w.witnessId))fail('trusted witness required');
 if(w.authorization!=='reconcile-existing-return-only')fail('operator authorization scope mismatch');
 if(w.fenceDisposition!=='revoked-and-drained'||w.writerEpoch!==o.writerEpoch||w.authorityId!==o.authorityId)fail('writer fence not independently established');
 if(!integer(w.observedAtMs)||w.observedAtMs>ctx.nowMs)fail('witness time invalid');
 if(!eq(w.binding,binding))fail('witness binding mismatch');
 const eDigest=evidenceOf(e);
 if(w.evidenceDigest!==eDigest)fail('witness evidence digest mismatch');
 const next=structuredClone(state);
 next.revision+=1;
 next.reconciliationCount+=1;
 next.status='pending-executable-check';
 next.acceptedReturn={dispatchIndex:o.index,sessionId:o.sessionId,logicalAttemptId:o.logicalAttemptId,role:o.role,returnDigest:e.returnDigest,artifactDigest:e.artifactDigest,evidenceDigest:eDigest,witnessId:w.witnessId,requiresExecutableCheck:true,requiresFreshBoundReview:true};
 const body={
  schema:'recovery-record-r3',previousRecoveryDigest:null,priorHead:actualHead,revision:next.revision,
  dispatchIndex:o.index,sessionId:o.sessionId,binding,
  evidenceDigest:eDigest,witnessId:w.witnessId,witnessDigest:evidenceOf(w),
  writerFence:w.fenceDisposition,settledMicros:o.cost.settledMicros,
  returnDigest:e.returnDigest,artifactDigest:e.artifactDigest,disposition:'return-pending-executable-check'
 };
 next.recoveries.push({...body,recordDigest:evidenceOf(body)});
 return {state:next,nextHead:headOf(next)};
}
