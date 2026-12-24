// Append-only agent execution ledger (Phase IV). One JSON object per line.
import fs from 'node:fs';

export function appendLedger(path, entry) {
  const rec = { ts: new Date().toISOString(), ...entry };
  fs.appendFileSync(path, JSON.stringify(rec) + '\n');
  return rec;
}

export function readLedger(path) {
  if (!fs.existsSync(path)) return [];
  return fs.readFileSync(path, 'utf8').split(/\r?\n/).filter(Boolean).map(l => JSON.parse(l));
}

export function ledgerStats(path) {
  const rows = readLedger(path);
  const byConfig = Object.create(null);
  for (const r of rows) {
    byConfig[r.config] ||= { sessions: 0, costUsd: 0, runs: new Set() };
    byConfig[r.config].sessions++;
    byConfig[r.config].runs.add(r.task);
    if (typeof r.costUsd === 'number' && Number.isFinite(r.costUsd) && r.costUsd >= 0) byConfig[r.config].costUsd += r.costUsd;
  }
  const out = Object.create(null);
  for (const [k, v] of Object.entries(byConfig)) out[k] = { sessions: v.sessions, tasks: [...v.runs].sort(), costUsd: +v.costUsd.toFixed(6) };
  return out;
}
