import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import * as L from './sqlite-ledger.mjs';
import {bytes} from './protocol.mjs';
import {classifyWindowsAclSampleResult,sampleWindowsOwnerPrivateBatch,boundedElapsedMs} from './windows-owner-private.mjs';

const positive={status:0,signal:null,stdout:'OWNER_PRIVATE_NTFS_READBACK',stderr:''};
const secret='C:\\Private\\Secret S-1-5-21 001';
test('strict positive sentinel remains exact; helper failures reveal only finite enum, never exception or output',()=>{
 assert.equal(classifyWindowsAclSampleResult(positive),'PASS');
 for(const r of [{...positive,error:{code:'ENOBUFS',message:secret}},
  {...positive,stderr:secret},{...positive,stdout:positive.stdout+'\n'},
  {...positive,status:1},{...positive,signal:'SIGTERM'}])assert.notEqual(classifyWindowsAclSampleResult(r),'PASS');
 assert.equal(classifyWindowsAclSampleResult({...positive,error:{code:'ETIMEDOUT',message:secret}}),'HELPER_TIMEOUT');
 assert.equal(classifyWindowsAclSampleResult({...positive,error:{code:secret,stack:secret}}),'HELPER_START_OR_IO_FAILURE');
 assert.equal(classifyWindowsAclSampleResult({...positive,signal:'SIGTERM'}),'HELPER_INTERRUPTED');
 for(const stage of ['REQUEST','IDENTITY','ROOT_METADATA','ROOT_VOLUME','ROOT_ACL','MEMBER_METADATA','MEMBER_ACL'])
  assert.equal(classifyWindowsAclSampleResult({...positive,status:1,stdout:'HOLD:'+stage}),'HELPER_'+stage);
 for(const r of [{...positive,status:1,stdout:'HOLD:'+secret},
  {...positive,status:0,stdout:'HOLD:ROOT_ACL'},{...positive,status:1,stdout:'HOLD:ROOT_ACL',stderr:secret}])
  assert.equal(classifyWindowsAclSampleResult(r),'HELPER_UNCONFIRMED');
});
test('non-Windows no spawn or authority, bounded monotonic diagnostic arithmetic',()=>{
 if(process.platform!=='win32'){const r=sampleWindowsOwnerPrivateBatch([]);assert.equal(r.cause,'UNSUPPORTED_PLATFORM');assert.equal(r.samples,0);assert(Number.isSafeInteger(r.elapsedMs)&&r.elapsedMs>=0);}
 assert.equal(boundedElapsedMs(process.hrtime.bigint()+5000000000n),0);
 assert.equal(boundedElapsedMs(process.hrtime.bigint()-99999999999999999999n),4294967295);
});
const A='PUBLIC_DIAGNOSTIC';
function fixture(){
 const outer=fs.mkdtempSync(path.join(os.tmpdir(),'agora-acquire-diagnostic-')),root=path.join(outer,'private-run');fs.mkdirSync(root,{mode:0o700});
 const plan={schema:'agora-native-app-owner-cooperative-plan-v1',sourceScope:'owner-recorded-cooperative-app-tool-v1',goal:'PUBLIC ROLE FREE local diagnostic',parentContext:A,requested:{provider:'mock',model:'mock',variant:null},width:1,maxRoles:2,maxAttemptsPerRole:1,maxFollowups:0,deadlineMs:300000,inputs:[],criteria:[{id:'A',description:'public',inputs:[],dependsOn:[],artifacts:[{id:'OUT',maxBytes:256}],assertions:[{id:'VALUE',expr:['eq',['output','OUT',[]],['literal',42]]}]}]};
 const o=L.initializeOwnerCooperative(root,bytes(plan)),ctx=L.publicContext(o),w=L.acquire(o,'writer');assert.equal(w.status,'ACQUIRED');assert.equal(L.nativeFailureDiagnostic(w),null);
 assert.equal(L.stageEvent(o,w.capability,L.makeEvent(o,w.capability,'GENESIS',{manifestDigest:ctx.manifestDigest,planDigest:ctx.planDigest})).status,'STAGED');
 assert.equal(L.commitReadback(o,w.capability).status,'EXACT_RECORD_READBACK');
 return {outer,root,o,done:()=>{L.closeRoleFree(o);fs.rmSync(outer,{force:true,recursive:true})}};
}
function check(o,stage,cause){
 const d=L.nativeFailureDiagnostic(o);assert(d);assert.equal(d.schema,'agora-native-diagnostic-v1');assert.equal(d.stage,stage);
 assert.equal(d.cause,cause);for(const key of ['elapsedMs','samples','commandSamples','commandElapsedMs'])assert(Number.isSafeInteger(d[key])&&d[key]>=0&&d[key]<=4294967295);
 assert(!JSON.stringify(d).includes(secret));assert(Object.isFrozen(d));return d;
}
test('actual occupied writer and competing process BUSY remain distinct from HOLD; no head or success output change',{skip:process.platform!=='linux'},()=>{
 const f=fixture();let held;
 try{
  const baseline=L.coldSnapshot(f.o);held=L.acquire(f.o,'writer');assert.equal(held.status,'ACQUIRED');
  const again=L.acquire(f.o,'writer');assert.deepEqual(again,{status:'BUSY',capability:null});check(again,'LOCAL_OCCUPANCY','LOCAL_BUSY');
  const cli=fileURLToPath(new URL('./agora-native.mjs',import.meta.url));const r=spawnSync(process.execPath,['--no-warnings',cli,'stop',f.root,A],{encoding:'utf8',timeout:30000});
  assert.equal(r.status,2);const v=JSON.parse(r.stdout);assert.equal(v.status,'HOLD');assert.equal(v.reason,'local SQLite lane unavailable: BUSY');assert.equal(v.diagnostic.stage,'BEGIN_IMMEDIATE');assert.equal(v.diagnostic.cause,'SQLITE_BUSY');assert.equal(v.diagnostic.samples,0);assert.equal(v.controllerAuthority,false);assert(!('packet' in v));
  assert.equal(L.release(f.o,held.capability).status,'RELEASED');held=null;assert.deepEqual(L.coldSnapshot(f.o).head,baseline.head);
  const ok=spawnSync(process.execPath,['--no-warnings',cli,'status',f.root,A],{encoding:'utf8',timeout:30000});assert.equal(ok.status,0);assert(!('diagnostic'in JSON.parse(ok.stdout)));
 }finally{if(held)L.release(f.o,held.capability);f.done();}
});
test('bounded metadata refusal during pre-custody poisons as before and yields no sensitive diagnostic',{skip:process.platform!=='linux'},()=>{
 const f=fixture();try{
  fs.writeFileSync(path.join(f.root,'unexpected-private-name'),secret,{mode:0o600});
  const failed=L.acquire(f.o,'writer');assert.deepEqual(failed,{status:'HOLD_UNCONFIRMED',capability:null});
  const d=check(failed,'PRE_CUSTODY','UNCONFIRMED_CHECK');assert(!JSON.stringify(d).includes('unexpected-private-name'));
  assert.equal(L.closeRoleFree(f.o).status,'HOLD');assert.throws(()=>L.acquire(f.o,'writer'));
 }finally{f.done();}
});
test('actual post-BEGIN schema refusal records stage and poisons without a new authoritative event',{skip:process.platform!=='linux'},()=>{
 const f=fixture();try{
  const dbPath=path.join(f.root,'writer.db'),db=new DatabaseSync(pathToFileURL(dbPath).href+'?mode=rw&cache=private',{timeout:0,allowExtension:false});
  try{db.exec('CREATE TABLE private_unexpected_schema(name TEXT) STRICT')}finally{db.close();}
  const failed=L.acquire(f.o,'writer');assert.deepEqual(failed,{status:'HOLD_UNCONFIRMED',capability:null});
  const d=check(failed,'SCHEMA','UNCONFIRMED_CHECK');assert(!JSON.stringify(d).includes('private_unexpected_schema'));
  assert.equal(L.closeRoleFree(f.o).status,'HOLD');assert.throws(()=>L.acquire(f.o,'writer'));
  const after=new DatabaseSync(pathToFileURL(dbPath).href+'?mode=rw&cache=private',{timeout:0,allowExtension:false});
  try{after.exec('BEGIN IMMEDIATE');assert.equal(after.prepare('SELECT seq FROM head').get().seq,1);after.exec('ROLLBACK');}finally{after.close();}
 }finally{f.done();}
});
