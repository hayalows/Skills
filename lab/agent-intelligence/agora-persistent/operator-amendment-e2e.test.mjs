import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runController} from './controller.mjs';
import {saveCheckpoint,loadCheckpoint,loadCheckpointForRun,touchFlag} from './checkpoint.mjs';
import {adapters} from './adapters.mjs';
const cli=fileURLToPath(new URL('../../../agora/scripts/agora.mjs',import.meta.url));
const invoke=(d,args=['--max-attempts-per-node','2','--reason','Observed deterministic failure'])=>spawnSync(process.execPath,[cli,'amend',d,...args],{encoding:'utf8'});
const bindings=ctx=>JSON.parse(ctx.prompt.split('\n').find(l=>l.startsWith('Review binding: ')).slice(16));
function fixture(t,{timeout=false}={}){
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'agora-amend-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));
 const spec={objective:'Complete two dependent exact artifacts',platform:'external',allowedPlatforms:['external'],
 limits:{windowSec:90,maxAttemptsPerNode:1,maxCycles:6,maxSessions:8,budgetUsd:1},
 criteria:['a','b'].map(id=>({id,description:'Produce '+id,artifacts:[id],dependsOn:id==='b'?['a']:[],check:[process.execPath,'-e',`process.exit(require('fs').readFileSync('${id}','utf8')==='${id}'?0:1)`]})),
 verification:{mode:'independent',protectedFiles:[]}};
 fs.writeFileSync(path.join(d,'agora.json'),JSON.stringify(spec));
 let calls=0,good=false;
 t.mock.method(adapters.external,'run',async ctx=>{
   calls++;const id=ctx.title.split(' ')[1];
   if(ctx.role!=='verifier'){if(timeout&&id==='b')return {ok:false,timedOut:true,error:'transport timed out',sessionId:'s-'+calls,costUsd:.001};fs.writeFileSync(path.join(ctx.cwd,id),id==='b'&&!good?'bad':id);}
   return {ok:true,sessionId:'s-'+calls,costUsd:.001,text:ctx.role==='verifier'?JSON.stringify({...bindings(ctx),verdict:'pass',reason:'Inspected exact bytes.'}):'done'};
 });
 return {d,spec,enable:()=>good=true,count:()=>calls};
}
test('amend exhausted deterministic node, retain earlier verified receipt and all costs, then complete same goal',async t=>{
 const {d,enable,count}=fixture(t); const first=await runController(d);assert.equal(first.stopReason,'no authorized attempts remain on eligible criteria');
 const before=loadCheckpoint(d); const original=fs.readFileSync(path.join(d,'agora.json'));
 const denied=await runController(d);assert.equal(denied.status,'incomplete');assert.equal(count(),3);
 const amend=invoke(d);assert.equal(amend.status,0,amend.stderr);assert.equal(count(),3);
 const after=loadCheckpointForRun(d);assert.deepEqual(after.nodes,before.nodes);assert.deepEqual(after.ledger,before.ledger);assert.equal(after.spentUsd,before.spentUsd);
 assert.equal(after.sessionCount,before.sessionCount);assert.equal(after.signature,before.signature);assert.deepEqual(fs.readFileSync(path.join(d,'agora.json')),original);
 assert.equal(after.limits.maxAttemptsPerNode,2);assert.equal(after.limitAmendments.length,1);assert.equal(after.limitAmendments[0].priorDigest,null);assert.equal(after.observationRevision,before.observationRevision+1);
 enable();const final=await runController(d);assert.equal(final.status,'complete');assert.equal(count(),5);assert.equal(JSON.stringify(final.nodes.a.receipt),JSON.stringify(first.nodes.a.receipt));
 assert.deepEqual(final.limitAmendments,after.limitAmendments);
});
test('extend elapsed lifetime without resetting startedAt or changing receipts; chain successive explicit changes',async t=>{
 const {d}=fixture(t);await runController(d);
 let old=loadCheckpoint(d);old.startedAtMs=Date.now()-100000;old.stopReason='wall-clock limit';old.rev++;saveCheckpoint(d,old);
 let r=invoke(d,['--window-sec','120','--reason','Additional time for same goal']);assert.equal(r.status,0,r.stderr);
 r=invoke(d);assert.equal(r.status,0,r.stderr);
 const s=loadCheckpointForRun(d);assert.equal(s.startedAtMs,old.startedAtMs);assert.equal(s.limitAmendments[1].priorDigest,s.limitAmendments[0].digest);assert.deepEqual(s.nodes.a.receipt,old.nodes.a.receipt);
});
test('unknown effects and operator stop reject amendments without changing state or clearing flags',async t=>{
 const {d}=fixture(t,{timeout:true});await runController(d);
 const old=fs.readFileSync(path.join(d,'.agora','state.json'));const r=invoke(d);assert.notEqual(r.status,0);assert.deepEqual(fs.readFileSync(path.join(d,'.agora','state.json')),old);
 touchFlag(d,'STOP');assert.notEqual(invoke(d).status,0);assert.ok(fs.existsSync(path.join(d,'.agora','STOP')));
});
test('cannot authorize reductions, no-op or unbounded extensions; reject changed plan and rollback across amendment watermark',async t=>{
 const {d}=fixture(t);await runController(d);assert.notEqual(invoke(d,['--window-sec','89','--reason','reduce']).status,0);assert.notEqual(invoke(d,['--window-sec','99999999','--reason','unbounded']).status,0);assert.notEqual(invoke(d,['--max-attempts-per-node','1','--reason','no-op']).status,0);
 const p=path.join(d,'agora.json'),original=fs.readFileSync(p);const changed=JSON.parse(original);changed.objective='changed';fs.writeFileSync(p,JSON.stringify(changed));assert.notEqual(invoke(d).status,0);fs.writeFileSync(p,original);
 const old=fs.readFileSync(path.join(d,'.agora','state.json')),sha=fs.readFileSync(path.join(d,'.agora','state.json.sha256'));
 assert.equal(invoke(d).status,0);
 fs.writeFileSync(path.join(d,'.agora','state.json'),old);fs.writeFileSync(path.join(d,'.agora','state.json.sha256'),sha);
 assert.throws(()=>loadCheckpointForRun(d),/watermark/);
});
test('reject worker-context and changing amended value on ordinary runController resume',async t=>{
 const {d}=fixture(t);await runController(d);
 const denied=spawnSync(process.execPath,[cli,'amend',d,'--max-attempts-per-node','2','--reason','worker attempted'],{encoding:'utf8',env:{...process.env,AGORA_WORKER_CONTEXT:'1'}});assert.notEqual(denied.status,0);
 assert.equal(invoke(d).status,0);await assert.rejects(()=>runController(d,{limits:{maxAttemptsPerNode:3}}),/amendment/);
});
test('refuse amendments to stale verified artifacts and detect altered amendment audit records',async t=>{
 const {d}=fixture(t);await runController(d);fs.writeFileSync(path.join(d,'a'),'tampered');assert.notEqual(invoke(d).status,0);
 fs.writeFileSync(path.join(d,'a'),'a');assert.equal(invoke(d).status,0);
 const s=loadCheckpoint(d);s.limitAmendments[0].reason='changed';s.rev++;saveCheckpoint(d,s);
 assert.throws(()=>loadCheckpointForRun(d),/amendment chain/);await assert.rejects(()=>runController(d),/amendment chain/);
});
test('refuse historical unresolved dispatch even for a nominal resource stop; never acquire existing controller',async t=>{
 const {d}=fixture(t);await runController(d);const s=loadCheckpoint(d);s.inFlight={index:s.sessionCount,node:'b',role:'repair'};s.rev++;saveCheckpoint(d,s);
 assert.notEqual(invoke(d).status,0);assert.deepEqual(loadCheckpoint(d).inFlight,s.inFlight);
 const owner=path.join(d,'.agora','owner.json');fs.writeFileSync(owner,JSON.stringify({pid:process.pid,controllerId:'still-active'}));assert.notEqual(invoke(d).status,0);assert.equal(JSON.parse(fs.readFileSync(owner)).controllerId,'still-active');
});

test('an active or fenced checker cannot be amended even with a nominal eligible stop reason',async t=>{
 const {d}=fixture(t);await runController(d);
 for(const key of ['activeCheck','checkWriterFence']){
   const s=loadCheckpoint(d);delete s.activeCheck;delete s.checkWriterFence;
   s[key]={node:'b',checkDigest:'f'.repeat(64),intentAt:new Date().toISOString()};
   s.rev++;saveCheckpoint(d,s);
   const p=path.join(d,'.agora','state.json'),before=fs.readFileSync(p);
   const denied=invoke(d);assert.notEqual(denied.status,0);assert.deepEqual(fs.readFileSync(p),before);
 }
});
