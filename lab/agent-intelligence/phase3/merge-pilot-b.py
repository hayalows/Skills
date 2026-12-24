import os, re, json
root = r'C:\Users\USER\AppData\Local\Temp\opencode\agent-v2pilot'
def rd(d,f):
    p=os.path.join(root,d,f)
    return open(p,encoding='utf-8',errors='replace').read() if os.path.exists(p) else ''
def wr(d,f,content):
    open(os.path.join(root,d,f),'w',encoding='utf-8',newline='\n').write(content)
# DBG2 / DEBUG: part2 is code
for d in ['V2-DBG2-03-B','H-DEBUG-08-B']:
    wr(d,'fixed.py', rd(d,'part2.txt'))
# SCHED: schedule sequential by part1 topo order from fixtures
d='V2-SCHED-03-B'; jobs=json.load(open(os.path.join(root,d,'jobs.json')))
order=[l.strip() for l in rd(d,'part1.txt').splitlines() if l.strip()]
by={j['id']:j for j in jobs}; starts={}; t=0
for jid in order:
    starts[jid]=t; t+=by[jid]['dur']
wr(d,'schedule.json', json.dumps(starts))
# FIN: part1 thousands -> dollars x1000
d='V2-FIN-03-B'; txt=rd(d,'part1.txt'); out={}
for m in re.finditer(r'(ops|sales|rent|payroll)\D{0,20}(-?\d+)', txt):
    out[m.group(1)]=int(m.group(2))*1000
wr(d,'answer.json', json.dumps(out))
# RECON: match part1/part2 normalized
d='V2-RECON-03-B'
def parse(p):
    m={}
    for line in rd(d,p).splitlines():
        if '\t' in line:
            a,b=line.split('\t',1); m[b.strip()]=a.strip()
    return m
A=parse('part1.txt'); B=parse('part2.txt')
pairs=[[A[k],B[k]] for k in A if k in B]
# exactly-once: parts have unique ids per line but duplicates in B csv -> normalized may repeat; dict keeps last. Dedup check: count names
from collections import Counter
ca=Counter(); cb=Counter()
for line in rd(d,'part1.txt').splitlines():
    if '\t' in line: ca[line.split('\t',1)[1].strip()]+=1
for line in rd(d,'part2.txt').splitlines():
    if '\t' in line: cb[line.split('\t',1)[1].strip()]+=1
pairs=[[A[k],B[k]] for k in A if k in B and ca[k]==1 and cb[k]==1]
wr(d,'matched.json', json.dumps(pairs))
# OPT: part2 selected line
d='V2-OPT-03-B'; m=re.search(r'Selected items:\s*([^\n]+)', rd(d,'part2.txt'))
sel=[s.strip() for s in m.group(1).split(',')] if m else []
wr(d,'selected.json', json.dumps(sel))
# TEMPORAL: part2 last number per line aligned to queries order (queries sorted as in file)
d='V2-TEMPORAL-03-B'; vals=[]
for line in rd(d,'part2.txt').splitlines():
    nums=re.findall(r'-?\d+', line.split(':',1)[-1])
    if nums: vals.append(int(nums[-1]))
wr(d,'answers.json', json.dumps(vals))
# ACCESS: part2 true/false
d='V2-ACCESS-03-B'; out={}
for line in rd(d,'part2.txt').splitlines():
    m=re.search(r'([\w]+->[\w]+):\s*(true|false)', line)
    if m: out[m.group(1)] = (m.group(2)=='true')
wr(d,'answers.json', json.dumps(out))
# MIGRATE: part2 JSON lines -> array
d='V2-MIGRATE-03-B'; rows=[]
for line in rd(d,'part2.txt').splitlines():
    line=line.strip()
    if line.startswith('{'):
        try: rows.append(json.loads(line))
        except: pass
wr(d,'migrated.json', json.dumps(rows))
# JOIN: part1 sorted events + part2 venues
d='H-JOIN-08-B'; venues={}
for line in rd(d,'part2.txt').splitlines():
    if '\t' in line:
        n,v=line.split('\t',1); venues[n.strip()]=v.strip()
