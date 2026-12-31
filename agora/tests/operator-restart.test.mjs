import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cli=process.env.AGORA_CLI_TEST||fileURLToPath(new URL('../scripts/agora.mjs',import.meta.url));
const restart='Previous dispatch interrupted by operator before a verified product defect was established. Restart the original declared work; preserve any valid local evidence.';
const host=String.raw`#!/usr/bin/env node
const fs=require('node:fs'),q=JSON.parse(fs.readFileSync(0,'utf8')),log=process.env.RESTART_LOG;
const calls=fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n').map(JSON.parse):[];
const index=calls.length+1, act=JSON.parse(process.env.RESTART_ACTIONS)[index-1]||'ok';
fs.appendFileSync(log,JSON.stringify({index,role:q.role,prompt:q.prompt})+'\n');
if(act==='hang'){fs.writeFileSync(process.env.RESTART_READY+'-'+index,'local synthetic invocation began');setInterval(()=>{},1000);}
else if(act==='literal-stop-error'){console.log(JSON.stringify({ok:false,error:'operator stop',sessionId:'fixture-'+index,costUsd:.002}));}
else if(q.readOnly){const b=JSON.parse(q.prompt.split('\n').find(s=>s.startsWith('Review binding: ')).slice(16));console.log(JSON.stringify({ok:true,sessionId:'fixture-'+index,costUsd:.002,text:JSON.stringify({...b,verdict:'pass',reason:'Synthetic reviewer independently checked exact receipt.'})}));}
else {fs.writeFileSync('out.txt',act==='bad'?'bad':'42');console.log(JSON.stringify({ok:true,sessionId:'fixture-'+index,costUsd:.002,text:'local synthetic output'}));}
`;
function fixture(t,actions,{repeatable=true,maxAttempts=3,maxSessions=8,maxCycles=4,budgetUsd=1,reviewProtocol='scoped-v2',holdCheck=false}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-restart-fixture-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const p=f=>path.join(dir,f);
 fs.writeFileSync(p('host.cjs'),host,{mode:0o700});
 const check=`const fs=require('node:fs');
 if (${holdCheck} && !fs.existsSync(${JSON.stringify(p('check-ready'))})){fs.writeFileSync(${JSON.stringify(p('check-ready'))},'1');setTimeout(()=>{},15000);}
 if(fs.readFileSync('out.txt','utf8')!=='42'){console.error('local check: expected exact value 42');process.exit(1);}`;
 fs.writeFileSync(p('check.cjs'),check);
 fs.writeFileSync(p('agora.json'),JSON.stringify({objective:'Synthetic local receipt only, no provider operation.',platform:'external',allowedPlatforms:['external'],verification:{mode:'independent',reviewProtocol,protectedFiles:['check.cjs'],...(repeatable?{interruptPolicy:'retry-repeatable'}:{})},criteria:[{id:'out',description:'Produce exact local integer 42',artifacts:['out.txt'],check:[process.execPath,'check.cjs']}],limits:{maxSessions,maxCycles,maxAttemptsPerNode:maxAttempts,budgetUsd,estCostPerAgent:.005,windowSec:45,sessionTimeoutSec:25}}));
 const env={...process.env,AGORA_WORKER:p('host.cjs'),RESTART_LOG:p('local-calls.ndjson'),RESTART_READY:p('started'),RESTART_ACTIONS:JSON.stringify(actions)};
 const parse=r=>{let value;try{value=JSON.parse(r.stdout)}catch{}assert.ok(value,'missing JSON result: '+r.stdout+' '+r.stderr);return value;};
 const run=(cmd='start')=>parse(spawnSync(process.execPath,[cli,cmd,dir,'--json'],{env,cwd:dir,encoding:'utf8',timeout:30000}));
 const cancel=async(cmd,sentinel)=>new Promise((resolve,reject)=>{
  const ch=spawn(process.execPath,[cli,cmd,dir,'--json'],{env,cwd:dir,stdio:['ignore','pipe','pipe']});let stdout='',stderr='',marked=false;
  ch.stdout.on('data',x=>stdout+=x);ch.stderr.on('data',x=>stderr+=x);
  const tick=setInterval(()=>{if(!marked&&fs.existsSync(p(sentinel))){marked=true;fs.writeFileSync(p('.agora/STOP'),'operator stop');}},15);
  const timeout=setTimeout(()=>{ch.kill('SIGKILL');reject(Error('local STOP fixture deadline'));},15000);
  ch.on('close',()=>{clearInterval(tick);clearTimeout(timeout);try{assert.ok(marked,'observed local invocation before stop');resolve(parse({stdout,stderr}));}catch(e){reject(e);}});
 });
 const calls=()=>fs.existsSync(p('local-calls.ndjson'))?fs.readFileSync(p('local-calls.ndjson'),'utf8').trim().split('\n').map(JSON.parse):[];
 const state=()=>JSON.parse(fs.readFileSync(p('.agora/state.json'),'utf8'));
 const roles=()=>calls().map(c=>c.role);
 return {run,cancel,calls,state,roles,p};
}
function strictRestart(x,index){const c=x.calls()[index-1];assert.ok(c);assert.equal(c.role,'worker');assert.match(c.prompt,new RegExp('^'+restart.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')+'$','m'));assert.ok(!c.prompt.includes('Previous attempt: operator stop. Repair the specific defect.'));}
function assertCosts(s,spent,cycles,count){assert.equal(s.sessionCount,count);assert.equal(s.cycles,cycles);assert.ok(Math.abs(s.spentUsd-spent)<1e-8,JSON.stringify(s.costs));assert.equal(s.reservedUsd,0);}
test('actual pre-output operator STOP is an ordinary fresh-worker restart within existing authorization',async t=>{
 const x=fixture(t,['hang','ok','ok']);const mid=await x.cancel('start','started-1');assert.equal(mid.status,'cancelled');assert.equal(mid.nodes.out.receipt,null);assert.equal(fs.existsSync(x.p('out.txt')),false);assertCosts(mid,.005,1,1);
 const end=x.run('resume');assert.equal(end.status,'complete',end.stopReason);assertCosts(end,.009,2,3);strictRestart(x,2);assert.equal(end.dispatches[1].producerIntent,'restart-after-operator-stop');
 assert.equal(end.nodes.out.receipt.workerSession,'fixture-2');assert.equal(end.nodes.out.receipt.reviewerSession,'fixture-3');
 assert.equal(x.run('resume').sessionCount,3);assert.equal(x.calls().length,3);
});
test('actual local check defect history survives a later interrupted repair; restart is not a new verified defect',async t=>{
 const x=fixture(t,['bad','hang','ok','ok']);const mid=await x.cancel('start','started-2');assert.equal(mid.status,'cancelled');assertCosts(mid,.007,2,2);
 const old=x.state().ledger[0];assert.equal(old.outcome,'fail');assert.match(old.error,/local check: expected exact value 42/);
 const end=x.run('resume');assert.equal(end.status,'complete',end.stopReason);assertCosts(end,.011,3,4);strictRestart(x,3);assert.equal(x.calls()[1].role,'repair');assert.equal(end.dispatches[2].producerIntent,'restart-after-operator-stop');assert.deepEqual(x.state().ledger[0],old);assert.ok(x.state().nodes.out.failedStrategies.some(s=>s.includes('expected exact value 42')));
});
test('repeated real pre-output STOP retains charges/cycles, then restarts once within third attempt',async t=>{
 const x=fixture(t,['hang','hang','ok','ok']);assertCosts(await x.cancel('start','started-1'),.005,1,1);assertCosts(await x.cancel('resume','started-2'),.010,2,2);strictRestart(x,2);
 const end=x.run('resume');assertCosts(end,.014,3,4);assert.equal(end.status,'complete');strictRestart(x,3);
});
test('exhausted lifetime producer attempt authorization is not refunded by a real STOP',async t=>{
 const x=fixture(t,['hang'],{maxAttempts:1});assertCosts(await x.cancel('start','started-1'),.005,1,1);
 const end=x.run('resume');assert.notEqual(end.status,'complete');assertCosts(end,.005,1,1);assert.equal(x.calls().length,1);
});
test('default nonrepeatable STOP never grants another producer',async t=>{
 const x=fixture(t,['hang'],{repeatable:false});const mid=await x.cancel('start','started-1');assert.notEqual(mid.status,'complete');assertCosts(mid,.005,1,1);
 const end=x.run('resume');assert.notEqual(end.status,'complete');assert.match(end.stopReason,/outcome unknown/);assertCosts(end,.005,1,1);assert.equal(x.calls().length,1);
});
test('adapter-supplied operator stop prose is not a real STOP or restart entitlement',t=>{
 const x=fixture(t,['literal-stop-error','ok','ok']);const end=x.run();assert.equal(end.status,'complete',end.stopReason);
 assert.deepEqual(x.roles(),['worker','repair','verifier']);assert.equal(end.dispatches[1].producerIntent,undefined);
});
test('stable returned producer interrupted during its checkpointed acceptance is fenced and not repeated',async t=>{
 const x=fixture(t,['ok','ok'],{holdCheck:true});const mid=await x.cancel('start','check-ready');assert.equal(mid.status,'incomplete');assert.match(mid.stopReason,/writer termination unconfirmed/);assertCosts(mid,.002,1,1);assert.equal(mid.nodes.out.state,'review');assert.equal(mid.nodes.out.receipt,null);
 const end=x.run('resume');assert.equal(end.status,'incomplete',end.stopReason);assert.deepEqual(x.roles(),['worker']);assertCosts(end,.002,1,1);assert.equal(end.nodes.out.receipt,null);
});
test('operator STOP during independent review retains original producer and requires bounded fresh review',async t=>{
 const x=fixture(t,['ok','hang','ok']);const mid=await x.cancel('start','started-2');assert.equal(mid.status,'cancelled');assertCosts(mid,.007,1,2);assert.equal(mid.nodes.out.state,'review');assert.equal(mid.nodes.out.receipt,null);
 const end=x.run('resume');assert.equal(end.status,'complete',end.stopReason);assertCosts(end,.009,1,3);assert.deepEqual(x.roles(),['worker','verifier','verifier']);assert.equal(end.nodes.out.receipt.workerSession,'fixture-1');assert.equal(end.nodes.out.receipt.reviewerSession,'fixture-3');
});
test('a real defect discovered after a restart still receives the ordinary later-attempt repair role',async t=>{
 const x=fixture(t,['hang','bad','ok','ok']);assertCosts(await x.cancel('start','started-1'),.005,1,1);
 const end=x.run('resume');assert.equal(end.status,'complete',end.stopReason);assertCosts(end,.011,3,4);strictRestart(x,2);
 assert.deepEqual(x.roles(),['worker','worker','independent-attempt','verifier']);assert.match(x.calls()[2].prompt,/Previous attempt: .*expected exact value 42/);assert.equal(end.dispatches[2].producerIntent,undefined);
});
