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
  const outs = st.ledger.filter(l => l.outcome); assert.equal(outs[0].outcome, 'fail');
  assert.equal(outs[0].failureCategory, 'missing_deliverable');
  assert.equal(outs[1].outcome, 'pass');
  assert.ok(st.nodes.c1.failedStrategies.includes('deliverable_existence_check_and_rewrite'));
});

test('schema-invalid deliverable triggers repair role on next attempt (live allocation change)', async () => {
  const dir = project(baseSpec({ fakeScript: { c1: { write: { 'out.json': '{"wrong":1}' }, costUsd: 0.001 }, 'c1#2': { write: { 'out.json': '{"ok":true}' }, costUsd: 0.001 } } }));
  const s = await runController(dir, {});
  assert.equal(s.status, 'complete');
  const st = loadCheckpoint(dir);
  assert.equal(st.ledger.filter(l => l.outcome)[1].role, 'repair');
});

test('worker crash (adapter failure) classified tool_failure and retried', async () => {
  const dir = project(baseSpec({ fakeScript: { c1: { fail: 'simulated crash', costUsd: 0.001 }, 'c1#2': { write: { 'out.json': '{"ok":true}' }, costUsd: 0.001 } } }));
  const s = await runController(dir, {});
  assert.equal(s.status, 'complete');
  const st = loadCheckpoint(dir);
  assert.equal(st.ledger.filter(l => l.outcome)[0].failureCategory, 'tool_failure');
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

// ---- Phase VI ----

test('corrupt primary+bak refuses to silently reinitialise', async () => {
  const dir = project(baseSpec({ fakeScript: { c1: { write: { 'out.json': '{"ok":true}' } } } }));
  await runController(dir, {});
  const sp = path.join(dir, '.agora', 'state.json');
  fs.writeFileSync(sp, 'CORRUPT'); fs.writeFileSync(sp + '.bak', 'CORRUPT2');
  await assert.rejects(() => runController(dir, {}), /corrupt/);
  assert.equal(fs.readFileSync(sp, 'utf8'), 'CORRUPT'); // untouched, no silent fresh state
});

test('role reaches adapter behaviour (byRole repair script)', async () => {
  const spec = baseSpec({ fakeScript: { c1: { byRole: { worker: { write: { 'out.json': '{"ok":false}' }, costUsd: 0.001 }, repair: { write: { 'out.json': '{"ok":true}' }, costUsd: 0.001 } } } } });
  spec.criteria[0].deliverable.schema = { required: ['ok'] };
  const dir = project(spec);
  const s = await runController(dir, {});
  assert.equal(s.status, 'complete');
  const st = loadCheckpoint(dir);
  assert.equal(st.ledger.filter(l => l.outcome)[0].role, 'worker');
  assert.equal(st.ledger.filter(l => l.outcome)[1].role, 'repair');
});

test('parallel independent nodes with concurrency 2 beat sequential time', async () => {
  const mk = conc => {
    const spec = baseSpec({
      limits: { budgetUsd: 5, maxCycles: 6, maxAttemptsPerNode: 2, concurrency: conc, profile: 'standard' },
      criteria: [
        { id: 'c1', description: 'a', deliverable: { file: 'a.json', schema: { required: ['v'] } } },
        { id: 'c2', description: 'b', deliverable: { file: 'b.json', schema: { required: ['v'] } } },
      ],
      fakeScript: { c1: { write: { 'a.json': '{"v":1}' }, delayMs: 500, costUsd: 0.001 }, c2: { write: { 'b.json': '{"v":2}' }, delayMs: 500, costUsd: 0.001 } },
    });
    return project(spec);
  };
  let t0 = Date.now(); await runController(mk(1), {}); const seq = Date.now() - t0;
  t0 = Date.now(); const s = await runController(mk(2), {}); const par = Date.now() - t0;
  assert.equal(s.status, 'complete');
  assert.ok(par < seq * 0.75, `parallel ${par}ms vs sequential ${seq}ms`);
});

test('budget reservation blocks second launch when first reserved', async () => {
  const spec = baseSpec({
    limits: { budgetUsd: 0.006, maxCycles: 6, maxAttemptsPerNode: 3, concurrency: 2, estCostPerAgent: 0.005, profile: 'standard' },
    criteria: [
      { id: 'c1', description: 'a', deliverable: { file: 'a.json', schema: { required: ['v'] } } },
      { id: 'c2', description: 'b', deliverable: { file: 'b.json', schema: { required: ['v'] } } },
    ],
    fakeScript: { c1: { write: { 'a.json': '{"v":1}' }, delayMs: 200 }, c2: { write: { 'b.json': '{"v":2}' }, delayMs: 200 } },
  });
  const dir = project(spec);
  const s = await runController(dir, {});
  assert.equal(s.status, 'budget-stop');
  assert.equal(s.sessions.length, 1);
});

test('timed-out session charged at reservation, costKnown false, replaced next attempt', async () => {
  const spec = baseSpec({
    limits: { budgetUsd: 1, maxCycles: 6, maxAttemptsPerNode: 3, sessionTimeoutSec: 1, estCostPerAgent: 0.004, profile: 'standard' },
    fakeScript: { c1: { timeoutAfterMs: 1, delayMs: 1200 }, 'c1#2': { write: { 'out.json': '{"ok":true}' }, costUsd: 0.001 } },
  });
  const dir = project(spec);
  const s = await runController(dir, {});
  assert.equal(s.status, 'complete');
  const st = loadCheckpoint(dir);
  assert.equal(st.ledger.filter(l => l.outcome)[0].timedOut, true);
  assert.equal(st.ledger.filter(l => l.outcome)[0].costKnown, false);
  assert.equal(st.ledger.filter(l => l.outcome)[0].costUsd, 0.004);
});

test('mid-flight STOP cancels active fake worker', async () => {
  const spec = baseSpec({ fakeScript: { c1: { write: { 'out.json': '{"ok":true}' }, delayMs: 3000, costUsd: 0.001 } } });
  const dir = project(spec);
  const p = runController(dir, {});
  await new Promise(r => setTimeout(r, 400));
  touchFlag(dir, 'STOP');
  const s = await p;
  assert.equal(s.status, 'cancelled');
  const st = loadCheckpoint(dir);
  assert.ok(st.ledger.some(l => l.cancelled));
});

test('duplicate controller with fresh heartbeat is refused', async () => {
  const dir = project(baseSpec({ fakeScript: { c1: { write: { 'out.json': '{"ok":true}' } } } }));
  const { spawn } = await import('node:child_process');
  const child = spawn('node', ['-e', 'setTimeout(()=>{},30000)'], { stdio: 'ignore' });
  try {
    const { writeOwner } = await import('./checkpoint.mjs');
    writeOwner(dir, { pid: child.pid, controllerId: 'other', startedAt: new Date().toISOString() });
    await assert.rejects(() => runController(dir, {}), /duplicate controller/);
  } finally { child.kill(); }
});

test('unauthorised platform is never launched', async () => {
  const spec = baseSpec({ allowedPlatforms: ['opencode'], criteria: [{ id: 'c1', description: 'x', platform: 'codex', deliverable: { file: 'out.json', schema: { required: ['ok'] } } }] });
  spec.limits.maxAttemptsPerNode = 1;
  const dir = project(spec);
  const s = await runController(dir, {});
  assert.equal(s.status, 'incomplete');
  const st = loadCheckpoint(dir);
  assert.ok(st.ledger.every(l => !l.sessionId));
  assert.ok(st.ledger[0].error.includes('not authorised'));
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
  assert.equal(st.ledger.filter(l => l.outcome)[0].node, 'c1');
  assert.equal(st.ledger.filter(l => l.outcome)[1].node, 'c2');
});
