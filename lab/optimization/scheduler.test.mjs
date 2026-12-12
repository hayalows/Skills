import { test } from 'node:test'
import assert from 'node:assert/strict'
import { schedule } from '../../master-craft/core/scheduler.mjs'

const jobs = [3, 5, 3, 5].map((cost, i) => ({
  id: 'abcd'[i], cost, assignment: 'Work on ' + i, needs: i === 3 ? ['c'] : []
}))
const env = { agents: 2, scheduler: 'optimal' }
const pass = id => ({ id, status: 'pass', evidence: ['synthetic observation'] })
const ids = wave => wave.ready.map(job => job.id)

test('reserve a long independent job for the second wave', () => {
  assert.deepEqual(ids(schedule(jobs, { agents: 2 })), ['c', 'b'])
  const first = schedule(jobs, env)
  assert.deepEqual(ids(first), ['c', 'a'])
  assert.deepEqual(first.optimization, { method: 'subset-dp', selected: ['c', 'a'], elapsed: 8, effort: 16 })
  assert.deepEqual(first.waiting, [{ id: 'b', pending: [] }, { id: 'd', pending: ['c'] }])
  const second = schedule(jobs, env, ids(first).map(pass))
  assert.deepEqual(ids(second), ['b', 'd'])
  assert.equal(second.optimization.elapsed, 5)
  assert.equal(schedule(jobs, env, jobs.map(t => pass(t.id))).optimization.elapsed, 0)
  assert.throws(() => schedule(jobs, { scheduler: 'unknown' }), /invalid scheduler/)
})

// Independent exhaustive oracle: assign each job to a numbered wave,
// without rank sorting, subset recurrence, or production admission code.
function oracle(tasks, { agents, budget, overhead }) {
  const totals = []
  for (let index = 0; index < 4 ** 4; index++) {
    const at = new Map(tasks.map((t, i) => [t.id, Math.floor(index / 4 ** i) % 4]))
    if (tasks.some(t => t.needs.some(id => at.get(id) >= at.get(t.id)))) continue
    let time = 0, work = 0, feasible = true
    for (const w of new Set(at.values())) {
      const batch = tasks.filter(t => at.get(t.id) === w)
      const costs = batch.map(t => t.cost)
      const fee = (batch.length - 1) * overhead
      const spent = costs.reduce((s, v) => s + v, fee)
      // In these fixtures a writes x, b and c read x, d is independent.
      if (batch.length > Math.max(agents, 1) || spent > budget ||
          (batch.length > 1 && Math.min(...costs) <= overhead) ||
          (w === at.get('a') && (w === at.get('b') || w === at.get('c')))) {
        feasible = false
        break
      }
      time += Math.max(...costs) + fee
      work += spent
    }
    if (feasible) totals.push([time, work])
  }
  return totals.sort(([a,b], [c,d]) => a - c || b - d)[0]
}

test('match all numbered-wave assignments on 64 DAGs under four limits', () => {
  for (let edges = 0; edges < 64; edges++) {
    let bit = 0
    const tasks = jobs.map((t, i) => ({ ...t,
      needs: jobs.slice(0, i).filter(() => edges & (1 << bit++)).map(j => j.id),
      actions: i === 0 ? ['write:x'] : [], reads: [1, 2].includes(i) ? ['x'] : []
    }))
    for (const [agents, budget, overhead] of [[0, 10, 0], [2, 9, 1], [3, 20, 0.5], [4, 20, 3]]) {
      const limits = { ...env, agents, budget, overhead, permissions: ['write:x'] }
      const result = schedule(tasks, limits).optimization
      assert.deepEqual([result.elapsed, result.effort], oracle(tasks, limits))
    }
  }
})

test('keep blocked work, review, retry and evidence gates outside the search', () => {
  const tasks = [{ ...jobs[0], retry: 'Different approach' }, { ...jobs[1], reviewOf: 'a' }]
  const retry = schedule(tasks, env, [{ ...pass('a'), status: 'fail' }])
  assert.equal(retry.ready[0].attempt, 2)
  assert.equal(retry.ready[0].strategy, 'Different approach')
  assert.equal(schedule(tasks, env, [pass('a')]).optimization.reason, 'blocked jobs')
  const review = schedule(tasks, env, [{ ...pass('a'), actor: 'owner' }])
  assert.equal(review.ready[0].excludeActor, 'owner')
  const disputed = schedule(jobs, env, ['a','b'].map(id => ({ ...pass(id), claims: { count: id } })))
  assert.equal(disputed.optimization.method, 'greedy')
  assert.deepEqual(ids(disputed), [])
})

test('job grants can only narrow permissions in either mode, including on replay', () => {
  const tasks = jobs.slice(0, 2).map(t => ({ ...t, actions: ['send'] }))
  for (const scheduler of ['greedy', 'optimal']) {
    const scope = { ...env, scheduler, permissions: ['send'], jobPermissions: { a: ['send'] } }
    assert.deepEqual(ids(schedule(tasks, scope)), ['a'])
    assert.deepEqual(ids(schedule(tasks, { ...scope, permissions: [] })), [])
    assert.deepEqual(ids(schedule(tasks, { ...scope, jobPermissions: Object.create({ a: ['send'] }) })), [])
    assert.throws(() => schedule(tasks, scope, [pass('b')]), /blocked result/)
    assert.throws(() => schedule(tasks, { ...scope, jobPermissions: { b: 'send' } }), /permission/)
  }
})

test('explicit fallback beyond limit and recovery after recorded progress', () => {
  const tasks = Array.from({ length: 13 }, (_, i) => ({ id: String(i), assignment: 'Check' }))
  const wave = schedule(tasks, env)
  assert.deepEqual(wave.optimization, { method: 'greedy', reason: 'over 12 unfinished jobs' })
  assert.deepEqual(ids(wave), ids(schedule(tasks, { agents: 2 })))
  assert.equal(schedule(tasks, env, [pass('0')]).optimization.elapsed, 6)
})
