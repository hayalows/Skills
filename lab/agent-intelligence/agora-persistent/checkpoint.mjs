// Validated checkpoint store: atomic write, sha256 sidecar, .bak rotation,
// torn-write recovery. State lives in <project>/.agora/state.json.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const dirOf = p => path.join(p, '.agora');
export const statePath = p => path.join(dirOf(p), 'state.json');
const hash = s => crypto.createHash('sha256').update(s).digest('hex');

export function saveCheckpoint(projectDir, state) {
  const dir = dirOf(projectDir);
  fs.mkdirSync(dir, { recursive: true });
  const sp = statePath(projectDir);
  const body = JSON.stringify(state, null, 1);
  // rotate previous good state to .bak before overwrite
  if (fs.existsSync(sp)) {
    try { loadCheckpoint(projectDir, { verifyHash: true }); fs.copyFileSync(sp, sp + '.bak'); fs.copyFileSync(sp + '.sha256', sp + '.bak.sha256'); } catch { /* keep older bak */ }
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

export function loadCheckpoint(projectDir, { verifyHash = true } = {}) {
  const sp = statePath(projectDir);
  try {
    if (!verifyHash) return JSON.parse(fs.readFileSync(sp, 'utf8'));
    return readVerified(sp);
  } catch (e) {
    // torn/corrupt primary: fall back to .bak
    try { return readVerified(sp + '.bak'); }
    catch { throw e; }
  }
}

export function flagPath(projectDir, name) { return path.join(dirOf(projectDir), name); }
export function touchFlag(projectDir, name) { fs.mkdirSync(dirOf(projectDir), { recursive: true }); fs.writeFileSync(flagPath(projectDir, name), new Date().toISOString()); }
export function hasFlag(projectDir, name) { return fs.existsSync(flagPath(projectDir, name)); }
export function clearFlag(projectDir, name) { try { fs.unlinkSync(flagPath(projectDir, name)); } catch { /* absent */ } }
