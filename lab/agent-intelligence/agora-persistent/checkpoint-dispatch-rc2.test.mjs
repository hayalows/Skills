import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=process.env.AGORA_AUDIT_ROOT||fileURLToPath(new URL('../../../',import.meta.url));
const mod=name=>import(pathToFileURL(path.join(root,'lab/agent-intelligence/agora-persistent',name)).href);
const {loadCheckpoint}=await mod('checkpoint.mjs');
const {runController}=await mod('controller.mjs');
const {adapters}=await mod('adapters.mjs');

function project(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-dispatch-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify({objective:'Record only the answer',platform:'external',allowedPlatforms:['external'],verification:{mode:'independent',protectedFiles:[]},
  limits:{maxSessions:4,maxCycles:2,maxAttemptsPerNode:2},
  criteria:[{id:'answer',description:'Record 42',artifacts:['answer.txt'],check:[process.execPath,'-e',"require('fs').readFileSync('answer.txt','utf8')==='42'||process.exit(1)"]}]}));
 return dir;
}
function binding(ctx){const line=ctx.prompt.split('\n').find(l=>l.startsWith('Review binding: '));return line?JSON.parse(line.slice(16)):{};}
function fixture(ctx,n){
 if(ctx.role==='verifier')return {ok:true,costKnown:true,costUsd:.001,sessionId:'fixture-'+n,text:JSON.stringify({...binding(ctx),verdict:'pass',reason:'Read the output and found 42.'})};
 fs.writeFileSync(path.join(ctx.cwd,'answer.txt'),'42');
 return {ok:true,costKnown:true,costUsd:.001,sessionId:'fixture-'+n,text:'Produced answer.'};
}
test('Primary corruption at the real dispatch checkpoint cannot replay or refund a producer omitted by the backup',async t=>{
 const p=project(t),restart=project(t);let calls=0,cloned=false;
 t.mock.method(adapters.external,'run',async ctx=>{
  ++calls;
  if(ctx.role==='worker'&&!cloned){
   cloned=true;
   // Capture actual persisted controller files exactly at dispatch. A second
   // isolated directory represents the crash aftermath, without a live owner.
   const source=path.join(p,'.agora'),target=path.join(restart,'.agora');
   fs.cpSync(source,target,{recursive:true,filter:f=>path.basename(f)!=='owner.json'});
   fs.writeFileSync(path.join(target,'state.json'),'{header destroyed during dispatch');
  }
  return fixture(ctx,calls);
 });
 const completed=await runController(p);assert.equal(completed.status,'complete');assert.ok(cloned);
 assert.equal(loadCheckpoint(restart).sessionCount,0,'read-only status still can inspect the old backup');
 const n=calls;
 await assert.rejects(runController(restart),e=>e.code==='STATE_CORRUPT'||/checkpoint.*(dispatch|rollback)|uncertain/i.test(String(e.message)));
 assert.equal(calls,n,'no re-dispatch after uncertain rollback');
});
test('A corrupted primary with a safe equal-dispatch-count completed backup can resume without another provider launch',async t=>{
 const p=project(t);let calls=0;
 t.mock.method(adapters.external,'run',async ctx=>fixture(ctx,++calls));
 const result=await runController(p);assert.equal(result.status,'complete');
 const second=await runController(p);assert.equal(second.status,'complete');
 const backup=JSON.parse(fs.readFileSync(path.join(p,'.agora','state.json.bak'),'utf8'));
 assert.equal(backup.sessionCount,result.sessionCount);assert.equal(backup.nodes.answer.state,'done');
 fs.writeFileSync(path.join(p,'.agora','state.json'),'{primary torn');
 const before=calls;
 const resumed=await runController(p);assert.equal(resumed.status,'complete');assert.equal(calls,before);
 assert.equal(resumed.sessionCount,result.sessionCount);assert.equal(resumed.spentUsd,result.spentUsd);
});
test('A partial billed minimum above its estimated reservation still exhausts budget; producer is not repeated',async t=>{
 const p=project(t),file=path.join(p,'agora.json'),spec=JSON.parse(fs.readFileSync(file));
 spec.limits.budgetUsd=.02;fs.writeFileSync(file,JSON.stringify(spec));
 let calls=0;
 t.mock.method(adapters.external,'run',async ctx=>{
  ++calls;
  if(ctx.role==='verifier')return {ok:false,sessionId:'fixture-'+calls,costKnown:false,costUsd:null,observedCostLowerBoundUsd:.04,costEvidence:'partial-stream',error:'stream stopped'};
  return fixture(ctx,calls);
 });
 const result=await runController(p),s=loadCheckpoint(p),row=s.ledger.at(-1);
 assert.equal(result.status,'budget-stop');assert.equal(calls,2);assert.equal(result.nodes.answer.state,'review');
 assert.equal(row.costKnown,false);assert.equal(row.costUsd,.04);assert.equal(row.observedCostLowerBoundUsd,.04);
 assert.equal(row.chargeBasis,'partial-minimum');assert.equal(result.reportedUsd,.001);assert.equal(result.estimatedUsd,.04);
 assert.equal((await runController(p)).sessionCount,2);
});
test('A partial minimum below reservation cannot reduce the charge estimate',async t=>{
 const p=project(t);let calls=0;
 t.mock.method(adapters.external,'run',async ctx=>{
  ++calls;
  if(calls===2)return {ok:false,sessionId:'fixture-'+calls,costKnown:false,costUsd:null,observedCostLowerBoundUsd:.0001,costEvidence:'partial-stream',error:'stream stopped'};
  return fixture(ctx,calls);
 });
 const done=await runController(p),row=loadCheckpoint(p).ledger[1];
 assert.equal(done.status,'complete');assert.equal(done.sessionCount,3);
 assert.equal(row.costUsd,.005);assert.equal(row.observedCostLowerBoundUsd,.0001);assert.equal(row.chargeBasis,'estimated-reservation');
});
test('Reported inconsistent cost is never treated as a complete verified receipt',async t=>{
 const p=project(t);let calls=0;
 t.mock.method(adapters.external,'run',async ctx=>{
  ++calls;const response=fixture(ctx,calls);
  if(ctx.role==='verifier')return {...response,costUsd:.01,costKnown:true,observedCostLowerBoundUsd:.02,costDiscrepancy:'stream/export disagreement',costEvidence:'conflicting'};
  return response;
 });
 const result=await runController(p),row=loadCheckpoint(p).ledger[1];
 assert.equal(result.status,'incomplete');assert.notEqual(result.nodes.answer.state,'done');assert.equal(result.nodes.answer.receipt,null);assert.equal(calls,2);
 assert.equal(row.costKnown,false);assert.equal(row.costUsd,.02);assert.equal(row.costDiscrepancy,'stream/export disagreement');
 const resumed=await runController(p);assert.equal(resumed.status,'incomplete');assert.match(resumed.stopReason,/reconcile billing/);assert.equal(calls,2);
});
test('Equal session count is not sufficient when fallback loses the last session’s settled cost',async t=>{
 const p=project(t),statePath=path.join(p,'.agora','state.json');let beforeSettlement,calls=0;
 t.mock.method(adapters.external,'run',async ctx=>{
  ++calls;
  if(ctx.role==='verifier')beforeSettlement={body:fs.readFileSync(statePath),hash:fs.readFileSync(statePath+'.sha256')};
  return {...fixture(ctx,calls),costUsd:ctx.role==='verifier'?.07:.001};
 });
 const result=await runController(p);assert.equal(result.status,'complete');assert.equal(result.spentUsd,.071);assert.ok(beforeSettlement);
 fs.writeFileSync(statePath+'.bak',beforeSettlement.body);fs.writeFileSync(statePath+'.bak.sha256',beforeSettlement.hash);fs.writeFileSync(statePath,'{corrupt primary}');
 const fallback=loadCheckpoint(p);assert.equal(fallback.sessionCount,result.sessionCount);assert.equal(fallback.spentUsd,.001);assert.equal(fallback.inFlight.role,'verifier');
 await assert.rejects(runController(p),e=>e.code==='STATE_CORRUPT'||/checkpoint.*(cost|watermark|rollback)|uncertain/i.test(e.message));assert.equal(calls,2);
});
