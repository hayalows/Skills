import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const cli=process.env.AGORA_CLI_TEST||fileURLToPath(new URL('../scripts/agora.mjs',import.meta.url));
const baseline=process.env.AGORA_FLAG_BASELINE==='1';
const host=String.raw`#!/usr/bin/env node
const fs=require('node:fs'),q=JSON.parse(fs.readFileSync(0,'utf8')),L=process.env.CASE_LOG;
const old=fs.existsSync(L)?fs.readFileSync(L,'utf8').trim().split('\n').filter(Boolean):[];
fs.appendFileSync(L,q.role+'\n');let text='Written local fixture.';
if(!q.readOnly){
 fs.writeFileSync('out.txt','42');
 if(process.env.CASE_SEED==='stop'&&!old.length)fs.writeFileSync('.agora/STOP','fixture stopped');
} else {
 const line=q.prompt.split('\n').find(x=>x.startsWith('Review binding: ')),b=JSON.parse(line.slice(16));
 text=JSON.stringify({...b,verdict:'pass',reason:'Checked 42 from local fixture.'});
}
console.log(JSON.stringify({ok:true,text,sessionId:'fixture-'+(old.length+1),costUsd:.001}));
`;
function snapshot(dir){
 const entries={};function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  const f=path.join(d,e.name),n=path.relative(dir,f);if(e.isDirectory()){entries[n+'/']='directory';walk(f)}else entries[n]=createHash('sha256').update(fs.readFileSync(f)).digest('hex');
 }}walk(dir);return entries;
}
function fixture(t,{seed='',writePlan=true}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-cli-flags-public-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const p=x=>path.join(dir,x),log=p('calls.log');fs.writeFileSync(p('host.cjs'),host,{mode:0o700});
 fs.writeFileSync(p('check.cjs'),"const fs=require('node:fs');process.exit(fs.readFileSync('out.txt','utf8')==='42'?0:7)");
 const spec={objective:'Only local fixture output',platform:'external',allowedPlatforms:['external'],verification:{mode:'independent',interruptPolicy:'retry-repeatable',protectedFiles:['check.cjs']},limits:{maxSessions:6,maxCycles:3,maxAttemptsPerNode:3,budgetUsd:1,estCostPerAgent:.001,windowSec:80},criteria:[{id:'goal',description:'Render 42',artifacts:['out.txt'],check:[process.execPath,'check.cjs']}]};
 if(writePlan)fs.writeFileSync(p('agora.json'),JSON.stringify(spec));
 const run=(...args)=>{const r=spawnSync(process.execPath,[cli,...args],{cwd:dir,encoding:'utf8',timeout:30000,env:{...process.env,AGORA_WORKER:p('host.cjs'),CASE_LOG:log,CASE_SEED:seed}});assert.ifError(r.error);let value;try{value=JSON.parse(r.stdout)}catch{}return {r,value,raw:r.stdout+r.stderr}};
 const calls=()=>fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n').filter(Boolean):[];
 const stop=()=>{const a=run('start',dir,'--json');assert.equal(a.value?.status,'cancelled',a.raw);assert.equal(calls().length,1,a.raw);assert(fs.existsSync(p('.agora/STOP')));return a};
 return {dir,p,run,calls,stop};
}
const coldCases=[
 ['--max-sessions','1'],['--max-sessions=1'],['--maxSessions','1'],['--window-sec','1'],['--session-timeout','1'],['--max-attempts-per-node','1'],['--concurrency','1'],
 ['--budget=0'],['--max-cycles=1'],['--budget','1','--budget','0']
];
for(const flags of coldCases)test('unsupported/ambiguous start fails before any mutation: '+flags.join(' '),t=>{
 const x=fixture(t),before=snapshot(x.dir);const r=x.run('start',x.dir,'--json',...flags);
 if(baseline){assert.equal(r.value?.status,'complete',r.raw);assert.deepEqual(x.calls(),['worker','verifier']);return;}
 assert.notEqual(r.r.status,0,r.raw);assert.match(r.raw,/unsupported|repeated|duplicate|use|option/i);assert.equal(x.calls().length,0);assert.deepEqual(snapshot(x.dir),before);
});
if(!baseline){
 for(const flags of [['--budget'],['--budget','--json'],['--budget',''],['--budget','NaN'],['--budget','-1'],['--max-cycles','0'],['--max-cycles','1.5'],['--profile','not-a-profile'],['--platform','not-a-host'],['--check','node'],['--max-cycles','1','--max-cycles','2'],['extra-directory']])test('malformed start rejected before mutation: '+JSON.stringify(flags),t=>{
  const x=fixture(t),before=snapshot(x.dir);const r=x.run('start',x.dir,'--json',...flags);assert.notEqual(r.r.status,0,r.raw);
  assert.match(r.raw,/option|argument|budget|max-cycles|profile|platform|directory/i);assert.deepEqual(snapshot(x.dir),before);assert.equal(x.calls().length,0);
 });
}
for(const flags of [['--budget','0'],['--max-sessions','1'],['--budget=0'],['--max-cycles','1'],['--platform','external'],['--profile','standard']])test('resume with unsupported flags never clears STOP or dispatches: '+flags.join(' '),t=>{
 const x=fixture(t,{seed:'stop'});x.stop();const before=snapshot(x.dir);const r=x.run('resume',x.dir,'--json',...flags);
 if(baseline){assert(!fs.existsSync(x.p('.agora/STOP')),r.raw);assert.ok(x.calls().length>1,r.raw);return;}
 assert.notEqual(r.r.status,0,r.raw);assert.match(r.raw,/unsupported|option/i);assert.deepEqual(snapshot(x.dir),before);assert.equal(x.calls().length,1);assert(fs.existsSync(x.p('.agora/STOP')));
 const good=x.run('resume',x.dir,'--json');assert.equal(good.value?.status,'complete',good.raw);
});
if(!baseline){
 test('documented start split options and json are accepted',t=>{
  const x=fixture(t),r=x.run('start',x.dir,'--json','--budget','.002','--max-cycles','1','--profile','standard','--platform','external');assert.equal(r.value?.status,'complete',r.raw);assert.equal(r.value.spentUsd,.002);assert.deepEqual(x.calls(),['worker','verifier']);
 });
 test('zero budget remains a legitimate explicit start limit',t=>{
  const x=fixture(t),r=x.run('start',x.dir,'--budget','0');assert.equal(r.value?.status,'budget-stop',r.raw);assert.equal(x.calls().length,0);
 });
 test('cwd start/resume with no extra arguments remain valid',t=>{
  const x=fixture(t,{seed:'stop'}),a=x.run('start');assert.equal(a.value?.status,'cancelled',a.raw);const b=x.run('resume');assert.equal(b.value?.status,'complete',b.raw);
 });
 test('omitted directory with flags gets clear directory-first usage and no mutation',t=>{
  const x=fixture(t),before=snapshot(x.dir),r=x.run('start','--max-sessions','1');assert.notEqual(r.r.status,0,r.raw);assert.match(r.raw,/directory|option/i);assert.deepEqual(snapshot(x.dir),before);
 });
 for(const cmd of ['init','run'])test('quick '+cmd+' preserves literal checker resource-like argv after --check',t=>{
  const x=fixture(t,{writePlan:false});const tail=[process.execPath,'check.cjs','--max-sessions','1','--budget=0','--json','--max-cycles','1','--profile','odd'];
  const r=x.run(cmd,'local fixture','--platform','external','--artifact','out.txt','--protect','check.cjs','--max-sessions','2','--check',...tail);
  assert.equal(r.r.status,0,r.raw);const p=JSON.parse(fs.readFileSync(x.p('agora.json'),'utf8'));assert.deepEqual(p.criteria[0].check,tail);assert.equal(p.limits.maxSessions,2);assert.equal(x.calls().length,cmd==='init'?0:2);
 });
}

