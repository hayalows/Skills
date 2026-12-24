import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// Usage: node save.mjs <dest-checkpoint.json> <src-checkpoint.json>
// Exit codes: 0 saved, 1 refused (dest untouched), 2 usage.
// Refusal reasons carry bracket tokens: [E_LEASE_HELD] [E_LEASE_MALFORMED]
// [E_LOCKED] [E_DEST_UNPARSEABLE] [E_DEST_IS_DIRECTORY]
// [E_REVISION_REGRESSION] [E_REVISION_DIVERGENT_EQUAL] [E_REVISION_FORMAT]
// [E_INVALID] (shape or full validation failed; run validate.mjs for details)
//
// Safety mechanisms, in order:
// 1. Lease gate: a live <dest>.lease (owner=/expiry= lines) blocks everyone
//    except the lease owner (src.owner). A present but malformed lease file
//    fails closed. An expired lease does not block.
// 2. Write lock: <dest>.lock created with O_EXCL and held across the whole
//    compare/backup/rename critical section, released in finally. This is
//    what actually serializes concurrent writers; the lease is advisory
//    session ownership, the lock is the mutual exclusion.
// 3. Revision CAS: src revision must parse (integer >= 0, or "rev-NNNN").
//    Stale (src < dest) refused. Equal revision allowed only for canonically
//    identical content (idempotent retry). A v2 dest without a parseable
//    revision is refused; a v1 dest without revision counts as revision 0.
// 4. Validate before commit: the temp file must pass validate.mjs (same
//    directory) before any rename. A structurally invalid checkpoint can
//    never overwrite a good dest. Previous dest is preserved as .bak via
//    temp+rename. Crash mid-write leaves old dest or new dest, never torn.
const [dest, src] = process.argv.slice(2);
if (!dest || !src) { console.error('Usage: node save.mjs <dest-checkpoint.json> <src-checkpoint.json>'); process.exit(2); }
const here = path.dirname(fileURLToPath(import.meta.url));
const validatorPath = path.join(here, 'validate.mjs');

function fail(code, msg) { const e = new Error(`${code} ${msg}`); e.isRefusal = true; throw e; }
function parseRev(r) {
  if (typeof r === 'number') return Number.isInteger(r) && r >= 0 ? r : null;
  if (typeof r === 'string') { const m = /^rev-(\d+)$/i.exec(r.trim()); if (m) return Number(m[1]); }
  return null;
}
function canonical(v) {
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number' && Number.isFinite(v)) return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  return 'null';
}

