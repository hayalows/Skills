// A real controller process is killed after the reviewer returns, during the
// controller's trusted check. The "post" is only a local text record.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {adapters} from '../../lab/agent-intelligence/agora-persistent/adapters.mjs';
import {runController} from '../../lab/agent-intelligence/agora-persistent/controller.mjs';
import {loadCheckpoint,saveCheckpoint} from '../../lab/agent-intelligence/agora-persistent/checkpoint.mjs';
const mod=name=>new URL('../../lab/agent-intelligence/agora-persistent/'+name,import.meta.url).href;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function exists(file){const until=Date.now()+10000;while(!fs.existsSync(file)&&Date.now()<until)await wait(10);assert.ok(fs.existsSync(file),'controlled fixture boundary reached');}
async function killedReview(t,{maxSessions=3,repeatable=false,verdict='bound'}={}){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-durable-verifier-')),p=f=>path.join(dir,f);
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(p('accept.cjs'),`const fs=require('node:fs');const n=Number(fs.existsSync('check-count')?fs.readFileSync('check-count'):0)+1;fs.writeFileSync('check-count',String(n));
    if(n===3){
      fs.writeFileSync('review-checking','1');const start=Date.now();const poll=setInterval(()=>{
        if(fs.existsSync('release-old-check')||Date.now()-start>20000){
          clearInterval(poll);fs.writeFileSync('old-check-finished','1');
          if(fs.readFileSync('receipt.txt','utf8')!=='42')process.exitCode=1;
        }
      },10);
    }else if(fs.readFileSync('receipt.txt','utf8')!=='42')process.exit(1);`);
  const spec={objective:'Produce a verified local-only receipt',
    platform:'external',allowedPlatforms:['external'],verification:{mode:'independent',protectedFiles:['accept.cjs'],...(repeatable?{interruptPolicy:'retry-repeatable'}:{})},
    criteria:[{id:'post',description:'Post one local simulated record',artifacts:['receipt.txt'],check:[process.execPath,'accept.cjs']}],
    limits:{maxSessions,maxCycles:3,maxAttemptsPerNode:3,windowSec:60}};
  fs.writeFileSync(p('agora.json'),JSON.stringify(spec));
  fs.writeFileSync(p('producer.mjs'),`import fs from 'node:fs';import path from 'node:path';
    import {runController} from ${JSON.stringify(mod('controller.mjs'))};
    import {adapters} from ${JSON.stringify(mod('adapters.mjs'))};
    adapters.external.run=async ctx=>{
      if(ctx.role!=='verifier'){fs.appendFileSync('posts','post-1\\n');fs.writeFileSync('receipt.txt','42');return {ok:true,sessionId:'producer-1',costKnown:true,costUsd:.013,text:'posted once'};}
      const binding=JSON.parse(ctx.prompt.match(/^Review binding: (.*)$/m)[1]);
      if(${verdict==='edited copy'}){fs.chmodSync(path.join(ctx.cwd,'receipt.txt'),0o600);fs.writeFileSync(path.join(ctx.cwd,'receipt.txt'),'43');}
      return {ok:true,sessionId:'reviewer-1',costKnown:true,costUsd:.007,text:JSON.stringify({...${verdict==='unbound'?'{}':'binding'},verdict:${JSON.stringify(verdict==='negative'?'fail':'pass')},reason:'Observed 42 independently.',...(${verdict==='negative'}?{artifact:'receipt.txt'}:{})})};
    };
    await runController(process.cwd());`);
  const child=fork(p('producer.mjs'),[],{cwd:dir,silent:true,execArgv:[]}),exit=once(child,'exit');
  t.after(()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');});
  await exists(p('review-checking'));const atDeath=loadCheckpoint(dir);
  assert.equal(atDeath.activeCheck.node,'post');assert.equal(atDeath.ledger[1].role,'verifier');assert.equal(atDeath.ledger[1].costUsd,.007);assert.equal(atDeath.ledger[1].returnEvidence.sessionId,'reviewer-1');
  child.kill('SIGKILL');await exit;
  fs.writeFileSync(p('release-old-check'),'1');await exists(p('old-check-finished'));
  const roles=[];
  t.mock.method(adapters.external,'run',async ctx=>{
    roles.push(ctx.role);
    if(ctx.role!=='verifier'){fs.appendFileSync(p('posts'),'duplicate\n');fs.writeFileSync(p('receipt.txt'),'42');}
    const binding=ctx.role==='verifier'?JSON.parse(ctx.prompt.match(/^Review binding: (.*)$/m)[1]):{};
    return {ok:true,sessionId:'new-'+roles.length,costKnown:true,costUsd:.007,text:JSON.stringify({...binding,verdict:'pass',reason:'Checked the current result.'})};
  });
  return {p,dir,roles,atDeath,run:()=>runController(dir),posts:()=>fs.readFileSync(p('posts'),'utf8').trim().split('\n').length};
}
function completed(x,r){
  assert.equal(r.status,'incomplete',r.stopReason);assert.match(r.stopReason,/writer termination unconfirmed/);
  assert.equal(x.posts(),1);assert.deepEqual(x.roles,[]);assert.equal(r.nodes.post.receipt,null);
  assert.equal(r.spentUsd,.02);assert.equal(r.sessionCount,2);
  assert.equal(loadCheckpoint(x.dir).nodes.post.proposal.workerSession,'producer-1');
}
test('A bound returned reviewer remains historical at the original cap after checker hard kill',async t=>{
  const x=await killedReview(t,{maxSessions:2});completed(x,await x.run());assert.equal((await x.run()).sessionCount,2);
});
for(const change of ['output edited','output removed','protected check edited'])test('hard-review return: '+change+' stops without a new producer; exact restoration does not clear unknown writer fence',async t=>{
  const x=await killedReview(t);const file=x.p(change==='protected check edited'?'accept.cjs':'receipt.txt'),original=fs.readFileSync(file);
  if(change==='output removed')fs.unlinkSync(file);else fs.appendFileSync(file,' // newer bytes');
  const blocked=await x.run();assert.notEqual(blocked.status,'complete');assert.equal(blocked.sessionCount,2);assert.equal(x.posts(),1);assert.equal(x.roles.length,0);
  fs.writeFileSync(file,original);completed(x,await x.run());
});
for(const verdict of ['unbound','negative','edited copy'])test('hard-review return: '+verdict+' does not certify; a new scoped reviewer is required',async t=>{
  const x=await killedReview(t,{verdict,maxSessions:2});
  const blocked=await x.run();assert.notEqual(blocked.status,'complete');assert.equal(blocked.nodes.post.receipt,null);assert.equal(blocked.sessionCount,2);assert.equal(x.roles.length,0);assert.equal(x.posts(),1);
});
test('A legacy return envelope cannot waive an active checker writer fence',async t=>{
  const x=await killedReview(t,{maxSessions:3});const old=loadCheckpoint(x.dir);
  delete old.ledger[1].returnEvidence.scopedReviewPass;delete old.ledger[1].reviewInputDigest;saveCheckpoint(x.dir,old);
  const r=await x.run();assert.equal(r.status,'incomplete',r.stopReason);assert.equal(r.nodes.post.receipt,null);assert.deepEqual(x.roles,[]);assert.equal(x.posts(),1);
});
test('explicit repeatable policy never waives a checker writer fence',async t=>{
  const x=await killedReview(t,{maxSessions:4,repeatable:true});fs.writeFileSync(x.p('receipt.txt'),'changed');
  const r=await x.run();assert.equal(r.status,'incomplete',r.stopReason);assert.equal(x.posts(),1);assert.deepEqual(x.roles,[]);assert.equal(r.nodes.post.receipt,null);
});
