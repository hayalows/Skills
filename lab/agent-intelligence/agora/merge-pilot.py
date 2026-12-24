import os, re, json, sys
root = r'C:\Users\USER\AppData\Local\Temp\opencode\agent-agora-pilot'
def rd(d, f):
    p = os.path.join(root, d, f)
    return open(p, encoding='utf-8', errors='replace').read() if os.path.exists(p) else ''
def wr(d, f, c):
    open(os.path.join(root, d, f), 'w', encoding='utf-8', newline='\n').write(c)
def parts(d):
    return os.path.exists(os.path.join(root, d, 'part1.txt')) and os.path.exists(os.path.join(root, d, 'part2.txt'))

def merge_opt(d):
    spec = json.loads(rd(d, 'items.json'))
    names = {x['name'] for x in spec['items']}
    txt = rd(d, 'part2.txt')
    seg = txt.split('Total value')[0]
    sel = []
    for tok in re.findall(r'item\d+', seg):
        if tok in names and tok not in sel: sel.append(tok)
    wr(d, 'selected.json', json.dumps(sel))

def merge_sched(d):
    txt = rd(d, 'part2.txt')
    starts = {}
    for line in txt.splitlines():
        line = line.strip()
        if line.startswith('{'):
            try:
                o = json.loads(line)
                if 'id' in o and 'start' in o: starts[o['id']] = o['start']
                elif all(re.match(r'J\d+$', k) for k in o.keys()): starts.update(o)
            except Exception: pass
    wr(d, 'schedule.json', json.dumps(starts))

def merge_fin(d):
    txt = rd(d, 'part1.txt')
    totals = {}
    for m in re.finditer(r'^\d+\s+(ops|sales|rent|payroll|travel|legal)\s+\d{4}-\d\d-\d\d\s+units=(-?\d+)\s+fee_k=(\d+)\s+amount=(-?\d+)', txt, re.M):
        totals[m.group(1)] = totals.get(m.group(1), 0) + int(m.group(4))
    if len(totals) < 6:
        for m in re.finditer(r'^\d+,(ops|sales|rent|payroll|travel|legal),\d{4}-\d\d-\d\d,-?\d+,-?\d+,(-?\d+)', txt, re.M):
            totals[m.group(1)] = totals.get(m.group(1), 0) + int(m.group(2))
    if len(totals) < 6:
        try:
            o = json.loads(txt)
            rows = o.get('effective_rows') or []
            for r in rows:
                if 'account' in r and 'amount' in r: totals[r['account']] = totals.get(r['account'], 0) + r['amount']
        except Exception: pass
    queries = json.loads(rd(d, 'queries.json'))
    ans = [{'account': q['account'], 'total': totals.get(q['account'], 0)} for q in queries]
    wr(d, 'answer.json', json.dumps(ans))

def merge_recon(d):
    p1 = rd(d, 'part1.txt').replace('\ufeff', '')
    amap = {}
    for line in p1.splitlines():
        m = re.match(r'\s*(a\d+)\s*[:\-]\s*([a-z][a-z ]*?)(?:\s*\(|$)', line.strip().lower())
        if m: amap[m.group(2).strip()] = m.group(1).upper()
    if not amap:
        names = [l.strip().lower() for l in p1.splitlines() if l.strip()]
        amap = {n: f'A{i+1}' for i, n in enumerate(names)}
    p2 = rd(d, 'part2.txt')
    bmap = {}
    for line in p2.splitlines():
        cols = re.split(r'[\t,]', line)
        if len(cols) >= 3 and re.match(r'\s*B\d+\s*$', cols[0]):
            bmap.setdefault(cols[-1].strip().lower(), []).append(cols[0].strip().upper())
    from collections import Counter
    ca = Counter(amap.keys()); cb = Counter({k: len(v) for k, v in bmap.items()})
    pairs = [[amap[k], bmap[k][0]] for k in amap if k in bmap and ca[k] == 1 and cb[k] == 1]
    wr(d, 'matched.json', json.dumps(pairs))

def merge_team(d):
    if os.path.exists(os.path.join(root, d, 'teams.json')): return
    txt = rd(d, 'part2.txt')
    m = re.search(r'\[\[.*?\]\](?=\s*\n|\s*$)', txt, re.S)
    if m:
        try:
            teams = json.loads(m.group(0))
            wr(d, 'teams.json', json.dumps(teams)); return
        except Exception: pass
    # JSON lines of names fallback
    lines = [l.strip() for l in txt.splitlines() if l.strip()]
    teams = []
    for l in lines:
        names = re.findall(r'[A-Z][a-z]+', l)
        if len(names) == 4: teams.append(names)
        if len(teams) == 4: break
    wr(d, 'teams.json', json.dumps(teams))

def merge_recover(d):
    txt = rd(d, 'part2.txt')
    accounts = None
    for m in re.finditer(r'\{[^{}]*\}', txt):
        s = m.group(0)
        vals = dict(re.findall(r'(ops|sales|rent)["\']?\s*[:=]\s*(-?\d+)', s))
        if len(vals) == 3: accounts = {k: int(v) for k, v in vals.items()}
    if accounts is None:
        seg = txt[txt.lower().rfind('final'):] if 'final' in txt.lower() else txt
        vals = {}
        for k, v in re.findall(r'(ops|sales|rent)\s*[=:]\s*(-?\d+)', seg): vals[k] = int(v)
        accounts = vals
    p1 = rd(d, 'part1.txt')
    rm = re.search(r'rev(?:5|=|:)?\s*(\d)|ckpt-rev(\d+)', p1 + txt)
    rev = int(rm.group(1) or rm.group(2)) if rm else 5
    # order accounts ops,sales,rent
    ordered = {k: accounts[k] for k in ['ops', 'sales', 'rent'] if k in accounts}
    wr(d, 'recovered.json', json.dumps({'accounts': ordered, 'rev': rev}))

MERGE = {'F2-OPT-01': merge_opt, 'F2-SCHEDRC-01': merge_sched, 'F2-FIN2-01': merge_fin,
         'F2-RECON2-01': merge_recon, 'F2-TEAM-01': merge_team, 'F2-RECOVER-01': merge_recover}
for task, fn in MERGE.items():
    for cfg in sys.argv[1:] or ['C', 'F', 'G']:
        d = f'{task}-{cfg}'
        if parts(d):
            try:
                fn(d); print('merged', d)
            except Exception as e:
                print('MERGE FAIL', d, e)
