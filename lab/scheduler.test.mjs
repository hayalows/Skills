import { test } from 'node:test'
import assert from 'node:assert/strict'
import { schedule } from '../master-craft/core/scheduler.mjs'

const job = (id, extra) => ({ id, assignment: 'Prepare ' + id, ...extra })
const pass = (id, extra) => ({ id, status: 'pass', evidence: ['observation/' + id], ...extra })
const ids = wave => wave.ready.map(job => job.id)
const workers = { agents: 3 }
const graph = [job('short'), job('slow', { cost: 3 }), job('join', { needs: ['short', 'slow'] })]

test('propose a wave, join only on recorded evidence and never imply execution', () => {
  const first = schedule(graph, workers)
  assert.deepEqual(ids(first), ['slow', 'short'])
  assert.equal(first.mode, 'parallel')
  assert.equal(first.complete, false)
  assert.deepEqual(first.done, [])
  const second = schedule(graph, workers, [pass('slow'), pass('short')])
  assert.deepEqual(ids(second), ['join'])
  assert.equal(second.ready[0].inputs[0].evidence[0], 'observation/short')
  assert.equal(schedule(graph, workers, graph.map(j => pass(j.id))).complete, true)
  assert.equal(schedule([]).complete, false)
})

test('serial fallback, critical path priority and diminishing returns', () => {
  const tasks = [job('near', { cost: 4 }), job('first'), job('last', { cost: 6, needs: ['first'] })]
  assert.deepEqual(ids(schedule(tasks)), ['first'])
  assert.deepEqual(ids(schedule(graph, { agents: 2, overhead: 1 })), ['slow'])
  const limited = schedule(graph, { agents: 2, budget: 2 })
  assert.deepEqual(ids(limited), ['short'])
  assert.deepEqual(limited.blocked[0].reasons, ['over budget'])
  assert.equal(schedule(graph, { agents: 2, overhead: 0.5, budget: 5 }).spent, 4.5)
})

test('avoid overlapping reads and writes while allowing unrelated work', () => {
  const tasks = [job('edit', { writes: ['a'], actions: ['write:a'] }), job('check', { reads: ['a'] }),
    job('also', { writes: ['a'], actions: ['write:a'] }), job('other', { reads: ['b'] })]
  assert.deepEqual(ids(schedule(tasks, { agents: 4, permissions: ['write:a'] })), ['edit', 'other'])
  assert.deepEqual(ids(schedule(tasks.reverse(), { agents: 4, permissions: ['write:a'] })), ['other', 'also'])
  assert.equal(schedule([job('a', { reads: ['x'] }), job('b', { reads: ['x'] })], workers).ready.length, 2)
})

test('do not use records to grant permission, tools, or independent review', () => {
  const tasks = [job('publish', { tools: ['publisher'], actions: ['publish:staging'] }), job('inspect')]
  assert.deepEqual(ids(schedule(tasks)), ['inspect'])
  assert.equal(schedule(tasks).blocked[0].reasons.length, 2)
  assert.throws(() => schedule(tasks, {}, [pass('publish')]), /blocked/)
  assert.equal(schedule([job('write', { writes: ['a'] })]).ready.length, 0)
  assert.throws(() => schedule(tasks, { permissions: 'publish:staging' }), /list/)
  assert.throws(() => schedule(graph, {}, [pass('join')]), /premature/)
  assert.throws(() => schedule(graph, {}, [pass('slow', { evidence: [] })]), /evidence/)
  assert.throws(() => schedule(graph, {}, [pass('slow'), pass('slow')]), /duplicate/)
})

test('independent review requires authenticated actor IDs from the host', () => {
  const tasks = [job('draft'), job('review', { reviewOf: 'draft' })]
  const author = pass('draft', { actor: 'one' })
  assert.equal(schedule(tasks, {}, [author]).blocked.length, 1)
  assert.equal(schedule(tasks, workers, [pass('draft')]).blocked.length, 1)
  const review = schedule(tasks, { agents: 1 }, [author])
  assert.equal(review.mode, 'independent-review')
  assert.equal(review.ready[0].excludeActor, 'one')
  const ledger = actor => [author, pass('review', { actor })]
  assert.throws(() => schedule(tasks, workers, ledger('one')), /distinct/)
  assert.equal(schedule(tasks, workers, ledger('two')).complete, true)
})

