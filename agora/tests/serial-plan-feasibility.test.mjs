import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cli=fileURLToPath(new URL('../scripts/agora.mjs',import.meta.url));
function setup(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-feasibility-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const invoke=(...args)=>spawnSync(process.execPath,[cli,...args],{cwd:dir,encoding:'utf8',timeout:10000});
  const write=(name,data)=>fs.writeFileSync(path.join(dir,name),typeof data==='string'?data:JSON.stringify(data));
  return {dir,invoke,write};
}
function spec(limits={}){
  return {objective:'Produce three independent outputs',platform:'external',
    limits:{windowSec:1200,sessionTimeoutSec:600,maxSessions:6,budgetUsd:0.125,...limits},
    verification:{mode:'independent',protectedFiles:['check.mjs']},
    criteria:['a','b','c'].map(id=>({id,description:id,artifacts:[id+'.json'],check:[process.execPath,'check.mjs',id]}))};
}
test('EVENTFLOW-like sizing warns without claiming a mandatory minimum runtime',t=>{
  const {dir,invoke,write}=setup(t);write('plan.json',spec());
  const r=invoke('assess-plan','plan.json','--json');
  assert.equal(r.status,0,r.stderr);const v=JSON.parse(r.stdout),f=v.feasibility;
  assert.equal(v.status,'SERIAL_EXECUTABLE_CHECKS_DECLARED');assert.equal(v.artifactExecutionVerified,false);
  assert.equal(f.minimumDispatches,6);assert.equal(f.minimumCheckRuns,12);
  assert.equal(f.firstPassDispatchTimeoutSumSec,3600);assert.equal(f.firstPassCheckTimeoutSumSec,1440);
  assert.equal(f.firstPassTimeoutSumSec,5040);assert.equal(f.authorizedDispatchTimeoutSumSec,3600);
  assert.ok(f.issues.some(x=>x.code==='WINDOW_BELOW_DISPATCH_CEILINGS'&&/Faster returns/.test(x.message)));
  assert.ok(f.issues.some(x=>x.code==='WINDOW_BELOW_FIRST_PASS_CEILINGS'));
  assert.deepEqual(fs.readdirSync(dir),['plan.json']);
});
test('physical capacity shortfalls, suspicious checks and configured timing are separate findings',t=>{
  const {invoke,write}=setup(t);const p=spec({windowSec:10,sessionTimeoutsSec:[5,100],checkTimeoutSec:20,maxSessions:5,maxCycles:2});
  p.criteria[0].check=['node','-e','process.exit(0);'];p.verification.protectedFiles=[];write('plan.json',p);
  const r=invoke('assess-plan','plan.json');assert.equal(r.status,0,r.stderr);const f=JSON.parse(r.stdout).feasibility;
  assert.equal(f.firstAttemptTimeoutSec,5);assert.equal(f.checkTimeoutSec,20);
  assert.equal(f.firstPassDispatchTimeoutSumSec,30);assert.equal(f.firstPassCheckTimeoutSumSec,240);
  for(const code of ['PRODUCER_CAPACITY_SHORTFALL','SESSION_CAPACITY_SHORTFALL','CHECK_TIMEOUT_ABOVE_WINDOW','POTENTIALLY_NON_ASSERTIVE_CHECK','NO_DECLARED_PROTECTED_INPUTS'])assert.ok(f.issues.some(x=>x.code===code),code);
  const req=invoke('assess-plan','plan.json','--require-execution');assert.equal(req.status,2);assert.equal(JSON.parse(req.stdout).artifactExecutionVerified,false);
});
test('quick init persists exact timeout overrides and stays offline',t=>{
  const {dir,invoke}=setup(t);const r=invoke('init','goal','--platform','external','--artifact','out.json',
    '--session-timeout-sec','30.5','--window-sec','20','--check-timeout-sec','10','--est-cost-per-agent','0.0124','--check','node','-e','process.exit(0)');
  assert.equal(r.status,0,r.stderr);const plan=JSON.parse(fs.readFileSync(path.join(dir,'agora.json'),'utf8')),v=JSON.parse(r.stdout);
  assert.equal(plan.limits.sessionTimeoutSec,30.5);assert.equal(plan.limits.windowSec,20);assert.equal(plan.limits.checkTimeoutSec,10);assert.equal(plan.limits.estCostPerAgent,0.0124);
  assert.equal(v.feasibility.firstPassTimeoutSumSec,101);assert.ok(v.feasibility.issues.some(x=>x.code==='SESSION_TIMEOUT_ABOVE_WINDOW'));
  assert.equal(fs.existsSync(path.join(dir,'.agora')),false);
});
test('quick timeout invalid values fail before any plan is created',t=>{
  const {dir,invoke}=setup(t);
  for(const [flag,value] of [['--window-sec','0'],['--session-timeout-sec','Infinity'],['--check-timeout-sec','1.3'],['--check-timeout-sec','3601']]){
    const r=invoke('init','goal','--platform','external','--artifact','out.json',flag,value,'--check','node','--version');assert.equal(r.status,1);
    assert.equal(fs.existsSync(path.join(dir,'agora.json')),false);
  }
});
test('start emits sizing warning before the first dispatch and leaves JSON result clean',t=>{
  // No live provider: missing external adapter yields a controlled failure.
  const {dir,invoke,write}=setup(t);
  const p=spec({maxCycles:1,maxSessions:1});delete p.limits.sessionTimeoutsSec;
  write('check.mjs','process.exit(0)');write('agora.json',p);
  const old=process.env.AGORA_WORKER;delete process.env.AGORA_WORKER;
  let r;try{r=invoke('start','.','--json')}finally{if(old!==undefined)process.env.AGORA_WORKER=old;}
  assert.notEqual(r.status,0);assert.match(r.stderr,/AGORA plan warning \[SESSION_CAPACITY_SHORTFALL\]/);
  assert.match(r.stderr,/AGORA plan warning \[WINDOW_BELOW_DISPATCH_CEILINGS\]/);
  if(r.stdout.trim())assert.doesNotThrow(()=>JSON.parse(r.stdout));
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'agora.json'),'utf8')).limits.windowSec,1200);
});
test('serial static inspection never executes even a declared destructive check',t=>{
  const {dir,invoke,write}=setup(t);const p=spec();p.criteria[0].check=[process.execPath,'-e',"require('node:fs').writeFileSync('EXECUTED','yes')"];
  write('plan.json',p);
  assert.equal(invoke('assess-plan','plan.json').status,0);
  assert.equal(fs.existsSync(path.join(dir,'EXECUTED')),false);
  assert.equal(fs.existsSync(path.join(dir,'.agora')),false);
});

