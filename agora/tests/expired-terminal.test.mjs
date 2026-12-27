import test,{before,after} from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cli=process.env.AGORA_CLI_TEST||fileURLToPath(new URL('../scripts/agora.mjs',import.meta.url));
const root=fs.mkdtempSync(path.join(os.tmpdir(),'agora-expired-proof-'));
const h=b=>crypto.createHash('sha256').update(b).digest('hex');
const statep=d=>path.join(d,'.agora/state.json'),state=d=>JSON.parse(fs.readFileSync(statep(d),'utf8'));
const count=(d,n)=>fs.existsSync(path.join(d,n))?fs.readFileSync(path.join(d,n),'utf8').trim().split('\n').length:0;
const snap=d=>Object.fromEntries(fs.readdirSync(path.join(d,'.agora')).sort().filter(n=>n.startsWith('state.json')||n.startsWith('dispatch-watermark')).map(n=>[n,h(fs.readFileSync(path.join(d,'.agora',n)))]));
const counts=d=>({dispatch:count(d,'dispatch.log'),check:count(d,'check.log')});
const host=String.raw`#!/usr/bin/env node
const fs=require('node:fs'),q=JSON.parse(fs.readFileSync(0,'utf8')),log=process.env.EXPIRY_DISPATCH;
const i=fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n').length+1:1;
const id=q.prompt.split('\n').find(s=>s.startsWith('Criterion '))?.match(/^Criterion ([^:]+):/)?.[1];
fs.appendFileSync(log,JSON.stringify({i,role:q.role,id})+'\n');
if(process.env.EXPIRY_UNKNOWN==='1'){console.log(JSON.stringify({ok:false,outcomeUnknown:true,error:'synthetic unknown operation'}));}
else if(q.readOnly){const b=JSON.parse(q.prompt.split('\n').find(s=>s.startsWith('Review binding: ')).slice(16));console.log(JSON.stringify({ok:true,sessionId:'s'+i,costUsd:.001,text:JSON.stringify({...b,verdict:'pass',reason:'Current synthetic artifact bytes checked.'})}));}
else{const n=q.prompt.split('\n').find(s=>s.startsWith('Declared outputs: ')).slice(18);fs.writeFileSync(n,n==='a.txt'?'42':'84');console.log(JSON.stringify({ok:true,sessionId:'s'+i,costUsd:.001,text:'local synthetic fixture output'}));}`;
function cliRun(d,cmd){const env={...process.env,AGORA_WORKER:path.join(d,'host.cjs'),EXPIRY_DISPATCH:path.join(d,'dispatch.log'),EXPIRY_CHECK:path.join(d,'check.log'),EXPIRY_UNKNOWN:fs.existsSync(path.join(d,'unknown'))?'1':'0'};
 const r=spawnSync(process.execPath,[cli,cmd,d,'--json'],{env,cwd:d,encoding:'utf8',timeout:30000});let summary;try{summary=JSON.parse(r.stdout)}catch{}return {exit:r.status,summary,stderr:r.stderr};}
