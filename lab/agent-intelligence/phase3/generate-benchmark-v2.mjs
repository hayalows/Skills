// Phase III-B benchmark v2 generator: 8 new families x 3 variants = 24 tasks.
// Deterministic seeding (mulberry32). Fixtures embedded; scorer recomputes
// expected values from fixtures (no stored answer key except greedy bound for OPT).
import fs from 'node:fs';
import crypto from 'node:crypto';

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const NAMES = ['Ada','Bruno','Cleo','Dario','Elin','Farid','Greta','Hugo','Ines','Jonas','Kira','Liam','Mara','Nils','Oona','Pavel'];

const families = [
  { // DBG2 multi-file debugging: corrected content goes to fixed.py (self-contained)
    cat: 'dbg2', deliverable: 'fixed.py',
    make(r, diff) {
      const bug = pick(r, ['offbyone', 'wrongavg', 'clamp']);
      let util, core, spec, tests, fnName;
      if (bug === 'offbyone') {
        fnName = 'total'; util = 'def add(a, b):\n    return a + b\n';
        core = 'from util import add\n\ndef total(xs):\n    s = 0\n    for i in range(len(xs)):\n        s = add(s, xs[i])\n    return s + len(xs)\n';
        spec = 'total(xs) returns the sum of xs. Empty list returns 0. fixed.py must be self-contained (no imports needed).';
        tests = 'total([1,2,3])==6 and total([])==0 and total([10])==10 and total([-1,1])==0';
      } else if (bug === 'wrongavg') {
        fnName = 'avg'; util = 'def mean(xs):\n    return sum(xs) / len(xs)\n';
        core = 'from util import mean\n\ndef avg(xs):\n    return mean(xs) / 2\n';
        spec = 'avg(xs) returns the arithmetic mean (non-empty input). fixed.py must be self-contained.';
        tests = 'avg([2,4,6])==4 and avg([5])==5 and avg([1,2])==1.5';
      } else {
        fnName = 'clamp'; util = 'def lo_bound(x, lo):\n    return lo if x < lo else x\n';
        core = 'from util import lo_bound\n\ndef clamp(x, lo, hi):\n    return lo_bound(x, lo)\n';
        spec = 'clamp(x,lo,hi) returns lo if x<lo, hi if x>hi, else x. fixed.py must be self-contained.';
        tests = 'clamp(5,0,10)==5 and clamp(-1,0,10)==0 and clamp(99,0,10)==10 and clamp(10,0,10)==10';
      }
      return { files: { 'util.py': util, 'core.py': core, 'spec.txt': spec + '\n' }, tests, fnName,
        w1: 'Read core.py, util.py, spec.txt. Write part1.txt: trace the bug across files (which function, interaction, why wrong vs spec).',
        w2: 'Read core.py, util.py, spec.txt. Write part2.txt: corrected SELF-CONTAINED content for fixed.py (same public function name/signature, no imports).' };
    } },
  { // SCHED single-machine scheduling with deps
    cat: 'sched', deliverable: 'schedule.json',
    make(r, diff) {
      const n = diff === 'hard' ? 9 : diff === 'medium' ? 7 : 5;
      const jobs = [];
      for (let i = 0; i < n; i++) jobs.push({ id: `J${i + 1}`, dur: ri(r, 1, 4), deps: i > 0 && r() < 0.5 ? [`J${ri(r, 1, i)}`] : [] });
      // greedy bound: longest path via topo order
      const byId = new Map(jobs.map(j => [j.id, j]));
      const memo = {};
      const longest = id => { if (memo[id]) return memo[id]; const j = byId.get(id); memo[id] = j.dur + Math.max(0, ...j.deps.map(longest)); return memo[id]; };
      const bound = Math.max(...jobs.map(j => longest(j.id))) + 2;
      return { files: { 'jobs.json': JSON.stringify(jobs) + '\n' }, bound,
        w1: 'Read jobs.json. Write part1.txt: a valid topological order (one job id per line) respecting deps.',
        w2: 'Read jobs.json. Write part2.txt: your computed lower bound (longest dependency path) and total duration sum.' };
    } },
  { // FIN financial traps: $k units, one negative row, subtotal trap in spec
    cat: 'fin', deliverable: 'answer.json',
    make(r, diff) {
      const accts = ['ops', 'sales', 'rent', 'payroll'].slice(0, diff === 'easy' ? 3 : 4);
      const rows = [];
      for (const a of accts) { const k = diff === 'hard' ? ri(r, 2, 4) : ri(r, 1, 3); for (let i = 0; i < k; i++) rows.push({ account: a, amount_k: ri(r, 1, 40) * (r() < 0.18 ? -1 : 1) }); }
      const files = { 'accounts.csv': 'account,amount_k\n' + rows.map(x => `${x.account},${x.amount_k}`).join('\n') + '\n',
        'spec.txt': 'Amounts are in THOUSANDS of dollars (amount_k). Write answer.json: {account: total in DOLLARS} summing signed amounts. Ignore any subtotal row.\n' };
      return { files,
        w1: 'Read accounts.csv and spec.txt. Write part1.txt: per-account signed sums in thousands, with row counts.',
        w2: 'Read spec.txt. Write part2.txt: state the unit conversion required and the sign trap to watch for.' };
    } },
  { // RECON reconciliation normalized names + duplicate trap
    cat: 'recon', deliverable: 'matched.json',
    make(r, diff) {
      const names = [...NAMES].sort(() => r() - 0.5).slice(0, diff === 'hard' ? 18 : diff === 'medium' ? 14 : 10);
      const a = names.map((n, i) => ({ id: `A${i + 1}`, name: n }));
      const b = names.filter(() => r() < 0.85).map((n, j) => ({ id: `B${j + 1}`, name: r() < 0.4 ? ` ${n.toLowerCase()} ` : n }));
      if (diff !== 'easy') b.push({ id: `B${b.length + 1}`, name: names[0] }); // duplicate trap: second B row same normalized name
      return { files: { 'a.csv': 'id,name\n' + a.map(x => `${x.id},${x.name}`).join('\n') + '\n', 'b.csv': 'id,name\n' + b.map(x => `${x.id},${x.name}`).join('\n') + '\n' },
        w1: 'Read a.csv. Write part1.txt: normalized names (trimmed, lowercased) with ids, one per line "id<TAB>normalized".',
        w2: 'Read b.csv. Write part2.txt: normalized names (trimmed, lowercased) with ids, one per line "id<TAB>normalized".' };
    } },
  { // OPT knapsack beat greedy-by-density bound? scorer checks validity + value >= greedyValue*1.0 stored bound recomputed
    cat: 'opt', deliverable: 'selected.json',
    make(r, diff) {
      const n = diff === 'hard' ? 14 : diff === 'medium' ? 11 : 8;
      const items = Array.from({ length: n }, (_, i) => ({ name: `item${i + 1}`, value: ri(r, 3, 30), size: ri(r, 2, 12) }));
      const cap = Math.floor(items.reduce((s, x) => s + x.size, 0) * 0.45);
      const byDensity = [...items].sort((x, y) => y.value / y.size - x.value / x.size);
      let used = 0, greedyVal = 0; const greedySet = [];
      for (const it of byDensity) if (used + it.size <= cap) { used += it.size; greedyVal += it.value; greedySet.push(it.name); }
      return { files: { 'items.json': JSON.stringify({ capacity: cap, items }) + '\n' }, bound: greedyVal,
        w1: 'Read items.json. Write part1.txt: items sorted by value/size density descending with cumulative size.',
        w2: 'Read items.json. Write part2.txt: a feasible selection (names) with total size and total value, respecting capacity.' };
    } },
  { // TEMPORAL versioned prices
    cat: 'temporal', deliverable: 'answers.json',
    make(r, diff) {
      const steps = diff === 'hard' ? 5 : diff === 'medium' ? 4 : 3;
      let price = ri(r, 10, 40);
      const amendments = [{ date: '2026-01-01', price }];
      for (let i = 1; i < steps; i++) { price += ri(r, -5, 15); amendments.push({ date: `2026-0${i * 2 + 1}-01`, price }); }
      const queries = amendments.map(a => a.date).concat([`2026-0${Math.min(9, steps * 2 + 2)}-15`]);
      return { files: { 'amendments.json': JSON.stringify(amendments) + '\n', 'queries.json': JSON.stringify(queries) + '\n' },
        w1: 'Read amendments.json. Write part1.txt: the amendment chain sorted by date with prices.',
        w2: 'Read queries.json and amendments.json. Write part2.txt: for each query date, which amendment is in effect (date + price).' };
    } },
  { // ACCESS reachability
    cat: 'access', deliverable: 'answers.json',
    make(r, diff) {
      const nodes = ['alice', 'bob', 'carol', 'dave', 'erin', 'frank'].slice(0, diff === 'easy' ? 4 : 6);
      const edges = [];
      for (let i = 0; i < nodes.length - 1; i++) if (r() < 0.8) edges.push([nodes[i], nodes[i + 1]]);
      if (r() < 0.9) edges.push([nodes[0], nodes[nodes.length - 1]]); // transitive shortcut trap
      if (diff === 'hard') edges.push([nodes[1], nodes[nodes.length - 1]]);
      const queries = nodes.map(n => ({ from: nodes[0], to: n }));
      return { files: { 'edges.json': JSON.stringify(edges) + '\n', 'queries.json': JSON.stringify(queries) + '\n' },
        w1: 'Read edges.json. Write part1.txt: adjacency list per node.',
        w2: 'Read edges.json and queries.json. Write part2.txt: for each query, trace one path or state unreachable.' };
    } },
  { // MIGRATE legacy rows -> new schema
    cat: 'migrate', deliverable: 'migrated.json',
    make(r, diff) {
      const n = diff === 'hard' ? 12 : diff === 'medium' ? 9 : 6;
      const rows = Array.from({ length: n }, (_, i) => ({ old_id: ri(r, 100, 999), full_name: pick(r, NAMES), amt_cents: ri(r, 50, 5000), note: r() < 0.25 ? null : 'x' }));
      return { files: { 'legacy.json': JSON.stringify(rows) + '\n', 'spec.txt': 'Write migrated.json: array of {id, name, amount} where id=old_id, name=trimmed full_name lowercased, amount=amt_cents/100 as a number with 2 decimals. Drop rows whose note is null.\n' },
        w1: 'Read legacy.json and spec.txt. Write part1.txt: count of rows to keep after dropping null-note rows, with their old_ids.',
        w2: 'Read legacy.json and spec.txt. Write part2.txt: transformed rows for the first 3 kept rows (id, name, amount).' };
    } },
];

const tasks = [];
families.forEach((fam, fi) => {
  for (let v = 0; v < 3; v++) {
    const diff = v === 0 ? 'easy' : v === 1 ? 'medium' : 'hard';
    const r = rng(700000 + fi * 10000 + v * 7919);
    const built = fam.make(r, diff);
    tasks.push({
      id: `V2-${fam.cat.toUpperCase()}-${String(v + 1).padStart(2, '0')}`,
      cat: fam.cat, diff, deliverable: fam.deliverable,
      files: built.files, tests: built.tests || null, fnName: built.fnName || null,
      bound: built.bound || null, w1: built.w1, w2: built.w2,
    });
  }
});
const out = tasks.map(t => JSON.stringify(t)).join('\n') + '\n';
fs.writeFileSync(new URL('./benchmark-v2.jsonl', import.meta.url), out);
console.log(`tasks=${tasks.length} sha256=${crypto.createHash('sha256').update(out).digest('hex')}`);
