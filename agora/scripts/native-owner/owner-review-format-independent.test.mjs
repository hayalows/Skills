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
test('v2 frozen contract reproduces unresolved 1293-byte B review; no new reviewer or dependent C',t=>{
 const q=fixture(t,{v:2,chain:true});checked(q,'A');finish(q,'A',start(q,'A','reviewer'));checked(q,'B');const r=start(q,'B','reviewer');
 const h=blocked(q,r,rev(r,reasons.original));assert.equal(role(h,r.ticket).status,'completed-unusable');denied(q,'B','reviewer');denied(q,'B','producer');denied(q,'C','producer');assert.equal(call(q,'verify','B').status,'HOLD');assert.deepEqual(snap(q).head,h.head);
});
test('prospective chain: original A and B bytes and budget survive fresh process, exact B receipt, and original C',t=>{
 const q=fixture(t,{chain:true});
 checked(q,'A');finish(q,'A',start(q,'A','reviewer'));const a=snap(q).semantic.nodes.A;
 const p=checked(q,'B'),r=start(q,'B','reviewer'),before=snap(q),protectedB=bytesFields(before.semantic.nodes.B);
 const raw=rev(r,reasons.original);const h=blocked(q,r,raw);assert.equal(role(h,r.ticket).status,'completed-unusable');
 assert.equal(h.events.at(-1).event.data.body.resultB64,Buffer.from(raw).toString('base64'));assert.equal(h.semantic.nodes.B.receipt,null);assert.deepEqual(h.semantic.nodes.A,a);
 assert.equal(call(q,'verify','B').status,'HOLD');denied(q,'B','producer');denied(q,'A','producer');denied(q,'C','producer');assert.deepEqual(snap(q).head,h.head);
 const retry=start(q,'B','reviewer');assert.notEqual(retry.ticket,r.ticket);assert.equal(retry.packet.attempt,2);
 assert.deepEqual(retry.packet.review,r.packet.review);assert.equal(retry.packet.review.producerTicket,p.ticket);
 assert.equal(retry.packet.runId,p.packet.runId);assert.equal(retry.packet.planDigest,p.packet.planDigest);
 // The independent replacement is not coached with the prior (unusable) verifier's proposed verdict.
 assert.ok(!JSON.stringify(retry.packet).includes(reasons.original));assert.ok(!JSON.stringify(retry.packet).includes(Buffer.from(raw).toString('base64')));
 const pending=snap(q);assert.deepEqual(pending.semantic.nodes.A,a);assert.deepEqual(bytesFields(pending.semantic.nodes.B),protectedB);assert.deepEqual(role(pending,p.ticket),role(h,p.ticket));assert.deepEqual(role(pending,r.ticket),role(h,r.ticket));
 denied(q,'B','reviewer');denied(q,'B','producer');denied(q,'C','producer');assert.deepEqual(snap(q).head,pending.head);
 finish(q,'B',retry);const passed=snap(q);const receipt=passed.semantic.nodes.B.receipt;
 assert.equal(receipt.runId,p.packet.runId);assert.equal(receipt.producerTicket,p.ticket);assert.equal(receipt.reviewerTicket,retry.ticket);assert.equal(receipt.reviewerChildId,retry.child);assert.notEqual(receipt.reviewerChildId,r.child);
 assert.equal(receipt.reviewEvidenceDigest,protectedB.reviewEvidenceDigest);assert.equal(receipt.checkerResultDigest,protectedB.checkResultDigest);assert.equal(receipt.artifactDigest,protectedB.artifactDigest);
 assert.deepEqual(passed.semantic.nodes.A,a);assert.deepEqual(passed.events.slice(0,h.events.length),h.events);
 const c=checked(q,'C');assert.ok(c.packet.predecessors.some(x=>x.criterion==='B'&&x.receipt===passed.semantic.nodes.B.receiptDigest));
 finish(q,'C',start(q,'C','reviewer'));const done=snap(q);assert.equal(call(q,'status').ownerReportedComplete,true);assert.equal(done.semantic.roles.length,7);
 assert.equal(done.semantic.roles.filter(x=>x.criterion==='B'&&x.role==='producer').length,1);assert.deepEqual(done.semantic.nodes.A,a);assert.deepEqual(role(done,r.ticket),role(h,r.ticket));
});
test('within limit UTF-8 bytes: 1024 gets original receipt without a repair',t=>{
 const q=fixture(t);checked(q,'B');const r=start(q,'B','reviewer');finish(q,'B',r,rev(r,reasons.edge));denied(q,'B','reviewer');assert.equal(snap(q).semantic.roles.length,2);
});
for(const kind of ['intent-unknown','running','host-error','cancelled','valid-reject','overlong-reject','bad-evidence','bad-ticket','extra-field','malformed','missing','too-large','empty-reason','no-reserve','stop','two-unusable','conflict','wrong-fresh-review','reused-child','deadline','regressed-clock'])test('no false pass or unbudgeted work: '+kind,t=>{
 const q=fixture(t,{extra:kind==='no-reserve'?0:1});checked(q,'B');const r=start(q,'B','reviewer');let allowedRoles=2;
 if(kind!=='intent-unknown')admitted(q,r);
 if(['host-error','cancelled'].includes(kind))assert.equal(seen(q,r,kind==='host-error'?'error':'cancelled').status,OK);
 else if(kind==='missing')assert.equal(seen(q,r,'completed-no-authoritative-result','No artifact supplied').status,OK);
 else if(!['intent-unknown','running'].includes(kind)){
  const inputs={'valid-reject':rev(r,'Does not pass','reject'),'overlong-reject':rev(r,reasons.long,'reject'),'bad-evidence':rev(r,reasons.long,'pass',{evidenceDigest:'0'.repeat(64)}),'bad-ticket':rev(r,reasons.long,'pass',{ticket:randomUUID()}),'extra-field':rev(r,reasons.long,'pass',{extra:'not authoritative'}),malformed:'{"verdict":"pass"', 'too-large':rev(r,'x'.repeat(8193)),'empty-reason':rev(r,'')};
  const actual=inputs[kind]??rev(r,reasons.long);const recid=uuid();assert.equal(seen(q,r,'completed',actual,recid).status,OK);
  if(kind==='stop')assert.equal(call(q,'stop').status,OK);
  if(kind==='conflict'){
   const h=snap(q);const replay=seen(q,r,'completed',actual,recid);assert.notEqual(replay.status,OK);assert.deepEqual(snap(q).head,h.head);
   const conflict=seen(q,r,'completed',rev(r));assert.equal(conflict.status,'OWNER_RECORDED_FIRST_NEGATIVE_READBACK');assert.deepEqual(snap(q).head,h.head);
  }
  if(['wrong-fresh-review','reused-child','two-unusable'].includes(kind)){
   const fresh=start(q,'B','reviewer');allowedRoles++;
   if(kind==='reused-child'){fresh.child=r.child;assert.notEqual(seen(q,fresh,'admitted').status,OK);}
   else {admitted(q,fresh);assert.equal(seen(q,fresh,'completed',kind==='two-unusable'?rev(fresh,reasons.long):rev(r)).status,OK);}
  }
  if(['deadline','regressed-clock'].includes(kind)){
   const s=snap(q),wall=kind==='deadline'?s.semantic.deadlineWall:s.events.at(-1).event.atWall-1;
   const entry=pathToFileURL(path.join(native,'agora-native.mjs')).href;
   const js='Date.now=()=>'+wall+';process.argv=[process.execPath,"fixture","intent",'+JSON.stringify(q.root)+','+JSON.stringify(parent)+',"B","reviewer"];await import('+JSON.stringify(entry)+');';
   noRelease(run(['--input-type=module','-e',js]));assert.equal(snap(q).semantic.nodes.B.receipt,null);return;
  }
 }
 denied(q,'B','reviewer');denied(q,'B','producer');assert.notEqual(call(q,'verify','B').status,OK);
 const h=snap(q);assert.equal(h.semantic.nodes.B.receipt,null);assert.equal(h.semantic.roles.length,allowedRoles);assert.equal(call(q,'status').ownerReportedComplete,false);
});
