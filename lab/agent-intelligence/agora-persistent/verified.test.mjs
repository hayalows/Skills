import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runController} from './controller.mjs';
import {loadCheckpoint,writeOwner,ownerPath} from './checkpoint.mjs';

function project(t,extra={}) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-run-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify({
    objective:'Produce a correct result',adapter:'fake',
    criteria:[{id:'write',description:'write answer',deliverable:{file:'answer'},
      check:['node','-e',"process.exit(require('fs').readFileSync('answer','utf8')==='42'?0:1)"]}],
    fakeScript:{write:{write:{answer:'42'}}},...extra}));
  return dir;
}
test('resume rechecks changed files and reuses verified work',async t=>{
  const dir=project(t);
  assert.equal((await runController(dir)).sessions.length,1);
  assert.equal((await runController(dir)).sessions.length,1);
  fs.writeFileSync(path.join(dir,'answer'),'wrong');
  const result=await runController(dir);
  assert.equal(result.sessions.length,2);
  assert.equal(result.status,'complete');
  assert.equal(fs.readFileSync(path.join(dir,'answer'),'utf8'),'42');
});
test('a later worker cannot invalidate an earlier result silently',async t=>{
  const dir=project(t,{criteria:[
    {id:'a',description:'first',deliverable:{file:'a'}},
    {id:'b',description:'second',dependsOn:['a'],deliverable:{file:'b'}}],
    fakeScript:{a:{write:{a:'ok'}},b:{write:{b:'ok',a:''}}}});
  const result=await runController(dir);
  assert.equal(result.status,'incomplete');
  assert.equal(result.nodes.a.attempts,3);
});
test('refuse changed objective and retain checkpoint',async t=>{
  const dir=project(t); await runController(dir);
  const file=path.join(dir,'agora.json');
  fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('correct result','different result'));
  await assert.rejects(runController(dir),/specification changed/);
  assert.equal(loadCheckpoint(dir).status,'complete');
});
test('reject cycles before spending',async t=>{
  const dir=project(t,{criteria:[{id:'x',dependsOn:['x'],check:['node','-v']}]});
  await assert.rejects(runController(dir),/circular/);
  assert.ok(!fs.existsSync(ownerPath(dir)));
});
test('refuse active owners even after heartbeat expiry',async t=>{
  const dir=project(t); writeOwner(dir,{pid:process.pid,controllerId:'first'});
  fs.writeFileSync(ownerPath(dir),JSON.stringify({pid:process.pid,heartbeatAt:'2000-01-01'}));
  await assert.rejects(runController(dir),/duplicate controller/);
});
test('rejected worker accounted, never silently lost',async t=>{
  const dir=project(t,{fakeScript:{write:{write:{'.':'invalid directory write'}}}});
  const r=await runController(dir);
  assert.equal(r.failures,3); assert.equal(r.spentUsd,0.015);
  assert.equal(r.estimatedCharges,3);
});
test('stop decision prevents dispatch',async t=>{
  const dir=project(t,{limits:{estCostPerAgent:1,budgetUsd:3}});
  const r=await runController(dir);
  assert.equal(r.sessions.length,0); assert.equal(r.status,'incomplete');
});
const cli=fileURLToPath(new URL('../../../agora/scripts/agora.mjs',import.meta.url));
test('external CLI repairs, checkpoints, restarts, archives',{skip:process.platform==='win32'},t=>{
  const cwd=project(t); fs.unlinkSync(path.join(cwd,'agora.json'));
  const worker=path.join(cwd,'worker');
  fs.writeFileSync(worker,`#!/usr/bin/env node
const fs=require('fs'), task=JSON.parse(fs.readFileSync(0,'utf8'));
fs.writeFileSync('answer',task.role==='repair'?'42':'1');
console.log(JSON.stringify({ok:true,sessionId:task.role,costUsd:0.001}));`,{mode:0o755});
  function call(...args) {
    const r=spawnSync(process.execPath,[cli,...args],{cwd,env:{...process.env,AGORA_WORKER:worker},encoding:'utf8'});
    assert.equal(r.status,0,r.stderr+r.stdout);return r.stdout;
  }
  const check="process.exit(require('fs').readFileSync('answer','utf8')==='42'?0:1)";
  const r=JSON.parse(call('legacy','run','Write answer','--platform','external','--check','node','-e',check));
  assert.deepEqual(r.sessions,['worker','repair']);
  assert.equal(JSON.parse(call('resume')).spentUsd,0.002);
  call('archive');assert.ok(fs.existsSync(path.join(cwd,'.agora-history')));
});
test('Codex adapter passes goal by stdin and records a JSONL thread ID (stub)',{skip:process.platform==='win32'},t=>{
  const cwd=project(t);fs.unlinkSync(path.join(cwd,'agora.json'));
  fs.writeFileSync(path.join(cwd,'codex'),`#!/usr/bin/env node
const fs=require('fs');
const prompt=fs.readFileSync(0,'utf8');
if(!prompt.includes('Goal with spaces') || process.argv.at(-1)!=='-' || !process.argv.includes('--json'))process.exit(2);
fs.writeFileSync('out.txt','ok');
console.log(JSON.stringify({type:'thread.started',thread_id:'example-thread'}));
console.log(JSON.stringify({type:'turn.started'}));
console.log(JSON.stringify({type:'item.completed', item:{type:'agent_message',text:'Wrote out.txt'}}));
console.log(JSON.stringify({type:'turn.completed'}));`,{mode:0o755});
  const r=spawnSync(process.execPath,[cli,'legacy','run','Goal with spaces','--platform','codex','--check','node','-e',
    "process.exit(require('fs').existsSync('out.txt')?0:1)"],{cwd,env:{...process.env,AGORA_CODEX_EXE:path.join(cwd,'codex'),CODEX_APP_RUNTIME_CLI_PATH:'',PATH:cwd+path.delimiter+process.env.PATH},encoding:'utf8'});
  assert.equal(r.status,0,r.stderr+r.stdout);
  const result=JSON.parse(r.stdout);
  assert.deepEqual(result.sessions,['example-thread']);
  assert.equal(result.estimatedCharges,1);
});

