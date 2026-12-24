import { readFileSync, writeFileSync } from 'node:fs';

const metricNames = ['paid', 'refunded', 'net', 'issued', 'revoked', 'arrived', 'held'];
const zeroes = () => Object.fromEntries(metricNames.map(k => [k, 0]));
const scope = r => r.event + '/' + r.mode;

function reconcile({ asOf, inventory, records }) {
  const groups = new Map();
  for (const r of inventory) {
    const k = scope(r);
    if (!groups.has(k)) groups.set(k, { orders: new Map(), tickets: new Map(), tiers: Object.create(null) });
    groups.get(k).tiers[r.tier] = { ...zeroes(), available: r.capacity };
  }

  // Collect facts first: scans, captures, and even refunds may precede their order.
  const seen = new Set();
  for (const r of records) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const g = groups.get(scope(r));
    if (!g.orders.has(r.order)) g.orders.set(r.order, { paid: 0, refunded: 0, captured: false, failed: false });
    const o = g.orders.get(r.order);
    switch (r.kind) {
      case 'order': o.fact = r; break;
      case 'failure': o.failed = true; break;
      case 'capture': o.captured = true; o.paid += r.amount; break;
      case 'refund': o.refunded += r.amount; break;
      case 'issue':
      case 'revoke':
      case 'entry': {
        if (!g.tickets.has(r.ticket)) g.tickets.set(r.ticket, {});
        const t = g.tickets.get(r.ticket);
        t[r.kind] = true;
        if (r.kind === 'issue') t.order = r.order;
        break;
      }
      default: throw new Error('Unknown kind: ' + r.kind);
    }
  }

  const result = Object.create(null);
  for (const [key, g] of groups) {
    for (const o of g.orders.values()) {
      const tier = g.tiers[o.fact.tier];
      tier.paid += o.paid;
      tier.refunded += o.refunded;
      if (!o.captured && !o.failed && o.fact.expiresAt > asOf) tier.held += o.fact.qty;
    }
    for (const t of g.tickets.values()) {
      if (!t.issue) continue;
      const tier = g.tiers[g.orders.get(t.order).fact.tier];
      tier.issued++;
      if (t.revoke) tier.revoked++;
      else if (t.entry) tier.arrived++;
    }
    const totals = zeroes();
    for (const tier of Object.values(g.tiers)) {
      tier.net = tier.paid - tier.refunded;
      tier.available += tier.revoked - tier.issued - tier.held;
      for (const m of metricNames) totals[m] += tier[m];
    }
    result[key] = { ...totals, tiers: g.tiers };
  }
  return result;
}

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: node solve.mjs <inputfile> <outputfile>');
writeFileSync(output, JSON.stringify(reconcile(JSON.parse(readFileSync(input, 'utf8'))), null, 2) + '\n');
