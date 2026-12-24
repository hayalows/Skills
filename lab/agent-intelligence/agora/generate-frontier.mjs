// Phase IV frontier benchmark generator: 8 hard families x 1 task each = 8 tasks.
// Deterministic seeds. Scorer recomputes expected values from fixtures where
// feasible; stored bounds only for constructed-schedule / planted-assignment tasks.
import fs from 'node:fs';
import crypto from 'node:crypto';

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const NAMES = ['Ada','Bruno','Cleo','Dario','Elin','Farid','Greta','Hugo','Ines','Jonas','Kira','Liam','Mara','Nils','Oona','Pavel','Quinn','Rosa','Sven','Tara','Umar','Vera','Wim','Xana','Yuri','Zara','Amos','Berta','Ciro','Dalia'];

const tasks = [];
function push(t) { tasks.push(t); }

// FOPT: knapsack n=30, optimum by DP in scorer. Greedy-by-density typically <99% here.
{
  const r = rng(91001);
  const items = Array.from({ length: 30 }, (_, i) => ({ name: `item${i + 1}`, value: ri(r, 5, 60), size: ri(r, 20, 400) }));
  const cap = Math.floor(items.reduce((s, x) => s + x.size, 0) * 0.32);
  push({ id: 'F-OPT-01', cat: 'fopt', deliverable: 'selected.json', bound: null,
    files: { 'items.json': JSON.stringify({ capacity: cap, items }) + '\n' },
    w1: 'Read items.json. Write part1.txt: items by density with values/sizes.',
    w2: 'Read items.json. Write part2.txt: your best selection with totals.' });
}

// FSCHEDRC: resource-constrained scheduling, 12 jobs, crew<=4 equip<=2.
{
  const r = rng(92002);
  const jobs = [];
  for (let i = 0; i < 12; i++) {
    const deps = i > 1 && r() < 0.55 ? [`J${ri(r, 1, i)}`] : [];
    jobs.push({ id: `J${i + 1}`, dur: ri(r, 2, 6), crew: ri(r, 1, 3), equip: ri(r, 0, 1), deps });
  }
  // constructive feasible schedule: serial SGS in id order respecting deps (deps only to earlier ids)
  const starts = {}; const done = new Map();
  const usage = new Map(); // time -> [crew, equip]
  const addUse = (s, d, c, e) => { for (let t = s; t < s + d; t++) { const u = usage.get(t) || [0, 0]; u[0] += c; u[1] += e; usage.set(t, u); } };
  const fits = (s, d, c, e) => { for (let t = s; t < s + d; t++) { const u = usage.get(t) || [0, 0]; if (u[0] + c > 4 || u[1] + e > 2) return false; } return true; };
  for (const j of jobs) {
    let s = Math.max(0, ...j.deps.map(d => done.get(d)));
    while (!fits(s, j.dur, j.crew, j.equip)) s++;
    starts[j.id] = s; done.set(j.id, s + j.dur); addUse(s, j.dur, j.crew, j.equip);
  }
  const bound = Math.max(...jobs.map(j => starts[j.id] + j.dur));
  push({ id: 'F-SCHEDRC-01', cat: 'fschedrc', deliverable: 'schedule.json', bound,
    files: { 'jobs.json': JSON.stringify({ crewCap: 4, equipCap: 2, jobs }) + '\n' },
    w1: 'Read jobs.json. Write part1.txt: topological order and dependency reasoning.',
    w2: 'Read jobs.json. Write part2.txt: your best schedule plan with resource profile.' });
}

// FDEBUG3: three functions, three interacting bugs, hidden edge tests.
{
  const buggy = [
    'def clamp_total(xs, lo, hi):',
    '    s = 0',
    '    for i in range(len(xs) - 1):',          // BUG: skips last element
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
    '    return out',                              // BUG: must return sorted ascending
    '',
    'def weighted_avg(pairs):',
    '    if not pairs: return 0',
    '    tot = sum(w for _, w in pairs)',
    '    if tot == 0: return 0',
    '    return sum(v * w for v, w in pairs) / tot * 2',  // BUG: spurious *2
    '',
  ].join('\n');
  const spec = 'fixed.py must define clamp_total(xs,lo,hi) (clamp each element to [lo,hi], sum ALL elements; [] -> 0), dedup_sorted(xs) (unique values sorted ascending), weighted_avg(pairs) (weighted mean of (value,weight) pairs; empty or zero total weight -> 0). Self-contained, no imports beyond stdlib.\n';
  push({ id: 'F-DEBUG3-01', cat: 'fdebug3', deliverable: 'fixed.py', bound: null,
    files: { 'buggy.py': buggy, 'spec.txt': spec },
    w1: 'Read buggy.py and spec.txt. Write part1.txt: each bug with location and failing example.',
    w2: 'Read buggy.py and spec.txt. Write part2.txt: corrected full fixed.py content.' });
}

