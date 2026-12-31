import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {reconcile, headOf, bindingOf, evidenceOf} from './reconciliation.mjs';
const D=s=>createHash('sha256').update(s).digest('hex');
const copy=structuredClone;
function fixture(){
 const state={
  schema:'reconcile-r1',runId:'fixture-run',planDigest:D('frozen plan'),revision:14,
  status:'incomplete',stop:null,deadlineMs:1000,policy:{maxReconciliations:1},
  original:{index:3,criterion:'B',role:'producer',logicalAttemptId:'A3',provider:'synthetic',accountScope:'account-1',model:'model-1',effort:'max',adapterDigest:D('adapter'),sessionId:'provider-original-session',observedIdentity:'exact',inputDigest:D('frozen inputs'),dependencyDigest:D('frozen predecessor'),promptDigest:D('frozen exact intent'),writerEpoch:2,authorityId:'scratch-epoch-2',disposition:'timeout',cost:{known:true,settledMicros:12400}},
  receipts:[{criterion:'A',artifactDigest:D('original verified A'),reviewDigest:D('independent review A')}],
  dispatchCount:3,productAttempts:2,transportContinuations:0,spentMicros:12400,reservedMicros:0,
  reconciliationCount:0,recoveries:[]
 };
 const binding=bindingOf(state);
 const evidence={schema:'terminal-return-v1',binding,terminalDisposition:'complete',returnDigest:D('authoritative returned packet'),artifactDigest:D('original exact bytes'),effectScope:'local-declared-artifact',settledMicros:12400};
 const evidenceDigest=evidenceOf(evidence);
 const witness={schema:'trusted-fence-witness-v1',witnessId:'operator-witness-001',binding,evidenceDigest,fenceDisposition:'revoked-and-drained',writerEpoch:2,authorityId:'scratch-epoch-2',authorization:'reconcile-existing-return-only',observedAtMs:900};
 const ctx={head:headOf(state),trustedWitness:witness,nowMs:950};
 const intent={expectedHead:ctx.head,evidence};
 return {state,ctx,intent};
}
function reject(mut,rx){
 const f=fixture();mut(f);const before=copy(f.state);assert.throws(()=>reconcile(f.state,f.intent,f.ctx),rx);assert.deepEqual(f.state,before);
}
test('exact, terminal original + separately trusted fence -> only pending executable check, immutable history, no dispatch/repair/refund',()=>{
 const f=fixture(),before=copy(f.state),r=reconcile(f.state,f.intent,f.ctx);
 assert.deepEqual(f.state,before);assert.equal(r.state.status,'pending-executable-check');assert.equal(r.state.original.disposition,'timeout');
 for(const k of ['original','receipts','dispatchCount','productAttempts','transportContinuations','spentMicros','reservedMicros','policy','planDigest'])assert.deepEqual(r.state[k],before[k]);
 assert.equal(r.state.reconciliationCount,1);assert.equal(r.state.revision,15);assert.deepEqual(r.nextHead,headOf(r.state));
 assert.equal(r.state.acceptedReturn.dispatchIndex,3);assert.equal(r.state.acceptedReturn.sessionId,f.state.original.sessionId);
 assert.equal(r.state.acceptedReturn.artifactDigest,f.intent.evidence.artifactDigest);
 assert.equal(r.state.currentVerification,undefined);assert.equal(r.state.recoveries[0].priorHead.digest, f.ctx.head.digest);
});
test('witness absent, request self-attestation or non-fenced direct client are insufficient',()=>{
 reject(f=>delete f.ctx.trustedWitness,/trusted witness/);
 reject(f=>{f.intent.trustedWitness=f.ctx.trustedWitness;delete f.ctx.trustedWitness},/trusted witness/);
 reject(f=>f.ctx.trustedWitness.fenceDisposition='client-closed',/fence/);
});
test('ambiguous/missing observed original session is never reconciled, even if evidence self-consistent',()=>{
 reject(f=>{f.state.original.observedIdentity='ambiguous'; f.ctx.head=headOf(f.state); f.intent.expectedHead=f.ctx.head},/identity/);
 reject(f=>{f.state.original.sessionId='';f.ctx.head=headOf(f.state);f.intent.expectedHead=f.ctx.head},/identity/);
});
for(const key of ['provider','accountScope','model','effort','sessionId','role','criterion','logicalAttemptId','adapterDigest','inputDigest','dependencyDigest','promptDigest','authorityId','writerEpoch']){
 test('reject changed original binding: '+key,()=>{
  reject(f=>{f.intent.evidence.binding={...f.intent.evidence.binding,[key]:key==='writerEpoch'?3:'changed'};f.ctx.trustedWitness.evidenceDigest=evidenceOf(f.intent.evidence)},/binding/);
 });
}
test('terminal return digest or artifact digest changed: witness exact evidence digest mismatch',()=>{
 reject(f=>f.intent.evidence.artifactDigest=D('substituted artifact'),/evidence/);
 reject(f=>f.intent.evidence.returnDigest=D('substituted return'),/evidence/);
});
test('authoritative terminal success required; not active/failed/unknown or progress',()=>{
 for(const disposition of ['active','failed','unknown','progress'])reject(f=>f.intent.evidence.terminalDisposition=disposition,/terminal/);
});
test('wrong fence epoch/authority or explicit operator authorization scope',()=>{
 reject(f=>f.ctx.trustedWitness.writerEpoch=3,/fence/);
 reject(f=>f.ctx.trustedWitness.authorityId='other-owner',/fence/);
 reject(f=>f.ctx.trustedWitness.authorization='continue-session',/authorization/);
});
test('replay and rollback rejected even when same cost/session count',()=>{
 const f=fixture(),r=reconcile(f.state,f.intent,f.ctx);
 assert.throws(()=>reconcile(f.state,f.intent,{...f.ctx,head:r.nextHead}),/head/);
 assert.throws(()=>reconcile(r.state,f.intent,{...f.ctx,head:r.nextHead}),/head/);
 const replay={...f.intent,expectedHead:r.nextHead};assert.throws(()=>reconcile(r.state,replay,{...f.ctx,head:r.nextHead}),/state|replay|quota/);
});
test('same revision different digest and stale expected head rejected',()=>{
 reject(f=>f.state.receipts[0].reviewDigest=D('tampered'),/head/);
 reject(f=>f.intent.expectedHead={...f.ctx.head,revision:13},/head/);
});
test('no quota, STOP, expiry, unknown cost, residual reservation or changed cost remain hold',()=>{
 reject(f=>{f.state.policy.maxReconciliations=0;f.ctx.head=headOf(f.state);f.intent.expectedHead=f.ctx.head},/quota/);
 reject(f=>{f.state.stop='operator';f.ctx.head=headOf(f.state);f.intent.expectedHead=f.ctx.head},/stop/);
 reject(f=>f.ctx.nowMs=1000,/deadline/);
 reject(f=>{f.state.original.cost.known=false;f.ctx.head=headOf(f.state);f.intent.expectedHead=f.ctx.head},/cost/);
 reject(f=>{f.state.reservedMicros=1;f.ctx.head=headOf(f.state);f.intent.expectedHead=f.ctx.head},/cost/);
 reject(f=>f.intent.evidence.settledMicros=12300,/cost/);
});
test('side-effectful scope and witness issued beyond observation window denied',()=>{
 reject(f=>f.intent.evidence.effectScope='external-effect',/scope/);
 reject(f=>f.ctx.trustedWitness.observedAtMs=951,/witness time/);
});
test('canonical key ordering gives stable digest, rejects unsafe data',()=>{
 const f=fixture();assert.deepEqual(headOf({...f.state,receipts:copy(f.state.receipts)}),headOf(f.state));
 assert.equal(evidenceOf({b:2,a:1}),evidenceOf({a:1,b:2}));
 assert.throws(()=>evidenceOf({a:Infinity}),/canonical/);assert.throws(()=>evidenceOf({a:undefined}),/canonical/);
});
test('reject accessors before invoking them, including witness and array fields',()=>{
 let called=false;
 const arr=[1];Object.defineProperty(arr,'0',{enumerable:true,get(){called=true;return 1}});
 assert.throws(()=>evidenceOf(arr),/canonical/);assert.equal(called,false);
 const f=fixture();Object.defineProperty(f.ctx.trustedWitness,'schema',{enumerable:true,get(){called=true;return 'trusted-fence-witness-v1'}});
 assert.throws(()=>reconcile(f.state,f.intent,f.ctx),/canonical/);assert.equal(called,false);
});
test('non-JSON hidden fields and symbols cannot evade canonical digest',()=>{
 const o={a:1};Object.defineProperty(o,'hidden',{value:2});assert.throws(()=>evidenceOf(o),/canonical/);
 const arr=[1];arr[Symbol('private')]=2;assert.throws(()=>evidenceOf(arr),/canonical/);
});
test('extra request or evidence authority fields never masquerade as trusted evidence',()=>{
 reject(f=>f.intent.evidence.providerClaimsFence=true,/terminal/);
 reject(f=>f.intent.trustedWitness=f.ctx.trustedWitness,/intent/);
 reject(f=>f.ctx.trustedWitness.binding={...f.ctx.trustedWitness.binding,sessionId:'different-session'},/witness binding/);
});
test('R2 headOf and reconcile reject state revision accessor without executing',()=>{
 const f=fixture();let reads=0;
 Object.defineProperty(f.state,'revision',{enumerable:true,get(){reads++;return 14}});
 assert.throws(()=>headOf(f.state),/canonical/);assert.equal(reads,0);
 assert.throws(()=>reconcile(f.state,f.intent,f.ctx),/canonical/);assert.equal(reads,0);
});
test('R2 bindingOf rejects both root and nested accessors before reading values',()=>{
 let reads=0;
 const f=fixture(),original=f.state.original;
 Object.defineProperty(f.state,'original',{enumerable:true,get(){reads++;return original}});
 assert.throws(()=>bindingOf(f.state),/canonical/);assert.equal(reads,0);
 const g=fixture();Object.defineProperty(g.state.original,'sessionId',{enumerable:true,get(){reads++;return 'provider-original-session'}});
 assert.throws(()=>bindingOf(g.state),/canonical/);assert.equal(reads,0);
});
test('R2 all public data boundaries reject proxies before activating traps, including nested and revoked ones',()=>{
 let traps=0;
 const handler={get(){traps++;throw Error('trap')},ownKeys(){traps++;throw Error('trap')},getPrototypeOf(){traps++;throw Error('trap')},getOwnPropertyDescriptor(){traps++;throw Error('trap')}};
 const f=fixture(),outer=new Proxy(f.state,handler);
 for(const fn of [()=>headOf(outer),()=>bindingOf(outer),()=>evidenceOf(outer),()=>reconcile(outer,f.intent,f.ctx)])assert.throws(fn,/canonical.*proxy/i);
 const nested={...f.state,receipts:new Proxy(f.state.receipts,handler)};assert.throws(()=>headOf(nested),/canonical.*proxy/i);
 const p=Proxy.revocable(f.ctx,handler);p.revoke();assert.throws(()=>reconcile(f.state,f.intent,p.proxy),/canonical.*proxy/i);
 assert.equal(traps,0);
});
test('R2 canonical snapshots reject getter in any part of original or intent or current authority',()=>{
 for(const field of ['head','expectedHead','original']){
  const f=fixture();let reads=0;let obj=field==='head'?f.ctx:field==='expectedHead'?f.intent:f.state;
  const value=obj[field];Object.defineProperty(obj,field,{enumerable:true,get(){reads++;return value}});
  assert.throws(()=>reconcile(f.state,f.intent,f.ctx),/canonical/);assert.equal(reads,0);
 }
});
function reanchor(f){f.ctx.head=headOf(f.state);f.intent.expectedHead=f.ctx.head;}
test('R3 scope permits exactly one reconciliation; increased quota is not extra authority',()=>{
 reject(f=>{f.state.policy.maxReconciliations=2;reanchor(f)},/quota|one recovery/);
 reject(f=>{f.state.policy.maxReconciliations=1000;reanchor(f)},/quota|one recovery/);
});
test('R3 any preexisting or contradictory recovery history is refused, including malformed trusted current state',()=>{
 for(const recovery of [{},{schema:'made-up',revision:14},{witnessId:'other',evidenceDigest:D('other')}]){
  reject(f=>{f.state.policy.maxReconciliations=2;f.state.reconciliationCount=1;f.state.recoveries=[recovery];reanchor(f)},/history|quota/);
 }
 reject(f=>{f.state.reconciliationCount=0;f.state.recoveries=[{}];reanchor(f)},/history|quota/);
 reject(f=>{f.state.reconciliationCount=1;f.state.recoveries=[];reanchor(f)},/history|quota/);
});
test('R3 exact first record preserves original binding and previous head, canonical digest and single-recovery scope',()=>{
 const f=fixture(),r=reconcile(f.state,f.intent,f.ctx),record=r.state.recoveries[0];
 const {recordDigest,...body}=record;
 assert.equal(record.schema,'recovery-record-r3');
 assert.equal(recordDigest,evidenceOf(body));
 assert.equal(record.previousRecoveryDigest,null);
 assert.deepEqual(record.binding,bindingOf(f.state));
 assert.deepEqual(record.priorHead,f.ctx.head);
 assert.equal(record.revision,f.state.revision+1);
 assert.equal(record.evidenceDigest,evidenceOf(f.intent.evidence));
 assert.equal(record.witnessDigest,evidenceOf(f.ctx.trustedWitness));
 assert.equal(record.writerFence,'revoked-and-drained');
 assert.equal(record.settledMicros,f.state.original.cost.settledMicros);
 assert.equal(record.returnDigest,f.intent.evidence.returnDigest);
 assert.equal(record.artifactDigest,f.intent.evidence.artifactDigest);
 assert.equal(record.disposition,'return-pending-executable-check');
 assert.equal(r.nextHead.digest,evidenceOf(r.state));
 assert.equal(r.state.recoveries.length,1);
 assert.equal(r.state.dispatchCount,f.state.dispatchCount);
 assert.deepEqual(r.state.receipts,f.state.receipts);
});
test('R3 no second admission on same original even if caller presents a new head, strips pending result and raises quota',()=>{
 const f=fixture(),r=reconcile(f.state,f.intent,f.ctx);
 const recovered=structuredClone(r.state);
 recovered.status='incomplete';delete recovered.acceptedReturn;
 recovered.policy.maxReconciliations=2;recovered.revision++;
 f.state=recovered;reanchor(f);
 assert.throws(()=>reconcile(f.state,f.intent,f.ctx),/history|quota|replay/);
});
test('R3 reject impossible physical accounting projection and stale non-tail original',()=>{
 for(const change of [
   {productAttempts:4},{transportContinuations:4},{productAttempts:2,transportContinuations:2},
   {dispatchCount:4},{productAttempts:Number.MAX_SAFE_INTEGER,transportContinuations:1}
 ]){
  reject(f=>{Object.assign(f.state,change);reanchor(f)},/accounting|physical/);
 }
});
test('R3 valid bounded disjoint historical counter projection stays unchanged; not full ledger proof',()=>{
 const f=fixture();f.state.transportContinuations=1;reanchor(f);
 const r=reconcile(f.state,f.intent,f.ctx);
 assert.equal(r.state.dispatchCount,3);assert.equal(r.state.productAttempts,2);assert.equal(r.state.transportContinuations,1);
 assert.equal(r.state.spentMicros,f.state.spentMicros);
});
