// Propose one wave. The host must authorize scope, serialize waves, check
// evidence, and bind chronological records to this exact plan and revision.
// Never feed raw worker output into env or records. No IO or agent dispatch.
const text = value => typeof value === 'string' && value.trim().length > 0 && value === value.trim()
function check(ok, reason) {
  if (!ok) throw new TypeError(reason)
}
function list(values = []) {
  check(Array.isArray(values) && values.every(text), 'expected a list of nonempty strings')
  return [...new Set(values)]
}
const lines = value => list(typeof value === 'string' ? [value] : value)

function graph(tasks) {
  const byId = new Map()
  for (const input of tasks) {
    const { id, assignment, reviewOf, retry, cost = 1 } = input
    check(text(id) && text(assignment) && !byId.has(id), 'missing assignment or invalid/duplicate id')
    check(Number.isFinite(cost) && cost > 0, 'invalid task cost')
    check(retry === undefined || (text(retry) && retry !== assignment), 'supply a different retry strategy')
    check(lines(input.acceptance ?? assignment).length && lines(input.evidence ?? assignment).length, 'empty criteria')
    const needs = list(input.needs)
    if (reviewOf !== undefined) {
      check(text(reviewOf), 'invalid review target')
      if (!needs.includes(reviewOf)) needs.push(reviewOf)
    }
    byId.set(id, {
      id, assignment, reviewOf, retry, cost, needs,
      specialist: input.specialist ?? 'lead',
      context: structuredClone(input.context ?? ''),
      output: structuredClone(input.output ?? assignment),
      acceptance: lines(input.acceptance ?? assignment),
      evidence: lines(input.evidence ?? 'An inspectable observation for each acceptance criterion'),
      actions: list(input.actions), tools: list(input.tools),
      reads: list(input.reads), writes: list([...list(input.writes), ...list(input.actions).filter(a => a.startsWith('write:')).map(a => a.slice(6))])
    })
  }
  const active = new Set(), order = new Set()
  function visit(id) {
    check(byId.has(id), 'unknown dependency: ' + id)
    if (order.has(id)) return
    check(!active.has(id), 'dependency cycle: ' + id)
    active.add(id)
    byId.get(id).needs.forEach(visit)
    active.delete(id)
    order.add(id)
  }
  for (const id of byId.keys()) visit(id)
  // Longest remaining path in estimated work units, ties follow input order.
  const rank = new Map()
  for (const id of [...order].reverse()) {
    const task = byId.get(id)
    rank.set(id, task.cost + (rank.get(id) ?? 0))
    for (const parent of task.needs)
      rank.set(parent, Math.max(rank.get(parent) ?? 0, rank.get(id)))
  }
  return { byId, rank }
}

function obstacles(task, env, history) {
  const reasons = []
  for (const key of task.tools) if (!env.tools.includes(key)) reasons.push('missing tool: ' + key)
  for (const key of task.actions) {
    if (!env.permissions.includes(key)) reasons.push('missing permission: ' + key)
    else if (env.jobPermissions && !env.jobPermissions.get(task.id)?.includes(key))
      reasons.push('missing job permission: ' + key)
  }
  for (const key of task.writes)
    if (!task.actions.includes('write:' + key)) reasons.push('undeclared write permission: ' + key)
  if (task.reviewOf && !env.agents) reasons.push('independent reviewer unavailable')
  if (task.reviewOf && history.get(task.reviewOf)?.status === 'pass' && !text(history.get(task.reviewOf).actor))
    reasons.push('missing author identity')
  if (history.has(task.id)) {
    if (!task.retry || history.get(task.id).attempt > 1) reasons.push('retry exhausted or no alternative')
    if (task.actions.length || task.writes.length) reasons.push('reconcile effects before replanning')
  }
  return reasons
}