function make(name,{multi=false,partial=false,unknown=false,windowSec=10}={}){
 const d=path.join(root,name);fs.mkdirSync(d,{mode:0o700});fs.writeFileSync(path.join(d,'host.cjs'),host,{mode:0o700});
 const c="const fs=require('node:fs');fs.appendFileSync(process.env.EXPIRY_CHECK,'local-check\\n');const [f,expected]=process.argv.slice(2);if(fs.readFileSync(f,'utf8')!==expected)process.exit(1);";
 fs.writeFileSync(path.join(d,'check.cjs'),c);
 const criteria=[{id:'a',description:'Produce 42',artifacts:['a.txt'],check:[process.execPath,'check.cjs','a.txt','42']}];
 if(multi)criteria.push({id:'b',description:'Produce 84 from a',dependsOn:['a'],artifacts:['b.txt'],check:[process.execPath,'check.cjs','b.txt','84','a.txt']});
 if(unknown)fs.writeFileSync(path.join(d,'unknown'),'1');
 const maxSessions=unknown?2:partial?2:multi?4:2;
 fs.writeFileSync(path.join(d,'agora.json'),JSON.stringify({objective:'Synthetic local proof, no real operation.',platform:'external',allowedPlatforms:['external'],verification:{mode:'independent',reviewProtocol:'scoped-v2',protectedFiles:['check.cjs']},criteria,limits:{maxSessions,maxCycles:multi?2:1,maxAttemptsPerNode:1,estCostPerAgent:.005,budgetUsd:1,windowSec,sessionTimeoutSec:4}}));
 const r=cliRun(d,'start');assert.equal(r.summary?.status,partial||unknown?'incomplete':'complete',JSON.stringify(r));return {d,r,deadline:state(d).startedAtMs+windowSec*1000};
}
let one,multi,partial,unknown;
before(async()=>{
 one=make('one');multi=make('multi',{multi:true});partial=make('partial',{multi:true,partial:true});unknown=make('unknown',{unknown:true});
 const deadline=Math.max(...[one,multi,partial,unknown].map(x=>x.deadline));
 await new Promise(r=>setTimeout(r,Math.max(0,deadline-Date.now()+150)));assert.ok(Date.now()>deadline);
});
after(()=>fs.rmSync(root,{recursive:true,force:true}));
function clone(x,name){const d=path.join(root,name);fs.cpSync(x.d,d,{recursive:true});return d;}
function tamper(d,fn){const v=state(d);fn(v);const b=JSON.stringify(v,null,1);fs.writeFileSync(statep(d),b);fs.writeFileSync(statep(d)+'.sha256',h(b));}
function neutral(d,fn){const beforeCounts=counts(d),beforeSnap=snap(d);const result=fn();assert.deepEqual(counts(d),beforeCounts,'expired decision cannot run a check/model');assert.deepEqual(snap(d),beforeSnap,'expired finalized snapshot must not be rewritten');return result;}
function fresh(d){
 const beforeState=state(d),beforeCounts=counts(d),beforeSnap=snap(d);
 const r=cliRun(d,'resume');assert.equal(r.exit,0,JSON.stringify(r));assert.equal(r.summary.status,'complete');assert.equal(r.summary.stopReason,'all declared artifacts reviewed and checks passed');assert.equal(r.summary.sessionCount,beforeState.sessionCount);assert.equal(r.summary.cycles,beforeState.cycles);assert.equal(r.summary.spentUsd,beforeState.spentUsd);assert.deepEqual(r.summary.terminalSnapshot,{mode:'expired-finalized-read-only',checksRerun:false});
 assert.equal(r.summary.evidence.mode,'read-only-fingerprints');assert.equal(r.summary.evidence.status,'matches');assert.equal(r.summary.evidence.checksRerun,false);
 for(const [id,node]of Object.entries(beforeState.nodes))assert.deepEqual(r.summary.nodes[id].receipt,node.receipt);
 const report=cliRun(d,'report');assert.equal(report.summary.status,'complete');assert.equal(report.summary.evidence.checksRerun,false);assert.deepEqual(report.summary.nodes,r.summary.nodes);
 assert.deepEqual(counts(d),beforeCounts);assert.deepEqual(snap(d),beforeSnap);
}
function stale(d){
 const r=neutral(d,()=>cliRun(d,'resume'));assert.notEqual(r.exit,0);assert.notEqual(r.summary?.status,'complete');
 if(r.summary){assert.equal(r.summary.evidence.status,'stale');assert.equal(r.summary.evidence.checksRerun,false);assert.ok(Object.values(r.summary.nodes).some(n=>!!n.historicalReceipt&&!n.receipt));}
 const report=cliRun(d,'report');assert.notEqual(report.summary.status,'complete');assert.equal(report.summary.evidence?.status,'stale');return r;
}
function noNewIncomplete(d){const c=counts(d);const r=cliRun(d,'resume');assert.notEqual(r.exit,0);assert.notEqual(r.summary?.status,'complete');assert.deepEqual(counts(d),c);}
test('previously finalized exact single receipt remains terminal after actual original lifetime expiry, twice',()=>{const d=clone(one,'fresh-one');fresh(d);fresh(d);});
test('previously finalized exact two-stage DAG remains terminal after original cap, with both receipts preserved',()=>{const d=clone(multi,'fresh-multi');fresh(d);});
test('expired changed output stays historical; exact restoration returns prior completion without restarting',()=>{const d=clone(one,'output-drift');fs.writeFileSync(path.join(d,'a.txt'),'43');stale(d);fs.writeFileSync(path.join(d,'a.txt'),'42');fresh(d);});
test('expired predecessor drift makes its dependent stale; exact restoration preserves both immutable receipts',()=>{const d=clone(multi,'predecessor-drift');fs.writeFileSync(path.join(d,'a.txt'),'43');const r=stale(d);if(r.summary){assert.equal(r.summary.nodes.a.receipt,null);assert.equal(r.summary.nodes.b.receipt,null);}fs.writeFileSync(path.join(d,'a.txt'),'42');fresh(d);});
test('expired protected check bytes mismatch and restore without rerunning unsafe or out-of-window check',()=>{const d=clone(one,'protected-drift'),p=path.join(d,'check.cjs'),b=fs.readFileSync(p);fs.appendFileSync(p,'\n// changed\n');stale(d);fs.writeFileSync(p,b);fresh(d);});
test('expired changed plan rejects existing receipt and never resets cap or executes a worker',()=>{const d=clone(one,'plan-drift'),p=path.join(d,'agora.json'),b=fs.readFileSync(p),v=JSON.parse(b);v.objective='different plan';fs.writeFileSync(p,JSON.stringify(v));const r=neutral(d,()=>cliRun(d,'resume'));assert.notEqual(r.exit,0);assert.notEqual(r.summary?.status,'complete');assert.notEqual(cliRun(d,'report').summary.status,'complete');fs.writeFileSync(p,b);fresh(d);});
test('expired final receipt without scoped input digest cannot become falsely current',()=>{const d=clone(one,'missing-review-binding');tamper(d,s=>delete s.nodes.a.receipt.reviewInputDigest);stale(d);});
test('expired final receipt claiming unrelated reviewer session cannot become falsely current',()=>{const d=clone(one,'bad-reviewer');tamper(d,s=>s.nodes.a.receipt.reviewerSession='fictional-session');stale(d);});
test('expired status-only tamper of actually unfinished all-done state is never promoted',()=>{const d=clone(one,'unfinished-finalization');tamper(d,s=>{s.status='running';s.stopReason=null;});noNewIncomplete(d);});
test('expired partial graph does not make another producer or review dispatch',()=>noNewIncomplete(clone(partial,'partial-copy')));
test('expired uncertain nonrepeatable producer never runs again',()=>noNewIncomplete(clone(unknown,'unknown-copy')));
test('expired finalized status contradicted by unresolved integration evidence is not current',()=>{const d=clone(one,'pending-contradiction');tamper(d,s=>s.ancestorContradictions=[{status:'pending',affected:['a']}]);stale(d);});
test('expired matching fallback body is not primary proof authorizing a fresh terminal decision',()=>{const d=clone(one,'backup-only');fs.copyFileSync(statep(d),statep(d)+'.bak');fs.copyFileSync(statep(d)+'.sha256',statep(d)+'.bak.sha256');fs.writeFileSync(statep(d),'torn');stale(d);});
test('explicit within-window resume still reruns trusted check as before',()=>{const x=make('within-window',{windowSec:60});const c=counts(x.d),r=cliRun(x.d,'resume');assert.equal(r.exit,0,JSON.stringify(r));assert.equal(r.summary.status,'complete');assert.equal(r.summary.terminalSnapshot,undefined);assert.equal(counts(x.d).dispatch,c.dispatch);assert.ok(counts(x.d).check>c.check);});
