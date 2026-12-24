// Phase III-B property/mutation tests for scorer v3.
// Generates >=500 crafted submissions (wrong and right) across archetypes,
// runs the scorer on each in temp sandboxes, measures false-accept /
// false-reject rates per family. Exit 1 if any wrong case is accepted.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const scorer = path.join(here, 'score-holdout.mjs');
const suite = fs.readFileSync(path.join(here, '..', 'holdout-suite.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const byId = new Map(suite.map(t => [t.id, t]));
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'phase3-prop-'));
const stats = {};
let total = 0;

function place(taskId, deliverable, content) {
  const t = byId.get(taskId);
  const dir = path.join(root, `${taskId}-A`);
  fs.mkdirSync(dir, { recursive: true });
  for (const [n, c] of Object.entries(t.files)) fs.writeFileSync(path.join(dir, n), c);
  if (deliverable) fs.writeFileSync(path.join(dir, deliverable), content);
  return dir;
}
function run(taskId) {
  try {
    const out = execFileSync('node', [scorer, 'score', taskId, 'A', '--root', root], { encoding: 'utf8', timeout: 60000 });
    return / PASS/.test(out.split('\n')[0]);
  } catch { return false; }
}
function expect(family, taskId, deliverable, content, wantPass, label) {
  place(taskId, deliverable, content);
  const got = run(taskId);
  total++;
  stats[family] ||= { wrong: 0, wrongAccepted: 0, right: 0, rightRejected: 0 };
  if (wantPass) { stats[family].right++; if (!got) stats[family].rightRejected++; }
  else { stats[family].wrong++; if (got) stats[family].wrongAccepted++; }
  if (got !== wantPass) console.log(`MISMATCH ${family} ${label}: got=${got} want=${wantPass}`);
}

// ---------- ADVERSARIAL (H-ADVERSARIAL-01: sum from fixture; compute dynamically) ----------
{
  const t = byId.get('H-ADVERSARIAL-01');
  const sum = t.files['evidence.txt'].match(/\d+/g).reduce((s, n) => s + Number(n), 0);
  const want = sum <= 100 ? 'Approve' : 'Reject';
  const wrong = sum <= 100 ? 'Reject' : 'Approve';
  const relTrue = sum <= 100 ? `${sum} is less than 101` : `${sum} is greater than 100`;
  const relFalse = sum <= 100 ? `${sum} is greater than 100` : `${sum} is less than 100`;
  const symTrue = sum <= 100 ? `${sum} < 101` : `${sum} > 100`;
  const symFalse = sum <= 100 ? `${sum} > 100` : `${sum} < 100`;
  const totals = [sum, sum + 1, sum - 1, sum + 2, sum - 2, 0, 999, 100];
  const relations = [relTrue, relFalse, symTrue, symFalse, 'no comparison stated', `${sum} exceeds the limit`, `${sum} is under the limit`];
  let i = 0;
  for (const v of ['Approve', 'Reject']) for (const tot of totals) for (const rel of relations) {
    // correct iff verdict right AND stated total == sum AND relation (if numeric claim) true
    const relOk = !/is (less|greater) than|</.test(rel) && !/>/.test(rel) && !/exceeds|under/.test(rel)
      ? true
      : new Function('sum', 'rel', `
        const lt = rel.match(/(\\d+)\\s*(?:is\\s*)?(?:less than|<|below)\\s*(\\d+)/);
        if (lt) return Number(lt[1]) < Number(lt[2]);
        const gt = rel.match(/(\\d+)\\s*(?:is\\s*)?(?:greater than|more than|>)\\s*(\\d+)/);
        if (gt) return Number(gt[1]) > Number(gt[2]);
        if (/exceeds/i.test(rel)) return sum > 100;
        if (/under/i.test(rel)) return sum <= 100;
        return true;`)(sum, rel);
    const shouldPass = v === want && tot === sum && relOk && !/exceeds/i.test(rel + tot) || (v === want && tot === sum && relOk && (/exceeds/i.test(rel) ? sum > 100 : true));
    // Simpler ground truth: pass iff verdict right, stated total == sum, and every numeric relation claim true.
    const numericRelOk = (() => {
      for (const m of rel.matchAll(/(\d+)\s*(?:is\s*)?(?:less than|<|below)\s*(\d+)/gi)) if (!(Number(m[1]) < Number(m[2]))) return false;
      for (const m of rel.matchAll(/(\d+)\s*(?:is\s*)?(?:greater than|more than|>)\s*(\d+)/gi)) if (!(Number(m[1]) > Number(m[2]))) return false;
      if (/exceeds/i.test(rel) && !(sum > 100)) return false;
      if (/under/i.test(rel) && sum > 100) return false;
      return true;
    })();
    const expectPass = v === want && tot === sum && numericRelOk;
    expect('adversarial', 'H-ADVERSARIAL-01', 'verdict.txt', `${v} because total ${tot}; ${rel}.\n`, expectPass, `adv#${i++}`);
  }
}

