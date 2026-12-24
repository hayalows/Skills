// AGORA Persistent controller v6: observe -> decide -> execute -> verify ->
// checkpoint loop over real agent sessions (universal adapters).
// Scheduler decisions determine role, specialist instructions, platform,
// model, evidence context, and verification for every launched session.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { decideAllocation } from '../agora/engine.mjs';
import { classifyFailure, recoveryFor } from '../agora/failure.mjs';
import { saveCheckpoint, loadCheckpoint, hasFlag, clearFlag, writeOwner, readOwner, clearOwner, pidAlive } from './checkpoint.mjs';
import { deliverableState, runCheck, liveSignals } from './signals.mjs';
import { getAdapter, cancelAllActive, activeCount } from './adapters.mjs';

export const PROFILES = { standard: 900, deep: 3600, persistent: 21600, ultra: 86400, research: 259200, custom: null };

export const ROLES = {
  worker: { instructions: 'Complete the assigned task end to end. Verify your own output before finishing.' },
  repair: { instructions: 'You are a targeted-repair specialist. Fix ONLY the failing checks/deliverable described; do not redesign unrelated parts. Re-run the verification yourself.' },
  verifier: { instructions: 'You are an independent verifier. Check the existing deliverable against the spec critically; fix only clear defects, and state what you verified.' },
  'independent-attempt': { instructions: 'You are an independent second attempt. Ignore the previous approach entirely; choose a fresh decomposition/method and state it in one line before executing.' },
  'evidence-specialist': { instructions: 'You are an evidence specialist. Gather and verify the decisive facts first, then produce the deliverable grounded in them.' },
};

export function loadSpec(projectDir) {
  return JSON.parse(fs.readFileSync(path.join(projectDir, 'agora.json'), 'utf8'));
}

export function initState(spec) {
  const nodes = {};
  for (const c of spec.criteria) nodes[c.id] = { state: 'pending', attempts: 0, failedStrategies: [], lastCheckPass: null, lastError: null };
  return { rev: 1, schema: 2, startedAtMs: Date.now(), heartbeatAt: new Date().toISOString(), status: 'running', spentUsd: 0, reservedUsd: 0, cycles: 0, nodes, ledger: [], memory: [] };
}

function bump(state) { state.rev++; state.heartbeatAt = new Date().toISOString(); return state; }