test('CLI reports the failed check even without a declared file',t=>{
  const cwd=project(t,{criteria:[{id:'write',description:'calculate',check:['node','-e',
    "console.log('expected 888, got 878');process.exit(1)"]}],limits:{maxAttemptsPerNode:1}});
  const r=spawnSync(process.execPath,[cli,'start'],{cwd,encoding:'utf8'});
  assert.equal(r.status,1);
  assert.match(loadCheckpoint(cwd).ledger[0].error,/expected 888, got 878/);
});

test('desktop Codex takes priority over PATH and a rejected model stops after one attempt',
  {skip:process.platform==='win32'},t=>{
  const cwd=project(t,{platform:'codex',models:{codex:'unavailable'}});
  const exe=path.join(cwd,'desktop');
  fs.writeFileSync(exe,"#!/usr/bin/env node\nprocess.stdin.resume();console.error('shutdown noise');"+
    "console.log(JSON.stringify({type:'turn.failed',error:{message:JSON.stringify({error:{code:'model_not_found',message:'model rejected'}})}}));process.exitCode=1;",{mode:0o755});
  fs.writeFileSync(path.join(cwd,'codex'),'#!/bin/sh\nexit 2\n',{mode:0o755});
  const r=spawnSync(process.execPath,[cli,'start'],{cwd,encoding:'utf8',
    env:{...process.env,AGORA_CODEX_EXE:'',CODEX_APP_RUNTIME_CLI_PATH:exe,PATH:cwd+path.delimiter+process.env.PATH}});
  assert.equal(r.status,1);
  const state=loadCheckpoint(cwd);
  assert.equal(state.nodes.write.attempts,1);
  assert.match(state.nodes.write.lastError,/model rejected/);
});
