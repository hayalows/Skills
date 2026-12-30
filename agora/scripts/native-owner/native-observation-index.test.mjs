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

test('distinct corroborative and nonterminal sources are immutable non-authorizing records; exact duplicates are no-op; reused ID is durably adverse',()=>{
 const f=fixture();try{
  const a=intent(f,'A'),adm=admission(f,a),run=signed(f,a,'HOST_NOTICE','running');submit(f,'HOST_NOTICE',run);const term=complete(f,a,42);finish(f,'A',a);const historical=read(f),receipt=historical.semantic.nodes.A.receiptDigest;
  const d1=signed(f,a,'HOST_ADMITTED','running'),d2=signed(f,a,'HOST_NOTICE','running'),d3=signed(f,a,'HOST_NOTICE','completed',res(f,a,42));
  for(const [t,d] of [['HOST_ADMITTED',d1],['HOST_NOTICE',d2],['HOST_NOTICE',d3]])submit(f,t,d);
  const indexed=reopen(f);assert.equal(indexed.head.seq,historical.head.seq+3);assert.equal(indexed.semantic.nodes.A.receiptDigest,receipt);assert.equal(indexed.semantic.roles.length,historical.semantic.roles.length);assert.equal(indexed.semantic.roles.find(r=>r.ticket===a.ticket).terminalObservationDigest,historical.semantic.roles.find(r=>r.ticket===a.ticket).terminalObservationDigest);
  for(const [t,d] of [['HOST_ADMITTED',adm],['HOST_NOTICE',run],['HOST_NOTICE',term],['HOST_ADMITTED',d1],['HOST_NOTICE',d2],['HOST_NOTICE',d3]])submit(f,t,d,'DUPLICATE_SOURCE');
  assert.deepEqual(read(f).head,indexed.head);
  const b=intent(f,'B'),prior=read(f),reuse=signed(f,b,'HOST_ADMITTED','running',null,{observationId:d1.body.observationId});
  const bad=submit(f,'HOST_ADMITTED',reuse,'AUTHENTIC_FIRST_NEGATIVE_READBACK');const cold=reopen(f),v=status(f);
  assert.equal(cold.negative.record.reason,'ORIGINAL_OBSERVATION_ID_CONFLICT');assert.equal(cold.negative.record.priorRecordDigest,indexed.events[historical.head.seq].digest);assert.equal(cold.negative.record.candidateDigest,sha(bad.raw));assert.deepEqual(cold.head,prior.head);assert.equal(cold.semantic.nodes.A.receiptDigest,receipt);assert.equal(cold.semantic.roles.find(r=>r.ticket===b.ticket).status,'intent');assert.equal(v.fixtureComplete,false);refusesIntent(f,'J');
 }finally{f.cleanup()}
});
