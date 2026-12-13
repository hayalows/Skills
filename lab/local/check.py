"""Compare retrieval on the historical public holdout. No training or downloads."""
import json
from pathlib import Path
import subprocess
import sys
import time

here = Path(__file__).resolve().parent
root = Path(sys.argv[1])
receipt = json.loads((root/'receipt.json').read_bytes())
rows = json.loads((here.parent/'frontier/held.json').read_bytes())
for extra in ([], [receipt['index']]):
    start = time.perf_counter()
    output = subprocess.check_output(
        ['node', here/'run.mjs', root, receipt['pin'], '--bench', *extra],
        input=json.dumps([r['query'] for r in rows]).encode())
    results = json.loads(output)
    elapsed = time.perf_counter()-start
    ranks = []
    for row, result in zip(rows, results, strict=True):
        if result['degraded'] or result['revision'] != receipt['revision']:
            raise RuntimeError('Wrong engine or revision')
        ranks.append(next((i+1 for i, path in enumerate(result['suggestions'])
                           if path.removeprefix('library/') in row['paths']), 0))
    print(results[0]['mode'], len(rows), 'first', ranks.count(1), 'six',
          sum(r > 0 for r in ranks), 'seconds', round(elapsed, 3))
