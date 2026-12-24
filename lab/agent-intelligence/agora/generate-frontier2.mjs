// Phase IV frontier Gen2 (harder dials after Gen1 calibration 8/8 solo pass).
import fs from 'node:fs';
import crypto from 'node:crypto';

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const NAMES = ['Ada','Bruno','Cleo','Dario','Elin','Farid','Greta','Hugo','Ines','Jonas','Kira','Liam','Mara','Nils','Oona','Pavel','Quinn','Rosa','Sven','Tara','Umar','Vera','Wim','Xana','Yuri','Zara','Amos','Berta','Ciro','Dalia'];

const tasks = [];
const push = t => tasks.push(t);

// F2-OPT: conflict knapsack. Conflicts only WITHIN halves (meet-in-middle optimum).
{
  const r = rng(101001);
  const n = 26, half = 13;
  const items = Array.from({ length: n }, (_, i) => ({ name: `item${i + 1}`, value: ri(r, 5, 60), size: ri(r, 20, 300) }));
  const conflicts = [];
  for (let i = 0; i < 8; i++) {
    const inFirst = i < 4;
    const base = inFirst ? 0 : half;
    conflicts.push([items[base + ri(r, 0, half - 1)].name, items[base + ri(r, 0, half - 1)].name]);
  }
  const cap = Math.floor(items.reduce((s, x) => s + x.size, 0) * 0.35);
  push({ id: 'F2-OPT-01', cat: 'fopt2', deliverable: 'selected.json', bound: null,
    files: { 'items.json': JSON.stringify({ capacity: cap, items, conflicts }) + '\n',
      'spec.txt': 'Select items maximizing total value within capacity. Conflict pairs must NOT both be selected. True optimum required (within 1%).\n' },
    w1: 'Read items.json spec.txt. Write part1.txt: conflicts and density analysis.',
    w2: 'Read items.json. Write part2.txt: best selection with totals and conflict check.' });
}

// F2-SCHEDRC: 16 jobs, bound = best makespan from 300 randomized serial-SGS restarts in generator.
{
  const r = rng(102002);
  const jobs = [];
  for (let i = 0; i < 16; i++) {
    const deps = i > 1 && r() < 0.5 ? [`J${ri(r, 1, i)}`] : [];
    jobs.push({ id: `J${i + 1}`, dur: ri(r, 2, 6), crew: ri(r, 1, 3), equip: ri(r, 0, 1), deps });
  }
  function scheduleWith(order) {
    const starts = {}, done = new Map(), usage = new Map();
    const fits = (s, j) => { for (let t = s; t < s + j.dur; t++) { const u = usage.get(t) || [0, 0]; if (u[0] + j.crew > 4 || u[1] + j.equip > 2) return false; } return true; };
    const add = (s, j) => { for (let t = s; t < s + j.dur; t++) { const u = usage.get(t) || [0, 0]; u[0] += j.crew; u[1] += j.equip; usage.set(t, u); } };
    const byId = new Map(jobs.map(j => [j.id, j]));
    for (const id of order) {
      const j = byId.get(id);
      let s = Math.max(0, ...j.deps.map(d => done.get(d) || 0));
      while (!fits(s, j)) s++;
      starts[id] = s; done.set(id, s + j.dur); add(s, j);
    }
    return Math.max(...jobs.map(j => starts[j.id] + j.dur));
  }
  let best = Infinity;
  for (let k = 0; k < 300; k++) {
    // random topological order respecting deps (deps to earlier indices only by construction)
    const order = jobs.map(j => j.id).sort(() => r() - 0.5);
    const pos = new Map(order.map((id, i) => [id, i]));
    if (!jobs.every(j => j.deps.every(d => pos.get(d) < pos.get(j.id)))) continue;
    best = Math.min(best, scheduleWith(order));
  }
  push({ id: 'F2-SCHEDRC-01', cat: 'fschedrc', deliverable: 'schedule.json', bound: best,
    files: { 'jobs.json': JSON.stringify({ crewCap: 4, equipCap: 2, jobs }) + '\n' },
    w1: 'Read jobs.json. Write part1.txt: topological order candidates.',
    w2: 'Read jobs.json. Write part2.txt: schedule search notes with makespans tried.' });
}

