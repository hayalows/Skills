// Validated checkpoint store: atomic write, sha256 sidecar, .bak rotation,
// torn-write recovery. Corrupt state NEVER silently reinitialises: if state
// files exist but none validate, loadCheckpoint throws StateCorruptError.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export class StateCorruptError extends Error {
  constructor(msg) { super(msg); this.name = 'StateCorruptError'; this.code = 'STATE_CORRUPT'; }
}

const dirOf = p => path.join(p, '.agora');
export const statePath = p => path.join(dirOf(p), 'state.json');
const dispatchPath = p => path.join(dirOf(p),'dispatch-watermark.json');
const hash = s => crypto.createHash('sha256').update(s).digest('hex');

// Every generation is fully written and fsynced before it is published.
// The backup remains a complete preceding generation if the primary pair tears.
// On Windows/different filesystems directory fsync may not be supported; that
// does not turn the documented best-effort persistence into a power-loss guarantee.
function syncDir(dir) {
  let fd;
  try { fd = fs.openSync(dir,'r'); fs.fsyncSync(fd); }
  catch(e) { if (!['EINVAL','ENOTSUP','EISDIR','EPERM','EBADF','EACCES'].includes(e.code)) throw e; }
  finally { if (fd !== undefined) fs.closeSync(fd); }
}
function atomicWrite(file, body) {
  const temp = file + '.tmp-' + crypto.randomUUID();
  let fd;
  try {
    fd = fs.openSync(temp,'wx',0o600);
    fs.writeFileSync(fd,body);
    fs.fsyncSync(fd);
    fs.closeSync(fd); fd=undefined;
    fs.renameSync(temp,file);
    syncDir(path.dirname(file));
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
    try { fs.unlinkSync(temp); } catch(e) { if (e.code !== 'ENOENT') throw e; }
  }
}
function regular(file) {
  const st=fs.lstatSync(file);
  if (!st.isFile() || st.isSymbolicLink()) throw Error('Expected regular checkpoint file: '+file);
  return st;
}
function safeDir(dir) {
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const st=fs.lstatSync(dir);
  if (!st.isDirectory() || st.isSymbolicLink()) throw Error('Invalid checkpoint directory: '+dir);
}
export function saveCheckpoint(projectDir, state) {
  state.heartbeatAt = new Date().toISOString();
  const dir = dirOf(projectDir);
  safeDir(dir);
  const sp = statePath(projectDir);
  if (state.schema===3) {
    if(!Number.isSafeInteger(state.observationRevision??0)||(state.observationRevision??0)<0||!Number.isSafeInteger(state.sessionCount)||state.sessionCount<0||typeof state.signature!=='string'||!Number.isFinite(state.spentUsd??0)||(state.spentUsd??0)<0)throw Error('Invalid strict checkpoint dispatch counter or settled cost');
    state.dispatchWatermarkVersion=1;
    // Never decrease previously durable authorization usage.
    const wp=dispatchPath(projectDir);
    if(fs.existsSync(wp)){
      const previous=readWatermark(projectDir);
      if(previous.signature!==state.signature||previous.sessionCount>state.sessionCount||(previous.observationRevision??0)>(state.observationRevision??0)||(previous.costFloorUsd??0)>(state.spentUsd??0))throw new StateCorruptError('Strict checkpoint would rewind the durable dispatch watermark');
    }
  }
  const body = JSON.stringify(state, null, 1);
  if (fs.existsSync(sp)) {
    let old;
    try { readVerified(sp); old=fs.readFileSync(sp,'utf8'); }
    catch { /* protect the older valid backup if primary is torn */ }
    if (old !== undefined) {
      atomicWrite(sp + '.bak',old);
      atomicWrite(sp + '.bak.sha256',hash(old));
    }
  }
  atomicWrite(sp + '.sha256',hash(body));
  atomicWrite(sp,body);
  // Controller reserves and saves a session before dispatch. This second
  // independently persisted watermark must succeed before that save returns.
  // A torn/corrupt primary cannot make an older backup authorize more work.
  if(state.schema===3){
    const record={schema:1,signature:state.signature,sessionCount:state.sessionCount,costFloorUsd:state.spentUsd??0,observationRevision:state.observationRevision??0};
    const payload=JSON.stringify(record);
    atomicWrite(dispatchPath(projectDir),JSON.stringify({record,sha256:hash(payload)})+'\n');
  }
  return state;
}

function readVerified(sp) {
  regular(sp); regular(sp + '.sha256');
  const body = fs.readFileSync(sp, 'utf8');
  const expected = fs.readFileSync(sp + '.sha256', 'utf8').trim();
  if (hash(body) !== expected) throw new Error(`checkpoint hash mismatch for ${sp}`);
  return JSON.parse(body);
}

