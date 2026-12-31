// No provider inference. Actual local process timeout and mocked, counted
// adapter returns exercise production controller persistence and verification.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runController} from './controller.mjs';
import {loadCheckpoint} from './checkpoint.mjs';
import {boundedCheck,validateCheckTimeoutSec} from './evidence-v1.mjs';
import {adapters} from './adapters.mjs';
const folder=t=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'agora-check-timeout-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;};
const checkFile='check.cjs';
const checkSource=`
const fs=require('node:fs');
const mode=fs.existsSync('slow')?'slow':fs.existsSync('reject')?'reject':'ok';
if(mode==='slow')setTimeout(()=>{},12000);
else process.exit(mode==='reject'?9:0);
`;
const criterion={id:'answer',description:'Return answer',artifacts:['answer.txt'],check:[process.execPath,checkFile]};
function make(t,{legacy=false,checkTimeoutSec=1}={}){
  const d=folder(t);fs.writeFileSync(path.join(d,checkFile),checkSource);
  const s={objective:'Verify answer',platform:'external',allowedPlatforms:['external'],limits:{windowSec:60,checkTimeoutSec,maxCycles:5,maxSessions:8,maxAttemptsPerNode:3},criteria:[legacy?{id:'answer',description:'Return answer',deliverable:{file:'answer.txt'},check:criterion.check}:criterion],...(legacy?{}:{verification:{mode:'independent',protectedFiles:[checkFile]}})};
  fs.writeFileSync(path.join(d,'agora.json'),JSON.stringify(s));
  return d;
}
function mock(t,d,after){
  const roles=[];t.mock.method(adapters.external,'run',async ctx=>{
    roles.push(ctx.role);
    if(ctx.role!=='verifier')fs.writeFileSync(path.join(d,'answer.txt'),'42');
    after?.(ctx,roles.length);
    return {ok:true,sessionId:'session-'+roles.length,costUsd:0.001,
      text:ctx.role==='verifier'?JSON.stringify({...JSON.parse(ctx.prompt.split('\n').find(l=>l.startsWith('Review binding: ')).slice(16)),verdict:'pass',reason:'Verified exact output.'}):'Done.'};
  });return roles;
}
test('bounded timeout limit and classification: exit 9 and textual timeout are real failures',async t=>{
  const d=folder(t);
  const timeout=await boundedCheck(d,{check:[process.execPath,'-e','setTimeout(()=>{},12000)']},5000,()=>false,{checkTimeoutSec:1});
  assert.equal(timeout.ok,false);assert.equal(timeout.checkDisposition,'check-timeout');assert.notEqual(timeout.checkRejected,true);assert.equal(timeout.terminationUnconfirmed,true);
  const fail=await boundedCheck(d,{check:[process.execPath,'-e','console.error("check timeout");process.exit(9)']},5000,()=>false,{checkTimeoutSec:1});
  assert.equal(fail.checkDisposition,'check-fail');assert.equal(fail.checkRejected,true);
  const missing=await boundedCheck(d,{check:[path.join(d,'no-exec')]},5000,()=>false,{checkTimeoutSec:1});assert.equal(missing.checkDisposition,'check-error');assert.equal(missing.checkStarted,false);assert.notEqual(missing.terminationUnconfirmed,true);
  for(const bad of [null,0,-1,1.2,3601,Infinity,'3'])assert.throws(()=>validateCheckTimeoutSec(bad),/Invalid checkTimeoutSec/);
  assert.equal(validateCheckTimeoutSec(3600),3600);
});
test('invalid configured timeout rejects before ownership and any adapter call',async t=>{
  const d=make(t,{checkTimeoutSec:-1}),roles=mock(t,d);
  await assert.rejects(runController(d),/Invalid checkTimeoutSec/);assert.equal(roles.length,0);assert.equal(fs.existsSync(path.join(d,'.agora')),false);
});
for(const legacy of [false,true])test((legacy?'legacy':'strict')+' started timeout permanently fences same-workspace automatic replay', {skip:process.platform==='win32'},async t=>{
  const d=make(t,{legacy}),roles=mock(t,d);fs.writeFileSync(path.join(d,'slow'),'1');
  const one=await runController(d);
  assert.equal(one.status,'incomplete');assert.deepEqual(roles,['worker']);
  const state=loadCheckpoint(d),node=state.nodes.answer;
  assert.equal(node.attempts,1);assert.equal(node.checkDisposition,'check-timeout');assert.equal(node.lastCheckPass,null);assert.equal(node.failedStrategies.length,0);
  assert.equal(state.ledger[0].checkDisposition,'check-timeout');assert.notEqual(state.ledger[0].checkRejected,true);
  assert.equal(node.state,legacy?'check-pending':'review');
  if(!legacy){assert.equal(node.proposal.workerSession,'session-1');assert.equal(one.nodes.answer.receipt,null);}
  fs.unlinkSync(path.join(d,'slow'));
  const two=await runController(d);
  assert.equal(two.status,'incomplete',two.stopReason);assert.match(two.stopReason,/writer termination unconfirmed/);
  assert.deepEqual(roles,['worker']);
  if(!legacy){assert.equal(two.nodes.answer.receipt,null);assert.equal(loadCheckpoint(d).nodes.answer.proposal.workerSession,'session-1');}
});
test('post-review timeout preserves bounded durable reviewer evidence but cannot promote it',{skip:process.platform==='win32'},async t=>{
  const d=make(t),roles=mock(t,d,ctx=>{if(ctx.role==='verifier')fs.writeFileSync(path.join(d,'slow'),'1');});
  const one=await runController(d);assert.equal(one.status,'incomplete');assert.deepEqual(roles,['worker','verifier']);
  const st=loadCheckpoint(d);assert.equal(st.nodes.answer.pendingReviewReturn,2);assert.equal(st.nodes.answer.receipt,null);
  fs.unlinkSync(path.join(d,'slow'));
  const two=await runController(d);assert.equal(two.status,'incomplete',two.stopReason);
  assert.deepEqual(roles,['worker','verifier']);assert.equal(two.nodes.answer.receipt,null);
  assert.equal(loadCheckpoint(d).nodes.answer.pendingReviewReturn,2);
});
test('final sweep timeout retains receipt only as history and fences any subsequent check',{skip:process.platform==='win32'},async t=>{
  const d=make(t),roles=mock(t,d);
  const first=await runController(d);assert.equal(first.status,'complete');
  fs.writeFileSync(path.join(d,'slow'),'1');
  const hold=await runController(d);assert.equal(hold.status,'incomplete');assert.equal(hold.nodes.answer.checkDisposition,'check-timeout');
  assert.equal(hold.nodes.answer.receipt,null);assert.equal(JSON.stringify(hold.nodes.answer.historicalReceipt),JSON.stringify(first.nodes.answer.receipt));assert.deepEqual(roles,['worker','verifier']);
  fs.unlinkSync(path.join(d,'slow'));
  const final=await runController(d);assert.equal(final.status,'incomplete');assert.equal(final.nodes.answer.receipt,null);assert.deepEqual(roles,['worker','verifier']);
});
test('an explicit larger check timeout permits a check longer than the short limit',async t=>{
  // A short local check establishes the configurable parameter is obeyed
  // instead of relying on a 121-second test; separate test above covers bound.
  const d=folder(t);
  const pass=await boundedCheck(d,{check:[process.execPath,'-e','setTimeout(()=>{},1200)']},5000,()=>false,{checkTimeoutSec:2});
  assert.equal(pass.checkDisposition,'check-pass');
});