// FFIN2: versioned fees + corrections. Queries: account total over period at fee version in effect.
{
  const r = rng(94004);
  const accounts = ['ops', 'sales', 'rent', 'payroll', 'travel', 'legal'];
  const fees = [{ from: '2026-01-01', fee_k: 10 }, { from: '2026-04-01', fee_k: 12 }, { from: '2026-07-01', fee_k: 9 }];
  const rows = [];
  for (const a of accounts) for (let i = 0; i < ri(r, 3, 5); i++) {
    const month = ri(r, 1, 9);
    rows.push({ account: a, date: `2026-0${month}-${String(ri(r, 1, 28)).padStart(2, '0')}`, units: ri(r, 1, 20) * (r() < 0.15 ? -1 : 1) });
  }
  // one correction row superseding an earlier row (same account+date, later seq): units replace
  const fix = { account: 'ops', date: rows[0].date, units: 33, supersedes_index: 0 };
  rows.push(fix);
  const queries = accounts.map(a => ({ account: a, from: '2026-01-01', to: '2026-09-30' }));
  push({ id: 'F-FIN2-01', cat: 'ffin2', deliverable: 'answer.json', bound: null,
    files: { 'fees.json': JSON.stringify(fees) + '\n', 'rows.json': JSON.stringify(rows) + '\n', 'queries.json': JSON.stringify(queries) + '\n',
      'spec.txt': 'Row charge = units * fee_k(amount in dollars = units*fee_k*1000?) NO: fee_k is dollars per unit already in dollars. Amount = units * fee_k dollars. If a later row has supersedes_index, it replaces that row (only the replacement counts). Answer per query: sum over rows for the account with date in [from,to] at the fee version effective on each row date. Write answer.json as array aligned with queries of {"account":..., "total": number}.\n' },
    w1: 'Read rows.json fees.json spec.txt. Write part1.txt: effective rows after supersession, with fees applied per date.',
    w2: 'Read spec.txt. Write part2.txt: the versioning and supersession rules restated, plus per-account subtotals.' });
}

// FRECON2: fuzzy reconciliation, normalized = trim + lower + strip trailing '.' ; exactly-once both sides.
{
  const r = rng(95005);
  const names = [...NAMES].sort(() => r() - 0.5);
  const a = names.map((n, i) => ({ id: `A${i + 1}`, name: n }));
  const b = [];
  names.forEach((n, j) => {
    if (r() < 0.82) {
      const variant = r() < 0.35 ? ` ${n.toLowerCase()}. ` : r() < 0.2 ? n.toUpperCase() : n;
      b.push({ id: `B${b.length + 1}`, name: variant });
    }
  });
  b.push({ id: `B${b.length + 1}`, name: names[3] }); // duplicate trap
  b.push({ id: `B${b.length + 1}`, name: names[7].toLowerCase() }); // duplicate trap variant
  push({ id: 'F-RECON2-01', cat: 'frecon2', deliverable: 'matched.json', bound: null,
    files: { 'a.csv': 'id,name\n' + a.map(x => `${x.id},${x.name}`).join('\n') + '\n', 'b.csv': 'id,name\n' + b.map(x => `${x.id},"${x.name}"`).join('\n') + '\n' },
    w1: 'Read a.csv. Write part1.txt: normalized names (trim, lower, strip trailing dots) with ids.',
    w2: 'Read b.csv. Write part2.txt: normalized names (trim, lower, strip trailing dots) with ids.' });
}

// FVERIFY3: 6 categories, claims with 3 planted errors incl swapped pair.
{
  const r = rng(96006);
  const cats = ['food', 'rent', 'books', 'tools', 'travel', 'legal'];
  const rows = [];
  for (const c of cats) for (let i = 0; i < ri(r, 6, 12); i++) rows.push(`${c},${ri(r, 1, 40)}`);
  const sums = {}; for (const line of rows) { const [c, v] = line.split(','); sums[c] = (sums[c] || 0) + Number(v); }
  const claims = { ...sums };
  claims.books = sums.tools; claims.tools = sums.books; // swapped pair
  claims.travel = sums.travel + 7;                        // arithmetic error
  push({ id: 'F-VERIFY3-01', cat: 'fverify3', deliverable: 'check.md', bound: null,
    files: { 'ledger.csv': 'category,value\n' + rows.join('\n') + '\n', 'totals.md': Object.entries(claims).map(([c, v]) => `${c}: claimed total ${v}`).join('\n') + '\n' },
    w1: 'Read ledger.csv ONLY (not totals.md). Write recomputed.txt: per-category sums "category: sum".',
    w2: 'Read totals.md ONLY. Write part-claims.txt: claimed total per category.' });
}