function replay(records, byId, env) {
  const history = new Map(), claims = new Map()
  for (const record of records) {
    const { id, status, actor } = record
    const task = byId.get(id)
    check(task && ['pass', 'fail'].includes(status), 'invalid result')
    check(history.get(id)?.status !== 'pass', 'duplicate completion')
    check(!obstacles(task, env, history).length, 'blocked result: ' + id)
    check(task.needs.every(key => history.get(key)?.status === 'pass'), 'premature result: ' + id)
    if (task.reviewOf) {
      const author = history.get(task.reviewOf).actor
      check(text(actor) && text(author) && actor !== author, 'review needs distinct verified actors')
    }
    const evidence = list(record.evidence)
    check(evidence.length > 0, 'missing result evidence: ' + id)
    const attempt = (history.get(id)?.attempt ?? 0) + 1
    const facts = Object.create(null)
    history.set(id, { id, status, attempt, actor, evidence, claims: facts })
    if (status === 'pass') {
      check(record.claims === undefined || (record.claims && typeof record.claims === 'object' &&
        !Array.isArray(record.claims)), 'expected a claim map')
      for (const [key, value] of Object.entries(record.claims ?? {})) {
        check(text(key) && text(value), 'use scoped claim names and normalized string values')
        facts[key] = value
        if (!claims.has(key)) claims.set(key, [])
        claims.get(key).push({ id, value, evidence })
      }
    }
  }
  const conflicts = []
  for (const [key, observations] of claims) {
    if (new Set(observations.map(o => o.value)).size > 1) conflicts.push({ key, observations })
  }
  return { history, conflicts }
}

// Resource IDs are canonical, atomic ownership keys assigned by the host.
// Each write needs write:<key> in actions and permissions.
// Shared read access is safe. Give parent and child paths the same lock key.
function overlaps(a, b) {
  return a.actions.some(key => b.actions.includes(key)) ||
    a.writes.some(k => b.writes.includes(k) || b.reads.includes(k)) ||
    b.writes.some(k => a.reads.includes(k))
}

// Apply the same capacity, budget, coordination and ownership rules to
// greedy admissions and candidate waves in the bounded search.
function admits(wave, spent, task, { slots, overhead, budget }) {
  return wave.length < slots &&
    (!wave.length || Math.min(task.cost, wave[0].cost) > overhead) &&
    spent + (task.cost + (wave.length ? overhead : 0)) <= budget &&
    !wave.some(other => overlaps(task, other))
}

// Conditional forecast only. Each subsequent wave still requires fresh
// verified records. Bits mark unfinished jobs, high bit = highest priority.
function optimize(jobs, blocked, limits) {
  const n = jobs.length
  if (blocked.length) return { method: 'greedy', reason: 'blocked jobs' }
  if (n > 12) return { method: 'greedy', reason: 'over 12 unfinished jobs' }
  const bit = new Map(jobs.map(({ id }, i) => [id, 1 << (n - i - 1)]))
  const needs = jobs.map(job => job.needs.reduce((m, id) => m | (bit.get(id) ?? 0), 0))
  const full = (1 << n) - 1
  const durations = new Float64Array(full + 1)
  const costs = new Float64Array(full + 1)
  const { overhead } = limits
  candidates: for (let mask = 1; mask <= full; mask++) {
    const wave = []
    let spent = 0, longest = 0
    for (const job of jobs) {
      if (!(mask & bit.get(job.id))) continue
      if (!admits(wave, spent, job, limits)) continue candidates
      spent += job.cost + (wave.length ? overhead : 0)
      longest = Math.max(longest, job.cost)
      wave.push(job)
    }
    durations[mask] = longest + (wave.length - 1) * overhead
    costs[mask] = spent
  }

  // A proper subset always has a smaller index. Minimize remaining
  // elapsed time, then effort. Descending subsets break ties by rank.
  const elapsed = new Float64Array(full + 1)
  const effort = new Float64Array(full + 1)
  let first = 0
  for (let left = 1; left <= full; left++) {
    let ready = left
    for (let i = 0; i < n; i++)
      if (needs[i] & left) ready &= ~bit.get(jobs[i].id)
    elapsed[left] = effort[left] = Infinity
    for (let wave = ready; wave; wave = (wave - 1) & ready) {
      if (!durations[wave]) continue
      const rest = left ^ wave
      const time = durations[wave] + elapsed[rest]
      const work = costs[wave] + effort[rest]
      if (time < elapsed[left] || (time === elapsed[left] && work < effort[left])) {
        elapsed[left] = time
        effort[left] = work
        if (left === full) first = wave
      }
    }
  }
  if (!Number.isFinite(effort[full]) || !Number.isFinite(elapsed[full]))
    return { method: 'greedy', reason: 'estimate overflow' }
  return {
    method: 'subset-dp', elapsed: elapsed[full], effort: effort[full],
    selected: jobs.filter(job => first & bit.get(job.id)).map(job => job.id)
  }
}

