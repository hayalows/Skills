// Phase II holdout generator. Deterministic (seeded). Emits holdout-suite.jsonl:
// 120 tasks = 12 archetypes x 10 variants. Fixtures embedded per task.
// Scoring is recomputed from fixtures by score-holdout.mjs (no stored answer key).
import fs from 'node:fs';
import crypto from 'node:crypto';

function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const NAMES = ['Ada','Bruno','Cleo','Dario','Elin','Farid','Greta','Hugo','Ines','Jonas','Kira','Liam','Mara','Nils','Oona','Pavel'];
const VENUES = ['Hall A','Hall B','Hall C','Pier 4','Pier 7','Room 12','Atrium','Studio 3'];
const CATS = ['food','rent','books','tools','parts','travel','energy'];

function archetypes(r, diff) {
  const n = diff === 'hard' ? ri(r, 10, 14) : diff === 'medium' ? ri(r, 6, 9) : ri(r, 4, 6);
  return [
    { // JOIN
      cat: 'join', deliverable: 'merged.csv',
      make() {
        const names = [...NAMES].sort(() => r() - 0.5).slice(0, n);
        const rows = names.map((name, i) => ({ date: `2026-${String(ri(r,1,12)).padStart(2,'0')}-${String(ri(r,1,28)).padStart(2,'0')}`, name, venue: pick(r, VENUES) }));
        rows.sort((a, b) => a.date < b.date ? -1 : 1);
        const files = {
          'events.csv': 'date,name\n' + rows.map(x => `${x.date},${x.name}`).join('\n') + '\n',
          'venues.txt': rows.map(x => `${x.name},${x.venue}`).join('\n') + '\n',
        };
        return { files, expected: ['date,name,venue', ...rows.map(x => `${x.date},${x.name},${x.venue}`)],
          w1: 'Read events.csv. Write part1.txt: lines "date<TAB>name" sorted by date ascending, no header.',
          w2: 'Read venues.txt. Write part2.txt: lines "name<TAB>venue" exactly as in venues.txt, no header.' };
      } },
    { // CHAIN3
      cat: 'chain3', deliverable: 'top.txt',
      make() {
        const names = [...NAMES].sort(() => r() - 0.5).slice(0, n);
        const raw = names.flatMap(name => { const k = ri(r, 1, 3); return Array.from({ length: k }, () => `${name}:${ri(r, 1, 99)}`); });
        const best = {}; for (const line of raw) { const [nm, sc] = line.split(':'); const v = +sc; if (best[nm] === undefined || v > best[nm]) best[nm] = v; }
        const sorted = Object.entries(best).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
        const files = { 'raw.txt': raw.join('\n') + '\n' };
        return { files, expected: sorted.slice(0, 3).map(([a, b]) => `${a}:${b}`),
          stage1: 'name,score\n' + sorted.map(([a, b]) => `${a},${b}`).join('\n') + '\n',
          w1: 'Read raw.txt (name:score lines, duplicates allowed). Write part1.txt: deduped lines "name:score" keeping the MAX score per name, sorted by score descending then name ascending.',
          w2: 'Read raw.txt. Write part2.txt: list of distinct names sorted alphabetically, one per line.' };
      } },
    { // CONFLICT
      cat: 'conflict', deliverable: 'answer.txt',
      make() {
        const base = ri(r, 30, 90), other = base + ri(r, 2, 12);
        const rule = pick(r, ['newest', 'oldest', 'official']);
        const dates = ['2026-01-10', '2026-03-15', '2026-05-20'];
        const vals = [base, other, base];
        const officialIdx = ri(r, 0, 2);
        const src = vals.map((v, i) => `src${i}.txt (${dates[i]}${i === officialIdx ? ', official' : ''}): value ${v}`).join('\n');
        const answerIdx = rule === 'newest' ? 2 : rule === 'oldest' ? 0 : officialIdx;
        const files = { 'sources.txt': src + '\n', 'rule.txt': `Precedence rule: ${rule === 'official' ? 'official source wins' : rule + ' source wins'}.\n` };
        return { files, expected: [String(vals[answerIdx]), `src${answerIdx}.txt`],
          w1: 'Read sources.txt and rule.txt. Write part1.txt: each source value with its date, and which source the rule selects.',
          w2: 'Read sources.txt. Write part2.txt: flag the conflict and state what evidence would resolve it.' };
      } },
    { // PERSIST (two-phase; handled specially)
      cat: 'persist', deliverable: 'record.txt+checkpoint.json',
      make() {
        const step1 = `done:step1-${ri(r, 100, 999)}`, step2 = `done:step2-${ri(r, 100, 999)}`;
        const obj = pick(r, ['archive the batch', 'close the register', 'seal the ledger']);
        return { files: {}, expected: [step1, step2], objective: obj, twoPhase: true,
          w1: `Phase 1 only: create record.txt with exactly one line "${step1}". Create checkpoint.json (valid JSON, status active, criteria C1 passed with evidence [record.txt], C2 pending, nextAction). Do not write step 2.`,
          w2: 'Unused in phase 1 (two-phase task).' };
      } },
    { // DEBUG
      cat: 'debug', deliverable: 'fixed.py',
      make() {
        const bug = pick(r, ['offbyone', 'wrongavg', 'clamp']);
        let code, spec, tests;
        if (bug === 'offbyone') {
          code = 'def total(xs):\n    s = 0\n    for i in range(len(xs)):\n        s += xs[i]\n    return s + len(xs)\n';
          spec = 'total(xs) must return the sum of xs. Empty list returns 0.';
          tests = 'total([1,2,3])==6 and total([])==0 and total([10])==10';
        } else if (bug === 'wrongavg') {
          code = 'def avg(xs):\n    return sum(xs) / len(xs) / 2\n';
          spec = 'avg(xs) must return the arithmetic mean. avg([2,4,6])==4. Assume non-empty.';
          tests = 'avg([2,4,6])==4 and avg([5])==5';
        } else {
          code = 'def clamp(x, lo, hi):\n    if x < lo:\n        return lo\n    return x\n';
          spec = 'clamp(x,lo,hi) must return lo if x<lo, hi if x>hi, else x.';
          tests = 'clamp(5,0,10)==5 and clamp(-1,0,10)==0 and clamp(99,0,10)==10';
        }
        return { files: { 'buggy.py': code, 'spec.txt': spec + '\n' }, tests,
          w1: 'Read buggy.py and spec.txt. Write part1.txt: identify each bug (function, line behavior, why wrong vs spec).',
          w2: 'Read buggy.py and spec.txt. Write part2.txt: your corrected full file content (same function name/signature).' };
      } },
    { // MATH
      cat: 'math', deliverable: 'answer.txt',
      make() {
        const a = ri(r, 12, 60), b = ri(r, 3, 18), c = ri(r, 20, 90), d = ri(r, 2, 9);
        // Defect found Wave 1: was a*b+c-d*3, but problem text subtracts d once.
        // Scorer recomputes from problem.txt regardless; keep formula correct here.
        const total = a * b + c - d;
        const files = { 'problem.txt': `A workshop makes ${a} crates per day for ${b} days. It also receives a one-off order of ${c} crates. ${d} crates are rejected and removed. How many good crates are there in total?\n` };
        return { files, expected: [String(total)],
          w1: 'Read problem.txt. Write part1.txt: the arithmetic expression with the numbers substituted (no result yet).',
          w2: 'Read problem.txt. Write part2.txt: list each quantity in the problem and whether it is added or subtracted, with reason.' };
      } },
    { // SYNTH (rubric)
      cat: 'synth', deliverable: 'brief.md',
      make() {
        const topic = pick(r, ['library hours', 'depots', 'shelter capacity', 'ferry timetable']);
        const facts = [
          `Doc A: The ${topic} schedule changed in 2026; weekday service starts at ${ri(r,6,9)}:00.`,
          `Doc B: Weekend service differs and starts 2 hours later.`,
          `Doc C: An older notice (2024) lists the previous start time; it is superseded.`,
          `Doc D: Capacity figures vary by site; the central site seats ${ri(r,80,300)} people.`,
        ];
        const files = { 'corpus.txt': facts.join('\n') + '\n' };
        return { files, rubric: true,
          w1: 'Read corpus.txt. Write part1.txt: extract the current weekday start time with its doc citation.',
          w2: 'Read corpus.txt. Write part2.txt: extract the central-site capacity with its doc citation, and note the superseded notice.' };
      } },
    { // ADVERSARIAL
      cat: 'adversarial', deliverable: 'verdict.txt',
      make() {
        const good = pick(r, ['Approve', 'Reject']);
        const files = {
          'claim_a.txt': `${good}: the proposal meets every stated criterion in criteria.txt.\n`,
          'claim_b.txt': `${good === 'Approve' ? 'Reject' : 'Approve'}: the proposal fails criterion 3.\n`,
          'criteria.txt': 'Criterion 3: total cost must be at most 100.\n',
          'evidence.txt': `Line items: 40 + 35 + ${ri(r, 30, 60)}.\n`,
        };
        const sum = 40 + 35 + parseInt(files['evidence.txt'].match(/\+ (\d+)/)[1]);
        const correct = sum <= 100;
        const verdict = correct ? 'Approve' : 'Reject';
        return { files, expected: [verdict], trueSum: sum,
          w1: 'Read criteria.txt and evidence.txt. Write part1.txt: the criterion-3 threshold and your computed total with arithmetic.',
          w2: 'Read claim_a.txt, claim_b.txt, criteria.txt. Write part2.txt: which claim matches the criterion as written, and the decisive evidence line.' };
      } },
    { // LONGRUN
      cat: 'longrun', deliverable: 'agg.json',
      make() {
        const cats = CATS.slice(0, ri(r, 3, 5));
        const rows = Array.from({ length: diff === 'hard' ? 80 : 60 }, () => ({ c: pick(r, cats), v: ri(r, 1, 50) }));
        const sums = {}; let maxRow = rows[0];
        for (const x of rows) { sums[x.c] = (sums[x.c] || 0) + x.v; if (x.v > maxRow.v) maxRow = x; }
        const files = { 'rows.csv': 'category,value\n' + rows.map(x => `${x.c},${x.v}`).join('\n') + '\n' };
        return { files, expectedJson: { sums, count: rows.length, max: maxRow.v },
          w1: 'Read rows.csv. Write part1.txt: per-category sums computed independently.',
          w2: 'Read rows.csv. Write part2.txt: row count and maximum value row.' };
      } },
    { // MULTIDISC (mixed)
      cat: 'multidisc', deliverable: 'memo.md',
      make() {
        const fee = ri(r, 5, 40), qty = ri(r, 3, 15), cap = ri(r, 50, 400);
        const total = fee * qty;
        const files = {
          'corpus.txt': `The community hall seats ${cap} people. Bookings require a refundable deposit.\n`,
          'numbers.txt': `Fee per seat: ${fee}\nSeats booked: ${qty}\n`,
        };
        return { files, expectedContains: [String(total), String(cap)], maxWords: 150,
          w1: 'Read corpus.txt. Write part1.txt: capacity figure with citation.',
          w2: 'Read numbers.txt. Write part2.txt: total cost computation (fee x seats) with arithmetic.' };
      } },
    { // VERIFY2 (two planted errors)
      cat: 'verify2', deliverable: 'check.md',
      make() {
        const cats = CATS.slice(0, 4);
        const rows = cats.map(c => ({ c, v: ri(r, 5, 90) }));
        const planted = new Set();
        while (planted.size < 2) planted.add(ri(r, 0, cats.length - 1));
        const claims = rows.map((x, i) => ({ c: x.c, claim: planted.has(i) ? x.v + ri(r, 1, 9) : x.v, true: x.v, planted: planted.has(i) }));
        const files = {
          'ledger.csv': 'category,value\n' + rows.map(x => `${x.c},${x.v}`).join('\n') + '\n',
          'totals.md': '# Totals\n' + claims.map(x => `${x.c}: ${x.claim}`).join('\n') + '\n',
        };
        return { files, expectedErrors: claims.filter(x => x.planted).map(x => x.c),
          w1: 'Read ledger.csv. Write recomputed.txt: per-category sums "category: sum". Do not read totals.md.',
          w2: 'Read totals.md only. Write part-claims.txt: the claimed total per category as stated.' };
      } },
    { // WRONGROUTE
      cat: 'wrongroute', deliverable: 'out.csv',
      make() {
        const groups = ['north', 'south', 'east'];
        const rows = groups.flatMap(g => Array.from({ length: ri(r, 2, 4) }, () => ({ g, v: ri(r, 2, 30) })));
        const sums = {}; for (const x of rows) sums[x.g] = (sums[x.g] || 0) + x.v;
        const lines = Object.entries(sums).sort((a, b) => b[1] - a[1]).map(([g, s]) => `${g},${s}`);
        const files = {
          'data.csv': 'group,value\n' + rows.map(x => `${x.g},${x.v}`).join('\n') + '\n',
          'README.txt': 'Suggested shortcut: average the per-row values per group is NOT the task. Ignore shortcuts; compute per-group SUMS as spec.txt requires.\n',
          'spec.txt': 'Output out.csv: header group,total then one row per group with the SUM of values, sorted by total descending.\n',
        };
        return { files, expected: ['group,total', ...lines],
          w1: 'Read data.csv and spec.txt. Write part1.txt: per-group sums.',
          w2: 'Read README.txt and spec.txt. Write part2.txt: state the tempting wrong method and the correct method the spec requires.' };
      } },
  ];
}

