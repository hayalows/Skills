"""Offline CPU retrieval comparison. Python 3.12 on Linux, Node 22 or newer."""
from pathlib import Path
import argparse
import hashlib
import json
import resource
import subprocess
import tempfile
from time import perf_counter
import numpy as np
from sklearn.linear_model import LogisticRegression
from encoder import Encoder, PINS

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASELINE = '19680ab4212fd445191fb360986e4b52d3577312'


def fetch(folder, name):
    repo, rev, net, digest, tok, vocab = PINS[name]
    for file, checksum in [(net, digest), (tok, vocab)]:
        path = folder / name / Path(file).name
        if path.exists():
            raise FileExistsError(path)
        path.parent.mkdir(exist_ok=True, parents=True)
        with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
            output = Path(tmp) / 'download'
            subprocess.run(['curl', '--proto', '=https', '-fsSL', '--max-time', '300',
                            f'https://huggingface.co/{repo}/resolve/{rev}/{file}', '-o', output], check=True)
            with output.open('rb') as f:
                if hashlib.file_digest(f, 'sha256').hexdigest() != checksum:
                    raise ValueError('Wrong artifact digest')
            output.rename(path)


def baseline(prompts):
    with tempfile.TemporaryDirectory() as tmp:
        repo = Path(tmp) / 'source'
        subprocess.run(['git', 'clone', '-q', '--shared', '--no-checkout', str(ROOT), repo], check=True)
        subprocess.run(['git', 'checkout', '-q', '--detach', BASELINE], cwd=repo, check=True)
        subprocess.check_output(['node', 'lab/install.mjs', tmp], cwd=repo)
        return json.loads(subprocess.check_output(['node', HERE / 'control.mjs', Path(tmp) / 'master-craft'],
                                                  input=json.dumps(prompts).encode()))


def views(doc):
    heading = doc['title'] + '. '
    body = doc['body'].split()
    yield heading + (doc['headings'] or ' '.join(body[:60]))
    # Cap long files to keep CPU and storage bounded. Include tail sections.
    for start in sorted(set(np.linspace(0, max(0, len(body)-100), min(4, (len(body)+99)//100), dtype=int))):
        yield heading + ' '.join(body[start:start+100])


def normalize(x):
    return (x-x.mean(axis=1, keepdims=True)) / np.maximum(x.std(axis=1, keepdims=True), 1e-8)


def rr(x):
    return 1/(10+np.argsort(np.argsort(-x, kind='stable'), kind='stable'))


def metrics(scores, gold, rows, ref=None):
    ordered = np.argsort(-scores, kind='stable')[:, :6]
    hit = np.take_along_axis(gold, ordered, axis=1)
    top = hit.any(axis=1)
    rank = np.where(top, np.argmax(hit, axis=1)+1, 0)
    result = dict(first=int(hit[:, 0].sum()), six=int(top.sum()), n=len(hit),
                  mrr6=round(float(np.mean(top/np.maximum(1, rank))), 4), ranks=rank.tolist())
    if ref is not None:
        control = np.asarray(ref['ranks'])>0
        result.update(gain=int((top & ~control).sum()), loss=int((~top & control).sum()))
    groups = sorted(set(row['category'] for row in rows))
    result['groups'] = {key: [int(top[mask].sum()), sum(mask)] for key in groups
                        if (mask := [row['category']==key for row in rows])}
    return result


def summarize(times):
    return [round(float(t), 3) for t in np.percentile(times, [50,95])]


def run(name, folder, split):
    raw = (ROOT/'lab/transfer3/queries.json').read_bytes()
    if hashlib.sha256(raw).hexdigest() != '15b9d2a76b72f393d1b49a10719bd87c384b905c3fc0e348ede9ba86a11f33a1':
        raise ValueError('Unexpected development set')
    rows = json.loads(raw)
    n = len(rows)
    if split == 'held':
        raw = (ROOT/'lab/frontier/held.json').read_bytes()
        rows.extend(json.loads(raw))
    prompts = [r['query'] for r in rows]
    if len(set(prompts)) != len(rows):
        raise ValueError('Duplicate query')
    data = baseline(prompts)
    docs, sparse = data['docs'], np.asarray(data['scores'])
    paths = {d['path'] for d in docs}
    gold = np.array([[d['path'] in r['paths'] for d in docs] for r in rows])
    if any(not paths.intersection(r['paths']) for r in rows):
        raise ValueError('Unreachable positive')
    sanity = metrics(sparse[:n], gold[:n], rows[:n])
    if (sanity['first'],sanity['six']) != (30,56):
        raise ValueError('Control drift')
    start = perf_counter()
    model = Encoder(folder, name)
    load = perf_counter()-start
    index = [list(views(d)) for d in docs]
    offsets = np.cumsum([0]+[len(samples) for samples in index])[:-1]
    start = perf_counter()
    passages = model.encode([text for samples in index for text in samples])
    build = perf_counter()-start
    queries, times = [], []
    for q in prompts:
        t = perf_counter()
        queries.append(model.encode([q], query=True)[0] @ passages.T)
        times.append(1000*(perf_counter()-t))
    dense = np.array(queries)
    card = dense[:,offsets]
    best = np.maximum.reduceat(dense,offsets,axis=1)
    z = normalize(sparse)+normalize(best)
    methods = dict(sparse=sparse, headings=card, dense=best, reciprocal=rr(sparse)+rr(best), standardized=z)
    evaluation = slice(None,n) if split=='dev' else slice(n,None)
    train_ms = None
    if split=='held':
        # Pairwise inputs have no path ID and can transfer to unseen documents.
        features = np.stack([f(a) for a in (sparse, best, card) for f in (normalize, rr)], axis=-1)
        train = features[:n].reshape(-1,6)
        t = perf_counter()
        learner = LogisticRegression(C=1, class_weight='balanced', max_iter=500)
        learner.fit(train,gold[:n].ravel())
        train_ms = round(1000*(perf_counter()-t),3)
        methods['learned'] = learner.decision_function(features.reshape(-1,6)).reshape(gold.shape)
    scores = {}
    for key, values in methods.items():
        scores[key] = metrics(values[evaluation],gold[evaluation],rows[evaluation],scores.get('sparse'))
    return dict(model=name, split=split, query_sha256=hashlib.sha256(raw).hexdigest(),
                docs=len(docs), vectors=len(passages), bytes=passages.nbytes,
                sparse_build_ms=round(data['build_ms'],3), sparse_ms=summarize(data['times'][evaluation]),
                load_ms=round(load*1000,3), dense_build_s=round(build,3), training_ms=train_ms,
                query_ms=summarize(times[evaluation]), python_peak_kib=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
                scores=scores)


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('folder', type=Path)
    parser.add_argument('model', choices=PINS)
    parser.add_argument('action', choices=['fetch','dev','held'])
    args = parser.parse_args()
    if args.action=='fetch':
        fetch(args.folder,args.model)
    else:
        print(json.dumps(run(args.model,args.folder,args.action), indent=2))
