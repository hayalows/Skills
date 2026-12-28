import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {verifyCheckpoint,terminalDigest} from './ledger-proof.mjs';
import {raw} from './witness.mjs';
const cli=fileURLToPath(new URL('./capsules.mjs',import.meta.url));
const wait=ms=>new Promise(x=>setTimeout(x,ms));
const init=(width=4,n=4,ms=300)=>({mode:'agora-data-pilot-v1',workload:'integer-reconciliation',maxSessions:2*n,maxUnits:2*n,maxAttempts:3,...(width===undefined?{}:{maxConcurrentRoles:width}),criteria:Array.from({length:n},(_,i)=>({id:'R'+i,deps:[],values:[i+3,-i],serviceMs:ms}))});
function prep(t,s){
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'agora-B1-public-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));const sp=path.join(d,'plan.json'),work=path.join(d,'.agora-data-pilot');
 fs.writeFileSync(sp,JSON.stringify(s));const run=(...args)=>{let p=spawnSync(process.execPath,[cli,...args],{encoding:'utf8',timeout:25000});assert.ifError(p.error);let z;try{z=JSON.parse(p.stdout)}catch{}return {p,z,raw:p.stdout+p.stderr}};
 return {d,sp,work,run:(...flags)=>run('run',d,sp,...flags),cmd:(op,...flags)=>run(op,d,...flags),state:()=>JSON.parse(fs.readFileSync(path.join(work,'state.json'),'utf8'))};
}
function verifyBounds(z,cap,width){
 const live=new Map(),credits=new Set(),settled=new Set();let started=0,peak=0,reviewOverlap=false,peakProducers=0,reviewerPeak=0;
 for(const e of z.events){
  if(e.type==='grant'){
   started++;assert(!live.has(e.ticket));if(e.role==='producer'){assert(!credits.has(e.criterion));credits.add(e.criterion);}else credits.delete(e.criterion);
   live.set(e.ticket,e.role);assert(live.size<=width);assert(started+credits.size<=cap);assert.equal(e.held,live.size+credits.size);
   const reviews=[...live.values()].filter(r=>r==='reviewer').length,producers=live.size-reviews;assert(reviews<=1);reviewerPeak=Math.max(reviewerPeak,reviews);peakProducers=Math.max(peakProducers,producers);peak=Math.max(peak,live.size);reviewOverlap||=reviews>0&&producers>0;
  }else if(e.type==='exit'){assert(live.delete(e.ticket));settled.add(e.ticket)}
  else if((e.type==='defect'||e.type==='cancelled')&&e.role==='producer')credits.delete(e.criterion);
 }
 assert.equal(started,z.sessions);assert.equal(settled.size,z.spent);assert.equal(live.size+credits.size,z.held);assert.equal(cap-started-credits.size,z.spare);
 return {peak,peakProducers,reviewerPeak,reviewOverlap};
}
const rootValues=z=>Object.fromEntries(Object.entries(z.accepted).map(([k,v])=>[k,v.value]));
test('four-root rendezvous exact overlap, cap and joined proof',t=>{
 const s=init(4,4,450);s.criteria.push({id:'JOIN',deps:s.criteria.map(x=>x.id),values:[-1],serviceMs:0});s.maxSessions=s.maxUnits=10;
 const x=prep(t,s),{p,z,raw}=x.run('--barrier');assert.equal(p.status,0,raw);assert.equal(z.status,'complete',raw);assert.equal(z.width,4);assert.equal(z.sessions,10);assert.deepEqual(rootValues(z),{R0:3,R1:3,R2:3,R3:3,JOIN:11});
 const peaks=verifyBounds(z,10,4);assert.equal(peaks.peakProducers,4);const prs=z.ledger.filter(r=>r.role==='producer').slice(0,4);
 assert(new Set(prs.map(r=>r.sessionId)).size===4);assert(Math.min(...prs.map(r=>r.finish))-Math.max(...prs.map(r=>r.start))>=100);
 const before=x.state(),resume=x.cmd('resume');assert.equal(resume.z.status,'complete');assert.equal(resume.z.sessions,10);assert.deepEqual(resume.z.accepted,z.accepted);assert.deepEqual(x.state(),before);
});
test('explicit width2/default and serial comparator preserve semantics',t=>{
 for(const [width,flags,actual] of [[undefined,[],2],[2,[],2],[4,['--serial'],1]]){
  const s=init(width,2,30);if(width===undefined)delete s.maxConcurrentRoles;const x=prep(t,s);const {z,raw}=x.run(...flags);assert.equal(z.status,'complete',raw);assert.equal(z.width,actual);assert.deepEqual(rootValues(z),{R0:3,R1:3});verifyBounds(z,4,actual);
 }
});
for(const width of [1,3,8,0,-1,'4',null])test('unsupported width '+JSON.stringify(width)+' refuses before grants',t=>{
 const x=prep(t,init(width)),{z,raw}=x.run();assert.equal(z.status,'refused',raw);assert.equal(z.sessions,0);assert(!fs.existsSync(x.work));
});
for(const [a,b,verified] of [[0,8,0],[1,8,0],[8,7,3],[7,8,3]])test('global min cap at width4 '+a+'/'+b,t=>{
 const x=prep(t,{...init(4,4,50),maxSessions:a,maxUnits:b}),{z,raw}=x.run();assert.equal(z.status,'capped',raw);assert.equal(Object.keys(z.accepted).length,verified);verifyBounds(z,Math.min(a,b),4);assert.equal(z.held,0);
});
test('rendezvous requires enough roots and producer+review credits',t=>{
 for(const s of [init(4,3,50),{...init(4,4,50),maxUnits:7}]){
  const x=prep(t,s);const a=x.run('--barrier');assert.notEqual(a.p.status,0,a.raw);assert(!fs.existsSync(x.work));
 }
});
test('mixed durations allow real reviewer+producer overlap without wave delay',t=>{
 const s=init(4,4,1100);s.criteria[0].serviceMs=10;const x=prep(t,s),{z,raw}=x.run();assert.equal(z.status,'complete',raw);const b=verifyBounds(z,8,4);assert(b.reviewOverlap);assert(z.events.find(e=>e.type==='accept'&&e.criterion==='R0').t<z.events.find(e=>e.type==='exit'&&e.role==='producer'&&e.criterion==='R1').t);
});
test('two producer defects plus bad review do not replay unaffected work at width4',t=>{
 const x=prep(t,{...init(4,4,90),maxSessions:11,maxUnits:11});const {z,raw}=x.run('--dev-wrong-twice=R0','--dev-bad-review-once=R1');assert.equal(z.status,'complete',raw);assert.equal(z.sessions,11);assert.equal(z.ledger.filter(r=>r.result==='defect').length,2);assert.equal(z.ledger.filter(r=>r.result==='review-not-accepted').length,1);for(const k of ['R1','R2','R3'])assert.equal(z.ledger.filter(r=>r.criterion===k&&r.role==='producer').length,1);verifyBounds(z,11,4);
});
test('attempt cap remains paid after repeated producer defects',t=>{
 const x=prep(t,{...init(4,4,50),maxSessions:16,maxUnits:16,maxAttempts:2});const {z,raw}=x.run('--dev-wrong-twice=R0');assert.equal(z.status,'blocked',raw);assert.equal(z.reason,'attempt limit');assert.equal(z.ledger.filter(r=>r.criterion==='R0'&&r.role==='producer').length,2);assert(!z.accepted.R0);verifyBounds(z,16,4);
});
test('unknown grant consumes live+escrow, no replay, independent roots finish',t=>{
 const x=prep(t,{...init(4,4,80),maxSessions:10,maxUnits:10});assert.notEqual(x.run('--crash=grant').p.status,0);const {z,raw}=x.cmd('resume');assert.equal(z.status,'blocked',raw);assert.equal(z.ledger.filter(r=>r.criterion==='R0').length,1);assert(z.ledger[0].unknown);assert.equal(z.held,2);assert.deepEqual(rootValues(z),{R1:3,R2:3,R3:3});verifyBounds(z,10,4);
 const again=x.cmd('resume');assert.equal(again.z.status,'blocked',again.raw);assert.equal(again.z.sessions,z.sessions);
});
test('four live STOP cancellations charge slots; single writer; width immutable on resume',async t=>{
 const x=prep(t,{...init(4,4,1700),maxSessions:12,maxUnits:12});const active=spawn(process.execPath,[cli,'run',x.d,x.sp,'--barrier'],{stdio:'ignore'});
 const done=new Promise(r=>active.on('exit',r));const until=Date.now()+11000;let observed=false;while(Date.now()<until){try{if(x.state().events.filter(e=>e.type==='release').length===4){observed=true;break;}}catch{}await wait(10)}
 assert(observed);assert.equal(x.cmd('resume').p.status,75);assert.equal(x.cmd('stop').z.status,'stop-requested');await done;const old=x.state();assert.equal(old.status,'stopped');assert.equal(old.ledger.filter(r=>r.result==='cancelled').length,4);
 const rejected=x.cmd('resume','--serial');assert.notEqual(rejected.p.status,0,rejected.raw);assert.deepEqual(x.state(),old);assert(fs.existsSync(path.join(x.work,'stop.json')));
 const {z,raw}=x.cmd('resume');assert.equal(z.status,'complete',raw);assert.equal(z.width,4);assert.equal(z.sessions,12);assert.deepEqual(rootValues(z),{R0:3,R1:3,R2:3,R3:3});verifyBounds(z,12,4);
});
test('changed plan width stale and restamped effective width reject',t=>{
 const x=prep(t,init(2,2,40));const {z,raw}=x.run();assert.equal(z.status,'complete',raw);const saved=x.state(),fake=structuredClone(saved);fake.width=4;fake.events.at(-1).proof=terminalDigest(fake);assert.throws(()=>verifyCheckpoint(fake,x.work,fake.source),/width/);
 const original=fs.readFileSync(x.sp);fs.writeFileSync(x.sp,JSON.stringify({...JSON.parse(original),maxConcurrentRoles:4}));assert.equal(x.cmd('status').z.status,'stale');assert.equal(x.cmd('resume').z.status,'stale');assert.deepEqual(x.state(),saved);fs.writeFileSync(x.sp,original);assert.equal(x.cmd('status').z.status,'complete');
});
test('independently restamped release before all four arrivals is rejected',t=>{
 const x=prep(t,init(4,4,250));const {z,raw:result}=x.run('--barrier');assert.equal(z.status,'complete',result);const mutable=x.state(),ps=mutable.ledger.filter(r=>r.role==='producer').sort((a,b)=>a.arrivalReceived-b.arrivalReceived),r=ps[0],last=ps.at(-1).arrivalReceived;assert(last>r.arrivalReceived);
 const f=path.join(x.work,r.ticket,'release.json'),old=fs.readFileSync(f);try{
  const altered=JSON.parse(old);altered.t=(r.arrivalReceived+last)/2;fs.writeFileSync(f,JSON.stringify(altered));r.releasedAt=altered.t;r.releaseDigest=raw(f).digest;const e=mutable.events.find(x=>x.type==='release'&&x.ticket===r.ticket);e.releasedAt=r.releasedAt;e.witness=r.releaseDigest;mutable.events.at(-1).proof=terminalDigest(mutable);
  assert.throws(()=>verifyCheckpoint(mutable,x.work,mutable.source),/rendezvous/);
 }finally{fs.writeFileSync(f,old)}
});

