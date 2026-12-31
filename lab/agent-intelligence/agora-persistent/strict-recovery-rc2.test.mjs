import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runController} from './controller.mjs';
import {loadCheckpoint,saveCheckpoint} from './checkpoint.mjs';
import {adapters} from './adapters.mjs';

const binding=ctx=>{const line=ctx.prompt.split('\n').find(l=>l.startsWith('Review binding: '));return line?JSON.parse(line.slice(16)):{};};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const checkSource="if(require('fs').readFileSync('answer.txt','utf8')!=='42')process.exit(1)";
function lab(t,{check=checkSource,limits={},onCall}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-rc2-stop-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const stop=path.join(dir,'.agora','STOP'), roles=[];
 fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify({
  objective:'Produce and review a single answer',platform:'external',allowedPlatforms:['external'],
  limits:{maxCycles:3,maxAttemptsPerNode:3,maxSessions:8,...limits},
  criteria:[{id:'answer',description:'Return 42',artifacts:['answer.txt'],check:[process.execPath,'-e',check]}],
  verification:{mode:'independent',protectedFiles:[]}
 }));
 t.mock.method(adapters.external,'run',async ctx=>{
  roles.push(ctx.role);
  if(ctx.role!=='verifier')fs.writeFileSync(path.join(dir,'answer.txt'),'42');
  const override=await onCall?.({ctx,n:roles.length,stop,dir});
  return {ok:true,sessionId:'id-'+roles.length,costUsd:.001,
   text:ctx.role==='verifier'?JSON.stringify({...binding(ctx),verdict:'pass',reason:'answer.txt contains the number 42'}):'done',...override};
 });
 return {dir,stop,roles};
}
test('STOP during the actual reviewer call preserves the checked proposal, records the launch, and resumes only its review',async t=>{
 const {dir,stop,roles}=lab(t,{onCall:({n,stop})=>{if(n===2){fs.writeFileSync(stop,'1');return {ok:false,cancelled:true,costKnown:false};}}});
 const stopped=await runController(dir),st=loadCheckpoint(dir);
 assert.equal(stopped.status,'cancelled');assert.equal(st.nodes.answer.state,'review');assert.equal(st.nodes.answer.proposal.workerSession,'id-1');
 assert.equal(st.nodes.answer.receipt,null);assert.equal(st.sessionCount,2);assert.equal(st.estimatedUsd,.005);
 assert.equal((await runController(dir)).sessionCount,2);
 fs.unlinkSync(stop);
 const result=await runController(dir);
 assert.equal(result.status,'complete');assert.deepEqual(roles,['worker','verifier','verifier']);
 assert.equal(result.nodes.answer.receipt.workerSession,'id-1');assert.equal(result.nodes.answer.receipt.reviewerSession,'id-3');
 assert.equal(result.estimatedUsd,.005);assert.equal(result.reportedUsd,.002);
});
for(const [stage,index,retained] of [['review preflight',2,'review'],['reviewer result check',3,'review'],['final receipt recheck',4,'done']]){
 test('STOP during '+stage+' is not evidence that the producer is wrong',async t=>{
  const source=`const fs=require('fs'); const n=Number(fs.existsSync('calls')?fs.readFileSync('calls'):0)+1;
   fs.writeFileSync('calls',String(n));${checkSource};if(n===${index}){fs.writeFileSync('waiting','1');setTimeout(()=>{},20000)}`;
  const {dir,stop,roles}=lab(t,{check:source});
  const running=runController(dir),marker=path.join(dir,'waiting');
  const end=Date.now()+5000;while(!fs.existsSync(marker)&&Date.now()<end)await delay(10);
  const reached=fs.existsSync(marker);fs.writeFileSync(stop,'1');const first=await running;
  assert.ok(reached,'controlled check reached');assert.equal(first.status,'incomplete');assert.match(first.stopReason,/writer termination unconfirmed/);
  const checkpoint=loadCheckpoint(dir);assert.equal(checkpoint.nodes.answer.state,retained);
  assert.equal(checkpoint.nodes.answer.attempts,1);assert.equal(checkpoint.checkWriterFence.node,'answer');
  assert.equal(first.nodes.answer.receipt,null);assert.equal(first.nodes.answer.productDefectAttempts,0);
  if(retained==='done')assert.equal(first.nodes.answer.historicalReceipt.workerSession,'id-1');
  else assert.equal(checkpoint.nodes.answer.proposal.workerSession,'id-1');
  fs.unlinkSync(stop);const result=await runController(dir);
  assert.equal(result.status,'incomplete');assert.match(result.stopReason,/writer termination unconfirmed/);
  assert.equal(result.nodes.answer.attempts,1);assert.equal(result.nodes.answer.receipt,null);
  assert.equal(result.nodes.answer.productDefectAttempts,0);assert.equal(fs.readFileSync(path.join(dir,'answer.txt'),'utf8'),'42');
  assert.deepEqual(roles,index===2?['worker']:['worker','verifier']);
 });
}
test('a changed artifact cannot ride a retained proposal to acceptance',async t=>{
 const {dir,stop,roles}=lab(t,{limits:{maxCycles:1},onCall:({n,stop})=>{if(n===2)fs.writeFileSync(stop,'1');}});
 assert.equal((await runController(dir)).status,'cancelled');fs.unlinkSync(stop);fs.writeFileSync(path.join(dir,'answer.txt'),'unexpected bytes');
 const result=await runController(dir);
 assert.equal(result.status,'incomplete');assert.equal(result.nodes.answer.receipt,null);assert.deepEqual(roles,['worker','verifier']);
});
test('a billed but stopped reviewer still consumes the session and per-node attempt limits',async t=>{
 const {dir,stop,roles}=lab(t,{limits:{maxAttemptsPerNode:1,maxSessions:2},onCall:({n,stop})=>{if(n===2)fs.writeFileSync(stop,'1');}});
 const stopped=await runController(dir);assert.equal(stopped.status,'cancelled');fs.unlinkSync(stop);
 const limited=await runController(dir);
 assert.equal(limited.status,'incomplete');assert.equal(limited.nodes.answer.state,'review');assert.equal(limited.spentUsd,.002);assert.equal(limited.sessionCount,2);
 const perNode=await runController(dir,{limits:{maxSessions:3}});
 assert.equal(perNode.status,'incomplete');assert.match(perNode.stopReason,/reviewer attempt limit/);
 assert.deepEqual(roles,['worker','verifier']);
});
test('over-budget review cannot certify, cannot auto-launch, and need not rerun an unchanged worker after a budget extension',async t=>{
 const {dir,roles}=lab(t,{limits:{budgetUsd:.02},onCall:({n})=>n===2?{costUsd:.03}:{}});
 const stopped=await runController(dir);assert.equal(stopped.status,'budget-stop');assert.equal(stopped.nodes.answer.state,'review');assert.equal(stopped.nodes.answer.receipt,null);
 const unchanged=await runController(dir);assert.equal(unchanged.status,'budget-stop');assert.equal(unchanged.sessionCount,2);
 const done=await runController(dir,{limits:{budgetUsd:.1}});assert.equal(done.status,'complete');
 assert.equal(done.spentUsd,.032);assert.deepEqual(roles,['worker','verifier','verifier']);
});
for(const [variant,reply] of [['throws',()=>{throw Error('unexpected disconnect')}],['null',()=>null],['untyped outcome',()=>({})],['ambiguous outcome',()=>({ok:1})]]){
 test('an adapter that '+variant+' after launch cannot silently replay a producer with an unknown outcome',async t=>{
  const {dir}=lab(t);let calls=0;t.mock.method(adapters.external,'run',async()=>{calls++;return reply()});
  const first=await runController(dir);assert.equal(first.status,'incomplete');assert.equal(first.sessionCount,1);assert.equal(first.estimatedUsd,.005);assert.match(first.stopReason,/outcome unknown/);
  const resumed=await runController(dir);assert.equal(resumed.sessionCount,1);assert.equal(calls,1);
 });
}
for(const [first,second] of [['answer.txt','answer.txt'],['answer.txt','ANSWER.txt'],['folder','folder/answer.txt']]){
 test('conflicting artifact ownership '+first+' / '+second+' is rejected before any spend in new projects',async t=>{
  const {dir,roles}=lab(t),file=path.join(dir,'agora.json'),spec=JSON.parse(fs.readFileSync(file));
  const ca=spec.criteria[0];ca.artifacts=[first];spec.criteria.push({...ca,id:'two',dependsOn:['answer'],artifacts:[second]});
  fs.writeFileSync(file,JSON.stringify(spec));await assert.rejects(runController(dir),/Conflicting artifact (ownership|paths)/i);assert.deepEqual(roles,[]);
 });
}
test('existing RC1 checkpoint retains its original receipt and pins legacy compatibility without another launch',async t=>{
 const {dir,roles}=lab(t);assert.equal((await runController(dir)).status,'complete');
 // Represent the exact RC1 checkpoint shape for the version boundary. RC2
 // standalone release tests can additionally import a genuine RC1 project.
 const st=loadCheckpoint(dir),r=st.nodes.answer.receipt;delete st.reviewProtocol;delete r.reviewProtocol;
 saveCheckpoint(dir,st);const migrated=await runController(dir),after=loadCheckpoint(dir);
 assert.equal(migrated.status,'complete');assert.equal(after.reviewProtocol,'rc1-compat');assert.equal(after.nodes.answer.receipt.reviewProtocol,'rc1-unscoped');
 assert.equal(after.nodes.answer.receipt.workerSession,r.workerSession);assert.equal(after.nodes.answer.receipt.reviewerSession,r.reviewerSession);assert.equal(after.nodes.answer.receipt.digest,r.digest);assert.deepEqual(roles,['worker','verifier']);
});
test('fresh jobs default to scoped replies; compatibility is an explicit per-project option',async t=>{
 const {dir,roles}=lab(t,{limits:{maxSessions:2},onCall:({ctx})=>ctx.role==='verifier'?{text:'{"verdict":"pass","reason":"RC1 host format"}'}:{}});
 const fresh=await runController(dir);assert.equal(fresh.status,'incomplete');assert.equal(fresh.verification.reviewProtocol,'scoped-v2');assert.equal(fresh.nodes.answer.receipt,null);
 assert.deepEqual(roles,['worker','verifier']);
});
test('explicit RC1 bridge mode accepts its historical receipt as unscoped, not as a v2 attestation',async t=>{
 const {dir}=lab(t,{onCall:({ctx})=>ctx.role==='verifier'?{text:'{"verdict":"pass","reason":"RC1 host format"}'}:{}});
 const file=path.join(dir,'agora.json'),spec=JSON.parse(fs.readFileSync(file));spec.verification.reviewProtocol='rc1-compat';fs.writeFileSync(file,JSON.stringify(spec));
 const result=await runController(dir);assert.equal(result.status,'complete');assert.equal(result.nodes.answer.receipt.reviewProtocol,'rc1-unscoped');
});
for(const reason of ['operator stop','substantive negative review','changed source']){
 test('an already-erased RC1 proposal is recovered only for a matching STOP witness: '+reason,async t=>{
  const {dir,stop,roles}=lab(t,{limits:{maxCycles:1},onCall:({n,stop})=>{if(n===2)fs.writeFileSync(stop,'1');}});
  assert.equal((await runController(dir)).status,'cancelled');fs.unlinkSync(stop);
  const st=loadCheckpoint(dir),n=st.nodes.answer;delete st.reviewProtocol;n.state='failed';n.proposal=null;n.lastCheckPass=false;n.lastError='operator stop';
  if(reason==='substantive negative review')st.ledger.at(-1).error='arithmetic was wrong';if(reason==='changed source')fs.appendFileSync(path.join(dir,'answer.txt'),'changed');
  saveCheckpoint(dir,st);const result=await runController(dir),node=loadCheckpoint(dir).nodes.answer;
  if(reason==='operator stop'){
   assert.equal(result.status,'complete');assert.deepEqual(roles,['worker','verifier','verifier']);assert.equal(node.receipt.workerSession,'id-1');assert.deepEqual(node.recoveredFromRc1Stop,{producerIndex:1,reviewerIndex:2});
  }else{assert.equal(result.status,'incomplete');assert.equal(node.receipt,null);assert.deepEqual(roles,['worker','verifier']);assert.equal(node.recoveredFromRc1Stop,undefined);}
 });
}
test('bad scoped instructions are detected before dispatch, not after a billable producer returns',async t=>{
 const {dir,roles}=lab(t),file=path.join(dir,'agora.json'),spec=JSON.parse(fs.readFileSync(file));
 delete spec.criteria[0].description;fs.writeFileSync(file,JSON.stringify(spec));await assert.rejects(runController(dir),/criterion needs a nonblank description/);assert.equal(roles.length,0);
 spec.criteria[0].description='Write answer.txt';spec.objective='a'.repeat(262144);fs.writeFileSync(file,JSON.stringify(spec));
 const oversized=await runController(dir);assert.equal(oversized.status,'incomplete');assert.match(oversized.stopReason,/prompt exceeds/);assert.equal(oversized.sessionCount,0);assert.equal(roles.length,0);
});
