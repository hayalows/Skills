// Genuine local clock crossings. All producers/reviewers are disposable
// simulated numeric fixtures; no provider, external effect or actual workspace.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {runController,loadSummary} from '../../lab/agent-intelligence/agora-persistent/controller.mjs';
import {adapters} from '../../lab/agent-intelligence/agora-persistent/adapters.mjs';
import {touchFlag,clearFlag,loadCheckpoint} from '../../lab/agent-intelligence/agora-persistent/checkpoint.mjs';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function snap(dir){const p=path.join(dir,'.agora');return Object.fromEntries(fs.readdirSync(p).sort().filter(f=>f.startsWith('state.json')||f.startsWith('dispatch-watermark')).map(f=>[f,{bytes:fs.readFileSync(path.join(p,f)).toString('base64'),mtime:fs.statSync(path.join(p,f),{bigint:true}).mtimeNs}]));}
async function fixture(t,{two=false,previousCli=null,sec=7}={}){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-terminal-recheck-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const p=f=>path.join(dir,f),write=(k,v)=>fs.writeFileSync(p(k),v),read=k=>fs.readFileSync(p(k),'utf8'),calls=[];
  const spec={objective:'Write two synthetic numeric values',platform:'external',allowedPlatforms:['external'],
    verification:{mode:'independent',reviewProtocol:'scoped-v2',protectedFiles:['check.cjs']},
    criteria:[{id:'a',description:'Write 1',artifacts:['a.txt'],check:[process.execPath,'check.cjs','a.txt','1']}],
    limits:{maxSessions:two?4:2,maxCycles:two?2:1,maxAttemptsPerNode:1,budgetUsd:1,windowSec:sec}};
  if(two)spec.criteria.push({id:'b',description:'Write 2',artifacts:['b.txt'],check:[process.execPath,'check.cjs','b.txt','2']});
  write('agora.json',JSON.stringify(spec));write('mode','normal');
  write('check.cjs',`const fs=require('node:fs'),[n,v]=process.argv.slice(2),m=fs.readFileSync('mode','utf8');
     fs.appendFileSync('events',JSON.stringify({n,m,t:Date.now(),event:'start'})+'\\n');
     if(fs.readFileSync(n,'utf8')!==v)process.exit(1);
     if(m==='negative'&&n==='a.txt'){console.error('check timeout');process.exit(9);}
     if(m==='slow'||m==='negative'&&n==='b.txt')setInterval(()=>{},1000);
     else fs.appendFileSync('events',JSON.stringify({n,m,t:Date.now(),event:'pass'})+'\\n');`);
  const worker=async ctx=>{
    calls.push(ctx.role);
    let text='synthetic local artifact';if(ctx.role==='verifier'){const b=JSON.parse(ctx.prompt.match(/^Review binding: (.*)$/m)[1]);text=JSON.stringify({...b,verdict:'pass',reason:'I checked the fixture number.'});}
    else {const name=ctx.prompt.match(/^Declared outputs: (.*)$/m)[1];write(name,name==='a.txt'?'1':'2');}
    return {ok:true,sessionId:'fixture-'+calls.length,costUsd:.001,costKnown:true,text};
  };
  t.mock.method(adapters.external,'run',worker);
  let initial;
  if(previousCli){
    write('host.cjs',`#!/usr/bin/env node
      const fs=require('node:fs'),q=JSON.parse(fs.readFileSync(0,'utf8'));
      fs.appendFileSync('dispatch-log','worker\\n');
      const n=fs.existsSync('dispatch-log')?fs.readFileSync('dispatch-log','utf8').trim().split('\\n').length:1;
      let text='local';if(q.readOnly){const binding=JSON.parse(q.prompt.match(/^Review binding: (.*)$/m)[1]);text=JSON.stringify({...binding,verdict:'pass',reason:'Numerical fixture checked.'});}
      else{const f=q.prompt.match(/^Declared outputs: (.*)$/m)[1];fs.writeFileSync(f,'1');}
      console.log(JSON.stringify({ok:true,sessionId:q.readOnly?'old-reviewed':'old-produced',costUsd:.001,text}));`);
    fs.chmodSync(p('host.cjs'),0o700);
    const r=spawnSync(process.execPath,[previousCli,'start',dir,'--json'],{encoding:'utf8',cwd:dir,env:{...process.env,AGORA_WORKER:p('host.cjs')},timeout:20000});
    assert.equal(r.status,0,r.stdout+r.stderr);initial=JSON.parse(r.stdout);
  }else initial=await runController(dir);
  assert.equal(initial.status,'complete',initial.stopReason);
  const saved=loadCheckpoint(dir),deadline=saved.startedAtMs+sec*1000,before=snap(dir);
  const events=()=>read('events').trim().split('\n').map(x=>JSON.parse(x)),count=events().length,priorCalls=calls.length;
  return {dir,p,write,read,run:opts=>runController(dir,opts),saved,initial,deadline,before,events:()=>events().slice(count),calls:()=>calls.length-priorCalls,
    near:async()=>{await wait(Math.max(0,deadline-Date.now()-2500));assert.ok(Date.now()<deadline,'timing fixture entered before deadline');}};
}
function verifiedPrior(x,r){
  assert.equal(r.status,'complete',r.stopReason);assert.equal(r.terminalSnapshot.recheck.outcome,'deadline');
  assert.equal(r.terminalSnapshot.checksRerun,false);assert.deepEqual(r.nodes,JSON.parse(JSON.stringify(x.initial.nodes)));
  assert.deepEqual(snap(x.dir),x.before);assert.equal(x.calls(),0);
  assert.equal(loadSummary(x.dir).status,'complete');
  assert.ok(Date.now()>=x.deadline,'test genuinely crossed original expiry');
}
test('A larger explicit override does not extend a finalized recheck across original deadline',async t=>{
  const x=await fixture(t);await x.near();x.write('mode','slow');
  const r=await x.run({limits:{windowSec:60,maxSessions:10}});verifiedPrior(x,r);
  assert.deepEqual(r.terminalSnapshot.recheck,{outcome:'deadline',attempted:1,passed:0});
  assert.deepEqual(x.events().map(e=>e.event),['start']);assert.ok(x.events()[0].t<x.deadline);
  assert.equal(loadCheckpoint(x.dir).limits.windowSec,7);
  const again=await x.run({limits:{windowSec:60}});assert.equal(again.status,'complete');assert.deepEqual(snap(x.dir),x.before);
});
test('An ordinary negative containing timeout text is not a confirmed deadline interruption',async t=>{
  const x=await fixture(t,{two:true});await x.near();x.write('mode','negative');
  const r=await x.run();assert.equal(r.status,'incomplete');assert.equal(r.nodes.a.receipt,null);
  assert.equal(loadSummary(x.dir).status,'incomplete');assert.equal(x.calls(),0);
  assert.deepEqual(x.events().map(e=>[e.n,e.event]),[['a.txt','start'],['b.txt','start']]);
  assert.ok(Date.now()>=x.deadline,'second checker really crossed deadline');
  assert.notEqual((await x.run()).status,'complete');
});
test('An actual STOP during optional revalidation is cancelled, not a deadline completion',async t=>{
  const x=await fixture(t,{sec:20});x.write('mode','slow');
  const active=x.run();const until=Date.now()+4000;
  while(!x.events().length&&Date.now()<until)await wait(10);
  touchFlag(x.dir,'STOP');
  const r=await active;assert.ok(x.events().length,'checker entered before STOP');
  assert.equal(r.status,'cancelled');assert.equal(r.stopReason,'operator stop');assert.equal(x.calls(),0);assert.equal(r.terminalSnapshot,undefined);
  clearFlag(x.dir,'STOP');
});
test('Late plan drift during a deadline-limited recheck is historical; exact restoration recovers the undisputed proof',async t=>{
  const x=await fixture(t);await x.near();x.write('mode','slow');const original=x.read('agora.json'),active=x.run(),until=Date.now()+1500;
  while(!x.events().length&&Date.now()<until)await wait(10);
  assert.ok(x.events().length,'checker entered before editing fixture');x.write('agora.json',original.replace('Write two synthetic numeric values','Write something unrelated'));
  const r=await active;assert.equal(r.status,'incomplete');assert.equal(r.evidence.status,'stale');assert.equal(r.evidence.planMatches,false);assert.equal(r.nodes.a.receipt,null);
  assert.deepEqual(snap(x.dir),x.before);assert.equal(x.calls(),0);
  x.write('agora.json',original);const restored=await x.run();assert.equal(restored.status,'complete');assert.deepEqual(restored.nodes,JSON.parse(JSON.stringify(x.initial.nodes)));assert.deepEqual(snap(x.dir),x.before);
});
test('A finalized earlier package can be revalidated across its original lifetime', {skip:!process.env.AGORA_PREVIOUS_CLI},async t=>{
  const x=await fixture(t,{previousCli:process.env.AGORA_PREVIOUS_CLI});await x.near();x.write('mode','slow');
  const r=await x.run();verifiedPrior(x,r);assert.deepEqual(r.terminalSnapshot.recheck,{outcome:'deadline',attempted:1,passed:0});
});
