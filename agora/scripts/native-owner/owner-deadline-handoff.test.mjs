import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import * as L from './sqlite-ledger.mjs';
import {bytes,advanceOwnerHandoffWall} from './protocol.mjs';
const A='PUBLIC_DEADLINE_TEST_PARENT';
function makeFixture(){
 const outer=fs.mkdtempSync(path.join(os.tmpdir(),'agora-owner-wall-')),root=path.join(outer,'private-run');fs.mkdirSync(root,{mode:0o700});
 const plan={schema:'agora-native-app-owner-cooperative-plan-v1',sourceScope:'owner-recorded-cooperative-app-tool-v1',goal:'PUBLIC MOCK deadline case, no real roles',parentContext:A,requested:{provider:'mock-provider',model:'mock-model',variant:null},width:1,maxRoles:2,maxAttemptsPerRole:1,maxFollowups:0,deadlineMs:300000,inputs:[],criteria:[{id:'A',description:'Public arithmetic',inputs:[],dependsOn:[],artifacts:[{id:'OUT',maxBytes:256}],assertions:[{id:'VALUE',expr:['eq',['output','OUT',[]],['literal',42]]}]}]};
 const o=L.initializeOwnerCooperative(root,bytes(plan)),ctx=L.publicContext(o),w=L.acquire(o,'writer').capability;assert.equal(L.stageEvent(o,w,L.makeEvent(o,w,'GENESIS',{manifestDigest:ctx.manifestDigest,planDigest:ctx.planDigest})).status,'STAGED');assert.equal(L.commitReadback(o,w).status,'EXACT_RECORD_READBACK');L.closeRoleFree(o);
 return {root,outer,cleanup:()=>fs.rmSync(outer,{recursive:true,force:true})};
}
test('wall comparator refuses equality, regression and malformed handoff; valid last millisecond accepted',()=>{
 const f={schema:'agora-owner-intent-wall-fence-v1',originalWall:100,deadlineWall:200,checkedWall:120};
 assert.equal(advanceOwnerHandoffWall(f,200),null);assert.equal(advanceOwnerHandoffWall(f,119),null);assert.equal(advanceOwnerHandoffWall({...f,extra:1},121),null);assert.equal(advanceOwnerHandoffWall({...f,originalWall:201},201),null);assert.deepEqual(advanceOwnerHandoffWall(f,199),{...f,checkedWall:199});
});
for(const scenario of ['expire','rollback'])test('actual committed owner intent has no packet handoff after wall '+scenario,t=>{
 const f=makeFixture();let o;try{o=L.openOwnerCooperative(f.root);const h=L.coldSnapshot(o);const w=L.acquire(o,'writer').capability;const p=L.makeNativeIntent(o,w,'A','producer');assert.equal(L.stageEvent(o,w,p.raw).status,'STAGED');const wall=scenario==='expire'?h.semantic.deadlineWall:h.events.at(-1).event.atWall-1;const stagedWall=JSON.parse(p.raw).atWall;let samples=0;t.mock.method(Date,'now',()=>samples++===0?stagedWall:wall);const r=L.commitReadback(o,w);assert.equal(r.status,'EXACT_RECORD_READBACK');assert.equal(r.ownerIntentHandoff,null);const cold=L.coldSnapshot(o);assert.equal(cold.semantic.roles.length,1);assert.equal(cold.semantic.roles[0].ticket,p.ticket);const w2=L.acquire(o,'writer').capability;try{assert.throws(()=>L.makeNativeIntent(o,w2,'A','producer'))}finally{L.release(o,w2)};assert.equal(L.coldSnapshot(o).head.seq,2);}finally{t.mock.restoreAll();if(o)L.closeRoleFree(o);f.cleanup()}
});
for(const scenario of ['expire','rollback'])test('installed wrapper refuses packet at output boundary '+scenario,()=>{
 const f=makeFixture();try{let o=L.openOwnerCooperative(f.root);const before=L.coldSnapshot(o);const edge=scenario==='expire'?before.semantic.deadlineWall:before.events.at(-1).event.atWall-1;L.closeRoleFree(o);const mainUrl=new URL('../cli-v1.mjs',import.meta.url).href;const code=`import {main} from ${JSON.stringify(mainUrl)};Date.now=()=>Number(process.argv[1]);await main(['native','intent',process.argv[2],${JSON.stringify(A)},'A','producer']);`;const r=spawnSync(process.execPath,['--no-warnings','--input-type=module','-e',code,String(edge),f.root],{encoding:'utf8',timeout:30000,maxBuffer:2097152});assert(!r.error);assert.equal(r.status,2,r.stderr+' '+r.stdout);const v=JSON.parse(r.stdout);assert.equal(v.status,'HOLD');assert(!('ticket'in v)&&!('packet'in v));assert.match(v.reason,/expired or wall regressed/);o=L.openOwnerCooperative(f.root);const after=L.coldSnapshot(o);assert.equal(after.semantic.roles.length,1);assert.equal(after.head.seq,2);assert.equal(after.semantic.roles[0].status,'intent');L.closeRoleFree(o);}finally{f.cleanup()}
});

