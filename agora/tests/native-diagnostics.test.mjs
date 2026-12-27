import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
const cli=process.env.AGORA_CLI_TEST||fileURLToPath(new URL('../scripts/agora.mjs',import.meta.url));
const canary='SYNTHETIC_DIAG_CANARY_H7_NOT_A_REAL_SECRET';
const script=String.raw`#!/usr/bin/env node
const fs=require('node:fs'),s='SYNTHETIC_DIAG_CANARY_H7_NOT_A_REAL_SECRET',mode=process.env.DIAG_MODE;
const emit=e=>console.log(JSON.stringify(e)),thread={type:'thread.started',thread_id:'fixture-thread-known'},turn={type:'turn.started'};
if(mode==='empty-exit'){console.error(s+' raw startup diagnostic');process.exitCode=19;}
else if(mode==='empty-zero'){console.error(s);process.exitCode=0;}
else if(mode==='model'){emit({type:'turn.failed',error:{code:'model_not_found',message:s+' arbitrary rejected request'}});process.exitCode=1;}
else if(mode==='auth'){emit({type:'error',error:{code:'invalid_api_key',message:s}});process.exitCode=2;}
else if(mode==='after-turn'){emit(thread);emit(turn);emit({type:'turn.failed',error:{code:'model_not_found',message:s}});process.exitCode=3;}
else if(mode==='partial'){emit(thread);emit(turn);emit({type:'item.started',item:{type:'tool_use',text:s}});console.error(s);process.exitCode=7;}
else if(mode==='malformed'){emit(thread);console.log('not-json '+s);process.exitCode=4;}
else if(mode==='signal'){console.error(s);process.kill(process.pid,'SIGTERM');}
else if(mode==='timeout'||mode==='cancel'){emit(thread);emit(turn);fs.writeFileSync(process.env.DIAG_SENTINEL,'local fixture started');setInterval(()=>{},1000);}
else if(mode==='external'){console.log(JSON.stringify({ok:false,error:'ordinary fixture failure',outcomeUnknown:true,nativeDiagnostics:{schema:1,origin:'local-codex-cli-process',exitCode:19,secret:s}}));}
else if(mode==='success'){
 const readOnly=process.argv.includes('read-only');let input='';process.stdin.on('data',b=>input+=b);process.stdin.on('end',()=>{
   emit({type:'thread.started',thread_id:readOnly?'fixture-review':'fixture-worker'});emit(turn);
   let text=s+' misleading error prose: model_not_found';
   if(readOnly){const line=input.split('\n').find(x=>x.startsWith('Review binding: '));text=JSON.stringify({...JSON.parse(line.slice(16)),verdict:'pass',reason:'Checked exact file bytes.'});}
   else fs.writeFileSync('answer.txt','42');
   emit({type:'item.completed',item:{type:'agent_message',text}});emit({type:'turn.completed'});
 });
}
`;
function fixture(t,mode,{repeatable=false,missing=false}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-native-diag-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const p=f=>path.join(dir,f),exe=p('local-cli.cjs'),external=mode==='external',platform=external?'external':'codex';
 fs.writeFileSync(exe,script,{mode:0o700});fs.writeFileSync(p('check.cjs'),"if(require('node:fs').readFileSync('answer.txt','utf8')!=='42')process.exit(1)");
 fs.writeFileSync(p('agora.json'),JSON.stringify({objective:'Use only a synthetic local fixture, no provider operation.',platform,allowedPlatforms:[platform],verification:{mode:'independent',protectedFiles:['check.cjs'],...(repeatable?{interruptPolicy:'retry-repeatable'}:{})},limits:{maxSessions:4,maxCycles:2,maxAttemptsPerNode:1,budgetUsd:.1,estCostPerAgent:.005,windowSec:45,sessionTimeoutSec:mode==='timeout'?0.5:20},criteria:[{id:'answer',description:'Produce exact fixture receipt',artifacts:['answer.txt'],check:[process.execPath,'check.cjs']}]}));
 const env={...process.env,AGORA_CODEX_EXE:missing?p('nonexistent-codex'):exe,AGORA_WORKER:exe,DIAG_MODE:mode,DIAG_SENTINEL:p('started')};
 const parse=r=>{let value;try{value=JSON.parse(r.stdout)}catch{}return {...r,value,raw:String(r.stdout||'')+String(r.stderr||'')}};
 const run=(cmd='start')=>parse(spawnSync(process.execPath,[cli,cmd,dir,'--json'],{env,encoding:'utf8',timeout:30000}));
 const cancel=async()=>new Promise((resolve,reject)=>{
  const ch=spawn(process.execPath,[cli,'start',dir,'--json'],{env,cwd:dir,stdio:['ignore','pipe','pipe']});let stdout='',stderr='';
  ch.stdout.on('data',b=>stdout+=b);ch.stderr.on('data',b=>stderr+=b);let marked=false;
  const tick=setInterval(()=>{if(!marked&&fs.existsSync(p('started'))){marked=true;fs.writeFileSync(p('.agora/STOP'),'stop');}},15);
  const timeout=setTimeout(()=>{ch.kill('SIGKILL');reject(Error('operator-stop fixture timed out'));},15000);
  ch.on('close',status=>{clearInterval(tick);clearTimeout(timeout);resolve(parse({status,stdout,stderr}));});
 });
 const state=()=>JSON.parse(fs.readFileSync(p('.agora/state.json'),'utf8'));
 const privacy=()=>{for(const f of ['.agora/state.json','.agora/state.json.bak'])if(fs.existsSync(p(f)))assert.ok(!fs.readFileSync(p(f),'utf8').includes(canary),'raw CLI canary persisted in '+f);};
 return {run,cancel,state,privacy};
}
const wanted=[
 ['empty-exit','no-native-events',19,'none',0],['empty-zero','no-native-events',0,'none',0],
 ['model','model-rejected',1,'none',1],['auth','authentication-rejected',2,'none',1],
 ['after-turn','model-rejected',3,'observed',3],['partial','nonzero-exit',7,'observed',3],
 ['malformed','malformed-native-stream',4,'ambiguous',2],['timeout','timed-out',null,'observed',2]
];
for(const [mode,category,exitCode,sessionWitness,records] of wanted)test('durable bounded native diagnostic '+mode,t=>{
 const f=fixture(t,mode),r=f.run();assert.notEqual(r.value?.status,'complete',r.raw);assert.equal(r.value?.sessionCount,1,r.raw);
 const row=r.value.dispatches[0],d=row.nativeDiagnostics;assert.ok(d,'missing durable diagnostic: '+r.raw);assert.equal(d.schema,1);assert.equal(d.origin,'local-codex-cli-process');assert.equal(d.category,category);assert.equal(d.exitCode,exitCode);assert.equal(d.sessionWitness,sessionWitness);assert.equal(d.events.records,records);
 assert.equal(d.launchObserved,true);assert.equal(d.closure,'closed');assert.equal(d.stopCause,mode==='timeout'?'timeout':null);if(mode==='timeout')assert.equal(d.signal,'SIGKILL');else assert.equal(d.signal,null);
 if(mode==='malformed')assert.equal(d.events.malformed,1);
 assert.ok(d.stdoutBytes+d.stderrBytes<=4194304);assert.ok(!JSON.stringify(d).includes(canary));f.privacy();
 assert.deepEqual(f.state().ledger[0].returnEvidence.nativeDiagnostics,d);assert.deepEqual(f.state().ledger[0].nativeDiagnostics,d);
 const report=f.run('report');assert.deepEqual(report.value.dispatches[0].nativeDiagnostics,d);const again=f.run('resume');assert.equal(again.value.sessionCount,1);assert.deepEqual(again.value.dispatches[0].nativeDiagnostics,d);
});
test('native process signal is not an exit code and cannot establish non-execution',{skip:process.platform==='win32'},t=>{
 const f=fixture(t,'signal'),r=f.run(),d=r.value?.dispatches[0].nativeDiagnostics;assert.ok(d,r.raw);assert.equal(d.processOutcome,'signalled');assert.equal(d.signal,'SIGTERM');assert.equal(d.exitCode,null);assert.equal(d.category,'signalled');assert.equal(r.value?.sessionCount,1);assert.equal(f.run('resume').value.sessionCount,1);f.privacy();
});
test('operator cancellation retains real process closure and observed session evidence',async t=>{
 const f=fixture(t,'cancel'),r=await f.cancel(),d=r.value?.dispatches[0].nativeDiagnostics;assert.equal(r.value?.status,'incomplete',r.raw);assert.match(r.value.stopReason,/producer outcome unknown/);assert.ok(d,r.raw);assert.equal(d.stopCause,'cancelled');assert.equal(d.sessionWitness,'observed');assert.equal(d.closure,'closed');assert.equal(r.value.sessionCount,1);assert.equal(f.run('resume').value.sessionCount,1);f.privacy();
});
test('missing executable is an adapter preflight, not evidence of provider execution',t=>{
 const f=fixture(t,'empty-exit',{missing:true}),r=f.run(),d=r.value?.dispatches[0].nativeDiagnostics;assert.ok(d,r.raw);assert.equal(d.processOutcome,'preflight-refused');assert.equal(d.closure,'not-started');assert.equal(d.launchObserved,false);assert.equal(d.exitCode,null);assert.equal(d.sessionWitness,'none');assert.equal(d.events.records,0);f.privacy();
});
test('non-native worker cannot spoof native diagnosis authority',t=>{
 const f=fixture(t,'external'),r=f.run();assert.equal(r.value?.dispatches[0].nativeDiagnostics,undefined);assert.equal(f.state().ledger[0].returnEvidence.nativeDiagnostics,undefined);f.privacy();
});
test('ordinary assistant text is not typed native failure and successful reviews still certify exact bytes',t=>{
 const f=fixture(t,'success'),r=f.run();assert.equal(r.value?.status,'complete',r.raw);assert.equal(r.value.sessionCount,2);for(const row of r.value.dispatches){assert.equal(row.nativeDiagnostics.category,'completed-native-turn');assert.equal(row.nativeDiagnostics.events.records,4);assert.equal(row.nativeDiagnostics.sessionWitness,'observed');assert.equal(row.identityEvidence.independentlyAttested,false);}
 f.privacy();
});
