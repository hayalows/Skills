import { strictRun, strictSummary, validateStrictCold } from './strict-v1.mjs';
import {compareReceipts,expiredFinalizedWindow,expiredFinalizedProof,expiredFinalizedSummary} from './receipt-freshness.mjs';
// AGORA Persistent controller v6: observe -> decide -> execute -> verify ->
// checkpoint loop over real agent sessions (universal adapters).
// Scheduler decisions determine role, specialist instructions, platform,
// model, evidence context, and verification for every launched session.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { decideAllocation } from '../agora/engine.mjs';
import { classifyFailure, recoveryFor } from '../agora/failure.mjs';
import { touchFlag, saveCheckpoint, loadCheckpoint, loadCheckpointDiagnostic, hasFlag, clearFlag, ownerPath, writeOwner, readOwner, clearOwner, pidAlive, controlDirectoryAbsent, observeController } from './checkpoint.mjs';
import { deliverableState, runCheck, liveSignals } from './signals.mjs';
import { validateCheckTimeoutSec } from './evidence-v1.mjs';
import { getAdapter, cancelAllActive, activeCount } from './adapters.mjs';
import { serialPlanFeasibility } from './plan-feasibility.mjs';
import { validateTimeLimits } from './time-limits.mjs';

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
    "Stay in this workspace. Do not change agora.json, .agora, verification tests or permissions. Do not start a nested AGORA job, publish or deploy.",
    `Objective: ${spec.objective}`,
    `Your role: ${role}. ${roleDef.instructions}`,
    `Your task (criterion ${criterion.id}): ${criterion.description}`,
    criterion.deliverable ? `Write the deliverable file ${criterion.deliverable.file} in this directory.${criterion.deliverable.schema ? ` It must be JSON with required fields: ${(criterion.deliverable.schema.required || []).join(', ')}.` : ''}` : '',
    criterion.check ? `It will be verified by running: ${criterion.check.join(' ')}` : '',
    node.attempts > 1 ? `Previous attempts failed. Do NOT repeat these strategies: ${node.failedStrategies.join('; ') || 'same approach'}. Last error: ${node.lastError || 'unknown'}. Use a different approach.` : '',
    mem ? `Verified facts from earlier steps:\n${mem}` : '',
    'Verify your own work before finishing. End with a one-line summary.',
  ].filter(Boolean).join('\n');
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

export function validate(spec, limits) {
  if (!spec.objective?.trim() || !Array.isArray(spec.criteria) || !spec.criteria.length) throw Error('Missing objective or criteria');
  const ids = new Map();
  for (const c of spec.criteria) {
    if (typeof c.id !== 'string' || !/^[a-z0-9_.-]+$/i.test(c.id || '') || c.id in Object.prototype || ids.has(c.id)) throw Error('Invalid or duplicate criterion ID');
    if (!c.check && !c.deliverable?.file) throw Error('Each criterion needs a check or deliverable');
    if (c.check && (!Array.isArray(c.check) || !c.check.length || c.check.some(x => typeof x !== 'string'))) throw Error('Use an argv array for check');
    if (c.deliverable && (!c.deliverable.file || path.isAbsolute(c.deliverable.file) || c.deliverable.file.split(/[\\/]/).includes('..'))) throw Error('Expected relative output path');
    ids.set(c.id,c);
  }
  const seen = new Set(), visiting = new Set();
  function visit(id) {
    if (!ids.has(id) || visiting.has(id)) throw Error('Unknown or circular dependency: '+id);
    if (seen.has(id)) return;
    visiting.add(id);
    for (const dep of ids.get(id).dependsOn || []) visit(dep);
    visiting.delete(id); seen.add(id);
  }
  ids.forEach(c => visit(c.id));
  if (spec.allowedPlatforms && !Array.isArray(spec.allowedPlatforms)) throw Error('Invalid platform list');
  for (const key of ['budgetUsd','estCostPerAgent','windowSec','sessionTimeoutSec','maxCycles','maxAttemptsPerNode','concurrency']) {
    const v = limits[key];
    if (v !== undefined && (!Number.isFinite(v) || v < (key==='budgetUsd'?0:0.000001) ||
        (['maxCycles','maxAttemptsPerNode','concurrency'].includes(key) && !Number.isSafeInteger(v)))) throw Error('Invalid '+key);
  }
  if (limits.checkTimeoutSec!==undefined) validateCheckTimeoutSec(limits.checkTimeoutSec);
  if (limits.profile && !Object.hasOwn(PROFILES,limits.profile)) throw Error('Unknown profile');
  validateTimeLimits(limits);
}

