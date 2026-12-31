// Validated checkpoint store: atomic write, sha256 sidecar, .bak rotation,
// torn-write recovery. Corrupt state NEVER silently reinitialises: if state
// files exist but none validate, loadCheckpoint throws StateCorruptError.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {validateLimitAmendments} from './limit-amendment-chain.mjs';

export class StateCorruptError extends Error {
  constructor(msg) { super(msg); this.name = 'StateCorruptError'; this.code = 'STATE_CORRUPT'; }
}

const dirOf = p => path.join(p, '.agora');
// For a cold plan only. A dangling link, empty existing directory, or an
// unreadable control path is not permission to infer missing history.
export function controlDirectoryAbsent(projectDir) {
  try { fs.lstatSync(dirOf(projectDir)); return false; }
  catch(e) { if(e.code==='ENOENT')return true; throw e; }
}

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
// Windows readers, indexers and scanners can momentarily hold a non-delete-
// sharing handle on an existing destination. Retry the *same atomic rename*
// on transient sharing/permission errors (also possible on other filesystems).
// No unlink-and-rename or non-atomic copy fallback: the last validated body
// remains in place if replacement never succeeds. Keep this synchronous like
// the checkpoint transaction so no controller work escapes before durability.
const renameWaitWord = new Int32Array(new SharedArrayBuffer(4));
const renameRetryCodes = new Set(['EPERM','EACCES','EBUSY']);
function atomicReplace(temp,file) {
  const deadline=performance.now()+750;
  let delay=5;
  for (;;) {
    try { fs.renameSync(temp,file); return; }
    catch(e) {
      const left=deadline-performance.now();
      if(!renameRetryCodes.has(e.code)||left<=0)throw e;
      Atomics.wait(renameWaitWord,0,0,Math.min(delay,left));
      delay=Math.min(delay*2,75);
    }
  }
}
function atomicWrite(file, body, {retainUnpublished=false}={}) {
  const temp = file + '.tmp-' + crypto.randomUUID();
  let fd, published=false, failure;
  try {
    fd = fs.openSync(temp,'wx',0o600);
    fs.writeFileSync(fd,body);
    fs.fsyncSync(fd);
    fs.closeSync(fd); fd=undefined;
    atomicReplace(temp,file);
    published=true;
    syncDir(path.dirname(file));
  } catch(e) { failure=e; throw e; }
  finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch(e) { if(!failure)throw e; }
    }
    // Cleanup only our unpublished source. Do not mask the publication error
    // with a second sharing violation, or touch the destination on failure.
    if(!published&&!retainUnpublished)try { fs.unlinkSync(temp); } catch(e) { if (e.code !== 'ENOENT'&&!failure) throw e; }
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
    // Write accounting ahead of the state generation. An observation/settlement
    // may already have been incurred, so a failure rotating even the backup
    // must not make an older generation authorize more sessions on restart.
    const wp=dispatchPath(projectDir), previous=fs.existsSync(wp)?readWatermark(projectDir):null;
    if([...(previous?[previous]:[]),...pendingWatermarks(projectDir)].some(wm=>aheadOfState(wm,state)))
      throw new StateCorruptError('Strict checkpoint would rewind the durable dispatch watermark');
    const record={schema:1,signature:state.signature,sessionCount:state.sessionCount,costFloorUsd:state.spentUsd??0,observationRevision:state.observationRevision??0};
    if(!previous||previous.sessionCount!==record.sessionCount||(previous.costFloorUsd??0)!==record.costFloorUsd||(previous.observationRevision??0)!==record.observationRevision){
      const payload=JSON.stringify(record);
      // Keep an unpublished watermark temp if even its own atomic replacement
      // fails, or the controller is killed mid-publication. It is evidence of
      // an interrupted accounting write, never an executable checkpoint.
      atomicWrite(wp,JSON.stringify({record,sha256:hash(payload)})+'\n',{retainUnpublished:true});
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
  return state;
}

