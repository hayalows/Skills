import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runController } from './controller.mjs';
import { loadCheckpoint, saveCheckpoint, touchFlag, clearFlag } from './checkpoint.mjs';
import { decideAllocation } from '../agora/engine.mjs';
import { liveSignals } from './signals.mjs';

function project(spec) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agora-p-'));
  fs.writeFileSync(path.join(dir, 'agora.json'), JSON.stringify(spec, null, 1));
  return dir;
}
const baseSpec = (over = {}) => ({
  objective: 'test objective',
  adapter: 'fake',
  limits: { budgetUsd: 1, maxCycles: 10, maxAttemptsPerNode: 3, sessionTimeoutSec: 30, profile: 'standard' },
  criteria: [{ id: 'c1', description: 'produce out.json', deliverable: { file: 'out.json', schema: { required: ['ok'], types: { ok: 'boolean' } } }, check: ['node', '-e', "const o=JSON.parse(require('fs').readFileSync('out.json','utf8'));process.exit(o.ok?0:1)"] }],
  ...over,
});

test('happy path completes, checkpoint valid, sessions recorded', async () => {
  const dir = project(baseSpec({ fakeScript: { c1: { write: { 'out.json': '{"ok":true}' }, costUsd: 0.002 } } }));
  const s = await runController(dir, {});
  assert.equal(s.status, 'complete');
  assert.equal(s.sessions.length, 1);
  const st = loadCheckpoint(dir);
  assert.equal(st.nodes.c1.state, 'done');
  assert.ok(Math.abs(st.spentUsd - 0.002) < 1e-9);
});

test('missing deliverable detected, routed recovery, second attempt completes', async () => {
  const dir = project(baseSpec({ fakeScript: { c1: { write: {}, costUsd: 0.001 }, 'c1#2': { write: { 'out.json': '{"ok":true}' }, costUsd: 0.001 } } }));
  const s = await runController(dir, {});
  assert.equal(s.status, 'complete');
  const st = loadCheckpoint(dir);
  assert.equal(st.ledger[0].outcome, 'fail');
  assert.equal(st.ledger[0].failureCategory, 'missing_deliverable');
  assert.equal(st.ledger[1].outcome, 'pass');
  assert.ok(st.nodes.c1.failedStrategies.includes('deliverable_existence_check_and_rewrite'));
});

test('schema-invalid deliverable triggers repair role on next attempt (live allocation change)', async () => {
  const dir = project(baseSpec({ fakeScript: { c1: { write: { 'out.json': '{"wrong":1}' }, costUsd: 0.001 }, 'c1#2': { write: { 'out.json': '{"ok":true}' }, costUsd: 0.001 } } }));
  const s = await runController(dir, {});
  assert.equal(s.status, 'complete');
  const st = loadCheckpoint(dir);
  assert.equal(st.ledger[1].role, 'repair');
});

test('worker crash (adapter failure) classified tool_failure and retried', async () => {
  const dir = project(baseSpec({ fakeScript: { c1: { fail: 'simulated crash', costUsd: 0.001 }, 'c1#2': { write: { 'out.json': '{"ok":true}' }, costUsd: 0.001 } } }));
  const s = await runController(dir, {});
  assert.equal(s.status, 'complete');
  const st = loadCheckpoint(dir);
  assert.equal(st.ledger[0].failureCategory, 'tool_failure');
});

test('budget stop is honest incomplete, no false completion', async () => {
  const spec = baseSpec({ fakeScript: { c1: { write: { 'out.json': '{"wrong":1}' }, costUsd: 0.01 } } });
  spec.limits.budgetUsd = 0.015;
  const dir = project(spec);
  const s = await runController(dir, {});
  assert.equal(s.status, 'budget-stop');
  assert.ok(s.incompleteReasons.length >= 1);
});

test('STOP flag cancels before any session', async () => {
  const dir = project(baseSpec({ fakeScript: { c1: { write: { 'out.json': '{"ok":true}' } } } }));
  touchFlag(dir, 'STOP');
  const s = await runController(dir, {});
  assert.equal(s.status, 'cancelled');
  assert.equal(s.sessions.length, 0);
});