function readWatermark(projectDir){
  try{const f=dispatchPath(projectDir);regular(f);const o=JSON.parse(fs.readFileSync(f,'utf8'));const r=o.record;if(!r||r.schema!==1||!Number.isSafeInteger(r.observationRevision??0)||(r.observationRevision??0)<0||typeof r.signature!=='string'||!Number.isSafeInteger(r.sessionCount)||r.sessionCount<0||!Number.isFinite(r.costFloorUsd??0)||(r.costFloorUsd??0)<0||hash(JSON.stringify(r))!==o.sha256)throw Error('invalid watermark');return r;}catch(e){throw new StateCorruptError('Invalid durable dispatch watermark: '+e.message);}
}
function loadWithSource(projectDir) {
  const sp = statePath(projectDir);
  const dir = dirOf(projectDir);
  if (fs.existsSync(dir) && (fs.lstatSync(dir).isSymbolicLink() || !fs.lstatSync(dir).isDirectory())) throw new StateCorruptError('Invalid checkpoint directory');
  const primaryExists = fs.existsSync(sp);
  const bakExists = fs.existsSync(sp + '.bak');
  if (!primaryExists && !bakExists) {
    // An interrupted publication or deleted body with surviving sidecars is
    // evidence that a prior checkpoint existed. Never create a new paid run.
    if (fs.existsSync(dir) && fs.readdirSync(dir).some(name => name === 'state.json' || name.startsWith('state.json.') || name === 'dispatch-watermark.json')) {
      throw new StateCorruptError('Orphaned checkpoint generation or integrity sidecar. Refusing to reinitialise; recover the original project state.');
    }
    const e = new Error('no checkpoint exists'); e.code = 'ENOENT'; throw e;
  }
  const errors = [];
  for (const cand of [sp, sp + '.bak']) {
    if (!fs.existsSync(cand)) continue;
    try { return {state:readVerified(cand),source:cand===sp?'primary':'backup'}; } catch (e) { errors.push(`${cand}: ${e.message}`); }
  }
  throw new StateCorruptError(`all checkpoints corrupt (${errors.join('; ')}). Refusing to reinitialise silently; inspect ${sp} or remove .agora/state.json* deliberately to start over.`);
}

export function loadCheckpoint(projectDir){return loadWithSource(projectDir).state;}
// Execution and read-only status deliberately differ: status may report the
// validated backup for diagnosis, but strict execution must not infer missing
// launch records or restore previously consumed resource authorization.
function validateForRun(projectDir,{state,source}){
  if(state.schema!==3)return state; // legacy accounting remains explicitly separate
  // Older low-level checkpoint-only consumers need not have a graph. Real
  // strict jobs do, and cannot safely spend an unaccounted dispatch slot.
  if(state.nodes){
    if(!Array.isArray(state.ledger)||state.ledger.length!==state.sessionCount||
      state.ledger.some((row,i)=>!row||row.index!==i+1||!Object.hasOwn(state.nodes,row.node)||
        !['worker','repair','independent-attempt','verifier'].includes(row.role)))throw new StateCorruptError('Incomplete or inconsistent dispatch ledger; reconcile before continuing');
    const producers=state.ledger.filter(l=>l.role!=='verifier').length;
    if(!Number.isSafeInteger(state.cycles)||state.cycles<0||state.cycles>producers)throw new StateCorruptError('Inconsistent producer cycle count; refusing to refund attempts');
  }
  const wp=dispatchPath(projectDir), exists=fs.existsSync(wp);
  if(!exists){
    if(source==='backup'||(state.dispatchWatermarkVersion===1&&state.sessionCount>0))throw new StateCorruptError('Strict backup or watermark missing: cannot prove dispatch accounting. Inspect status and reconcile provider sessions before starting a fresh authorized job.');
    return state; // valid primary from RC1, or untouched zero-session RC2
  }
  const wm=readWatermark(projectDir);
  if(wm.signature!==state.signature||wm.sessionCount>state.sessionCount||(wm.observationRevision??0)>(state.observationRevision??0)||(wm.costFloorUsd??0)>(state.spentUsd??0))throw new StateCorruptError('Recovered checkpoint predates durable dispatch watermark or settled cost; refusing to replay or refund a model session.');
  if(source==='backup'&&wm.sessionCount!==state.sessionCount)throw new StateCorruptError('Backup and dispatch watermark differ; operator reconciliation required.');
  return state;
}

export function loadCheckpointForRun(projectDir){
  return validateForRun(projectDir,loadWithSource(projectDir));
}
// Read exactly one integrity-checked generation. "executionSafe" means that
// the dispatch/billing watermark check passed, NOT that artifacts were checked
// or that retry is authorized. The CLI must not present stale backup data as
// a live verified outcome. Neither reader mutates the checkpoint.
export function loadCheckpointDiagnostic(projectDir){
  const loaded=loadWithSource(projectDir);
  try{validateForRun(projectDir,loaded);return {...loaded,executionSafe:true,reason:null};}
  catch(e){if(e.code!=='STATE_CORRUPT')throw e;return {...loaded,executionSafe:false,reason:e.message};}
}

// Ownership: one live controller per project. owner.json {pid, startedAt, heartbeatAt}
export const ownerPath = p => path.join(dirOf(p), 'owner.json');
export function writeOwner(projectDir, owner) {
  safeDir(dirOf(projectDir));
  atomicWrite(ownerPath(projectDir), JSON.stringify({ ...owner, heartbeatAt: new Date().toISOString() }));
}
export function readOwner(projectDir) {
  try { regular(ownerPath(projectDir)); return JSON.parse(fs.readFileSync(ownerPath(projectDir), 'utf8')); } catch { return null; }
}
export function clearOwner(projectDir, pid) {
  const o = readOwner(projectDir);
  if (o && (pid === undefined || o.pid === pid)) { try { fs.unlinkSync(ownerPath(projectDir)); } catch { /* gone */ } }
}
export function pidAlive(pid) {
  if (!pid) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

export function flagPath(projectDir, name) { return path.join(dirOf(projectDir), name); }
export function touchFlag(projectDir, name) { safeDir(dirOf(projectDir)); atomicWrite(flagPath(projectDir, name), new Date().toISOString()); }
export function hasFlag(projectDir, name) { return fs.existsSync(flagPath(projectDir, name)); }
export function clearFlag(projectDir, name) { try { fs.unlinkSync(flagPath(projectDir, name)); } catch { /* absent */ } }
