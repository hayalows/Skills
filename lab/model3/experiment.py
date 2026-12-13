"""Local family retrieval trial. CPU only. No saved parameters or dispatch."""
from pathlib import Path
from time import perf_counter
from hashlib import sha256
import json
import sys
import subprocess
import numpy as np
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

HERE = Path(__file__).resolve().parent


def catalog(prompts):
    return json.loads(subprocess.check_output(
        ['node', HERE / 'catalog.mjs'], input=json.dumps(prompts).encode()))


DATA = catalog([])
FAMILIES = [c[0] for c in DATA['cards']]
LEXICON = json.loads((HERE / 'lexicon.json').read_text())
assert set(FAMILIES) == set(LEXICON)
DEV = DATA['dev']
PROMPTS = [d['prompt'] for d in DEV]


def encode(rows):
    return np.array([[f in r for f in FAMILIES] for r in rows], dtype=bool)


GOLD = encode([d['labels'] for d in DEV])
DOCS = [[c[k] for c in DATA['cards']] for k in (1, 2, 3)]
DOCS.append([LEXICON[f] for f in FAMILIES])
VECTORS = [
    HashingVectorizer(n_features=2**18, alternate_sign=False, strip_accents='unicode',
                      binary=True, **params)
    for params in [dict(stop_words='english'), dict(analyzer='char_wb', ngram_range=(3, 5))]
]


def features(queries, train, self_exclude=False):
    # Hashing has no fit phase. Each witness must be a different prompt.
    signals = []
    for vec in VECTORS:
        q = vec.transform(queries)
        sim = (q @ vec.transform([PROMPTS[i] for i in train]).T).toarray()
        if self_exclude:
            np.fill_diagonal(sim, 0)
        for docs in DOCS:
            signals.append((q @ vec.transform(docs).T).toarray())
        hits = [sim[:, label] for label in GOLD[train].T]
        signals.append(np.column_stack([x.max(axis=1) for x in hits]))
        signals.append(np.column_stack([x.mean(axis=1) for x in hits]))
        direct = sim[:, ~GOLD[train].any(axis=1)].max(axis=1)
        signals.append(np.broadcast_to(direct[:, None], signals[0].shape))
    x = np.stack(signals, axis=-1)
    return np.concatenate([x, x - x.max(axis=1, keepdims=True)], axis=-1)


def score(y, guesses):
    exact = (guesses == y).all(axis=1)
    tp = int((guesses & y).sum())
    return dict(exact=int(exact.sum()), f1=round(2 * tp / max(1, int(guesses.sum()+y.sum())), 4),
                fp=int((guesses & ~y).sum()), fn=int((~guesses & y).sum()),
                direct_errors=int((~exact & ~y.any(axis=1)).sum()),
                assurance_missed=int((~guesses & y)[:, FAMILIES.index('assurance')].sum()))


def fit(train):
    x = features([PROMPTS[i] for i in train], train, True)
    y = GOLD[train].ravel()
    # Same label-independent pair ranker for all candidate families.
    no_aliases = np.tile([True, True, False, False, True, True, True], 4)
    models = {}
    for name, clf in [
        ('plain', LogisticRegression(C=.1)),
        ('linear', LogisticRegression(C=.1)),
        ('forest', ExtraTreesClassifier(n_estimators=192, min_samples_leaf=3, random_state=997)),
        ('network', MLPClassifier(hidden_layer_sizes=(64, 24), activation='tanh',
                                  max_iter=300, alpha=1., random_state=997, solver='lbfgs'))
    ]:
        col = no_aliases if name == 'plain' else slice(None)
        models[name] = (col, make_pipeline(StandardScaler(), clf).fit(
            x.reshape(len(y), -1)[:, col], y))

    def infer(queries):
        x = features(queries, train)
        scores = {'lexical': x[:, :, [0, 1, 2, 3, 4, 7, 8, 9, 10, 11]].mean(axis=-1)}
        for name, (col, model) in models.items():
            scores[name] = model.predict_proba(
                x.reshape(-1, x.shape[-1])[:, col])[:, 1].reshape(x.shape[:2])
        scores['committee'] = np.mean([scores[k] for k in ('forest','network','linear')], axis=0)
        return scores

    return infer


def tune():
    out = {}
    ids = np.arange(len(DEV))
    for fold in range(5):
        mask = ids % 5 == fold
        models = fit(ids[~mask])
        for name, val in models([PROMPTS[i] for i in ids[mask]]).items():
            out.setdefault(name, np.zeros_like(GOLD, dtype=float))[mask] = val
    tuned = {}
    for name, val in out.items():
        choices = [(score(GOLD, val >= t), float(t)) for t in np.arange(1, 200)/200]
        tuned[name] = max(choices, key=lambda r: (r[0]['f1'], r[0]['exact'], r[1]))
    return tuned


def assess(path, tuned, infer, seen):
    raw = path.read_bytes()
    digest = sha256(raw).hexdigest()
    if path.parent.name == 'bench':
        if digest+'  '+path.name not in (path.parent/'frozen.sha256').read_text().splitlines():
            raise ValueError('Unrecognised evaluation data')
    labels, queries = zip(*(line.split('\t') for line in raw.decode().strip().splitlines()))
    for q in queries:
        if not q.strip() or q.casefold() in seen:
            raise ValueError('Empty or duplicate query')
        seen.add(q.casefold())
    y = encode([[] if s == '-' else s.split(',') for s in labels])
    assert y.sum() == sum(len(s.split(',')) for s in labels if s != '-')
    rules = encode(catalog(queries)['hints'])
    start = perf_counter()
    val = infer(queries)
    ms = (perf_counter()-start)*1000/len(queries)
    guesses = {'rules':rules, **{k:v >= tuned[k][1] for k,v in val.items()}}
    guesses['fallback'] = np.where(rules.any(axis=1, keepdims=True), rules, guesses['committee'])
    guesses['consensus'] = rules | (guesses['network'] & guesses['linear'] & guesses['forest'])
    print(path.parent.name, path.name, len(queries), digest, round(ms, 3), 'ms/item')
    for k, g in guesses.items():
        print(k, score(y, g))
        if '--errors' in sys.argv:
            print('missed exact', (1 + np.where((y != g).any(axis=1))[0]).tolist())


if __name__ == '__main__':
    start = perf_counter()
    settings = tune()
    print('development', settings)
    print('tuning seconds', round(perf_counter() - start, 3))
    start = perf_counter()
    predict = fit(np.arange(len(DEV)))
    print('refit seconds', round(perf_counter() - start, 3))
    seen = {p.casefold() for p in PROMPTS}
    if '--evaluate' in sys.argv:
        for split in ['bench/held.tsv', 'bench/transfer.tsv', 'family3/transfer.tsv']:
            assess(HERE.parent / split, settings, predict, seen)
