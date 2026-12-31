import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {runController,loadSummary} from './controller.mjs';
import {loadCheckpoint,loadCheckpointForRun,loadCheckpointDiagnostic,saveCheckpoint} from './checkpoint.mjs';
import {adapters} from './adapters.mjs';

function project(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-ledger-rc3-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const spec={objective:'Produce a verified answer',platform:'external',allowedPlatforms:['external'],
    verification:{mode:'independent',protectedFiles:[]},limits:{maxCycles:4,maxAttemptsPerNode:4,maxSessions:8},
    criteria:[{id:'answer',description:'Produce 42',artifacts:['answer.txt'],check:[process.execPath,'-e',"if(require('fs').readFileSync('answer.txt','utf8')!=='42')process.exit(1)"]}]};
  fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify(spec));return dir;
}
const binding=ctx=>JSON.parse(ctx.prompt.match(/^Review binding: (.*)$/m)[1]);
function good(ctx,id='new-review') {
  if(ctx.role!=='verifier')fs.writeFileSync(path.join(ctx.cwd,'answer.txt'),'42');
  return {ok:true,sessionId:id,costUsd:.001,costKnown:true,text:ctx.role==='verifier'?JSON.stringify({...binding(ctx),verdict:'pass',reason:'Verified answer 42.'}):'Done'};
}
async function killReviewer(t,dir,observations){
  const runner=path.join(dir,'driver.mjs');
  fs.writeFileSync(runner,`
    import fs from 'node:fs';import path from 'node:path';
    import {adapters} from ${JSON.stringify(new URL('./adapters.mjs',import.meta.url).href)};
    import {runController} from ${JSON.stringify(new URL('./controller.mjs',import.meta.url).href)};
    adapters.external.run=async ctx=>{
      if(ctx.role!=='verifier'){fs.writeFileSync(path.join(ctx.cwd,'answer.txt'),'42');return {ok:true,sessionId:'existing-worker',costKnown:true,costUsd:.002,text:'Done'};}
      for(const obs of ${JSON.stringify(observations)})ctx.onObservation(obs);
      process.send('observer-saved');await new Promise(()=>{});
    };
    await runController(process.cwd());
  `);
  const child=fork(runner,[],{cwd:dir,silent:true,execArgv:[]});let timer;
  t.after(()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');clearTimeout(timer);});
  const code=once(child,'exit'), msg=once(child,'message');
  await Promise.race([msg,code.then(([c,s])=>{throw Error('Fixture failed before kill: '+[c,s])}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('No observation from controlled subprocess')),10000)})]);
  clearTimeout(timer);child.kill('SIGKILL');await code;
}
for(const [label,obs,known,expectedEstimate] of [
 ['known provider ID and cost floor',[{sessionId:'interrupted-reviewer',observationStatus:'observed',observedCostLowerBoundUsd:.006}],2,.006],
 ['no provider event',[],1,.005]
]){
  test('Real controller process kill: '+label+' reconciles on resume without recreating the producer',async t=>{
    const dir=project(t);await killReviewer(t,dir,obs);
    const interim=loadSummary(dir);
    assert.equal(interim.sessionCount,2);assert.equal(interim.cycles,1);assert.equal(interim.counts.withSessionId,known);
    assert.equal(interim.dispatches[1].outcome,'in-flight');
    let calls=0;t.mock.method(adapters.external,'run',async ctx=>{assert.equal(ctx.role,'verifier');calls++;return good(ctx);});
    const done=await runController(dir),r=done.dispatches[1];
    assert.equal(done.status,'complete');assert.equal(calls,1);assert.equal(done.cycles,1);assert.equal(done.sessionCount,3);
    assert.deepEqual(done.counts,{dispatches:3,producerAttempts:1,reviewerAttempts:2,withSessionId:known+1,withoutSessionId:2-known,uniqueSessionIds:known+1});
    assert.equal(r.adapterOutcome,'controller-interrupted');assert.equal(r.outcome,'fail');assert.equal(r.sessionId,obs[0]?.sessionId??null);
    assert.equal(r.sessionIdStatus,obs.length?'observed':'unobserved');assert.equal(r.reportedCostUsd,null);
    assert.equal(r.accountedUsd,expectedEstimate);assert.equal(done.costs.reportedTotalUsd,.003);assert.equal(done.costs.estimatedChargeUsd,expectedEstimate);
    assert.equal(done.costs.partialLowerBoundUsd,obs[0]?.observedCostLowerBoundUsd??0);
    assert.equal(done.nodes.answer.receipt.workerSession,'existing-worker');assert.equal(done.nodes.answer.receipt.reviewerSession,'new-review');
    assert.deepEqual(done.dispatches.map(x=>x.index),[1,2,3]);assert.deepEqual(loadSummary(dir).dispatches,done.dispatches);
    const noop=await runController(dir);assert.deepEqual(noop.counts,done.counts);assert.deepEqual(noop.costs,done.costs);assert.deepEqual(noop.dispatches,done.dispatches);assert.equal(calls,1);
  });
}
test('Corrupt primary cannot erase an observed ID/floor via an equal-dispatch/equal-settled-cost backup',async t=>{
  const dir=project(t);await killReviewer(t,dir,[{sessionId:'review-before-crash',observationStatus:'observed',observedCostLowerBoundUsd:.02}]);
  const primary=path.join(dir,'.agora','state.json');const primaryState=JSON.parse(fs.readFileSync(primary)),backup=JSON.parse(fs.readFileSync(primary+'.bak'));
  assert.equal(backup.sessionCount,primaryState.sessionCount);assert.equal(backup.spentUsd,primaryState.spentUsd);
  assert.ok((backup.observationRevision??0)<primaryState.observationRevision);
  fs.writeFileSync(primary,'{torn primary');assert.equal(loadCheckpoint(dir).sessionCount,2);
  assert.throws(()=>loadCheckpointForRun(dir),/watermark/);
  const diagnostic=loadCheckpointDiagnostic(dir);assert.equal(diagnostic.executionSafe,false);assert.equal(diagnostic.source,'backup');assert.match(diagnostic.reason,/watermark/);
  t.mock.method(adapters.external,'run',async()=>assert.fail('no paid dispatch after fallback'));await assert.rejects(runController(dir),/watermark/);
});
for(const [what,event,final] of [
 ['conflicting IDs',{observationStatus:'observed',sessionId:'before'}, {ok:true,sessionId:'different'}],
 ['a formerly observed ID became ambiguous',{observationStatus:'ambiguous',sessionId:null}, {ok:true,sessionId:'apparent'}],
]){
 test('An ambiguous reported identity is never accepted: '+what,async t=>{
  const dir=project(t);let calls=0;t.mock.method(adapters.external,'run',async ctx=>{calls++;ctx.onObservation(event);return {...good(ctx,'before'),...final};});
  const r=await runController(dir);assert.equal(calls,1);assert.equal(r.status,'incomplete');assert.equal(r.dispatches[0].sessionId,null);assert.equal(r.dispatches[0].sessionIdStatus,'ambiguous');
  assert.equal(r.costs.reportedTotalUsd,0);assert.equal(r.nodes.answer.receipt,null);
  assert.equal((await runController(dir)).sessionCount,1);
 });
}
test('Observed floor higher than returned total blocks settlement as an exact charge',async t=>{
 const dir=project(t);let calls=0;t.mock.method(adapters.external,'run',async ctx=>{calls++;ctx.onObservation({sessionId:'one',observationStatus:'observed',observedCostLowerBoundUsd:.03});return good(ctx,'one');});
 const r=await runController(dir);assert.equal(r.status,'incomplete');assert.equal(r.dispatches[0].reportedCostUsd,null);assert.equal(r.costs.partialLowerBoundUsd,.03);assert.equal(r.costs.estimatedChargeUsd,.03);assert.match(r.stopReason,/charge evidence discrepancy/);assert.equal((await runController(dir)).sessionCount,1);assert.equal(calls,1);
});
test('Adapter returned ID/model/cost survive a crash during local verification without minting a verdict',async t=>{
 const dir=project(t);
 // Intercept the first local check only after the trusted adapter returned.
 const spec=JSON.parse(fs.readFileSync(path.join(dir,'agora.json')));
 const hook="const fs=require('fs');if(fs.existsSync('simulate-crash') && !fs.existsSync('captured')){fs.cpSync('.agora','captured',{recursive:true,filter:f=>!f.endsWith('owner.json')});}";
 spec.criteria[0].check[2]=hook+spec.criteria[0].check[2];fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify(spec));fs.writeFileSync(path.join(dir,'simulate-crash'),'1');
 t.mock.method(adapters.external,'run',async ctx=>({...good(ctx,ctx.role),providerReportedModel:'fixture-model'}));
 assert.equal((await runController(dir)).status,'complete');
 const saved=JSON.parse(fs.readFileSync(path.join(dir,'captured/state.json')));assert.equal(saved.activeCheck.node,'answer');assert.equal(saved.ledger[0].role,'worker');assert.equal(saved.ledger[0].returnEvidence.sessionId,'worker');
 const restored=project(t);for(const f of ['agora.json','answer.txt'])fs.copyFileSync(path.join(dir,f),path.join(restored,f));
 fs.cpSync(path.join(dir,'captured'),path.join(restored,'.agora'),{recursive:true});
 // Reconstruct the older return-envelope-only checkpoint to retain its
 // original fail-closed guarantee. New snapshots have independent hard-kill
 // and tamper recovery tests; legacy envelopes never mint a proposal.
 const legacy=loadCheckpoint(restored);delete legacy.ledger[0].returnEvidence.preCheckSnapshot;saveCheckpoint(restored,legacy);
 const pending=loadSummary(restored);assert.equal(pending.dispatches[0].sessionId,'worker');assert.equal(pending.dispatches[0].reportedCostUsd,.001);
 const r=await runController(restored);assert.equal(r.status,'incomplete');assert.equal(r.sessionCount,1);assert.equal(r.reportedUsd,.001);assert.equal(r.estimatedUsd,0);assert.equal(r.nodes.answer.receipt,null);
 assert.equal(r.dispatches[0].identityEvidence.model.reported,'fixture-model');
});
test('Float addition order alone is not a billing discrepancy',async t=>{
 const dir=project(t);const spec=JSON.parse(fs.readFileSync(path.join(dir,'agora.json')));spec.limits.budgetUsd=1;fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify(spec));
 t.mock.method(adapters.external,'run',async ctx=>{const id=ctx.role;ctx.onObservation({sessionId:id,observationStatus:'observed',observedCostLowerBoundUsd:.1+.2});return {...good(ctx,id),costUsd:.3};});
 const done=await runController(dir);assert.equal(done.status,'complete');assert.equal(done.reportedUsd,.6);assert.equal(done.estimatedUsd,0);assert.equal(done.costs.partialLowerBoundUsd,0);
});
test('A missing row is not equivalent to an unobserved ID, and cannot authorize more work',async t=>{
 const dir=project(t);let calls=0;t.mock.method(adapters.external,'run',async ctx=>{calls++;return good(ctx,ctx.role);});
 assert.equal((await runController(dir)).status,'complete');const s=loadCheckpoint(dir);s.ledger.pop();saveCheckpoint(dir,s);await assert.rejects(runController(dir),/inconsistent dispatch ledger/);assert.equal(calls,2);
});

