import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cli=process.env.AGORA_CLI_TEST || fileURLToPath(new URL('../scripts/agora.mjs',import.meta.url));
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-observe-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const p=f=>path.join(dir,f);
  const spec={objective:'Local diagnostic fixture',platform:'external',verification:{mode:'independent',protectedFiles:['check.cjs']},limits:{budgetUsd:0,maxCycles:2,maxSessions:3},criteria:[{id:'sample',description:'Make a number',artifacts:['n.txt'],check:[process.execPath,'check.cjs']}]};
  fs.writeFileSync(p('check.cjs'),'process.exit(0)');
  const write=x=>fs.writeFileSync(p('agora.json'),JSON.stringify(x));
  write(spec);
  const run=cmd=>{
    const r=spawnSync(process.execPath,[cli,cmd,dir,'--json'],{encoding:'utf8',timeout:5000,env:{...process.env,AGORA_WORKER:p('no-worker-exists-here')}});
    assert.ifError(r.error);
    return {exit:r.status,value:r.stdout?JSON.parse(r.stdout):null,err:r.stderr};
  };
  return {dir,p,spec,write,run};
}
for(const [kind,mutate,expected] of [
  ['cycle',s=>s.criteria[0].dependsOn=['sample'],/circular dependency/i],
  ['missing dependency',s=>s.criteria[0].dependsOn=['other'],/unknown or circular dependency/i],
  ['invalid strict scope',s=>s.criteria[0].description=' ',/nonblank description/i],
  ['invalid session count',s=>s.limits.maxSessions=0,/invalid maxSessions/i],
  ['missing pinned input',s=>s.verification.protectedFiles.push('missing.txt'),/missing\.txt/i],
  ['malformed JSON',()=>{},/JSON|Expected|Unexpected/i]
]){
  test('rejected cold '+kind+' leaves no runtime metadata and a corrected plan is inspectable',t=>{
    const x=fixture(t),bad=structuredClone(x.spec);mutate(bad);x.write(bad);
    if(kind==='malformed JSON')fs.writeFileSync(x.p('agora.json'),'{');
    const rejected=x.run('start');assert.notEqual(rejected.exit,0);assert.match(rejected.err,expected);
    assert.equal(fs.existsSync(x.p('.agora')),false);
    x.write(x.spec);
    for(const cmd of ['status','inspect','report']){
      const r=x.run(cmd);assert.equal(r.exit,0,r.err);assert.equal(r.value.status,'planned');assert.equal(r.value.sessionCount,0);
    }
    assert.equal(fs.existsSync(x.p('.agora')),false);
    assert.equal(x.run('start').value?.status,'budget-stop');
  });
}
test('read-only empty preexisting metadata is not evidence of an unstarted project; orphan floor is never reset',t=>{
  const x=fixture(t);fs.mkdirSync(x.p('.agora'));
  for(const cmd of ['status','report','inspect'])assert.notEqual(x.run(cmd).exit,0);
  fs.writeFileSync(x.p('.agora/dispatch-watermark.json'),'old control evidence');
  for(const cmd of ['start','status','report','inspect']){
    const r=x.run(cmd);assert.notEqual(r.exit,0);assert.match(r.err,/orphaned checkpoint/i);
    assert.equal(fs.readFileSync(x.p('.agora/dispatch-watermark.json'),'utf8'),'old control evidence');
  }
});
test('read-only commands separate checkpoint state, local PID sample and checkpoint age',t=>{
  const x=fixture(t),before=x.run('start');assert.equal(before.value.status,'budget-stop');
  const stateFile=x.p('.agora/state.json'),ownerFile=x.p('.agora/owner.json'),snapshot=fs.readFileSync(stateFile);
  const observed=x.run('status').value.controllerObservation;
  assert.equal(observed?.checkpointStatus,'budget-stop');assert.equal(observed?.ownerRecord,'absent');
  assert.equal(observed.localPidProbe,'not-recorded');assert.ok(Number.isFinite(observed.checkpointAgeMs));assert.ok(observed.checkpointAgeMs>=0);
  const dead=spawnSync(process.execPath,['-e',''],{encoding:'utf8'});assert.equal(dead.status,0);
  const deadOwner=JSON.stringify({pid:dead.pid,controllerId:'test',heartbeatAt:new Date().toISOString()});
  fs.writeFileSync(ownerFile,deadOwner);
  for(const cmd of ['status','report','inspect']){
    const r=x.run(cmd),o=r.value.controllerObservation;assert.equal(r.exit,0,r.err);
    assert.equal(o.ownerRecord,'recorded');assert.equal(o.localPidProbe,'not-found-on-this-host');
    assert.equal(o.checkpointStatus,'budget-stop');assert.equal(r.value.status,'budget-stop');
    assert.deepEqual(fs.readFileSync(stateFile),snapshot);assert.equal(fs.readFileSync(ownerFile,'utf8'),deadOwner);
  }
  fs.writeFileSync(ownerFile,JSON.stringify({pid:process.pid,controllerId:'test'}));
  assert.equal(x.run('status').value.controllerObservation.localPidProbe,'found-on-this-host');
  fs.writeFileSync(ownerFile,'{');
  assert.equal(x.run('status').value.controllerObservation.ownerRecord,'unavailable');
  assert.equal(x.run('status').value.controllerObservation.localPidProbe,'unknown');
  assert.deepEqual(fs.readFileSync(stateFile),snapshot);
});
test('a real paused controller can exit without changing the saved status or spending a session',async t=>{
  const x=fixture(t);
  // Prevent any dispatch; no provider, child worker, or network is involved.
  fs.mkdirSync(x.p('.agora'));fs.writeFileSync(x.p('.agora/PAUSE'),'pause');
  x.spec.limits.budgetUsd=1;x.write(x.spec);
  const child=spawn(process.execPath,[cli,'start',x.dir,'--json'],{stdio:'ignore',env:{...process.env,AGORA_WORKER:x.p('no-worker-exists-here')}});
  const closed=new Promise((resolve,reject)=>{child.once('close',resolve);child.once('error',reject);});
  try{
    const end=Date.now()+5000;
    let before;
    while(Date.now()<end){
      await new Promise(r=>setTimeout(r,25));
      before=x.run('status').value;if(before?.status==='paused')break;
    }
    assert.equal(before?.status,'paused');assert.equal(before.sessionCount,0);
    assert.equal(before.controllerObservation?.localPidProbe,'found-on-this-host');
    child.kill('SIGKILL');await closed;
    for(const cmd of ['status','report','inspect']){
      const v=x.run(cmd).value;
      assert.equal(v?.status,'paused');assert.equal(v.sessionCount,0);
      assert.equal(v.controllerObservation.checkpointStatus,'paused');
      assert.equal(v.controllerObservation.localPidProbe,'not-found-on-this-host');
      assert.ok(v.controllerObservation.checkpointAgeMs>=0);
    }
  }finally{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');await closed;}
});
