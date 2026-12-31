import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runController, loadSummary } from './controller.mjs';
import { adapters } from './adapters.mjs';

function project(t, budgetUsd = .1) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agora-ember-assurance-'));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(path.join(dir,'checker.cjs'),"if(require('fs').readFileSync('out.txt','utf8')!=='42')process.exit(1);\n");
  fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify({objective:'Produce 42',platform:'external',allowedPlatforms:['external'],
    limits:{maxSessions:6,maxAttemptsPerNode:4,maxCycles:4,budgetUsd,estCostPerAgent:.001},
    verification:{mode:'independent',protectedFiles:['checker.cjs']},criteria:[{id:'answer',description:'Produce 42',artifacts:['out.txt'],check:[process.execPath,'checker.cjs']}]}));
  return dir;
}
function result(ctx,n,costUsd=.001){
  if(ctx.role!=='verifier')fs.writeFileSync(path.join(ctx.cwd,'out.txt'),'42');
  const text=ctx.role==='verifier'?JSON.stringify({...JSON.parse(ctx.prompt.match(/^Review binding: (.*)$/m)[1]),verdict:'pass',reason:'Checked exact value 42.'}):'Produced answer.';
  return {ok:true,sessionId:'synthetic-'+n,costUsd,costKnown:true,text};
}

test('Incomplete charges are floors, not final totals or an extra debit',async t=>{
 const dir=project(t);let calls=0;
 t.mock.method(adapters.external,'run',async ctx=>{
   ++calls;
   if(calls===2||calls===3){assert.equal(ctx.role,'verifier');const lower=calls===2?.0097:.0121;return {ok:false,sessionId:'synthetic-'+calls,costKnown:false,costUsd:null,observedCostLowerBoundUsd:lower,costEvidence:'opencode-interrupted-step-floor',error:'fixture incomplete review'};}
   return result(ctx,calls,.001);
 });
 const r=await runController(dir);
 assert.equal(r.status,'complete');assert.equal(calls,4);assert.equal(r.cycles,1);
 assert.equal(r.costs.reportedTotalUsd,.002);assert.equal(r.costs.estimatedChargeUsd,.0218);
 assert.equal(r.costs.partialLowerBoundUsd,.0218);assert.equal(r.costs.accountedUsd,.0238);
 for(const row of r.dispatches.slice(1,3)){assert.equal(row.chargeBasis,'partial-minimum');assert.equal(row.reportedCostUsd,null);assert.equal(row.accountedUsd,row.observedCostLowerBoundUsd);assert.equal(row.reservationUsd,.001);}
 const again=await runController(dir);assert.deepEqual(again.costs,r.costs);assert.equal(calls,4);
 assert.deepEqual(loadSummary(dir).costs,r.costs);
});

test('A known charge greater than the estimated reservation is reported exactly and cannot authorize more sessions after budget is exhausted',async t=>{
 const dir=project(t,.01);let calls=0;
 t.mock.method(adapters.external,'run',async ctx=>result(ctx,++calls,.0124));
 const r=await runController(dir);assert.equal(r.status,'budget-stop');assert.equal(calls,1);assert.equal(r.costs.reportedTotalUsd,.0124);assert.equal(r.costs.estimatedChargeUsd,0);assert.equal(r.costs.accountedUsd,.0124);assert.equal(r.dispatches[0].reservationUsd,.001);assert.equal(r.dispatches[0].chargeBasis,'reported-total');assert.equal(r.nodes.answer.receipt,null);
 await runController(dir);assert.equal(calls,1);
});

test('Persistent protected checker drift prevents independent acceptance',async t=>{
 const dir=project(t);let calls=0;
 t.mock.method(adapters.external,'run',async ctx=>{
   const r=result(ctx,++calls);assert.equal(ctx.role,'worker');fs.writeFileSync(path.join(dir,'checker.cjs'),'process.exit(0);\n');return r;
 });
 const r=await runController(dir);assert.equal(r.status,'incomplete');assert.equal(calls,1);assert.equal(r.nodes.answer.receipt,null);assert.match(r.stopReason,/trusted verification inputs changed/);
});
