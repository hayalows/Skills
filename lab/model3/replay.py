"""Post-hoc diagnostic. Keep the original predictions and cutoffs intact."""
import re
from scipy.stats import binomtest
from experiment import HERE, DEV, np, sha256, catalog, encode, fit, score, tune

if __name__ == '__main__':
    cutoffs = tune()
    infer = fit(np.arange(len(DEV)))
    for path, digest in [
        ('bench/held.tsv', 'a58407b7601ce5612b7068186ffb7d746ea0e35d66b67be9a10e4dc942565a8f'),
        ('bench/transfer.tsv', 'be932ed500b99c9213205f0d169d9d822630a433bcb362d011a177db9228a277'),
        ('family3/transfer.tsv', 'f13f05a080c8cf79c11e1dd742a339208e0af75de36bd556b150f23e7e0c624c')
    ]:
        raw = (HERE.parent / path).read_bytes()
        if sha256(raw).hexdigest() != digest:
            raise ValueError('Replay data changed')
        labels, prompts = zip(*(s.split('\t') for s in raw.decode().strip().splitlines()))
        y = encode([s.split(',') for s in labels])
        rules = encode(catalog(prompts)['hints'])
        for variant, qs in [
            ('original', prompts),
            ('remove quotes', [re.sub('[“"][^”"]*[”"]', ' ', q) for q in prompts])
        ]:
            scores = infer(qs)
            hybrid = rules | np.logical_and.reduce([
                scores[k] >= cutoffs[k][1] for k in ('network', 'forest', 'linear')])
            hits, reference = (hybrid == y).all(axis=1), (rules == y).all(axis=1)
            wins = int((hits & ~reference).sum())
            losses = int((~hits & reference).sum())
            p = binomtest(wins, wins+losses).pvalue if wins+losses else 1.
            print(path, variant, score(y, hybrid), 'wins', wins, 'losses', losses, 'p', p)
