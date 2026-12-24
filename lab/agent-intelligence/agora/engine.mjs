// AGORA orchestration engine (Phase IV).
// Dependency graph + cost-aware (value-of-information) allocation policy.
// Pure functions over explicit signals; no model self-reported confidence.

export const NODE_TYPES = ['objective', 'subproblem', 'hypothesis', 'evidence',
  'constraint', 'implementation', 'experiment', 'verification', 'contradiction',
  'failed_approach', 'repair', 'deliverable'];

export class AgoraGraph {
  constructor() { this.nodes = new Map(); this.edges = []; }
  addNode(id, type, label = '') {
    if (!NODE_TYPES.includes(type)) throw new Error(`bad node type ${type}`);
    this.nodes.set(id, { id, type, label, state: 'pending' });
    return this;
  }
  addEdge(from, to, kind = 'depends') { this.edges.push({ from, to, kind }); return this; }
  setState(id, state) { const n = this.nodes.get(id); if (n) n.state = state; return this; }
  depsOf(id) { return this.edges.filter(e => e.to === id && e.kind === 'depends').map(e => e.from); }
  ready() {
    return [...this.nodes.values()].filter(n => n.state === 'pending'
      && this.depsOf(n.id).every(d => this.nodes.get(d)?.state === 'done'));
  }
  criticalPath() {
    const memo = new Map(), active = new Set();
    const len = id => {
      if (memo.has(id)) return memo.get(id);
      if (!this.nodes.has(id) || active.has(id)) throw Error('Unknown or cyclic dependency: '+id);
      active.add(id);
      const ds = this.depsOf(id);
      const n = 1 + (ds.length ? Math.max(...ds.map(len)) : 0);
      active.delete(id); memo.set(id,n); return n;
    };
    return this.nodes.size ? Math.max(...[...this.nodes.keys()].map(len)) : 0;
  }
  // Evolve: mark done nodes, surface contradictions between evidence nodes
  // asserting different values for the same subject (stored in node.label
  // as "subject=value").
  contradictions() {
    const bySubject = new Map();
    for (const n of this.nodes.values()) {
      if (n.type !== 'evidence') continue;
      const m = /^([^=]+)=(.+)$/.exec(n.label);
      if (!m) continue;
      const [, subj, val] = m;
      if (!bySubject.has(subj)) bySubject.set(subj, new Set());
      bySubject.get(subj).add(val.trim());
    }
    return [...bySubject.entries()].filter(([, v]) => v.size > 1)
      .map(([subject, values]) => ({ subject, values: [...values] }));
  }
}

// Allocation signals (all observable, none model-reported):
// failedTests: count of failing deterministic checks on current artifact
// disagreement: number of independent agents disagreeing on the answer
// unresolved: count of unresolved constraints/contradictions
// histSuccess: historical success rate of the family strategy in [0,1] or null
// verified: whether an independent deterministic/expert check already passed
// complexity: 0..1 (dependency depth + constraint density, computed by graph)
// budgetLeft: remaining budget units; costPerAgent: units per extra agent
// value: utility of solving the task (default 1)
export function marginalBenefit(s) {
  const {
    failedTests = 0, disagreement = 0, unresolved = 0,
    histSuccess = null, verified = false, complexity = 0.5,
    costPerAgent = 0.02, value = 1,
  } = s;
  // P(extra agent changes outcome): it helps when current artifact is wrong,
  // which observable signals estimate. Base error rate rises with complexity.
  let pWrong = 0.05 + 0.45 * complexity;
  if (verified) pWrong *= 0.15;              // independent check already passed
  pWrong += Math.min(0.3, failedTests * 0.15);
  pWrong += Math.min(0.25, disagreement * 0.1);
  pWrong += Math.min(0.2, unresolved * 0.05);
  pWrong = Math.min(0.95, pWrong);
  // P(extra agent fixes it | wrong): independent attempt fixes only if errors
  // are not perfectly correlated; historical rate calibrates when available.
  const pFix = histSuccess !== null ? Math.max(0.05, histSuccess) : 0.35;
  const expectedGain = pWrong * pFix * value;
  return { pWrong, pFix, expectedGain, net: expectedGain - costPerAgent };
}

