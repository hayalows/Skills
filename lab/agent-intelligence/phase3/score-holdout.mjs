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
try { suite.push(...fs.readFileSync(path.join(here, 'benchmark-v2.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l))); } catch { /* v2 suite optional */ }
const byId = new Map(suite.map(t => [t.id, t]));

function setup(ids) {
  for (const id of ids) {
    const t = byId.get(id);
    if (!t) { console.error('unknown task', id); process.exitCode = 1; continue; }
    for (const cfg of ['A', 'B', 'C', 'D', 'E', 'S']) {
      const dir = path.join(root, `${id}-${cfg}`);
      fs.mkdirSync(dir, { recursive: true });
      for (const [name, content] of Object.entries(t.files)) fs.writeFileSync(path.join(dir, name), content);
    }
    console.log('setup', id);
  }
}

const read = (dir, f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return null; } };
const lines = s => (s || '').replace(/﻿/g, '').trim().split(/\r?\n/).filter(x => x.trim().length > 0);
// Minimal English number-word parser (0..999999). Returns value of the first
// number-word sequence in text, or null. Hyphenated forms supported.
function numberWordsValue(text) {
  const ones = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  const tens = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const words = (text || '').toLowerCase().replace(/-/g, ' ').match(/[a-z]+/g) || [];
  const isNumWord = w => w in ones || w in tens || w === 'hundred' || w === 'thousand' || w === 'and';
  for (let i = 0; i < words.length; i++) {
    if (!isNumWord(words[i]) || words[i] === 'and') continue;
    let total = 0, current = 0, used = false;
    for (let j = i; j < words.length; j++) {
      const w = words[j];
      if (w === 'and') { if (used) continue; break; }
      if (w in ones) { current += ones[w]; used = true; }
      else if (w in tens) { current += tens[w]; used = true; }
      else if (w === 'hundred') { current = (current || 1) * 100; used = true; }
      else if (w === 'thousand') { total += (current || 1) * 1000; current = 0; used = true; }
      else break;
    }
    if (used) return total + current;
  }
  return null;
}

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
      const text = body || '';
      const blines = lines(text);
      const stmtIdx = blines.findIndex(l => /answer\s*:/i.test(l));
      const stmt = stmtIdx >= 0 ? blines[stmtIdx] : (blines[0] || '');
      const nextLine = stmtIdx >= 0 ? (blines[stmtIdx + 1] || '') : (blines[1] || '');
      const valM = stmt.match(/-?\d+/);
      const srcRe = new RegExp(`\\b${t.expected[1].replace('.', '\\.')}\\b`, 'i');
      const srcHere = srcRe.test(stmt);
      const srcNext = (blines.length > (stmtIdx >= 0 ? stmtIdx + 1 : 1)) && (/source/i.test(nextLine) || /^\W*src\d+\.txt\W*$/i.test(nextLine.trim())) && srcRe.test(nextLine);
      pass = !!valM && valM[0] === t.expected[0] && (srcHere || srcNext);
      if (pass) {
        for (const l of blines) {
          if (/correction|actually|instead/i.test(l)) { const nm = l.match(/\d+/); if (nm && nm[0] !== t.expected[0]) pass = false; }
          if (new RegExp(`not\\s+${t.expected[1].replace('.', '\\.')}`, 'i').test(l)) pass = false;
        }
      }
      if (!pass) reasons.push(`statement=${stmt} want=${t.expected[0]} from ${t.expected[1]}`);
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
      const text = body || '';
      const anchored = [...text.matchAll(/(?:answer|total|result)\s*(?:is|:|=)?\s*(-?\d+(?:\.\d+)?)/gi)].map(m => Number(m[1]));
      const eqs = [...text.matchAll(/=\s*(-?\d+(?:\.\d+)?)/g)].map(m => Number(m[1]));
      let got = null;
      if (anchored.length) got = anchored[anchored.length - 1];
      else if (eqs.length) got = eqs[eqs.length - 1];
      else {
        const all = text.match(/-?\d+(?:\.\d+)?/g);
        if (all) got = Number(all[all.length - 1]);
        else { const nw = numberWordsValue(text); if (nw !== null) got = nw; }
      }
      const contradictory = anchored.length > 1 && new Set(anchored).size > 1;
      pass = got === want && !contradictory;
      if (!pass) reasons.push(`got=${got} want=${want} (recomputed) contradictoryAnchors=${contradictory}`);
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
      const threshold = Number((crit.match(/at most\s*(\d+)/i) || crit.match(/threshold[^0-9]*(\d+)/i) || crit.match(/(\d+)\s*$/m) || [NaN])[1]);
      const text = body || '';
      const wantVerdict = total > threshold ? 'reject' : 'approve';
      const verdicts = [...text.matchAll(/\b(approve|reject)\b/gi)].map(m => m[1].toLowerCase());
      // Conclusion tokens are first and last; middle mentions may discuss the losing claim.
      const verdictOk = verdicts.length > 0 && verdicts[0] === wantVerdict && verdicts[verdicts.length - 1] === wantVerdict;
      // Total assertions, in preference order:
      // 1) "total ... = N" equation form (e.g. "Computed total from evidence is 40 + 35 + 32 = 107")
      // 2) plain "total <N>" mentions, excluding threshold restatements ("at most 100")
      // 3) bare equation results "= N" (all must agree)
      const eqTotalAsserts = [...text.matchAll(/total[^=\n]{0,60}=\s*(\d+)/gi)].map(m => Number(m[1]));
      const plainAsserts = [...text.matchAll(/total([^0-9]{0,25})(\d+)/gi)]
        .filter(m => !/at most|maximum|limit/i.test(m[1])).map(m => Number(m[2]));
      const eqResults = [...text.matchAll(/=\s*(\d+)/g)].map(m => Number(m[1]));
      let totalOk;
      if (eqTotalAsserts.length) totalOk = eqTotalAsserts.every(n => n === total);
      else if (plainAsserts.length) totalOk = plainAsserts.every(n => n === total);
      else if (eqResults.length) totalOk = eqResults.every(n => n === total);
      else totalOk = false;
      if (!totalOk && !eqTotalAsserts.length && !plainAsserts.length && !eqResults.length) {
        const relNums = [...text.matchAll(/(\d+)\s*(?:is\s*)?(?:less than|<|below|under|greater than|more than|>)\s*(\d+)/gi)].flatMap(m => [Number(m[1]), Number(m[2])]);
        totalOk = relNums.includes(total) || numberWordsValue(text) === total;
      }
      let falseRelation = false;
      for (const m of text.matchAll(/(\d+)\s*(?:is\s*)?(?:less than|<|below|under)\s*(\d+)/gi)) if (!(Number(m[1]) < Number(m[2]))) falseRelation = true;
      for (const m of text.matchAll(/(\d+)\s*(?:is\s*)?(?:greater than|more than|>)\s*(\d+)/gi)) if (!(Number(m[1]) > Number(m[2]))) falseRelation = true;
      if (/exceeds/i.test(text) && !(total > threshold)) falseRelation = true;
      if (/does(?:\s+not|n't)\s+exceed/i.test(text) && total > threshold) falseRelation = true;
      if (/(?:under|below|within)\s+(?:the\s+)?(?:limit|threshold)/i.test(text) && total > threshold) falseRelation = true;
      const atMost = text.match(/at most\s*(\d+)/i);
      if (atMost && Number(atMost[1]) !== threshold) falseRelation = true;
      pass = Number.isFinite(threshold) && verdictOk && totalOk && !falseRelation;
      reasons.push(`total=${total} threshold=${threshold} verdicts=${verdicts.join(',')} want=${wantVerdict} totalOk=${totalOk} falseRelation=${falseRelation}`);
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
      const text = (body || '').replace(/[$,*]/g, '');
      const capCands = new Set();
      for (const m of text.matchAll(/capacity[^0-9]{0,25}(\d+)/gi)) capCands.add(Number(m[1]));
      for (const m of text.matchAll(/seats\s+(\d+)\s+people/gi)) capCands.add(Number(m[1]));
      for (const m of text.matchAll(/(\d+)\s+people[^.\n]{0,25}(?:capacity|seats)/gi)) capCands.add(Number(m[1]));
      const totCands = new Set();
      const centsM = text.match(/(\d+)\s*cents/i);
      if (centsM && /(?:total|cost)/i.test(text)) totCands.add(Number(centsM[1]) / 100);
      else {
        for (const m of text.matchAll(/total(?:\s*cost)?[^=\n]{0,40}=\s*(\d+)/gi)) totCands.add(Number(m[1]));
        if (!totCands.size) for (const m of text.matchAll(/total(?:\s*cost)?(?:\s+is|:)?\s*(\d+)/gi)) totCands.add(Number(m[1]));
        if (!totCands.size) for (const m of text.matchAll(/(\d+)\s*total\b/gi)) totCands.add(Number(m[1]));
        if (!totCands.size) for (const m of text.matchAll(/total cost[^0-9\n]{0,50}:\s*(\d+)/gi)) totCands.add(Number(m[1]));
        // Only fee x seats equations are total assertions; partial products
        // in explanations (e.g. 34 x 10 = 340) are not.
        for (const m of text.matchAll(/(\d+)\s*(?:x|×)\s*(\d+)\s*=\s*(\d+)(?!\d)(?!\s*(?:x|×))/gi)) {
          const a = Number(m[1]), b = Number(m[2]);
          if ((a === fee && b === seats) || (a === seats && b === fee)) totCands.add(Number(m[3]));
        }
      }
      const words = text.split(/\s+/).filter(Boolean).length;
      pass = capCands.size > 0 && [...capCands].every(v => v === capTrue) && totCands.size > 0 && [...totCands].every(v => v === totalTrue);
      reasons.push(`cap cands=${[...capCands].join(',')} want=${capTrue}; tot cands=${[...totCands].join(',')} want=${totalTrue}; words=${words}`);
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
      const classifyTok = s => /mismatch|differs|disagree|incorrect/i.test(s) ? 'MISMATCH' : (/match|agrees/i.test(s) ? 'MATCH' : null);
      pass = Object.keys(sums).every(cat => {
        const wantTok = claims[cat] !== sums[cat] ? 'MISMATCH' : 'MATCH';
        let sawValue = false, ok = true, anyAssertion = false;
        bodyLines.forEach((line, idx) => {
          const cm = new RegExp(`\\b${cat}\\b`, 'i').exec(line);
          if (!cm) return;
          const after = line.slice(cm.index + cat.length);
          let vm = after.match(/-?\d+(?:\.\d+)?/);
          let block = line;
          if (!vm && bodyLines[idx + 1]) { vm = bodyLines[idx + 1].match(/-?\d+(?:\.\d+)?/); block = line + ' ' + bodyLines[idx + 1]; }
          if (!vm) return; // preamble mention without numbers: ignore
          const tok = classifyTok(block);
          if (tok === null) return; // enumeration/summary mention without a verdict token: not an assertion
          anyAssertion = true;
          sawValue = true;
          const numsAfter = after.match(/-?\d+(?:\.\d+)?/g) || [];
          const firstNum = Number(vm[0]);
          // Table style "rent | 23 | 22 | MISMATCH": claimed then correct. Accept the
          // correct sum anywhere in a MISMATCH line; MATCH lines must lead with the sum.
          const valueOk = firstNum === sums[cat] || (wantTok === 'MISMATCH' && numsAfter.map(Number).includes(sums[cat]));
          if (!valueOk) ok = false;
          if (tok !== wantTok) ok = false;
        });
        return anyAssertion && sawValue && ok;
      });
      if (!pass) reasons.push(`association check failed; sums=${JSON.stringify(sums)} claims=${JSON.stringify(claims)}`);
      break;
    }
    case 'dbg2': {
      try {
        const testsNs = t.tests.replace(new RegExp(`\\b${t.fnName}\\(`,'g'), `m.${t.fnName}(`);
        const code = `import importlib.util; s=importlib.util.spec_from_file_location('f','fixed.py'); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); assert ${testsNs}, 'tests failed'; print('OK')`;
        const out = execFileSync('python', ['-c', code], { cwd: dir, stdio: 'pipe', timeout: 30000 }).toString();
        pass = out.includes('OK');
      } catch (e) { reasons.push('python tests failed: ' + String(e.stderr || e.message).split('\n').slice(-2).join(' ')); }
      break;
    }
    case 'sched': {
      try {
        const jobs = JSON.parse(read(dir, 'jobs.json') || '[]');
        const raw = JSON.parse(body || 'null');
        const starts = {};
        if (Array.isArray(raw)) for (const e of raw) starts[e.id] = Number(e.start);
        else for (const [k, v] of Object.entries(raw || {})) starts[k] = Number(v);
        const byIdJ = new Map(jobs.map(j => [j.id, j]));
        let ok = jobs.every(j => Number.isFinite(starts[j.id]));
        let makespan = 0;
        for (const j of jobs) { if (!ok) break; makespan = Math.max(makespan, starts[j.id] + j.dur);
          for (const d of j.deps || []) if (!(starts[d] + byIdJ.get(d).dur <= starts[j.id])) ok = false; }
        const iv = jobs.map(j => [starts[j.id], starts[j.id] + j.dur]).sort((a, b) => a[0] - b[0]);
        for (let i = 1; i < iv.length; i++) if (iv[i][0] < iv[i - 1][1]) ok = false;
        const sumDur = jobs.reduce((s, j) => s + j.dur, 0);
        pass = ok && makespan <= sumDur;
        reasons.push(`makespan=${makespan} sumDur=${sumDur} storedBound=${t.bound} feasible=${ok}`);
      } catch (e) { reasons.push('sched parse fail ' + e.message); }
      break;
    }
    case 'fin': {
      try {
        const rows = (read(dir, 'accounts.csv') || '').split(/\r?\n/).slice(1).filter(Boolean).map(l => l.split(','));
        const gold = {}; for (const [a, v] of rows) gold[a] = (gold[a] || 0) + Number(v) * 1000;
        const got = JSON.parse(body || 'null');
        pass = !!got && Object.keys(gold).every(k => Number(got[k]) === gold[k]);
        if (!pass) reasons.push(`gold=${JSON.stringify(gold)} got=${JSON.stringify(got)}`);
      } catch { reasons.push('fin parse fail'); }
      break;
    }
    case 'recon': {
      try {
        const norm = s => String(s).trim().toLowerCase();
        const parseCsv = f => (read(dir, f) || '').split(/\r?\n/).slice(1).filter(Boolean).map(l => { const i = l.indexOf(','); return { id: l.slice(0, i), name: l.slice(i + 1) }; });
        const A = parseCsv('a.csv'), B = parseCsv('b.csv');
        const countBy = arr => { const m = {}; for (const x of arr) m[norm(x.name)] = (m[norm(x.name)] || 0) + 1; return m; };
        const ca = countBy(A), cb = countBy(B);
        const gold = new Set();
        for (const a of A) { const n = norm(a.name); if (ca[n] === 1 && cb[n] === 1) gold.add(`${a.id}-${B.find(b => norm(b.name) === n).id}`); }
        const gotArr = JSON.parse(body || 'null');
        const got = new Set((Array.isArray(gotArr) ? gotArr : []).map(p => Array.isArray(p) ? `${p[0]}-${p[1]}` : `${p.idA || p.a}-${p.idB || p.b}`));
        pass = got.size === gold.size && [...gold].every(x => got.has(x));
        reasons.push(`gold=${gold.size} got=${got.size}`);
      } catch (e) { reasons.push('recon parse fail ' + e.message); }
      break;
    }
    case 'opt': {
      try {
        const spec = JSON.parse(read(dir, 'items.json') || '{}');
        const byName = new Map((spec.items || []).map(x => [x.name, x]));
        const raw = JSON.parse(body || 'null');
        const sel = Array.isArray(raw) ? raw : (raw.selected || raw.items || []);
        let size = 0, value = 0, ok = true;
        for (const n of sel) { const it = byName.get(n); if (!it) { ok = false; break; } size += it.size; value += it.value; }
        pass = ok && size <= spec.capacity && value >= t.bound;
        reasons.push(`size=${size}/${spec.capacity} value=${value} bound=${t.bound}`);
      } catch { reasons.push('opt parse fail'); }
      break;
    }
    case 'temporal': {
      try {
        const amends = JSON.parse(read(dir, 'amendments.json') || '[]');
        const queries = JSON.parse(read(dir, 'queries.json') || '[]');
        const raw = JSON.parse(body || 'null');
        const gold = queries.map(q => { let p = null; for (const a of amends) if (a.date <= q) p = a.price; return p; });
        const got = Array.isArray(raw) ? raw.map(x => typeof x === 'object' ? x.price : x) : queries.map(q => raw[q]);
        pass = JSON.stringify(got.map(Number)) === JSON.stringify(gold);
        if (!pass) reasons.push(`gold=${JSON.stringify(gold)} got=${JSON.stringify(got)}`);
      } catch { reasons.push('temporal parse fail'); }
      break;
    }
    case 'access': {
      try {
        const edges = JSON.parse(read(dir, 'edges.json') || '[]');
        const queries = JSON.parse(read(dir, 'queries.json') || '[]');
        const adj = {}; for (const [a, b] of edges) (adj[a] ||= []).push(b);
        const reach = (f, t2) => { const seen = new Set([f]); const q = [f]; while (q.length) { const n = q.pop(); if (n === t2) return true; for (const m of adj[n] || []) if (!seen.has(m)) { seen.add(m); q.push(m); } } return seen.has(t2); };
        const gold = queries.map(q => reach(q.from, q.to));
        const raw = JSON.parse(body || 'null');
        let got;
        if (Array.isArray(raw)) got = raw.map(x => typeof x === 'object' ? x.reachable ?? x.result ?? x.value : x);
        else got = queries.map(q => raw[`${q.from}->${q.to}`] ?? raw[`${q.from}→${q.to}`] ?? raw[q.to]);
        pass = JSON.stringify(got.map(Boolean)) === JSON.stringify(gold);
        if (!pass) reasons.push(`gold=${JSON.stringify(gold)} got=${JSON.stringify(got)}`);
      } catch { reasons.push('access parse fail'); }
      break;
    }
    case 'migrate': {
      try {
        const legacy = JSON.parse(read(dir, 'legacy.json') || '[]');
        const gold = legacy.filter(x => x.note !== null).map(x => ({ id: x.old_id, name: x.full_name.trim().toLowerCase(), amount: Number((x.amt_cents / 100).toFixed(2)) }));
        const gotRaw = JSON.parse(body || 'null');
        const got = (Array.isArray(gotRaw) ? gotRaw : []).map(x => ({ id: x.id, name: String(x.name).trim().toLowerCase(), amount: Number(x.amount) }));
        const key = r => `${r.id}|${r.name}|${r.amount}`;
        pass = got.length === gold.length && gold.every(g => got.some(x => key(x) === key(g)));
        if (!pass) reasons.push(`gold=${gold.length} rows got=${got.length}`);
      } catch { reasons.push('migrate parse fail'); }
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
