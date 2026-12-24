// Scripted external host. Exercises the real lifecycle and operator STOP, not model intelligence.
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {pathToFileURL,fileURLToPath} from 'node:url';import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';import {createHash} from 'node:crypto';
import {prepare,problem,optimum,dispatch} from './schedule.mjs';
const defaultController=fileURLToPath(new URL('../../../lab/agent-intelligence/agora-persistent/controller.mjs',import.meta.url));
const controller=process.env.AGORA_BENCH_CONTROLLER||defaultController;
const digest=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('operator STOP during live external reviewer preserves repaired proposal; then a dependent plan and idempotent resume',{
 skip:process.platform==='win32'?'POSIX fixture uses an executable shebang. See README for native Windows test.':false,timeout:35000},async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'agora-realstop-')),job=path.join(root,'job');
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const seed=392072;prepare(seed,job,'external');
 const p=problem(seed),good=optimum(p).best,wrong=optimum({...p,windows:[]}).best;assert.notEqual(good.cost,wrong.cost);
 const log=path.join(root,'calls.ndjson'),reached=path.join(root,'in-review'),stop=path.join(job,'.agora','STOP');
 const fixture=path.join(root,'scripted-host.mjs');
 fs.writeFileSync(fixture,`#!/usr/bin/env node
import fs from 'node:fs';const req=JSON.parse(fs.readFileSync(0,'utf8'));const log=${JSON.stringify(log)},rr=${JSON.stringify(reached)};
const criterion=req.title.split(' ')[1],role=req.role,id=req.title.split(' ').at(-1),names=fs.readdirSync('.');const record={id,criterion,role,names};
fs.appendFileSync(log,JSON.stringify(record)+'\\n');
if(role==='verifier'&&criterion==='solver'&&!fs.existsSync(rr)){
 fs.writeFileSync(rr,'started');await new Promise(r=>setTimeout(r,8000));
}
const emit=(ok,text)=>console.log(JSON.stringify({ok,text,sessionId:'synthetic-session-'+id,costUsd:0}));
if(criterion==='solver'&&role!=='verifier'){
 const wrong=role==='worker';fs.writeFileSync('solve.mjs','// SCRIPTED TEST ONLY; not a solver.');fs.writeFileSync('schedule.json',JSON.stringify(wrong?${JSON.stringify(wrong)}:${JSON.stringify(good)}));emit(true,'synthetic output');}
else if(criterion==='dispatch'&&role!=='verifier'){fs.writeFileSync('plan.json',JSON.stringify(${JSON.stringify(dispatch(p,good))}));emit(true,'synthetic dispatch');}
else if(role==='verifier'){
 const readable=(n)=>{try{return fs.statSync(n).isFile()&&fs.readFileSync(n).length>0;}catch{return false;}};
 if(!['input.json','TASK.md','solve.mjs','schedule.json'].every(readable))throw Error('Reviewer missing required evidence');
 if(criterion==='solver'&&readable('plan.json'))throw Error('Future evidence supplied early');
 if(criterion==='dispatch'&&!readable('plan.json'))throw Error('Missing dependent plan');
 const binding=req.prompt.split('\\n').find(line=>line.startsWith('Review binding: '));
 emit(true,JSON.stringify({...(binding?JSON.parse(binding.slice(16)):{}),verdict:'pass',reason:'Inspected files required for current milestone in review workspace.'}));}
else throw Error('unexpected role');`,{mode:0o755});
 const runner=path.join(root,'runner.mjs');fs.writeFileSync(runner,`import {runController} from ${JSON.stringify(pathToFileURL(controller).href)};console.log(JSON.stringify(await runController(process.cwd())));`);
 function launch(){
  const proc=spawn(process.execPath,[runner],{cwd:job,env:{...process.env,AGORA_WORKER:fixture},stdio:['ignore','pipe','pipe']});let stdout='',stderr='';proc.stdout.on('data',b=>stdout+=b);proc.stderr.on('data',b=>stderr+=b);
  return {proc,done:new Promise((res,rej)=>{proc.on('error',rej);proc.on('close',code=>{try{if(code!==0)throw Error(stderr||stdout);res(JSON.parse(stdout));}catch(e){rej(e);}});})};
 }
 const r1=launch();t.after(()=>{if(r1.proc.exitCode===null&&!r1.proc.killed)r1.proc.kill();});
 const signal=async()=>{const until=Date.now()+10000;while(!fs.existsSync(reached)&&Date.now()<until&&r1.proc.exitCode===null)await wait(20);assert.ok(fs.existsSync(reached),'first verifier never reached');};
 await Promise.race([signal(),r1.done.then(v=>{throw Error('controller stopped early: '+v.stopReason);})]);
 const frozen=digest(path.join(job,'schedule.json'));fs.writeFileSync(stop,'operator requested stop');
 const paused=await r1.done;assert.equal(paused.status,'cancelled');fs.unlinkSync(stop);
 const done=await launch().done;assert.equal(done.status,'complete',done.stopReason);
 const calls=fs.readFileSync(log,'utf8').trim().split('\n').map(s=>JSON.parse(s));
 const roleList=calls.map(c=>c.criterion+':'+c.role);
 assert.deepEqual(roleList,['solver:worker','solver:repair','solver:verifier','solver:verifier','dispatch:worker','dispatch:verifier'],'a stopped reviewer must never replay the passed producer');
 assert.equal(done.nodes.solver.receipt.workerSession,'synthetic-session-2');assert.equal(digest(path.join(job,'schedule.json')),frozen);
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(job,'plan.json'))),dispatch(p,good));assert.equal(done.nodes.dispatch.receipt.reviewerSession,'synthetic-session-6');
 const prior=fs.readFileSync(log,'utf8');assert.equal((await launch().done).status,'complete');assert.equal(fs.readFileSync(log,'utf8'),prior);
});
