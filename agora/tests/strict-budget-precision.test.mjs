// Controller-level local acceptance. Actual provider accounts are never called.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runController,loadSummary} from '../../lab/agent-intelligence/agora-persistent/controller.mjs';
import {adapters} from '../../lab/agent-intelligence/agora-persistent/adapters.mjs';
import {loadCheckpoint,saveCheckpoint} from '../../lab/agent-intelligence/agora-persistent/checkpoint.mjs';

function project(t,limits,costs,criteria=['answer']){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-budget-precision-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const spec={objective:'Record the requested value',platform:'external',allowedPlatforms:['external'],
    verification:{mode:'independent',protectedFiles:[]},
    criteria:criteria.map(id=>({id,description:'Write 42',artifacts:[id+'.txt'],check:[process.execPath,'-e','process.exit(0)']})),
    limits:{maxSessions:10,maxCycles:5,maxAttemptsPerNode:3,...limits}};
  fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify(spec));
  const calls=[];
  t.mock.method(adapters.external,'run',async ctx=>{
    const i=calls.length;calls.push(ctx.role);
    const id=ctx.prompt.match(/^Criterion (\w+):/m)?.[1];
    const review=ctx.role==='verifier';
    if(!review)fs.writeFileSync(path.join(dir,id+'.txt'),'42');
    const verdict=review?JSON.parse(ctx.prompt.match(/^Review binding: (.*)$/m)[1]):{};
    const cost=costs[i];
    return {ok:true,sessionId:'cost-test-'+i,costUsd:cost,costKnown:true,text:JSON.stringify({...verdict,verdict:'pass',reason:'Recomputed 42 independently.'})};
  });
  return {dir,calls,run:()=>runController(dir),state:()=>loadCheckpoint(dir),report:()=>loadSummary(dir)};
}
test('A positive fraction of one millionth USD remains positive in the durable totals and report',async t=>{
  const s=project(t,{budgetUsd:.01,estCostPerAgent:.000001},[.0000004,.0000004]);
  const r=await s.run();
  assert.equal(r.status,'complete');assert.equal(r.reportedUsd,.0000008);assert.equal(r.spentUsd,.0000008);
  assert.equal(s.state().reportedUsd,.0000008);assert.equal(s.report().costs.accountedUsd,.0000008);
  assert.equal((await s.run()).spentUsd,.0000008);assert.equal(s.calls.length,2);
});
test('Known fractional charge cannot be lost to nearest-microdollar rounding at the next reservation',async t=>{
  const s=project(t,{budgetUsd:.0100003,estCostPerAgent:.005},[.0050004,.0000001]);
  const r=await s.run();
  assert.equal(r.status,'budget-stop');assert.equal(r.sessionCount,1);assert.equal(r.spentUsd,.0050004);
  assert.deepEqual(s.calls,['worker']);assert.equal((await s.run()).sessionCount,1);
});
test('Reservation itself cannot be rounded down to fit a smaller authorized budget',async t=>{
  const s=project(t,{budgetUsd:.0050001,estCostPerAgent:.0050004},[0,0]);
  const r=await s.run();assert.equal(r.status,'budget-stop');assert.equal(r.sessionCount,0);assert.equal(s.calls.length,0);
});
test('Exact decimal boundary equal to the budget is still allowed',async t=>{
  const s=project(t,{budgetUsd:.0200003,estCostPerAgent:.0100002},[.0100001,.0100002]);
  const r=await s.run();assert.equal(r.status,'complete');assert.equal(r.sessionCount,2);assert.equal(r.spentUsd,.0200003);
});

test('A resumed pre-fix checkpoint cannot forget fractional settled ledger entries',async t=>{
  const s=project(t,{budgetUsd:.01,estCostPerAgent:.005},[.0000004,.001]);
  const complete=await s.run();assert.equal(complete.status,'complete');
  // Make an isolated pre-upgrade snapshot with exactly its old rounded
  // accounting, rather than trying to rewrite a live watermark.
  const prev=s.state();
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-old-precision-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  for(const file of ['agora.json','answer.txt'])fs.copyFileSync(path.join(s.dir,file),path.join(dir,file));
  prev.spentUsd=prev.reportedUsd=.001;saveCheckpoint(dir,prev);
  const resumed=await runController(dir);
  assert.equal(resumed.status,'complete');assert.equal(resumed.spentUsd,.0010004);assert.equal(s.calls.length,2);
  // Another historical snapshot rounded upwards; its durable floor must not
  // be silently decreased just because the new sum is more precise.
  const higher=fs.mkdtempSync(path.join(os.tmpdir(),'agora-old-higher-'));
  t.after(()=>fs.rmSync(higher,{recursive:true,force:true}));
  for(const file of ['agora.json','answer.txt'])fs.copyFileSync(path.join(s.dir,file),path.join(higher,file));
  prev.spentUsd=prev.reportedUsd=.001001;saveCheckpoint(higher,prev);
  const retained=await runController(higher);
  assert.equal(retained.spentUsd,.001001);assert.equal(s.calls.length,2);
});
