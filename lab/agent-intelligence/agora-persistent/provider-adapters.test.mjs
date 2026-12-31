import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { parseWorkerOutput as read, confirmOpenCodeExport } from './provider-output.mjs';
import { adapters, workerInvocation, MAX_PROVIDER_BYTES, activeCount, cancelAllActive } from './adapters.mjs';
const jsonl=xs=>xs.map(x=>JSON.stringify(x)).join('\n');
const parse=(p,x,code=0)=>read(p,Array.isArray(x)?jsonl(x):JSON.stringify(x),'',code);
const codex=[{type:'thread.started',thread_id:'thread-a'},{type:'turn.started'},{type:'item.completed',item:{type:'agent_message',text:'done'}},{type:'turn.completed'}];
test('Codex complete, identified turn only; no hidden/transient item text or invented costs',()=>{
  const r=parse('codex',[codex[0],codex[1],{type:'item.completed',item:{type:'reasoning',text:'not for user'}},...codex.slice(2)]);
  assert.equal(r.ok,true);assert.equal(r.outcomeUnknown,false);assert.equal(r.text,'done');assert.equal(r.sessionId,'thread-a');assert.equal(r.providerReportedModel,null);assert.equal(r.costKnown,false);
  for(const cases of [[],codex.slice(0,1),codex.slice(0,3),codex.slice(1),[...codex,{type:'turn.started'}],[...codex,{type:'turn.failed'}],[...codex,{type:'thread.started',thread_id:'another'}]])
    assert.equal(parse('codex',cases).ok,false);
  assert.equal(read('codex',jsonl(codex)+'\n{','',0).outcomeUnknown,true);
  assert.equal(parse('codex',codex.slice(0,3)).outcomeUnknown,true);
  assert.equal(read('codex','','ordinary client error',1).outcomeUnknown,true);
  assert.equal(parse('codex',codex,1).ok,false);
});
test('Codex terminal model rejection, after recovering from a nonterminal connection warning',()=>{
  assert.equal(parse('codex',[codex[0],{type:'error',message:'reconnecting ...'},...codex.slice(1)]).ok,true);
  const r=parse('codex',[{type:'turn.failed',error:{message:JSON.stringify({error:{code:'model_not_found',message:'model rejected'}})}}],1);
  assert.equal(r.terminal,true);assert.equal(r.outcomeUnknown,false);assert.match(r.error,/model rejected/);
  const after=parse('codex',[...codex.slice(0,3),{type:'turn.failed',error:{code:'model_not_found',message:'unexpected model rejection'}}],1);
  assert.equal(after.terminal,true);assert.equal(after.outcomeUnknown,true);
});
test('OpenCode identified stopped turn, distinct step costs, complete final message',()=>{
  const a={type:'step_start',sessionID:'s1'};
  const b={type:'text',sessionID:'s1',part:{type:'text',text:'done',messageID:'m1'}};
  const end={type:'step_finish',sessionID:'s1',part:{id:'p1',reason:'stop',cost:.1,messageID:'m1'}};
  const r=parse('opencode',[a,b,end,end]);assert.equal(r.ok,true);assert.equal(r.costUsd,.1);assert.equal(r.text,'done');
  for(const xs of [[a,b],[a,b,{...end,part:{...end.part,reason:'length'}}],[a,b,{...end,sessionID:'other'}],[a,b,end,a],[a,b,end,{type:'error',error:{message:'not available'}}]])
    assert.equal(parse('opencode',xs).ok,false);
  assert.equal(parse('opencode',[a,b,{...end,part:{...end.part,cost:undefined}}]).costKnown,false);
  assert.equal(parse('opencode',[a,{...a},b,end]).costKnown,false);
});
test('Claude requires successful result envelope, real session, and text',()=>{
  const o={type:'result',subtype:'success',is_error:false,session_id:'s1',result:'done',total_cost_usd:0};
  assert.equal(parse('claude',o).ok,true); assert.equal(parse('claude',o).costUsd,0);
  for(const e of [{},{...o,session_id:''},{...o,is_error:true},{...o,result:''},{...o,subtype:'error_during_execution'}])assert.equal(parse('claude',e).ok,false);
});
test('Gemini requires init, assistant text and successful result; errors and IDs checked',()=>{
  const set=[{type:'init',session_id:'g1',model:'example'},{type:'message',role:'assistant',content:'done'},{type:'result',status:'success'}];
  const r=parse('gemini',set); assert.equal(r.ok,true);assert.equal(r.providerReportedModel,'example');
  for(const a of [set.slice(1),set.slice(0,-1),[...set,{type:'error',severity:'error'}],[set[0],set[2]],[...set,{type:'result',status:'error'}]])assert.equal(parse('gemini',a).ok,false);
});
test('External logical evidence is explicit; unknown is not zero',()=>{
  assert.equal(parse('external',{ok:true}).ok,false);
  const r=parse('external',{ok:true,sessionId:'host-run',observedModel:'actual',observedEffort:'ultra',costUsd:null,text:'ok'});
  assert.equal(r.ok,true);assert.equal(r.costKnown,false);assert.equal(r.providerReportedModel,'actual');assert.equal(r.providerReportedEffort,'ultra');
  assert.equal(parse('external',{ok:true,sessionId:'x',costUsd:-10}).ok,false);
  assert.equal(parse('external',{ok:false,error:'never started',outcomeUnknown:false}).outcomeUnknown,false);
  assert.equal(parse('external',{ok:false,error:'network interrupted'}).outcomeUnknown,true);
  assert.equal(parse('external',{ok:false,outcomeUnknown:false}).outcomeUnknown,true);
  assert.equal(parse('external',{ok:true,sessionId:'x',costUsd:-10}).outcomeUnknown,true);
});
test('Pinned native invocations preserve operator settings; verify is not write mode',()=>{
  const t={prompt:'Track my independent work',title:'Test',role:'verifier',effort:'ultra',model:'m'};
  const c=workerInvocation('codex',t);assert.ok(c.args.includes('read-only'));assert.ok(c.args.includes('model_reasoning_effort="ultra"'));assert.equal(c.input,t.prompt);
  assert.ok(workerInvocation('codex',{...t,role:'worker'}).args.includes('workspace-write'));
  const o=workerInvocation('opencode',t);assert.ok(o.args.includes('m#ultra'));assert.ok(o.args.includes('plan'));assert.ok(!o.args.includes('--auto'));assert.ok(!o.args.includes(t.prompt));
  assert.ok(workerInvocation('claude',t).args.includes('Read,Glob,Grep'));assert.throws(()=>workerInvocation('gemini',t),/not verified/);
  assert.throws(()=>workerInvocation('opencode',{...t,model:null}),/pinned/);
  assert.throws(()=>workerInvocation('codex',{...t,effort:'high\nbad'}),/Invalid/);
  const m=JSON.parse(workerInvocation('external',t).input);assert.equal(m.role,'verifier');assert.equal(m.readOnly,true);
});
function setup(t,source){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-provider-test-'));
  const exe=path.join(dir,'worker');fs.writeFileSync(exe,'#!/usr/bin/env node\n'+source,{mode:0o700});
  const old=process.env.AGORA_WORKER;process.env.AGORA_WORKER=exe;
  t.after(()=>{if(old===undefined)delete process.env.AGORA_WORKER;else process.env.AGORA_WORKER=old;fs.rmSync(dir,{recursive:true,force:true});});
  return {cwd:dir,prompt:'Test contract',owner:'owner-a',timeoutMs:2000};
}
test('Partial output, launch failure and over-limit output cannot become successes',{skip:process.platform==='win32'},async t=>{
  const base=setup(t,"process.stdin.resume();process.stdout.write(Buffer.alloc("+String(MAX_PROVIDER_BYTES+200)+",32));");
  const r=await adapters.external.run(base);assert.equal(r.ok,false);assert.equal(r.outcomeUnknown,true);assert.match(r.error,/4 MiB/);assert.equal(activeCount(),0);
  process.env.AGORA_WORKER='missing';const missing=await adapters.external.run(base);assert.equal(missing.terminal,true);assert.equal(missing.outcomeUnknown,false);
});
test('Scoped STOP cancels only its owner; timeout waits for closure',{skip:process.platform==='win32'},async t=>{
  const base=setup(t,"process.stdin.resume();setInterval(()=>{},100);");
  const p=adapters.external.run({...base,owner:'a'});const q=adapters.external.run({...base,owner:'b',timeoutMs:200});
  assert.equal(cancelAllActive('test stop','a'),1);
  const [a,b]=await Promise.all([p,q]);assert.equal(a.cancelled,true);assert.equal(a.outcomeUnknown,true);assert.equal(b.cancelled,false);assert.equal(b.timedOut,true);assert.equal(b.outcomeUnknown,true);assert.equal(activeCount(),0);
});
test('Goal deadline pulse is a timeout, never an operator-requested replay',{skip:process.platform==='win32'},async t=>{
  const base=setup(t,"process.stdin.resume();setInterval(()=>{},100);");
  const p=adapters.external.run({...base,owner:'deadline-owner',timeoutMs:5000});
  assert.equal(cancelAllActive('goal-deadline','deadline-owner'),1);
  const r=await p;
  assert.equal(r.ok,false);assert.equal(r.timedOut,true);assert.equal(r.cancelled,false);
  assert.equal(r.outcomeUnknown,true);assert.equal(r.timeoutTransport.writerFence,'unproven');
  assert.equal(activeCount(),0);
});
test('External subprocess receives literal task, complete separated receipt, and recursion marker',{skip:process.platform==='win32'},async t=>{
  const base=setup(t,"const fs=require('fs'),r=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify({ok:true,sessionId:'h-real',text:JSON.stringify({r,mark:process.env.AGORA_WORKER_CONTEXT}),costUsd:null}));");
  const a=await adapters.external.run({...base,model:'x',effort:'ultra',role:'verifier'});assert.equal(a.ok,true);
  const {r,mark}=JSON.parse(a.text);assert.equal(r.cwd,base.cwd);assert.equal(r.readOnly,true);assert.equal(r.model,'x');assert.equal(mark,'1');assert.equal(a.requestedEffort,'ultra');
});


