import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AgoraGraph, decideAllocation, marginalBenefit, POLICIES, rankReadyCriteria } from './engine.mjs';
import { AgoraMemory } from './memory.mjs';
import { classifyFailure, recoveryFor, recoveryPlan, FAILURE_CATEGORIES } from './failure.mjs';
import { appendLedger, ledgerStats } from './ledger.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('graph ready respects dependencies and critical path', () => {
  const g = new AgoraGraph();
  g.addNode('a', 'objective').addNode('b', 'subproblem').addNode('c', 'implementation');
  g.addEdge('a', 'b').addEdge('b', 'c');
  assert.deepEqual(g.ready().map(n => n.id), ['a']);
  assert.equal(g.criticalPath(), 3);
  g.setState('a', 'done'); g.setState('b', 'done');
  assert.deepEqual(g.ready().map(n => n.id), ['c']);
});

test('graph contradictions surface conflicting evidence values', () => {
  const g = new AgoraGraph();
  g.addNode('e1', 'evidence', 'capacity=77').addNode('e2', 'evidence', 'capacity=78');
  assert.deepEqual(g.contradictions(), [{ subject: 'capacity', values: ['77', '78'] }]);
});

test('voi gate stops when verified or benefit too small', () => {
  assert.equal(decideAllocation({ verified: true }).stop, true);
  const cheap = decideAllocation({ complexity: 0.05, costPerAgent: 0.9, budgetLeft: 1 });
  assert.equal(cheap.stop, true);
  assert.equal(cheap.reason, 'marginal benefit not worth cost');
});

test('voi gate allocates repair on failed tests, verifier otherwise', () => {
  assert.deepEqual(decideAllocation({ failedTests: 2 }).roles, ['repair']);
  assert.deepEqual(decideAllocation({ disagreement: 1 }).roles, ['independent-attempt']);
  assert.ok(decideAllocation({ complexity: 0.9 }).roles.length >= 1);
});

test('marginal benefit rises with observable error signals', () => {
  const lo = marginalBenefit({ complexity: 0.2 });
  const hi = marginalBenefit({ complexity: 0.2, failedTests: 2, disagreement: 2 });
  assert.ok(hi.expectedGain > lo.expectedGain);
  assert.ok(marginalBenefit({ complexity: 0.9, verified: true }).pWrong < marginalBenefit({ complexity: 0.9 }).pWrong);
});

test('policies differ in roles', () => {
  const s = { complexity: 0.5 };
  assert.ok(POLICIES.fixedHierarchy(s).roles.length > POLICIES.voiGated({ verified: true }).roles.length);
  assert.deepEqual(POLICIES.competingTeams(s).roles, ['team-a', 'team-b', 'adjudicator']);
});

test('memory: deterministic tier invalidates conflicting single-tier claim', () => {
  const m = new AgoraMemory();
  m.add({ subject: 'total', value: '90', tier: 'single', provenance: { session: 's1' } });
  m.add({ subject: 'total', value: '107', tier: 'deterministic', provenance: { session: 'recompute' } });
  const act = m.active('total');
  assert.equal(act.length, 1);
  assert.equal(act[0].value, '107');
});

test('memory: same-tier conflict stays flagged, not merged', () => {
  const m = new AgoraMemory();
  m.add({ subject: 'cap', value: '77', tier: 'single', sharedContextGroup: 'g1' });
  m.add({ subject: 'cap', value: '78', tier: 'single', sharedContextGroup: 'g2' });
  assert.deepEqual(m.contradictions(), ['cap']);
  assert.equal(m.active('cap').length, 2);
});

test('memory: promotion needs independent context groups', () => {
  const m = new AgoraMemory();
  m.add({ subject: 'x', value: '5', tier: 'single', sharedContextGroup: 'g1' });
  assert.equal(m.promote('x', '5', { session: 'p' }), null);
  m.add({ subject: 'x', value: '5', tier: 'single', sharedContextGroup: 'g2' });
  const promoted = m.promote('x', '5', { session: 'p' });
  assert.equal(promoted.tier, 'replicated');
});

test('failure taxonomy covers all categories with distinct recoveries', () => {
  assert.equal(FAILURE_CATEGORIES.length, 14);
  const strategies = FAILURE_CATEGORIES.map(c => recoveryFor(c));
  assert.equal(new Set(strategies).size, strategies.length);
  assert.equal(classifyFailure({ deliverableMissing: true }), 'missing_deliverable');
  assert.equal(classifyFailure({ testsFail: true }), 'implementation_defect');
  assert.equal(classifyFailure({ numericMismatch: true }), 'calculation_error');
  const plan = recoveryPlan('implementation_defect', [{ strategy: 'targeted_repair_with_tests' }]);
  assert.equal(plan.escalate, true);
});

test('ledger round-trips and aggregates', () => {
  const p = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'agora-')), 'ledger.jsonl');
  appendLedger(p, { config: 'F', task: 'T1', sessionId: 's1', costUsd: 0.001 });
  appendLedger(p, { config: 'F', task: 'T1', sessionId: 's2', costUsd: 0.002 });
  const stats = ledgerStats(p);
  assert.equal(stats.F.sessions, 2);
  assert.equal(stats.F.costUsd, 0.003);
});

test('critical path handles prototype-like IDs and refuses cycles',()=>{
 const g=new AgoraGraph().addNode('constructor','objective').addNode('x','subproblem').addEdge('constructor','x');
 assert.equal(g.criticalPath(),2);
 g.addEdge('x','constructor');
 assert.throws(()=>g.criticalPath(),/cyclic/);
});
test('critical frontier prefers work unlocking the most dependency depth',()=>{
 const c=[{id:'a'},{id:'b'},{id:'c',dependsOn:['b']},{id:'d',dependsOn:['c']},{id:'e',dependsOn:['b']}];
 assert.deepEqual(rankReadyCriteria(c,{}).map(v=>v.id),['b','a']);
 assert.deepEqual(rankReadyCriteria(c,{b:{state:'done'}}).map(v=>v.id),['c','a','e']);
 assert.throws(()=>rankReadyCriteria([{id:'x',dependsOn:['x']}],{}),/Cyclic/);
});

test('memory does not invent independence from duplicate unattributed claims',()=>{
 const m=new AgoraMemory();
 m.add({subject:'x',value:'5',tier:'single'});
 m.add({subject:'x',value:'5',tier:'single'});
 assert.equal(m.promote('x','5',{}),null);
 m.add({subject:'x',value:'5',tier:'single',provenance:{session:'s'}});
 assert.equal(m.promote('x','5',{}),null);
 m.add({subject:'x',value:'5',tier:'single',provenance:{session:'s2'}});
 assert.equal(m.promote('x','5',{}).tier,'replicated');
});
