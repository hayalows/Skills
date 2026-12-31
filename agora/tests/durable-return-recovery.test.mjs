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
async function exists(file,deadline=10000){const until=Date.now()+deadline;while(!fs.existsSync(file)&&Date.now()<until)await wait(10);assert.ok(fs.existsSync(file),'controlled fixture boundary reached');}
async function killedAfterReturn(t,{repeatable=false}={}){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-durable-return-')),p=f=>path.join(dir,f);
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(p('accept.cjs'),`const fs=require('node:fs');
    if(!fs.existsSync('checking')){
      fs.writeFileSync('checking','1');
      const start=Date.now();const poll=setInterval(()=>{
        if(fs.existsSync('release-old-check')||Date.now()-start>20000){
          clearInterval(poll);fs.writeFileSync('old-check-finished','1');
          if(fs.readFileSync('receipt.txt','utf8')!=='42')process.exitCode=1;
        }
      },10);
    }else if(fs.readFileSync('receipt.txt','utf8')!=='42')process.exit(1);`);
  const spec={objective:'Produce one simulated local posting and verify its receipt',
    platform:'external',allowedPlatforms:['external'],verification:{mode:'independent',protectedFiles:['accept.cjs'],...(repeatable?{interruptPolicy:'retry-repeatable'}:{})},
    criteria:[{id:'post',description:'Record one local simulated posting',artifacts:['receipt.txt'],check:[process.execPath,'accept.cjs']}],
    limits:{maxSessions:6,maxCycles:3,maxAttemptsPerNode:3,windowSec:60},models:{external:'fixture-model'}};
  fs.writeFileSync(p('agora.json'),JSON.stringify(spec));
  fs.writeFileSync(p('producer.mjs'),`import fs from 'node:fs';
    import {runController} from ${JSON.stringify(mod('controller.mjs'))};
    import {adapters} from ${JSON.stringify(mod('adapters.mjs'))};
    adapters.external.run=async ctx=>{
      if(ctx.role==='verifier')process.exit(88);
      fs.appendFileSync('local-posts','post-1\\n');fs.writeFileSync('receipt.txt','42');
      return {ok:true,sessionId:'return-1',costKnown:true,costUsd:.002,providerReportedModel:'fixture-model',text:'posted once'};
    };
    await runController(process.cwd());`);
  const child=fork(p('producer.mjs'),[],{cwd:dir,silent:true,execArgv:[]}),exit=once(child,'exit');
  t.after(()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');});
  await exists(p('checking'));const atDeath=loadCheckpoint(dir);
  assert.equal(atDeath.activeCheck.node,'post');assert.equal(atDeath.ledger[0].role,'worker');assert.equal(atDeath.ledger[0].costUsd,.002);assert.equal(atDeath.ledger[0].returnEvidence.ok,true);
  assert.equal(atDeath.ledger[0].returnEvidence.sessionId,'return-1');
  child.kill('SIGKILL');await exit;
  // The departed local oracle was trusted/rerunnable and had no external
  // effects. Coordinate its fixture exit before resuming the controller.
  fs.writeFileSync(p('release-old-check'),'1');await exists(p('old-check-finished'));
  const roles=[];
  t.mock.method(adapters.external,'run',async ctx=>{
    roles.push(ctx.role);
    if(ctx.role!=='verifier'){fs.appendFileSync(p('local-posts'),'duplicate\n');fs.writeFileSync(p('receipt.txt'),'42');}
    const binding=ctx.role==='verifier'?JSON.parse(ctx.prompt.match(/^Review binding: (.*)$/m)[1]):{};
    return {ok:true,sessionId:'after-'+roles.length,costKnown:true,costUsd:.001,providerReportedModel:'fixture-model',text:JSON.stringify({...binding,verdict:'pass',reason:'Observed 42 independently.'})};
  });
  return {p,dir,roles,atDeath,run:()=>runController(dir),posts:()=>fs.readFileSync(p('local-posts'),'utf8').trim().split('\n').length};
}
function completed(x,r){
  assert.equal(r.status,'incomplete',r.stopReason);assert.match(r.stopReason,/writer termination unconfirmed/);
  assert.equal(x.posts(),1);assert.deepEqual(x.roles,[]);assert.equal(r.nodes.post.receipt,null);
  assert.equal(r.spentUsd,.002);assert.equal(r.sessionCount,1);
  assert.equal(loadCheckpoint(x.dir).nodes.post.proposal.workerSession,'return-1');
}
test('hard controller death during first local acceptance retains the durable returned producer',async t=>{
  const x=await killedAfterReturn(t);completed(x,await x.run());assert.equal((await x.run()).sessionCount,1);assert.equal(x.posts(),1);
});
for(const change of ['output edited','output removed','protected check edited'])test('hard-crash return: '+change+' cannot inherit acceptance, even after restoration',async t=>{
  const x=await killedAfterReturn(t);const file=x.p(change==='protected check edited'?'accept.cjs':'receipt.txt'),original=fs.readFileSync(file);
  if(change==='output removed')fs.unlinkSync(file);else fs.appendFileSync(file,' // newer bytes');
  const blocked=await x.run();assert.notEqual(blocked.status,'complete');assert.equal(blocked.sessionCount,1);assert.equal(x.posts(),1);assert.equal(x.roles.length,0);
  fs.writeFileSync(file,original);completed(x,await x.run());
});
for(const kind of ['legacy missing snapshot','identity conflict','invalid snapshot'])test(kind+': no automatic replay or certification from an untrustworthy return record',async t=>{
  const x=await killedAfterReturn(t);const state=loadCheckpoint(x.dir),r=state.ledger[0].returnEvidence;
  if(kind==='legacy missing snapshot')delete r.preCheckSnapshot;
  if(kind==='identity conflict')state.ledger[0].observation={status:'observed',sessionId:'inconsistent-1',lowerBoundUsd:null};
  if(kind==='invalid snapshot')r.preCheckSnapshot={workerSession:'return-1',digest:'not-a-hash',returnedInputDigest:'not-a-hash'};
  saveCheckpoint(x.dir,state);
  const blocked=await x.run();assert.notEqual(blocked.status,'complete');assert.equal(blocked.sessionCount,1);assert.equal(blocked.nodes.post.receipt,null);assert.equal(x.posts(),1);assert.equal(x.roles.length,0);
});
test('explicit repeatable policy does not waive unresolved checker writers',async t=>{
  const x=await killedAfterReturn(t,{repeatable:true});fs.writeFileSync(x.p('receipt.txt'),'changed');
  const done=await x.run();assert.equal(done.status,'incomplete',done.stopReason);assert.equal(x.posts(),1);assert.deepEqual(x.roles,[]);assert.equal(done.nodes.post.receipt,null);
});