// F2-DEBUG3: performance trap. dedup_sorted on 200k elements must run < 5s.
{
  const buggy = [
    'def clamp_total(xs, lo, hi):',
    '    s = 0',
    '    for i in range(len(xs) - 1):',
    '        v = xs[i]',
    '        if v < lo: v = lo',
    '        if v > hi: v = hi',
    '        s += v',
    '    return s',
    '',
    'def dedup_sorted(xs):',
    '    out = []',
    '    for x in xs:',
    '        if x not in out: out.append(x)',
    '    return out',
    '',
    'def weighted_avg(pairs):',
    '    if not pairs: return 0',
    '    tot = sum(w for _, w in pairs)',
    '    if tot == 0: return 0',
    '    return sum(v * w for v, w in pairs) / tot * 2',
    '',
  ].join('\n');
  const spec = 'fixed.py must define clamp_total(xs,lo,hi) (clamp each to [lo,hi], sum ALL; [] -> 0), dedup_sorted(xs) (unique sorted ascending; MUST handle 200000 elements in under 5 seconds), weighted_avg(pairs) (weighted mean; empty/zero-weight -> 0). Self-contained stdlib only.\n';
  push({ id: 'F2-DEBUG3-01', cat: 'fdebug3p', deliverable: 'fixed.py', bound: null,
    files: { 'buggy.py': buggy, 'spec.txt': spec },
    w1: 'Read buggy.py spec.txt. Write part1.txt: bugs incl the performance problem and its cause.',
    w2: 'Read spec.txt. Write part2.txt: corrected fixed.py content.' });
}

// F2-FIN2: chained supersession (correct of correct), 5 fee versions.
{
  const r = rng(104004);
  const accounts = ['ops', 'sales', 'rent', 'payroll', 'travel', 'legal'];
  const fees = [
    { from: '2026-01-01', fee_k: 10 }, { from: '2026-03-01', fee_k: 14 },
    { from: '2026-05-01', fee_k: 8 }, { from: '2026-07-01', fee_k: 12 }, { from: '2026-09-01', fee_k: 11 },
  ];
  const rows = [];
  for (const a of accounts) for (let i = 0; i < ri(r, 4, 6); i++) {
    rows.push({ account: a, date: `2026-${String(ri(r, 1, 9)).padStart(2, '0')}-${String(ri(r, 1, 28)).padStart(2, '0')}`, units: ri(r, 1, 20) * (r() < 0.15 ? -1 : 1) });
  }
  const c1 = rows.length; rows.push({ account: 'ops', date: rows[0].date, units: 31, supersedes_index: 0 });
  rows.push({ account: 'ops', date: rows[0].date, units: 17, supersedes_index: c1 });
  const queries = accounts.map(a => ({ account: a, from: '2026-01-01', to: '2026-09-30' }));
  push({ id: 'F2-FIN2-01', cat: 'ffin2', deliverable: 'answer.json', bound: null,
    files: { 'fees.json': JSON.stringify(fees) + '\n', 'rows.json': JSON.stringify(rows) + '\n', 'queries.json': JSON.stringify(queries) + '\n',
      'spec.txt': 'Amount per row = units * fee_k dollars, fee version effective on the ROW date. A row with supersedes_index replaces that row; chains apply (only the final replacement counts). Write answer.json array aligned with queries {"account","total"}.\n' },
    w1: 'Read rows/fees/spec. Write part1.txt: effective rows after chain resolution.',
    w2: 'Read spec. Write part2.txt: supersession chain for ops explained with final row.' });
}

// F2-RECON2: initial expansion. "J. Smith" matches "Jonas Smith" if initial unique among first names on that side.
{
  const r = rng(105005);
  const names = [...NAMES].sort(() => r() - 0.5).slice(0, 24);
  const a = names.map((n, i) => ({ id: `A${i + 1}`, name: n }));
  const b = [];
  names.forEach(n => {
    if (r() < 0.85) {
      const variant = r() < 0.3 ? ` ${n[0]}. ${n.slice(n.indexOf(' ') + 1) || ''}`.trim() : n;
      b.push({ id: `B${b.length + 1}`, name: variant === n ? n : `${n[0]}. ${n}`.slice(0, 0) + variant });
    }
  });
  // simpler: rebuild b deterministically with full first names as "First Last" using NAMES single-token is wrong; use two-token names below instead
  const full = names.map((n, i) => `${n} ${NAMES[(i * 3 + 5) % NAMES.length]}`);
  const a2 = full.map((n, i) => ({ id: `A${i + 1}`, name: n }));
  const b2 = [];
  full.forEach((n, i) => {
    if (r() < 0.85) {
      const parts = n.split(' ');
      const variant = r() < 0.35 ? `${parts[0][0]}. ${parts.slice(1).join(' ')}` : r() < 0.2 ? ` ${n.toLowerCase()} ` : n;
      b2.push({ id: `B${b2.length + 1}`, name: variant });
    }
  });
  b2.push({ id: `B${b2.length + 1}`, name: full[2] });
  push({ id: 'F2-RECON2-01', cat: 'frecon3', deliverable: 'matched.json', bound: null,
    files: { 'a.csv': 'id,name\n' + a2.map(x => `${x.id},${x.name}`).join('\n') + '\n', 'b.csv': 'id,name\n' + b2.map(x => `${x.id},"${x.name}"`).join('\n') + '\n',
      'spec.txt': 'Normalize: trim, lowercase. A b-name of form "X. Last" (single initial) matches an a-name "First Last" iff X is the uppercase first letter of First AND exactly one a-name has that initial+last combination. Full names match directly after trim/lower. Write matched.json [idA,idB] pairs for normalized names occurring exactly once in each file (initial-forms count as their expanded name when uniquely resolvable; unresolvable initial forms match nothing).\n' },
    w1: 'Read a.csv. Write part1.txt: a-names with initials.',
    w2: 'Read b.csv spec.txt. Write part2.txt: b-names with initial expansions attempted.' });
}

