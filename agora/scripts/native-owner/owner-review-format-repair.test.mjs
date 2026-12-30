import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {openOwnerCooperative,coldSnapshot,closeRoleFree} from './sqlite-ledger.mjs';

const cli=fileURLToPath(new URL('./agora-native.mjs',import.meta.url));
const parent='MOCK_PARENT',long='é'.repeat(513),limit='é'.repeat(512);
const v=number=>'agora-native-app-owner-cooperative-repair-plan-v'+number;
function fixture(t,{schema=v(3),reserve=1,mode='raw-host-returned-content',depends=false}={}){
 const outer=fs.mkdtempSync(path.join(os.tmpdir(),'agora-review-format-'));
 const root=path.join(outer,'ledger');
 fs.mkdirSync(root,{mode:0o700});fs.mkdirSync(path.join(outer,'out'),{mode:0o700});
 t.after(()=>fs.rmSync(outer,{recursive:true,force:true}));
 const criterion=(id,dependsOn)=>({id,description:'Read a small public fixture.',inputs:[],dependsOn,artifacts:[{id:'OUT',maxBytes:100}],assertions:[{id:'VALUE',expr:['eq',['output','OUT',[]],['literal',42]]}]});
 const criteria=depends?[criterion('A',[]),criterion('C',['A'])]:[criterion('A',[])];
 const plan={schema,sourceScope:'owner-recorded-cooperative-app-tool-v1',goal:'PUBLIC MOCK ONLY',parentContext:parent,requested:{provider:'public',model:'mock',variant:null},width:1,maxRoles:criteria.length*2+reserve,maxAttemptsPerRole:reserve?2:1,maxFollowups:reserve,deadlineMs:1200000,artifactAuthority:{mode,directory:mode==='file-authoritative'?'out':null},inputs:[],criteria};
 function file(data){const f=path.join(outer,randomUUID()+'.json');fs.writeFileSync(f,data,{mode:0o600});return f}
 function cmd(action,...args){
  const x=spawnSync(process.execPath,['--no-warnings',cli,action,root,parent,...args],{encoding:'utf8',timeout:30000,maxBuffer:2097152});
  assert.ifError(x.error);assert([0,2].includes(x.status),x.stderr);
  const r=JSON.parse(x.stdout);assert.equal(r.controllerAuthority,false);return r;
 }
 const init=cmd('init',file(JSON.stringify(plan)));assert.equal(init.status,'EXACT_RECORD_READBACK',JSON.stringify(init));
 function state(){const o=openOwnerCooperative(root);try{const s=coldSnapshot(o);assert.equal(s.status,'READBACK');return s.semantic}finally{closeRoleFree(o)}}
 function intent(id,role){const r=cmd('intent',id,role);assert.equal(r.status,'OWNER_LOCAL_INTENT_READBACK_ONLY',JSON.stringify(r));return {...r,child:'MOCK_CHILD_'+randomUUID()}}
 function observe(r,kind,data){
  const evidence=['admitted','running','error','cancelled'].includes(kind)?kind:data;
  let source=file(evidence),extra=[];
  if(mode==='file-authoritative'&&kind==='completed'){
   const target=path.join(outer,r.packet.artifactAuthority.relativePath);
   fs.writeFileSync(target,data,{flag:'wx',mode:0o600});source=file('PUBLIC MOCK completion');extra=[target];
  }
  const z=cmd('observe',r.ticket,r.child,'MOCK_OBS_'+randomUUID(),kind,source,...extra);
  assert.equal(z.status,'EXACT_RECORD_READBACK',JSON.stringify(z));
 }
 function producer(id){
  const p=intent(id,'producer');observe(p,'admitted');
  observe(p,'completed',JSON.stringify({schema:'agora-native-app-owner-artifact-v1',ticket:p.ticket,packetDigest:p.packetDigest,files:[{id:'OUT',value:42}]}));
  assert.equal(cmd('check',id).result.verdict,'pass');return p;
 }
 const payload=(r,over={})=>JSON.stringify({schema:'agora-native-app-owner-review-v1',ticket:r.ticket,evidenceDigest:r.packet.review.evidenceDigest,verdict:'pass',reason:'Reviewed.',...over});
 return {state,intent,producer,observe,payload,cmd,init};
}
for(const mode of ['file-authoritative','raw-host-returned-content']){
 test('one bounded re-review completes the SAME DAG after oversize reason: '+mode,t=>{
  const x=fixture(t,{depends:true,mode});const p=x.producer('A'),r=x.intent('A','reviewer');
  assert.equal(r.packet.reviewContract.reasonMaxUtf8Bytes,1024);assert.equal(r.packet.repair,null);
  x.observe(r,'admitted');const original=x.payload(r,{reason:long});x.observe(r,'completed',original);
  const blocked=x.state(),old=blocked.roles.find(a=>a.ticket===r.ticket);
  assert.equal(old.status,'completed-unusable');assert.equal(old.terminalUnusable.cause,'REVIEW_REASON_TOO_LONG');
  assert.equal(Buffer.from(old.terminalUnusable.resultB64,'base64').toString(),original);
  assert.equal(x.cmd('verify','A').status,'HOLD');assert.equal(x.cmd('intent','C','producer').status,'HOLD');
  assert.equal(x.cmd('stop').status,'EXACT_RECORD_READBACK');assert.equal(x.cmd('intent','A','reviewer').status,'HOLD');
  assert.equal(x.cmd('resume').status,'EXACT_RECORD_READBACK');
  const f=x.intent('A','reviewer');assert.notEqual(f.ticket,r.ticket);assert.equal(f.packet.repair.priorTicket,r.ticket);
  assert.equal(f.packet.repair.terminalObservationDigest,old.terminalObservationDigest);
  assert.equal(f.packet.repair.reviewBasisDigest,old.reviewBasisDigest);
  assert.deepEqual(f.packet.review,r.packet.review);assert.deepEqual(f.packet.predecessors,r.packet.predecessors);
  assert.deepEqual(Object.keys(f.packet.repair).sort(),['cause','priorChildId','priorTicket','reviewBasisDigest','terminalObservationDigest']);
  assert.equal(x.cmd('intent','A','reviewer').status,'HOLD');
  x.observe(f,'admitted');x.observe(f,'completed',x.payload(f,{reason:limit}));
  assert.equal(x.cmd('verify','A').status,'EXACT_RECORD_READBACK');
  const a=x.state().nodes.A.receipt;assert.equal(a.repairedReviewerTicket,r.ticket);assert.equal(a.reviewerAttempt,2);assert.equal(a.repairedReviewerNoticeDigest,old.terminalObservationDigest);
  assert.equal(a.producerTicket,p.ticket);assert.equal(a.reviewBasisDigest,old.reviewBasisDigest);
  assert.equal(a.artifactDigest,blocked.nodes.A.artifactDigest);assert.equal(a.checkerResultDigest,blocked.nodes.A.checkResultDigest);
  x.producer('C');const last=x.intent('C','reviewer');x.observe(last,'admitted');x.observe(last,'completed',x.payload(last));
  assert.equal(x.cmd('verify','C').status,'EXACT_RECORD_READBACK');assert.equal(x.cmd('status').ownerReportedComplete,true);
  assert.equal(x.state().roles.length,5);assert.equal(x.cmd('intent','A','reviewer').status,'HOLD');
 });
}
const denied=[
 ['v1', {schema:v(1)}, {reason:long}],['v2',{schema:v(2)}, {reason:long}],
 ['no-reserve',{reserve:0},{reason:long}],['reject',{}, {verdict:'reject'}],
 ['rejected overlong',{}, {verdict:'reject',reason:long}],['pass already',{},{}],
 ['wrong ticket',{}, {ticket:randomUUID(),reason:long}],['wrong evidence',{}, {evidenceDigest:'0'.repeat(64),reason:long}],
 ['blank reason',{}, {reason:''}],['unknown field',{}, {extra:1,reason:long}],
 ['oversize entire JSON',{}, {reason:'a'.repeat(8192)}]
];
for(const [name,opts,over] of denied)test('no reviewer replay: '+name,t=>{
 const x=fixture(t,opts);x.producer('A');const r=x.intent('A','reviewer');
 assert.equal(x.cmd('intent','A','reviewer').status,'HOLD');x.observe(r,'admitted');
 assert.equal(x.cmd('intent','A','reviewer').status,'HOLD');
 x.observe(r,'completed',x.payload(r,over));const n=x.state().roles.length;
 assert.equal(x.cmd('intent','A','reviewer').status,'HOLD');assert.equal(x.state().roles.length,n);
 if(opts.schema===v(1)||opts.schema===v(2))assert.equal(Object.hasOwn(r.packet,'reviewContract'),false);
});
test('a second oversize review never earns a third attempt',t=>{
 const x=fixture(t,{depends:true});x.producer('A');
 for(let i=1;i<=2;i++){const r=x.intent('A','reviewer');x.observe(r,'admitted');x.observe(r,'completed',x.payload(r,{reason:long}));}
 assert.equal(x.cmd('intent','A','reviewer').status,'HOLD');assert.equal(x.cmd('intent','A','producer').status,'HOLD');
 assert.equal(x.cmd('intent','C','producer').status,'HOLD');assert.equal(x.cmd('status').ownerReportedComplete,false);
 assert.equal(x.state().remainingRoleLimit,2);
});
