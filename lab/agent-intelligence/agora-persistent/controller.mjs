// AGORA Persistent controller: observe -> decide -> execute -> verify ->
// checkpoint loop over real agent sessions (adapter: cli | fake).
import fs from 'node:fs';
import path from 'node:path';
import { decideAllocation } from '../agora/engine.mjs';
import { classifyFailure, recoveryFor } from '../agora/failure.mjs';
import { saveCheckpoint, loadCheckpoint, hasFlag, clearFlag, flagPath } from './checkpoint.mjs';
import { deliverableState, runCheck, liveSignals } from './signals.mjs';
import { findOpencodeExe, runCliWorker, runFakeWorker } from './adapters.mjs';

export const PROFILES = { standard: 900, deep: 3600, persistent: 21600, ultra: 86400, research: 259200, custom: null };

export function loadSpec(projectDir) {
  return JSON.parse(fs.readFileSync(path.join(projectDir, 'agora.json'), 'utf8'));
}

export function initState(spec) {
  const nodes = {};
  for (const c of spec.criteria) nodes[c.id] = { state: 'pending', attempts: 0, failedStrategies: [], lastCheckPass: null, lastError: null };
  return { rev: 1, schema: 1, startedAtMs: Date.now(), status: 'running', spentUsd: 0, cycles: 0, nodes, ledger: [], memory: [] };
}

function bump(state) { state.rev++; return state; }

