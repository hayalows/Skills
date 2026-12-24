import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import test from 'node:test';
import {saveCheckpoint,loadCheckpointForRun,loadCheckpointDiagnostic,statePath,StateCorruptError} from './checkpoint.mjs';

const failure=code=>Object.assign(Error('injected '+code),{code});
function sandbox(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-checkpoint-sharing-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return dir;
}
const first=()=>({schema:3,signature:'test',rev:1,sessionCount:1,spentUsd:.005,observationRevision:1});
const next=()=>({...first(),rev:2,spentUsd:.10,observationRevision:2});
const watermark=dir=>path.join(path.dirname(statePath(dir)),'dispatch-watermark.json');

test('transient checkpoint sharing failures retry the same source and atomic replacement',t=>{
 const dir=sandbox(t),sp=statePath(dir);
 saveCheckpoint(dir,first());
 const original=fs.readFileSync(sp,'utf8'),rename=fs.renameSync,unlink=fs.unlinkSync;
 const codes=['EPERM','EACCES','EBUSY'];let attempts=0,source=null,sourceBytes=null;
 const r=t.mock.method(fs,'renameSync',(from,to)=>{
  if(to===sp){
   assert.equal(fs.readFileSync(to,'utf8'),original,'old destination remains intact until replacement');
   source??=from;sourceBytes??=fs.readFileSync(from,'utf8');
   assert.equal(from,source);assert.equal(fs.readFileSync(from,'utf8'),sourceBytes);
   if(attempts<codes.length)throw failure(codes[attempts++]);
   attempts++;
  }
  return rename(from,to);
 });
 const u=t.mock.method(fs,'unlinkSync',f=>{assert.notEqual(f,sp);return unlink(f);});
 try{saveCheckpoint(dir,next());assert.equal(attempts,4);}finally{r.mock.restore();u.mock.restore();}
 assert.equal(loadCheckpointForRun(dir).observationRevision,2);
 assert.equal(loadCheckpointForRun(dir).spentUsd,.10);
 assert.equal(fs.existsSync(source),false);
});

test('permanent state replacement denial cannot restore a stale evidence/cost floor',t=>{
 const dir=sandbox(t),sp=statePath(dir);saveCheckpoint(dir,first());
 const body=fs.readFileSync(sp,'utf8'),rename=fs.renameSync,err=failure('EPERM');
 let attempts=0,source;
 const r=t.mock.method(fs,'renameSync',(from,to)=>{
  if(to!==sp)return rename(from,to);
  attempts++;source??=from;assert.equal(from,source);assert.equal(fs.readFileSync(to,'utf8'),body);
  throw err;
 });
 try{assert.throws(()=>saveCheckpoint(dir,next()),e=>e===err);}finally{r.mock.restore();}
 assert.ok(attempts>=2&&attempts<=30,'persistent sharing error has a bounded retry count');
 assert.equal(fs.readFileSync(sp,'utf8'),body);
 assert.equal(fs.existsSync(source),false,'failed primary temp cleaned without touching the destination');
 assert.equal(JSON.parse(fs.readFileSync(watermark(dir),'utf8')).record.costFloorUsd,.10);
 const diag=loadCheckpointDiagnostic(dir);assert.equal(diag.source,'backup');assert.equal(diag.executionSafe,false);assert.equal(diag.state.spentUsd,.005);
 assert.throws(()=>loadCheckpointForRun(dir),StateCorruptError);
 assert.throws(()=>saveCheckpoint(dir,diag.state),StateCorruptError);
});

test('failed watermark rename retains its fsynced evidence and refuses older primary',t=>{
 const dir=sandbox(t);saveCheckpoint(dir,first());const wp=watermark(dir),rename=fs.renameSync;
 const err=failure('EACCES');let source;
 const r=t.mock.method(fs,'renameSync',(from,to)=>{
  if(to!==wp)return rename(from,to);
  source??=from;assert.equal(source,from);throw err;
 });
 try{assert.throws(()=>saveCheckpoint(dir,next()),e=>e===err);}finally{r.mock.restore();}
 assert.equal(JSON.parse(fs.readFileSync(wp,'utf8')).record.costFloorUsd,.005);
 assert.equal(JSON.parse(fs.readFileSync(source,'utf8')).record.costFloorUsd,.10);
 const diag=loadCheckpointDiagnostic(dir);assert.equal(diag.source,'primary');assert.equal(diag.executionSafe,false);
 assert.throws(()=>loadCheckpointForRun(dir),StateCorruptError);
});

test('covered pending watermark is not a new dispatch; incomplete or orphan evidence still fails closed',t=>{
 const dir=sandbox(t),orphan=sandbox(t);saveCheckpoint(dir,first());
 const wp=watermark(dir),pending=wp+'.tmp-old';fs.copyFileSync(wp,pending);
 assert.equal(loadCheckpointForRun(dir).sessionCount,1);
 saveCheckpoint(dir,{...first(),rev:2});
 assert.equal(loadCheckpointDiagnostic(dir).executionSafe,true);
 fs.writeFileSync(pending,'partial');assert.equal(loadCheckpointDiagnostic(dir).executionSafe,false);
 assert.throws(()=>loadCheckpointForRun(dir),StateCorruptError);
 fs.mkdirSync(path.dirname(watermark(orphan)));
 fs.writeFileSync(watermark(orphan)+'.tmp-first','interrupted');
 assert.throws(()=>loadCheckpointForRun(orphan),StateCorruptError);
});

test('ordinary I/O failure is not retried or disguised by failure to clean its temp',t=>{
 const dir=sandbox(t),sp=statePath(dir);saveCheckpoint(dir,{rev:1});
 const original=fs.readFileSync(sp,'utf8'),err=failure('EIO');let attempts=0;
 const r=t.mock.method(fs,'renameSync',()=>{attempts++;throw err;});
 const u=t.mock.method(fs,'unlinkSync',()=>{throw failure('EPERM');});
 try{assert.throws(()=>saveCheckpoint(dir,{rev:2}),e=>e===err);}finally{r.mock.restore();u.mock.restore();}
 assert.equal(attempts,1);assert.equal(fs.readFileSync(sp,'utf8'),original);
});
