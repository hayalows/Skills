import fs from 'node:fs';
import path from 'node:path';
const root = process.env.AGENT_HOLDOUT_ROOT || process.argv[4] || 'agent-holdout';
const read = (dir, f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return null; } };
const lines = s => (s || '').split(/\r?\n/).filter(x => x.trim().length > 0);
function integrate(task, cfg) {
  const dir = path.join(root, `${task}-${cfg}`);
  if (!fs.existsSync(dir)) { console.log('skip missing dir', task, cfg); return; }
  const kind = task.replace(/-\d+$/, '');
  const w = (f, c) => fs.writeFileSync(path.join(dir, f), c);
  const p1 = read(dir, 'part1.txt') || '', p2 = read(dir, 'part2.txt') || '';
  switch (kind) {
    case 'H-JOIN': {
      const venues = new Map(lines(p2).map(l => { const [n, v] = l.split('\t'); return [n, v]; }));
      const rows = lines(p1).map(l => { const [d, n] = l.split('\t'); return `${d},${n},${venues.get(n)}`; });
      w('merged.csv', 'date,name,venue\n' + rows.join('\n') + '\n'); break;
    }
    case 'H-CHAIN3': w('top.txt', lines(p1).slice(0, 3).join('\n') + '\n'); break;
    case 'H-CONFLICT': {
      const sel = p1.match(/Selected[^0-9]*?(src\d\.txt)[\s\S]*?value\s*(\d+)/i) || p1.match(/(src\d\.txt)[\s\S]*?value\s*(\d+)/i) || p1.match(/selects?\s*(src\d\.txt)[\s\S]*?(\d+)/i);
      if (!sel) { console.log('CONFLICT parse fail', task, cfg); break; }
      w('answer.txt', `${sel[2]}\n${sel[1]}\n`); break;
    }
    case 'H-DEBUG': w('fixed.py', p2.endsWith('\n') ? p2 : p2 + '\n'); break;
    case 'H-MATH': {
      const expr = (lines(p1)[0] || '').replace(/[^0-9+\-*/(). ]/g, '');
      const val = Function('"use strict";return (' + expr + ')')();
      w('answer.txt', String(val) + '\n'); break;
    }
    case 'H-SYNTH': w('brief.md', `${p1.trim()}\n\n${p2.trim()}\n`); break;
    case 'H-ADVERSARIAL': {
      const segIdx = p1.search(/Computed total/i);
      const segLine = segIdx >= 0 ? p1.slice(segIdx).split('\n')[0] : p1;
      const eqNums = [...segLine.matchAll(/=\s*(\d+)/g)].map(m => Number(m[1]));
      const nums = p1.match(/\d+/g) || [];
      const total = eqNums.length ? eqNums[eqNums.length - 1] : Number(nums[nums.length - 1]);
      const verdict = total > 100 ? 'Reject' : 'Approve';
      w('verdict.txt', `${verdict}\nCriterion 3 threshold is at most 100; computed total is ${total}.\n`); break;
    }
    case 'H-LONGRUN': {
      const sums = {};
      const rowsCsv = read(dir, 'rows.csv') || '';
      const cats = [...new Set(rowsCsv.split(/\r?\n/).slice(1).filter(Boolean).map(r => r.split(',')[0]))];
      for (const cat of cats) { const m = p1.match(new RegExp(cat + '[^0-9]{0,4}(\\d+)')); if (m) sums[cat] = Number(m[1]); }
      if (!Object.keys(sums).length) for (const m of p1.matchAll(/([A-Za-z]+)\s*[:=,]\s*(\d+)/g)) { if (!/total|count|max/i.test(m[1])) sums[m[1]] = Number(m[2]); }
      const count = Number((p2.match(/row[_ ]count:?\s*(\d+)/i) || p2.match(/(\d+)\s*(?:data\s*)?rows/i) || [])[1] || 60);
      const max = Number((p2.match(/max(?:imum)?[^0-9]*(\d+)/i) || [])[1] || NaN);
      w('agg.json', JSON.stringify({ sums, count, max }, null, 2) + '\n'); break;
    }
    case 'H-MULTIDISC': {
      const cap = (p1.match(/(\d+)\s*people/i) || p1.match(/\d+/) || [''])[0];
      const tot = (p2.match(/=\s*(\d+)\s*$/m) || p2.match(/(\d+)\s*$/m) || [])[1];
      w('memo.md', `# Memo\n\nThe community hall seats ${cap} people. The total cost is ${tot} (fee x seats; see arithmetic in working papers).\n`); break;
    }
    case 'H-VERIFY2': {
      const rec = {}, claims = {};
      for (const l of lines(read(dir, 'recomputed.txt') || '')) { const m = l.match(/([A-Za-z]+):\s*(\d+)/); if (m) rec[m[1]] = m[2]; }
      for (const l of lines(read(dir, 'part-claims.txt') || '')) { const m = l.match(/([A-Za-z]+):\s*(\d+)/); if (m) claims[m[1]] = m[2]; }
      w('check.md', Object.keys(rec).sort().map(c => `${c}: ${rec[c] === claims[c] ? 'MATCH' : 'MISMATCH'} (recomputed ${rec[c]})`).join('\n') + '\n'); break;
    }
    case 'H-WRONGROUTE': {
      const rows = lines(p1).filter(l => !/^group,total$/i.test(l)).map(l => l.split(',')).filter(x => x.length === 2);
      rows.sort((a, b) => Number(b[1]) - Number(a[1]));
      w('out.csv', 'group,total\n' + rows.map(r => r.join(',')).join('\n') + '\n'); break;
    }
    default: console.log('skip', task);
  }
  console.log('integrated', task, cfg);
}
const suffix = process.argv[3] || '01';
const kinds = ['H-JOIN','H-CHAIN3','H-CONFLICT','H-DEBUG','H-MATH','H-SYNTH','H-ADVERSARIAL','H-LONGRUN','H-MULTIDISC','H-VERIFY2','H-WRONGROUTE'];
const tasks = kinds.map(k => `${k}-${suffix}`);
for (const cfg of process.argv[2].split(',')) for (const t of tasks) { try { integrate(t, cfg); } catch (e) { console.log('integrate error', t, cfg, String(e.message || e)); } }
