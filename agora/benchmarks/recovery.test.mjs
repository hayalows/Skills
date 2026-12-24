import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {spawn, spawnSync} from 'node:child_process';
import {runCli} from './benchmark.mjs';
const evaluator=fileURLToPath(new URL('./benchmark.mjs',import.meta.url));
const controller=fileURLToPath(new URL('../../lab/agent-intelligence/agora-persistent/controller.mjs',import.meta.url));

// Deterministic fault-injection ONLY: this stub knows the expected answer by construction.
// It makes no model calls. Never score this as model execution.
test('real controller process rejects plausible report, survives kill during repair, rechecks and reuses work',
 {skip:process.platform==='win32',timeout:30000},async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-replay-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const d=path.join(dir,'job');runCli(['prepare','ledger','319',d]);
 const worker=path.join(dir,'stub.mjs'), state=path.join(d,'.agora','state.json');
 fs.writeFileSync(worker,`#!/usr/bin/env node
import fs from 'node:fs';
import {fixture} from ${JSON.stringify(pathToFileURL(evaluator).href)};
import {setTimeout as sleep} from 'node:timers/promises';
const req=JSON.parse(fs.readFileSync(0,'utf8'));
const n=1+(fs.existsSync('calls.log')?fs.readFileSync('calls.log','utf8').trim().split('\\n').length:0);
fs.appendFileSync('calls.log',JSON.stringify({n,role:req.role})+'\\n');
if(n===2){fs.writeFileSync('inflight','repair started');await sleep(1500);process.exit(1);}
const r=fixture('ledger',319).expected;if(n===1)r['E1/live'].tiers.regular.available++;
fs.writeFileSync('result.json',JSON.stringify(r));fs.writeFileSync('solve.mjs','// deterministic fixture; no actual model, not a general solver');
console.log(JSON.stringify({ok:true,costUsd:0.001,sessionId:'scripted-'+n,text:'scripted benchmark test only'}));`,{mode:0o755});
 const check=[process.execPath,evaluator,'check','ledger','319','.'];
 fs.writeFileSync(path.join(d,'agora.json'),JSON.stringify({objective:'Reconcile the full event export and keep the result consistent',adapter:'external',platform:'external',allowedPlatforms:['external'],criteria:[{id:'ledger',description:'Generate the requested accounting report and solver',deliverable:{file:'result.json'},check}],limits:{maxAttemptsPerNode:5,maxCycles:8,budgetUsd:1,estCostPerAgent:0.005,sessionTimeoutSec:6}}));
 const runner=path.join(dir,'controller-runner.mjs');
 fs.writeFileSync(runner,`import {runController} from ${JSON.stringify(pathToFileURL(controller).href)};const x=await runController(process.cwd());console.log(JSON.stringify(x));`);
 const env={...process.env,AGORA_WORKER:worker}, opts={cwd:d, env,encoding:'utf8',timeout:10000};
 const c=spawn(process.execPath,[runner],{cwd:d,env,stdio:['ignore','ignore','pipe']});
 let err='';c.stderr.on('data',v=>err+=v);let ended=false;
 const finished=new Promise(resolve=>{c.on('error',resolve);c.on('close',(code,signal)=>{ended=true;resolve({code,signal});});});
 t.after(()=>{if(!ended)c.kill('SIGKILL');});
 const deadline=Date.now()+6000;
 while(!fs.existsSync(path.join(d,'inflight'))&&Date.now()<deadline&&!ended)await new Promise(r=>setTimeout(r,15));
 assert.ok(fs.existsSync(path.join(d,'inflight')),'repair was not launched: '+err);
 assert.equal(JSON.parse(fs.readFileSync(state)).nodes.ledger.state,'working');
 c.kill('SIGKILL');await finished;
 // Wait for our own bounded scripted orphan to terminate. No remote or financial side effects.
 await new Promise(r=>setTimeout(r,1600));
 const resumed=spawnSync(process.execPath,[runner],opts);assert.equal(resumed.status,0,resumed.stderr);
 const result=JSON.parse(resumed.stdout.trim());assert.equal(result.status,'complete');
 const saved=JSON.parse(fs.readFileSync(state));
 const log=saved.ledger.filter(x=>x.node==='ledger');
 assert.ok(log.some(x=>x.outcome==='fail' && /independently computed|check/i.test(x.error||'')),'wrong nested result was not rejected');
 assert.ok(log.some(x=>x.outcome==='fail'&&x.costKnown===false&&/restart|interrupt/i.test(x.error||'')),'interrupted attempt was not accounted');
 assert.equal(runCli(['check','ledger','319',d]).resultMatched,true);
 const count=fs.readFileSync(path.join(d,'calls.log'),'utf8');
 const again=spawnSync(process.execPath,[runner],opts);assert.equal(again.status,0,again.stderr);
 assert.equal(fs.readFileSync(path.join(d,'calls.log'),'utf8'),count,'resume repeated rather than rechecked completed work');
});

