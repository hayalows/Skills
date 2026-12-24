import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {parseWorkerOutput,confirmOpenCodeExport,providerIdentityEvidence,nativeObservationTracker} from './provider-output.mjs';
import {adapters,cancelAllActive} from './adapters.mjs';
const id='ses_native2026',mid='m1';
const ev=(type,part={})=>({type,sessionID:id,part:{id:'p-'+type,sessionID:id,messageID:mid,...part}});
const lines=(arr)=>arr.map(x=>JSON.stringify(x)).join('\n')+'\n';
const body=[ev('step_start'),ev('text',{text:'done'}),ev('step_finish',{reason:'stop',cost:0.021})];
const assistant={type:'assistant',id:mid,finish:'stop',cost:0.021,model:{providerID:'meta',id:'muse-ember-1.1',variant:'high'},content:[{type:'text'}]};
const exportBody=(assistantRows=[assistant],sessionId=id)=>JSON.stringify({info:{id:sessionId},messages:assistantRows});
const complete=()=>parseWorkerOutput('opencode',lines(body),'',0);
test('complete stream requests exact bound native model metadata without confusing default and served',()=>{
 const r=confirmOpenCodeExport(complete(),exportBody(),0);
 assert.equal(r.ok,true);assert.equal(r.completionEvidence,'completed-step-stream');assert.equal(r.metadataReadbackStatus,'matched');
 const e=providerIdentityEvidence('opencode',null,null,r);
 assert.deepEqual(e.model,{requested:null,reported:'meta/muse-ember-1.1',source:'opencode-session-export',status:'reported'});
 assert.equal(e.effort.reported,'high');assert.equal(r.costKnown,true);assert.equal(r.costUsd,0.021);
 const e2=providerIdentityEvidence('opencode','different/model',null,r);assert.equal(e2.model.status,'mismatch');
});
test('unavailable, truncated, unrelated or wrong final metadata cannot usurp complete stream',()=>{
 for(const [raw,code] of [['not supported',1],['{"info":',0],[exportBody([assistant],'ses_other'),0],[exportBody([{...assistant,id:'different'}]),0],[exportBody([assistant,assistant]),0]]){
  const r=confirmOpenCodeExport(complete(),raw,code);assert.equal(r.ok,true);assert.equal(r.text,'done');
  assert.equal(r.providerReportedModel,null);assert.equal(r.costKnown,true);assert.equal(r.costUsd,0.021);
 }
 const contradictory=confirmOpenCodeExport(complete(),exportBody([{...assistant,finish:'error'}]),0);
 assert.equal(contradictory.ok,false);assert.equal(contradictory.terminal,true);assert.equal(contradictory.metadataReadbackStatus,'contradictory');
});
test('complete streams retain priced evidence if optional export lacks costs, and surface contradictory charges',()=>{
 const missing=confirmOpenCodeExport(complete(),exportBody([{...assistant,cost:undefined}]),0);
 assert.equal(missing.costKnown,true);assert.equal(missing.costUsd,0.021);assert.equal(missing.costEvidence,'opencode-complete-step-stream');
 for(const cost of [0.017,0.025]){
  const r=confirmOpenCodeExport(complete(),exportBody([{...assistant,cost}]),0);
  assert.equal(r.costKnown,false);assert.equal(r.costUsd,null);assert.ok(r.costDiscrepancy);assert.ok(r.observedCostLowerBoundUsd>=Math.max(cost,0.021));
 }
});
test('native observation uses only bounded envelope IDs and lower bounds; duplicate parts are not double counted',()=>{
 const tr=nativeObservationTracker('opencode'),give=e=>tr.observe(JSON.stringify(e));
 give({type:'arbitrary',sessionID:'not-a-known-envelope'});assert.equal(tr.snapshot().sessionId,null);
 give(ev('text',{text:'{"sessionID":"spoof","cost":90}'}));assert.equal(tr.snapshot().sessionId,id);
 for(const cost of [0.03,0.03,0.02])give(ev('step_finish',{reason:'tool-calls',cost}));
 give(ev('step_finish',{reason:'tool-calls',id:'second',cost:0.04}));
 assert.ok(Math.abs(tr.snapshot().observedCostLowerBoundUsd-0.07)<1e-10);
 give({...ev('text'),sessionID:'ses_other'});assert.deepEqual(tr.snapshot(),{sessionId:null,observedCostLowerBoundUsd:null,observationStatus:'ambiguous'});
 assert.equal(parseWorkerOutput('opencode',lines([body[0],{...body[1],sessionID:'ses_other'},body[2]]),'',0).sessionId,null);
});
const fixture=(t,source)=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'agora-rc3-native-shape-')),exe=path.join(d,'opencode'),prev=process.env.AGORA_OPENCODE_EXE;
 fs.writeFileSync(exe,'#!/usr/bin/env node\n'+source,{mode:0o700});process.env.AGORA_OPENCODE_EXE=exe;
 t.after(()=>{if(prev===undefined)delete process.env.AGORA_OPENCODE_EXE;else process.env.AGORA_OPENCODE_EXE=prev;fs.rmSync(d,{recursive:true,force:true});});
 return d;
};
test('adapter enriches a complete run via one exact sanitized export, no extra model dispatch or raw readback',{skip:process.platform==='win32'},async t=>{
 const d=fixture(t,'const fs=require("node:fs"),a=process.argv.slice(2);fs.appendFileSync("invocations",JSON.stringify(a)+"\\n"); if(a[0]==="run")console.log('+JSON.stringify(lines(body))+');else console.log('+JSON.stringify(exportBody())+');');
 const obs=[],r=await adapters.opencode.run({cwd:d,prompt:'Read fixture only',timeoutMs:3000,onObservation:x=>obs.push(x)});
 assert.equal(r.ok,true);assert.equal(r.providerReportedModel,'meta/muse-ember-1.1');assert.equal(r.requestedModel,null);
 assert.ok(obs.some(x=>x.sessionId===id));assert.ok(obs.every(x=>Object.keys(x).length===3));
 const argv=fs.readFileSync(path.join(d,'invocations'),'utf8').trim().split('\n').map(x=>JSON.parse(x));
 assert.equal(argv.length,2);assert.equal(argv[0][0],'run');assert.deepEqual(argv[1],['session','export',id,'--sanitize']);
});
test('interrupted native subprocess emits bounded evidence before close without claiming complete cost',{skip:process.platform==='win32'},async t=>{
 const part=ev('step_finish',{reason:'tool-calls',cost:0.031});
 const d=fixture(t,'process.stdout.write('+JSON.stringify(lines([body[0],part,part]))+');setInterval(()=>{},1000);');
 const obs=[],owner='rc3-native-fixture',p=adapters.opencode.run({cwd:d,owner,prompt:'fixture',timeoutMs:5000,onObservation:x=>obs.push(x)});
 try{for(let i=0;i<100&&!obs.length;i++)await delay(12);assert.ok(obs.some(x=>x.sessionId===id&&x.observedCostLowerBoundUsd===0.031));}
 finally{cancelAllActive('test',owner);}
 const r=await p;assert.equal(r.ok,false);assert.equal(r.observedCostLowerBoundUsd,0.031);assert.equal(r.costKnown,false);assert.equal(r.sessionId,id);assert.equal(r.providerReportedModel,undefined);
});
test('native observation persistence failure stops adapter instead of certifying output',{skip:process.platform==='win32'},async t=>{
 const d=fixture(t,'console.log('+JSON.stringify(lines(body))+');setInterval(()=>{},1000);');
 const r=await adapters.opencode.run({cwd:d,prompt:'fixture',timeoutMs:3000,onObservation:()=>{throw Error('simulated persistence failure');}});
 assert.equal(r.ok,false);assert.equal(r.terminal,true);assert.equal(r.text,'');assert.match(r.error,/checkpoint/);
});
test('model names stay bounded; other-session records, mixed models and text claims cannot attest a pinned identity',()=>{
 const known=complete();
 const foreign=confirmOpenCodeExport(known,exportBody([{...assistant,sessionID:'ses_foreign'}]),0);
 assert.equal(foreign.providerReportedModel,null);assert.equal(foreign.metadataReadbackStatus,'unbound');
 for(const malformed of ['giant'.repeat(100),'newline\nhere']){
  const r=confirmOpenCodeExport(known,exportBody([{...assistant,model:{providerID:'meta',id:malformed}}]),0);
  assert.equal(r.providerReportedModel,null);
 }
 const alt={...assistant,id:'earlier',finish:'tool-calls',cost:0,model:{providerID:'alt',id:'x',variant:'high'}};
 const r=confirmOpenCodeExport(known,exportBody([alt,assistant]),0);
 assert.equal(r.ok,true);assert.equal(r.providerReportedModel,null);assert.equal(r.metadataReadbackStatus,'mixed-identity');
 const pinned=confirmOpenCodeExport({...known,requestedModel:'meta/muse-ember-1.1'},exportBody([alt,assistant]),0);
 assert.equal(pinned.ok,false);assert.equal(pinned.terminal,true);
});
test('a timeout waiting for a mandatory export retains the exact streamed charge floor without claiming total',{skip:process.platform==='win32'},async t=>{
 const sample=lines([ev('step_start'),ev('step_finish',{id:'priced',reason:'tool-calls',cost:0.13}),ev('step_start'),ev('text',{text:'partial answer'})]);
 const d=fixture(t,'const fs=require("node:fs");if(process.argv[2]==="run"){console.log('+JSON.stringify(sample)+');}else{fs.writeFileSync("readback","yes");setInterval(()=>{},1000)}');
 const r=await adapters.opencode.run({cwd:d,owner:'missing-terminal',prompt:'fixture',timeoutMs:1000});
 assert.equal(fs.existsSync(path.join(d,'readback')),true);assert.equal(r.ok,false);assert.equal(r.sessionId,id);assert.equal(r.costKnown,false);assert.equal(r.observedCostLowerBoundUsd,0.13);
});
test('native cost observations preserve late increases after more than 64 streamed charge updates',{skip:process.platform==='win32'},async t=>{
 const d=fixture(t,`const id=${JSON.stringify(id)};async function run(){for(let i=0;i<71;i++){
  console.log(JSON.stringify({type:'step_finish',sessionID:id,part:{id:'step'+i,messageID:'m0',cost:i===70?1:0.001,reason:'tool-calls'}}));
  await new Promise(r=>setTimeout(r,12));}setInterval(()=>{},1000);}run();`);
 const obs=[],owner='rc3-long-cost-stream',p=adapters.opencode.run({cwd:d,owner,prompt:'fixture',timeoutMs:5000,onObservation:x=>obs.push(x)});
 try{
  for(let i=0;i<250&&!(obs.at(-1)?.observedCostLowerBoundUsd>=1.069);i++)await delay(12);
  assert.ok(obs.length>64,'fixture must actually exercise the former update cap');
  assert.ok(Math.abs(obs.at(-1).observedCostLowerBoundUsd-1.07)<1e-10,'late charge must be observed before process closure');
 }finally{cancelAllActive('test',owner);}
 const r=await p;assert.equal(r.ok,false);assert.equal(r.costKnown,false);assert.ok(Math.abs(r.observedCostLowerBoundUsd-1.07)<1e-10);
});
test('stale text, unbound stop, missing session, and an earlier message ID cannot certify final completion',()=>{
 const old=ev('text',{messageID:'old',text:'old pass'}),tool=ev('step_finish',{id:'tool',messageID:'old',reason:'tool-calls',cost:0.01}),newText=ev('text',{messageID:'new',text:'new fail'}),staleStop=ev('step_finish',{id:'different-stop',messageID:'old',reason:'stop'});
 const unbound=ev('step_finish',{id:'unbound-stop',messageID:undefined,reason:'stop'});
 for(const records of [[old,tool,unbound],[old,unbound],[old,tool,staleStop],
 [ev('step_start',{messageID:'old'}),old,tool,ev('step_start',{messageID:'new'}),newText,staleStop],
 [{...newText,sessionID:undefined,part:{...newText.part,sessionID:undefined}},ev('step_finish',{messageID:'new',reason:'stop'})]]){
  const r=parseWorkerOutput('opencode',lines(records),'',0);
  assert.equal(r.ok,false,JSON.stringify(records));assert.equal(r.incompleteNative,null);
 }
 const legitimate=parseWorkerOutput('opencode',lines([ev('step_start',{messageID:'old'}),old,tool,
  ev('step_start',{messageID:'new'}),newText,ev('step_finish',{messageID:'new',reason:'stop'})]),'',0);
 assert.equal(legitimate.ok,true);assert.equal(legitimate.text,'new fail');assert.equal(legitimate.openCodeFinalMessageId,'new');
});
test('native Codex account quota is a sanitized terminal unknown outcome, including when prior tools may have run',()=>{
 const diagnostic='You’ve hit your usage limit. Account detail PRIVATE_TOKEN or try again at Dec 25th, 2026 12:48 AM.';
 const start=[{type:'thread.started',thread_id:'native-thread'},{type:'turn.started'},{type:'item.completed',item:{type:'command_execution',command:'may-have-written'}}];
 const errors=[{type:'error',message:diagnostic},{type:'turn.failed',error:{message:diagnostic}}];
 const inputs=[[lines([...start,...errors]),''],[lines(errors),''],
  [lines([...start,...errors])+'{',''],[lines(start),diagnostic],
  [lines([{type:'turn.failed',error:{message:JSON.stringify({error:{code:'insufficient_quota',message:'PRIVATE_TOKEN'}})}}]),'']];
 for(const [stdout,stderr] of inputs){
  const r=parseWorkerOutput('codex',stdout,stderr,1);
  assert.equal(r.ok,false);assert.equal(r.terminal,true);assert.equal(r.outcomeUnknown,true);
  assert.equal(r.providerFailureCategory,'usage-limit');assert.equal(r.costKnown,false);assert.equal(r.text,'');
  assert.match(r.error,/account usage limit/);assert.doesNotMatch(JSON.stringify(r),/PRIVATE_TOKEN|Dec 25th/);
 }
 const completed=parseWorkerOutput('codex',lines([start[0],start[1],{type:'item.completed',item:{type:'agent_message',text:diagnostic}},{type:'turn.completed'}]),'',0);
 assert.equal(completed.ok,true);assert.equal(completed.providerFailureCategory,undefined);
 const transient=parseWorkerOutput('codex',lines([...start,{type:'turn.failed',error:{message:'429 transient rate limit hit'}}]),'',1);
 assert.equal(transient.providerFailureCategory,undefined);assert.equal(transient.terminal,false);
 for(const [stdout,stderr] of [[lines([{type:'turn.failed',error:{message:'Parser rejected sample string: You’ve hit your usage limit'}}]),''],[lines([{type:'turn.failed',error:{message:'Permission denied'}}]),'Debug: tool output: You’ve hit your usage limit'],[lines([{type:'turn.failed',error:{message:'Parser rejected sample insufficient_quota'}}]),'']]){const r=parseWorkerOutput('codex',stdout,stderr,1);assert.notEqual(r.providerFailureCategory,'usage-limit');assert.equal(r.outcomeUnknown,true);}

});
test('only the verified benign pre-turn Windows Codex config notice is accepted, and its private path is never retained',()=>{
 const start={type:'thread.started',thread_id:'native-thread'},turn={type:'turn.started'},answer={type:'item.completed',item:{id:'answer',type:'agent_message',phase:'final_answer',text:'PING'}},done={type:'turn.completed'};
 const message='Codex is ignoring 1 unrecognized configuration setting. Check for typos or deprecated settings.\n  user (C:\\Users\\PRIVATE_PROFILE\\.codex\\config.toml): `computer_use.windows.always_allowed_app_ids` is ignored.';
 const notice={type:'item.completed',item:{id:'warning0',type:'error',message}};
 const read=(ev,code=0)=>parseWorkerOutput('codex',lines(ev),'',code);
 const r=read([start,notice,{...notice,item:{...notice.item,id:'warning1'}},turn,answer,done]);
 assert.equal(r.ok,true);assert.equal(r.startupWarnings,2);assert.equal(r.text,'PING');assert.equal(r.outcomeUnknown,false);assert.doesNotMatch(JSON.stringify(r),/PRIVATE_PROFILE|always_allowed_app_ids/);
 for(const x of [notice, {...notice,item:{...notice.item,message:message+'\nFatal error'}}, {...notice,item:{...notice.item,message:message.replace('computer_use.windows.always_allowed_app_ids','sandbox_mode')}}, {...notice,item:{...notice.item,message:'Authentication denied'}}, {...notice,item:{...notice.item,id:undefined}}, {...notice,item:{...notice.item,severity:'fatal'}}, {...notice,item:{...notice.item,severity:'FATAL'}}]){
  const outside=read([start,turn,answer,done,x]);assert.equal(outside.ok,false);
  if(x!==notice){const before=read([start,x,turn,answer,done]);assert.equal(before.ok,false);assert.doesNotMatch(JSON.stringify(before),/PRIVATE_PROFILE/);}
 }
 for(const records of [[notice,start,turn,answer,done],[start,turn,notice,answer,done],[start,notice],[start,notice,turn,done],[start,notice,turn,answer]])assert.equal(read(records).ok,false);
 assert.equal(read([start,notice,turn,answer,done],1).ok,false);
});
test('startup notice cannot conceal contradictory fatal item fields or leak ignored private config path on nonzero exit',()=>{
 const start={type:'thread.started',thread_id:'native-thread'},turn={type:'turn.started'},answer={type:'item.completed',item:{id:'answer',type:'agent_message',phase:'final_answer',text:'PING'}},done={type:'turn.completed'};
 const message='Codex is ignoring 1 unrecognized configuration setting. Check for typos or deprecated settings.\n  user (C:\\Users\\PRIVATE_PROFILE\\.codex\\config.toml): `computer_use.windows.always_allowed_app_ids` is ignored.';
 const notice={type:'item.completed',item:{id:'warning',type:'error',message,severity:'warning'}};
 const failed=parseWorkerOutput('codex',lines([start,notice]),message,1);assert.equal(failed.ok,false);assert.doesNotMatch(JSON.stringify(failed),/PRIVATE_PROFILE/);
 const contradicted=parseWorkerOutput('codex',lines([start,{...notice,item:{...notice.item,fatal:true,error:{code:'sandbox_denied'}}},turn,answer,done]),'',0);assert.equal(contradicted.ok,false);
});
test('a later quoted refusal cannot retroactively prove an already-started Codex producer did not execute',()=>{
 const r=parseWorkerOutput('codex',lines([{type:'thread.started',thread_id:'native-thread'},{type:'turn.started'},{type:'error',message:'Connection reset'},{type:'turn.failed',error:{message:'Parser rejected sample insufficient_quota'}}]),'',1);
 assert.equal(r.ok,false);assert.equal(r.outcomeUnknown,true);assert.notEqual(r.providerFailureCategory,'usage-limit');
 const coercion=parseWorkerOutput('codex',lines([{type:'turn.failed',code:['insufficient_quota'],error:{message:'plain failure'}}]),'',1);assert.notEqual(coercion.providerFailureCategory,'usage-limit');
});