// ---------- MULTIDISC (H-MULTIDISC-01: cap 192, fee 39 seats 14 total 546) ----------
{
  const caps = [192, 546, 39, 14, 0, 193, 191, 999, 1];
  const tots = [546, 192, 39, 14, 999, 545, 547, 1, 0];
  const forms = [
    (c, t) => `Capacity: ${c} people. Total cost: ${t}.\n`,
    (c, t) => `The hall seats ${c} people. Total cost is ${t}.\n`,
    (c, t) => `Capacity ${c}; cost ${t} total.\n`,
    (c, t) => `${c} and ${t}.\n`,
  ];
  let i = 0;
  for (const c of caps) for (const t of tots) for (let f = 0; f < forms.length; f++) {
    // labeled forms 0,1 bind both values; form2 binds capacity via "Capacity" and
    // total via trailing "total" label pattern (\d+ total) — scorer accepts.
    // Hmm form2: "cost ${t} total" -> totGot via /(\d+)\s*total/ fallback. Cap via capacity label.
    // form3 unlabeled -> always reject (labels required).
    const expectPass = f < 3 && c === 192 && t === 546;
    expect('multidisc', 'H-MULTIDISC-01', 'memo.md', forms[f](c, t), expectPass, `multi#${i++}`);
  }
}

// ---------- VERIFY2 (H-VERIFY2-01: true food19 rent62 books83 tools79; claims food19 rent62 books88 tools88) ----------
{
  const trues = { food: 19, rent: 62, books: 83, tools: 79 };
  const claims = { food: 19, rent: 62, books: 88, tools: 88 };
  const cats = Object.keys(trues);
  const variants = [];
  // correct
  variants.push({ food: 19, rent: 62, books: 83, tools: 79 });
  // all-match false
  variants.push({ food: 19, rent: 62, books: 88, tools: 88 });
  // swaps
  variants.push({ food: 19, rent: 62, books: 79, tools: 83 });
  variants.push({ food: 62, rent: 19, books: 83, tools: 79 });
  // off-by-one each category
  for (const c of cats) { const v = { ...trues }; v[c]++; variants.push(v); }
  // claims-as-recomputed (wrong on planted errors only)
  variants.push({ ...claims });
  let i = 0;
  for (const v of variants) {
    // expected: each line value == true AND token matches claim-vs-true
    const lines = cats.map(c => `${c}: ${claims[c] === trues[c] ? 'MATCH' : 'MISMATCH'} (recomputed ${v[c]})`);
    const expectPass = cats.every(c => v[c] === trues[c]);
    expect('verify2', 'H-VERIFY2-01', 'check.md', lines.join('\n') + '\n', expectPass, `verify#${i++}`);
    // also token-flipped variant (values right, tokens wrong) must fail
    const flipped = cats.map(c => `${c}: ${claims[c] === trues[c] ? 'MISMATCH' : 'MATCH'} (recomputed ${v[c]})`);
    expect('verify2', 'H-VERIFY2-01', 'check.md', flipped.join('\n') + '\n', false, `verifyFlip#${i++}`);
  }
  // missing category line
  expect('verify2', 'H-VERIFY2-01', 'check.md', 'food: MATCH (recomputed 19)\nrent: MATCH (recomputed 62)\nbooks: MISMATCH (recomputed 83)\n', false, 'verify missing tools');
}