test('preserve disputed evidence and hold integration until reconciled', () => {
  const ledger = ['slow', 'short'].map((id, i) => pass(id, { claims: { 'sample/count': String(i) } }))
  const result = schedule(graph, workers, ledger)
  assert.equal(result.complete, false)
  assert.deepEqual(ids(result), [])
  assert.deepEqual(result.conflicts[0].observations.map(row => row.evidence[0]), ['observation/slow', 'observation/short'])
  assert.equal(schedule(graph.slice(0, 2), workers, ledger).complete, false)
  ledger[1].claims['sample/count'] = '0'
  assert.deepEqual(ids(schedule(graph, workers, ledger)), ['join'])
})

test('conflicts block only dependents, independent work continues', () => {
  const tasks = [job('left'), job('right'), job('join', { needs: ['left'] }), job('solo')]
  const ledger = [
    pass('left', { claims: { 'sample/count': '0' } }),
    pass('right', { claims: { 'sample/count': '1' } }),
  ]
  const result = schedule(tasks, workers, ledger)
  assert.deepEqual(ids(result), ['solo'])
  const joinBlock = result.blocked.find(row => row.id === 'join')
  assert.ok(joinBlock.reasons.includes('resolve conflicting evidence'))
  assert.equal(result.complete, false)
  assert.equal(result.conflicts.length, 1)
})

test('repair once with a changed method, never silently replay side effects', () => {
  const tasks = [job('lookup', { retry: 'Consult the pinned archive' })]
  const fail = pass('lookup', { status: 'fail' })
  const attempt = schedule(tasks, {}, [fail]).ready[0]
  assert.equal(attempt.attempt, 2)
  assert.equal(attempt.strategy, tasks[0].retry)
  assert.equal(schedule(tasks, {}, [fail, pass('lookup')]).complete, true)
  assert.equal(schedule(tasks, {}, [fail, fail]).ready.length, 0)
  assert.throws(() => schedule(tasks, {}, [fail, fail, pass('lookup')]), /blocked/)
  tasks[0].actions = ['send']
  assert.equal(schedule(tasks, { permissions: ['send'] }, [fail]).ready.length, 0)
})

test('reject invalid graphs and budgets', () => {
  assert.throws(() => schedule([job('x'), job('x')]), /duplicate/)
  assert.throws(() => schedule([job('x', { needs: ['y'] })]), /unknown/)
  assert.throws(() => schedule([job('x', { needs: ['y'] }), job('y', { reviewOf: 'x' })]), /cycle/)
  assert.throws(() => schedule(graph, { budget: NaN }), /budget/)
  assert.throws(() => schedule(graph, { agents: -1 }), /worker/)
})

test('inspection cannot stand in for permission to write', () => {
  const task = job('change', { writes: ['private'], actions: ['inspect'] })
  assert.deepEqual(ids(schedule([task], { permissions: ['inspect'] })), [])
  assert.deepEqual(ids(schedule([task], { permissions: ['write:private'] })), [])
})

test('simulated fan-out: account for overhead, preserve dependencies, degrade to solo', () => {
  const tasks = [
    job('collect', { cost: 3 }),
    job('recalculate', { needs: ['collect'], cost: 7 }),
    job('verify units', { needs: ['collect'], cost: 4 }),
    job('sensitivity', { needs: ['collect'], cost: 6 }),
    job('report', { needs: ['recalculate', 'verify units', 'sensitivity'], cost: 3 })
  ]
  function simulate(agents, overhead) {
    const ledger = []
    let elapsed = 0, effort = 0
    while (ledger.length < tasks.length) {
      const { ready, spent } = schedule(tasks, { agents, overhead }, ledger)
      assert.ok(ready.length)
      elapsed += Math.max(...ready.map(t => t.cost)) + (ready.length - 1) * overhead
      effort += spent
      ledger.push(...ready.map(t => pass(t.id)))
    }
    return [elapsed, effort]
  }
  assert.deepEqual(simulate(0, 1), [23, 23])
  assert.deepEqual(simulate(3, 1), [15, 25])
  assert.deepEqual(simulate(3, 7), [23, 23])
})

test('all 64 forward-edge DAGs of four jobs terminate without duplicate or early work', () => {
  for (let mask = 0; mask < 64; mask++) {
    const names = ['a', 'b', 'c', 'd']
    let bit = 0
    const tasks = names.map((id, i) => job(id, { needs: names.slice(0, i).filter(() => mask & (1 << bit++)) }))
    const ledger = []
    while (ledger.length < tasks.length) {
      const { ready } = schedule(tasks, workers, ledger)
      assert.ok(ready.length && ready.length <= workers.agents)
      for (const task of ready) {
        assert.ok(!ledger.some(row => row.id === task.id))
        assert.ok(task.needs.every(id => ledger.some(row => row.id === id)))
      }
      ledger.push(...ready.map(t => pass(t.id)))
    }
    assert.ok(schedule(tasks, workers, ledger).complete)
  }
})
