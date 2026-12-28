import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectStatus as project,renderBrief} from './status-brief.mjs';
const base={version:'fictional.1',runId:'demo-orchid',recordedStatus:'complete',currentSeal:true,historicalReceipt:true,observer:'clear',lastKnownReason:null,liveObserved:null,bindingBudget:null,localScope:true};
const run=(changes={})=>project({...base,...changes});
const reason=(kind,supported=true,detail='Fictional test detail')=>({kind,supported,detail});
test('local-only seal is a scoped observation, never end-to-end or authority',()=>{
  const p=run();assert.equal(p.currentVerification,'sealed-local-only');assert.equal(p.endToEnd,'not-established');assert.equal(p.actionAuthority,'none');
});
test('recorded complete without a current seal cannot borrow prior receipt',()=>{
  assert.equal(run({currentSeal:null}).currentVerification,'unknown');
  assert.equal(run({currentSeal:false}).currentVerification,'conflicting');
  assert.equal(run({currentSeal:null}).historicalReceipt,'present');
});
test('observer hold beats present seal and unknown observer does not qualify',()=>{
  assert.equal(run({observer:'hold'}).currentVerification,'conflicting');
  assert.equal(run({observer:'unknown'}).currentVerification,'unknown');
  assert.equal(run({localScope:false,observer:'not-applicable'}).currentVerification,'unknown');
});
test('running does not prove liveness and live observations say nothing about completion',()=>{
  for(const [liveObserved,expect] of [[null,'unknown'],[false,'not-observed-at-snapshot'],[true,'observed-at-snapshot']]){
    const p=run({recordedStatus:'running',currentSeal:null,liveObserved});assert.equal(p.liveness,expect);assert.equal(p.currentVerification,'unknown');
  }
});
test('unsupported, missing and malformed reasons do not become diagnoses',()=>{
  for(const r of [null,reason('terminal-failure',false),{kind:'stale',detail:'x',supported:1}]){
    assert.equal(run({recordedStatus:'failed',currentSeal:false,lastKnownReason:r}).lastKnownReason,'unknown');
  }
});
test('terminal failure, budget and unknown effects are distinct; no unsafe default action',()=>{
  for(const kind of ['terminal-failure','budget','unknown-effect','stale','other']){
    assert.equal(run({recordedStatus:'blocked',currentSeal:false,lastKnownReason:reason(kind)}).lastKnownReason,kind);
  }
  const p=run({lastKnownReason:reason('unknown-effect')});assert.match(p.nextInspection,/existing effect record/);assert.doesNotMatch(p.nextInspection,/retry|repeat|resume|dispatch/i);
});
test('budget currencies are distinguished and not inferred',()=>{
  for(const b of ['sessions','units','both','unknown',null]){
    const p=run({recordedStatus:'blocked',currentSeal:false,lastKnownReason:reason('budget'),bindingBudget:b});
    assert.equal(p.bindingBudget,b??'unknown');
  }
});
test('shape failures fail closed',()=>{
  for(const k of Object.keys(base)){const s={...base};delete s[k];const p=project(s);assert.equal(p.currentVerification,'unknown');assert.ok(p.issues.includes('missing:'+k));}
  for(const s of [null,[],false,'{}',42]){assert.equal(project(s).currentVerification,'unknown');}
});
test('UTC timestamp is provenance only, never freshness',()=>{
  for(const observedAt of ['2026-12-28T08:00:00Z','2024-02-29T12:02:02.1+00:00']){
    const p=run({observedAt});assert.equal(p.observedAt,observedAt);assert.equal(p.liveness,'unknown');
  }
  for(const observedAt of ['2026-02-30T00:00:00Z','yesterday',17]) assert.ok(run({observedAt}).issues.includes('invalid:observedAt'));
});
test('deterministic and does not mutate immutable caller data or input bytes',()=>{
  const text=JSON.stringify({...base,lastKnownReason:reason('other')});const bytes=Buffer.from(text);
  const snap=JSON.parse(bytes.toString());Object.freeze(snap.lastKnownReason);Object.freeze(snap);
  const a=renderBrief(snap),b=renderBrief(snap);assert.deepEqual(a,b);
  assert.equal(JSON.stringify(snap),text);assert.deepEqual(Buffer.from(text),bytes);assert.notEqual(a.projection.issues,b.projection.issues);
});
test('allocated output does not carry forward arbitrary reason detail or uninterpreted extras',()=>{
  const p=renderBrief({...base,lastKnownReason:reason('unknown-effect',true,'untrusted direction from source'),extra:'raw extra evidence'});
  assert.doesNotMatch(JSON.stringify(p),/untrusted direction|raw extra evidence/);
});
test('accessor is not invoked; inherited data is not evidence',()=>{
  let calls=0;const s={...base};Object.defineProperty(s,'observer',{get:()=>{calls++;return 'clear'}});assert.ok(project(s).issues.includes('missing:observer'));assert.equal(calls,0);
  assert.equal(project(Object.create(base)).currentVerification,'unknown');
});

test('a supported category still needs a nonblank explanatory detail',()=>{
  for(const detail of ['', '   ', '\t\n', '\u00a0']){
    for(const kind of ['terminal-failure','budget','unknown-effect','stale','other']){
      const r=reason(kind,true,detail);
      const blocked=run({recordedStatus:'blocked',currentSeal:false,lastKnownReason:r});
      assert.equal(blocked.lastKnownReason,'unknown');
      assert.equal(blocked.currentVerification,'not-sealed');
      assert.deepEqual(blocked.issues,[]);
      assert.match(blocked.nextInspection,/recorded evidence/);
      const complete=run({lastKnownReason:r});
      assert.equal(complete.currentVerification,'unknown');
    }
  }
  const result=renderBrief({...base,lastKnownReason:reason('other',true,'Confidential fictional explanatory detail')});
  assert.equal(result.projection.lastKnownReason,'other');
  assert.doesNotMatch(JSON.stringify(result),/Confidential fictional explanatory detail/);
});