/**
 * env.agents counts authorized worker slots (0 means solo). budget is the
 * remaining work allowance for this wave. Each extra slot costs overhead.
 * Reconcile disputed facts at their primary sources before submitting a
 * corrected ledger. A complete ledger proves structural coverage only.
 * scheduler: 'optimal' asks for a minimum-time forecast with fixed scope,
 * per-wave budget and successful outcomes. See result.optimization.method
 * for bounded fallback. Default 'greedy' has no forecast overhead.
 */
export function schedule(tasks, env = {}, records = []) {
  const { agents = 0, overhead = 0, budget = Infinity, scheduler = 'greedy' } = env
  check(['greedy', 'optimal'].includes(scheduler), 'invalid scheduler')
  check(Number.isSafeInteger(agents) && agents >= 0, 'invalid worker count')
  check(Number.isFinite(overhead) && overhead >= 0, 'invalid overhead')
  check((Number.isFinite(budget) || budget === Infinity) && budget >= 0, 'invalid budget')
  const scope = { agents, tools: list(env.tools), permissions: list(env.permissions) }
  if (env.jobPermissions !== undefined) {
    const grants = env.jobPermissions
    check(grants && typeof grants === 'object' && !Array.isArray(grants), 'invalid job permissions')
    scope.jobPermissions = new Map(Object.entries(grants).map(([id, values]) => {
      check(text(id) && Array.isArray(values), 'invalid job permission entry')
      return [id, list(values)]
    }))
  }
  const { byId, rank } = graph(tasks)
  const { history, conflicts } = replay(records, byId, scope)
  const done = [], ready = [], waiting = [], blocked = []
  const jobs = []
  const ordered = [...byId.values()].sort((a, b) => rank.get(b.id) - rank.get(a.id))
  for (const task of ordered) {
    const { id, cost } = task
    const previous = history.get(id)
    if (previous?.status === 'pass') {
      done.push(previous)
      continue
    }
    const reasons = obstacles(task, scope, history)
    if (conflicts.length) reasons.push('resolve conflicting evidence')
    if (cost > budget) reasons.push('over budget')
    if (reasons.length) {
      blocked.push({ id, reasons })
      continue
    }
    jobs.push(task)
  }
  const limits = { slots: Math.max(agents, 1), overhead, budget }
  const optimization = scheduler === 'optimal' ? optimize(jobs, blocked, limits) : undefined
  let spent = 0
  for (const task of jobs) {
    const { id, needs, cost, reviewOf } = task
    const previous = history.get(id)
    const pending = needs.filter(key => history.get(key)?.status !== 'pass')
    if (pending.length || (optimization?.selected && !optimization.selected.includes(id)) ||
        !admits(ready, spent, task, limits)) {
      waiting.push({ id, pending })
      continue
    }
    spent += cost + (ready.length ? overhead : 0)
    ready.push({
      ...task, attempt: previous ? 2 : 1,
      strategy: previous ? task.retry : task.assignment,
      inputs: needs.map(key => history.get(key)),
      priorFailure: previous,
      excludeActor: reviewOf ? history.get(reviewOf).actor : undefined,
      stop: 'Return evidence to the lead or report a blocker. Stop on scope change. No further delegation.'
    })
  }
  const mode = ready.length > 1 ? 'parallel' : ready[0]?.reviewOf ? 'independent-review' : 'serial'
  return { mode, ready, waiting, blocked, done, conflicts, spent,
    ...(optimization && { optimization }),
    complete: byId.size > 0 && done.length === byId.size && !conflicts.length }
}
