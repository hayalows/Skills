// Holdout: STOP can arrive BETWEEN model sessions while a real acceptance
// command is running. A cancelled check is not a substantive rejection.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=process.env.AGORA_AUDIT_ROOT||fileURLToPath(new URL('../../',import.meta.url));
const mod=n=>import(pathToFileURL(path.resolve(root,'lab/agent-intelligence/agora-persistent',n)).href);
const {runController}=await mod('controller.mjs'),{adapters}=await mod('adapters.mjs'),{touchFlag,clearFlag}=await mod('checkpoint.mjs');
for(const [name,target,targetRoles] of [['a pre-review evidence recheck','review',['worker','verifier']],['the final sweep of already-reviewed evidence','done',['worker','verifier']]]){
 test('STOP during '+name+' fences the workspace even when the checker would later pass',async t=>{
   const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-recheck-'));t.after(()=>fs.rmSync(dir,{force:true,recursive:true}));
   const p=name=>path.join(dir,name),calls=[];
   fs.writeFileSync(p('check.cjs'),`
const fs=require('node:fs');const n=JSON.parse(fs.readFileSync('.agora/state.json')).nodes.thing;
if(n.state===${JSON.stringify(target)} && !fs.existsSync('one-shot-flag')){
  fs.writeFileSync('one-shot-flag','1');
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,4000);
}
process.exit(fs.readFileSync('answer.txt','utf8')==='74'?0:1);`);
   fs.writeFileSync(p('agora.json'),JSON.stringify({objective:'Write 74.',platform:'external',allowedPlatforms:['external'],verification:{mode:'independent',protectedFiles:['check.cjs']},criteria:[{id:'thing',description:'Write 74 to answer.txt',artifacts:['answer.txt'],check:[process.execPath,'check.cjs']}],limits:{maxCycles:1,maxAttemptsPerNode:3,maxSessions:3,windowSec:20}}));
   t.mock.method(adapters.external,'run',async ctx=>{
     calls.push(ctx.role);if(ctx.role!=='verifier')fs.writeFileSync(p('answer.txt'),'74');
     const line=ctx.prompt.split('\n').find(x=>x.startsWith('Review binding: ')),binding=line?JSON.parse(line.slice(16)):{};
     return {ok:true,costUsd:0,costKnown:true,sessionId:'inflight-'+calls.length,text:JSON.stringify({...binding,verdict:'pass',reason:'The copied answer is 74.'})};
   });
   let observed=false;const watcher=setInterval(()=>{if(!observed&&fs.existsSync(p('one-shot-flag'))){observed=true;touchFlag(dir,'STOP');}},10);
   let mid;try{mid=await runController(dir);}finally{clearInterval(watcher);}
   assert.equal(observed,true,'must stop the actual acceptance subprocess');assert.equal(mid.status,'incomplete');assert.match(mid.stopReason,/writer termination unconfirmed/);
   clearFlag(dir,'STOP');const resumed=await runController(dir);assert.equal(resumed.status,'incomplete',resumed.stopReason);assert.deepEqual(calls,target==='review'?['worker']:targetRoles);
 });
}