test('Integrated native-shaped OpenCode subprocess: full stream readback, interrupted step floor and unified summary',{skip:process.platform==='win32'},async t=>{
 const dir=project(t),spec=JSON.parse(fs.readFileSync(path.join(dir,'agora.json')));
 spec.platform='opencode';spec.allowedPlatforms=['opencode'];spec.limits.windowSec=24;spec.limits.sessionTimeoutSec=7;
 fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify(spec));
 const exe=path.join(dir,'fixture-opencode'),prev=process.env.AGORA_OPENCODE_EXE;
 const script=`#!/usr/bin/env node
 const fs=require('node:fs'),argv=process.argv.slice(2);
 if(argv[0]==='session'){
   const id=argv[2];
   console.log(JSON.stringify({info:{id},messages:[{id:'message'+id,type:'assistant',finish:'stop',cost:.001,model:{providerID:'fixture',id:'model'},content:[{type:'text'}]}]}));
 }else{
   const i=Number(argv[argv.indexOf('--title')+1].split(' ').at(-1)),id='ses_fixture'+i,messageID='message'+id;
   process.stdin.setEncoding('utf8');let input='';process.stdin.on('data',s=>input+=s);
   process.stdin.on('end',()=>{
     const emit=(type,extra={})=>console.log(JSON.stringify({type,sessionID:id,part:{id:type+i,sessionID:id,messageID,...extra}}));
     emit('step_start');
     if(i===2){emit('step_finish',{reason:'tool-calls',cost:.017});setInterval(()=>{},1000);return;}
     if(i===1)fs.writeFileSync('answer.txt','42');
     const binding=i>1?JSON.parse(input.split('\\n').find(l=>l.startsWith('Review binding: ')).slice(16)):{};
     emit('text',{text:i===1?'Completed.':JSON.stringify({...binding,verdict:'pass',reason:'Checked answer 42.'})});emit('step_finish',{reason:'stop',cost:.001});
   });
 }`;
 fs.writeFileSync(exe,script,{mode:0o700});process.env.AGORA_OPENCODE_EXE=exe;
 t.after(()=>{if(prev===undefined)delete process.env.AGORA_OPENCODE_EXE;else process.env.AGORA_OPENCODE_EXE=prev;});
 const running=runController(dir);const predicted=Date.now()+6000;let seen=false;
 while(Date.now()<predicted){
   try{if(loadSummary(dir).dispatches?.[1]?.observedCostLowerBoundUsd===.017){seen=true;break;}}catch{}
   await new Promise(r=>setTimeout(r,15));
 }
 fs.writeFileSync(path.join(dir,'.agora','STOP'),'1');const stopped=await running;assert.equal(seen,true);assert.equal(stopped.status,'cancelled');
 fs.unlinkSync(path.join(dir,'.agora','STOP'));
 const done=await runController(dir);assert.equal(done.status,'complete');
 assert.deepEqual(done.sessions,['ses_fixture1','ses_fixture2','ses_fixture3']);assert.equal(done.counts.withoutSessionId,0);assert.equal(done.cycles,1);
 assert.equal(done.dispatches[1].adapterOutcome,'cancelled');assert.equal(done.dispatches[1].reportedCostUsd,null);assert.equal(done.costs.partialLowerBoundUsd,.017);
 assert.equal(done.nodes.answer.receipt.producerIdentity.reportedModel,'fixture/model');assert.equal(done.nodes.answer.receipt.reviewerIdentity.reportedModel,'fixture/model');
 assert.equal(done.costs.accountedUsd,.019);assert.deepEqual((await runController(dir)).dispatches,done.dispatches);
});
test('Settled zero-cost verifier cannot be replayed using backup from the returned-but-unchecked boundary',async t=>{
 const dir=project(t),spec=JSON.parse(fs.readFileSync(path.join(dir,'agora.json')));
 // Capture the primary while the final reviewer result is being checked.
 spec.criteria[0].check[2]="const fs=require('fs'),st=JSON.parse(fs.readFileSync('.agora/state.json'));if(st.activeCheck&&st.ledger.at(-1).role==='verifier'&&st.ledger.at(-1).returnEvidence&&!fs.existsSync('before')){fs.copyFileSync('.agora/state.json','before');fs.copyFileSync('.agora/state.json.sha256','before-hash');};"+spec.criteria[0].check[2];fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify(spec));
 let calls=0;t.mock.method(adapters.external,'run',async ctx=>{calls++;return {...good(ctx,ctx.role),costUsd:0};});assert.equal((await runController(dir)).status,'complete');
 const f=path.join(dir,'.agora','state.json');fs.copyFileSync(path.join(dir,'before'),f+'.bak');fs.copyFileSync(path.join(dir,'before-hash'),f+'.bak.sha256');fs.writeFileSync(f,'{torn');
 const diagnostic=loadCheckpointDiagnostic(dir);assert.equal(diagnostic.source,'backup');assert.equal(diagnostic.executionSafe,false);assert.equal(diagnostic.state.spentUsd,0);
 await assert.rejects(runController(dir),/watermark/);assert.equal(calls,2);
});