test('oversized timers rejected at init, offline assess and cold start before ownership',t=>{
  const {dir,invoke,write}=setup(t);
  for(const [flag,value] of [['--window-sec','1e300'],['--session-timeout-sec','1e300'],['--session-timeout-sec','2147483.648']]){
    const r=invoke('init','goal','--platform','external','--artifact','out.json',flag,value,'--check','node','--version');
    assert.equal(r.status,1);assert.equal(fs.existsSync(path.join(dir,'agora.json')),false);
  }
  for(const limits of [{windowSec:1e300},{sessionTimeoutSec:1e300},{sessionTimeoutsSec:[0.5,2147483.648]}]){
    const p=spec(limits);write('agora.json',p);
    assert.equal(invoke('assess-plan','agora.json').status,1);
    assert.equal(invoke('start','.','--json').status,1);
    assert.equal(fs.existsSync(path.join(dir,'.agora')),false);
  }
});
test('timer boundary, explicit profile source and historical custom fallback remain explicit',t=>{
  const {invoke,write}=setup(t);
  const p=spec({sessionTimeoutSec:2147483.647,maxSessions:Number.MAX_SAFE_INTEGER,profile:'research'});
  write('plan.json',p);
  let r=invoke('assess-plan','plan.json');assert.equal(r.status,0,r.stderr);
  let f=JSON.parse(r.stdout).feasibility;
  assert.equal(f.windowSource,'explicit-window');assert.equal(f.profile,'research');
  assert.equal(f.authorizedDispatchTimeoutSumSec,null);
  assert.ok(f.issues.some(x=>x.code==='TIMEOUT_SUM_OUTSIDE_SAFE_MAGNITUDE'));
  delete p.limits.windowSec;p.limits.profile='custom';write('plan.json',p);
  r=invoke('assess-plan','plan.json');assert.equal(r.status,0,r.stderr);f=JSON.parse(r.stdout).feasibility;
  assert.equal(f.windowSec,900);assert.equal(f.windowSource,'standard-fallback');assert.ok(f.issues.some(x=>x.code==='CUSTOM_PROFILE_FALLBACK'));
  p.limits.windowSec=6048000;p.limits.sessionTimeoutSec=600;write('plan.json',p);
  r=invoke('assess-plan','plan.json');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).feasibility.windowSec,6048000);
});