function acquireOwnership(dir) {
  const file = ownerPath(dir);
  const controllerId = crypto.randomUUID();
  const temp = file + '.' + controllerId;
  const ownerDir=path.dirname(file);
  try { fs.mkdirSync(ownerDir,{mode:0o700}); }
  catch(e){if(e.code!=='EEXIST')throw e;}
  const ownerStat=fs.lstatSync(ownerDir);
  if(!ownerStat.isDirectory()||ownerStat.isSymbolicLink())throw Error('Expected genuine checkpoint directory before claiming ownership');
  fs.writeFileSync(temp, JSON.stringify({pid:process.pid,controllerId,heartbeatAt:new Date().toISOString()}), {flag:'wx'});
  try {
    function claim() {
      try { fs.linkSync(temp,file); }
      catch (err) {
        if (!['EPERM','ENOTSUP','ENOSYS','EOPNOTSUPP'].includes(err.code)) throw err;
        // Sandboxes can forbid hard links. Exclusive creation still has one
        // winner. Readers reject a partial record rather than taking it over.
        fs.writeFileSync(file,fs.readFileSync(temp),{flag:'wx'});
      }
    }
    try { claim(); }
    catch (err) {
      if (err.code !== 'EEXIST') throw err;
      const old = readOwner(dir);
      if (!old?.pid || pidAlive(old.pid)) throw Error('duplicate controller or unreadable owner record');
      // Serialize recovery of a dead owner and recheck after obtaining the guard.
      const guard = file+'.recover';
      fs.mkdirSync(guard);
      try {
        const current = readOwner(dir);
        if (!current || current.pid !== old.pid || pidAlive(current.pid)) throw Error('duplicate controller');
        fs.unlinkSync(file);
        claim();
      } finally { fs.rmdirSync(guard); }
    }
  } finally { fs.unlinkSync(temp); }
  return controllerId;
}

export async function runController(projectDir, opts = {}) {
  if(process.env.AGORA_WORKER_CONTEXT==='1') throw Error('Nested AGORA mutation is not authorized');
  // Validate a genuinely cold plan without creating control metadata. The
  // actual spec is still reloaded and revalidated under ownership: another
  // controller, an edit or archive may have won after this observation.
  fs.accessSync(path.join(projectDir,'agora.json'));
  if(controlDirectoryAbsent(projectDir)){
    const draft=loadSpec(projectDir),limits={...draft.limits,...opts.limits};
    if(draft.verification!=null&&draft.verification.mode!=='independent')throw Error('Unknown verification mode');
    validate(draft,limits);
    if(draft.verification!=null){
      validateStrictCold(path.resolve(projectDir),draft,limits);
      // Advisory before ownership/dispatch; never change or reserve limits.
      for(const issue of serialPlanFeasibility(draft,limits,PROFILES).issues)
        console.error('AGORA plan warning ['+issue.code+'] '+issue.message);
    }
  }
  return withControllerOwnership(projectDir,async controllerId=>{
    const spec=loadSpec(projectDir);
    if (spec.verification != null) {
      if (spec.verification.mode !== 'independent') throw Error('Unknown verification mode');
      validate(spec,{...spec.limits,...opts.limits});
      return await strictRun(path.resolve(projectDir), spec, opts, controllerId, PROFILES);
    }
    return await execute(projectDir, spec, opts, controllerId);
  });
}

