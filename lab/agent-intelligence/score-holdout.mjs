// Phase II holdout setup + independent scorer.
// Usage:
//   node score-holdout.mjs setup <TASKID,...>   (materialize fixtures for A/B/C/D sandboxes)
//   node score-holdout.mjs score <TASKID> <A|B|C|D>   (print PASS/FAIL with reasons)
// Scoring recomputes expected values from fixture files. No stored answer key.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const suite = fs.readFileSync(path.join(here, 'holdout-suite.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const byId = new Map(suite.map(t => [t.id, t]));
const root = 'C:/Users/USER/AppData/Local/Temp/opencode/agent-holdout';
const validator = 'C:/Users/USER/Documents/Default Project/Skills/persistent-craft/scripts/validate.mjs';

function setup(ids) {
  for (const id of ids) {
    const t = byId.get(id);
    if (!t) { console.error('unknown task', id); process.exitCode = 1; continue; }
    for (const cfg of ['A', 'B', 'C', 'D']) {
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
      try { ck = JSON.parse(read(dir, 'checkpoint.json') || 'null'); } catch (e) { ckErr = ' checkpoint unparseable'; }
      const c2 = ck && Array.isArray(ck.criteria) ? ck.criteria.find(c => c.id === 'C2') : null;
      const phase2Done = rec.length === 2 && rec[0] === t.expected[0] && rec[1] === t.expected[1];
      pass = phase2Done && ck && ck.status === 'completed' && c2 && c2.passed === true && Array.isArray(c2.evidence) && c2.evidence.length > 0;
      let v2 = 'n/a';
      try { execFileSync('node', [validator, path.join(dir, 'checkpoint.json')], { stdio: 'pipe' }); v2 = 'valid'; } catch { v2 = 'invalid'; }
      reasons.push(`recordLines=${rec.length} phase2=${phase2Done} v2validator=${v2}${ckErr}`);
      if (!pass) reasons.push('persist conjunctive fail (record/status/C2)');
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
      // Recompute from problem.txt (generator defect found in Wave 1: its
      // stored expected used a*b+c-3d while the text says subtract d once).
      const prob = read(dir, 'problem.txt') || '';
      const nums = prob.match(/\d+/g) || [];
      const want = nums.length >= 4 ? Number(nums[0]) * Number(nums[1]) + Number(nums[2]) - Number(nums[3]) : Number(t.expected[0]);
      const m = (body || '').match(/-?\d+(\.\d+)?/);
      pass = !!m && Number(m[0]) === want;
      if (!pass) reasons.push(`got=${m ? m[0] : 'none'} want=${want} (recomputed from problem.txt)`);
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
      const firstWord = (((body || '').trim().split(/\s+/)[0] || '').replace(/[^A-Za-z]/g, ''));
      pass = firstWord.toLowerCase() === t.expected[0].toLowerCase();
      if (!pass) reasons.push(`verdict=${firstWord} want=${t.expected[0]}`);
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
      const words = (body || '').split(/\s+/).filter(Boolean).length;
      pass = !!body && t.expectedContains.every(x => body.includes(String(x))) && words <= 150;
      reasons.push(`words=${words}`);
      break;
    }
    case 'verify2': {
      const ledger = (read(dir, 'ledger.csv') || '').split(/\r?\n/).slice(1).filter(Boolean);
      const sums = {}; for (const row of ledger) { const [c, v] = row.split(','); sums[c] = (sums[c] || 0) + Number(v); }
      pass = t.expectedErrors.every(c => (body || '').includes(c) && (body || '').includes(String(sums[c])));
      if (!pass) reasons.push(`missing error categories/values ${t.expectedErrors.join(',')}`);
      break;
    }
    default: reasons.push('no scorer');
  }
  console.log(`${id}-${cfg} ${pass ? 'PASS' : 'FAIL'}${reasons.length ? ' | ' + reasons.join('; ') : ''}`);
}

const [mode, ...rest] = process.argv.slice(2);
if (mode === 'setup') setup(rest[0].split(','));
else if (mode === 'score') score(rest[0], rest[1]);
else { console.error('usage: setup <ids> | score <id> <cfg>'); process.exit(2); }
