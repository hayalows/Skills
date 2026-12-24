// Structured collective memory (Phase IV).
// Tiers by evidence type, not agent agreement. Agreement between agents that
// shared context counts once (correlated-error guard).

export const TIERS = { deterministic: 4, replicated: 3, single: 2, hypothesis: 1 };

export class AgoraMemory {
  constructor() { this.entries = []; this.byKey = new Map(); }
  add({ subject, value, tier, provenance = {}, sharedContextGroup = null }) {
    if (!Object.hasOwn(TIERS,tier)) throw new Error(`bad tier ${tier}`);
    const e = { subject, value: String(value), tier, provenance, sharedContextGroup, seq: this.entries.length, invalidated: false };
    this.entries.push(e);
    const key = `${subject}`;
    if (!this.byKey.has(key)) this.byKey.set(key, []);
    this.byKey.get(key).push(e);
    this.resolveContradictions(key);
    return e;
  }
  // Highest deterministic/replicated value wins; lower-tier conflicts are
  // marked invalidated, never silently merged. Multiple independent
  // (different sharedContextGroup) single-tier agreements can raise a claim
  // to replicated only via an explicit promote() call with provenance.
  resolveContradictions(subject) {
    const list = (this.byKey.get(subject) || []).filter(e => !e.invalidated);
    const values = new Set(list.map(e => e.value));
    if (values.size <= 1) { for(const e of list) e.contradictory=false;return; }
    const topTier = Math.max(...list.map(e => TIERS[e.tier]));
    const winners = list.filter(e => TIERS[e.tier] === topTier);
    const winValues = new Set(winners.map(e => e.value));
    if (winValues.size === 1) {
      for (const e of list) if (!winValues.has(e.value)) e.invalidated = true;
    }
    // Same top tier, different values: leave all active, flagged contradictory.
    for (const e of list) e.contradictory = winValues.size > 1 && values.size > 1;
  }
  promote(subject, value, provenance) {
    const list = (this.byKey.get(subject) || []).filter(e => !e.invalidated && e.value === String(value));
    // Missing provenance cannot manufacture independence. A repeated
    // claim from one agent or from unattributed sources counts once.
    const groups = new Set(list.map(e => e.sharedContextGroup ||
      (typeof e.provenance?.session === 'string' && e.provenance.session.trim() ? 'session:'+e.provenance.session : 'unknown')));
    groups.delete('unknown');
    if (groups.size >= 2 && list.every(e => TIERS[e.tier] >= TIERS.single)) {
      return this.add({ subject, value, tier: 'replicated', provenance });
    }
    return null;
  }
  contradictions() {
    return [...this.byKey.entries()]
      .filter(([, list]) => list.some(e => e.contradictory && !e.invalidated))
      .map(([subject]) => subject);
  }
  active(subject) { return (this.byKey.get(subject) || []).filter(e => !e.invalidated); }
  // Selective context: only active entries at tier >= minTier, newest winning value.
  contextFor(subjects, minTier = 'single') {
    const out = [];
    for (const s of subjects) {
      for (const e of this.active(s)) {
        if (TIERS[e.tier] >= TIERS[minTier]) out.push(`${s} = ${e.value} [${e.tier}; ${JSON.stringify(e.provenance)}]`);
      }
    }
    return out;
  }
}