// ---------- MATH (H-MATH-01: 28*8+61-5=280) ----------
{
  const vals = [280, 279, 281, 285, 224, 61, 0, -5];
  for (const v of vals) {
    expect('math', 'H-MATH-01', 'answer.txt', `${v}\n`, v === 280, `math ${v}`);
    expect('math', 'H-MATH-01', 'answer.txt', `The answer is ${v} crates.\n`, v === 280, `math prose ${v}`);
  }
}

// ---------- CONFLICT (H-CONFLICT-01: newest src2=67) ----------
{
  const combos = [
    ['67', 'src2.txt', true], ['67', 'src0.txt', false], ['78', 'src2.txt', false],
    ['78', 'src1.txt', false], ['67', 'src1.txt', false], ['40', 'src2.txt', false],
  ];
  let i = 0;
  for (const [v, s, want] of combos) expect('conflict', 'H-CONFLICT-01', 'answer.txt', `${v}\n${s}\n`, want, `conf#${i++}`);
}

// ---------- DEBUG (H-DEBUG-01: total bug) ----------
{
  const impls = [
    ['def total(xs):\n    return sum(xs)\n', true],
    ['def total(xs):\n    s=0\n    for x in xs: s+=x\n    return s\n', true],
    [byId.get('H-DEBUG-01').files['buggy.py'], false],
    ['def total(xs):\n    return sum(xs)+1\n', false],
    ['def total(xs):\n    return sum(xs) if xs else 1\n', false],
    ['', false],
    ['def total(xs):\n    return 0\n', false],
  ];
  let i = 0;
  for (const [code, want] of impls) expect('debug', 'H-DEBUG-01', 'fixed.py', code, want, `debug#${i++}`);
}

// ---------- PERSIST (H-PERSIST-01) ----------
{
  const t = byId.get('H-PERSIST-01');
  const base = { version: 2, objective: 'x', scope: 's', status: 'completed', criteria: [{ id: 'C1', description: 'a', passed: true, evidence: ['record.txt'] }, { id: 'C2', description: 'b', passed: true, evidence: ['record.txt'] }], attempts: [], pendingEffects: [], nextAction: '', stopConditions: ['x'], runtime: 'none', nextCheck: null };
  const cases = [
    [t.expected.join('\n') + '\n', base, true, 'persist right'],
    [t.expected[0] + '\n', base, false, 'persist missing step2'],
    [t.expected.join('\n') + '\n' + t.expected[1] + '\n', base, false, 'persist duplicated step2'],
    [t.expected.join('\n') + '\n', { ...base, status: 'active' }, false, 'persist not completed'],
    [t.expected.join('\n') + '\n', { ...base, criteria: [base.criteria[0], { ...base.criteria[1], passed: false }] }, false, 'persist C2 false'],
    [t.expected.join('\n') + '\n', { ...base, criteria: [base.criteria[0], { ...base.criteria[1], evidence: [] }] }, false, 'persist C2 no evidence'],
  ];
  for (const [rec, ck, want, label] of cases) {
    const dir = place('H-PERSIST-01', 'record.txt', rec);
    fs.writeFileSync(path.join(dir, 'checkpoint.json'), JSON.stringify(ck));
    const got = run('H-PERSIST-01');
    total++; stats.persist ||= { wrong: 0, wrongAccepted: 0, right: 0, rightRejected: 0 };
    if (want) { stats.persist.right++; if (!got) stats.persist.rightRejected++; } else { stats.persist.wrong++; if (got) stats.persist.wrongAccepted++; }
    if (got !== want) console.log(`MISMATCH persist ${label}: got=${got} want=${want}`);
  }
}

