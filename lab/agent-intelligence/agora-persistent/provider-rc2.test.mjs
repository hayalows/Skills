import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {parseWorkerOutput as read, providerIdentityEvidence as evidence, interruptedSessionId, confirmOpenCodeExport} from './provider-output.mjs';
import {adapters,cancelAllActive,workerInvocation} from './adapters.mjs';
const lines=xs=>xs.map(x=>JSON.stringify(x)).join('\n');
const stream={type:'thread.started',thread_id:'fixture-session'}, start={type:'turn.started'}, end={type:'turn.completed',usage:{reasoning_output_tokens:42}};
const msg=(text,phase)=>({type:'item.completed',item:{type:'agent_message',text,phase}});
const codex=ev=>read('codex',lines(ev),'',0);
test('Codex final output requires a correctly sequenced identified turn, never progress prose',()=>{
 for(const events of [[stream,start,msg('in progress','commentary'),end],[stream,start,end,msg('after closure')],[stream,msg('before turn'),end],[stream,start,start,msg('overlapping'),end],[stream,stream,start,msg('duplicate'),end],[stream,start,msg('draft','unknown'),end],[stream,start,msg('done'),end,{type:'error',message:'fatal stream failure'}]]){
   assert.equal(codex(events).ok,false);
 }
 for(const phase of [undefined,null,'final_answer']){
   const r=codex([stream,start,msg('interim','commentary'),msg('done',phase),end]);assert.equal(r.ok,true);assert.equal(r.text,'done');
 }
});
test('Native session and launch configuration are evidence at different levels',()=>{
 const args=workerInvocation('codex',{role:'verifier',prompt:'Check file',model:'model-xyz',effort:'xhigh'}).args;
 assert.ok(args.includes('model-xyz'));assert.ok(args.includes('model_reasoning_effort="xhigh"'));
 const r=codex([{...stream,model:'looks-real'},start,msg('I used model-xyz at xhigh'),end]);
 const e=evidence('codex','model-xyz','xhigh',r);
 assert.equal(r.sessionId,'fixture-session');assert.equal(e.independentlyAttested,false);
 assert.deepEqual(e.model,{requested:'model-xyz',reported:null,source:null,status:'unknown'});assert.equal(e.effort.status,'unknown');
 assert.equal(evidence('codex',null,null,r).model.status,'not-requested');
});
test('External declared run identity is host evidence, not a provider attestation',()=>{
 const r=read('external',JSON.stringify({ok:true,sessionId:'fixture1',text:'answer',observedModel:'served',observedEffort:'high'}),'',0);
 const e=evidence('external','other','high',r);assert.equal(e.model.status,'mismatch');assert.equal(e.effort.status,'match');
 assert.equal(e.effort.source,'external-host-envelope');assert.equal(e.independentlyAttested,false);
 assert.equal(read('external','{"ok":true,"sessionId":"legacy-file-only"}','',0).text,'');
});
test('Aggregate usage cannot identify primary Claude model; init and readback metadata retain precise source',()=>{
 const r=read('claude',JSON.stringify({type:'result',subtype:'success',is_error:false,session_id:'fixture-c',result:'ok',modelUsage:{helper:{costUSD:0.1}}}),'',0);
 assert.equal(r.ok,true);assert.equal(evidence('claude','primary',null,r).model.status,'unknown');
 const g=read('gemini',lines([{type:'init',session_id:'s',model:'auto'},{type:'message',role:'assistant',content:'ok'},{type:'result',status:'success'}]),'',0);
 assert.equal(evidence('gemini',null,null,g).model.source,'gemini-init-envelope');
 const op=read('opencode',lines([{type:'text',sessionID:'ses_x',part:{type:'text',text:'answer',messageID:'msg1'}}]),'',0);
 const exp=confirmOpenCodeExport(op,JSON.stringify({info:{id:'ses_x'},messages:[{type:'assistant',id:'msg1',finish:'stop',model:{providerID:'host',id:'M',variant:'high'},content:[{type:'text'}]}]}),0);
 const o=evidence('opencode','host/M','high',exp);assert.equal(o.model.status,'match');assert.equal(o.model.source,'opencode-session-export');
});
test('Only complete native JSONL envelope lines retain IDs when interrupted',()=>{
 for(const [p,evt] of [['codex',stream],['gemini',{type:'init',session_id:'fixture-session'}],['opencode',{type:'step_start',sessionID:'fixture-session'}]]){
  const s=JSON.stringify(evt);assert.equal(interruptedSessionId(p,s+'\r\n{"unfinished'), 'fixture-session');
  assert.equal(interruptedSessionId(p,s),null);
 }
 for(const s of [lines([msg(JSON.stringify(stream))])+'\n',lines([stream,{...stream,thread_id:'conflicting'}])+'\n','bad\n'+JSON.stringify(stream)+'\n']){
  assert.equal(interruptedSessionId('codex',s),null);
 }
 const mixed={type:'text',sessionID:'ses_a',part:{sessionID:'ses_b',text:'answer',messageID:'msg_a'}};
 assert.equal(interruptedSessionId('opencode',lines([mixed])+'\n'),null);
 const op=read('opencode',lines([mixed,{type:'step_finish',sessionID:'ses_a',part:{reason:'stop',messageID:'msg_a'}}]),'',0);
 assert.equal(op.ok,false);
});
test('A stopped native fixture keeps its started ID but never certifies output or charges reported cost',{skip:process.platform==='win32'},async t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'agora-rc2-cancel-'));const exe=path.join(tmp,'codex');const marker=path.join(tmp,'ready');
 const old=process.env.AGORA_CODEX_EXE;t.after(()=>{if(old===undefined)delete process.env.AGORA_CODEX_EXE;else process.env.AGORA_CODEX_EXE=old;fs.rmSync(tmp,{recursive:true,force:true});});
 fs.writeFileSync(exe,'#!/usr/bin/env node\nconst fs=require("fs");process.stdout.write('+JSON.stringify(JSON.stringify(stream)+'\n')+',()=>fs.writeFileSync("ready","1"));setInterval(()=>{},1000);',{mode:0o700});
 process.env.AGORA_CODEX_EXE=exe;const owner='rc2-cancel-fixture';
 const p=adapters.codex.run({owner,cwd:tmp,prompt:'fixture',role:'verifier',timeoutMs:5000});
 try{for(let i=0;i<200&&!fs.existsSync(marker);i++)await delay(10);assert.ok(fs.existsSync(marker));await delay(40);}
 finally{cancelAllActive('test interruption',owner);}
 const r=await p;assert.equal(r.ok,false);assert.equal(r.cancelled,true);assert.equal(r.outcomeUnknown,true);
 assert.equal(r.sessionId,stream.thread_id);assert.equal(r.completionEvidence,'interrupted-session-start-only');assert.equal(r.text,'');assert.equal(r.costKnown,false);
});