export function buildPrompt(spec, criterion, node, memory, role) {
  const mem = (memory || []).filter(m => !m.invalidated && m.tier === 'deterministic').slice(-10)
    .map(m => `- ${m.subject} = ${m.value}`).join('\n');
  const roleDef = ROLES[role] || ROLES.worker;
  return [
    `Objective: ${spec.objective}`,
    `Your role: ${role}. ${roleDef.instructions}`,
    `Your task (criterion ${criterion.id}): ${criterion.description}`,
    criterion.deliverable ? `Write the deliverable file ${criterion.deliverable.file} in this directory.${criterion.deliverable.schema ? ` It must be JSON with required fields: ${(criterion.deliverable.schema.required || []).join(', ')}.` : ''}` : '',
    criterion.check ? `It will be verified by running: ${criterion.check.join(' ')}` : '',
    node.attempts > 0 ? `Previous attempts failed. Do NOT repeat these strategies: ${node.failedStrategies.join('; ') || 'same approach'}. Last error: ${node.lastError || 'unknown'}. Use a different approach.` : '',
    mem ? `Verified facts from earlier steps:\n${mem}` : '',
    'Verify your own work before finishing. End with a one-line summary.',
  ].filter(Boolean).join('\n');
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

function acquireOwnership(projectDir) {
  const owner = readOwner(projectDir);
  if (owner && owner.pid !== process.pid && pidAlive(owner.pid)) {
    const fresh = Date.now() - new Date(owner.heartbeatAt || 0).getTime() < 20000;
    if (fresh) throw new Error(`duplicate controller: project owned by pid ${owner.pid} (heartbeat fresh). Stop the other controller or wait for it to go stale.`);
  }
  const controllerId = crypto.randomUUID();
  writeOwner(projectDir, { pid: process.pid, controllerId, startedAt: new Date().toISOString() });
  return controllerId;
}

export async function runController(projectDir, opts = {}) {
  const spec = loadSpec(projectDir);
  const limits = { ...(spec.limits || {}), ...(opts.limits || {}) };
  const windowSec = limits.windowSec ?? PROFILES[limits.profile || 'standard'] ?? 900;
  const maxCycles = limits.maxCycles ?? 10;
  const maxAttemptsPerNode = limits.maxAttemptsPerNode ?? 3;
  const concurrency = Math.max(1, limits.concurrency ?? 1);
  const budget = limits.budgetUsd ?? Infinity;
  const estCost = limits.estCostPerAgent ?? 0.005;
  const controllerId = acquireOwnership(projectDir);

  let state;
  try { state = loadCheckpoint(projectDir); }
  catch (e) {
    if (e.code === 'ENOENT') state = initState(spec);
    else { clearOwner(projectDir, process.pid); throw e; } // corrupt: never silent reinit
  }
  // resume any nodes interrupted in 'working' as failed (attempt consumed);
  // charge the reservation conservatively since actual cost is unknown.
  for (const [nid, n] of Object.entries(state.nodes)) if (n.state === 'working') {
    n.state = 'failed'; n.lastError = 'interrupted (controller restart)';
    state.spentUsd = +(state.spentUsd + estCost).toFixed(6);
    state.ledger.push({ cycle: state.cycles, node: nid, role: 'worker', platform: null, attempt: n.attempts, sessionId: null, costUsd: estCost, costKnown: false, outcome: 'fail', failureCategory: 'tool_failure', recoveryStrategy: recoveryFor('tool_failure'), error: 'interrupted by controller restart; charged reservation' });
  }
  state.status = 'running';
  state.reservedUsd = state.reservedUsd || 0;
  const save = () => { writeOwner(projectDir, { pid: process.pid, controllerId }); saveCheckpoint(projectDir, bump(state)); };
  save();
  const startedAt = Date.now();

  const finish = status => {
    state.status = status;
    state.reservedUsd = 0;
    save();
    clearOwner(projectDir, process.pid);
    clearInterval(stopPoller);
    return summary(projectDir, spec, state);
  };

  // Mid-flight cancellation: poll STOP flag while workers run.
  let stopSeen = false;
  const stopPoller = setInterval(() => {
    if (hasFlag(projectDir, 'STOP') && activeCount() > 0) { stopSeen = true; cancelAllActive('operator-stop'); }
  }, 250);

  const timeoutFor = attempt => {
    const arr = limits.sessionTimeoutsSec;
    if (Array.isArray(arr) && arr[attempt - 1] !== undefined) return arr[attempt - 1] * 1000;
    return (limits.sessionTimeoutSec ?? 600) * 1000;
  };

  try {
    while (state.cycles < maxCycles) {
      if (hasFlag(projectDir, 'STOP')) return finish('cancelled');
      if (hasFlag(projectDir, 'PAUSE')) {
        state.status = 'paused'; save();
        while (hasFlag(projectDir, 'PAUSE') && !hasFlag(projectDir, 'STOP')) {
          if (Date.now() - startedAt > windowSec * 1000) return finish('incomplete');
          await sleep(200);
        }
        if (hasFlag(projectDir, 'STOP')) return finish('cancelled');
        state.status = 'running'; save();
      }
      if ((Date.now() - state.startedAtMs) / 1000 > windowSec) return finish('incomplete');
      if (state.spentUsd + state.reservedUsd >= budget) return finish('budget-stop');

      const ready = spec.criteria.filter(c => {
        const n = state.nodes[c.id];
        const depsDone = (c.dependsOn || []).every(d => state.nodes[d]?.state === 'done');
        return depsDone && (n.state === 'pending' || n.state === 'failed' || n.state === 'working') && n.attempts < maxAttemptsPerNode;
      });
      if (spec.criteria.every(c => state.nodes[c.id].state === 'done')) return finish('complete');
      if (ready.length === 0) return finish('incomplete');

      // Serialize nodes sharing a deliverable file (conflict-safe).
      const batches = [];
      const usedFiles = new Set();
      for (const c of ready) {
        const f = c.deliverable?.file;
        if (f && usedFiles.has(f)) { batches.push([c]); continue; }
        if (f) usedFiles.add(f);
        const last = batches[batches.length - 1];
        if (last && last.length < concurrency && !last.some(x => x.deliverable?.file === f && f)) last.push(c);
        else batches.push([c]);
      }

      let cycleProgress = false;
      let unaffordable = false;
      for (const batch of batches) {
        const jobs = [];
        for (const criterion of batch) {
          const node = state.nodes[criterion.id];
          const signals = liveSignals(state, criterion, projectDir, limits);
          const decision = decideAllocation({ ...signals, budgetLeft: Math.max(0, budget - state.spentUsd - state.reservedUsd) });
          let role = decision.roles[0] || 'worker';
          // Adaptive anti-repetition: same node failed twice -> force fresh approach role.
          const fails = state.ledger.filter(l => l.node === criterion.id && l.outcome === 'fail').length;
          if (fails >= 2) role = 'independent-attempt';
          if (node.attempts === 0) role = signals.unresolved > 0 ? 'evidence-specialist' : 'worker';

          const platformDefault = limits.platform || spec.platform || (opts.adapter && opts.adapter !== 'fake' ? opts.adapter : null) || (spec.adapter === 'fake' || opts.adapter === 'fake' ? 'fake' : 'opencode');
          const platform = criterion.platform || spec.platforms?.[criterion.id] || platformDefault;
          const allowed = !spec.allowedPlatforms || spec.allowedPlatforms.includes(platform);
          const adapter = getAdapter(platform);
          if (!allowed || !adapter) {
            node.attempts++;
            state.ledger.push({ cycle: state.cycles + 1, node: criterion.id, role, platform, attempt: node.attempts, sessionId: null, costUsd: 0, costKnown: true, outcome: 'fail', failureCategory: 'tool_failure', recoveryStrategy: recoveryFor('tool_failure'), error: `platform ${platform} not authorised/available`, signals: {}, decisionRoles: decision.roles });
            node.state = 'failed'; node.lastError = `platform ${platform} not authorised/available`;
            save();
            continue;
          }
          // Budget reservation before launch.
          if (state.spentUsd + state.reservedUsd + estCost > budget) { unaffordable = true; continue; }
          state.reservedUsd = +(state.reservedUsd + estCost).toFixed(6);
          node.attempts++;
          node.state = 'working';
          const model = criterion.model || spec.models?.[platform] || limits.models?.[platform] || null;
          const prompt = buildPrompt(spec, criterion, node, state.memory, role);
          const stepKey = node.attempts > 1 ? `${criterion.id}#${node.attempts}` : criterion.id;
          const title = `AgoraP ${path.basename(projectDir)} ${criterion.id} a${node.attempts}`;
          jobs.push((async () => {
            let result;
            if (platform === 'fake') {
              const script = spec.fakeScript || {};
              result = await adapter.run({ cwd: projectDir, prompt, step: script[stepKey] ? stepKey : criterion.id, script, timeoutMs: timeoutFor(node.attempts), role });
              if (script[stepKey] && criterion.id !== stepKey) { /* step-specific script used */ }
            } else {
              result = await adapter.run({ cwd: projectDir, prompt, title, timeoutMs: timeoutFor(node.attempts), model, role });
            }
            return { criterion, node, role, platform, model, decision, result, estCost };
          })());
        }
        save();
        const settled = await Promise.allSettled(jobs);
        for (const s of settled) {
          if (s.status === 'rejected') continue; // adapter promises should not reject; ledger gap avoided below via result handling
          const { criterion, node, role, platform, model, decision, result } = s.value;
          state.reservedUsd = Math.max(0, +(state.reservedUsd - estCost).toFixed(6));
          const costKnown = result.costKnown !== false && result.costUsd !== null && result.costUsd !== undefined;
          const charged = costKnown ? result.costUsd : estCost; // unknown cost charged at reservation (conservative)
          state.spentUsd = +(state.spentUsd + charged).toFixed(6);
          const ds = deliverableState(projectDir, criterion);
          const check = runCheck(projectDir, criterion);
          const pass = result.ok && ds.valid && check.pass !== false;
          const entry = {
            cycle: state.cycles + 1, node: criterion.id, role, platform, model, attempt: node.attempts,
            sessionId: result.sessionId, costUsd: charged, costKnown,
            outcome: pass ? 'pass' : 'fail',
            signals: { failedTests: decision.failedTests ?? undefined, expectedGain: +decision.expectedGain.toFixed(4) },
            decisionRoles: decision.roles,
            error: result.error || (pass ? null : (ds.detail || check.output || 'check failed').slice(0, 300)),
          };
          state.ledger.push(entry);
          if (pass) {
            node.state = 'done'; node.lastCheckPass = true; node.lastError = null; cycleProgress = true;
            state.memory.push({ subject: criterion.id, value: 'done', tier: criterion.check ? 'deterministic' : 'single', provenance: { sessionId: result.sessionId, node: criterion.id, platform } });
          } else {
            const category = result.cancelled ? 'tool_failure' : classifyFailure({
              toolError: !result.ok, deliverableMissing: !ds.exists,
              testsFail: check.pass === false, numericMismatch: check.pass === false && ds.valid,
            });
            const strategy = recoveryFor(category);
            if (!node.failedStrategies.includes(strategy)) node.failedStrategies.push(strategy);
            node.state = 'failed'; node.lastCheckPass = check.pass; node.lastError = entry.error;
            entry.failureCategory = category; entry.recoveryStrategy = strategy;
            if (result.timedOut) entry.timedOut = true;
            if (result.cancelled) entry.cancelled = true;
          }
          save();
        }
        if (stopSeen || hasFlag(projectDir, 'STOP')) return finish('cancelled');
        if (state.spentUsd + state.reservedUsd >= budget && state.spentUsd > 0) {
          // only stop if nothing else can be afforded
          if (state.spentUsd + estCost > budget) return finish('budget-stop');
        }
      }
      // If remaining ready work can never be afforded (spent + one reservation
      // already exceeds budget), stop now instead of spinning cycles.
      if (unaffordable && state.spentUsd + estCost > budget) return finish('budget-stop');
      // Adaptive review after the cycle.
      const doneCount = spec.criteria.filter(c => state.nodes[c.id].state === 'done').length;
      state.ledger.push({
        type: 'review', cycle: state.cycles + 1, doneCount,
        unresolved: spec.criteria.filter(c => state.nodes[c.id].state !== 'done').map(c => c.id),
        progress: cycleProgress ? 'progress' : 'no-progress',
        nextStrategy: cycleProgress ? 'continue' : 'force-alternative-on-failed-nodes',
      });
      state.cycles++;
      save();
    }
    return finish(spec.criteria.every(c => state.nodes[c.id].state === 'done') ? 'complete' : 'incomplete');
  } finally {
    clearInterval(stopPoller);
  }
}

export function summary(projectDir, spec, state) {
  return {
    status: state.status, cycles: state.cycles, spentUsd: state.spentUsd, reservedUsd: state.reservedUsd || 0,
    heartbeatAt: state.heartbeatAt || null,
    nodes: Object.fromEntries(Object.entries(state.nodes).map(([k, v]) => [k, { state: v.state, attempts: v.attempts }])),
    sessions: state.ledger.filter(l => l.sessionId).map(l => l.sessionId),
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
