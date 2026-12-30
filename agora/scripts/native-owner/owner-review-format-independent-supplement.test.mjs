// Independent EVENTFLOW-shaped acceptance gate. Owner-recorded local test, not provider evidence.
// Copy into agora/scripts/native-owner/ in the exact checkout, or set AGORA_NATIVE_GATE_DIR.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
const native=process.env.AGORA_NATIVE_GATE_DIR||path.dirname(fileURLToPath(import.meta.url));
const L=await import(pathToFileURL(path.join(native,'sqlite-ledger.mjs')).href);
const parent='PUBLIC_INDEPENDENT_REVIEW_GATE_PARENT',OK='EXACT_RECORD_READBACK',INTENT='OWNER_LOCAL_INTENT_READBACK_ONLY';
const uuid=()=>'PUBLIC_'+randomUUID(),reasons={edge:'é'.repeat(512),long:'é'.repeat(512)+'x',original:'E'.repeat(1293)};
function call(q,op,...args){return run([path.join(native,'agora-native.mjs'),op,q.root,parent,...args]);}
function run(argv){
 const r=spawnSync(process.execPath,['--no-warnings',...argv],{timeout:30000,maxBuffer:3000000,encoding:'utf8'});
 assert.ifError(r.error);assert.equal(r.signal,null);assert.ok([0,2].includes(r.status),r.stderr+' '+r.stdout);
 const parsed=JSON.parse(r.stdout);assert.equal(parsed.controllerAuthority,false);return parsed;
}
function src(q,x){const file=path.join(q.dir,uuid()+'.txt');fs.writeFileSync(file,x,{mode:0o600});return file;}
function crit(id,dependsOn){
 const expr=['eq',['output','OUT',[]],['literal',id==='A'?11:id==='B'?22:33]];
 return {id,description:'Independent public test '+id,inputs:[],dependsOn,artifacts:[{id:'OUT',maxBytes:256}],assertions:[{id:'VALUE',expr}]};
}
function fixture(t,{v=3,chain=false,extra=1}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'independent-agora-gate-'));t.after(()=>fs.rmSync(dir,{force:true,recursive:true}));
 const root=path.join(dir,'run');fs.mkdirSync(root,{mode:0o700});const q={dir,root};
 const criteria=chain?[crit('A',[]),crit('B',['A']),crit('C',['B'])]:[crit('B',[])];
 const p={schema:'agora-native-app-owner-cooperative-repair-plan-v'+v,sourceScope:'owner-recorded-cooperative-app-tool-v1',goal:'Public local reviewer boundary test',parentContext:parent,requested:{provider:'mock',model:'mock',variant:null},width:1,maxRoles:criteria.length*2+extra,maxAttemptsPerRole:extra?2:1,maxFollowups:extra,deadlineMs:1200000,artifactAuthority:{mode:'raw-host-returned-content',directory:null},inputs:[],criteria};
 const r=call(q,'init',src(q,JSON.stringify(p)));assert.equal(r.status,OK,JSON.stringify(r));return q;
}
function snap(q){const h=L.openOwnerCooperative(q.root);try{const s=L.coldSnapshot(h);assert.equal(s.status,'READBACK');return s}finally{L.closeRoleFree(h)}}
function start(q,id,role){const r=call(q,'intent',id,role);assert.equal(r.status,INTENT,JSON.stringify(r));return {...r,child:uuid()};}
function seen(q,r,kind,x,id=uuid()){return call(q,'observe',r.ticket,r.child,id,kind,src(q,x??('public '+kind)));}
function admitted(q,r){assert.equal(seen(q,r,'admitted').status,OK);}
function noRelease(out){assert.notEqual(out.status,INTENT);assert.ok(!('ticket' in out)&&!('packet' in out));}
function denied(q,id,role){noRelease(call(q,'intent',id,role));}
function checked(q,id){
 const p=start(q,id,'producer');admitted(q,p);
 const val={A:11,B:22,C:33}[id];assert.equal(seen(q,p,'completed',JSON.stringify({schema:'agora-native-app-owner-artifact-v1',ticket:p.ticket,packetDigest:p.packetDigest,files:[{id:'OUT',value:val}]})).status,OK);
 assert.equal(call(q,'check',id).result.verdict,'pass');return p;
}
function rev(r,reason='Fresh independent verdict',verdict='pass',other={}){return JSON.stringify({schema:'agora-native-app-owner-review-v1',ticket:r.ticket,evidenceDigest:r.packet.review.evidenceDigest,verdict,reason,...other});}
function finish(q,id,r,raw=rev(r)){admitted(q,r);assert.equal(seen(q,r,'completed',raw).status,OK);assert.equal(call(q,'verify',id).status,OK);}
function blocked(q,r,raw=rev(r,reasons.long)){admitted(q,r);assert.equal(seen(q,r,'completed',raw).status,OK);return snap(q);}
function bytesFields(n){return Object.fromEntries(['producerTicket','artifactDigest','artifacts','checkResult','checkResultDigest','reviewEvidenceDigest'].map(k=>[k,n[k]]));}
function role(s,ticket){return s.semantic.roles.find(x=>x.ticket===ticket);}
// Supplemental explicit cold STOP/RESUME and budget arguments; the original frozen suite remains unchanged.
test('same parent reopens STOPped original B, explicitly resumes and spends the only replacement; later resume never resets it',t=>{
 const q=fixture(t,{chain:true});checked(q,'A');finish(q,'A',start(q,'A','reviewer'));
 const p=checked(q,'B'),r=start(q,'B','reviewer'),old=blocked(q,r),a=old.semantic.nodes.A;
 assert.equal(call(q,'stop').status,OK);denied(q,'B','reviewer');assert.equal(call(q,'resume').status,OK);
 const current=snap(q);assert.equal(current.semantic.remainingRoleLimit,old.semantic.remainingRoleLimit);assert.deepEqual(current.semantic.nodes.A,a);
 const rr=start(q,'B','reviewer');assert.deepEqual(rr.packet.review,r.packet.review);assert.equal(rr.packet.review.producerTicket,p.ticket);
 assert.equal(snap(q).semantic.remainingRoleLimit,old.semantic.remainingRoleLimit-1);blocked(q,rr);
 assert.equal(call(q,'stop').status,OK);assert.equal(call(q,'resume').status,OK);denied(q,'B','reviewer');denied(q,'C','producer');
 const done=snap(q);assert.equal(done.semantic.remainingRoleLimit,old.semantic.remainingRoleLimit-1);assert.deepEqual(done.semantic.nodes.A,a);
 assert.equal(done.semantic.nodes.B.receipt,null);assert.equal(call(q,'status').ownerReportedComplete,false);
});
test('exclusive exact total envelope boundary: 8192 bytes with overlong bound reason is eligible while 8193 is held',t=>{
 for(const size of [8192,8193]){
 const q=fixture(t);checked(q,'B');const r=start(q,'B','reviewer'),base=rev(r,'x'),raw=rev(r,'x'.repeat(size-Buffer.byteLength(base)+1));
 assert.equal(Buffer.byteLength(raw),size);blocked(q,r,raw);
 if(size===8192){const f=start(q,'B','reviewer');finish(q,'B',f);assert.equal(call(q,'status').ownerReportedComplete,true);}
 else{denied(q,'B','reviewer');assert.equal(snap(q).semantic.nodes.B.receipt,null);}
 }
});