try {
// --- Lease gate (before lock; fail closed on malformed) ---
// Owner identity for the exemption comes from src, but src is parsed below
// for shape anyway; parse leniently here just for owner extraction.
let srcOwner = null;
try { srcOwner = JSON.parse(fs.readFileSync(src, 'utf8').replace(/^﻿/, '')).owner ?? null; } catch { /* handled below */ }
const leasePath = dest + '.lease';
if (fs.existsSync(leasePath)) {
  const raw = fs.readFileSync(leasePath, 'utf8');
  const ownerM = /^owner=(.+)$/m.exec(raw);
  const expiryM = /^expiry=(\S+)$/m.exec(raw);
  if (!ownerM || !expiryM || Number.isNaN(Date.parse(expiryM[1].trim()))) {
    fail('[E_LEASE_MALFORMED]', `lease file present but unparseable: ${leasePath} (fix or remove it manually)`);
  }
  const expiry = expiryM[1].trim();
  if (Date.parse(expiry) > Date.now()) {
    const leaseOwner = ownerM[1].trim();
    if (srcOwner !== leaseOwner) fail('[E_LEASE_HELD]', `lease held by ${leaseOwner} until ${expiry}`);
  }
}

// --- Write lock ---
const lockPath = dest + '.lock';
const lockToken = `${process.pid}-${Date.now()}-${Math.random()}`;
let lockFd = null;
function acquireLock() {
  try { const fd = fs.openSync(lockPath, 'wx'); fs.writeFileSync(fd, lockToken); return fd; }
  catch { return null; }
}
lockFd = acquireLock();
if (lockFd === null) {
  // Stale-lock recovery: a lock older than 30s is presumed abandoned by a
  // crashed holder. Break it once and retry. Fresh locks refuse.
  try {
    const st = fs.statSync(lockPath);
    if (Date.now() - st.mtimeMs > 30000) { fs.unlinkSync(lockPath); lockFd = acquireLock(); }
  } catch { /* raced removal; lockFd stays null */ }
}
if (lockFd === null) fail('[E_LOCKED]', `another save holds ${lockPath}`);
function releaseLock() {
  try { fs.closeSync(lockFd); } catch { /* already closed */ }
  try { if (fs.readFileSync(lockPath, 'utf8') === lockToken) fs.unlinkSync(lockPath); } catch { /* gone */ }
}

try {
  const data = fs.readFileSync(src, 'utf8').replace(/^﻿/, '');
  let parsed;
  try { parsed = JSON.parse(data); } catch { fail('[E_INVALID]', 'src is not valid JSON'); }
  const statuses = ['active', 'waiting', 'blocked', 'completed', 'cancelled'];
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
      ![1, 2].includes(parsed.version) ||
      typeof parsed.objective !== 'string' || !parsed.objective.trim() ||
      !statuses.includes(parsed.status)) {
    fail('[E_INVALID]', 'src fails shape guard (run validate.mjs for details)');
  }
  const srcRev = parseRev(parsed.revision);

  if (fs.existsSync(dest)) {
    let st = null;
    try { st = fs.statSync(dest); } catch { /* treat as absent below */ }
    if (st && st.isDirectory()) fail('[E_DEST_IS_DIRECTORY]', `dest is a directory: ${dest}`);
    if (st) {
      let destParsed = null, destData = null;
      try { destData = fs.readFileSync(dest, 'utf8').replace(/^﻿/, ''); destParsed = JSON.parse(destData); }
      catch { fail('[E_DEST_UNPARSEABLE]', 'existing dest checkpoint is unparseable (restore from .bak manually, then retry)'); }
      const destRevRaw = parseRev(destParsed.revision);
      let destRev;
      if (destRevRaw === null) {
        if (destParsed.version === 1) destRev = 0;
        else fail('[E_REVISION_FORMAT]', 'dest is v2 without a parseable revision; refusing to guess ordering');
      } else destRev = destRevRaw;
      if (srcRev === null) fail('[E_REVISION_FORMAT]', 'src revision missing or unparseable (dest exists)');
      if (srcRev < destRev) fail('[E_REVISION_REGRESSION]', `src revision ${srcRev} < dest revision ${destRev}`);
      if (srcRev === destRev && canonical(destParsed) !== canonical(parsed)) {
        fail('[E_REVISION_DIVERGENT_EQUAL]', `divergent content at equal revision ${srcRev} (bump revision to save changed content)`);
      }
    }
  } else if (srcRev === null && parsed.version === 2 && fs.existsSync(dest)) {
    fail('[E_REVISION_FORMAT]', 'src revision missing or unparseable');
  }

  const dir = path.dirname(path.resolve(dest));
  const tmp = path.join(dir, `.${path.basename(dest)}.tmp-${process.pid}`);
  try {
    fs.writeFileSync(tmp, data, 'utf8');
    try { const fd = fs.openSync(tmp, 'r+'); try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); } }
    catch { console.error('warning: fsync unavailable, continuing with atomic rename only'); }
    const v = spawnSync('node', [validatorPath, tmp], { encoding: 'utf8' });
    if (v.status !== 0) {
      try { fs.unlinkSync(tmp); } catch { /* gone */ }
      fail('[E_INVALID]', `validation failed, dest untouched: ${String(v.stdout || v.stderr || '').trim().split('\n')[0]}`);
    }
    if (fs.existsSync(dest)) {
      const bakTmp = dest + '.bak.tmp-' + process.pid;
      fs.copyFileSync(dest, bakTmp);
      fs.renameSync(bakTmp, dest + '.bak');
    }
    fs.renameSync(tmp, dest);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch { /* already gone */ }
    throw e;
  }
  console.log('Checkpoint saved atomically');
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  releaseLock();
}
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
