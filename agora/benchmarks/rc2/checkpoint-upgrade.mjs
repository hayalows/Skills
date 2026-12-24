// Operator baseline path must be an actual separate RC1 checkout. This invokes
// both controllers and writes real checkpoints, with a local adapter fixture.
// It is NOT a native model, Windows, or billing test.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
if(!process.argv[2])throw Error('Usage: node checkpoint-upgrade.mjs <checked-out RC1 root>');
const newRoot=fileURLToPath(new URL('../../../',import.meta.url)),oldRoot=path.resolve(process.argv[2]);
if(fs.realpathSync(newRoot)===fs.realpathSync(oldRoot))throw Error('An independent RC1 checkout is required');
const oldPkg=JSON.parse(fs.readFileSync(path.join(oldRoot,'agora/package.json')));
if(oldPkg.version!=='1.0.0-rc.1')throw Error('Baseline package is not RC1');
const moduleAt=(root,name)=>import(pathToFileURL(path.join(root,'lab/agent-intelligence/agora-persistent',name)).href);
const {runController:rc1}=await moduleAt(oldRoot,'controller.mjs'),{runController:rc2}=await moduleAt(newRoot,'controller.mjs');
const oldAdapters=(await moduleAt(oldRoot,'adapters.mjs')).adapters,newAdapters=(await moduleAt(newRoot,'adapters.mjs')).adapters;
const {loadCheckpoint}=await moduleAt(newRoot,'checkpoint.mjs');
const out=[];
for(const mode of ['completed','interrupted']){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-real-rc1-upgrade-'));const stop=path.join(dir,'.agora','STOP');
 try{
  fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify({objective:'Produce the schedule cost of 42',platform:'external',allowedPlatforms:['external'],
   verification:{mode:'independent',protectedFiles:[]},limits:{maxSessions:4,maxCycles:1,maxAttemptsPerNode:3},
   criteria:[{id:'cost',description:'Put 42 in cost.txt',artifacts:['cost.txt'],check:[process.execPath,'-e',"if(require('fs').readFileSync('cost.txt','utf8')!=='42')process.exit(1)"]}]}));
  const roles=[];
  oldAdapters.external.run=async ctx=>{
   roles.push('RC1:'+ctx.role);
   if(ctx.role!=='verifier')fs.writeFileSync(path.join(dir,'cost.txt'),'42');
   if(ctx.role==='verifier'&&mode==='interrupted')fs.writeFileSync(stop,'STOP');
   return {ok:true,text:'{"verdict":"pass","reason":"cost.txt is 42"}',costUsd:.001,sessionId:'old-'+roles.length};
  };
  const initial=await rc1(dir),before=loadCheckpoint(dir);
  assert.equal(before.reviewProtocol,undefined);assert.equal(initial.status,mode==='interrupted'?'cancelled':'complete');
  if(mode==='interrupted'){assert.equal(before.nodes.cost.proposal,null);fs.unlinkSync(stop);}
  newAdapters.external.run=async ctx=>{
   roles.push('RC2:'+ctx.role);assert.equal(ctx.role,'verifier','Verified production must not be replayed on upgrade');
   const line=ctx.prompt.split('\n').find(l=>l.startsWith('Review binding: '));
   const binding=JSON.parse(line.slice(16));assert.equal(fs.readFileSync(path.join(ctx.cwd,'cost.txt'),'utf8'),'42');
   return {ok:true,text:JSON.stringify({...binding,verdict:'pass',reason:'Read cost.txt from the frozen copy: 42.'}),costUsd:.001,sessionId:'new-review'};
  };
  const after=await rc2(dir),noop=await rc2(dir);assert.equal(after.status,'complete');assert.equal(noop.sessionCount,after.sessionCount);
  assert.equal(after.nodes.cost.receipt.workerSession,'old-1');assert.equal(after.nodes.cost.receipt.reviewProtocol,mode==='completed'?'rc1-unscoped':'scoped-v2');
  assert.deepEqual(roles,mode==='completed'?['RC1:worker','RC1:verifier']:['RC1:worker','RC1:verifier','RC2:verifier']);
  out.push({fixture:mode,source:oldPkg.version,before:initial.status,after:after.status,roles,chargedSessions:after.sessionCount,reviewProtocol:after.nodes.cost.receipt.reviewProtocol});
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
console.log(JSON.stringify({fixtureAdapter:true,actualModelExecution:false,results:out},null,2));
