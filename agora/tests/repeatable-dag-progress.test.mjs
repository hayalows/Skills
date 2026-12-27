// Original-first public CLI tests. The executable is a deterministic local fixture,
// not an LLM, a performance measurement, or an external operation.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import {spawnSync} from 'node:child_process'; import {fileURLToPath} from 'node:url';
const cli=process.env.AGORA_CLI_TEST||fileURLToPath(new URL('../scripts/agora.mjs',import.meta.url));
const fixtureHost=String.raw`#!/usr/bin/env node
const fs=require('node:fs'),p=require('node:path'),q=JSON.parse(fs.readFileSync(0,'utf8')),L=process.env.CASE_LOG;
const calls=fs.existsSync(L)?fs.readFileSync(L,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[],id=q.readOnly?JSON.parse(q.prompt.split('\n').find(x=>x.startsWith('Review binding: ')).slice(16)).criterion:q.prompt.match(/^Criterion ([^:]+):/m)[1];
const row={role:q.role,id,prompt:q.prompt},n=calls.length+1;fs.appendFileSync(L,JSON.stringify(row)+'\n');
let text='Wrote local fixture artifact.';
if(!q.readOnly){
  if(id==='extract')fs.writeFileSync('source.csv','a,4\nb,5\n');
  else if(id==='report')fs.writeFileSync('total.txt',String(fs.readFileSync('source.csv','utf8').trim().split('\n').reduce((a,x)=>a+Number(x.split(',')[1]),0)));
  else if(id==='annotate'){if(q.role==='worker'){fs.writeFileSync('north.csv','4');fs.writeFileSync('south.csv','4');}else{const locations=[...q.prompt.matchAll(/"artifact"\s*:\s*"(north|south)\.csv"/g)].map(x=>x[1]);for(const loc of locations)fs.writeFileSync(loc+'.csv','5');}}
  else fs.writeFileSync(id+'.txt',id);
} else {
  const binding=JSON.parse(q.prompt.split('\n').find(x=>x.startsWith('Review binding: ')).slice(16));
  const b=process.env.CASE_BLOCK, priorB=calls.some(x=>x.id==='b'&&x.role==='verifier');
  const blocked=id==='a'&&(b==='always'||(b==='once'&&!calls.some(x=>x.id===id&&x.role==='verifier'))||(b==='temporary'&&!priorB));
  let v={...binding,verdict:'pass',reason:'Read current in-scope fixture files.'};
  if(blocked)v={verdict:'blocked',reason:'This fixture reviewer endpoint is temporarily unable to inspect the local evidence.'};
  if(id==='annotate'){for(const f of ['north.csv','south.csv'])if(fs.readFileSync(f,'utf8')!=='5'){v={...binding,verdict:'fail',artifact:f,reason:'Recorded amount does not match the checked five units.'};break;}}
  text=JSON.stringify(v);
} console.log(JSON.stringify({ok:true,text,sessionId:'fixture-'+n,costUsd:Number(process.env.CASE_COST||0)}));
`;
function env(t,{criteria,mode='retry-repeatable',block='',maxSessions=10,maxAttempts=3,cost=0}){
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'agora-verified-dag-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));
 const p=x=>path.join(d,x), log=p('calls.jsonl'),host=p('fixture.cjs');fs.writeFileSync(host,fixtureHost,{mode:0o700});
 fs.writeFileSync(p('check.cjs'),`const f=require('node:fs'),a=process.argv.slice(2);if(a[0]==='report'){const s=f.readFileSync(a[1],'utf8').trim().split('\\n').reduce((v,l)=>v+Number(l.split(',')[1]),0);process.exit(Number(f.readFileSync('total.txt','utf8'))===s?0:3)}`);
 const spec={objective:'Work only on local example artifacts, not external accounts.',platform:'external',allowedPlatforms:['external'],verification:{mode:'independent',interruptPolicy:mode,protectedFiles:['check.cjs']},limits:{maxSessions,maxCycles:Math.max(2,maxSessions),maxAttemptsPerNode:maxAttempts,windowSec:90,budgetUsd:1,estCostPerAgent:.001},criteria};
 fs.writeFileSync(p('agora.json'),JSON.stringify(spec));
 const run=(cmd='start')=>{const r=spawnSync(process.execPath,[cli,cmd,d,'--json'],{encoding:'utf8',timeout:35000,env:{...process.env,CASE_LOG:log,CASE_BLOCK:block,CASE_COST:String(cost),AGORA_WORKER:host}});let value; try{value=JSON.parse(r.stdout)}catch{};return {value,raw:r.stdout+r.stderr,exit:r.status}};
 const calls=()=>fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
 return {p,run,calls,spec};
}
const stage=(id,extra={})=>({id,description:'Render local '+id,artifacts:[id+'.txt'],check:[process.execPath,'check.cjs',id],...extra});
const dataStages=()=>[stage('extract',{artifacts:['source.csv']}),stage('report',{dependsOn:['extract'],artifacts:['total.txt'],check:[process.execPath,'check.cjs','report','source.csv']})];
test('materialized predecessor CSV is data; a clean restart on the identical verified plan dispatches zero sessions',t=>{
 const s=env(t,{criteria:dataStages()});const first=s.run();assert.equal(first.value?.status,'complete',first.raw);
 const old=first.value.nodes.extract.receipt;const resumed=s.run('resume');assert.equal(resumed.value?.status,'complete',resumed.raw);assert.equal(s.calls().length,4);assert.deepEqual(resumed.value.nodes.extract.receipt,old);assert.equal(fs.readFileSync(s.p('total.txt'),'utf8'),'9');
});
test('resume at an unchanged session cap keeps the upstream receipt and refuses a new dispatch',t=>{
 const s=env(t,{criteria:dataStages(),maxSessions:2});const first=s.run();assert.equal(first.value?.nodes.extract.state,'done',first.raw);assert.equal(first.value?.status,'incomplete',first.raw);
 // The session ceiling has not changed. Resume must return a bounded status, not fail plan validation.
 const rr=s.run('resume');assert.equal(rr.value?.stopReason,'session limit',rr.raw);assert.equal(s.calls().length,2);assert.deepEqual(rr.value.nodes.extract.receipt,first.value.nodes.extract.receipt);
});
test('a transient reviewer outage yields to useful independent work before consuming its final review',t=>{
 const s=env(t,{criteria:[stage('a'),stage('b')],block:'temporary',maxAttempts:2,maxSessions:5});const r=s.run();assert.equal(r.value?.status,'complete',r.raw);assert.deepEqual(s.calls().map(x=>x.id+':'+x.role),['a:worker','a:verifier','b:worker','b:verifier','a:verifier']);assert.equal(r.value.nodes.a.attempts,1);
});
test('a permanently blocked reviewer cannot certify; independent branch remains verified, descendants never launch',t=>{
 const s=env(t,{criteria:[stage('a'),stage('b'),stage('c',{dependsOn:['a']})],block:'always',maxAttempts:2,maxSessions:8});const r=s.run();assert.equal(r.value?.status,'incomplete',r.raw);assert.equal(r.value.nodes.a.receipt,null);assert.equal(r.value.nodes.b.state,'done');assert.equal(r.value.nodes.c.attempts,0);assert.equal(s.calls().length,5);
});
test('default non-repeatable behavior does not reorder queued operations after a blocked reviewer',t=>{
 const s=env(t,{criteria:[stage('a'),stage('b')],mode:'stop-on-unknown',block:'always',maxAttempts:2,maxSessions:8});const r=s.run();assert.equal(r.value?.status,'incomplete',r.raw);assert.equal(r.value.nodes.b.attempts,0);assert.equal(s.calls().length,3);
});
test('fresh repair workers get exact scoped defect targets across multiple outputs, then a new reviewer checks them',t=>{
 const s=env(t,{criteria:[stage('annotate',{artifacts:['north.csv','south.csv']})],maxAttempts:3,maxSessions:6});const r=s.run();assert.equal(r.value?.status,'complete',r.raw);
 assert.equal(s.calls().length,6);const ps=s.calls().filter(x=>x.role!=='verifier').map(x=>x.prompt);
 for(const f of ['north.csv','south.csv'])assert.ok(ps[2].includes('"artifact":"'+f+'"'),'missing prior located correction: '+f);
 assert.equal(r.value.nodes.annotate.receipt.workerSession,'fixture-5');assert.equal(r.value.nodes.annotate.receipt.reviewerSession,'fixture-6');
});
test('referencing an unrelated preexisting generated file as trusted check data is still refused',t=>{
 const cs=dataStages();delete cs[1].dependsOn;const s=env(t,{criteria:cs});fs.writeFileSync(s.p('source.csv'),'a,4\nb,5\n');const r=s.run();assert.match(r.raw,/protectedFiles/);assert.equal(s.calls().length,0);
});
test('a generated predecessor cannot become the checker program',t=>{
 const cs=[stage('extract',{artifacts:['made.cjs']}),stage('report',{dependsOn:['extract'],check:[process.execPath,'made.cjs']})];const s=env(t,{criteria:cs});fs.writeFileSync(s.p('made.cjs'),'process.exit(0)');const r=s.run();assert.match(r.raw,/pinned|protected/);assert.equal(s.calls().length,0);
});
test('a known but not-yet-materialized sibling cannot become a hidden dependency of the downstream check',t=>{
 const cs=dataStages();delete cs[1].dependsOn;const s=env(t,{criteria:cs});const r=s.run();
 assert.match(r.raw,/declare a generated predecessor/);assert.equal(s.calls().length,0);
});
test('predeclared generated executable cannot become the verifier even when absent at plan start',t=>{
 const cs=[stage('extract',{artifacts:['made.cjs']}),stage('report',{dependsOn:['extract'],check:['./made.cjs']})];
 const s=env(t,{criteria:cs});const r=s.run();assert.match(r.raw,/Do not execute a worker artifact/);assert.equal(s.calls().length,0);
});
test('operator explicitly grants a second producer cycle after partial completion; only the unfinished stage runs',t=>{
 const s=env(t,{criteria:dataStages(),maxSessions:4});s.spec.limits.maxCycles=1;fs.writeFileSync(s.p('agora.json'),JSON.stringify(s.spec));
 const first=s.run();assert.equal(first.value?.stopReason,'cycle limit',first.raw);const receipt=first.value.nodes.extract.receipt;
 const next=spawnSync(process.execPath,[cli,'start',path.dirname(s.p('agora.json')),'--max-cycles','2'],{encoding:'utf8',timeout:35000,env:{...process.env,CASE_LOG:s.p('calls.jsonl'),CASE_BLOCK:'',AGORA_WORKER:s.p('fixture.cjs')}});
 assert.equal(next.status,0,next.stderr+next.stdout);const r=JSON.parse(next.stdout);assert.equal(r.status,'complete');assert.deepEqual(r.nodes.extract.receipt,receipt);assert.equal(s.calls().length,4);assert.equal(fs.readFileSync(s.p('total.txt'),'utf8'),'9');
});
// Budget here is an estimated local reservation, not guaranteed provider cost.
const tiny=.000003;
for(const v of [
 {name:'four sessions',sessions:4,budget:1,cost:0}, {name:'five sessions',sessions:5,budget:1,cost:0},
 {name:'four fractional reservations',sessions:11,budget:.000012,cost:tiny}, {name:'between four and five fractional reservations',sessions:11,budget:.000014,cost:tiny}
])test('prefer feasible evidence before unreviewable production: '+v.name,t=>{
 const s=env(t,{criteria:[stage('a'),stage('b')],block:'once',maxAttempts:4,maxSessions:v.sessions,cost:v.cost});
 s.spec.limits.budgetUsd=v.budget;s.spec.limits.estCostPerAgent=tiny;
 fs.writeFileSync(s.p('agora.json'),JSON.stringify(s.spec));fs.appendFileSync(s.p('check.cjs'),";if(a[0]==='b')process.exit(7)");
 const r=s.run();assert.equal(r.value?.status==='complete',false,r.raw);assert.equal(r.value.nodes.a.state,'done',r.raw);assert.equal(r.value.nodes.b.receipt,null);
 assert.ok(s.calls().length<=v.sessions);assert.ok(r.value.spentUsd<=v.budget);assert.equal(s.calls().at(-1).id,'a');assert.equal(s.calls().at(-1).role,'verifier');
 assert.notEqual(r.value.nodes.a.receipt.workerSession,r.value.nodes.a.receipt.reviewerSession);
});
for(const v of [{name:'exactly two more reserved turns',sessions:20,budget:.000012,cost:tiny},{name:'exactly two more actual slots',sessions:4,budget:1,cost:0}])test('two affordable turns can still earn an independent sibling receipt: '+v.name,t=>{
 const s=env(t,{criteria:[stage('a'),stage('b')],block:'always',maxAttempts:4,maxSessions:v.sessions,cost:v.cost});
 s.spec.limits.budgetUsd=v.budget;s.spec.limits.estCostPerAgent=tiny;fs.writeFileSync(s.p('agora.json'),JSON.stringify(s.spec));
 const r=s.run();assert.notEqual(r.value?.status,'complete',r.raw);assert.equal(r.value.nodes.b.state,'done',r.raw);assert.equal(r.value.nodes.a.receipt,null);assert.equal(s.calls().length,4);
});
