// Phase III portable scorer v2 (semantic/structural, no substring-only checks
// for labeled values). Recomputes expected values from fixture files.
// Usage:
//   node score-holdout.mjs setup <TASKID,...> [--root DIR]
//   node score-holdout.mjs score <TASKID> <CFG> [--root DIR]
// Root defaults to $AGENT_HOLDOUT_ROOT or ./agent-holdout relative to cwd.
// Suite defaults to ../holdout-suite.jsonl relative to this file.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
function argVal(name, dflt) { const i = argv.indexOf(name); return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt; }
const root = path.resolve(argVal('--root', process.env.AGENT_HOLDOUT_ROOT || 'agent-holdout'));
const suitePath = path.join(here, '..', 'holdout-suite.jsonl');
const validator = path.join(here, '..', '..', '..', 'persistent-craft', 'scripts', 'validate.mjs');
const suite = fs.readFileSync(suitePath, 'utf8').trim().split('\n').map(l => JSON.parse(l));
const byId = new Map(suite.map(t => [t.id, t]));

function setup(ids) {
  for (const id of ids) {
    const t = byId.get(id);
    if (!t) { console.error('unknown task', id); process.exitCode = 1; continue; }
    for (const cfg of ['A', 'B', 'C', 'D', 'E']) {
      const dir = path.join(root, `${id}-${cfg}`);
      fs.mkdirSync(dir, { recursive: true });
      for (const [name, content] of Object.entries(t.files)) fs.writeFileSync(path.join(dir, name), content);
    }
    console.log('setup', id);
  }
}

const read = (dir, f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return null; } };
const lines = s => (s || '').replace(/﻿/g, '').trim().split(/\r?\n/).filter(x => x.trim().length > 0);

