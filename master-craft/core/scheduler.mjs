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

// Kinds are boundaries, not levels: a fixture or source check cannot stand
// in for an observed interaction, live deployment or measured field outcome.
const proofKinds = new Set(['source','fixture','artifact','interaction','deployment','field'])
function validateRequirements(spec,criteria) {
  if (spec === undefined) return
  check(spec && typeof spec === 'object' && !Array.isArray(spec) &&
    [Object.prototype,null].includes(Object.getPrototypeOf(spec)) &&
    Object.keys(spec).length === criteria.length &&
    criteria.every(c => Object.hasOwn(spec,c) && proofKinds.has(spec[c])), 'invalid proof requirements')
}
export function validateProof(spec, report) {
  if (report.status !== 'pass') return
  if (spec === undefined && report.proof === undefined) return
  const proof = report.proof
  check(spec && Array.isArray(proof) && proof.length === Object.keys(spec).length &&
    new Set(proof.map(p=>p?.criterion)).size === proof.length &&
    [...proof].every(p => p && text(p.criterion) && Object.hasOwn(spec,p.criterion) &&
      p.kind === spec[p.criterion] && text(p.environment) && text(p.limitation) &&
      text(p.evidence) && report.evidence?.includes(p.evidence)), 'missing or mis-scoped criterion proof')
}

