// Live scheduling signals derived from observed artifacts and state.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export function deliverableState(projectDir, criterion) {
  if (!criterion.deliverable) return { exists: true, valid: true, detail: 'no deliverable declared' };
  const p = path.join(projectDir, criterion.deliverable.file);
  if (!fs.existsSync(p)) return { exists: false, valid: false, detail: `missing ${criterion.deliverable.file}` };
  if (!fs.statSync(p).isFile()) return {exists:true, valid:false, detail:'Expected regular file'};
  if (criterion.deliverable.file.endsWith('.json')) {
    try {
      const o = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (criterion.deliverable.schema && (!o || Array.isArray(o) || typeof o !== 'object')) throw Error('Expected JSON object');
      const req = criterion.deliverable.schema?.required || [];
      const missing = req.filter(k => !Object.hasOwn(o,k));
      if (missing.length) return { exists: true, valid: false, detail: `schema missing fields ${missing.join(',')}` };
      for (const [k, t] of Object.entries(criterion.deliverable.schema?.types || {})) {
        if (Object.hasOwn(o,k) && (Array.isArray(o[k]) ? 'array' : o[k]===null ? 'null' : typeof o[k]) !== t) {
          return { exists: true, valid: false, detail: `field ${k} wrong type` };
        }
      }
      return { exists: true, valid: true, detail: 'schema ok' };
    } catch (e) { return { exists: true, valid: false, detail: `invalid JSON: ${e.message}` }; }
  }
  const content = fs.readFileSync(p, 'utf8');
  return { exists: true, valid: content.trim().length > 0, detail: content.trim() ? 'non-empty' : 'empty deliverable' };
}

// Run a criterion check command (argv array). Returns {pass, output}.
export function runCheck(projectDir, criterion) {
  if (!criterion.check) return { pass: null, output: 'no check declared' };
  try {
    const out = execFileSync(criterion.check[0], criterion.check.slice(1), { cwd: projectDir, stdio: 'pipe', timeout: 120000 }).toString();
    return { pass: true, output: out.slice(-2000) };
  } catch (e) {
    return { pass: false, output: String(e.stdout || '') + String(e.stderr || e.message) };
  }
}

export function liveSignals(state, criterion, projectDir, limits) {
  const node = state.nodes[criterion.id];
  const pendingDeps = (criterion.dependsOn || []).filter(d => state.nodes[d]?.state !== 'done').length;
  const contradictions = (state.memory || []).filter(m => m.contradictory).length;
  const roleHistory = state.ledger.filter(l => l.outcome === 'pass').length;
  const roleAttempts = state.ledger.filter(l => l.node === criterion.id).length;
  const ds = deliverableState(projectDir, criterion);
  return {
    failedTests: node?.lastCheckPass === false ? 1 : 0,
    deliverableMissing: !ds.exists,
    deliverableInvalid: ds.exists && !ds.valid,
    disagreement: contradictions,
    unresolved: pendingDeps + contradictions,
    verified: node?.state === 'done',
    complexity: Math.min(1, 0.3 + 0.2 * (criterion.dependsOn || []).length + (criterion.check ? 0.2 : 0)),
    histSuccess: roleAttempts ? roleHistory / Math.max(1, state.ledger.filter(l => l.outcome).length) : null,
    budgetLeft: Math.max(0, (limits.budgetUsd ?? Infinity) - (state.spentUsd || 0)),
    costPerAgent: limits.estCostPerAgent ?? 0.005,
    failedStrategies: node?.failedStrategies || [],
    elapsedSec: Math.floor((Date.now() - state.startedAtMs) / 1000),
  };
}
