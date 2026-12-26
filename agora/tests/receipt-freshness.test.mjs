// Original-first tests: real strict controller; in-memory test adapter only.
// Read commands must neither dispatch sessions nor rerun a trusted check.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {adapters} from '../../lab/agent-intelligence/agora-persistent/adapters.mjs';
import {runController} from '../../lab/agent-intelligence/agora-persistent/controller.mjs';
const cli=fileURLToPath(new URL('../scripts/agora.mjs',import.meta.url));
async function project(t) {
  const parent=fs.mkdtempSync(path.join(os.tmpdir(),'agora-current-'));
  t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
  const dir=path.join(parent,'project'); fs.mkdirSync(dir);
  const file=f=>path.join(dir,f), external=path.join(parent,'policy.txt');
  fs.writeFileSync(external,'policy');
  const check="require('node:fs').appendFileSync('check-count','.');";
  fs.writeFileSync(file('accept.cjs'),check);
  const spec={objective:'Record A and B',platform:'external',allowedPlatforms:['external'],
    verification:{mode:'independent',protectedFiles:['accept.cjs'],protectedExternalFiles:[external]},
    criteria:['a','b'].map(id=>({id,description:'Record '+id,artifacts:[id+'.txt'],dependsOn:id==='b'?['a']:[],check:[process.execPath,'accept.cjs']}))};
  fs.writeFileSync(file('agora.json'),JSON.stringify(spec));let calls=0;
  t.mock.method(adapters.external,'run',async ctx=>{
    calls++;const review=ctx.role==='verifier';
    const binding=review?JSON.parse(ctx.prompt.split('\n').find(l=>l.startsWith('Review binding: ')).slice(16)):{};
    if(!review)fs.writeFileSync(file(ctx.prompt.includes('Criterion a:')?'a.txt':'b.txt'),'original');
    return {ok:true,sessionId:'test-'+calls,costUsd:0,costKnown:true,text:JSON.stringify({...binding,verdict:'pass',reason:'Observed the requested record.'})};
  });
  assert.equal((await runController(dir)).status,'complete');assert.equal(calls,4);
  const snapshots=()=>['.agora/state.json','.agora/dispatch-watermark.json','check-count'].map(f=>fs.readFileSync(file(f),'utf8'));
  return {file,external,spec,dir,snapshots,read:cmd=>JSON.parse(execFileSync(process.execPath,[cli,cmd,dir,'--json'],{encoding:'utf8'}))};
}
for(const change of ['output edited','output removed','pinned script','external input','edited plan']) {
  test(change+': stale success is withheld by all read views, with no checks or sessions',async t=>{
    const x=await project(t), before=x.snapshots();
    if(change==='output edited')fs.writeFileSync(x.file('a.txt'),'different');
    if(change==='output removed')fs.unlinkSync(x.file('b.txt'));
    if(change==='pinned script')fs.appendFileSync(x.file('accept.cjs'),' // edit');
    if(change==='external input')fs.appendFileSync(x.external,' revised');
    if(change==='edited plan')fs.writeFileSync(x.file('agora.json'),JSON.stringify({...x.spec,objective:'A different job'}));
    for(const cmd of ['status','report','inspect']){
      const report=x.read(cmd);
      assert.equal(report.status,'incomplete',cmd);
      assert.equal(report.verification.verified,false,cmd);
      assert.equal(report.checkpoint.accountingConsistent,true,cmd);
      assert.equal(report.sessionCount,4);
      assert.equal(report.nodes.b.receipt,null);
      assert.ok(report.nodes.b.historicalReceipt);
      if(change==='output removed')assert.ok(report.nodes.a.receipt,'unchanged predecessor remains current');
    }
    assert.deepEqual(x.snapshots(),before);
  });
}
test('archive refuses stale results, then restored original bytes regain current receipts without reruns',async t=>{
  const x=await project(t);const initial=x.read('status'),before=x.snapshots();
  assert.equal(initial.status,'complete');assert.ok(initial.nodes.b.receipt);
  fs.writeFileSync(x.file('a.txt'),'edited');
  const pr=spawnSync(process.execPath,[cli,'archive',x.dir],{encoding:'utf8'});
  assert.notEqual(pr.status,0);assert.ok(fs.existsSync(x.file('.agora/state.json')));assert.ok(!fs.existsSync(x.file('.agora-history')));
  fs.writeFileSync(x.file('a.txt'),'original');
  const fresh=x.read('report');assert.equal(fresh.status,'complete');assert.deepEqual(fresh.nodes.b.receipt,initial.nodes.b.receipt);assert.deepEqual(x.snapshots(),before);
});
test('ordinary archive failure retains both the run and its plan; hard interruption cannot leave a runnable orphan plan',async t=>{
  const x=await project(t),before=x.snapshots(),original=fs.readFileSync(x.file('agora.json'),'utf8');
  const preload=x.file('archive-io.cjs');
  fs.writeFileSync(preload,`const fs=require('node:fs'),p=require('node:path'),rename=fs.renameSync;
    fs.renameSync=(from,to)=>{if(p.basename(from)==='.agora'&&p.basename(to)==='state'){
      if(process.env.CRASH_AT_STATE_MOVE==='1')process.exit(77);
      throw Object.assign(new Error('simulated filesystem error'),{code:'EIO'});
    }return rename(from,to);};
    const link=fs.linkSync;fs.linkSync=(from,to)=>{if(p.basename(from)==='agora.json'&&process.env.NO_ARCHIVE_HARDLINK==='1')throw Object.assign(new Error('links unavailable'),{code:'ENOTSUP'});return link(from,to);};`);
  const fault=(crash,noLinks=false)=>spawnSync(process.execPath,['--require',preload,cli,'archive',x.dir],{encoding:'utf8',env:{...process.env,CRASH_AT_STATE_MOVE:crash?'1':'0',NO_ARCHIVE_HARDLINK:noLinks?'1':'0'}});
  assert.notEqual(fault(false).status,0);assert.deepEqual(x.snapshots(),before);assert.equal(fs.readFileSync(x.file('agora.json'),'utf8'),original);
  assert.notEqual(fault(false,true).status,0);assert.deepEqual(x.snapshots(),before);assert.equal(fs.readFileSync(x.file('agora.json'),'utf8'),original);
  assert.equal(fault(true).status,77);
  assert.ok(fs.existsSync(x.file('.agora/state.json')));assert.equal(fs.existsSync(x.file('agora.json')),false);
  const archived=fs.readdirSync(x.file('.agora-history')).map(d=>x.file(path.join('.agora-history',d,'agora.json'))).filter(d=>fs.existsSync(d));
  assert.equal(archived.length,1);assert.equal(fs.readFileSync(archived[0],'utf8'),original);
  assert.notEqual(spawnSync(process.execPath,[cli,'start',x.dir],{encoding:'utf8'}).status,0);
  assert.deepEqual(x.snapshots(),before);
});