test('Usage limit is explicit, conservatively charged, and never automatically retries a producer with unknown outcome',async t=>{
 const dir=project(t);let calls=0;t.mock.method(adapters.external,'run',async()=>{calls++;return {ok:false,sessionId:'quota-thread',costKnown:false,terminal:true,outcomeUnknown:true,providerFailureCategory:'usage-limit',error:'safe usage-limit diagnostic'};});
 const r=await runController(dir);assert.equal(r.status,'incomplete');assert.match(r.stopReason,/account usage limit/);assert.equal(r.dispatches[0].providerFailureCategory,'usage-limit');assert.equal(r.dispatches[0].reportedCostUsd,null);assert.equal(r.estimatedUsd,.005);assert.equal(r.sessionCount,1);assert.equal((await runController(dir)).sessionCount,1);assert.equal(calls,1);
});
test('Reviewer usage limit retains producer evidence and stops until an explicit resume',async t=>{
 const dir=project(t);let calls=0;t.mock.method(adapters.external,'run',async ctx=>{calls++;if(calls===2)return {ok:false,sessionId:'quota-reviewer',costKnown:false,terminal:true,outcomeUnknown:true,providerFailureCategory:'usage-limit',error:'safe usage-limit diagnostic'};return good(ctx,'session-'+calls);});
 const r=await runController(dir);assert.equal(r.status,'incomplete');assert.match(r.stopReason,/account usage limit/);assert.equal(r.sessionCount,2);assert.equal(r.dispatches[1].providerFailureCategory,'usage-limit');assert.equal(r.nodes.answer.state,'review');assert.equal(calls,2);const done=await runController(dir);assert.equal(done.status,'complete');assert.equal(done.sessionCount,3);assert.equal(done.nodes.answer.receipt.workerSession,'session-1');assert.equal(calls,3);
});
test('Benign Codex startup warnings remain bounded count evidence, never a served-model claim',async t=>{
 const dir=project(t),spec=JSON.parse(fs.readFileSync(path.join(dir,'agora.json')));spec.platform='codex';spec.allowedPlatforms=['codex'];fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify(spec));
 t.mock.method(adapters.codex,'detect',()=>({available:true}));t.mock.method(adapters.codex,'run',async ctx=>({...good(ctx,'codex-'+ctx.role),startupWarnings:2}));
 const r=await runController(dir);assert.equal(r.status,'complete');assert.deepEqual(r.dispatches.map(x=>x.startupWarnings),[2,2]);assert.ok(r.dispatches.every(x=>x.identityEvidence.model.reported===null));assert.deepEqual(loadSummary(dir).dispatches,r.dispatches);
});
test('An ambiguous started Codex turn followed by a quoted admission token cannot launch repairs',async t=>{
 const {parseWorkerOutput}=await import('./provider-output.mjs');const dir=project(t),spec=JSON.parse(fs.readFileSync(path.join(dir,'agora.json')));spec.platform='codex';spec.allowedPlatforms=['codex'];fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify(spec));let calls=0;
 const examples=[{type:'thread.started',thread_id:'native-thread'},{type:'turn.started'},{type:'error',message:'Connection reset'},{type:'turn.failed',error:{message:'Parser rejected sample insufficient_quota'}}];
 t.mock.method(adapters.codex,'detect',()=>({available:true}));t.mock.method(adapters.codex,'run',async()=>{calls++;return parseWorkerOutput('codex',examples.map(x=>JSON.stringify(x)).join('\n'),' ',1);});
 const r=await runController(dir);assert.equal(r.status,'incomplete');assert.equal(r.dispatches[0].adapterOutcome,'outcome-unknown');assert.equal(r.sessionCount,1);assert.equal((await runController(dir)).sessionCount,1);assert.equal(calls,1);
});
