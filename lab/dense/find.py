"""Query an approved snapshot. Only local data, no execution or caching."""
import argparse
import json
import subprocess
import sys
import numpy as np
from benchmark import HERE, Encoder, views, normalize, rr

parser = argparse.ArgumentParser()
parser.add_argument('folder')
parser.add_argument('pack')
parser.add_argument('fingerprint')
parser.add_argument('--model', choices=['mini', 'e5small'], default='e5small')
args = parser.parse_args()
prompts = json.load(sys.stdin)
if not isinstance(prompts, list) or not 1 <= len(prompts) <= 256 or not all(
        isinstance(x, str) and x.strip() and len(x) <= 4096 for x in prompts):
    parser.error('Provide a JSON array of 1 to 256 short queries on stdin')
snapshot = json.loads(subprocess.check_output(
    ['node', HERE/'snapshot.mjs', args.pack, args.fingerprint], input=json.dumps(prompts).encode()))
docs = snapshot['docs']
sparse = np.asarray(snapshot['scores'])
model = Encoder(args.folder, args.model)
index = [list(views(doc)) for doc in docs]
offsets = np.cumsum([0]+[len(items) for items in index])[:-1]
vectors = model.encode([text for items in index for text in items])
best = np.maximum.reduceat(model.encode(prompts, query=True) @ vectors.T, offsets, axis=1)
combine = normalize if args.model == 'e5small' else rr
scores = combine(sparse) + combine(best)
results = []
for row, order in enumerate(np.argsort(-scores, kind='stable')[:, :6]):
    results.append([dict(path=docs[i]['path'], sha256=docs[i]['hash'],
                         sparse=float(sparse[row,i]), cosine=float(best[row,i]),
                         score=float(scores[row,i])) for i in order])
print(json.dumps(dict(revision=snapshot['revision'], model=args.model, suggestions=results), indent=2))
