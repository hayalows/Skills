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

export function loadCheckpoint(projectDir) {
  const sp = statePath(projectDir);
  const dir = dirOf(projectDir);
  if (fs.existsSync(dir) && (fs.lstatSync(dir).isSymbolicLink() || !fs.lstatSync(dir).isDirectory())) throw new StateCorruptError('Invalid checkpoint directory');
  const primaryExists = fs.existsSync(sp);
  const bakExists = fs.existsSync(sp + '.bak');
  if (!primaryExists && !bakExists) {
    const e = new Error('no checkpoint exists'); e.code = 'ENOENT'; throw e;
  }
  const errors = [];
  for (const cand of [sp, sp + '.bak']) {
    if (!fs.existsSync(cand)) continue;
    try { return readVerified(cand); } catch (e) { errors.push(`${cand}: ${e.message}`); }
  }
  throw new StateCorruptError(`all checkpoints corrupt (${errors.join('; ')}). Refusing to reinitialise silently; inspect ${sp} or remove .agora/state.json* deliberately to start over.`);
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
