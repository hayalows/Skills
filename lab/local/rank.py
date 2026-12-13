"""Local-only index. The query arrives on stdin and is never cached."""
import hashlib
import json
from pathlib import Path
import sys
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'dense'))
from encoder import Encoder


def views(doc):
    heading = doc['title'] + '. '
    body = doc['body'].split()
    yield heading + (doc['headings'] or ' '.join(body[:60]))
    # Cap long files to keep CPU and storage bounded. Include tail sections.
    for start in sorted(set(np.linspace(0, max(0, len(body)-100), min(4, (len(body)+99)//100), dtype=int))):
        yield heading + ' '.join(body[start:start+100])


def rr(x):
    return 1/(10+np.argsort(np.argsort(-x, kind='stable'), kind='stable'))


root = Path(sys.argv[1])
data = json.load(sys.stdin.buffer)
model = Encoder(root, 'mini')
groups = [list(views(doc)) for doc in data['docs']]
counts = [len(group) for group in groups]
prefix = ('mini-v1:' + data['pin'] + ':').encode()
path = root / 'index.f32'
if data['build']:
    raw = model.encode([s for group in groups for s in group]).astype('<f4').tobytes()
    with path.open('xb') as f:
        f.write(raw)
    print(json.dumps(hashlib.sha256(prefix + raw).hexdigest()))
else:
    size = sum(counts)*384*4
    with path.open('rb') as f:
        raw = f.read(size+1)
    if len(raw) != size or hashlib.sha256(prefix + raw).hexdigest() != data['index']:
        raise ValueError('Stale or damaged index')
    vectors = np.frombuffer(raw, dtype='<f4').reshape(-1, 384)
    offsets = np.cumsum([0]+counts[:-1])
    sims = np.maximum.reduceat(model.encode(data['queries'], query=True) @ vectors.T, offsets, axis=1)
    sparse = np.asarray(data['scores'])
    scores = (sparse > 0) * rr(sparse) + rr(sims)
    print(json.dumps(np.argsort(-scores, kind='stable')[:, :6].tolist()))
