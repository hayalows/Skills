"""Frozen CPU encoder plus supervised output-level readout. No disk weights."""
import argparse
import json
import time
import resource
from pathlib import Path
import numpy as np
from encoder import Encoder

BASE = Path(__file__).parent


def load(name):
    return json.loads((BASE / (name + '.json')).read_text())


class Readout:
    def __init__(self, encoder, train):
        self.encoder = encoder
        self.labels = sorted({g for r in train for g in r['goals']}) + ['none']
        self.y = np.array([[g in (r['goals'] or ['none']) for g in self.labels]
                           for r in train], dtype=float)
        z = encoder.encode([r['query'] for r in train], query=True)
        self.center = z.mean(0)
        self.x = self.normalize(z)
        self.kernel = self.x @ self.x.T
        self.alpha = np.linalg.solve(self.kernel + 0.3*np.eye(len(z)), self.y)
        self.head = self.x.T @ self.alpha

    def normalize(self, z):
        v = z - self.center
        return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-8)

    def predict(self, prompts):
        z = self.normalize(self.encoder.encode(prompts, query=True))
        sim = z @ self.x.T
        nearest = np.stack([sim[:, mask.astype(bool)].max(1) for mask in self.y.T], axis=1)
        centroid = sim @ self.y / self.y.sum(0)
        return dict(nearest=nearest, centroid=centroid, ridge=z @ self.head)


def ranking(scores, names):
    order = np.argsort(-scores)
    if names[order[0]] == 'none' or scores[order[0]] <= 0:
        return []
    return [names[i] for i in order if names[i] != 'none' and scores[i] > 0][:3]


def evaluate(data, rankings):
    hits = [next((i+1 for i,g in enumerate(row) if g in case['goals']), 0)
            if case['goals'] else None for case,row in zip(data, rankings)]
    return dict(first=hits.count(1), any=sum(bool(r) for r in hits),
                covered=sum(len(d['goals'])>1 and set(d['goals'])<=set(row)
                            for d,row in zip(data,rankings)),
                unnecessary=sum(not d['goals'] and bool(row) for d,row in zip(data,rankings)),
                ranks=hits)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('folder')
    p.add_argument('model', choices=['mini','e5small'])
    p.add_argument('--query')
    p.add_argument('--replica',action='store_true')
    a = p.parse_args()
    train = load('teach')
    start = time.perf_counter()
    model = Readout(Encoder(a.folder, a.model), train)
    fitted = time.perf_counter()
    if a.query:
        scores = model.predict([a.query])['ridge'][0]
        print(json.dumps(dict(suggestions=ranking(scores,model.labels), authority='advisory only')))
        return
    seen = {r['query'].strip().lower() for r in train}
    exam = [r for r in load('replica' if a.replica else 'exam') if r['query'].strip().lower() not in seen]
    scores = model.predict([r['query'] for r in exam])
    print(a.model, 'fit seconds', fitted-start, 'ms/query', (time.perf_counter()-fitted)*1000/len(exam),
          'peak KiB',resource.getrusage(resource.RUSAGE_SELF).ru_maxrss, 'readout',model.head.shape)
    for key, table in scores.items():
        print(key, json.dumps(evaluate(exam,[ranking(row,model.labels) for row in table])))


if __name__ == '__main__':
    main()
