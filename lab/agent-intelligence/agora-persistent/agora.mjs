#!/usr/bin/env node
// AGORA Persistent CLI: start/status/pause/resume/stop/inspect/report/providers/models/doctor
import fs from 'node:fs';
import path from 'node:path';
import { runController, loadSummary, loadSpec, diagnosticSummary, PROFILES } from './controller.mjs';
import { loadCheckpoint, loadCheckpointForRun, loadCheckpointDiagnostic, touchFlag, clearFlag, readOwner, pidAlive } from './checkpoint.mjs';
import { liveSignals } from './signals.mjs';
import { listAdapters, getAdapter } from './adapters.mjs';

const [cmd, supplied, ...rest] = process.argv.slice(2);
const dir = supplied || (['start','status','inspect','stop','resume','pause','report'].includes(cmd) ? '.' : undefined);
async function launch(folder, limits) {
  const stop = () => touchFlag(folder,'STOP');
  process.on('SIGINT',stop); process.on('SIGTERM',stop);
  try {
    const result = await runController(folder,{limits});
    console.log(JSON.stringify(result,null,2));
    if (result.status !== 'complete') process.exitCode=1;
  } finally { process.off('SIGINT',stop); process.off('SIGTERM',stop); }
}
const argVal = name => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : null; };

async function main() {
  if (!cmd || ['help','--help','-h'].includes(cmd)) {
    console.log(`AGORA Persistent
  agora run "goal" --platform codex --check node --test
  agora init "goal" --platform opencode --check python test.py
  agora start|resume|pause|stop|status|inspect|report [directory]
  agora doctor|providers|models [platform]
Run/init use the current directory. Options before --check include --budget USD,
--profile persistent and --model ID. Everything after --check is command argv.
Only run in a trusted project. Checks must be safe to rerun.`);
    return;
  }
  if (cmd === 'archive') {
    const folder = supplied || '.';
    const state = loadCheckpointForRun(folder);
    if (state.status !== 'complete' || pidAlive(readOwner(folder)?.pid)) throw Error('Only completed, inactive goals can be archived');
    const target = path.join(folder,'.agora-history',String(Date.now()));
    fs.mkdirSync(target,{recursive:true});
    fs.renameSync(path.join(folder,'.agora'),path.join(target,'state'));
    fs.renameSync(path.join(folder,'agora.json'),path.join(target,'agora.json'));
    console.log('Archived completed goal in '+target);
    return;
  }
  if (cmd === 'run' || cmd === 'init') {
    const i = rest.indexOf('--check');
    if (!dir?.trim() || i < 0 || !rest[i+1]) throw Error('Supply a goal and --check followed by a verification command');
    const options = {};
    for (let j=0;j<i;j+=2) {
      const name = rest[j];
      if (!['--platform','--profile','--budget','--model'].includes(name) || j+1>=i) throw Error('Unexpected option '+name);
      options[name] = rest[j+1];
    }
    const platform = options['--platform'];
    if (!getAdapter(platform) || platform==='fake') throw Error('Choose --platform codex, opencode, claude, gemini or external');
    const limits = {profile:options['--profile'] || 'persistent',maxCycles:12,maxAttemptsPerNode:12,budgetUsd:Number(options['--budget'] ?? 1)};
    if (!Number.isFinite(limits.budgetUsd) || limits.budgetUsd<=0 || !Object.hasOwn(PROFILES,limits.profile) || limits.profile==='custom') throw Error('Invalid profile or budget');
    const spec = {objective:dir,platform,allowedPlatforms:[platform],limits,
      models:options['--model'] ? {[platform]:options['--model']} : {},
      criteria:[{id:'goal',description:dir,check:rest.slice(i+1)}]};
    if (fs.existsSync('.agora')) throw Error('Existing AGORA directory. Resume that project or use a fresh workspace.');
    fs.writeFileSync('agora.json',JSON.stringify(spec,null,2)+'\n',{flag:'wx'});
    if (cmd==='init') { console.log('Created agora.json. Review it before start.'); return; }
    return launch('.', {});
  }
  if (cmd === 'providers' || cmd === 'doctor') {
    const list = listAdapters();
    for (const a of list) console.log(`${a.id}: available=${a.available} version=${a.version || 'n/a'} auth=${a.authStatus} caps=${(a.capabilities || []).join(',')}`);
    if (cmd === 'doctor' && dir) {
      try { const s = loadSummary(dir); console.log(`project: status=${s.status} spent=${s.spentUsd} reserved=${s.reservedUsd} nodes=${JSON.stringify(s.nodes)}`); }
      catch (e) { console.log(`project state: ${e.message}`); }
    }
    return;
  }
  if (cmd === 'models') {
    const p = argVal('--platform') || dir || 'opencode';
    const a = getAdapter(p);
    if (!a) { console.log(`unknown platform ${p}`); return; }
    const d = a.detect();
    console.log(`${p}: executable=${d.executable || 'none'} auth=${d.authStatus}`);
    console.log('model selection: via spec.models[platform], criterion.model, or --model in adapter runs; no live model listing probed by doctor.');
    return;
  }
  if (!dir) { console.error('projectDir required'); process.exit(2); }
  if (cmd === 'start') {
    const limits = {};
    const profile = argVal('--profile'); if (profile) limits.profile = profile;
    const budget = argVal('--budget'); if (budget) limits.budgetUsd = Number(budget);
    const mc = argVal('--max-cycles'); if (mc) limits.maxCycles = Number(mc);
    const platform = argVal('--platform'); if (platform) limits.platform = platform;
    return launch(dir,limits);
  } else if (cmd === 'status' || cmd === 'report') {
    console.log(JSON.stringify(loadSummary(dir), null, 1));
  } else if (cmd === 'pause') { touchFlag(dir, 'PAUSE'); console.log('paused'); }
  else if (cmd === 'resume') {
    loadCheckpoint(dir);
    clearFlag(dir,'PAUSE');
    if (pidAlive(readOwner(dir)?.pid)) { console.log('Live controller notified.'); return; }
    clearFlag(dir,'STOP');
    return launch(dir,{});
  }
  else if (cmd === 'stop') { touchFlag(dir, 'STOP'); console.log('stop requested (active sessions cancelled via adapter)'); }
  else if (cmd === 'inspect') {
    const spec = loadSpec(dir); const diagnostic = loadCheckpointDiagnostic(dir); const state = diagnostic.state; const limits = spec.limits || {};
    const canonical = state.schema === 3 ? diagnosticSummary(dir, spec, diagnostic) : {status: state.status, spentUsd: state.spentUsd, reservedUsd: state.reservedUsd || 0, heartbeatAt: state.heartbeatAt, cycles: state.cycles};
    const out = {};
    for (const c of spec.criteria) {
      const s = liveSignals(state, c, dir, limits);
      out[c.id] = { state: state.nodes[c.id].state, attempts: state.nodes[c.id].attempts, ...(state.schema === 3 ? canonical.nodes[c.id] : {}), failedStrategies: state.nodes[c.id].failedStrategies, signals: { failedTests: s.failedTests, unresolved: s.unresolved, disagreement: s.disagreement, complexity: s.complexity, budgetLeft: s.budgetLeft } };
    }
    console.log(JSON.stringify({...canonical,nodes:out}, null, 1));
  } else { console.error(`unknown command ${cmd}`); process.exit(2); }
}
main().catch(e => { console.error(String(e)); process.exit(1); });
