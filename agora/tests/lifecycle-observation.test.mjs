import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process'; import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url'; import {setTimeout as sleep} from 'node:timers/promises';
const cli=process.env.AGORA_CLI_TEST||fileURLToPath(new URL('../scripts/agora.mjs',import.meta.url));
const worker=String.raw`#!/usr/bin/env node
const fs=require('node:fs'),q=JSON.parse(fs.readFileSync(0,'utf8'));
fs.appendFileSync(process.env.CASE_LOG,q.role+'\n');
if(process.env.CASE_WAIT==='1'){setTimeout(()=>process.exit(0),1800);return;}
let text='Produced the local fixture';
if(q.role==='verifier'){
 const binding=JSON.parse(q.prompt.split('\n').find(x=>x.startsWith('Review binding: ')).slice(16));
 text=JSON.stringify({...binding,verdict:'pass',reason:'Verified local integer.'});
}else fs.writeFileSync('output.txt','42');
console.log(JSON.stringify({ok:true,sessionId:'synthetic-'+q.role+'-'+process.pid,costUsd:0,text}));
`;
const stateName='.agora/state.json';
function snapshot(dir){
 const result={};
 function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  const f=path.join(d,e.name),n=path.relative(dir,f);
  if(e.isDirectory()){result[n+'/']='directory';walk(f);}else if(e.isSymbolicLink())result[n]='link:'+fs.readlinkSync(f);
  else result[n]=createHash('sha256').update(fs.readFileSync(f)).digest('hex');
 }}
 walk(dir);return result;
}
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-lifecycle-public-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const p=(s)=>path.join(dir,s),log=p('calls.log'),host=p('worker.cjs');
 fs.writeFileSync(host,worker,{mode:0o700});
 fs.writeFileSync(p('check.cjs'),"const fs=require('node:fs');fs.appendFileSync('checks.log','check\\n');process.exit(fs.readFileSync('output.txt','utf8')==='42'?0:1);");
 const spec={objective:'Synthetic lifecycle fixture',platform:'external',allowedPlatforms:['external'],verification:{mode:'independent',protectedFiles:['check.cjs']},limits:{maxSessions:4,maxCycles:2,maxAttemptsPerNode:2,budgetUsd:1,estCostPerAgent:.005,windowSec:60},criteria:[{id:'goal',description:'Produce 42',artifacts:['output.txt'],check:[process.execPath,'check.cjs']}]};
 const env={...process.env,AGORA_WORKER:host,CASE_LOG:log};delete env.AGORA_WORKER_CONTEXT;
 const write=s=>fs.writeFileSync(p('agora.json'),typeof s==='string'?s:JSON.stringify(s));
 write(spec);
 function call(...args){const q=spawnSync(process.execPath,[cli,...args],{cwd:dir,env,encoding:'utf8',timeout:20000});assert.ifError(q.error);let value;try{value=JSON.parse(q.stdout)}catch{}return {...q,value,raw:q.stdout+q.stderr};}
 function runAsync(wait){const c=spawn(process.execPath,[cli,'start',dir,'--json'],{cwd:dir,env:{...env,CASE_WAIT:wait?'1':'0'},stdio:'ignore'});const exit=new Promise(resolve=>c.once('close',resolve));t.after(async()=>{if(c.exitCode===null&&c.signalCode===null)c.kill('SIGKILL');await exit;});return {c,exit};}
 function calls(){return fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n').filter(Boolean):[];}
 return {dir,p,spec,write,call,runAsync,calls};
}
const invalid=[
 ['malformed JSON',()=>'{oops'],
 ['blank objective',x=>({...x,objective:''})],
 ['unknown review mode',x=>({...x,verification:{...x.verification,mode:'unrecognized'}})],
 ['bad maxSessions',x=>({...x,limits:{...x.limits,maxSessions:0}})],
 ['missing protected file',x=>({...x,verification:{...x.verification,protectedFiles:['check.cjs','missing-input.txt']}})],
 ['conflicting artifact ownership',x=>({...x,criteria:[...x.criteria,{...x.criteria[0],id:'sibling',artifacts:['OUTPUT.txt']} ]})],
 ['invalid ancestor authority',x=>({...x,verification:{...x.verification,interruptPolicy:'retry-repeatable',ancestorReopen:[{source:'goal',owner:'goal',artifact:'output.txt',maxReopens:1}]}})],
];
for(const [name,bad] of invalid)test('invalid true-cold plan rejected without metadata/check/dispatch: '+name,t=>{
 const x=fixture(t);x.write(bad(x.spec));const before=snapshot(x.dir),r=x.call('start',x.dir,'--json');
 assert.notEqual(r.status,0,r.raw); assert.deepEqual(snapshot(x.dir),before);assert.equal(fs.existsSync(x.p('.agora')),false);assert.deepEqual(x.calls(),[]);
 x.write(x.spec);const corrected=snapshot(x.dir);for(const op of ['status','report','inspect']){
  const p=x.call(op,x.dir,'--json');assert.equal(p.status,0,p.raw);assert.equal(p.value?.status,'planned');assert.equal(p.value.verification.verified,false);assert.equal(p.value.sessionCount,0);
 }assert.deepEqual(snapshot(x.dir),corrected);
});
for(const file of [null,'STOP','state.json.sha256','dispatch-watermark.json.tmp-test','unrecognized'])test('existing control directory is never relabeled planned: '+String(file),t=>{
 const x=fixture(t);fs.mkdirSync(x.p('.agora'));if(file)fs.writeFileSync(x.p('.agora/'+file),'fixture');const before=snapshot(x.dir);
 for(const op of ['status','report','inspect']){const p=x.call(op,x.dir,'--json');assert.notEqual(p.status,0,p.raw);assert.notEqual(p.value?.status,'planned',p.raw);}
 assert.deepEqual(snapshot(x.dir),before);assert.deepEqual(x.calls(),[]);
});
test('dangling control directory symlink is not absent', {skip:process.platform==='win32'},t=>{
 const x=fixture(t);fs.symlinkSync(x.p('not-present'),x.p('.agora'),'dir');const before=snapshot(x.dir);
 for(const op of ['status','report','inspect','start']){let p=x.call(op,x.dir,'--json');assert.notEqual(p.status,0,p.raw);assert.notEqual(p.value?.status,'planned',p.raw);}
 assert.deepEqual(snapshot(x.dir),before);assert.deepEqual(x.calls(),[]);
});
async function waitFor(x,predicate){
 for(let i=0;i<300;i++){try{const s=JSON.parse(fs.readFileSync(x.p(stateName),'utf8'));if(predicate(s))return s;}catch{}await sleep(20);}
 throw Error('fixture did not reach expected durable checkpoint');
}
function observation(x,status){
 const before=snapshot(x.dir),state=JSON.parse(fs.readFileSync(x.p(stateName),'utf8'));
 for(const op of ['status','report','inspect']){
  const r=x.call(op,x.dir,'--json');assert.equal(r.status,0,r.raw);const z=r.value,o=z.controllerObservation;
  assert.equal(z.status,state.status);assert.equal(o?.checkpointStatus,state.status);
  assert.equal(o?.ownerRecord,'recorded');assert.equal(o?.localPidProbe,status);
  assert.ok(Number.isInteger(o?.checkpointAgeMs)&&o.checkpointAgeMs>=0);
  assert.equal(z.sessionCount,state.sessionCount);assert.equal(z.reservedUsd,state.reservedUsd);
  assert.equal(z.spentUsd,state.spentUsd);assert.equal(z.dispatches.length,state.ledger.length);
 }assert.deepEqual(snapshot(x.dir),before);
}
test('observed active local PID is visibility only; killed pause is historical and flag preserved',{skip:process.platform==='win32'},async t=>{
 const x=fixture(t);fs.mkdirSync(x.p('.agora'));fs.writeFileSync(x.p('.agora/PAUSE'),'pause fixture');
 const {c,exit}=x.runAsync(false);await waitFor(x,s=>s.status==='paused');
 observation(x,'found-on-this-host');c.kill('SIGKILL');await exit;
 observation(x,'not-found-on-this-host');assert.equal(x.calls().length,0);assert.ok(fs.existsSync(x.p('.agora/PAUSE')));
});
test('SIGKILL after reserved synthetic producer: reads preserve unknown, resume never replays',{skip:process.platform==='win32'},async t=>{
 const x=fixture(t),{c,exit}=x.runAsync(true);
 await waitFor(x,s=>s.inFlight&&s.sessionCount===1&&x.calls().length===1);
 c.kill('SIGKILL');await exit;
 observation(x,'not-found-on-this-host');
 const report=x.call('report',x.dir,'--json').value;
 assert.equal(report.dispatches[0].sessionIdStatus,'unobserved');
 assert.equal(report.dispatches[0].adapterOutcome,'reserved');
 const result=x.call('resume',x.dir,'--json');
 assert.notEqual(result.value?.status,'complete',result.raw);assert.equal(x.calls().length,1);assert.equal(result.value?.sessionCount,1);
});
