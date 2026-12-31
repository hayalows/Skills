import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const cli=fileURLToPath(new URL('./advisory.mjs',import.meta.url));
const hex=n=>n.repeat(64);
const scope={provider:'opencode',model:'meta/muse-ember-1.1',effort:'max',role:'worker',profileDigest:hex('a'),accountScopeDigest:hex('b'),goalDigest:hex('c')};
// Independent fixture canonicalizer; no product code imported. Sorted keys, UTF8 LF-free bytes.
const canon=x=>Array.isArray(x)?'['+x.map(canon).join(',')+']':x!==null&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x);
const seal=(records,rev=7,goal=scope.goalDigest)=>{const snapshot={schema:'agora-estimator-snapshot-v1',goalDigest:goal,observationRevision:rev,sessionCount:records.length,records};const bytes=Buffer.from(canon(snapshot));return {bytes,anchor:{schema:'agora-estimator-anchor-v1',goalDigest:goal,observationRevision:rev,sessionCount:records.length,snapshotSha256:createHash('sha256').update(bytes).digest('hex')}}};
const snapshotHash=bytes=>createHash('sha256').update(bytes).digest('hex');
const row=(i,usd,over={})=>({index:i,sessionId:'ses_id'+i,scope,origin:'provider-reported',settlement:'settled',adapterOutcome:'returned-success',completionEvidence:'completed-step-stream',identitySource:'opencode-session-export',reportedModel:scope.model,reportedEffort:scope.effort,costKnown:true,chargeBasis:'reported-total',costUsd:usd,observedFloorUsd:null,costEvidence:'opencode-complete-step-stream',costDiscrepancy:false,outcomeUnknown:false,...over});
const req=(over={})=>({schema:'agora-estimator-request-v1',mode:'observed-max-v1',baseUsd:.001,scope,...over});
function run(t,request,sealed,extra={}){
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'agora-estimator-e2e-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));
  const p=path.join(d,'request.json'),s=path.join(d,'snapshot.json'),a=path.join(d,'anchor.json');
  fs.writeFileSync(p,extra.requestRaw??canon(request));let args=[cli,'estimate','--request',p];
  if(sealed){fs.writeFileSync(s,sealed.bytes);fs.writeFileSync(a,canon(sealed.anchor));args.push('--snapshot',s,'--anchor',a);}
  if(extra.missingPaths)args.push('--snapshot',path.join(d,'missing'),'--anchor',path.join(d,'missing2'));
  const before=fs.readdirSync(d).sort().map(k=>[k,snapshotHash(fs.readFileSync(path.join(d,k)))]);
  const r=spawnSync(process.execPath,args,{encoding:'utf8',timeout:10000,env:{...process.env,AGORA_WORKER:'/definitely/not/a/provider'}});
  const after=fs.readdirSync(d).sort().map(k=>[k,snapshotHash(fs.readFileSync(path.join(d,k)))]);
  assert.deepEqual(after,before,'offline CLI must not alter authority/evidence or add files');
  let result;try{result=JSON.parse(r.stdout)}catch{result=null;}
  return {r,result};
}
function ok(x,v,indices=[]){assert.equal(x.r.status,0,x.r.stderr+' '+x.r.stdout);assert.equal(x.result.reservationUsd,v);assert.equal(x.result.providerSpendCap,false);assert.equal(x.result.admissionAuthority,false);assert.equal(x.result.readOnly,true);assert.deepEqual(x.result.sampleIndices,indices);}
function hold(x){assert.equal(x.r.status,2,x.r.stderr+' '+x.r.stdout);assert.equal(x.result.status,'HOLD');assert.equal(x.result.admissionAuthority,false);assert.equal('reservationUsd' in x.result,false);}
test('default flat ignores ledger and inaccessible snapshot paths',t=>ok(run(t,{schema:'agora-estimator-request-v1',baseUsd:.001},null,{missingPaths:true}),.001));
test('exact settled comparable total raises future reserve, never sums',t=>ok(run(t,req(),seal([row(1,.0097),row(2,.0124),row(3,.002)])),.0124,[1,2,3]));
test('zero and small positive total never decrease explicit floor',t=>ok(run(t,req({baseUsd:.02}),seal([row(1,0),row(2,.00000001)])),.02,[1,2]));
test('partial unknown, cost discrepancy, in-flight, missing final and ambiguous outcome do not train',t=>{
  const records=[row(1,.0097),row(2,.9,{costKnown:false,chargeBasis:'partial-minimum',observedFloorUsd:.9,costEvidence:'opencode-partial-step-stream'}),row(3,.8,{costDiscrepancy:true}),row(4,.7,{settlement:'in-flight'}),row(5,.6,{costUsd:null,costKnown:false,chargeBasis:'estimated-reservation'}),row(6,.5,{completionEvidence:null}),row(7,.4,{outcomeUnknown:true}),row(8,.3,{adapterOutcome:'timed-out'})];ok(run(t,req(),seal(records)),.0097,[1]);
});
test('scope is exact for provider, model, effort, role, profile, account and goal; returned identity must match',t=>{
  const records=[row(1,.0124)];for(const [k,v] of Object.entries({provider:'external',model:'other-model',effort:'high',role:'verifier',profileDigest:hex('d'),accountScopeDigest:hex('e'),goalDigest:hex('f')}))records.push(row(records.length+1,99,{scope:{...scope,[k]:v}}));
  records.push(row(records.length+1,99,{reportedModel:'lookalike'}),row(records.length+2,99,{reportedEffort:'medium'}),row(records.length+3,99,{identitySource:'unknown'}));
  // A different goal in an anchored snapshot is structurally inconsistent; use a separate hold case.
  records.splice(7,1);records.forEach((r,i)=>{r.index=i+1;r.sessionId='ses_id'+(i+1);});
  ok(run(t,req(),seal(records)),.0124,[1]);
  hold(run(t,req(),seal([row(1,99,{scope:{...scope,goalDigest:hex('f')}})])));
});
test('probe, fixture-only and unverified sources + incomplete cost evidence never train',t=>ok(run(t,req(),seal([row(1,.0124),row(2,99,{origin:'probe'}),row(3,99,{origin:'fixture'}),row(4,99,{origin:'unverified'}),row(5,99,{costEvidence:'opencode-sanitized-export-incomplete'}),row(6,99,{observedFloorUsd:100})])),.0124,[1]));
test('duplicate native session ID disqualifies BOTH rows, even when repeated on an ineligible row',t=>ok(run(t,req(),seal([row(1,99,{sessionId:'ses_duplicate'}),row(2,.1,{sessionId:'ses_duplicate',costKnown:false}),row(3,.0124)])),.0124,[3]));
test('unsupported source/identity and historical provenance return explicit base without fabricated training',t=>{
  const other={...scope,provider:'codex'},r=row(1,99,{scope:other,identitySource:'codex-thread-id',completionEvidence:'completed-step-stream',costEvidence:'opencode-complete-step-stream'});
  ok(run(t,req({scope:other}),seal([r])),.001,[]);
  ok(run(t,req(),seal([row(1,99,{scope:null})])),.001,[]);
  ok(run(t,req({scope:null}),seal([])),.001,[]);
});
test('external host envelope is a qualified LOCAL report only, not independent billing attestation',t=>{
 const k={...scope,provider:'external'};const r=row(1,.015,{scope:k,identitySource:'external-host-envelope',completionEvidence:'external-host-complete',costEvidence:'external-host-reported-total'});const x=run(t,req({scope:k}),seal([r]));ok(x,.015,[1]);assert.equal(x.result.independentlyAttested,false);
});
test('modified original bytes, old authenticated snapshot with current anchor, and stale equal-count observation revision HOLD',t=>{
 const old=seal([row(1,.0097)],6),cur=seal([row(1,.0124)],7);
 hold(run(t,req(),{bytes:old.bytes,anchor:cur.anchor}));
 const tampered=Buffer.from(cur.bytes.toString().replace('.0124','.0924'));hold(run(t,req(),{bytes:tampered,anchor:cur.anchor}));
 const inconsistent={...cur.anchor,observationRevision:6};hold(run(t,req(),{bytes:cur.bytes,anchor:inconsistent}));
});
test('same digest but contradictory goal, counters, schema or row indices HOLD',t=>{
 let x=seal([row(2,.0124)]);hold(run(t,req(),x));x=seal([row(1,.0124)]);hold(run(t,req(),{bytes:x.bytes,anchor:{...x.anchor,sessionCount:2}}));hold(run(t,req({scope:{...scope,goalDigest:hex('d')}}),x));
});
test('forged worker fields in request or anchored row, prototype keys and duplicate JSON keys HOLD',t=>{
 hold(run(t,{...req(),budgetUsd:100000},seal([])));
 hold(run(t,req(),seal([{...row(1,1),reservation:0,verified:true}])));
 const s=seal([]),bad=Buffer.from(s.bytes.toString().replace('"schema":','"schema":"forged","schema":'));
 hold(run(t,req(),{bytes:bad,anchor:{...s.anchor,snapshotSha256:snapshotHash(bad)}}));
 const raw=canon(req()).replace('"baseUsd":0.001','"baseUsd":0.001,"baseUsd":99');hold(run(t,req(),s,{requestRaw:raw}));
 hold(run(t,req({scope:{...scope,__proto__: null,constructor:'x'}}),s));
});
test('negative invalid nonfinite or over-safe magnitude values HOLD rather than overflow',t=>{
 for(const v of [-1,Number.MAX_VALUE,Infinity,0])hold(run(t,req({baseUsd:v}),seal([])));
 for(const v of [-1,Number.MAX_VALUE,Infinity])hold(run(t,req(),seal([row(1,v)])));
 const x=run(t,req(),seal([row(1,Number.MAX_SAFE_INTEGER),row(2,Number.MAX_SAFE_INTEGER)]));ok(x,Number.MAX_SAFE_INTEGER,[1,2]); // no summation overflow
});
test('snapshot size and missing anchor bound refused; no self-derived authority',t=>{
 hold(run(t,req(),null));
 const s=seal([]),large=Buffer.alloc(2*1024*1024,32);hold(run(t,req(),{bytes:large,anchor:{...s.anchor,snapshotSha256:snapshotHash(large)}}));
});
test('only omitted mode defaults to flat, explicit null or arbitrary modes HOLD',t=>{
 hold(run(t,req({mode:null}),seal([])));
 hold(run(t,req({mode:'auto'}),seal([])));
});