test('PAUSE flag blocks execution until cleared, then completes', async () => {
  const dir = project(baseSpec({ fakeScript: { c1: { write: { 'out.json': '{"ok":true}' }, costUsd: 0.001 } } }));
  touchFlag(dir, 'PAUSE');
  const p = runController(dir, {});
  await new Promise(r => setTimeout(r, 300));
  const stPaused = loadCheckpoint(dir);
  assert.equal(stPaused.status, 'paused');
  clearFlag(dir, 'PAUSE');
  const s = await p;
  assert.equal(s.status, 'complete');
});

test('torn checkpoint falls back to .bak and resume continues', async () => {
  const dir = project(baseSpec({ fakeScript: { c1: { write: { 'out.json': '{"ok":true}' }, costUsd: 0.001 } } }));
  await runController(dir, {});
  const sp = path.join(dir, '.agora', 'state.json');
  fs.writeFileSync(sp, '{"rev": 999, torn'); // simulate interrupted write
  const st = loadCheckpoint(dir);
  // .bak holds the last good save before the final status write: nodes done.
  assert.equal(st.nodes.c1.state, 'done');
  assert.ok(fs.existsSync(sp + '.bak'));
});

test('impossible objective reported incomplete, attempts bounded', async () => {
  const spec = baseSpec({ fakeScript: { c1: { write: { 'out.json': '{"ok":false}' }, costUsd: 0.001 } } });
  spec.limits.maxAttemptsPerNode = 2;
  const dir = project(spec);
  const s = await runController(dir, {});
  assert.equal(s.status, 'incomplete');
  assert.equal(s.failures, 2);
  assert.ok(s.incompleteReasons[0].includes('c1'));
});

test('live signals change allocation: clean vs failed-tests state', async () => {
  const spec = baseSpec();
  const dir = project(spec);
  await runController(dir, {}).catch(() => {});
  const state = loadCheckpoint(dir);
  const criterion = spec.criteria[0];
  const clean = liveSignals({ ...state, nodes: { c1: { state: 'pending', attempts: 0, failedStrategies: [] } } }, criterion, dir, spec.limits);
  const failed = liveSignals({ ...state, nodes: { c1: { state: 'failed', attempts: 1, failedStrategies: [], lastCheckPass: false } } }, criterion, dir, spec.limits);
  assert.notEqual(decideAllocation(clean).roles.join(','), decideAllocation(failed).roles.join(','));
  assert.equal(decideAllocation(failed).roles[0], 'repair');
});

test('resume retries a node interrupted in working state', async () => {
  const dir = project(baseSpec({ fakeScript: { c1: { write: { 'out.json': '{"ok":true}' }, costUsd: 0.001 } } }));
  // seed a checkpoint with c1 stuck in working (controller killed mid-node)
  const { saveCheckpoint } = await import('./checkpoint.mjs');
  saveCheckpoint(dir, { rev: 5, schema: 1, startedAtMs: Date.now(), status: 'running', spentUsd: 0, cycles: 0, nodes: { c1: { state: 'working', attempts: 1, failedStrategies: [], lastCheckPass: null, lastError: null } }, ledger: [], memory: [] });
  const s = await runController(dir, {});
  assert.equal(s.status, 'complete');
});

test('dependent criteria execute in order (integration gate)', async () => {
  const spec = baseSpec({
    criteria: [
      { id: 'c1', description: 'produce a.json', deliverable: { file: 'a.json', schema: { required: ['v'] } } },
      { id: 'c2', description: 'produce b.json from a', dependsOn: ['c1'], deliverable: { file: 'b.json', schema: { required: ['v'] } } },
    ],
    fakeScript: { c1: { write: { 'a.json': '{"v":1}' } }, c2: { write: { 'b.json': '{"v":2}' } } },
  });
  const dir = project(spec);
  const s = await runController(dir, {});
  assert.equal(s.status, 'complete');
  const st = loadCheckpoint(dir);
  assert.equal(st.ledger[0].node, 'c1');
  assert.equal(st.ledger[1].node, 'c2');
});
