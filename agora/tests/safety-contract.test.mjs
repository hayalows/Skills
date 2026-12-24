// Independent acceptance tests for the v1 trusted-local controller.
// The in-process test double exercises orchestration contracts, not real
// provider permissions, operating-system sandboxing or dollar billing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runController } from '../../lab/agent-intelligence/agora-persistent/controller.mjs';
import { loadCheckpoint } from '../../lab/agent-intelligence/agora-persistent/checkpoint.mjs';
import { adapters } from '../../lab/agent-intelligence/agora-persistent/adapters.mjs';

function scenario(t, {limits={}, review='pass', ids, cost=.001, roles,artifacts=['summary.json']}={}) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-acceptance-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const p=f=>path.join(dir,f);
  const objective='Reconcile settled amounts in pesewas; do not include pending receipts.';
  const rows=[{state:'settled',amount:10017},{state:'pending',amount:4003},{state:'settled',amount:601}];
  fs.writeFileSync(p('rows.json'),JSON.stringify(rows));
  const check="const fs=require('node:fs'),rows=JSON.parse(fs.readFileSync('rows.json')),out=JSON.parse(fs.readFileSync('summary.json'));process.exit(out.count===2 && out.total===rows.filter(r=>r.state==='settled').reduce((a,r)=>a+r.amount,0)?0:1)";
  fs.writeFileSync(p('accept.cjs'),check);
  fs.writeFileSync(p('agora.json'),JSON.stringify({
    objective,platform:'external',allowedPlatforms:['external'],verification:{mode:'independent',protectedFiles:['accept.cjs','rows.json']},
    criteria:[{id:'ledger',description:objective,check:[process.execPath,'accept.cjs'],artifacts}],
    limits:{budgetUsd:1,maxCycles:2,maxAttemptsPerNode:2,maxSessions:6,...limits}
  }));
  const calls=[];
  t.mock.method(adapters.external,'run',async ctx=>{
    const n=calls.length, verifier=ctx.role==='verifier';
    calls.push({role:ctx.role,cwd:ctx.cwd});
    if (!verifier) fs.writeFileSync(p('summary.json'),JSON.stringify({count:2,total:10618}));
    const binding=verifier?JSON.parse(ctx.prompt.split('\n').find(l=>l.startsWith('Review binding: ')).slice(16)):{};
    const verdict=typeof review==='function'?review(n):review;
    return {ok:true,sessionId:ids?ids(n,ctx):'independent-case-'+n,costUsd:cost,costKnown:true,
      text:verifier?(verdict==='prose'?'Looks mostly okay':JSON.stringify({...binding,verdict,...(verdict==='fail'?{artifact:'summary.json'}:{}),reason:'Recomputed the settled total independently.'})):'Wrote summary.'};
  });
  return {dir,calls,p,run:()=>runController(dir),state:()=>loadCheckpoint(dir)};
}

test('a deterministic pass also needs a distinct review receipt; no-op resume runs no more sessions',async t=>{
  const s=scenario(t);
  const r=await s.run(); assert.equal(r.status,'complete',JSON.stringify(r));assert.equal(s.calls.length,2);
  assert.notEqual(s.calls[0].role,'verifier');assert.equal(s.calls[1].role,'verifier');
  const receipt=s.state().nodes.ledger.receipt;
  assert.ok(receipt);assert.equal(receipt.workerSession,'independent-case-0');assert.equal(receipt.reviewerSession,'independent-case-1');
  assert.equal((await s.run()).status,'complete');assert.equal(s.calls.length,2);
});

for(const [name,opts] of [
  ['an absent reviewer ID',{ids:(n,c)=>c.role==='verifier'?null:'worker-'+n}],
  ['the worker ID repeated by the reviewer',{ids:()=> 'same-session'}],
  ['a negative review despite a passing deterministic result',{review:'fail'}],
  ['positive-sounding prose without a verdict',{review:'prose'}],
]){
  test(name+' cannot generate a completed goal',async t=>{
    const s=scenario(t,opts); const r=await s.run(); assert.notEqual(r.status,'complete');
    assert.ok(s.calls.some(c=>c.role==='verifier'));assert.ok(s.calls.length<=6);
    assert.ok(!s.state().nodes.ledger.receipt);
  });
}

