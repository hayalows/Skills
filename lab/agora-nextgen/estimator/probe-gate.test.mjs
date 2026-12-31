import {test} from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
const cli=fileURLToPath(new URL('./advisory.mjs',import.meta.url));
const req={schema:'agora-live-probe-request-v1',provider:'opencode',model:'meta/muse-ember-1.1',effort:'max',maxSessions:1,timeoutSec:60,allowProviderUsage:true,profileDigest:'a'.repeat(64),probeId:'cafecafe-0123-4cde-9abc-0123456789ab'};
const canon=x=>Array.isArray(x)?'['+x.map(canon).join(',')+']':x!==null&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x);
function run(t,request){
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'agora-probe-offline-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));
 const p=path.join(d,'request.json'),marker=path.join(d,'launched'),fixture=path.join(d,process.platform==='win32'?'not-a-probe.cmd':'not-a-probe');
 fs.writeFileSync(p,canon(request));fs.writeFileSync(fixture,'#!/bin/sh\nprintf unexpected > "'+marker+'"\nexit 77\n',{mode:0o700});
 const r=spawnSync(process.execPath,[cli,'probe-plan','--request',p],{encoding:'utf8',timeout:5000,env:{...process.env,AGORA_OPENCODE_EXE:fixture,AGORA_WORKER:fixture,AGORA_CODEX_EXE:fixture}});
 assert.equal(fs.existsSync(marker),false);assert.deepEqual(fs.readdirSync(d).sort(),[path.basename(fixture),'request.json'].sort());
 let result;try{result=JSON.parse(r.stdout)}catch{result=null;}return {r,result};
}
function offline(x,status='OFFLINE_VALIDATED_ONLY'){assert.equal(x.r.status,status==='HOLD'?2:0,x.r.stderr+' '+x.r.stdout);assert.equal(x.result.status,status);assert.equal(x.result.launchAuthorized,false);assert.equal(x.result.dispatchEligible,false);assert.equal(x.result.activeProbe,false);assert.equal(x.result.liveExecutionVerified,false);assert.equal(x.result.admissionAuthority,false);}
test('complete one-session exact requested plan only validates syntax; a digest is no capability or authority',t=>{
 const x=run(t,req);offline(x);assert.equal(x.result.planningOnly,true);assert.ok(x.result.holdReasons.includes('PROFILE_NOT_LIVE_QUALIFIED'));assert.equal(x.result.estimatedTaskLatencyMs,null);assert.equal(x.result.maxSessions,1);
});
test('missing or false explicit usage, non-one session and unsafe timeout refuse before any launch',t=>{
 for(const v of [{allowProviderUsage:false},{maxSessions:2},{maxSessions:0},{timeoutSec:0},{timeoutSec:121},{timeoutSec:1.2},{timeoutSec:Number.MAX_VALUE}])offline(run(t,{...req,...v}),'HOLD');
 const {allowProviderUsage,...missing}=req;offline(run(t,missing),'HOLD');
});
test('unknown provider, aliases, missing effort, invalid profile/probe ID, and forged capability fields refuse',t=>{
 for(const v of [{provider:'auto'},{model:'latest'},{model:'meta/muse-ember-1.1#max'},{effort:'default'},{effort:''},{profileDigest:'fake'},{probeId:'not-id'},{liveQualified:true},{allowFallback:true},{credentials:'DO_NOT_READ'}])offline(run(t,{...req,...v}),'HOLD');
});
test('Gemini effort override unsupported in pinned RC2; no implicit fallback or omitted effort',t=>{
 const x=run(t,{...req,provider:'gemini',model:'gemini-example'});offline(x,'HOLD');assert.equal(x.result.reason,'EFFORT_OVERRIDE_UNSUPPORTED');
});