export async function withControllerOwnership(projectDir,operation) {
  const controllerId=acquireOwnership(projectDir);
  try{return await operation(controllerId);}
  finally{if(readOwner(projectDir)?.controllerId===controllerId)clearOwner(projectDir,process.pid);}
}

async function execute(projectDir, spec, opts, controllerId) {
  let state;
  try { state = loadCheckpoint(projectDir); }
  catch (err) { if (err.code !== 'ENOENT') throw err; }
  const limits = { ...spec.limits, ...state?.limits, ...opts.limits };
  validate(spec,limits);
  state ??= initState(spec);
  const signature = crypto.createHash('sha256').update(JSON.stringify(spec)).digest('hex');
  if (state.signature && state.signature !== signature) throw Error('Project specification changed. Restore it or use a fresh workspace.');
  if (state.schema !== 1 && state.schema !== 2) throw Error('Unsupported checkpoint schema');
  if (spec.criteria.some(c=>!Object.hasOwn(state.nodes,c.id)) || Object.keys(state.nodes).length !== spec.criteria.length)
    throw Error('Checkpoint criteria differ from the project specification');
  state.signature = signature;
  state.limits = limits;
  const windowSec = limits.windowSec ?? PROFILES[limits.profile || 'standard'] ?? 900;
  const maxCycles = limits.maxCycles ?? 10;
  const maxAttemptsPerNode = limits.maxAttemptsPerNode ?? 3;
  const concurrency = Math.max(1, limits.concurrency ?? 1);
  const budget = limits.budgetUsd ?? Infinity;
  const estCost = limits.estCostPerAgent ?? 0.005;
  // resume any nodes interrupted in 'working' as failed (attempt consumed);
  // charge the reservation conservatively since actual cost is unknown.
  for (const [nid, n] of Object.entries(state.nodes)) if (n.state === 'working') {
    n.state = 'failed'; n.lastError = 'interrupted (controller restart)';
    state.spentUsd = +(state.spentUsd + (n.reservation ?? estCost)).toFixed(6);
    state.ledger.push({ cycle: state.cycles, node: nid, role: 'worker', platform: null, attempt: n.attempts, sessionId: null, costUsd: n.reservation ?? estCost, costKnown: false, outcome: 'fail', failureCategory: 'tool_failure', recoveryStrategy: recoveryFor('tool_failure'), error: 'interrupted by controller restart; charged reservation' });
  }
  if(hasFlag(projectDir,'CHECK-WRITER-INTENT'))state.uncertainCheck='Operator check writer termination unconfirmed; reconcile before continuing';
  state.status = 'running';
  delete state.checkHoldReason;
  state.reservedUsd = 0;
  const save = () => {
    if (readOwner(projectDir)?.controllerId !== controllerId) throw Error('Controller ownership lost');
    saveCheckpoint(projectDir, bump(state));
  };
  save();
  const remaining = () => state.startedAtMs + windowSec * 1000 - Date.now();
  // A previously passing node can be invalidated by later writes or an interruption.
  const checkOptions=()=>({checkTimeoutSec:limits.checkTimeoutSec,remainingMs:remaining(),stopped:()=>hasFlag(projectDir,'STOP')});
  async function fencedLegacyCheck(criterion){
    if(!criterion.check)return runCheck(projectDir,criterion,checkOptions());
    // Legacy checkpoints do not have a strict dispatch watermark. Keep a
    // separate durable intent through an abnormal check exit or controller
    // death; backup recovery must not silently discard a possible writer.
    touchFlag(projectDir,'CHECK-WRITER-INTENT');
    const result=await runCheck(projectDir,criterion,checkOptions());
    if(!result.terminationUnconfirmed)clearFlag(projectDir,'CHECK-WRITER-INTENT');
    return result;
  }
  let checkHold=false;
  function noteCheckHold(node,check){
    checkHold=true;node.checkDisposition=check.checkDisposition;node.lastError=check.checkDisposition+'; no producer defect established';state.checkHoldReason=node.lastError;
    if(check.terminationUnconfirmed)state.uncertainCheck='Operator check writer termination unconfirmed; reconcile before continuing';
  }
  async function recheck() {
    const dirty = new Set();
    for (const c of spec.criteria) {
      const n = state.nodes[c.id];
      if (!['done','check-pending'].includes(n.state)) continue;
      const ds = deliverableState(projectDir,c);
      const check = ds.valid ? await fencedLegacyCheck(c) : {pass:false,output:ds.detail};
      if(check.checkDisposition&&check.pass===null){noteCheckHold(n,check);save();break;}
      if(check.pass===true||check.pass===null&&!c.check){
        if(n.checkDisposition)n.lastError=null;
        if(n.state==='check-pending'){n.state='done';n.lastCheckPass=true;n.lastError=null;state.ledger.push({type:'check-revalidated',node:c.id,outcome:null,checkDisposition:'check-pass'});save();}
        delete n.checkDisposition;
      }
      if (check.pass === false) {
        n.lastError = check.output || 'Final check failed'; n.lastCheckPass = false;
        dirty.add(c.id);
      }
    }
    let changed;
    do {
      changed = false;
      for (const c of spec.criteria) if (!dirty.has(c.id) && (c.dependsOn||[]).some(id=>dirty.has(id))) {
        dirty.add(c.id); changed = true;
      }
    } while (changed);
    for (const id of dirty) {
      const n = state.nodes[id];
      if (['done','check-pending'].includes(n.state)) n.state = 'failed';
      for (const m of state.memory || []) if (m.subject === id) m.invalidated = true;
    }
    if (dirty.size) { state.ledger.push({type:'invalidated',nodes:[...dirty]}); save(); }
    return !checkHold&&spec.criteria.every(c=>state.nodes[c.id].state==='done');
  }

  const finish = status => {
    state.status = status;
    state.reservedUsd = 0;
    save();

    clearInterval(stopPoller); clearInterval(heartbeat);
    return summary(projectDir, spec, state);
  };

  // Mid-flight cancellation: poll STOP flag while workers run.
  let stopSeen = false;
  const stopPoller = setInterval(() => {
    if (hasFlag(projectDir, 'STOP')) { stopSeen = true; cancelAllActive('operator-stop',controllerId); }
  }, 250);

  const heartbeat = setInterval(() => {
    if (readOwner(projectDir)?.controllerId === controllerId) {
      try { fs.utimesSync(ownerPath(projectDir),new Date(),new Date()); } catch { /* checked on save */ }
    }
  },5000);
  const timeoutFor = attempt => {
    const arr = limits.sessionTimeoutsSec;
    if (Array.isArray(arr) && arr[attempt - 1] !== undefined) return arr[attempt - 1] * 1000;
    return (limits.sessionTimeoutSec ?? 600) * 1000;
  };

  try {
    if(state.uncertainCost||state.uncertainCheck)return finish('incomplete');
    if (!hasFlag(projectDir,'STOP') && await recheck()) return finish('complete');
    if(checkHold)return finish(hasFlag(projectDir,'STOP')?'cancelled':'incomplete');
    while (state.cycles < maxCycles) {
      if (hasFlag(projectDir, 'STOP')) return finish('cancelled');
      if (hasFlag(projectDir, 'PAUSE')) {
        state.status = 'paused'; save();
        while (hasFlag(projectDir, 'PAUSE') && !hasFlag(projectDir, 'STOP')) {
          if (remaining() <= 0) return finish('incomplete');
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
        const f = c.deliverable?.file ? path.resolve(projectDir,c.deliverable.file).toLowerCase() : null;
        if (f && usedFiles.has(f)) { batches.push([c]); continue; }
        if (f) usedFiles.add(f);
        const last = batches[batches.length - 1];
        if (last && last.length < concurrency && !last.some(x => x.deliverable?.file === f && f)) last.push(c);
        else batches.push([c]);
      }

      const before = state.ledger.length;
      let cycleProgress = false;
      let unaffordable = false;
      for (const batch of batches) {
        if (hasFlag(projectDir,'STOP')) return finish('cancelled');
        if (remaining() <= 0) return finish('incomplete');
        if (hasFlag(projectDir,'PAUSE')) break;
        const jobs = [];
        for (const criterion of batch) {
          const node = state.nodes[criterion.id];
          const signals = liveSignals(state, criterion, projectDir, limits);
          const decision = decideAllocation({ ...signals, budgetLeft: Math.max(0, +(budget - state.spentUsd - state.reservedUsd).toFixed(6)) });
          if (decision.stop) {
            node.lastError = decision.reason;
            if (+(state.spentUsd + state.reservedUsd + estCost).toFixed(6) > budget) unaffordable = true;
            continue;
          }
          let role = decision.roles[0] || 'worker';
          // Adaptive anti-repetition: same node failed twice -> force fresh approach role.
          const fails = state.ledger.filter(l => l.node === criterion.id && l.outcome === 'fail').length;
          if (fails >= 2) role = 'independent-attempt';
          if (node.attempts === 0 && !signals.disagreement) role = signals.unresolved > 0 ? 'evidence-specialist' : 'worker';
          if (node.attempts === 0 && criterion.role === 'verifier') role = 'verifier';

          const platformDefault = limits.platform || spec.platform || (opts.adapter && opts.adapter !== 'fake' ? opts.adapter : null) || (spec.adapter === 'fake' || opts.adapter === 'fake' ? 'fake' : 'opencode');
          const platform = criterion.platform || spec.platforms?.[criterion.id] || platformDefault;
          const allowed = spec.allowedPlatforms ? spec.allowedPlatforms.includes(platform) : platform === platformDefault;
          const adapter = getAdapter(platform);
          if (!allowed || !adapter) {
            node.attempts++;
            state.ledger.push({ cycle: state.cycles + 1, node: criterion.id, role, platform, attempt: node.attempts, sessionId: null, costUsd: 0, costKnown: true, outcome: 'fail', failureCategory: 'tool_failure', recoveryStrategy: recoveryFor('tool_failure'), error: `platform ${platform} not authorised/available`, signals: {}, decisionRoles: decision.roles });
            node.state = 'failed'; node.lastError = `platform ${platform} not authorised/available`;
            save();
            continue;
          }
          // Budget reservation before launch.
          if (+(state.spentUsd + state.reservedUsd + estCost).toFixed(6) > budget) { unaffordable = true; continue; }
          state.reservedUsd = +(state.reservedUsd + estCost).toFixed(6);
          node.attempts++;
          node.state = 'working'; node.reservation = estCost;
          const model = criterion.model || spec.models?.[platform] || limits.models?.[platform] || null;
          const prompt = buildPrompt(spec, criterion, node, state.memory, role);
          const stepKey = node.attempts > 1 ? `${criterion.id}#${node.attempts}` : criterion.id;
          const title = `AgoraP ${path.basename(projectDir)} ${criterion.id} a${node.attempts}`;
          jobs.push(async () => {
            try {
            let result;
            if (platform === 'fake') {
              const script = spec.fakeScript || {};
              result = await adapter.run({ owner:controllerId, cwd: projectDir, prompt, step: script[stepKey] ? stepKey : criterion.id, script, timeoutMs: Math.max(1, Math.min(remaining(),timeoutFor(node.attempts))), role });
              if (script[stepKey] && criterion.id !== stepKey) { /* step-specific script used */ }
            } else {
              result = await adapter.run({ owner:controllerId, cwd: projectDir, prompt, title, timeoutMs: Math.max(1, Math.min(remaining(),timeoutFor(node.attempts))), model, role });
            }
            return { criterion, node, role, platform, model, decision, result, estCost, signals };
            } catch (err) {
              return { criterion,node,role,platform,model,decision,estCost,signals,
                result:{ok:false,costKnown:false,error:String(err)} };
            }
          });
        }
        save();
        const settled = await Promise.allSettled(jobs.map(job=>job()));
        for (const s of settled) {
          if (s.status === 'rejected') throw s.reason;
          const { criterion, node, role, platform, model, decision, result, signals } = s.value;
          state.reservedUsd = Math.max(0, +(state.reservedUsd - estCost).toFixed(6));
          const observedLowerBound=Number.isFinite(result.observedCostLowerBoundUsd)&&result.observedCostLowerBoundUsd>=0?result.observedCostLowerBoundUsd:null;
          const discrepancy=result.costDiscrepancy||(result.costKnown!==false&&Number.isFinite(result.costUsd)&&observedLowerBound!==null&&observedLowerBound>result.costUsd?'reported total below observed cost minimum':null);
          const costKnown = !discrepancy && result.costKnown !== false && Number.isFinite(result.costUsd) && result.costUsd >= 0;
          const charged = costKnown ? result.costUsd : Math.max(estCost,observedLowerBound??0,discrepancy&&Number.isFinite(result.costUsd)?result.costUsd:0); // unknown total may still have an observed minimum

          state.spentUsd = +(state.spentUsd + charged).toFixed(6);
          const ds = deliverableState(projectDir, criterion);
          const check = result.ok && ds.valid ? (checkHold?{pass:null,checkDisposition:'check-interrupted',output:'another local check is unresolved'}:await fencedLegacyCheck(criterion)) : {pass:false,output:ds.detail};
          const held=!!check.checkDisposition&&check.pass===null;
          const pass = !discrepancy && result.ok && ds.valid && !held && check.pass !== false;
          if(discrepancy)state.uncertainCost='provider cost evidence discrepancy; reconcile before a fresh job';
          const entry = {
            cycle: state.cycles + 1, node: criterion.id, role, platform, model, attempt: node.attempts,
            sessionId: result.sessionId, costUsd: charged, costKnown, observedCostLowerBoundUsd:observedLowerBound,costEvidence:result.costEvidence??null,costDiscrepancy:discrepancy??null,
            outcome: held&&!discrepancy?'hold':pass ? 'pass' : 'fail',
            ...(check.checkDisposition?{checkDisposition:check.checkDisposition}:{}),
            signals: { failedTests: signals.failedTests, expectedGain: +decision.expectedGain.toFixed(4) },
            decisionRoles: decision.roles,
            error: (discrepancy?'provider cost discrepancy: '+discrepancy:null) || result.error || (pass ? null : (check.output || 'check failed').slice(0, 300)),
          };
          state.ledger.push(entry);
          if (pass) {
            node.state = 'done'; node.lastCheckPass = true; node.lastError = null; cycleProgress = true;
            state.memory.push({ subject: criterion.id, value: 'done', tier: criterion.check ? 'deterministic' : 'single', provenance: { sessionId: result.sessionId, node: criterion.id, platform } });
          } else if(held&&!discrepancy){
            // Record billed worker, but hold on missing local acceptance. On
            // resume run its check, not a fresh producer.
            node.state='check-pending';node.lastCheckPass=null;noteCheckHold(node,check);entry.error=node.lastError;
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
            if (result.terminal) entry.terminal = true;
          }
          save();
        }
        if (stopSeen || hasFlag(projectDir, 'STOP')) return finish('cancelled');
        if (checkHold||state.uncertainCheck||state.uncertainCost||settled.some(s => s.value.result.terminal)) return finish('incomplete');
        if (state.spentUsd > budget) return finish('budget-stop');
        if (spec.criteria.every(c=>state.nodes[c.id].state==='done') && await recheck()) return finish('complete');
        if(checkHold)return finish(hasFlag(projectDir,'STOP')?'cancelled':'incomplete');
        if (state.spentUsd + state.reservedUsd >= budget && state.spentUsd > 0) {
          // only stop if nothing else can be afforded
          if (+(state.spentUsd + estCost).toFixed(6) > budget) return finish('budget-stop');
        }
      }
      if (hasFlag(projectDir,'PAUSE')) continue;
      // If remaining ready work can never be afforded (spent + one reservation
      // already exceeds budget), stop now instead of spinning cycles.
      if (unaffordable && +(state.spentUsd + estCost).toFixed(6) > budget) return finish('budget-stop');
      if (before === state.ledger.length) return finish('incomplete');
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
    clearInterval(stopPoller); clearInterval(heartbeat);
  }
}

export function summary(projectDir, spec, state) {
  if (state.schema === 3) return strictSummary(state);
  return {
    status: hasFlag(projectDir,'CHECK-WRITER-INTENT')?'incomplete':state.status, cycles: state.cycles, spentUsd: state.spentUsd, reservedUsd: state.reservedUsd || 0,
    ...(state.checkHoldReason||state.uncertainCheck||hasFlag(projectDir,'CHECK-WRITER-INTENT')?{stopReason:state.uncertainCheck??state.checkHoldReason??'Operator check writer termination unconfirmed; reconcile before continuing'}:{}),
    heartbeatAt: state.heartbeatAt || null,
    nodes: Object.fromEntries(Object.entries(state.nodes).map(([k, v]) => [k, { state: v.state, attempts: v.attempts,...(v.checkDisposition?{checkDisposition:v.checkDisposition}:{}) }])),
    estimatedCharges: state.ledger.filter(l=>l.costKnown===false).length,
    sessions: state.ledger.filter(l => l.sessionId).map(l => l.sessionId),
    failures: state.ledger.filter(l => l.outcome === 'fail').length,
    incompleteReasons: spec.criteria.filter(c => state.nodes[c.id].state !== 'done')
      .map(c => `${c.id}: ${state.nodes[c.id].state} (${state.nodes[c.id].lastError || 'no successful attempt'})`),
  };
}

export function diagnosticSummary(projectDir, spec, diagnostic) {
  const s=summary(projectDir,spec,diagnostic.state);
  s.controllerObservation=observeController(projectDir,diagnostic.state);
  if(diagnostic.state.schema!==3)return s;
  s.checkpoint={source:diagnostic.source,accountingConsistent:diagnostic.executionSafe,reason:diagnostic.reason};
  if(!diagnostic.executionSafe){
    s.status='incomplete';s.stopReason=diagnostic.reason;
    s.verification={...s.verification,verified:false,historicalSnapshot:true};
    s.nodes=Object.fromEntries(Object.entries(s.nodes).map(([id,n])=>[id,{...n,receipt:null,historicalReceipt:n.historicalReceipt??n.receipt??null}]));
    return s;
  }
  if(diagnostic.state.activeCheck||diagnostic.state.checkWriterFence){
    s.evidence={mode:'read-only-fingerprints',status:'writer-termination-unconfirmed',checksRerun:false,reason:s.stopReason};
    return s;
  }
  if(expiredFinalizedWindow(spec,diagnostic.state,PROFILES))
    return expiredFinalizedSummary(s,expiredFinalizedProof(projectDir,spec,diagnostic));
  const current=compareReceipts(projectDir,spec,diagnostic.state);
  s.evidence={mode:'read-only-fingerprints',planMatches:current.planMatches,
    status:current.reason?'stale':Object.values(s.nodes).some(n=>n.receipt)?'matches':'not-reviewed',
    checksRerun:false,reason:current.reason};
  if(current.reason){
    if(s.status==='complete'){s.status='incomplete';s.stopReason=current.reason;}
    s.verification={...s.verification,verified:false,historicalSnapshot:true};
    for(const [id,reason] of current.stale){
      const n=s.nodes[id];
      s.nodes[id]={...n,state:'stale',historicalState:n.state,historicalReceipt:n.receipt,receipt:null};
      s.incompleteReasons.push(id+': '+reason);
    }
    if(!current.stale.size)s.incompleteReasons.push(current.reason);
  }
  return s;
}
export function loadSummary(projectDir) {
  const diagnostic=loadCheckpointDiagnostic(projectDir);
  return diagnosticSummary(projectDir,loadDiagnosticSpec(projectDir,diagnostic.state),diagnostic);
}

// Preserve checkpoint diagnostics when the old plan is unavailable. Legacy
// jobs have no independent receipt contract and retain their existing API.
export function loadDiagnosticSpec(projectDir,state){
  try{return loadSpec(projectDir);}catch(e){if(state.schema!==3)throw e;return null;}
}
