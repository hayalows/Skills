import fs from 'node:fs';
import path from 'node:path';
// Usage: node save.mjs <dest-checkpoint.json> <src-checkpoint.json>
// Refuses when a live lease file (<dest>.lease with owner=/expiry= lines)
// is held by another owner. Parses src and refuses structurally invalid
// checkpoints (must be an object with version 1 or 2 and a known status).
// The previous dest is preserved as dest.bak via an atomic rename, then
// src replaces dest via temp file in the same directory plus rename.
// A crash mid-write therefore leaves either the old dest or the new dest,
// never a torn file. Run validate.mjs for full structural checks.
const [dest, src] = process.argv.slice(2);
if(!dest || !src){ console.error('Usage: node save.mjs <dest-checkpoint.json> <src-checkpoint.json>'); process.exit(2); }
try {
  const leasePath = dest + '.lease';
  if (fs.existsSync(leasePath)) {
    const lease = fs.readFileSync(leasePath, 'utf8');
    const expiry = /expiry=(.+)/.exec(lease)?.[1]?.trim();
    const owner = /owner=(.+)/.exec(lease)?.[1]?.trim();
    if (expiry && !Number.isNaN(Date.parse(expiry)) && Date.parse(expiry) > Date.now()) {
      console.error(`refusing to save: lease held by ${owner || 'another owner'} until ${expiry}`);
      process.exit(1);
    }
  }
  const data = fs.readFileSync(src, 'utf8').replace(/^\uFEFF/, '');
  const parsed = JSON.parse(data);
  const statuses = ['active', 'waiting', 'blocked', 'completed', 'cancelled'];
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
      ![1, 2].includes(parsed.version) ||
      typeof parsed.objective !== 'string' || !parsed.objective.trim() ||
      !statuses.includes(parsed.status)) {
    console.error('refusing to save structurally invalid checkpoint (run validate.mjs for details)');
    process.exit(1);
  }
  const dir = path.dirname(path.resolve(dest));
  const tmp = path.join(dir, `.${path.basename(dest)}.tmp-${process.pid}`);
  try {
    fs.writeFileSync(tmp, data, 'utf8');
    // Flush best-effort. Some platforms (Windows) reject fsync on certain
    // handles or filesystems; the atomic rename below is the main guarantee.
    try { const fd = fs.openSync(tmp, 'r+'); try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); } }
    catch { console.error('warning: fsync unavailable, continuing with atomic rename only'); }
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
} catch (e) { console.error(e.message); process.exitCode = 1; }