test('a detached former checker really writes after timeout; immediate and late resume cannot dispatch or produce a receipt',{skip:process.platform==='win32'},async t=>{
  const d=make(t),roles=mock(t,d);
  fs.writeFileSync(path.join(d,checkFile),`const fs=require('node:fs');const {spawn}=require('node:child_process');
  if(!fs.existsSync('started')){
    fs.writeFileSync('started','yes');
    const p=spawn(process.execPath,['-e',"setTimeout(()=>require('fs').writeFileSync('answer.txt','old checker write'),2200)"],{detached:true,stdio:'ignore'});
    p.unref();setTimeout(()=>{},15000);
  }else if(fs.readFileSync('answer.txt','utf8')!=='42')process.exit(1);`);
  const first=await runController(d);assert.equal(first.status,'incomplete');assert.equal(first.nodes.answer.receipt,null);
  assert.match(first.stopReason,/writer termination unconfirmed/);assert.equal(loadCheckpoint(d).nodes.answer.proposal.workerSession,'session-1');
  assert.equal((await runController(d)).status,'incomplete');assert.deepEqual(roles,['worker']);
  const until=Date.now()+6000;while(fs.readFileSync(path.join(d,'answer.txt'),'utf8')==='42'&&Date.now()<until)await new Promise(r=>setTimeout(r,50));
  assert.equal(fs.readFileSync(path.join(d,'answer.txt'),'utf8'),'old checker write');
  const last=await runController(d);assert.equal(last.status,'incomplete');assert.equal(last.nodes.answer.receipt,null);assert.deepEqual(roles,['worker']);
});
