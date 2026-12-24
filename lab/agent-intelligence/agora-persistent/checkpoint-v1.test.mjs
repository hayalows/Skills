import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import test from 'node:test';
import {saveCheckpoint,loadCheckpoint,statePath,StateCorruptError} from './checkpoint.mjs';
function temp(t){const d=fs.mkdtempSync(path.join(os.tmpdir(),'agora-checkpoint-v1-'));t.after(()=>fs.rmSync(d,{force:true,recursive:true}));return d;}
test('torn primary falls back only to a verified preceding generation',t=>{
  const d=temp(t), sp=statePath(d);
  saveCheckpoint(d,{rev:1,value:'first'});
  saveCheckpoint(d,{rev:2,value:'second'});
  fs.writeFileSync(sp,'torn');
  assert.equal(loadCheckpoint(d).rev,1);
  saveCheckpoint(d,{rev:3,value:'third'});
  assert.equal(loadCheckpoint(d).rev,3);
  fs.writeFileSync(sp+'.sha256','false');
  assert.equal(loadCheckpoint(d).rev,1);
  fs.writeFileSync(sp+'.bak.sha256','false');
  assert.throws(()=>loadCheckpoint(d),StateCorruptError);
});
test('control directory cannot be a symlink; outside files remain intact',{skip:process.platform==='win32'},t=>{
 const d=temp(t), outside=temp(t);
 fs.writeFileSync(path.join(outside,'state.json'),'untouched');
 fs.symlinkSync(outside,path.join(d,'.agora'),'dir');
 assert.throws(()=>saveCheckpoint(d,{rev:1}),/Invalid checkpoint directory/);
 assert.throws(()=>loadCheckpoint(d),StateCorruptError);
 assert.deepEqual(fs.readdirSync(outside),['state.json']);
 assert.equal(fs.readFileSync(path.join(outside,'state.json'),'utf8'),'untouched');
});
