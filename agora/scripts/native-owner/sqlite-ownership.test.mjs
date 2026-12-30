import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {pathToFileURL,fileURLToPath} from 'node:url';import {spawn,spawnSync} from 'node:child_process';import {DatabaseSync} from 'node:sqlite';
import {bytes,sha} from './protocol.mjs';
import * as L from './sqlite-ledger.mjs';
const here=fileURLToPath(import.meta.url),rootChild=path.join(path.dirname(here),'sqlite-rolefree-child.mjs');
function fixture(){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-sqlite-public-role-free-'));fs.chmodSync(dir,0o700);const owner=L.initializeRoleFree(dir);return {dir,owner,cleanup:()=>fs.rmSync(dir,{recursive:true,force:true})}}
function take(o,k){const x=L.acquire(o,k);assert.equal(x.status,'ACQUIRED',JSON.stringify(x));assert(L.owns(o,x.capability,k));return x.capability}
function drop(o,c){assert.equal(L.release(o,c).status,'RELEASED')}
function read(o){const r=L.coldSnapshot(o);assert.equal(r.status,'READBACK',JSON.stringify(r));assert.equal(r.actualAuthority,false);return r}
function add(o,type,data){const w=take(o,'writer'),raw=L.makeEvent(o,w,type,data),s=L.stageEvent(o,w,raw);assert.equal(s.status,'STAGED');const c=L.commitReadback(o,w);assert.equal(c.status,'EXACT_RECORD_READBACK');assert.equal(c.originalDigest,sha(raw));assert.equal(c.actualAuthority,false);return {raw,head:c.head}}
function genesis(o){const c=L.publicContext(o);return add(o,'GENESIS',{manifestDigest:c.manifestDigest,planDigest:c.planDigest})}
function child(mode,dir){const r=spawnSync(process.execPath,['--no-warnings',rootChild,mode,dir],{timeout:20000,maxBuffer:2097152});assert(!r.error&&r.signal===null,r.stderr?.toString());return r}
function probe(dir,expected){const r=child('probe',dir);assert.equal(r.status,0,r.stderr?.toString());assert.deepEqual(JSON.parse(r.stdout),expected)}
test('closed same-process actual transaction capability, separate lanes, missing or drifted slot never recreated',()=>{const f=fixture();try{
 assert.equal(L.describeSQLitePrototype('win32').profile,null);assert.equal(L.describeSQLitePrototype('linux').actualWindowsBackend,false);
 const root2=L.openRoleFree(f.dir),w=take(f.owner,'writer'),c=take(f.owner,'checker'),n=take(f.owner,'namespace');
 assert.equal(L.acquire(root2,'writer').status,'BUSY');assert(!L.owns(root2,w,'writer')&&!L.owns(f.owner,w,'checker')&&!L.owns(f.owner,{},'writer'));assert.equal(L.closeRoleFree(f.owner).status,'HOLD');
 probe(f.dir,{namespace:'BUSY',writer:'BUSY',checker:'BUSY'});drop(f.owner,w);assert(!L.owns(f.owner,w,'writer'));assert.equal(L.release(f.owner,w).status,'REFUSED');
 probe(f.dir,{namespace:'BUSY',writer:'ACQUIRED',checker:'BUSY'});drop(f.owner,c);drop(f.owner,n);probe(f.dir,{namespace:'ACQUIRED',writer:'ACQUIRED',checker:'ACQUIRED'});
 assert.equal(L.closeRoleFree(root2).status,'CLOSED');assert.equal(L.closeRoleFree(f.owner).status,'CLOSED');
 }finally{f.cleanup()}
 const g=fixture();try{assert.equal(L.closeRoleFree(g.owner).status,'CLOSED');const p=path.join(g.dir,'writer.db');fs.renameSync(p,p+'.preserved');assert.throws(()=>L.openRoleFree(g.dir));assert(!fs.existsSync(p));assert.throws(()=>L.initializeRoleFree(g.dir));assert(!fs.existsSync(p))}finally{g.cleanup()}
});
test('canonical event and head atomic commit, independent exact reopen, duplicate/no gap/no changed fact',()=>{const f=fixture();try{
 const a=genesis(f.owner),b=add(f.owner,'STEP',{value:42});assert.equal(a.head.seq,1);assert.equal(b.head.seq,2);
 const cold=read(L.openRoleFree(f.dir));assert.equal(cold.head.digest,sha(b.raw));assert(cold.events[0].raw.equals(a.raw)&&cold.events[1].raw.equals(b.raw));
 const w=take(f.owner,'writer');assert.equal(L.stageEvent(f.owner,w,b.raw).status,'DUPLICATE');
 const s=JSON.parse(b.raw);s.data.value=43;assert.equal(L.stageEvent(f.owner,w,bytes(s)).status,'HOLD_CONFLICT');s.seq=4;assert.throws(()=>L.stageEvent(f.owner,w,bytes(s)));drop(f.owner,w);assert.deepEqual(read(f.owner).head,b.head);
 }finally{f.cleanup()}});
test('actual original child crash before commit rolls back event AND head together, no stale delete',async()=>{const f=fixture();let ch=null,done=false;try{
 const a=genesis(f.owner);
 ch=spawn(process.execPath,['--no-warnings',rootChild,'precommit',f.dir],{stdio:['ignore','pipe','pipe']});const exit=new Promise((resolve,reject)=>{ch.once('exit',(code,signal)=>{done=true;resolve({code,signal})});ch.once('error',reject)});
 const ready=await new Promise((resolve,reject)=>{let o='';const t=setTimeout(()=>reject(Error('role-free child did not stage')),10000);ch.stdout.on('data',d=>{o+=d;if(o.includes('\n')){clearTimeout(t);resolve(JSON.parse(o))}});ch.once('exit',()=>{clearTimeout(t);reject(Error('role-free child exited before stage'))})});
 assert.equal(ready.status,'STAGED');assert.equal(ready.seq,2);probe(f.dir,{namespace:'ACQUIRED',writer:'BUSY',checker:'ACQUIRED'});assert(ch.kill('SIGKILL'));
 const observed=await exit;assert.equal(observed.signal,'SIGKILL');const cold=read(L.openRoleFree(f.dir));assert.deepEqual(cold.head,a.head);assert.equal(cold.events.length,1);assert(cold.events[0].raw.equals(a.raw));
 }finally{if(ch&&!done){ch.kill('SIGKILL');await new Promise(resolve=>ch.once('exit',resolve))}f.cleanup()}});
test('actual committed child exit before response: independent cold exact record, no duplicate event',()=>{const f=fixture();try{
 genesis(f.owner);const r=child('commit-exit',f.dir);assert.equal(r.status,86,r.stderr?.toString());assert.equal(r.stdout.length,0);
 const cold=read(L.openRoleFree(f.dir));assert.equal(cold.head.seq,2);assert.equal(cold.events[1].event.data.value,99);assert.equal(cold.head.digest,sha(cold.events[1].raw));const w=take(f.owner,'writer');
 assert.equal(L.stageEvent(f.owner,w,cold.events[1].raw).status,'DUPLICATE');drop(f.owner,w);assert.deepEqual(read(f.owner).head,cold.head);
 }finally{f.cleanup()}});
test('actual SQLite first negative row anchored exact committed history; duplicate preserves first bytes and blocks new events',()=>{const f=fixture();try{const a=genesis(f.owner),ctx=L.publicContext(f.owner),raw=bytes({schema:'agora-sqlite-first-negative-prototype-v1',runId:ctx.runId,anchor:a.head,reason:'public-synthetic-conflict',evidenceDigest:'1'.repeat(64)});
 let w=take(f.owner,'writer');assert.equal(L.stageNegative(f.owner,w,raw).status,'STAGED');assert.equal(L.commitReadback(f.owner,w).status,'EXACT_RECORD_READBACK');
 w=take(f.owner,'writer');assert.equal(L.stageNegative(f.owner,w,raw).status,'DUPLICATE');const changed=JSON.parse(raw);changed.evidenceDigest='2'.repeat(64);assert.equal(L.stageNegative(f.owner,w,bytes(changed)).status,'HOLD_FIRST_NEGATIVE');
 assert.equal(L.stageEvent(f.owner,w,L.makeEvent(f.owner,w,'STEP',{value:42})).status,'HOLD_FIRST_NEGATIVE');drop(f.owner,w);const c=read(L.openRoleFree(f.dir));assert.deepEqual(c.head,a.head);assert(c.negative.raw.equals(raw));assert.equal(c.negative.digest,sha(raw));
 }finally{f.cleanup()}});
test('actual STOP through independent writer while checker tx stays held; stopped original fences further work',()=>{const f=fixture();try{
 genesis(f.owner);const c=take(f.owner,'checker'),r=child('stop',f.dir);assert.equal(r.status,0,r.stderr?.toString());assert.equal(JSON.parse(r.stdout).status,'EXACT_RECORD_READBACK');assert(L.owns(f.owner,c,'checker'));assert.equal(read(f.owner).semantic.stopped,true);
 const w=take(f.owner,'writer');assert.throws(()=>L.stageEvent(f.owner,w,L.makeEvent(f.owner,w,'STEP',{value:42})));drop(f.owner,w);drop(f.owner,c);assert.equal(read(f.owner).head.seq,2);
 }finally{f.cleanup()}});
test('actual SQLite original sentinel tamper refuses new capability without pretending pathname proves ownership',()=>{const f=fixture();try{
 assert.equal(L.closeRoleFree(f.owner).status,'CLOSED');const p=path.join(f.dir,'writer.db'),db=new DatabaseSync(pathToFileURL(p).href+'?mode=rw&cache=private',{timeout:0,allowExtension:false});
 try{db.exec('BEGIN IMMEDIATE');db.exec("UPDATE anchor SET nonce='invalid-original'");db.exec('COMMIT')}finally{db.close()}
 const original=L.openRoleFree(f.dir),a=L.acquire(original,'writer');assert.equal(a.status,'HOLD_UNCONFIRMED');assert.equal(a.capability,null);assert.throws(()=>L.acquire(original,'writer'));
 }finally{f.cleanup()}});