// Decide the next allocation step. Returns roles to spawn now.
export function decideAllocation(s) {
  const { budgetLeft = 1, costPerAgent = 0.02 } = s;
  const mb = marginalBenefit(s);
  const roles = [];
  if (s.verified) return { roles: [], stop: true, reason: 'already verified', ...mb };
  if (budgetLeft < costPerAgent) return { roles: [], stop: true, reason: 'budget exhausted', ...mb };
  if (s.failedTests > 0) roles.push('repair');
  if (s.disagreement > 0 && roles.length === 0) roles.push('independent-attempt');
  if (s.unresolved > 0 && roles.length === 0) roles.push('evidence-specialist');
  if (roles.length === 0 && mb.net > 0) roles.push('verifier');
  if (roles.length === 0) return { roles: [], stop: true, reason: 'marginal benefit not worth cost', ...mb };
  return { roles, stop: false, reason: 'positive expected marginal benefit', ...mb };
}

// Competing named policies (same information, different rules).
export const POLICIES = {
  fixedHierarchy(s) {
    return { roles: ['lead', 'worker', 'worker', 'verifier'], stop: false, reason: 'fixed team', ...marginalBenefit(s) };
  },
  criticalPathFirst(graph, s) {
    const ready = graph.ready();
    const roles = ready.length > 1 ? ready.slice(0, 4).map(n => `worker:${n.id}`) : ['worker'];
    return { roles, stop: false, reason: `${ready.length} ready nodes on dependency frontier`, ...marginalBenefit(s) };
  },
  competingTeams(s) {
    return { roles: ['team-a', 'team-b', 'adjudicator'], stop: false, reason: 'two independent teams + adjudication', ...marginalBenefit(s) };
  },
  voiGated(s) { return decideAllocation(s); },
};

// Deterministic critical-frontier ordering. Preference for ready criteria
// that unlock a longer remaining chain, then more distinct unresolved
// descendants. No invented probability or claimed empirical speed gain.
export function rankReadyCriteria(criteria, nodes = {}) {
  const byId=new Map(criteria.map(c=>[c.id,c]));
  if(byId.size!==criteria.length) throw Error('Duplicate criterion IDs');
  const next=new Map(criteria.map(c=>[c.id,[]]));
  for(const c of criteria) for(const d of c.dependsOn||[]) {
    if(!next.has(d)) throw Error('Unknown dependency: '+d);
    next.get(d).push(c.id);
  }
  const memo=new Map(), active=new Set();
  function visit(id) {
    if(memo.has(id)) return memo.get(id);
    if(active.has(id)) throw Error('Cyclic dependency: '+id);
    active.add(id);
    const descendants=new Set(); let depth=0;
    for(const child of next.get(id)) {
      if(nodes[child]?.state==='done') continue;
      const x=visit(child); descendants.add(child);
      for(const d of x.descendants) descendants.add(d);
      depth=Math.max(depth,1+x.depth);
    }
    active.delete(id);
    const result={depth,descendants};memo.set(id,result);return result;
  }
  for(const c of criteria) visit(c.id);
  return criteria.filter(c=>nodes[c.id]?.state!=='done' &&
    (c.dependsOn||[]).every(d=>nodes[d]?.state==='done'))
    .map(c=>({criterion:c,depth:memo.get(c.id).depth,unlocks:memo.get(c.id).descendants.size}))
    .sort((a,b)=>b.depth-a.depth||b.unlocks-a.unlocks||String(a.criterion.id).localeCompare(String(b.criterion.id)))
    .map(x=>x.criterion);
}
