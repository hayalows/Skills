// Phase III checkpoint fault-injection tests for persistent-craft save.mjs.
// Covers: revision regression, equal-revision divergence, idempotent retry,
// lease held/expired, corrupt dest, backup preservation, stale-write atomicity.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, spawn } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const save = path.join(here, '..', '..', '..', 'persistent-craft', 'scripts', 'save.mjs');
const tmpl = JSON.parse(fs.readFileSync(path.join(here, '..', '..', '..', 'persistent-craft', 'templates', 'checkpoint.json'), 'utf8'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase3-ckpt-'));
let failures = 0, checks = 0;
function ck(rev, obj) { const c = structuredClone(tmpl); c.revision = rev; c.objective = obj; c.status = 'active'; return c; }
function write(name, obj) { const p = path.join(dir, name); fs.writeFileSync(p, JSON.stringify(obj)); return p; }
function run(dest, src) { const r = spawnSync('node', [save, dest, src], { encoding: 'utf8' }); return r.status; }
function expect(label, cond) { checks++; if (!cond) failures++; console.log(`${cond ? 'ok' : 'FAIL'} ${label}`); }

const dest = path.join(dir, 'checkpoint.json');
const rev4 = write('rev4.json', ck('rev-0004', 'four'));
const rev2 = write('rev2.json', ck('rev-0002', 'two'));
const rev5 = write('rev5.json', ck('rev-0005', 'five'));
const rev5alt = write('rev5alt.json', ck('rev-0005', 'five altered'));

expect('first save rev4 accepted', run(dest, rev4) === 0);
expect('stale rev2 refused', run(dest, rev2) !== 0);
expect('dest still rev4 after stale attempt', JSON.parse(fs.readFileSync(dest, 'utf8')).revision === 'rev-0004');
expect('rev5 accepted', run(dest, rev5) === 0);
expect('bak holds rev4', JSON.parse(fs.readFileSync(dest + '.bak', 'utf8')).revision === 'rev-0004');
expect('equal rev divergent refused', run(dest, rev5alt) !== 0);
expect('equal rev identical allowed', run(dest, rev5) === 0);
// Lease held
fs.writeFileSync(dest + '.lease', 'owner=other\nexpiry=2999-01-01T00:00:00Z\n');
const rev6 = write('rev6.json', ck('rev-0006', 'six'));
expect('live lease refused', run(dest, rev6) !== 0);
fs.writeFileSync(dest + '.lease', 'owner=other\nexpiry=2020-01-01T00:00:00Z\n');
expect('expired lease allowed', run(dest, rev6) === 0);
fs.unlinkSync(dest + '.lease');
// Corrupt dest refused
const dest2 = path.join(dir, 'corrupt.json');
fs.writeFileSync(dest2, '{not json');
expect('corrupt dest refused', run(dest2, rev4) !== 0);
// Missing revision src refused when dest exists
const noRev = write('norev.json', { version: 2, objective: 'x', status: 'active' });
expect('missing revision refused (dest exists)', run(dest, noRev) !== 0);
// Structurally invalid src refused
const bad = write('bad.json', { hello: 'world' });
expect('invalid shape refused', run(dest, bad) !== 0);
expect('dest unchanged after refusals', JSON.parse(fs.readFileSync(dest, 'utf8')).revision === 'rev-0006');

// Malformed lease fails closed
fs.writeFileSync(dest + '.lease', 'garbage lease with no fields\n');
expect('malformed lease refused', run(dest, write('rev7.json', ck('rev-0007', 'seven'))) !== 0);
fs.unlinkSync(dest + '.lease');
// Own lease (owner matches src.owner from template) allowed
const ownLease = 'owner=Name or ID of the single agent responsible for this checkpoint\nexpiry=2999-01-01T00:00:00Z\n';
fs.writeFileSync(dest + '.lease', ownLease);
expect('own live lease allowed', run(dest, write('rev8.json', ck('rev-0008', 'eight'))) === 0);
fs.unlinkSync(dest + '.lease');
// Float revision refused
const floatRev = write('floatrev.json', { ...ck('rev-0009', 'nine'), revision: 9.5 });
expect('float revision refused', run(dest, floatRev) !== 0);
// Structurally invalid (missing criteria) refused before commit, dest unchanged
const beforeInvalid = fs.readFileSync(dest, 'utf8');
const invalid = ck('rev-0010', 'ten'); delete invalid.criteria;
expect('invalid checkpoint refused', run(dest, write('invalid.json', invalid)) !== 0);
expect('dest unchanged after invalid refusal', fs.readFileSync(dest, 'utf8') === beforeInvalid);
// Concurrent equal-revision divergent writers: exactly one wins
const destConc = path.join(dir, 'conc.json');
run(destConc, write('conc-seed.json', ck('rev-0004', 'seed')));
const concA = write('conc-a.json', ck('rev-0005', 'writer A'));
const concB = write('conc-b.json', ck('rev-0005', 'writer B'));
const runAsync = srcF => new Promise(res => { const c = spawn('node', [save, destConc, srcF]); c.on('close', code => res(code)); c.on('error', () => res(-1)); });
const concResults = await Promise.all([runAsync(concA), runAsync(concB)]);
expect('concurrent divergent equal-rev: exactly one accepted', concResults.filter(c => c === 0).length === 1);
let concParses = false;
try { JSON.parse(fs.readFileSync(destConc, 'utf8')); concParses = true; } catch { concParses = false; }
expect('concurrent dest remains parseable', concParses);
expect('no lock leftover', !fs.existsSync(destConc + '.lock'));
// Stale lock (abandoned holder) is broken after 30s; fresh lock is not
const destStale = path.join(dir, 'stale.json');
run(destStale, write('stale-seed.json', ck('rev-0001', 'seed')));
fs.writeFileSync(destStale + '.lock', 'dead-holder');
const old = new Date(Date.now() - 60000);
fs.utimesSync(destStale + '.lock', old, old);
expect('stale lock broken, save proceeds', run(destStale, write('stale-next.json', ck('rev-0002', 'next'))) === 0);
fs.writeFileSync(destStale + '.lock', 'live-holder');
expect('fresh lock refused', run(destStale, write('stale-next2.json', ck('rev-0003', 'next2'))) !== 0);
fs.unlinkSync(destStale + '.lock');

console.log(`\n${checks - failures}/${checks} checkpoint fault checks passed; dir=${dir}`);
process.exitCode = failures ? 1 : 0;