function readVerified(sp) {
  regular(sp); regular(sp + '.sha256');
  const body = fs.readFileSync(sp, 'utf8');
  const expected = fs.readFileSync(sp + '.sha256', 'utf8').trim();
  if (hash(body) !== expected) throw new Error(`checkpoint hash mismatch for ${sp}`);
  return JSON.parse(body);
}

function readWatermarkFile(f){
  try{regular(f);const o=JSON.parse(fs.readFileSync(f,'utf8'));const r=o.record;if(!r||r.schema!==1||!Number.isSafeInteger(r.observationRevision??0)||(r.observationRevision??0)<0||typeof r.signature!=='string'||!Number.isSafeInteger(r.sessionCount)||r.sessionCount<0||!Number.isFinite(r.costFloorUsd??0)||(r.costFloorUsd??0)<0||hash(JSON.stringify(r))!==o.sha256)throw Error('invalid watermark');return r;}catch(e){throw new StateCorruptError('Invalid durable dispatch watermark: '+e.message);}
}
function readWatermark(projectDir){return readWatermarkFile(dispatchPath(projectDir));}
function aheadOfState(wm,state){return wm.signature!==state.signature||wm.sessionCount>state.sessionCount||(wm.observationRevision??0)>(state.observationRevision??0)||(wm.costFloorUsd??0)>(state.spentUsd??0);}
function pendingWatermarks(projectDir){
  const dir=dirOf(projectDir), prefix=path.basename(dispatchPath(projectDir))+'.tmp-';
  return fs.readdirSync(dir).filter(name=>name.startsWith(prefix)).map(name=>readWatermarkFile(path.join(dir,name)));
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
    if (fs.existsSync(dir) && fs.readdirSync(dir).some(name => name === 'state.json' || name.startsWith('state.json.') || name === 'dispatch-watermark.json' || name.startsWith('dispatch-watermark.json.'))) {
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
  try{validateLimitAmendments(state);}catch(e){throw new StateCorruptError(e.message);}
  // Older low-level checkpoint-only consumers need not have a graph. Real
  // strict jobs do, and cannot safely spend an unaccounted dispatch slot.
  if(state.nodes){
    if(!Array.isArray(state.ledger)||state.ledger.length!==state.sessionCount||
      state.ledger.some((row,i)=>!row||row.index!==i+1||!Object.hasOwn(state.nodes,row.node)||
        !['worker','repair','independent-attempt','verifier'].includes(row.role)))throw new StateCorruptError('Incomplete or inconsistent dispatch ledger; reconcile before continuing');
    const producers=state.ledger.filter(l=>l.role!=='verifier').length;
    if(!Number.isSafeInteger(state.cycles)||state.cycles<0||state.cycles>producers)throw new StateCorruptError('Inconsistent producer cycle count; refusing to refund attempts');
  }
  // Failed/crashed watermark publications can leave fsynced or incomplete
  // temp evidence. A valid covered record does not prevent recovery; anything
  // newer, unreadable or contradictory does. Never use one to start work.
  if(pendingWatermarks(projectDir).some(wm=>aheadOfState(wm,state)))throw new StateCorruptError('Recovered checkpoint predates a pending durable dispatch watermark; refusing to replay or refund a model session.');
  const wp=dispatchPath(projectDir), exists=fs.existsSync(wp);
  if(!exists){
    if(source==='backup'||(state.dispatchWatermarkVersion===1&&state.sessionCount>0))throw new StateCorruptError('Strict backup or watermark missing: cannot prove dispatch accounting. Inspect status and reconcile provider sessions before starting a fresh authorized job.');
    return state; // valid primary from RC1, or untouched zero-session RC2
  }
  const wm=readWatermark(projectDir);
  if(aheadOfState(wm,state))throw new StateCorruptError('Recovered checkpoint predates durable dispatch watermark or settled cost; refusing to replay or refund a model session.');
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

// A read-only observation of local PID visibility, not a lease, owner
// identity proof, remote session witness, or a recovery/settlement decision.
function observationOwnerBytes(projectDir) {
  const parent=fs.lstatSync(dirOf(projectDir));
  if(!parent.isDirectory()||parent.isSymbolicLink())throw Error('Invalid controller directory');
  const file=ownerPath(projectDir),before=regular(file);
  if(before.size>8192)throw Error('Oversized owner record');
  const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0)|(fs.constants.O_NONBLOCK??0));
  try {
    const inside=fs.fstatSync(fd);
    if(!inside.isFile()||inside.size>8192||inside.dev!==before.dev||inside.ino!==before.ino)throw Error('Owner record changed');
    const data=Buffer.alloc(8193);let n=0;
    while(n<data.length){const k=fs.readSync(fd,data,n,data.length-n,n);if(!k)break;n+=k;}
    if(n>8192)throw Error('Oversized owner record');
    const after=regular(file);
    if(after.dev!==inside.dev||after.ino!==inside.ino||after.size!==n)throw Error('Owner record changed');
    return data.subarray(0,n);
  } finally { fs.closeSync(fd); }
}
export function observeController(projectDir,state) {
  const now=Date.now(),recorded=typeof state.heartbeatAt==='string'?Date.parse(state.heartbeatAt):NaN;
  const observation={checkpointStatus:state.status,checkpointAgeMs:Number.isFinite(recorded)&&recorded<=now?now-recorded:null,
    ownerRecord:'unavailable',localPidProbe:'unknown',ownerIdentityVerified:false,remoteOutcomeVerified:false};
  let bytes;
  try {
    bytes=observationOwnerBytes(projectDir);
  } catch(e) {
    // An absent file is itself only a local observation. Do not use the
    // diagnostic reader to authorize a new owner or override the checkpoint.
    if(e.code==='ENOENT'){
      try {fs.lstatSync(ownerPath(projectDir));}
      catch(missing){if(missing.code==='ENOENT'){observation.ownerRecord='absent';observation.localPidProbe='not-recorded';}}
    }
  }
  if(bytes)try {
    const owner=JSON.parse(bytes.toString('utf8'));
    if(!owner||typeof owner!=='object'||Array.isArray(owner)||!Number.isSafeInteger(owner.pid)||owner.pid<=0||owner.pid>2147483647)throw Error('Invalid owner PID');
    let probe='unknown';
    try {process.kill(owner.pid,0);probe='found-on-this-host';}
    catch(e){if(e.code==='ESRCH')probe='not-found-on-this-host';}
    // The owner may change while a concurrent controller exits or starts.
    // Never report a PID probe against a different owner record.
    if(!bytes.equals(observationOwnerBytes(projectDir)))throw Error('Owner record changed');
    observation.ownerRecord='recorded';observation.localPidProbe=probe;
  } catch { /* inconclusive, not authorization to recover */ }
  if(state.status==='running'||state.status==='paused'){
    const probe=observation.localPidProbe;
    observation.warning=probe==='found-on-this-host'
      ? 'Recorded '+state.status+'; a local PID is visible, but controller identity and remote outcome are unverified.'
      : probe==='not-found-on-this-host'||observation.ownerRecord==='absent'
        ? 'Recorded '+state.status+'; local controller not observed. Remote outcome remains unknown.'
        : 'Recorded '+state.status+'; local controller observation is inconclusive. Remote outcome remains unknown.';
  }
  return observation;
}

export function flagPath(projectDir, name) { return path.join(dirOf(projectDir), name); }
export function touchFlag(projectDir, name) { safeDir(dirOf(projectDir)); atomicWrite(flagPath(projectDir, name), new Date().toISOString()); }
export function hasFlag(projectDir, name) { return fs.existsSync(flagPath(projectDir, name)); }
export function clearFlag(projectDir, name) { try { fs.unlinkSync(flagPath(projectDir, name)); } catch { /* absent */ } }