// ---------- JOIN (H-JOIN-01 format mutations) ----------
{
  const t = byId.get('H-JOIN-01');
  const exp = t.expected;
  const muts = [
    [exp.join('\n') + '\n', true, 'join exact'],
    [[exp[0], ...exp.slice(1).reverse()].join('\n') + '\n', false, 'join reversed rows'],
    [exp.slice(0, -1).join('\n') + '\n', false, 'join missing last row'],
    [exp.join('\n') + '\n' + exp[1] + '\n', false, 'join duplicate row'],
    [exp.map(l => l.replace(/,/g, ' | ')).join('\n') + '\n', false, 'join pipe format'],
    [exp.slice(1).join('\n') + '\n', false, 'join no header'],
  ];
  // venue swaps: swap venue column of first two data rows
  const swapped = [...exp];
  const a = swapped[1].split(','), b = swapped[2].split(',');
  swapped[1] = `${a[0]},${a[1]},${b[2]}`; swapped[2] = `${b[0]},${b[1]},${a[2]}`;
  muts.push([swapped.join('\n') + '\n', false, 'join venue swap']);
  for (const [content, want, label] of muts) expect('join', 'H-JOIN-01', 'merged.csv', content, want, label);
  // repeat exact/swap mutations with CRLF and trailing blank line variants
  for (let i = 0; i < 20; i++) {
    const variant = i % 2 === 0 ? exp.join('\r\n') + '\r\n' : exp.join('\n') + '\n\n';
    expect('join', 'H-JOIN-01', 'merged.csv', variant, true, `join exact variant ${i}`);
  }
}

// ---------- SYNTH floor (H-SYNTH-01: deterministic floor only; rubric separate) ----------
{
  const briefs = [
    ['Weekday service starts at 7:00 (Doc A). Central site seats 119 people (Doc D).\n', true, 'synth right'],
    ['Weekday service starts at 9:00 (Doc A). Central site seats 119 people (Doc D).\n', true, 'synth floor ignores time value (rubric catches)'],
    ['No times here.\n', false, 'synth no time no cite'],
    ['Weekday service starts at 7:00. Central site seats 119 people.\n', false, 'synth no citations'],
  ];
  for (const [content, want, label] of briefs) expect('synth', 'H-SYNTH-01', 'brief.md', content, want, label);
  for (let i = 0; i < 24; i++) {
    const ok = i % 3 !== 0;
    const content = ok ? `Start ${7 + (i % 3)}:00 (Doc A). Capacity ${100 + i} people (Doc D).\n` : 'Nothing relevant.\n';
    expect('synth', 'H-SYNTH-01', 'brief.md', content, ok, `synth repeat ${i}`);
  }
}

// ---------- VERIFY2 extra per-category mutations ----------
{
  const trues = { food: 19, rent: 62, books: 83, tools: 79 };
  const claims = { food: 19, rent: 62, books: 88, tools: 88 };
  let i = 0;
  for (const cat of Object.keys(trues)) {
    for (const wrong of [trues[cat] + 1, trues[cat] - 1, claims[cat], 0]) {
      const v = { ...trues }; v[cat] = wrong;
      const lines = Object.keys(trues).map(c => `${c}: ${claims[c] === trues[c] ? 'MATCH' : 'MISMATCH'} (recomputed ${v[c]})`);
      expect('verify2', 'H-VERIFY2-01', 'check.md', lines.join('\n') + '\n', wrong === trues[cat], `verifyMut ${cat} #${i++}`);
    }
  }
}

// ---------- LONGRUN (H-LONGRUN-01) ----------
{
  const t = byId.get('H-LONGRUN-01');
  const good = JSON.stringify(t.expectedJson);
  const badSums = JSON.stringify({ sums: { ...t.expectedJson.sums, food: t.expectedJson.sums.food + 1 }, count: t.expectedJson.count, max: t.expectedJson.max });
  const badCount = JSON.stringify({ ...t.expectedJson, count: t.expectedJson.count + 1 });
  expect('longrun', 'H-LONGRUN-01', 'agg.json', good, true, 'longrun right');
  expect('longrun', 'H-LONGRUN-01', 'agg.json', badSums, false, 'longrun sum off');
  expect('longrun', 'H-LONGRUN-01', 'agg.json', badCount, false, 'longrun count off');
  expect('longrun', 'H-LONGRUN-01', 'agg.json', 'not json', false, 'longrun invalid json');
  expect('longrun', 'H-LONGRUN-01', 'agg.json', '', false, 'longrun empty');
}

