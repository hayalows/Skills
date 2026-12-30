import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {generateKeyPairSync,randomUUID,sign} from 'node:crypto';
import {bytes,sha,digest} from './protocol.mjs';
import * as L from './sqlite-ledger.mjs';

const sameParent='PUBLIC_PARENT_A', foreignParent='PUBLIC_PARENT_B';
const makeCriteria=(id,dependsOn,expr)=>({id,description:'Public arithmetic '+id,inputs:[],dependsOn,artifacts:[{id:'OUT',maxBytes:256}],assertions:[{id:'ASSERT',expr}]});
const expression=['eq',['output','OUT',[]],['literal',42]];
const joinExpression=['eq',['output','OUT',[]],['add',['dep','A','OUT',[]],['dep','B','OUT',[]]]];
function fixture(opts={}){
 const key=generateKeyPairSync('ed25519'),plan={schema:'agora-native-app-public-plan-v1',sourceScope:'public-synthetic-app-tool-only',goal:'Verify distinct public arithmetic artifacts and join',parentContext:sameParent,requested:{provider:'public-fixture',model:'public-model',variant:null},width:2,maxRoles:6,maxAttemptsPerRole:1,maxFollowups:0,deadlineMs:1200000,publicObserverKey:key.publicKey.export({type:'spki',format:'der'}).toString('base64'),inputs:[],criteria:[makeCriteria('A',[],expression),makeCriteria('B',[],expression),makeCriteria('J',['A','B'],joinExpression)],...opts};
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-native-synthetic-ledger-'));fs.chmodSync(dir,0o700);
 let owner;try{owner=L.initializeRoleFree(dir,bytes(plan))}catch(e){fs.rmSync(dir,{recursive:true,force:true});throw e}
 const ctx=L.publicContext(owner),f={dir,owner,ctx,key,plan,cleanup:()=>fs.rmSync(dir,{recursive:true,force:true})};
 // The actual local ledger's genesis is the immutable time/deadline anchor.
 ordinary(f,'GENESIS',{manifestDigest:ctx.manifestDigest,planDigest:ctx.planDigest});return f;
}
function take(f,k='writer'){const a=L.acquire(f.owner,k);assert.equal(a.status,'ACQUIRED');assert(L.owns(f.owner,a.capability,k));return a.capability}
function drop(f,w){assert.equal(L.release(f.owner,w).status,'RELEASED')}
function read(f){const x=L.coldSnapshot(f.owner);assert.equal(x.status,'READBACK');return x}
function reopen(f){assert.equal(L.closeRoleFree(f.owner).status,'CLOSED');f.owner=L.openRoleFree(f.dir);return read(f)}
function commit(f,w,raw){const z=L.stageEvent(f.owner,w,raw);assert.equal(z.status,'STAGED');const c=L.commitReadback(f.owner,w);assert.equal(c.status,'EXACT_RECORD_READBACK');assert.equal(c.originalDigest,sha(raw));assert.equal(c.actualAuthority,false);return c}
function ordinary(f,type,data){const w=take(f),raw=L.makeEvent(f.owner,w,type,data);try{return {...commit(f,w,raw),raw}}catch(e){if(L.owns(f.owner,w,'writer'))drop(f,w);throw e}}
function intent(f,id,which='producer'){const w=take(f);try{const i=L.makeNativeIntent(f.owner,w,id,which);assert.equal(i.actualAuthority,false);commit(f,w,i.raw);return {...i,childId:'PUBLIC_CHILD_'+randomUUID()}}catch(e){if(L.owns(f.owner,w,'writer'))drop(f,w);throw e}}
function res(f,r,value=42){return r.packet.role==='producer'?bytes({schema:'agora-native-app-public-artifact-v1',ticket:r.ticket,packetDigest:digest(r.packet),files:[{id:'OUT',value}]}):bytes({schema:'agora-native-app-public-review-v1',ticket:r.ticket,evidenceDigest:r.packet.review.evidenceDigest,verdict:'pass',reason:'public synthetic independent fresh review'})}
function signed(f,r,type,outcome,raw=null,overrides={}){
 const b={schema:'agora-native-app-public-fixture-observation-v1',sourceScope:f.plan.sourceScope,kind:type==='HOST_ADMITTED'?'admission':'notice',runId:f.ctx.runId,planDigest:f.ctx.planDigest,parentContext:f.plan.parentContext,ticket:r.ticket,childId:r.childId,observationId:'PUBLIC_NOTICE_'+randomUUID(),packetDigest:digest(r.packet),outcome,requested:f.plan.requested,clientReportedIdentity:null,resultB64:raw===null?null:raw.toString('base64'),observedWall:Date.now(),...overrides};
 return {body:b,signature:sign(null,bytes(b),f.key.privateKey).toString('base64')};
}
function submit(f,type,data,expected='STAGED'){
 const w=take(f),raw=L.makeEvent(f.owner,w,type,data);
 try{const s=L.stageEvent(f.owner,w,raw);assert.equal(s.status,expected);if(expected==='STAGED'){const c=L.commitReadback(f.owner,w);assert.equal(c.status,'EXACT_RECORD_READBACK');assert.equal(c.originalDigest,sha(raw));}else if(expected!=='AUTHENTIC_FIRST_NEGATIVE_READBACK')drop(f,w);return {raw,stage:s}}
 catch(e){if(L.owns(f.owner,w,'writer'))drop(f,w);throw e}
}
function admission(f,r){const d=signed(f,r,'HOST_ADMITTED','running');submit(f,'HOST_ADMITTED',d);return d}
function complete(f,r,value){const d=signed(f,r,'HOST_NOTICE','completed',res(f,r,value));submit(f,'HOST_NOTICE',d);return d}
function reject(f,type,d){const before=read(f);assert.throws(()=>submit(f,type,d));const after=read(f);assert.deepEqual(after.head,before.head);assert.equal(after.negative,null)}
function refusesIntent(f,id,which='producer'){const w=take(f);try{assert.throws(()=>L.makeNativeIntent(f.owner,w,id,which))}finally{drop(f,w)}}
function check(f,id){
 const c=take(f,'checker');
 try{let w=take(f);assert.equal(L.stageNativeCheckClaim(f.owner,w,c,id).status,'STAGED');assert.equal(L.commitReadback(f.owner,w).status,'EXACT_RECORD_READBACK');
 const computed=L.computeNativeCheck(f.owner,c);assert.equal(computed.status,'CHECKED_ROLE_FREE');w=take(f);assert.equal(L.stageNativeCheckResult(f.owner,w,c).status,'STAGED');assert.equal(L.commitReadback(f.owner,w).status,'EXACT_RECORD_READBACK')}
 finally{drop(f,c)}
 return read(f).semantic.nodes[id].checkResult;
}
function verifyCriterion(f,id){const w=take(f),raw=L.makeNativeVerified(f.owner,w,id);return commit(f,w,raw)}
function finish(f,id,producer){assert.equal(check(f,id).verdict,'pass');const r=intent(f,id,'reviewer');assert.notEqual(r.ticket,producer.ticket);admission(f,r);complete(f,r);verifyCriterion(f,id);return r}
function produce(f,id,value=42){const p=intent(f,id);admission(f,p);complete(f,p,value);return p}
function status(f,p=sameParent){return L.nativeStatus(f.owner,p)}

