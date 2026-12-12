import assert from 'node:assert/strict'
import { schedule } from '../../master-craft/core/scheduler.mjs'

// Fixed synthetic population. Independent of planner heuristics.
let seed = 271828
function draw(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return Math.floor(seed / 2 ** 32 * n)
}

function sample() {
  const tasks = []
  for (let i = 0; i < 8; i++) {
    const access = draw(4)
    tasks.push({
      id: String(i), assignment: 'Check item ' + i, cost: 1 + draw(9),
      needs: tasks.filter(() => draw(5) === 0).map(t => t.id),
      actions: access === 1 ? ['write:x'] : [],
      reads: access === 2 ? ['x'] : []
    })
  }
  return { tasks, env: {
    permissions: ['write:x'], agents: 2 + draw(3), overhead: draw(3), budget: 9 + draw(13)
  } }
}

function simulate({ tasks, env }, scheduler) {
  const ledger = []
  let elapsed = 0, effort = 0, forecast
  while (ledger.length < tasks.length) {
    const wave = schedule(tasks, { ...env, scheduler }, ledger)
    forecast ??= wave.optimization
    assert.ok(wave.ready.length && wave.ready.length <= env.agents && wave.spent <= env.budget)
    elapsed += Math.max(...wave.ready.map(t => t.cost)) + (wave.ready.length - 1) * env.overhead
    effort += wave.spent
    ledger.push(...wave.ready.map(({ id }) => ({ id, status: 'pass', evidence: ['simulated'] })))
  }
  if (scheduler === 'optimal') {
    assert.equal(forecast.method, 'subset-dp')
    assert.equal(forecast.elapsed, elapsed)
    assert.equal(forecast.effort, effort)
  }
  return { elapsed, effort }
}

const stats = { cases: 256, faster: 0, tied: 0, slower: 0, higherEffort: 0,
  greedy: { elapsed: 0, effort: 0 }, optimal: { elapsed: 0, effort: 0 } }
for (let i = 0; i < stats.cases; i++) {
  const input = sample()
  const greedy = simulate(input, 'greedy')
  const optimal = simulate(input, 'optimal')
  for (const key of ['elapsed', 'effort']) {
    stats.greedy[key] += greedy[key]
    stats.optimal[key] += optimal[key]
  }
  if (optimal.effort > greedy.effort) stats.higherEffort++
  if (optimal.elapsed < greedy.elapsed) stats.faster++
  else if (optimal.elapsed === greedy.elapsed) stats.tied++
  else stats.slower++
}
console.log(JSON.stringify(stats, null, 2))
assert.equal(stats.slower, 0)
