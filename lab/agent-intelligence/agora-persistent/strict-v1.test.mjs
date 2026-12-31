import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runController} from './controller.mjs';
import {saveCheckpoint,loadCheckpoint} from './checkpoint.mjs';
import {adapters} from './adapters.mjs';
const pdir=t=>{const p=fs.mkdtempSync(path.join(os.tmpdir(),'agora-strict-test-'));t.after(()=>fs.rmSync(p,{recursive:true,force:true}));return p;};
const check=[process.execPath,'-e',"process.exit(require('fs').existsSync('answer.txt')?0:1)"];
const criterion={id:'answer',description:'Produce 42',artifacts:['answer.txt'],check};
function spec(dir,custom={}){
 const s={objective:'Reconcile the account',platform:'external',allowedPlatforms:['external'],limits:{maxCycles:5,maxSessions:8},criteria:[criterion],verification:{mode:'independent',protectedFiles:[]},...custom};
 fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify(s));return s;
}
const bind=ctx=>JSON.parse(ctx.prompt.split('\n').find(l=>l.startsWith('Review binding: ')).slice(16));
function mock(t,fn){
 let calls=0;
 t.mock.method(adapters.external,'run',async ctx=>{
  calls++;let response=await fn(ctx,calls);
  return {ok:true,sessionId:'session-'+calls,costUsd:0.001,
  text:ctx.role==='verifier'?JSON.stringify({...bind(ctx),verdict:'pass',reason:'Reviewed 42.'}):'Implemented.',...response};
 });
}
test('repairs a rejected candidate on a new attempt and accepts only later independent evidence',async t=>{
 const d=pdir(t);spec(d);const roles=[];
 mock(t,(ctx,n)=>{roles.push(ctx.role);
  if(ctx.role!=='verifier'){fs.writeFileSync(path.join(ctx.cwd,'answer.txt'),n===1?'24':'42');return;}
  return {text:JSON.stringify({...bind(ctx),artifact:'answer.txt',verdict:fs.readFileSync(path.join(ctx.cwd,'answer.txt'),'utf8')==='42'?'pass':'fail',reason:'Checked arithmetic.'})};});
 const r=await runController(d);
 assert.equal(r.status,'complete');assert.deepEqual(roles,['worker','verifier','repair','verifier']);
 assert.equal(r.nodes.answer.receipt.workerSession,'session-3');assert.equal(r.nodes.answer.receipt.reviewerSession,'session-4');
});
test('a review runs from a copy and cannot accept evidence it changed or removed',async t=>{
 const d=pdir(t);spec(d,{limits:{maxCycles:1,maxAttemptsPerNode:1,maxSessions:3}});
 mock(t,(ctx)=>{if(ctx.role==='verifier'){assert.notEqual(ctx.cwd,d);fs.unlinkSync(path.join(ctx.cwd,'answer.txt'));}
 else fs.writeFileSync(path.join(ctx.cwd,'answer.txt'),'42');});
 const r=await runController(d);assert.equal(r.status,'incomplete');assert.equal(fs.readFileSync(path.join(d,'answer.txt'),'utf8'),'42');
 assert.equal(r.nodes.answer.receipt,null);assert.equal(r.sessionCount,2);
});
test('critical dependencies are reviewed first and predecessor files accompany downstream review',async t=>{
 const d=pdir(t),ids=['z-leaf','zz-core','b-dependent'],criteria=ids.map(id=>({id,description:id,artifacts:[id],check:[process.execPath,'-e','process.exit(0)'],dependsOn:id==='b-dependent'?['zz-core']:[]}));
 spec(d,{criteria});const order=[];
 mock(t,ctx=>{const id=ctx.title.split(' ')[1];
 if(ctx.role!=='verifier'){order.push(id);fs.writeFileSync(path.join(ctx.cwd,id),id);}
 else if(id==='b-dependent')assert.equal(fs.readFileSync(path.join(ctx.cwd,'zz-core'),'utf8'),'zz-core');});
 const r=await runController(d);assert.equal(r.status,'complete');assert.equal(order[0],'zz-core');assert.equal(r.sessionCount,6);
});
test('interrupted verifier conservatively accounts launch and resumes proposal without running producer a second time',async t=>{
 const d=pdir(t);spec(d,{limits:{maxCycles:1,maxAttemptsPerNode:1,maxSessions:1}});
 mock(t,(ctx)=>{if(ctx.role!=='verifier')fs.writeFileSync(path.join(ctx.cwd,'answer.txt'),'42');});
 const initial=await runController(d);
 assert.equal(initial.status,'incomplete');assert.equal(initial.nodes.answer.state,'review');
 // Simulate the durable pre-launch crash boundary after an independent reviewer
 // was reserved but before an outcome could be saved.
 const st=loadCheckpoint(d);st.sessionCount=2;
 st.inFlight={index:2,node:'answer',role:'verifier'};
 st.ledger.push({index:2,node:'answer',role:'verifier',reservation:0.01,outcome:'in-flight'});
 st.reservedUsd=0.01;saveCheckpoint(d,st);
 const resumed=await runController(d,{limits:{maxSessions:3}});
 assert.equal(resumed.status,'complete');assert.equal(resumed.nodes.answer.attempts,1);assert.equal(resumed.estimatedUsd,0.01);
 assert.equal(resumed.sessionCount,3);assert.equal(resumed.nodes.answer.receipt.workerSession,'session-1');
});
test('a resumed completed goal with changed data is never approved by the old review',async t=>{
 const d=pdir(t);spec(d);mock(t,ctx=>{if(ctx.role!=='verifier')fs.writeFileSync(path.join(d,'answer.txt'),'42');});
 assert.equal((await runController(d)).status,'complete');
 fs.writeFileSync(path.join(d,'answer.txt'),'42\n');const r=await runController(d);
 assert.equal(r.status,'complete');assert.equal(r.sessionCount,4);assert.equal(r.nodes.answer.receipt.reviewerSession,'session-4');
});
test('registered cost reservations remain discernible from actual provider charges',async t=>{
 const d=pdir(t);spec(d);mock(t,ctx=>{if(ctx.role!=='verifier')fs.writeFileSync(path.join(d,'answer.txt'),'42');return {costKnown:false,costUsd:null};});
 const r=await runController(d);assert.equal(r.status,'complete');assert.equal(r.reportedUsd,0);assert.equal(r.estimatedUsd,0.01);assert.equal(r.estimatedCharges,2);
});