import {createHash} from 'node:crypto';
test('positive wrapper returns canonical bytes preserving exact packet digest and live wall fence',()=>{const f=makeFixture();try{const bin=fileURLToPath(new URL('../agora.mjs',import.meta.url));const r=spawnSync(process.execPath,['--no-warnings',bin,'native','intent',f.root,A,'A','producer'],{timeout:30000,maxBuffer:2097152});assert.equal(r.status,0,r.stderr.toString());const v=JSON.parse(r.stdout.toString());assert.equal(v.status,'OWNER_LOCAL_INTENT_READBACK_ONLY');assert(r.stdout.equals(Buffer.concat([bytes(v),Buffer.from('\n')])));assert.equal(createHash('sha256').update(bytes(v.packet)).digest('hex'),v.packetDigest);assert(advanceOwnerHandoffWall(v.handoff,Date.now()));const o=L.openOwnerCooperative(f.root);assert.equal(L.coldSnapshot(o).semantic.roles.length,1);L.closeRoleFree(o);assert.equal(advanceOwnerHandoffWall({...v.handoff,originalWall:-0},Date.now()),null)}finally{f.cleanup()}});

for(const scenario of ['expire','rollback'])test('observed wall '+scenario+' before commit rolls back staged owner intent without packet or consumed role',t=>{
 const f=makeFixture();let o;try{o=L.openOwnerCooperative(f.root);const before=L.coldSnapshot(o),w=L.acquire(o,'writer').capability,p=L.makeNativeIntent(o,w,'A','producer');assert.equal(L.stageEvent(o,w,p.raw).status,'STAGED');const wall=scenario==='expire'?before.semantic.deadlineWall:JSON.parse(p.raw).atWall-1;t.mock.method(Date,'now',()=>wall);const r=L.commitReadback(o,w);assert.equal(r.status,'HOLD_DEADLINE_BEFORE_COMMIT');assert(!('ownerIntentHandoff' in r));const after=L.coldSnapshot(o);assert.equal(after.semantic.roles.length,0);assert.deepEqual(after.head,before.head);assert.equal(L.nativeStatus(o,A).ownerReportedComplete,false);}finally{t.mock.restoreAll();if(o)L.closeRoleFree(o);f.cleanup()}
});

for(const scenario of ['in-window-regression','equal','forward'])test('readback retains observed precommit wall floor: '+scenario,t=>{
 const f=makeFixture();let o;try{o=L.openOwnerCooperative(f.root);const before=L.coldSnapshot(o),w=L.acquire(o,'writer').capability,p=L.makeNativeIntent(o,w,'A','producer');assert.equal(L.stageEvent(o,w,p.raw).status,'STAGED');
 const event=JSON.parse(p.raw).atWall,precommit=event+100,afterCommit=precommit+(scenario==='in-window-regression'?-1:scenario==='equal'?0:1);assert(afterCommit>=event&&precommit<before.semantic.deadlineWall);let samples=0;t.mock.method(Date,'now',()=>samples++===0?precommit:afterCommit);
 const r=L.commitReadback(o,w);assert.equal(r.status,'EXACT_RECORD_READBACK');if(scenario==='in-window-regression')assert.equal(r.ownerIntentHandoff,null);else{assert.equal(r.ownerIntentHandoff.checkedWall,afterCommit);assert.equal(advanceOwnerHandoffWall(r.ownerIntentHandoff,precommit-1),null);}
 const cold=L.coldSnapshot(o);assert.equal(cold.head.seq,before.head.seq+1);assert.equal(cold.semantic.roles.length,1);assert.equal(cold.semantic.roles[0].ticket,p.ticket);const w2=L.acquire(o,'writer').capability;try{assert.throws(()=>L.makeNativeIntent(o,w2,'A','producer'));}finally{L.release(o,w2)}assert.deepEqual(L.coldSnapshot(o).head,cold.head);
 }finally{t.mock.restoreAll();if(o)L.closeRoleFree(o);f.cleanup()}
});
