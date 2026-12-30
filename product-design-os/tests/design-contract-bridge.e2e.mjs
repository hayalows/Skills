// Portable policy and regression checks. These do not claim a rendered visual improvement.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const guide = read('../references/design-contract-bridge.md');
const skill = read('../SKILL.md');
const rules = [...guide.matchAll(/^\| (audit|spec|build) \| (any|yes|no) \| (any|yes|no) \| ([a-z-]+) \|$/gm)].map(m=>m.slice(1));
const route = (mode, contract, trigger) => {
  const matches = rules.filter(([m,c,t])=>m===mode && (c==='any'||c===contract) && (t==='any'||t===trigger));
  assert.equal(matches.length, 1, 'missing or overlapping rule: '+[mode,contract,trigger].join('/'));
  return matches[0][3];
};

test('read-only and design-only requests never route to implementation, including when sources are requested',()=>{
  for(const c of ['yes','no']) for(const t of ['yes','no']){
    assert.equal(route('audit',c,t),'findings-only');
    assert.equal(route('spec',c,t),'propose-only');
  }
});
test('local brand, a named or needed source, unrelated sibling guidance, and no-reference work each have an explicit path',()=>{
  assert.equal(route('build','yes','no'),'use-local');
  assert.equal(route('build','yes','yes'),'adapt-or-reject');
  assert.equal(route('build','no','yes'),'propose-local-rule');
  assert.equal(route('build','no','no'),'derive-from-task');
});
test('source and evidence boundaries remain visible at decision time',()=>{
  for(const phrase of ['file hash','uninspected','rights are unclear','not permission to publish','not verified','No runtime?','not a measured result']) assert.ok(guide.includes(phrase),phrase);
});
test('the main entry routes to the local bridge without replacing default review, and the bridge resolves its local guide',()=>{
  assert.ok(skill.includes('[design-contract bridge](references/design-contract-bridge.md)'));
  assert.ok(skill.includes('Default on every Product Design OS invocation'));
  assert.ok(skill.includes('sixteen AI for UI methods'));
  assert.ok(guide.includes('(visual-research.md)'));
  assert.ok(read('../references/visual-research.md').length>0);
});

test('component and page spacing in the handoff resolve to the starter CSS at a 16px root',()=>{
  const css = read('../assets/tokens.css');
  const handoff = read('../references/design-systems-handoff.md');
  const values = [...css.matchAll(/--space-(\d+):\s*([\d.]+)rem;/g)].map(([,i,n])=>[Number(i),16*Number(n)]);
  const documented = [...handoff.matchAll(/^\| `--space-(\d+)` \| (\d+) \|$/gm)].map(([,i,n])=>[Number(i),Number(n)]);
  assert.deepEqual(values.map(([,n])=>n),[4,8,12,16,24,32,48,64,96]);
  assert.deepEqual(documented,values);
});
test('audit and redesign both reach the same task walkthrough',()=>{
  const file = 'human-interface-review.md';
  assert.ok(skill.includes('(references/'+file+')'));
  assert.ok(read('../references/comprehensive-interface-review.md').includes('('+file+')'));
  const review = read('../references/'+file);
  for(const term of ['Affordance','Mapping','Constraints','Feedback','expert walkthrough','proposals','remaining test']) assert.ok(review.includes(term),term);
});