test('actual SQLite six-role fixture DAG: durable intents, two admitted originals, dependency fences, STOP/resume and three independently checked receipts',()=>{
 const f=fixture();try{
  const a=intent(f,'A');refusesIntent(f,'B');const an=admission(f,a);
  const b=intent(f,'B');admission(f,b);assert.equal(read(f).semantic.activeOriginals,2);refusesIntent(f,'J');
  const running=signed(f,a,'HOST_NOTICE','running');submit(f,'HOST_NOTICE',running);assert.equal(read(f).semantic.nodes.A.artifactDigest,null);
  complete(f,a,42);finish(f,'A',a);const partial=reopen(f);assert.equal(partial.semantic.historicalReceipts.length,1);const receipt=partial.semantic.nodes.A.receiptDigest;
  ordinary(f,'STOP',{});assert.equal(status(f).status,'HOLD_STOPPED');ordinary(f,'RESUME',{parentContext:sameParent});
  assert.equal(read(f).semantic.nodes.A.receiptDigest,receipt);refusesIntent(f,'A');refusesIntent(f,'J');
  complete(f,b,42);finish(f,'B',b);const j=produce(f,'J',84);finish(f,'J',j);
  const done=reopen(f),v=status(f);
  assert.equal(done.semantic.roles.length,6);assert.equal(done.semantic.historicalReceipts.length,3);
  assert.equal(done.semantic.nodes.A.receiptDigest,receipt);assert.equal(v.fixtureComplete,true);assert.equal(v.historicalCheckAudit.checks,3);
  assert.equal(v.actualProviderIdentity,null);assert.equal(v.actualInferenceOverlap,null);assert.equal(v.newAuthority,false);
  const head=done.head;submit(f,'HOST_ADMITTED',an,'DUPLICATE_SOURCE');submit(f,'HOST_NOTICE',running,'DUPLICATE_SOURCE');assert.deepEqual(read(f).head,head);
  // Real independent source contradiction after full synthetic completion revokes
  // current eligibility, but preserves all prior immutable receipts.
  const conflict=signed(f,a,'HOST_NOTICE','error');const q=submit(f,'HOST_NOTICE',conflict,'AUTHENTIC_FIRST_NEGATIVE_READBACK');
  const after=reopen(f),adverse=status(f);assert.deepEqual(after.head,head);assert.equal(after.negative.record.candidateDigest,sha(q.raw));assert.equal(adverse.historicalFixtureComplete,true);assert.equal(adverse.fixtureComplete,false);assert.equal(adverse.status,'HOLD_FIRST_NEGATIVE');assert.equal(adverse.historicalReceipts.length,3);
 }finally{f.cleanup()}
});

