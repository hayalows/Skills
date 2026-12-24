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

export function saveCheckpoint(projectDir, state) {
  state.heartbeatAt = new Date().toISOString();
  const dir = dirOf(projectDir);
  fs.mkdirSync(dir, { recursive: true });
  const sp = statePath(projectDir);
  const body = JSON.stringify(state, null, 1);
  if (fs.existsSync(sp)) {
    try { readVerified(sp); fs.copyFileSync(sp, sp + '.bak'); fs.copyFileSync(sp + '.sha256', sp + '.bak.sha256'); } catch { /* keep older bak */ }
  }
  const tmp = sp + '.tmp';
  fs.writeFileSync(tmp, body);
  fs.writeFileSync(tmp + '.sha256', hash(body));
  fs.renameSync(tmp + '.sha256', sp + '.sha256');
  fs.renameSync(tmp, sp);
  return state;
}

function readVerified(sp) {
  const body = fs.readFileSync(sp, 'utf8');
  const expected = fs.readFileSync(sp + '.sha256', 'utf8').trim();
  if (hash(body) !== expected) throw new Error(`checkpoint hash mismatch for ${sp}`);
  return JSON.parse(body);
}

export function loadCheckpoint(projectDir) {
  const sp = statePath(projectDir);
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
  fs.mkdirSync(dirOf(projectDir), { recursive: true });
  fs.writeFileSync(ownerPath(projectDir), JSON.stringify({ ...owner, heartbeatAt: new Date().toISOString() }));
}
export function readOwner(projectDir) {
  try { return JSON.parse(fs.readFileSync(ownerPath(projectDir), 'utf8')); } catch { return null; }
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
export function touchFlag(projectDir, name) { fs.mkdirSync(dirOf(projectDir), { recursive: true }); fs.writeFileSync(flagPath(projectDir, name), new Date().toISOString()); }
export function hasFlag(projectDir, name) { return fs.existsSync(flagPath(projectDir, name)); }
export function clearFlag(projectDir, name) { try { fs.unlinkSync(flagPath(projectDir, name)); } catch { /* absent */ } }
