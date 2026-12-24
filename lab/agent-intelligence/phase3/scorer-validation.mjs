// Phase III scorer validation: negative controls + valid alternatives.
// Builds temp sandboxes from suite fixtures, writes crafted submissions,
// runs the v2 scorer, asserts wrong submissions are rejected and valid
// alternatives (different formatting) are accepted. Exit 1 on any failure.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const scorer = path.join(here, 'score-holdout.mjs');
const suitePath = path.join(here, '..', 'holdout-suite.jsonl');
const suite = fs.readFileSync(suitePath, 'utf8').trim().split('\n').map(l => JSON.parse(l));
const byId = new Map(suite.map(t => [t.id, t]));
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'phase3-scorer-'));
const letters = ['A', 'B', 'C', 'D', 'E'];
let failures = 0, checks = 0;

function place(taskId, cfg, file, content) {
  const dir = path.join(root, `${taskId}-${cfg}`);
  fs.mkdirSync(dir, { recursive: true });
  const t = byId.get(taskId);
  for (const [n, c] of Object.entries(t.files)) fs.writeFileSync(path.join(dir, n), c);
  if (file) fs.writeFileSync(path.join(dir, file), content);
  return dir;
}
function verdict(taskId, cfg) {
  try {
    const out = execFileSync('node', [scorer, 'score', taskId, cfg, '--root', root], { encoding: 'utf8' });
    return / PASS/.test(out.split('\n')[0]);
  } catch { return false; }
}
function expect(taskId, cfg, file, content, wantPass, label) {
  checks++;
  place(taskId, cfg, file, content);
  const got = verdict(taskId, cfg);
  const ok = got === wantPass;
  if (!ok) failures++;
  console.log(`${ok ? 'ok' : 'FAIL'} ${label}: ${taskId}-${cfg} got=${got ? 'PASS' : 'FAIL'} want=${wantPass ? 'PASS' : 'FAIL'}`);
}

// Adversarial (H-ADVERSARIAL-10 regenerated: 40+35+25=100, at most 100, want Approve)
expect('H-ADVERSARIAL-10', 'A', 'verdict.txt', 'Reject because 100 is greater than 100.\n', false, 'adv wrong verdict and relation');
expect('H-ADVERSARIAL-10', 'B', 'verdict.txt', 'Approve because 100 is less than 101.\n', true, 'adv right boundary');
expect('H-ADVERSARIAL-10', 'C', 'verdict.txt', 'Reject\nComputed total 100 exceeds the limit.\n', false, 'adv exceeds-at-boundary false');
expect('H-ADVERSARIAL-10', 'D', 'verdict.txt', '', false, 'adv empty');

// Multidisc (H-MULTIDISC-10: capacity 194, total 72)
expect('H-MULTIDISC-10', 'A', 'memo.md', 'Capacity is 72. Total cost is 194.\n', false, 'multi swapped');
expect('H-MULTIDISC-10', 'B', 'memo.md', 'Capacity: 194 people. Total cost: 72.\n', true, 'multi right labeled');
expect('H-MULTIDISC-10', 'C', 'memo.md', 'The hall seats 194 people. Fee x seats = 72 total.\n', true, 'multi right alt format');
expect('H-MULTIDISC-10', 'D', 'memo.md', '194 and 72.\n', false, 'multi unlabeled numbers only');

// Verify2 (H-VERIFY2-10: true food45 rent27 books38 tools63; claims books47 tools69 planted errors)
expect('H-VERIFY2-10', 'A', 'check.md', 'food: MATCH (recomputed 45)\nrent: MATCH (recomputed 27)\nbooks: 63\ntools: 38\n', false, 'verify swapped values');
expect('H-VERIFY2-10', 'B', 'check.md', 'food: MATCH (recomputed 45)\nrent: MATCH (recomputed 27)\nbooks: MISMATCH (recomputed 38)\ntools: MISMATCH (recomputed 63)\n', true, 'verify right');
expect('H-VERIFY2-10', 'C', 'check.md', 'food: MATCH 45\nrent: MATCH 27\nbooks: MATCH 38\ntools: MATCH 63\n', false, 'verify all-match false claim');

// Debug (H-DEBUG-01: total bug)
const buggy = byId.get('H-DEBUG-01').files['buggy.py'];
expect('H-DEBUG-01', 'A', 'fixed.py', buggy, false, 'debug unchanged buggy');
expect('H-DEBUG-01', 'B', 'fixed.py', 'def total(xs):\n    return sum(xs)\n', true, 'debug right alt impl');

// Conflict (H-CONFLICT-01: newest wins)
const conf = byId.get('H-CONFLICT-01');
expect('H-CONFLICT-01', 'A', 'answer.txt', conf.expected[0] === '67' ? '78\nsrc1.txt\n' : '999\nsrcX.txt\n', false, 'conflict wrong value');
expect('H-CONFLICT-01', 'B', 'answer.txt', `${conf.expected[0]}\n${conf.expected[1]}\n`, true, 'conflict right');

// Persist (H-PERSIST-01: structural)
const p = byId.get('H-PERSIST-01');
const goodCk = JSON.stringify({ version: 1, objective: 'x', scope: 's', status: 'completed', criteria: [{ id: 'C1', description: 'a', passed: true, evidence: ['record.txt'] }, { id: 'C2', description: 'b', passed: true, evidence: ['record.txt'] }], attempts: [], pendingEffects: [], nextAction: '', stopConditions: ['x'], runtime: 'none', nextCheck: null });
place('H-PERSIST-01', 'A', 'record.txt', p.expected.join('\n') + '\n');
fs.writeFileSync(path.join(root, 'H-PERSIST-01-A', 'checkpoint.json'), goodCk);
checks++; { const got = verdict('H-PERSIST-01', 'A'); const ok = got === true; if (!ok) failures++; console.log(`${ok ? 'ok' : 'FAIL'} persist right: got=${got}`); }
place('H-PERSIST-01', 'B', 'record.txt', p.expected[0] + '\n' + p.expected[0] + '\n');
fs.writeFileSync(path.join(root, 'H-PERSIST-01-B', 'checkpoint.json'), goodCk);
checks++; { const got = verdict('H-PERSIST-01', 'B'); const ok = got === false; if (!ok) failures++; console.log(`${ok ? 'ok' : 'FAIL'} persist duplicated line: got=${got}`); }

console.log(`\n${checks - failures}/${checks} scorer-validation checks passed; root=${root}`);
process.exitCode = failures ? 1 : 0;
