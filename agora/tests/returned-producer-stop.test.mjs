// Test a once-only simulated local posting, never a real external effect.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runController} from '../../lab/agent-intelligence/agora-persistent/controller.mjs';
import {adapters} from '../../lab/agent-intelligence/agora-persistent/adapters.mjs';
import {touchFlag,clearFlag,loadCheckpoint} from '../../lab/agent-intelligence/agora-persistent/checkpoint.mjs';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function fixture(t,{stop='during',cost=.001,limits={},repeatable=false,checkFails=false,mutateDuring=false}={}){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-returned-producer-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const p=f=>path.join(dir,f),roles=[];
  fs.writeFileSync(p('accept.cjs'),`const fs=require('node:fs');
    if(!fs.existsSync('first-accept')){
      ${mutateDuring?"fs.writeFileSync('out.txt','changed');":''}
      // Acknowledge the completed mutation, then stay alive until an actual
      // STOP arrives. process.exit(1) would discard the scheduled timer.
      fs.writeFileSync('first-accept','1');
      ${stop==='during'?"setInterval(()=>{},1000);":''}
    }
    if(${checkFails}||fs.readFileSync('out.txt','utf8')!=='42')process.exitCode=1;`);
  const spec={objective:'Post one simulated record',platform:'external',allowedPlatforms:['external'],
    verification:{mode:'independent',protectedFiles:['accept.cjs'],...(repeatable?{interruptPolicy:'retry-repeatable'}:{})},
    criteria:[{id:'answer',description:'Post once and save 42 receipt',artifacts:['out.txt'],check:[process.execPath,'accept.cjs']}],
    limits:{maxSessions:6,maxCycles:3,maxAttemptsPerNode:3,windowSec:40,...limits}};
  fs.writeFileSync(p('agora.json'),JSON.stringify(spec));
  t.mock.method(adapters.external,'run',async ctx=>{
    roles.push(ctx.role);
    const verify=ctx.role==='verifier';
    if(!verify){fs.appendFileSync(p('posts'),'local-simulation\n');fs.writeFileSync(p('out.txt'),'42');if(roles.length===1&&stop==='before')touchFlag(dir,'STOP');}
    const binding=verify?JSON.parse(ctx.prompt.match(/^Review binding: (.*)$/m)[1]):{};
    if(!verify&&roles.length===2&&stop==='after-failed-check')touchFlag(dir,'STOP');
    return {ok:true,sessionId:'fixture-'+roles.length,costUsd:roles.length===1?cost:.001,costKnown:true,text:JSON.stringify({...binding,verdict:'pass',reason:'Independently checked the receipt.'})};
  });
  return {p,roles,dir,run:opts=>runController(dir,opts),posts:()=>fs.readFileSync(p('posts'),'utf8').trim().split('\n').length,load:()=>loadCheckpoint(dir)};
}
async function stopped(x,when){
  const active=x.run();
  if(when==='during'){
    const until=Date.now()+8000;while(!fs.existsSync(x.p('first-accept'))&&Date.now()<until)await wait(10);
    const observed=fs.existsSync(x.p('first-accept'));touchFlag(x.dir,'STOP');
    assert.ok(observed,'first acceptance command started');
  }
  const mid=await active;assert.equal(mid.status,when==='during'?'incomplete':'cancelled');assert.equal(mid.sessionCount,1);assert.equal(mid.nodes.answer.receipt,null);assert.equal(x.posts(),1);
  clearFlag(x.dir,'STOP');return mid;
}
for(const when of ['before','during'])test('STOP '+when+' the first local acceptance does not repeat a returned producer',async t=>{
  const x=fixture(t,{stop:when});await stopped(x,when);const after=await x.run();
  assert.equal(after.status,when==='during'?'incomplete':'complete',after.stopReason);assert.equal(x.posts(),1);assert.deepEqual(x.roles,when==='during'?['worker']:['worker','verifier']);if(when==='before')assert.equal(after.nodes.answer.receipt.workerSession,'fixture-1');else assert.equal(after.nodes.answer.receipt,null);
});
test('Changed bytes after interrupted acceptance block production even after exact restoration',async t=>{
  const x=fixture(t,{stop:'during'});await stopped(x,'during');fs.writeFileSync(x.p('out.txt'),'edited by operator');
  const blocked=await x.run();assert.equal(blocked.status,'incomplete');assert.equal(blocked.sessionCount,1);assert.equal(x.posts(),1);
  fs.writeFileSync(x.p('out.txt'),'42');const done=await x.run();assert.equal(done.status,'incomplete',done.stopReason);assert.equal(x.posts(),1);assert.equal(done.nodes.answer.receipt,null);
});
test('An interrupted check that changed its output never acquires a new matching fingerprint',async t=>{
  const x=fixture(t,{stop:'during',mutateDuring:true});await stopped(x,'during');
  const after=await x.run();assert.notEqual(after.status,'complete');assert.equal(after.sessionCount,1);assert.equal(x.posts(),1);
});
test('Budget overrun after a successful producer preserves that proposal until budget is explicitly extended',async t=>{
  const x=fixture(t,{stop:null,cost:.03,limits:{budgetUsd:.01}});
  const mid=await x.run();assert.equal(mid.status,'budget-stop');assert.equal(mid.sessionCount,1);assert.equal(mid.nodes.answer.receipt,null);
  assert.equal((await x.run()).sessionCount,1);
  const after=await x.run({limits:{budgetUsd:.1}});assert.equal(after.status,'complete',after.stopReason);assert.deepEqual(x.roles,['worker','verifier']);assert.equal(x.posts(),1);assert.equal(after.nodes.answer.receipt.workerSession,'fixture-1');
});
test('Explicit retry-repeatable still repairs rejected original bytes',async t=>{
  const x=fixture(t,{stop:'before',repeatable:true});await stopped(x,'before');fs.writeFileSync(x.p('out.txt'),'edited');
  const done=await x.run();assert.equal(done.status,'complete',done.stopReason);assert.equal(x.posts(),2);assert.deepEqual(x.roles,['worker','repair','verifier']);
  // A rejected original output does not itself launch a verifier.
});

test('STOP after a returned check failure and a newly reserved repair retains both attempts',async t=>{
  const x=fixture(t,{stop:'after-failed-check',mutateDuring:true});
  const mid=await x.run();assert.equal(mid.status,'cancelled');assert.equal(mid.sessionCount,2);
  assert.deepEqual(x.roles,['worker','repair']);assert.equal(x.posts(),2);assert.equal(mid.nodes.answer.receipt,null);
});
