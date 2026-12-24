// Independent synthetic telemetry and process-boundary tests. No model or network needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=process.env.AGORA_AUDIT_ROOT || fileURLToPath(new URL('../../../../',import.meta.url));
const cli=path.join(root,'agora/scripts/agora.mjs');
const {parseWorkerOutput:parse}=await import(pathToFileURL(path.join(root,'lab/agent-intelligence/agora-persistent/provider-output.mjs')));
const event=(type,messageID,props={})=>({type,sessionID:'ses_bound',part:{messageID,...props}});
for(const [desc,tail] of [
 ['missing message binding',[event('step_finish',undefined,{id:'end',reason:'stop'})]],
 ['earlier finish after fresh step',[event('step_start','new'),event('text','new',{text:'current verdict: fail'}),event('step_finish','old',{id:'end',reason:'stop'})]]
]){
 test('cannot use earlier review text with '+desc,()=>{
  const stream=[event('step_start','old'),event('text','old',{text:'draft verdict: pass'}),event('step_finish','old',{id:'step1',reason:'tool-calls'}),...tail];
  const result=parse('opencode',stream.map(x=>JSON.stringify(x)).join('\n'),' ',0);
  assert.notEqual(result.ok&&result.text==='draft verdict: pass',true);
 });
}

test('an acknowledged stream charge after the 64th observed change survives a hard kill',{skip:process.platform==='win32',timeout:15000},async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-observation-audit-')),exe=path.join(dir,'fixture-cli');
 // Deliberately separate chunks, including a charge above the whole budget.
 const script=`#!/usr/bin/env node
const fs=require('node:fs');
(async()=>{ if(process.argv.includes('--version')){console.log('fixture');return;}
const send=(type,part={})=>console.log(JSON.stringify({type,sessionID:'ses_costproof',part:{sessionID:'ses_costproof',messageID:'m',...part}}));
fs.writeFileSync('fixture.pid',String(process.pid));send('step_start',{id:'start'});
await new Promise(r=>setTimeout(r,60));
for(let i=0;i<71;i++){send('step_finish',{id:'step'+i,cost:i===70?1:0.001,reason:'tool-calls'});await new Promise(r=>setTimeout(r,20));}
fs.writeFileSync('stream-end','1');setInterval(()=>{},1000);})()
`;
 fs.writeFileSync(exe,script,{mode:0o700});
 const spec={objective:'Audit cost persistence',platform:'opencode',allowedPlatforms:['opencode'],limits:{maxSessions:3,maxCycles:3,budgetUsd:.5,estCostPerAgent:.005,windowSec:50},verification:{mode:'independent',protectedFiles:[],interruptPolicy:'retry-repeatable'},criteria:[{id:'goal',description:'write a result',artifacts:['out.txt'],check:[process.execPath,'-e','process.exit(0)']}]};
 fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify(spec));
 const child=spawn(process.execPath,[cli,'start'],{cwd:dir,env:{...process.env,AGORA_OPENCODE_EXE:exe},stdio:'ignore'});
 const exited=new Promise(resolve=>child.once('exit',resolve));
 try{
  for(let i=0;i<250&&!fs.existsSync(path.join(dir,'stream-end'));i++){assert.equal(child.exitCode,null);await delay(25);}
  assert.ok(fs.existsSync(path.join(dir,'stream-end')));await delay(150);
  child.kill('SIGKILL');await exited;
  const checkpoint=JSON.parse(fs.readFileSync(path.join(dir,'.agora/state.json')));
  assert.ok(checkpoint.ledger.at(-1)?.observation?.lowerBoundUsd>=1.069999,'known above-budget charge lost before provider completion');
 }finally{
  const pidFile=path.join(dir,'fixture.pid');if(fs.existsSync(pidFile)){try{process.kill(Number(fs.readFileSync(pidFile,'utf8')),'SIGKILL');}catch{}}
  if(child.exitCode===null&&!child.signalCode)child.kill('SIGKILL');await exited;
  fs.rmSync(dir,{recursive:true,force:true});
 }
});