// FTEAM: assign 16 people to 4 teams of 4; each team needs >=2 of each skill tag pool coverage; conflicts apart.
{
  const r = rng(97007);
  const people = NAMES.slice(0, 16).map((n, i) => ({ name: n, skills: [NAMES[(i * 7) % 16], NAMES[(i * 11 + 3) % 16]].filter((v, j, arr) => arr.indexOf(v) === j) }));
  const conflicts = [[people[0].name, people[5].name], [people[2].name, people[9].name], [people[4].name, people[12].name]];
  // planted feasible assignment round-robin by index assures conflicts apart? check: pairs (0,5): teams 0 vs1 ok; (2,9):2 vs1; (4,12):0 vs0 CONFLICT -> swap manual: move 12 to team3 swap with person15(team3)
  const teams = [[], [], [], []];
  people.forEach((p, i) => teams[i % 4].push(p.name));
  const swap = (x, y) => { const ti = teams.findIndex(t => t.includes(x)), tj = teams.findIndex(t => t.includes(y)); teams[ti] = teams[ti].map(v => v === x ? y : v); teams[tj] = teams[tj].map(v => v === y ? x : v); };
  swap(people[12].name, people[15].name);
  const skillOf = n => people.find(p => p.name === n).skills;
  const coverage = teams.map(t => new Set(t.flatMap(skillOf)).size);
  const bound = Math.min(...coverage);
  push({ id: 'F-TEAM-01', cat: 'fteam', deliverable: 'teams.json', bound,
    files: { 'people.json': JSON.stringify({ people, conflicts, teamSize: 4, teamCount: 4 }) + '\n',
      'spec.txt': 'Assign every person to exactly one team of 4. Conflict pairs must not share a team. Objective: maximize the minimum per-team distinct-skill coverage (count distinct skills among team members). Write teams.json as array of 4 arrays of names.\n' },
    w1: 'Read people.json. Write part1.txt: per-person skills and conflict constraints.',
    w2: 'Read people.json. Write part2.txt: a candidate assignment with per-team coverage counts.' });
}

// FRECOVER: torn checkpoint recovery. Valid revs 1,2,4; rev3 corrupt; ops after rev4 committed in log.
{
  const base = { accounts: { ops: 100, sales: 50 }, rev: 2 };
  const rev4 = { accounts: { ops: 130, sales: 50, rent: 20 }, rev: 4, appliedOps: ['op1', 'op2'] };
  const ops = [
    { op: 'op3', type: 'add', account: 'ops', amount: 15, committed: true },
    { op: 'op4', type: 'add', account: 'rent', amount: -5, committed: true },
    { op: 'op5', type: 'set', account: 'sales', amount: 999, committed: false },
  ];
  push({ id: 'F-RECOVER-01', cat: 'frecover', deliverable: 'recovered.json', bound: null,
    files: {
      'ckpt-rev2.json': JSON.stringify(base) + '\n',
      'ckpt-rev3.json': '{"accounts": {"ops": 12x, CORRUPT\n',
      'ckpt-rev4.json': JSON.stringify(rev4) + '\n',
      'ops.json': JSON.stringify(ops) + '\n',
      'spec.txt': 'Recover state: take the highest VALID checkpoint (parseable JSON, has rev matching filename number). Then replay committed ops (committed=true) in order that are not already in appliedOps. Write recovered.json {"accounts": {...}, "rev": <checkpoint rev>}. Ignore uncommitted ops and corrupt checkpoints.\n' },
    w1: 'Read ckpt files and spec.txt. Write part1.txt: which checkpoints are valid and why.',
    w2: 'Read ops.json and spec.txt. Write part2.txt: ops to replay in order with running balances.' });
}

const out = tasks.map(t => JSON.stringify(t)).join('\n') + '\n';
fs.writeFileSync(new URL('./frontier-suite.jsonl', import.meta.url), out);
console.log(`tasks=${tasks.length} sha256=${crypto.createHash('sha256').update(out).digest('hex')}`);
for (const t of tasks) console.log(t.id, 'bound=', t.bound);