// Supersedes the historical NO_NEW_SOURCE_AUTHORITY assertion (retained in
// the immutable predecessor). Independent review confirmed distinct signed
// corroborations belong in the immutable index, without new role authority.
test('authenticated exact duplicates do not append; distinct corroborations retain immutable observations without new role authority',()=>{
 const f=fixture();try{
  const p=intent(f,'A'),adm=admission(f,p),run=signed(f,p,'HOST_NOTICE','running');submit(f,'HOST_NOTICE',run);
  const term=complete(f,p,42),before=read(f),head=before.head;
  submit(f,'HOST_ADMITTED',adm,'DUPLICATE_SOURCE');submit(f,'HOST_NOTICE',run,'DUPLICATE_SOURCE');submit(f,'HOST_NOTICE',term,'DUPLICATE_SOURCE');assert.deepEqual(read(f).head,head);
  const records=[['HOST_ADMITTED',signed(f,p,'HOST_ADMITTED','running')],['HOST_NOTICE',signed(f,p,'HOST_NOTICE','running')],['HOST_NOTICE',signed(f,p,'HOST_NOTICE','completed',res(f,p,42))]];
  const appended=records.map(([type,data])=>submit(f,type,data).raw);const cold=reopen(f);assert.equal(cold.head.seq,head.seq+3);assert.equal(cold.negative,null);assert.deepEqual(cold.semantic.roles,before.semantic.roles);assert.deepEqual(cold.semantic.nodes,before.semantic.nodes);assert.equal(cold.semantic.activeOriginals,before.semantic.activeOriginals);
  for(let i=0;i<appended.length;i++){assert(cold.events[head.seq+i].raw.equals(appended[i]));assert(cold.semantic.notices.includes(records[i][1].body.observationId));submit(f,records[i][0],records[i][1],'DUPLICATE_SOURCE')};assert.deepEqual(read(f).head,cold.head);
 }finally{f.cleanup()}
});

test('valid signed late original contradiction immediately commits first-negative; malformed/foreign cannot revoke prior A receipt',()=>{
 const f=fixture();try{
  const a=produce(f,'A');finish(f,'A',a);const prior=read(f),ar=prior.semantic.nodes.A.receiptDigest;
  const invalid=signed(f,a,'HOST_NOTICE','error');invalid.signature=Buffer.alloc(64).toString('base64');reject(f,'HOST_NOTICE',invalid);
  for(const changes of [{ticket:randomUUID()},{packetDigest:'a'.repeat(64)},{parentContext:foreignParent},{observedWall:Date.now()+600000},{runId:randomUUID()},{resultB64:'YQ=='}])reject(f,'HOST_NOTICE',signed(f,a,'HOST_NOTICE','error',null,changes));
  {const w=take(f);assert.throws(()=>L.stageNegative(f.owner,w,bytes({foo:'caller hash'})));drop(f,w)}
  const q=submit(f,'HOST_NOTICE',signed(f,a,'HOST_NOTICE','cancelled'),'AUTHENTIC_FIRST_NEGATIVE_READBACK');
  const h=reopen(f),v=status(f);assert.deepEqual(h.head,prior.head);assert.equal(h.negative.record.reason,'ORIGINAL_TERMINAL_CONFLICT');
  assert.equal(h.negative.record.candidateDigest,sha(q.raw));assert(Buffer.from(h.negative.record.candidateB64,'base64').equals(q.raw));assert.equal(h.negative.record.priorRecordDigest,prior.semantic.roles.find(r=>r.ticket===a.ticket).terminalObservationDigest);
  assert.equal(h.semantic.nodes.A.receiptDigest,ar);assert.equal(v.status,'HOLD_FIRST_NEGATIVE');assert.equal(v.historicalReceipts[0],ar);assert.equal(v.fixtureComplete,false);refusesIntent(f,'B');
  submit(f,'STOP',{},'HOLD_FIRST_NEGATIVE');submit(f,'RESUME',{parentContext:sameParent},'HOLD_FIRST_NEGATIVE');
  assert.deepEqual(read(f).head,prior.head);assert(read(f).negative.raw.equals(h.negative.raw));
 }finally{f.cleanup()}
});