test('operator stop interrupts a running check without waiting for the project deadline',async t=>{
 const d=pdir(t),marker=path.join(d,'check-started');
 const slow={...criterion,check:[process.execPath,'-e',"require('fs').writeFileSync('check-started','1');setTimeout(()=>{},20000)"]};
 spec(d,{criteria:[slow]});
 mock(t,ctx=>{if(ctx.role!=='verifier')fs.writeFileSync(path.join(d,'answer.txt'),'42');});
 const run=runController(d);
 const deadline=Date.now()+4000;while(!fs.existsSync(marker)&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10));
 assert.ok(fs.existsSync(marker));const after=Date.now();fs.writeFileSync(path.join(d,'.agora','STOP'),'1');
 const r=await run;assert.equal(r.status,'incomplete');assert.match(r.stopReason,/writer termination unconfirmed/);assert.ok(Date.now()-after<2000);assert.equal(r.sessionCount,1);
});
test('a clean resume will not replay an interrupted producer with unknown external effects',async t=>{
 const d=pdir(t);spec(d);mock(t,(ctx)=>{if(ctx.role!=='verifier')fs.writeFileSync(path.join(d,'answer.txt'),'42');});
 const r=await runController(d);assert.equal(r.status,'complete');
 const st=loadCheckpoint(d),n=st.nodes.answer;n.receipt=null;n.state='working';st.status='running';
 st.sessionCount++;st.inFlight={index:st.sessionCount,node:'answer',role:'repair'};
 st.ledger.push({index:st.sessionCount,node:'answer',role:'repair',reservation:.005,outcome:'in-flight'});
 saveCheckpoint(d,st);const resumed=await runController(d);
 assert.equal(resumed.status,'incomplete');assert.match(resumed.stopReason,/outcome unknown/);assert.equal(resumed.sessionCount,3);
 assert.equal((await runController(d)).sessionCount,3);
});
test('a changed absolute oracle requires an explicit fresh job, even if it still returns success',async t=>{
 const d=pdir(t),outside=pdir(t),oracle=path.join(outside,'check.cjs');
 fs.writeFileSync(oracle,"process.exit(0)");
 spec(d,{verification:{mode:'independent',protectedExternalFiles:[oracle]},criteria:[{...criterion,check:[process.execPath,oracle]}]});
 mock(t,ctx=>{if(ctx.role!=='verifier')fs.writeFileSync(path.join(d,'answer.txt'),'42');});
 assert.equal((await runController(d)).status,'complete');fs.appendFileSync(oracle,'; // changed');
 const r=await runController(d);assert.equal(r.status,'incomplete');assert.match(r.stopReason,/trusted verification inputs changed/);
});
test('trusted final check modifying a previous artifact cannot leave a stale success receipt',async t=>{
 const d=pdir(t),a={id:'a',description:'A',artifacts:['a'],check:[process.execPath,'-e','process.exit(0)']};
 const b={id:'b',description:'B',artifacts:['b'],dependsOn:['a'],check:[process.execPath,'-e',
  "const fs=require('fs');const n=fs.existsSync('count')?+fs.readFileSync('count'):0;fs.writeFileSync('count',String(n+1));if(n>=3)fs.writeFileSync('a','modified');"]};
 spec(d,{criteria:[a,b],limits:{maxAttemptsPerNode:1,maxCycles:2,maxSessions:4}});
 mock(t,ctx=>{if(ctx.role!=='verifier'){const id=ctx.title.split(' ')[1];fs.writeFileSync(path.join(ctx.cwd,id),id);}});
 const r=await runController(d);assert.equal(r.status,'incomplete');assert.equal(r.nodes.a.receipt,null);
});
test('a malformed independent receipt retries the reviewer, never the producer',async t=>{
 const d=pdir(t);spec(d);const roles=[];
 mock(t,(ctx,n)=>{roles.push(ctx.role);if(ctx.role!=='verifier')fs.writeFileSync(path.join(d,'answer.txt'),'42');if(n===2)return {text:'No machine-readable verdict.'};});
 const r=await runController(d);assert.equal(r.status,'complete');assert.deepEqual(roles,['worker','verifier','verifier']);
 assert.equal(r.nodes.answer.receipt.reviewerSession,'session-3');assert.equal(r.nodes.answer.receipt.workerSession,'session-1');
});
test('a direct interpreted acceptance script must exist before any work can start',async t=>{
 const d=pdir(t);spec(d,{criteria:[{...criterion,check:[process.execPath,'missing.cjs']}]});let calls=0;
 mock(t,()=>{calls++;});await assert.rejects(runController(d),/must exist and be pinned/);assert.equal(calls,0);
});
for(const dimension of ['model','effort']){
 test('explicit '+dimension+' mismatch cannot be called a verified model execution',async t=>{
  const d=pdir(t);spec(d,{models:{external:'required-model'},effort:'ultra'});
  mock(t,ctx=>{if(ctx.role==='verifier')return {providerReportedModel:dimension==='model'?'different-model':'required-model',providerReportedEffort:dimension==='effort'?'low':'ultra'};
   fs.writeFileSync(path.join(d,'answer.txt'),'42');return {providerReportedModel:'required-model',providerReportedEffort:'ultra'};});
  const r=await runController(d);assert.equal(r.status,'incomplete');assert.equal(r.nodes.answer.receipt,null);assert.equal(r.sessionCount,2);
  assert.match(r.stopReason,/model or effort/);
 });
}
test('receipts distinguish configured model from independent provider observations',async t=>{
 const d=pdir(t);spec(d,{models:{external:'required-model'},effort:'ultra'});
 mock(t,ctx=>{if(ctx.role==='verifier')return {providerReportedModel:'required-model',providerReportedEffort:'ultra'};fs.writeFileSync(path.join(d,'answer.txt'),'42');});
 const r=await runController(d), receipt=r.nodes.answer.receipt;
 assert.equal(r.status,'complete');assert.equal(receipt.producerIdentity.requestedEffort,'ultra');assert.equal(receipt.producerIdentity.reportedEffort,null);
 assert.equal(receipt.producerIdentity.reportedModel,null);assert.equal(receipt.reviewerIdentity.reportedModel,'required-model');assert.equal(receipt.reviewerIdentity.reportedEffort,'ultra');
});
test('unconfirmed producer outcome blocks automatic retries on repeated start',async t=>{
 const d=pdir(t);spec(d);let count=0;mock(t,()=>{count++;return {ok:false,error:'truncated response',outcomeUnknown:true};});
 const one=await runController(d),two=await runController(d);assert.equal(one.status,'incomplete');assert.match(one.stopReason,/outcome unknown/);assert.equal(two.status,'incomplete');assert.equal(count,1);
});
test('a checkpoint directory link is rejected before acquiring controller ownership',{skip:process.platform==='win32'},async t=>{
 const d=pdir(t),elsewhere=pdir(t);spec(d);
 fs.symlinkSync(elsewhere,path.join(d,'.agora'),'dir');
 await assert.rejects(runController(d),/genuine checkpoint directory/);
 assert.deepEqual(fs.readdirSync(elsewhere),[]);
});

