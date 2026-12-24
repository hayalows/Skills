import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import test from 'node:test';
import {saveCheckpoint,loadCheckpoint,loadCheckpointForRun,statePath,StateCorruptError} from './checkpoint.mjs';
function sandbox(t){const d=fs.mkdtempSync(path.join(os.tmpdir(),'agora-orphan-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;}
test('missing primary and backup bodies with surviving sidecars must never become a fresh paid run',t=>{
 const d=sandbox(t),s=statePath(d);
 saveCheckpoint(d,{rev:1});saveCheckpoint(d,{rev:2});
 fs.unlinkSync(s);fs.unlinkSync(s+'.bak');
 assert.throws(()=>loadCheckpoint(d),StateCorruptError);
});
test('partial first checkpoint publication cannot reinitialize silently',t=>{
 const d=sandbox(t),s=statePath(d);
 fs.mkdirSync(path.dirname(s));fs.writeFileSync(s+'.tmp-unfinished','partial');
 assert.throws(()=>loadCheckpoint(d),StateCorruptError);
});
test('empty control directory with owner/stop markers still means no prior checkpoint',t=>{
 const d=sandbox(t),s=statePath(d);fs.mkdirSync(path.dirname(s));
 fs.writeFileSync(path.join(path.dirname(s),'STOP'),'stopped');
 assert.throws(()=>loadCheckpoint(d),e=>e.code==='ENOENT');
});

test('watermark prevents equal-session-count fallback from rolling back known settlement',t=>{
 const d=sandbox(t),s=statePath(d);
 saveCheckpoint(d,{schema:3,revision:1,signature:'spec',sessionCount:1,spentUsd:0,reservedUsd:.005});
 saveCheckpoint(d,{schema:3,revision:2,signature:'spec',sessionCount:1,spentUsd:.08,reservedUsd:0});
 fs.writeFileSync(s,'torn');
 assert.equal(loadCheckpoint(d).spentUsd,0); // read-only diagnostic remains available
 assert.throws(()=>loadCheckpointForRun(d),/watermark or settled cost/);
});
test('unchanged charge and equal-count fallback is safe for strict revalidation',t=>{
 const d=sandbox(t),s=statePath(d);
 saveCheckpoint(d,{schema:3,revision:1,signature:'spec',sessionCount:2,spentUsd:.03});
 saveCheckpoint(d,{schema:3,revision:2,signature:'spec',sessionCount:2,spentUsd:.03});
 fs.writeFileSync(s,'torn');assert.equal(loadCheckpointForRun(d).revision,1);
});
