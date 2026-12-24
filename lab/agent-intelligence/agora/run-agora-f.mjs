// Config F execution record: engine allocation decisions per pilot task.
import { AgoraGraph, decideAllocation } from './engine.mjs';
import { appendLedger, ledgerStats } from './ledger.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ledgerPath = path.join(here, 'ledger.jsonl');
const tasks = ['F2-OPT-01', 'F2-SCHEDRC-01', 'F2-FIN2-01', 'F2-RECON2-01', 'F2-TEAM-01', 'F2-RECOVER-01'];
for (const t of tasks) {
  const g = new AgoraGraph();
  g.addNode('objective', 'objective', t)
    .addNode('analysis', 'evidence').addNode('solution', 'implementation')
    .addNode('merge', 'deliverable');
  g.addEdge('objective', 'analysis').addEdge('objective', 'solution').addEdge('analysis', 'merge').addEdge('solution', 'merge');
  const ready = g.ready().map(n => n.id);
  const d = decideAllocation({ complexity: 0.7, failedTests: 0, disagreement: 0, unresolved: 1, budgetLeft: 1, costPerAgent: 0.02 });
  appendLedger(ledgerPath, {
    config: 'F', task: t, generation: 1, graphReady: ready,
    criticalPath: g.criticalPath(), roles: d.roles, stop: d.stop,
    expectedGain: +d.expectedGain.toFixed(4), reason: d.reason,
  });
  console.log(t, 'ready=', ready.join(','), 'cp=', g.criticalPath(), 'roles=', d.roles.join(','), 'gain=', d.expectedGain.toFixed(3));
}
console.log(JSON.stringify(ledgerStats(ledgerPath), null, 1));
