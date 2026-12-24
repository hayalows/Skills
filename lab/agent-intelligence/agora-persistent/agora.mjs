#!/usr/bin/env node
// AGORA Persistent CLI: start/status/pause/resume/stop/inspect/report
import { runController, loadSummary, loadSpec, PROFILES } from './controller.mjs';
import { loadCheckpoint, touchFlag, clearFlag, saveCheckpoint } from './checkpoint.mjs';
import { liveSignals } from './signals.mjs';

const [cmd, dir, ...rest] = process.argv.slice(2);
const argVal = name => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : null; };

async function main() {
  if (!cmd || !dir) { console.log('usage: agora <start|status|pause|resume|stop|inspect|report> <projectDir> [--profile X] [--budget N] [--max-cycles N]'); process.exit(cmd ? 0 : 2); }
  if (cmd === 'start') {
    const limits = {};
    const profile = argVal('--profile'); if (profile) limits.profile = profile;
    const budget = argVal('--budget'); if (budget) limits.budgetUsd = Number(budget);
    const mc = argVal('--max-cycles'); if (mc) limits.maxCycles = Number(mc);
    const adapter = argVal('--adapter'); if (adapter) limits.adapter = adapter;
    let stopping = false;
    const onSig = () => { if (!stopping) { stopping = true; touchFlag(dir, 'STOP'); } };
    process.on('SIGINT', onSig); process.on('SIGTERM', onSig);
    const spec = loadSpec(dir);
    if (spec.limits?.profile && PROFILES[spec.limits.profile] === undefined && spec.limits.profile !== 'custom') {
      console.error(`unknown profile ${spec.limits.profile}`); process.exit(2);
    }
    const s = await runController(dir, { limits, adapter: limits.adapter });
    console.log(JSON.stringify(s, null, 1));
  } else if (cmd === 'status' || cmd === 'report') {
    console.log(JSON.stringify(loadSummary(dir), null, 1));
  } else if (cmd === 'pause') { touchFlag(dir, 'PAUSE'); console.log('paused'); }
  else if (cmd === 'resume') { clearFlag(dir, 'PAUSE'); try { const st = loadCheckpoint(dir); if (st.status === 'paused') { st.status = 'running'; saveCheckpoint(dir, st); } } catch { /* not started */ } console.log('resumed'); }
  else if (cmd === 'stop') { touchFlag(dir, 'STOP'); console.log('stop requested'); }
  else if (cmd === 'inspect') {
    const spec = loadSpec(dir); const state = loadCheckpoint(dir); const limits = spec.limits || {};
    const out = {};
    for (const c of spec.criteria) {
      const s = liveSignals(state, c, dir, limits);
      out[c.id] = { state: state.nodes[c.id].state, attempts: state.nodes[c.id].attempts, failedStrategies: state.nodes[c.id].failedStrategies, signals: { failedTests: s.failedTests, unresolved: s.unresolved, disagreement: s.disagreement, complexity: s.complexity, budgetLeft: s.budgetLeft } };
    }
    console.log(JSON.stringify({ status: state.status, spentUsd: state.spentUsd, cycles: state.cycles, nodes: out }, null, 1));
  } else { console.error(`unknown command ${cmd}`); process.exit(2); }
}
main().catch(e => { console.error(String(e)); process.exit(1); });
