// Frozen black-box experiment. Real disposable subprocesses, non-model fixture executable.
// Run: node frozen-matrix.mjs <absolute root of baseline or candidate> > run.json
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {spawn,spawnSync} from 'node:child_process';import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';import {fileURLToPath} from 'node:url';
const root=path.resolve(process.argv[2]),cli=path.join(root,'agora/scripts/agora.mjs');
const fixture=fileURLToPath(new URL('./fixture-opencode.cjs',import.meta.url));
const records=[],dirs=[];
function check(id,assertion){try{assertion();records.push({id,pass:true});}catch(e){records.push({id,pass:false,reason:e.message.slice(0,190)});}}
const eq=assert.deepEqual;
function setup(options={},custom={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-rc3-benchmark-'));dirs.push(dir);
 const state=path.join(dir,'ctl');fs.mkdirSync(state);
 const env={...process.env, AGORA_OPENCODE_EXE:fixture,RC3_FIXTURE_DIR:state};delete env.AGORA_WORKER_CONTEXT;
 fs.writeFileSync(path.join(state,'controls.json'),JSON.stringify(options));
 fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify({objective:'Write the declared answer',platform:'opencode',allowedPlatforms:['opencode'],verification:{mode:'independent',reviewProtocol:'scoped-v2',protectedFiles:[]},criteria:[{id:'goal',description:'Produce 42',artifacts:['answer.txt'],check:[process.execPath,'-e',"process.exit(require('fs').readFileSync('answer.txt','utf8')==='42'?0:1)"]}],limits:{maxCycles:4,maxSessions:6,sessionTimeoutSec:8,windowSec:60,estCostPerAgent:.005,budgetUsd:.5},...custom}));
 const invoke=(cmd)=>{const r=spawnSync(process.execPath,[cli,cmd,dir,'--json'],{env,cwd:dir,encoding:'utf8',timeout:14000});if(!r.stdout?.trim())throw Error(cmd+': '+r.stderr);return {code:r.status,data:JSON.parse(r.stdout)};};
 const start=()=>spawn(process.execPath,[cli,'start',dir],{env,cwd:dir,stdio:['ignore','ignore','inherit']});
 const events=()=>fs.existsSync(path.join(state,'events.jsonl'))?fs.readFileSync(path.join(state,'events.jsonl'),'utf8').trim().split('\n').map(l=>JSON.parse(l)):[];
 return {dir,state,invoke,start,events};
}
async function killed(opts){
 const job=setup(opts);const child=job.start(),closed=once(child,'exit');let marker;
 try{
   for(let i=0;i<300;i++){try{marker=JSON.parse(fs.readFileSync(path.join(job.state,'blocked.json'),'utf8'));break;}catch{}await delay(15);}
   if(!marker)throw Error('Fixture never reached blocked state.');
   await delay(300); // allow an already received, complete event to persist; not a live model.
   child.kill('SIGKILL');await closed;
 }finally{if(child.exitCode==null&&child.signalCode==null)child.kill('SIGKILL');if(marker)try{process.kill(marker.pid,'SIGKILL');}catch{}}
 const before=job.invoke('status').data;
 const after=job.invoke('resume').data;
 return {job,before,after};
}
try{
 const job=setup();const first=job.invoke('start').data;
 const receipt=first.nodes.goal.receipt;const observations=[receipt?.producerIdentity?.identityEvidence,receipt?.reviewerIdentity?.identityEvidence];
 check('complete-stream-old-contract',()=>{eq(first.status,'complete');eq(first.sessionCount,2);eq(first.sessions,['ses_fixture1','ses_fixture2']);eq(first.reportedUsd,.002)});
 check('account-default-not-misreported-as-requested',()=>{for(const x of observations)eq(x.model.requested,null);});
 check('actual-model-bound-to-final-assistant-on-complete-stream',()=>{for(const x of observations){eq(x.model.reported,'host/ember');eq(x.model.source,'opencode-session-export');}});
 check('reported-effort-not-assumed-from-prompt',()=>{for(const x of observations){eq(x.effort.reported,'high');eq(x.independentlyAttested,false);}});
 check('dispatch-report-has-one-row-per-debit-and-real-id',()=>{eq(first.dispatches.map(x=>[x.index,x.role,x.sessionId]),[[1,'worker','ses_fixture1'],[2,'verifier','ses_fixture2']]);eq(first.counts.withSessionId,2);eq(first.counts.withoutSessionId,0)});
 check('cycles-mean-producer-attempts-not-reviewer-count',()=>{eq(first.counts.producerAttempts,1);eq(first.counts.reviewerAttempts,1);eq(first.cycles,first.counts.producerAttempts)});
 const again=job.invoke('resume').data, report=job.invoke('report').data;
 check('verified-resume-does-not-launch-or-recharge',()=>{eq(again.sessionCount,2);eq(again.spentUsd,.002);eq(job.events().length,2)});
 check('status-report-resume-agree-on-lifetime-totals',()=>{const status=job.invoke('status').data;for(const k of ['cycles','sessionCount','spentUsd'])for(const v of [report,status,again])eq(v[k],first[k]);});
 const wrong=setup({wrongExport:true}).invoke('start').data;
 check('wrong-session-export-never-identifies-model',()=>{const r=wrong.nodes.goal.receipt;eq(wrong.status,'complete');eq(r.producerIdentity.identityEvidence.model.reported,null);eq(r.reviewerIdentity.identityEvidence.model.reported,null);});
 const k=await killed({block:2,partial:2});
 check('killed-review-preserves-producer-and-second-review-is-fresh',()=>{eq(k.after.status,'complete');eq(k.after.nodes.goal.receipt.workerSession,'ses_fixture1');eq(k.after.nodes.goal.receipt.reviewerSession,'ses_fixture3');eq(k.job.events().map(x=>x.reviewer),[false,true,true]);});
 check('hard-killed-id-already-visible-in-readonly-state',()=>{assert.ok(k.before.sessions.includes('ses_fixture2'));});
 check('killed-id-preserved-and-not-certified',()=>{eq(k.after.sessions,['ses_fixture1','ses_fixture2','ses_fixture3']);const r=k.after.dispatches[1];eq(r.sessionId,'ses_fixture2');assert.notEqual(r.outcome,'pass');eq(k.after.counts.withSessionId,3);eq(k.after.counts.withoutSessionId,0)});
 check('hard-kill-saves-observed-charge-floor-exceeding-reservation',()=>{eq(k.after.reportedUsd,.002);eq(k.after.estimatedUsd,.012);eq(k.after.spentUsd,.014);});
 check('reported-plus-estimated-accounting-explicit-no-double-count',()=>{eq(k.after.costs.reportedTotalUsd,.002);eq(k.after.costs.estimatedChargeUsd,.012);eq(k.after.costs.partialLowerBoundUsd,.012);eq(k.after.costs.accountedUsd,.014);eq(k.after.costs.reservedUsd,0);const r=k.after.dispatches[1];eq(r.reportedCostUsd,null);eq(r.observedCostLowerBoundUsd,.012);eq(r.reservationUsd,.005);eq(r.accountedUsd,.012);});
 const silent=await killed({block:2,blind:2});
 check('killed-before-first-envelope-no-fabricated-id',()=>{eq(silent.after.status,'complete');eq(silent.after.sessions,['ses_fixture1','ses_fixture3']);eq(silent.after.reportedUsd,.002);eq(silent.after.estimatedUsd,.005);});
 check('unobserved-launch-explicit-with-full-count-reconciliation',()=>{eq(silent.after.sessionCount,3);eq(silent.after.counts.dispatches,3);eq(silent.after.counts.withSessionId,2);eq(silent.after.counts.withoutSessionId,1);eq(silent.after.dispatches[1].sessionId,null);eq(silent.after.dispatches.length,3);});
 const budget=setup({},{limits:{maxSessions:6,maxCycles:4,estCostPerAgent:.005,budgetUsd:.0001}});const low=budget.invoke('start');
 check('zero-dispatch-budget-stop',()=>{assert.notEqual(low.code,0);assert.notEqual(low.data.status,'complete');eq(low.data.sessionCount,0);eq(budget.events().length,0)});
 console.log(JSON.stringify({evidence:'controlled-subprocess-fixture-not-live-model',checks:records.length,passed:records.filter(r=>r.pass).length,results:records},null,2));
}finally{for(const d of dirs)fs.rmSync(d,{recursive:true,force:true});}