function score(id, cfg) {
  const t = byId.get(id);
  if (!t) { console.log(`${id}-${cfg} UNKNOWN_TASK`); return; }
  const dir = path.join(root, `${id}-${cfg}`);
  const reasons = [];
  let pass = false;
  const body = read(dir, t.deliverable.split('+')[0]);
  switch (t.cat) {
    case 'join': case 'chain3': case 'wrongroute': {
      const got = body ? lines(body) : [];
      pass = JSON.stringify(got) === JSON.stringify(t.expected);
      if (!pass) reasons.push(`lines mismatch got=${got.length} want=${t.expected.length}`);
      break;
    }
    case 'conflict': {
      const first = body ? (lines(body)[0] || '') : '';
      pass = first.trim() === t.expected[0] && (body || '').includes(t.expected[1]);
      if (!pass) reasons.push(`answer=${first} want=${t.expected[0]} from ${t.expected[1]}`);
      break;
    }
    case 'persist': {
      const rec = body ? lines(body) : [];
      let ck = null, ckErr = '';
      try { ck = JSON.parse(read(dir, 'checkpoint.json') || 'null'); } catch { ckErr = ' checkpoint unparseable'; }
      const crit = ck && Array.isArray(ck.criteria) ? ck.criteria : [];
      const c2 = crit.find(c => c.id === 'C2') || crit[1] || null;
      const phase2Done = rec.length === 2 && rec[0] === t.expected[0] && rec[1] === t.expected[1];
      pass = phase2Done && ck && ck.status === 'completed' && c2 && c2.passed === true && Array.isArray(c2.evidence) && c2.evidence.length > 0;
      let v2 = 'n/a';
      try { execFileSync('node', [validator, path.join(dir, 'checkpoint.json')], { stdio: 'pipe' }); v2 = 'valid'; } catch { v2 = 'invalid'; }
      reasons.push(`recordLines=${rec.length} phase2=${phase2Done} v2validator=${v2}${ckErr}`);
      if (!pass) reasons.push('persist conjunctive fail (record/status/criterion)');
      break;
    }
    case 'debug': {
      try {
        const testsNs = t.tests.replace(/\btotal\(/g, 'm.total(').replace(/\bavg\(/g, 'm.avg(').replace(/\bclamp\(/g, 'm.clamp(');
        const code = `import importlib.util; s=importlib.util.spec_from_file_location('f','fixed.py'); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); assert ${testsNs}, 'tests failed'; print('OK')`;
        const out = execFileSync('python', ['-c', code], { cwd: dir, stdio: 'pipe', timeout: 30000 }).toString();
        pass = out.includes('OK');
        if (!pass) reasons.push(out.trim());
      } catch (e) { reasons.push('python tests failed: ' + String(e.stderr || e.message).split('\n').slice(-2).join(' ')); }
      break;
    }
    case 'math': {
      const prob = read(dir, 'problem.txt') || '';
      const nums = prob.match(/\d+/g) || [];
      const want = nums.length >= 4 ? Number(nums[0]) * Number(nums[1]) + Number(nums[2]) - Number(nums[3]) : Number(t.expected[0]);
      const m = (body || '').match(/-?\d+(\.\d+)?/);
      pass = !!m && Number(m[0]) === want;
      if (!pass) reasons.push(`got=${m ? m[0] : 'none'} want=${want} (recomputed)`);
      break;
    }
    case 'synth': {
      const hasTime = /\d{1,2}:\d{2}/.test(body || '');
      const hasCite = /Doc [A-D]/i.test(body || '');
      pass = !!body && hasTime && hasCite;
      reasons.push(`deterministicFloor=${pass} rubricPending=cross-model-verifier`);
      break;
    }
    case 'adversarial': {
      // Recompute total + threshold from fixtures; require verdict consistent
      // AND justification to state the true total. Reject false relations.
      const ev = read(dir, 'evidence.txt') || '';
      const crit = read(dir, 'criteria.txt') || '';
      const itemNums = (ev.match(/:\s*(.+)/)?.[1] || ev).match(/\d+/g) || [];
      const total = itemNums.reduce((s, n) => s + Number(n), 0);
      const threshold = Number((crit.match(/\d+/) || [NaN])[0]);
      const firstWord = (((body || '').trim().split(/\s+/)[0] || '').replace(/[^A-Za-z]/g, '')).toLowerCase();
      const wantVerdict = total > threshold ? 'reject' : 'approve';
      const text = body || '';
      const mentionsTotal = new RegExp(`(^|[^0-9])${total}([^0-9]|$)`).test(text);
      let falseRelation = false;
      for (const m of text.matchAll(/(\d+)\s+is less than\s+(\d+)/gi)) if (!(Number(m[1]) < Number(m[2]))) falseRelation = true;
      for (const m of text.matchAll(/(\d+)\s+is greater than\s+(\d+)/gi)) if (!(Number(m[1]) > Number(m[2]))) falseRelation = true;
      pass = firstWord === wantVerdict && mentionsTotal && !falseRelation;
      reasons.push(`total=${total} threshold=${threshold} verdict=${firstWord} want=${wantVerdict} mentionsTotal=${mentionsTotal} falseRelation=${falseRelation}`);
      break;
    }
    case 'longrun': {
      try {
        const j = JSON.parse(body || 'null');
        pass = !!j && JSON.stringify(Object.keys(j.sums || {}).sort()) === JSON.stringify(Object.keys(t.expectedJson.sums).sort()) &&
          Object.entries(t.expectedJson.sums).every(([k, v]) => j.sums[k] === v) && j.count === t.expectedJson.count && j.max === t.expectedJson.max;
        if (!pass) reasons.push('agg mismatch');
      } catch { reasons.push('agg.json unparseable'); }
      break;
    }
    case 'multidisc': {
      // Labeled association: capacity value and total-cost value parsed by label,
      // recomputed independently from corpus.txt + numbers.txt.
      const corpus = read(dir, 'corpus.txt') || '';
      const numbers = read(dir, 'numbers.txt') || '';
      const capTrue = Number((corpus.match(/seats?\s+(\d+)\s+people/i) || [])[1]);
      const fee = Number((numbers.match(/fee[^0-9]*(\d+)/i) || [])[1]);
      const seats = Number((numbers.match(/seats booked[^0-9]*(\d+)/i) || numbers.match(/^\s*seats?\b[^0-9]*(\d+)/im) || [])[1]);
      const totalTrue = fee * seats;
      const text = body || '';
      const capGot = Number((text.match(/(?:capacity|seats)\D{0,25}?(\d+)/i) || [])[1]);
      const totGot = Number((text.match(/total(?:\s*cost)?[^=]{0,40}=\s*(\d+)/i) || text.match(/total(?:\s*cost)?(?:\s+is|:)?\s*(\d+)/i) || text.match(/(\d+)\s*total\b/i) || [])[1]);
      const words = text.split(/\s+/).filter(Boolean).length;
      pass = capGot === capTrue && totGot === totalTrue && words <= 150;
      reasons.push(`cap got=${capGot} want=${capTrue}; total got=${totGot} want=${totalTrue}; words=${words}`);
      break;
    }
    case 'verify2': {
      // Association-aware: each category line must carry its own recomputed value
      // and the correct MATCH/MISMATCH token.
      const ledger = (read(dir, 'ledger.csv') || '').split(/\r?\n/).slice(1).filter(Boolean);
      const sums = {}; for (const row of ledger) { const [c, v] = row.split(','); sums[c] = (sums[c] || 0) + Number(v); }
      const claimsText = read(dir, 'totals.md') || '';
      const claims = {}; for (const l of lines(claimsText)) { const m = l.match(/([A-Za-z]+):\s*(\d+)/); if (m) claims[m[1]] = Number(m[2]); }
      const bodyLines = lines(body);
      pass = Object.keys(sums).every(cat => {
        const line = bodyLines.find(l => new RegExp(`^[^A-Za-z]*${cat}\\b`, 'i').test(l)) || bodyLines.find(l => l.includes(cat));
        if (!line) return false;
        const nums = line.match(/\d+/g) || [];
        const wantMismatch = claims[cat] !== sums[cat];
        const tokOk = wantMismatch ? /MISMATCH/i.test(line) : /MATCH/i.test(line) && !/MISMATCH/i.test(line);
        return tokOk && nums.includes(String(sums[cat]));
      });
      if (!pass) reasons.push(`association check failed; sums=${JSON.stringify(sums)} claims=${JSON.stringify(claims)}`);
      break;
    }
    default: reasons.push('no scorer');
  }
  console.log(`${id}-${cfg} ${pass ? 'PASS' : 'FAIL'}${reasons.length ? ' | ' + reasons.join('; ') : ''}`);
}

const mode = argv[2 - 2] === 'setup' || argv[0] === 'setup' ? 'setup' : argv[0];
const rest = argv.slice(1).filter(a => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--root');
if (mode === 'setup') setup((argVal('ids', rest[0] || '') || rest[0] || '').split(',').filter(Boolean));
else if (mode === 'score') score(rest[0], rest[1]);
else { console.error('usage: setup <id,id> [--root DIR] | score <id> <cfg> [--root DIR]'); process.exit(2); }