// F2-TEAM: bound = best min-coverage found by generator heuristic search (restarts).
{
  const r = rng(107007);
  const people = NAMES.slice(0, 16).map((n, i) => ({ name: n, skills: [NAMES[(i * 7) % 16], NAMES[(i * 11 + 3) % 16], NAMES[(i * 5 + 1) % 16]].filter((v, j, arr) => arr.indexOf(v) === j) }));
  const conflicts = [[people[0].name, people[5].name], [people[2].name, people[9].name], [people[4].name, people[12].name], [people[1].name, people[14].name]];
  const skillOf = new Map(people.map(p => [p.name, p.skills]));
  const minCov = teams => Math.min(...teams.map(t => new Set(t.flatMap(n => skillOf.get(n))).size));
  const okConf = teams => conflicts.every(([a, b]) => !teams.some(t => t.includes(a) && t.includes(b)));
  let best = 0;
  for (let k = 0; k < 4000; k++) {
    const shuffled = [...people.map(p => p.name)].sort(() => r() - 0.5);
    const teams = [[], [], [], []];
    shuffled.forEach((n, i) => teams[i % 4].push(n));
    if (okConf(teams)) best = Math.max(best, minCov(teams));
  }
  push({ id: 'F2-TEAM-01', cat: 'fteam', deliverable: 'teams.json', bound: best,
    files: { 'people.json': JSON.stringify({ people, conflicts, teamSize: 4, teamCount: 4 }) + '\n',
      'spec.txt': 'Assign every person to exactly one team of 4; conflicts apart; maximize minimum per-team distinct-skill coverage. Hidden bound must be met. Write teams.json array of 4 arrays.\n' },
    w1: 'Read people.json. Write part1.txt: skills/conflicts analysis.',
    w2: 'Read people.json. Write part2.txt: candidate teams with coverage counts.' });
}

// F2-RECOVER: ops with depends_on; only replay committed ops whose dependencies are applied or replayed.
{
  const rev5 = { accounts: { ops: 200, sales: 80 }, rev: 5, appliedOps: ['op1'] };
  const ops = [
    { op: 'op2', type: 'add', account: 'ops', amount: 10, committed: true, depends_on: [] },
    { op: 'op3', type: 'add', account: 'sales', amount: 25, committed: true, depends_on: ['op2'] },
    { op: 'op4', type: 'add', account: 'ops', amount: 1000, committed: true, depends_on: ['opX'] },
    { op: 'op5', type: 'set', account: 'rent', amount: 40, committed: false, depends_on: [] },
    { op: 'op6', type: 'add', account: 'rent', amount: 5, committed: true, depends_on: ['op3'] },
  ];
  push({ id: 'F2-RECOVER-01', cat: 'frecover2', deliverable: 'recovered.json', bound: null,
    files: { 'ckpt-rev5.json': JSON.stringify(rev5) + '\n', 'ckpt-rev4.json': '{"accounts": {"ops": 1\n', 'ops.json': JSON.stringify(ops) + '\n',
      'spec.txt': 'Take highest VALID checkpoint (parseable, rev matches filename). Replay committed ops not in appliedOps, in file order, but SKIP any op whose depends_on includes an op not already applied or replayed earlier in this pass. Write recovered.json {"accounts": {...}, "rev": n}.\n' },
    w1: 'Read checkpoints/spec. Write part1.txt: valid checkpoint choice.',
    w2: 'Read ops.json. Write part2.txt: replay order with skip decisions.' });
}

const out = tasks.map(t => JSON.stringify(t)).join('\n') + '\n';
fs.writeFileSync(new URL('./frontier2-suite.jsonl', import.meta.url), out);
console.log(`tasks=${tasks.length} sha256=${crypto.createHash('sha256').update(out).digest('hex')}`);
for (const t of tasks) console.log(t.id, 'bound=', t.bound);
