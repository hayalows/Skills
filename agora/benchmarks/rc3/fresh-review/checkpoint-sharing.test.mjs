// Independent injected sharing failures and billing-recovery test. No provider call.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=process.env.AGORA_AUDIT_ROOT||fileURLToPath(new URL('../../../../',import.meta.url));
const mod=name=>import(pathToFileURL(path.join(root,'lab/agent-intelligence/agora-persistent',name)).href);
const {saveCheckpoint,statePath,loadCheckpointForRun,loadCheckpointDiagnostic,writeOwner,touchFlag}=await mod('checkpoint.mjs');
const {runController}=await mod('controller.mjs');
const {adapters}=await mod('adapters.mjs');
const err=(code)=>Object.assign(Error('injected sharing fault '+code),{code});
const sandbox=t=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'agora-sharing-audit-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;};

test('transient locks on every checkpoint destination retry the same atomic rename without unlinking destination',t=>{
 const dir=sandbox(t),sp=statePath(dir),d=path.dirname(sp);
 const first={schema:3,signature:'q',sessionCount:1,spentUsd:.005,observationRevision:1};
 saveCheckpoint(dir,first);writeOwner(dir,{pid:42,other:'first'});touchFlag(dir,'TEST-FLAG');
 const targets=[sp,sp+'.sha256',sp+'.bak',sp+'.bak.sha256',path.join(d,'dispatch-watermark.json'),path.join(d,'owner.json'),path.join(d,'TEST-FLAG')];
 const rename=fs.renameSync,unlink=fs.unlinkSync,tries=new Map();
 const m=t.mock.method(fs,'renameSync',(src,dst)=>{
   if(!targets.includes(dst))return rename(src,dst);
   const prior=tries.get(dst),count=(prior?.count??0)+1;
   if(prior)assert.equal(src,prior.src,'retry changed its atomic temp file');
   tries.set(dst,{count,src});
   if(count<=3)throw err(['EPERM','EACCES','EBUSY'][count-1]);
   return rename(src,dst);
 });
 const u=t.mock.method(fs,'unlinkSync',f=>{assert.ok(!targets.includes(f),'checkpoint destination must never be removed');return unlink(f);});
 try{
   saveCheckpoint(dir,{...first,spentUsd:.1,observationRevision:2});
   writeOwner(dir,{pid:43,other:'second'});touchFlag(dir,'TEST-FLAG');
   assert.equal(loadCheckpointForRun(dir).spentUsd,.1);
   assert.equal(loadCheckpointForRun(dir).observationRevision,2);
   assert.deepEqual(new Set(tries.keys()),new Set(targets));
   for(const attempt of tries.values())assert.equal(attempt.count,4);
 }finally{m.mock.restore();u.mock.restore();}
});

test('unrelated EIO from atomic replace is not retried or hidden by temp cleanup',t=>{
 const dir=sandbox(t);saveCheckpoint(dir,{rev:1});
 let attempts=0;
 const r=t.mock.method(fs,'renameSync',()=>{attempts++;throw err('EIO');});
 const u=t.mock.method(fs,'unlinkSync',()=>{throw err('EPERM');});
 try{assert.throws(()=>saveCheckpoint(dir,{rev:2}),e=>e.code==='EIO');assert.equal(attempts,1);}
 finally{r.mock.restore();u.mock.restore();}
 assert.equal(fs.readFileSync(statePath(dir),'utf8').includes('"rev": 1'),true);
});

for(const name of ['state.json','state.json.sha256','state.json.bak','state.json.bak.sha256','dispatch-watermark.json'])test('permanent '+name+' replacement denial cannot restart the paid run on an older charge floor',async t=>{
 const dir=sandbox(t),target=path.join(path.dirname(statePath(dir)),name);
 fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify({objective:'Record 42 with synthetic controlled adapter',platform:'external',allowedPlatforms:['external'],verification:{mode:'independent',protectedFiles:[],interruptPolicy:'retry-repeatable'},limits:{maxSessions:4,maxCycles:2,maxAttemptsPerNode:2,budgetUsd:.01},criteria:[{id:'answer',description:'Record 42',artifacts:['answer.txt'],check:[process.execPath,'-e',"require('fs').readFileSync('answer.txt','utf8')==='42'||process.exit(1)"]}]}));
 let calls=0;
 const a=t.mock.method(adapters.external,'run',async ctx=>{
   ++calls;
   if(calls>1)assert.fail('replacement failure must not authorize a fresh model dispatch');
   const rename=fs.renameSync;
   const injected=t.mock.method(fs,'renameSync',(src,dst)=>{if(dst===target)throw err('EPERM');return rename(src,dst);});
   try{ctx.onObservation({observationStatus:'observed',sessionId:'known-paid-session',observedCostLowerBoundUsd:.1});}
   finally{injected.mock.restore();}
   return {ok:false,costKnown:false,error:'unexpected'};
 });
 try{
   await assert.rejects(runController(dir),e=>e.code==='EPERM');
   try{assert.equal(loadCheckpointDiagnostic(dir).executionSafe,false,'diagnostic must reject stale recovery after bill observation');}
   catch(e){if(e.code!=='STATE_CORRUPT')throw e;}
   await assert.rejects(runController(dir),e=>e.code==='STATE_CORRUPT');
   assert.equal(calls,1);
 }finally{a.mock.restore();}
});
