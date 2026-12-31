#!/usr/bin/env node
// AGORA Persistent CLI: start/status/pause/resume/stop/inspect/report/providers/models/doctor
import fs from 'node:fs';
import path from 'node:path';
import { runController, loadSummary, loadDiagnosticSpec, diagnosticSummary, withControllerOwnership, PROFILES } from './controller.mjs';
import { loadCheckpoint, loadCheckpointForRun, loadCheckpointDiagnostic, touchFlag, clearFlag, readOwner, pidAlive, observeController } from './checkpoint.mjs';
import { liveSignals } from './signals.mjs';
import {amendLimits,parseLimitAmendmentArgs} from './operator-amendment.mjs';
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
  if(cmd==='amend'){
    if(process.env.AGORA_WORKER_CONTEXT==='1')throw Error('Worker cannot amend operator limits');
    if(!supplied||supplied.startsWith('-')||!fs.existsSync(path.join(dir,'.agora','state.json')))throw Error('Supply existing project directory before amendment options');
    const amendment=parseLimitAmendmentArgs(rest);
    const result=await withControllerOwnership(dir,controllerId=>amendLimits(dir,amendment,controllerId,PROFILES));
    console.log(JSON.stringify(result,null,2));return;
  }
  if (cmd === 'archive') {
    const folder = supplied || '.';
    if(!fs.existsSync(path.join(folder,'.agora')))throw Error('No checkpoint to archive');
    await withControllerOwnership(folder,controllerId=>{
      const state=loadCheckpointForRun(folder);
      if(state.status!=='complete')throw Error('Only completed, inactive goals can be archived');
      if(state.schema===3){
        const current=diagnosticSummary(folder,loadDiagnosticSpec(folder,state),{state,source:'primary',executionSafe:true,reason:null});
        if(current.status!=='complete')throw Error('Cannot archive: '+current.stopReason);
      }
      const history=path.join(folder,'.agora-history');
      fs.mkdirSync(history,{recursive:true});
      if(!fs.lstatSync(history).isDirectory())throw Error('Expected genuine archive directory');
      const target=fs.mkdtempSync(path.join(history,String(Date.now())+'-'));
      const plan=path.join(folder,'agora.json'),saved=path.join(target,'agora.json');
      // Move the plan FIRST. A crash between the two renames leaves the
      // original checkpoint in place but no runnable orphan job.
      let movedPlan=false;
      try{
        fs.renameSync(plan,saved);movedPlan=true;
        fs.renameSync(path.join(folder,'.agora'),path.join(target,'state'));
      }catch(err){
        if(movedPlan){
          try{
            // Exclusive restore: never clobber an independently replaced plan.
            try{fs.linkSync(saved,plan);}
            catch(e){
              if(!['EPERM','ENOTSUP','ENOSYS','EOPNOTSUPP','EXDEV'].includes(e.code))throw e;
              fs.copyFileSync(saved,plan,fs.constants.COPYFILE_EXCL);
            }
            fs.unlinkSync(saved);
          }catch{throw Error('Archive interrupted. Original checkpoint preserved; recover plan from '+saved+'. Cause: '+err.message);}
        }
        try{fs.rmdirSync(target);}catch{/* retain unexpected evidence */}
        throw err;
      }
      const archivedOwner=path.join(target,'state','owner.json');
      try{if(JSON.parse(fs.readFileSync(archivedOwner,'utf8')).controllerId===controllerId)fs.unlinkSync(archivedOwner);}catch{/* archival metadata only */}
      console.log('Archived completed goal in '+target);
    });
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
    const diagnostic = loadCheckpointDiagnostic(dir); const state = diagnostic.state; const spec = loadDiagnosticSpec(dir,state); const limits = spec?.limits || {};
    const canonical = state.schema === 3 ? diagnosticSummary(dir, spec, diagnostic) : {status: state.status, spentUsd: state.spentUsd, reservedUsd: state.reservedUsd || 0, heartbeatAt: state.heartbeatAt, cycles: state.cycles, controllerObservation:observeController(dir,state)};
    // Never inspect paths or node IDs from an unbound plan. An inconsistent
    // fallback checkpoint is likewise diagnostic-only.
    if(state.schema===3&&(!diagnostic.executionSafe||!canonical.evidence?.planMatches)){
      console.log(JSON.stringify(canonical,null,1));return;
    }
    const out = {};
    for (const c of spec.criteria) {
      const s = liveSignals(state, c, dir, limits);
      out[c.id] = { state: state.nodes[c.id].state, attempts: state.nodes[c.id].attempts, ...(state.schema === 3 ? canonical.nodes[c.id] : {}), failedStrategies: state.nodes[c.id].failedStrategies, signals: { failedTests: s.failedTests, unresolved: s.unresolved, disagreement: s.disagreement, complexity: s.complexity, budgetLeft: s.budgetLeft } };
    }
    console.log(JSON.stringify({...canonical,nodes:out}, null, 1));
  } else { console.error(`unknown command ${cmd}`); process.exit(2); }
}
main().catch(e => { console.error(String(e)); process.exit(1); });