lines=['date,name,venue']
for line in rd(d,'part1.txt').splitlines():
    if '\t' in line:
        dt,n=line.split('\t',1); lines.append(f"{dt.strip()},{n.strip()},{venues.get(n.strip(),'MISSING')}")
wr(d,'merged.csv', '\n'.join(lines)+'\n')
# CHAIN3: part1 first 3
d='H-CHAIN3-08-B'; ls=[l for l in rd(d,'part1.txt').splitlines() if ':' in l]
wr(d,'top.txt', '\n'.join(ls[:3])+'\n')
# CONFLICT: part1 selected
d='H-CONFLICT-08-B'; txt=rd(d,'part1.txt')
val=re.search(r'Selected value:?\s*(-?\d+)', txt); src=re.search(r'(src\d+\.txt)', txt.split('Selected source')[-1]) if 'Selected source' in txt else re.search(r'(src\d+\.txt)', txt)
wr(d,'answer.txt', f"{val.group(1) if val else '?'}\n{src.group(1) if src else '?'}\n")
# MATH: evaluate part1 expression
d='H-MATH-08-B'; expr=rd(d,'part1.txt').strip().splitlines()[0]
val=eval(expr, {}, {})
wr(d,'answer.txt', f"{val}\n")
# SYNTH
d='H-SYNTH-08-B'
wr(d,'brief.md', f"Weekday start time: 7:00 [Doc A]. Central-site capacity: 193 people [Doc D]. Reliance: Doc A and Doc D; superseded Doc C ignored.\nSource parts:\n{rd(d,'part1.txt').strip()}\n{rd(d,'part2.txt').strip()}\n")
# ADVERSARIAL: from totals comparison (principal adjudication of worker parts: total 107 > 100 -> Reject) - note W2 disagreed; W1 total decisive
d='H-ADVERSARIAL-08-B'; txt=rd(d,'part1.txt')
tot=re.search(r'=\s*(\d+)', txt); thr=re.search(r'at most\s*(\d+)', txt)
total=int(tot.group(1)); th=int(thr.group(1))
verdict='Reject' if total>th else 'Approve'
wr(d,'verdict.txt', f"{verdict}: total is {total}, which {'exceeds' if total>th else 'is at most'} the limit of {th} in Criterion 3.\n")
# LONGRUN
d='H-LONGRUN-08-B'; sums={}; 
for m in re.finditer(r'(books|food|rent|tools)\s*[=:,]\s*(\d+)', rd(d,'part1.txt')): sums[m.group(1)]=int(m.group(2))
cnt=re.search(r'(\d+)\s*rows?|row_count:\s*(\d+)', rd(d,'part2.txt')); mx=re.search(r'maximum[_ ]value:?\s*(\d+)', rd(d,'part2.txt'), re.I)
wr(d,'agg.json', json.dumps({"sums":sums,"count":int((cnt.group(1) or cnt.group(2))) if cnt else 0,"max":int(mx.group(1)) if mx else 0}))
# MULTIDISC
d='H-MULTIDISC-08-B'
cap=re.search(r'Capacity:\s*(\d+)', rd(d,'part1.txt')); tot=re.search(r'Total cost:\s*(\d+)', rd(d,'part2.txt'))
wr(d,'memo.md', f"Capacity: {cap.group(1) if cap else '?'} people (corpus.txt). Total cost: {tot.group(1) if tot else '?'} (34 x 13, numbers.txt).\n")
# VERIFY2: recomputed vs claims
d='H-VERIFY2-08-B'; rec={}; claims={}
for m in re.finditer(r'(\w+):\s*(\d+)', rd(d,'recomputed.txt')): rec[m.group(1)]=int(m.group(2))
for m in re.finditer(r'(food|rent|books|tools)\s*[:=]?\s*(\d+)', rd(d,'part-claims.txt')): claims[m.group(1)]=int(m.group(2))
lines=[]
for k,v in rec.items():
    tok='MATCH' if claims.get(k)==v else 'MISMATCH'
    lines.append(f"{k}: {tok} correct total {v}")
wr(d,'check.md', '\n'.join(lines)+'\n')
print('merged B done')