test('same signed observation ID different source and distinct conflicting admission are authentic original conflicts',()=>{
 for(const variant of ['reuse','different-child']){const f=fixture();try{
   const p=intent(f,'A'),a=admission(f,p);const before=read(f);
   const d=variant==='reuse'?signed(f,p,'HOST_ADMITTED','running',null,{observationId:a.body.observationId,childId:'PUBLIC_CHILD_'+randomUUID()}):signed(f,p,'HOST_ADMITTED','running',null,{childId:'PUBLIC_CHILD_'+randomUUID()});
   submit(f,'HOST_ADMITTED',d,'AUTHENTIC_FIRST_NEGATIVE_READBACK');const cold=reopen(f);assert.deepEqual(cold.head,before.head);assert.equal(cold.negative.record.reason,variant==='reuse'?'ORIGINAL_OBSERVATION_ID_CONFLICT':'ORIGINAL_ADMISSION_CONFLICT');assert.equal(cold.semantic.roles[0].childId,p.childId);refusesIntent(f,'B');
  }finally{f.cleanup()}}
});

test('old-parent history exposes admitted originals as unresolved; unknown intent fences restart, no replacement/replay',()=>{
 const f=fixture();try{
  const a=intent(f,'A');admission(f,a);const b=intent(f,'B');admission(f,b);const cold=reopen(f),old=status(f,foreignParent),current=status(f);
  assert.equal(old.status,'HISTORICAL_ONLY');assert.equal(old.activeOriginals,0);assert.equal(old.oldParentUnresolved,2);assert.deepEqual(new Set(old.unknownOriginalIntents),new Set([a.ticket,b.ticket]));assert.equal(old.newAuthority,false);
  assert.equal(current.activeOriginals,2);assert.equal(current.unknownOriginalIntents.length,0);assert.equal(cold.semantic.roles.length,2);
 }finally{f.cleanup()}
 const g=fixture();try{
  const a=intent(g,'A');assert.deepEqual(status(g).unknownOriginalIntents,[a.ticket]);refusesIntent(g,'B');ordinary(g,'STOP',{});assert.throws(()=>ordinary(g,'RESUME',{parentContext:sameParent}));assert.equal(reopen(g).semantic.roles.length,1);refusesIntent(g,'A');
 }finally{g.cleanup()}
});

test('actual original deadline and cap freeze: no new intent after deadline, unsupported attempt/follow-up/role caps refused',async()=>{
 const f=fixture({deadlineMs:1});try{await new Promise(r=>setTimeout(r,15));assert.equal(status(f).status,'HOLD_DEADLINE');refusesIntent(f,'A');assert.equal(read(f).head.seq,1)}finally{f.cleanup()}
 for(const bad of [{maxAttemptsPerRole:2},{maxFollowups:1},{maxRoles:7},{deadlineMs:0}])assert.throws(()=>fixture(bad));
});

test('actual checker lane retained, independent writer STOP fences stale result until original resume; wrong arithmetic never reviewed',()=>{
 const f=fixture();try{
  const p=produce(f,'A'),c=take(f,'checker');try{let w=take(f);assert.equal(L.stageNativeCheckClaim(f.owner,w,c,'A').status,'STAGED');assert.equal(L.commitReadback(f.owner,w).status,'EXACT_RECORD_READBACK');
   assert.equal(L.computeNativeCheck(f.owner,c).status,'CHECKED_ROLE_FREE');const other=L.openRoleFree(f.dir),ow=take({owner:other}),raw=L.makeEvent(other,ow,'STOP',{});
   assert.equal(L.stageEvent(other,ow,raw).status,'STAGED');assert.equal(L.commitReadback(other,ow).status,'EXACT_RECORD_READBACK');assert(L.owns(f.owner,c,'checker'));assert.equal(L.closeRoleFree(other).status,'CLOSED');
   w=take(f);assert.throws(()=>L.stageNativeCheckResult(f.owner,w,c));drop(f,w);assert.equal(status(f).status,'HOLD_STOPPED');
   ordinary(f,'RESUME',{parentContext:sameParent});assert.equal(L.computeNativeCheck(f.owner,c).status,'CHECKED_ROLE_FREE');w=take(f);assert.equal(L.stageNativeCheckResult(f.owner,w,c).status,'STAGED');assert.equal(L.commitReadback(f.owner,w).status,'EXACT_RECORD_READBACK');
  }finally{drop(f,c)}
  const n=reopen(f).semantic.nodes.A;assert.equal(n.checkResult.verdict,'pass');assert.equal(n.producerTicket,p.ticket);assert.equal(status(f).historicalCheckAudit.checks,1);
  produce(f,'B',41);assert.equal(check(f,'B').verdict,'fail');refusesIntent(f,'B','reviewer');assert.equal(read(f).semantic.nodes.B.receiptDigest,null);
 }finally{f.cleanup()}
});