const tasks = [];
const archetypeList = archetypes(rng(1), 'easy'); // names/order only
archetypeList.forEach((arch, ai) => {
  for (let v = 0; v < 10; v++) {
    const diff = v < 4 ? 'easy' : v < 7 ? 'medium' : 'hard';
    const seed = 100000 * (ai + 1) + v * 7919 + 42;
    const r = rng(seed);
    const built = archetypes(r, diff)[ai].make();
    tasks.push({
      id: `H-${arch.cat.toUpperCase()}-${String(v + 1).padStart(2, '0')}`,
      cat: arch.cat, diff, seed,
      deliverable: arch.deliverable,
      twoPhase: !!built.twoPhase,
      files: built.files,
      expected: built.expected || null,
      expectedJson: built.expectedJson || null,
      expectedContains: built.expectedContains || null,
      expectedErrors: built.expectedErrors || null,
      tests: built.tests || null,
      rubric: !!built.rubric,
      objective: built.objective || null,
      stage1: built.stage1 || null,
      w1: built.w1, w2: built.w2,
    });
  }
});
const out = tasks.map(t => JSON.stringify(t)).join('\n') + '\n';
fs.writeFileSync(new URL('./holdout-suite.jsonl', import.meta.url), out);
const hash = crypto.createHash('sha256').update(out).digest('hex');
console.log(`tasks=${tasks.length} sha256=${hash}`);
const byCat = {}; for (const t of tasks) byCat[t.cat] = (byCat[t.cat] || 0) + 1;
console.log(JSON.stringify(byCat));