function buildPrompt(spec, criterion, node, stateMeta) {
  const mem = (stateMeta.memory || []).filter(m => m.tier === 'deterministic').slice(-10)
    .map(m => `- ${m.subject} = ${m.value}`).join('\n');
  return [
    `Objective: ${spec.objective}`,
    `Your task (criterion ${criterion.id}): ${criterion.description}`,
    criterion.deliverable ? `Write the deliverable file ${criterion.deliverable.file} in this directory.${criterion.deliverable.schema ? ` It must be JSON with required fields: ${(criterion.deliverable.schema.required || []).join(', ')}.` : ''}` : '',
    criterion.check ? `It will be verified by running: ${criterion.check.join(' ')}` : '',
    node.attempts > 0 ? `Previous attempts failed. Do NOT repeat these strategies: ${node.failedStrategies.join('; ') || 'same approach'}. Last error: ${node.lastError || 'unknown'}. Use a different approach.` : '',
    mem ? `Verified facts from earlier steps:\n${mem}` : '',
    'Verify your own work before finishing. End with a one-line summary.',
  ].filter(Boolean).join('\n');
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function runController(projectDir, opts = {}) {
  const spec = loadSpec(projectDir);
  const limits = { ...(spec.limits || {}), ...(opts.limits || {}) };
  let windowSec = limits.windowSec ?? PROFILES[limits.profile || 'standard'] ?? 900;
  const maxCycles = limits.maxCycles ?? 10;
  const maxAttemptsPerNode = limits.maxAttemptsPerNode ?? 3;
  const adapterKind = opts.adapter || spec.adapter || 'cli';
  const exe = adapterKind === 'cli' ? (opts.exe || findOpencodeExe()) : null;
  if (adapterKind === 'cli' && !exe) throw new Error('opencode executable not found; set OPENCODE_EXE');
  const fakeScript = spec.fakeScript || {};

  let state;
  try { state = loadCheckpoint(projectDir); }
  catch { state = initState(spec); }
  state.status = 'running';
  // PAUSE/STOP flags are owned by the operator commands; do not clear here.
  saveCheckpoint(projectDir, bump(state));
  const startedAt = Date.now();

  const finish = status => { state.status = status; saveCheckpoint(projectDir, bump(state)); return summary(projectDir, spec, state); };

  while (state.cycles < maxCycles) {
    if (hasFlag(projectDir, 'STOP')) return finish('cancelled');
    if (hasFlag(projectDir, 'PAUSE')) {
      state.status = 'paused'; saveCheckpoint(projectDir, bump(state));
      while (hasFlag(projectDir, 'PAUSE') && !hasFlag(projectDir, 'STOP')) {
        if (Date.now() - startedAt > windowSec * 1000) return finish('incomplete');
        await sleep(200);
      }
      if (hasFlag(projectDir, 'STOP')) return finish('cancelled');
      state.status = 'running'; saveCheckpoint(projectDir, bump(state));
    }
    if ((Date.now() - state.startedAtMs) / 1000 > windowSec) return finish('incomplete');
    if ((state.spentUsd || 0) >= (limits.budgetUsd ?? Infinity)) return finish('budget-stop');

    const ready = spec.criteria.filter(c => {
      const n = state.nodes[c.id];
      const depsDone = (c.dependsOn || []).every(d => state.nodes[d]?.state === 'done');
      return depsDone && (n.state === 'pending' || n.state === 'failed' || n.state === 'working') && n.attempts < maxAttemptsPerNode;
    });
    const allDone = spec.criteria.every(c => state.nodes[c.id].state === 'done');
    if (allDone) return finish('complete');
    if (ready.length === 0) return finish('incomplete');

    for (const criterion of ready) {
      if (hasFlag(projectDir, 'STOP')) return finish('cancelled');
      const node = state.nodes[criterion.id];
      const signals = liveSignals(state, criterion, projectDir, limits);
      const decision = decideAllocation({ ...signals, budgetLeft: Math.max(0, (limits.budgetUsd ?? 1) - state.spentUsd) });
      const role = decision.roles[0] || 'worker';
      node.attempts++;
      node.state = 'working';
      saveCheckpoint(projectDir, bump(state));

      const prompt = buildPrompt(spec, criterion, node, state);
      const stepKey = node.attempts > 1 ? `${criterion.id}#${node.attempts}` : criterion.id;
      const title = `AgoraP ${path.basename(projectDir)} ${criterion.id} a${node.attempts}`;
      let result;
      if (adapterKind === 'cli') {
        result = await runCliWorker({ exe, cwd: projectDir, prompt, title, timeoutMs: (limits.sessionTimeoutSec ?? 600) * 1000 });
      } else {
        result = await runFakeWorker({ cwd: projectDir, prompt, step: stepKey, script: fakeScript });
        if (!fakeScript[stepKey] && fakeScript[criterion.id]) result = await runFakeWorker({ cwd: projectDir, prompt, step: criterion.id, script: fakeScript });
      }
      state.spentUsd = +((state.spentUsd || 0) + (result.costUsd || 0)).toFixed(6);

      const ds = deliverableState(projectDir, criterion);
      const check = runCheck(projectDir, criterion);
      const pass = result.ok && ds.valid && check.pass !== false;
      const entry = {
        cycle: state.cycles + 1, node: criterion.id, role, attempt: node.attempts,
        sessionId: result.sessionId, costUsd: result.costUsd || 0,
        outcome: pass ? 'pass' : 'fail',
        signals: {
          failedTests: signals.failedTests, deliverableMissing: signals.deliverableMissing,
          disagreement: signals.disagreement, unresolved: signals.unresolved,
          complexity: signals.complexity, expectedGain: +decision.expectedGain.toFixed(4),
        },
        decisionRoles: decision.roles, error: result.error || (pass ? null : (ds.detail || check.output || 'check failed').slice(0, 300)),
      };
      state.ledger.push(entry);

      if (pass) {
        node.state = 'done'; node.lastCheckPass = true; node.lastError = null;
        state.memory.push({ subject: criterion.id, value: 'done', tier: criterion.check ? 'deterministic' : 'single', provenance: { sessionId: result.sessionId, node: criterion.id } });
      } else {
        const category = classifyFailure({
          deliverableMissing: !ds.exists,
          toolError: !result.ok,
          testsFail: check.pass === false,
          numericMismatch: check.pass === false && ds.valid,
        });
        const strategy = recoveryFor(category);
        if (!node.failedStrategies.includes(strategy)) node.failedStrategies.push(strategy);
        node.state = 'failed'; node.lastCheckPass = check.pass; node.lastError = entry.error;
        entry.failureCategory = category; entry.recoveryStrategy = strategy;
      }
      saveCheckpoint(projectDir, bump(state));
      if ((state.spentUsd || 0) >= (limits.budgetUsd ?? Infinity)) return finish('budget-stop');
    }
    state.cycles++;
    saveCheckpoint(projectDir, bump(state));
  }
  const allDone = spec.criteria.every(c => state.nodes[c.id].state === 'done');
  return finish(allDone ? 'complete' : 'incomplete');
}

export function summary(projectDir, spec, state) {
  return {
    status: state.status, cycles: state.cycles, spentUsd: state.spentUsd,
    nodes: Object.fromEntries(Object.entries(state.nodes).map(([k, v]) => [k, { state: v.state, attempts: v.attempts }])),
    sessions: state.ledger.map(l => l.sessionId).filter(Boolean),
    failures: state.ledger.filter(l => l.outcome === 'fail').length,
    incompleteReasons: spec.criteria.filter(c => state.nodes[c.id].state !== 'done')
      .map(c => `${c.id}: ${state.nodes[c.id].state} (${state.nodes[c.id].lastError || 'no successful attempt'})`),
  };
}

export function loadSummary(projectDir) {
  const spec = loadSpec(projectDir);
  const state = loadCheckpoint(projectDir);
  return summary(projectDir, spec, state);
}