function graph(tasks) {
  const byId = new Map()
  for (const input of tasks) {
    const { id, assignment, reviewOf, retry, cost = 1 } = input
    check(text(id) && text(assignment) && !byId.has(id), 'missing assignment or invalid/duplicate id')
    check(Number.isFinite(cost) && cost > 0, 'invalid task cost')
    check(retry === undefined || (text(retry) && retry !== assignment), 'supply a different retry strategy')
    check(lines(input.acceptance ?? assignment).length && lines(input.evidence ?? assignment).length, 'empty criteria')
    validateRequirements(input.proofRequirements, lines(input.acceptance ?? assignment))
    const needs = list(input.needs)
    if (reviewOf !== undefined) {
      check(text(reviewOf), 'invalid review target')
      if (!needs.includes(reviewOf)) needs.push(reviewOf)
    }
    byId.set(id, {
      id, assignment, reviewOf, retry, cost, needs, contributors:list(input.contributors),
      ...(input.proofRequirements && {proofRequirements:structuredClone(input.proofRequirements)}),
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

// Walk only the inputs actually under review. Unrelated contributors remain
// eligible. Include previous attempts: a later handoff does not undo authorship.
function reviewAuthors(task, byId, authors) {
  const excluded = new Set(), visited = new Set(), pending = [...task.needs]
  while (pending.length) {
    const id = pending.pop()
    if (visited.has(id)) continue
    visited.add(id)
    for (const actor of authors.get(id) ?? []) excluded.add(actor)
    for (const parent of byId.get(id).needs) pending.push(parent)
  }
  return [...excluded]
}

function obstacles(task, env, history, byId, authors) {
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
  if (task.reviewOf && reviewAuthors(task,byId,authors).some(a=>!text(a)))
    reasons.push('missing author identity')
  if (history.has(task.id)) {
    if (!task.retry || history.get(task.id).attempt > 1) reasons.push('retry exhausted or no alternative')
    if (task.actions.length || task.writes.length) reasons.push('reconcile effects before replanning')
  }
  return reasons
}

function replay(records, byId, env) {
  const history = new Map(), claims = new Map(), authors = new Map()
  for (const record of records) {
    const { id, status, actor } = record
    const task = byId.get(id)
    check(task && ['pass', 'fail'].includes(status), 'invalid result')
    check(history.get(id)?.status !== 'pass', 'duplicate completion')
    check(!obstacles(task, env, history, byId, authors).length, 'blocked result: ' + id)
    check(task.needs.every(key => history.get(key)?.status === 'pass'), 'premature result: ' + id)
    if (task.reviewOf) {
      check(text(actor) && !reviewAuthors(task,byId,authors).includes(actor), 'review needs distinct verified actors')
    }
    const evidence = list(record.evidence)
    check(evidence.length > 0, 'missing result evidence: ' + id)
    validateProof(task.proofRequirements, record)
    if (!authors.has(id)) authors.set(id,new Set(task.contributors))
    authors.get(id).add(actor)
    const attempt = (history.get(id)?.attempt ?? 0) + 1
    const facts = Object.create(null)
    history.set(id, { id, status, attempt, actor, evidence, claims: facts,
      ...(status==='pass' && record.proof && {proof:structuredClone(record.proof)}) })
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
  return { history, conflicts, authors }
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

// Unlike optimal's renewable wave budget, horizon uses dispatch's remaining
// total budget. Each extra worker spends one overhead charge from slack.
// Try several first waves, then finish each forecast by reserved greedy.
// Including that policy's own first wave gives a non-worsening bound under
// fixed costs and successful execution. Only propose the first wave.
function horizon(jobs, blocked, limits) {
  const { budget, overhead, slots } = limits
  const fallback = reason => ({method:'greedy', reason})
  if (blocked.length) return fallback('blocked jobs')
  const work = jobs.reduce((sum, j) => sum + j.cost, 0)
  if (work > budget) return fallback('insufficient total budget')
  // Fixed-point units keep reservation and dispatch arithmetic identical.
  const exact = x => Number.isSafeInteger(x * 1024)
  if (!exact(overhead) || !jobs.every(j => exact(j.cost)) ||
      !exact(work + jobs.length * overhead) || (budget !== Infinity && !exact(budget)))
    return fallback('unsupported precision')
  const slack = budget - work
  function batch(pool, available, cap=slots) {
    const wave = []
    let spent = 0
    for (const job of pool) {
      if (wave.length >= cap || wave.length * overhead > available) break
      if (!admits(wave, spent, job, limits)) continue
      spent += job.cost + (wave.length ? overhead : 0)
      wave.push(job)
    }
    return wave
  }
  const ready = left => [...left.values()].filter(j => !j.needs.some(id => left.has(id)))
  const pending = new Map(jobs.map(j => [j.id,j]))
  const pool = ready(pending)
  const first = batch(pool, slack)
  if (jobs.length > 64)
    return {method:'reserve', reason:'over 64 unfinished jobs', selected:first.map(t => t.id)}
  const candidates = [first]
  // Compare waiting to spend coordination on later work, pairing similar
  // durations and grouping long tasks. Preserve critical rank for ties.
  for (let size = 1; size < first.length; size++) candidates.push(first.slice(0,size))
  if (pool.length > 1 && slots > 1 && slack >= overhead) {
    candidates.push(batch([...pool].sort((a,b) => b.cost - a.cost), slack))
    for (const anchor of pool.slice(0,4)) {
      const distance = job => Math.abs(job.cost - anchor.cost)
      candidates.push(batch([...pool].sort((a,b) => distance(a) - distance(b)), slack))
    }
  }
  const seen = new Set()
  let best
  for (const candidate of candidates) {
    // Restore the actual dispatch order before scoring.
    const wave = pool.filter(j => candidate.includes(j))
    const selected = wave.map(t => t.id)
    const key = JSON.stringify(selected)
    if (seen.has(key)) continue
    seen.add(key)
    const left = new Map(pending)
    let elapsed = 0, extra = 0, next = wave
    while (left.size) {
      const charge = (next.length - 1) * overhead
      elapsed += Math.max(...next.map(t => t.cost)) + charge
      extra += charge
      for (const t of next) left.delete(t.id)
      if (left.size) next = batch(ready(left), slack - extra)
    }
    const effort = work + extra
    if (!best || elapsed < best.elapsed || (elapsed === best.elapsed && effort < best.effort))
      best = {method:'rollout', selected, elapsed, effort}
  }
  return best
}

/**
 * env.agents counts authorized worker slots (0 means solo). budget is the
 * remaining work allowance for this wave. Each extra slot costs overhead.
 * Hosts should set a finite budget before parallel waves. The Infinity
 * default exists for structural planning and tests. It is not an
 * authorization to spend without limit. Record an explicit unbounded
 * decision in the run log when Infinity is intentional.
 * Reconcile disputed facts at their primary sources before submitting a
 * corrected ledger. A complete ledger proves structural coverage only.
 * scheduler: 'optimal' asks for a minimum-time forecast with fixed scope,
 * per-wave budget and successful outcomes. See result.optimization.method
 * for bounded fallback. 'horizon' reserves the cost of all unfinished
 * jobs under a total budget. See lab/horizon for assumptions. Default 'greedy' has no forecast overhead.
 */
export function schedule(tasks, env = {}, records = []) {
  const { agents = 0, overhead = 0, budget = Infinity, scheduler = 'greedy' } = env
  check(['greedy', 'optimal', 'horizon'].includes(scheduler), 'invalid scheduler')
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
  const { history, conflicts, authors } = replay(records, byId, scope)
  // Scope conflict blocking to affected work: every unfinished job that
  // transitively needs a producing job. Producers hold pass records, so
  // they appear in done, never blocked. Independent chains keep running.
  // The returned conflicts list and complete flag stay global.
  const conflictAffected = new Set()
  if (conflicts.length) {
    const dependents = new Map()
    for (const task of byId.values()) for (const need of task.needs) {
      if (!dependents.has(need)) dependents.set(need, [])
      dependents.get(need).push(task.id)
    }
    const queue = []
    for (const conflict of conflicts) for (const row of conflict.observations) {
      if (!conflictAffected.has(row.id)) { conflictAffected.add(row.id); queue.push(row.id) }
    }
    while (queue.length) {
      const current = queue.pop()
      for (const dependent of dependents.get(current) ?? []) {
        if (!conflictAffected.has(dependent)) { conflictAffected.add(dependent); queue.push(dependent) }
      }
    }
  }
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
    const reasons = obstacles(task, scope, history, byId, authors)
    if (conflictAffected.has(id)) reasons.push('resolve conflicting evidence')
    if (cost > budget) reasons.push('over budget')
    if (reasons.length) {
      blocked.push({ id, reasons })
      continue
    }
    jobs.push(task)
  }
  const limits = { slots: Math.max(agents, 1), overhead, budget }
  const optimization = scheduler === 'optimal' ? optimize(jobs, blocked, limits) :
    scheduler === 'horizon' ? horizon(jobs, blocked, limits) : undefined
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
      ...(reviewOf && {excludeActors: reviewAuthors(task,byId,authors)}),
      excludeActor: reviewOf ? history.get(reviewOf).actor : undefined,
      stop: 'Return evidence to the lead or report a blocker. Stop on scope change. No further delegation.'
    })
  }
  const mode = ready.length > 1 ? 'parallel' : ready[0]?.reviewOf ? 'independent-review' : 'serial'
  return { mode, ready, waiting, blocked, done, conflicts, spent, completionScope:'workflow-only',
    ...(optimization && { optimization }),
    complete: byId.size > 0 && done.length === byId.size && !conflicts.length }
}