test('OpenCode missing finish: only the exact final assistant message of the same stopped session can confirm it',()=>{
  const sessionID='ses_demo0001', id='msg_hello1', msg={type:'text',sessionID,part:{type:'text',text:'my final answer',messageID:id}};
  const known=parse('opencode',[msg]);assert.equal(known.ok,false);assert.equal(known.outcomeUnknown,true);assert.equal(known.incompleteNative.messageId,id);
  const final={type:'assistant',id,finish:'stop',model:{providerID:'meta',id:'example',variant:'high'},content:[{type:'text',text:'[redacted]'}],cost:0.02};
  const data={info:{id:sessionID},messages:[{type:'user',id:'msg_1'},final]};
  const r=confirmOpenCodeExport(known,JSON.stringify(data),0);assert.equal(r.ok,true);assert.equal(r.outcomeUnknown,false);assert.equal(r.text,'my final answer');
  assert.equal(r.providerReportedModel,'meta/example');assert.equal(r.providerReportedEffort,'high');assert.equal(r.costUsd,.02);
  for(const obj of [{...data,info:{id:'wrong'}},{...data,messages:[{...final,id:'mismatch'}]},{...data,messages:[{...final,finish:'length'}]},{...data,messages:[final,{type:'user',id:'u'}]},{...data,messages:[{...final,content:[]}]}]){
    const rejected=confirmOpenCodeExport(known,JSON.stringify(obj),0);assert.equal(rejected.ok,false);assert.equal(rejected.outcomeUnknown,true);
  }
});
test('OpenCode integration: one generation then one sanitized readback; no second charge or leaked body',{skip:process.platform==='win32'},async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-opencode-test-'));
  const exe=path.join(dir,'opencode');const old=process.env.AGORA_OPENCODE_EXE;process.env.AGORA_OPENCODE_EXE=exe;
  t.after(()=>{if(old==null)delete process.env.AGORA_OPENCODE_EXE;else process.env.AGORA_OPENCODE_EXE=old;fs.rmSync(dir,{recursive:true,force:true});});
  const id='ses_fresh001',m='msg_new001';
  const js="const fs=require('fs');const args=process.argv.slice(2);fs.appendFileSync('calls',JSON.stringify(args)+'\\n');"+
   "if(args[0]==='run'){if(!fs.readFileSync(0,'utf8').includes('my prompt'))process.exit(2);"+
   "console.log(JSON.stringify({type:'text',sessionID:'"+id+"',part:{text:'my answer',messageID:'"+m+"'}}));}"+
   "else if(JSON.stringify(args)===JSON.stringify(['session','export','"+id+"','--sanitize'])) console.log(JSON.stringify({info:{id:'"+id+"'},messages:[{type:'assistant',id:'"+m+"',finish:'stop',content:[{type:'text',text:'[redacted]'}],cost:0}]}));else process.exit(3);";
  fs.writeFileSync(exe,'#!/usr/bin/env node\n'+js,{mode:0o700});
  const result=await adapters.opencode.run({owner:'o',cwd:dir,prompt:'my prompt',timeoutMs:2000});
  assert.equal(result.ok,true);assert.equal(result.completionEvidence,'sanitized-session-export');assert.equal(result.text,'my answer');
  const calls=fs.readFileSync(path.join(dir,'calls'),'utf8').trim().split('\n').map(s=>JSON.parse(s));
  assert.deepEqual(calls.map(x=>x[0]),['run','session']);assert.ok(calls[1].includes('--sanitize'));
});



test('Actual launch versus failed spawn versus malformed response distinguish uncertainty',{skip:process.platform==='win32'},async t=>{
  const base=setup(t,"process.stdin.resume();process.stdout.write('{');");
  const exe=process.env.AGORA_WORKER;
  const partial=await adapters.external.run({...base,role:'worker'});
  assert.equal(partial.ok,false);assert.equal(partial.outcomeUnknown,true);
  fs.writeFileSync(exe,'#!/missing/interpreter\n',{mode:0o700});
  const never=await adapters.external.run(base);assert.equal(never.ok,false);assert.equal(never.outcomeUnknown,false);
  fs.writeFileSync(exe,'#!/usr/bin/env node\nprocess.stdin.resume();process.exit(9);',{mode:0o700});
  const failed=await adapters.external.run(base);assert.equal(failed.ok,false);assert.equal(failed.outcomeUnknown,true);
});