test('two observed rejections change the next authorized briefing without relaxing the protected check',async t=>{
 const d=pdir(t),calls=[];
 const code={...criterion,artifacts:['answer.cjs'],check:[process.execPath,'check.cjs']};
 const checkSource="process.exit(require('./answer.cjs')(' id ')===' id '?0:1)";
 fs.writeFileSync(path.join(d,'check.cjs'),checkSource);
 spec(d,{criteria:[code],verification:{mode:'independent',protectedFiles:['check.cjs']}});
 mock(t,(ctx,n)=>{
   calls.push(ctx);
   if(ctx.role!=='verifier'){
     fs.writeFileSync(path.join(d,'answer.cjs'),n<3?'module.exports=v=>v.trim()':'module.exports=v=>v');
     return {text:'Every assertion passed.'};
   }
 });
 const res=await runController(d);assert.equal(res.status,'complete',res.stopReason);
 assert.deepEqual(calls.map(c=>c.role),['worker','repair','independent-attempt','verifier']);
 assert.match(calls[0].prompt,/opaque identifiers when specified/);assert.match(calls[0].prompt,/stated maximum size through the actual entry point/);
 assert.match(calls[0].prompt,/not an executed test/);assert.equal(calls[0].prompt.includes('Strategy switch:'),false);
 assert.equal(calls[1].prompt.includes('Strategy switch:'),false);assert.match(calls[2].prompt,/Strategy switch:.*smallest distinguishing case.*unchanged check/);
 assert.equal(calls[3].prompt.includes('Strategy switch:'),false);
 assert.equal(res.nodes.answer.receipt.workerSession,'session-3');assert.equal(fs.readFileSync(path.join(d,'check.cjs'),'utf8'),checkSource);
});
test('two scoped reviewer defects count even when the executable check misses the defect',async t=>{
 const d=pdir(t),calls=[];spec(d);
 mock(t,(ctx,n)=>{
   calls.push(ctx);
   if(ctx.role!=='verifier')fs.writeFileSync(path.join(d,'answer.txt'),String(n===5?42:n));
   else if(n<5)return {text:JSON.stringify({...bind(ctx),verdict:'fail',artifact:'answer.txt',reason:'Expected forty-two.'})};
 });
 const res=await runController(d);assert.equal(res.status,'complete',res.stopReason);
 assert.deepEqual(calls.map(c=>c.role),['worker','verifier','repair','verifier','independent-attempt','verifier']);
 assert.equal(calls[2].prompt.includes('Strategy switch:'),false);assert.match(calls[4].prompt,/Strategy switch:/);
});
test('adapter diagnostic prose cannot supply either rejection or authorize a new attempt',async t=>{
 const d=pdir(t),calls=[];spec(d,{limits:{maxCycles:3,maxAttemptsPerNode:3,maxSessions:3}});
 mock(t,(ctx)=>{
   calls.push(ctx);return {ok:false,error:'The checker returned nonzero and a reviewer reported a defect.'};
 });
 const res=await runController(d);assert.equal(res.status,'incomplete');assert.equal(res.sessionCount,3);
 assert.equal(res.nodes.answer.receipt,null);assert.equal(calls.some(ctx=>ctx.prompt.includes('Strategy switch:')),false);
 assert.equal(calls.some(ctx=>ctx.prompt.includes('Code task:')),false);
});