test('one-session ceiling cannot start a second session just to finish the job',async t=>{
  const s=scenario(t,{limits:{maxSessions:1}});
  const r=await s.run();assert.notEqual(r.status,'complete');assert.ok(s.calls.length<=1);
});

test('provider reporting an unexpectedly high cost stops further sessions, never claims success',async t=>{
  const s=scenario(t,{limits:{budgetUsd:.01,estCostPerAgent:.001},cost:.03});
  const r=await s.run();assert.notEqual(r.status,'complete');assert.ok(s.calls.length<=1);
});

test('operator edits to a protected input cannot quietly inherit the old receipt',async t=>{
  const s=scenario(t);assert.equal((await s.run()).status,'complete');
  const original=s.calls.length;
  fs.writeFileSync(s.p('rows.json'),JSON.stringify([{state:'settled',amount:10618},{state:'pending',amount:9}]));
  // Old deterministic result still passes this check; changed decision input
  // nevertheless requires a new authorisation or a fresh independent receipt.
  let next;try{next=await s.run()}catch(e){assert.match(String(e),/chang|integrity|protect|fingerprint|provenance/i);return}
  assert.ok(next.status!=='complete' || s.calls.slice(original).some(c=>c.role==='verifier'));
});


test('a single live controller owns the project; competing start never gets its own extra worker',async t=>{
  const s=scenario(t); const first=s.run();
  await assert.rejects(s.run(),/duplicate|ownership|active controller|lock/i);
  assert.equal((await first).status,'complete');assert.equal(s.calls.filter(c=>c.role!=='verifier').length,1);
});

test('a changed artifact cannot reuse an old reviewer receipt, even if the contents still satisfy the test',async t=>{
  const s=scenario(t);assert.equal((await s.run()).status,'complete');
  const before=s.calls.length;
  fs.writeFileSync(s.p('summary.json'),JSON.stringify({count:2,total:10618,currency:'GHS'})+'\n');
  let next;try{next=await s.run()}catch(e){assert.match(String(e),/chang|integrity|artifact|fingerprint|provenance/i);return}
  assert.ok(next.status!=='complete' || s.calls.slice(before).some(c=>c.role==='verifier'));
});

test('deterministic verification cannot overrun the authorized elapsed window and still grant success',async t=>{
  const s=scenario(t,{limits:{windowSec:.25}});
  // A slow but otherwise valid operator check. No network or provider calls.
  const src=fs.readFileSync(s.p('accept.cjs'),'utf8');
  fs.writeFileSync(s.p('accept.cjs'),"Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,2000);"+src);
  const start=performance.now();const r=await s.run();
  assert.notEqual(r.status,'complete');
  assert.ok(performance.now()-start<1750,'check command should be capped by the run deadline');
  assert.ok(!s.calls.some(c=>c.role==='verifier'));
});


test('the final authorized worker cycle may still use its already authorized independent review',async t=>{
  const s=scenario(t,{limits:{maxCycles:1,maxSessions:2}});
  const r=await s.run();
  assert.equal(r.status,'complete',JSON.stringify(r));
  assert.deepEqual(s.calls.map(x=>x.role),['worker','verifier']);
});

for(const [name,schema] of [
  ['required fields',{required:['count','total','currency']}],
  ['field types',{required:['count','total'],types:{count:'string'}}]
]){
  test('strict mode preserves existing deliverable schema '+name+' in addition to newer evidence rules',async t=>{
    const s=scenario(t);
    const spec=JSON.parse(fs.readFileSync(s.p('agora.json'),'utf8'));
    spec.criteria[0].deliverable={file:'summary.json',schema};
    fs.writeFileSync(s.p('agora.json'),JSON.stringify(spec));
    assert.notEqual((await s.run()).status,'complete');
    assert.equal(s.calls.filter(x=>x.role==='verifier').length,0);
  });
}