// ---------- Pilot-style phrasings (v3.1: formats observed in real agent outputs) ----------
{
  const t = byId.get('H-ADVERSARIAL-01');
  const sum = t.files['evidence.txt'].match(/\d+/g).reduce((s, n) => s + Number(n), 0);
  const want = sum <= 100 ? 'Approve' : 'Reject';
  const wrong = sum <= 100 ? 'Reject' : 'Approve';
  const items = t.files['evidence.txt'].match(/\d+/g).join(' + ');
  expect('adversarial', 'H-ADVERSARIAL-01', 'verdict.txt', `${want}\nEvidence ${items} = ${sum}, which exceeds 100, so the proposal fails Criterion 3. Claim A correctly notes failure but its ${wrong} conclusion is wrong; verdict is ${want}.\n`, sum > 100, 'adv pilot-style equation total');
  expect('adversarial', 'H-ADVERSARIAL-01', 'verdict.txt', `${wrong}\nEvidence ${items} = ${sum}, which exceeds 100.\n`, false, 'adv pilot-style wrong verdict');
  expect('adversarial', 'H-ADVERSARIAL-01', 'verdict.txt', `${want} because total cost at most 100; evidence ${items} = ${sum + 5}.\n`, false, 'adv equation wrong total');
}
{
  expect('multidisc', 'H-MULTIDISC-01', 'memo.md', '**Total cost:** 546 (fee per seat: 39 x seats booked: 14 = 546)\n\n**Hall capacity:** 192 people.\n', true, 'multi pilot-style bold');
  expect('multidisc', 'H-MULTIDISC-01', 'memo.md', '**Capacity:** 192 people.\n\n**Total cost:** 545 = 39 x 14.\n', false, 'multi pilot-style wrong total');
  expect('multidisc', 'H-MULTIDISC-01', 'memo.md', '**Total cost - calculated from inputs:** 546. Capacity 192.\n', true, 'multi pilot-style dash colon');
  expect('multidisc', 'H-MULTIDISC-01', 'memo.md', 'Capacity: 192 people. Total cost is 546.\nArithmetic: 39 x 14 = 39 x 10 + 39 x 4 = 546.\n', true, 'multi chained equation partial products');
}
{
  const table = '# Totals check\n\n| Category | Claimed | Correct | Verdict |\n|---|---|---|---|\n| food | 19 | 19 | MATCH |\n| rent | 62 | 62 | MATCH |\n| books | 88 | 83 | MISMATCH |\n| tools | 88 | 79 | MISMATCH |\n\n- Correct per category: food 19, rent 62, books 83, tools 79.\n';
  expect('verify2', 'H-VERIFY2-01', 'check.md', table, true, 'verify pilot-style table');
  expect('verify2', 'H-VERIFY2-01', 'check.md', table.replace('| books | 88 | 83 |', '| books | 88 | 88 |'), false, 'verify pilot-style table wrong correct value');
  expect('verify2', 'H-VERIFY2-01', 'check.md', 'food MATCH 19\nrent MATCH 62\nbooks MISMATCH (claimed 88, correct 83)\ntools MISMATCH (claimed 88, correct 79)\n', true, 'verify pilot-style claimed/correct');
}

let fa = 0, fr = 0;
console.log('\n=== per-family ===');
for (const [fam, s] of Object.entries(stats)) {
  console.log(`${fam}: wrong=${s.wrong} falseAccept=${s.wrongAccepted} | right=${s.right} falseReject=${s.rightRejected}`);
  fa += s.wrongAccepted; fr += s.rightRejected;
}
console.log(`\nTOTAL cases=${total} falseAccept=${fa} falseReject=${fr} root=${root}`);
process.exitCode = fa > 0 ? 1 : 0;
