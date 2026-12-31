// Executable CLI scenarios, local synthetic provider only. No inference calls.
// A process-group kill is not a provider-session or escaped-child fence.
// A timeout must preserve the observed launch and billable floor, not manufacture a product defect.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';

const cli=process.env.AGORA_CLI_TEST||fileURLToPath(new URL('../scripts/agora.mjs',import.meta.url));
const worker=String.raw`#!/usr/bin/env node
const fs=require('node:fs'),{spawn}=require('node:child_process');
const n=fs.existsSync('launches')?+fs.readFileSync('launches','utf8')+1:1;
fs.writeFileSync('launches',String(n));
const id='ses_fixture'+n;
if(n===1){
  fs.writeFileSync('answer.txt','partial');
  process.stdout.write(JSON.stringify({type:'step_start',sessionID:id,part:{id:'start',messageID:'m'}})+'\n');
  process.stdout.write(JSON.stringify({type:'step_finish',sessionID:id,part:{id:'step',messageID:'m',reason:'tool-calls',cost:0.021}})+'\n');
  // Deliberately escape the original process group, but terminate quickly itself.
  const child=spawn(process.execPath,['-e',"setTimeout(()=>require('node:fs').writeFileSync('late-write','escaped-child-observed'),1300)"],{detached:true,stdio:'ignore'});
  child.unref();
  setInterval(()=>{},1000);
}else{
  // Old controller attempted a repair despite unknown previous writer.
  fs.writeFileSync('answer.txt','unexpected-retry');
  console.log(JSON.stringify({type:'step_finish',sessionID:id,part:{id:'step',messageID:'m',reason:'stop',cost:0}}));
}
`;
const setup=(t,policy)=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-timeout-fence-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const f=name=>path.join(dir,name);
  fs.writeFileSync(f('opencode'),worker,{mode:0o700});
  fs.writeFileSync(f('accept.cjs'),"process.exit(require('node:fs').readFileSync('answer.txt','utf8')==='42'?0:1)");
  fs.writeFileSync(f('agora.json'),JSON.stringify({objective:'Synthetic transport timeout only',platform:'opencode',allowedPlatforms:['opencode'],verification:{mode:'independent',interruptPolicy:policy,protectedFiles:['accept.cjs']},limits:{windowSec:15,sessionTimeoutSec:.7,maxSessions:5,maxCycles:3,maxAttemptsPerNode:3,estCostPerAgent:.005,budgetUsd:1},criteria:[{id:'answer',description:'Render 42',artifacts:['answer.txt'],check:[process.execPath,'accept.cjs']}]}));
  const run=cmd=>{
    const r=spawnSync(process.execPath,[cli,cmd,dir,'--json'],{encoding:'utf8',timeout:15000,env:{...process.env,AGORA_OPENCODE_EXE:f('opencode')}});
    try{return JSON.parse(r.stdout)}catch{throw Error('Invalid CLI output: '+r.stdout+' '+r.stderr);}
  };
  return {dir,f,run};
};
for(const policy of ['stop-on-unknown','retry-repeatable'])test('transport timeout holds the original session even with '+policy,{skip:process.platform==='win32'},async t=>{
  const {f,run}=setup(t,policy);
  const first=run('start');
  // Wait for the finite escaped fixture: a client close is not a writer fence.
  for(let i=0;i<100&&!fs.existsSync(f('late-write'));i++)await delay(25);
  assert.ok(fs.existsSync(f('late-write')),'fixture child must demonstrably outlive closed client');
  assert.equal(first.status,'incomplete');
  assert.equal(first.sessionCount,1);
  assert.equal(first.nodes.answer.receipt,null);
  assert.match(first.stopReason,/outcome unknown.*transport timeout/);
  assert.equal(first.nodes.answer.attempts,1,'one authorized dispatch remains charged');
  assert.equal(first.nodes.answer.transportTimeouts,1);
  assert.equal(first.nodes.answer.productDefectAttempts,0);
  const row=first.dispatches[0];
  assert.equal(row.sessionId,'ses_fixture1');
  assert.equal(row.adapterOutcome,'timed-out');
  assert.equal(row.observedCostLowerBoundUsd,.021);
  assert.equal(row.accountedUsd,.021);
  assert.equal(row.transportTimeout.kind,'no-confirmed-return');
  assert.equal(row.transportTimeout.clientClosure,'closed');
  assert.equal(row.transportTimeout.writerFence,'unproven');
  assert.match(row.transportTimeout.observedArtifactDigest,/^[0-9a-f]{64}$/);
  const second=run('resume');
  assert.equal(second.sessionCount,1);
  assert.deepEqual(second.dispatches[0].transportTimeout,row.transportTimeout);
  assert.equal(fs.readFileSync(f('launches'),'utf8'),'1');
  assert.equal(fs.readFileSync(f('answer.txt'),'utf8'),'partial');
});
