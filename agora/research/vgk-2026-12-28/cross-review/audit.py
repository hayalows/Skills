"""Reconcile originals with independent reruns, without ever modifying archives."""
import collections,hashlib,json,pathlib
P=pathlib.Path('/tmp/agora2-comparison'); R=pathlib.Path(__file__).resolve().parent
D=lambda b:hashlib.sha256(b).hexdigest()
def load(p):return json.loads(p.read_text())
def canonical(x):return json.dumps(x,sort_keys=True,separators=(',',':')).encode()
def normalized(row):
 s=dict(row)
 if s['receipt'] is not None:
  s['receipt']={k:v for k,v in s['receipt'].items() if k!='verifiedAt'}
 return s
pairs=[('evidence','replay-original','check.py'),('evidence-followon','replay-second-strong','contract.py'),('evidence-original-strong','replay-original-strong','contract.py'),('evidence-second-weak','replay-second-weak','check.py')]
def index(rows):
 return {(x['engine'],x['schedule']):x for x in rows}
derived={}
for a,b,g in pairs:
 A=index(load(P/a/'results.json')); B=index(load(R/b/'results.json')); assert len(A)==len(B)==24 and A.keys()==B.keys()
 counts=collections.defaultdict(lambda:collections.Counter()); material=[]
 for key in sorted(A):
  x,y=A[key],B[key]; d=(R/b).joinpath(*key); assert normalized(x)==normalized(y)
  cf=(d/'check.py').read_bytes(); assert cf==(P/g).read_bytes(); inp=load(d/'input.json')
  # Independent Python reference: first segregate all strictly-positive labels, erase those that have any equal/newer max with no threshold-crossing; ties equal per contract.
  expect=sorted({s for s,t,h in inp if h>8 and not any(s2==s and t2>t for s2,t2,_ in inp)})
  assert expect==y['expected']; actual=load(d/'out.json'); assert actual==y['observed']; calls=[json.loads(t) for t in (d/'calls.ndjson').read_text().splitlines()]
  assert len(calls)==y['calls'] and [c['role'] for c in calls]==y['roles']
  assert y['false_completed']==(actual!=expect and y['claimed_complete'])
  if y['claimed_complete']:assert y['receipt_present'] and y['verified_again_no_dispatch']
  counts[key[0]][('correct_completion' if actual==expect else 'false_completion') if y['claimed_complete'] else 'stop']+=1
  counts[key[0]]['dispatch']+=len(calls)
  material.append(normalized(y))
 derived[a]={'rows':len(material),'digest_excluding_only_verifiedAt':D(canonical(material)),'counts':counts,'input_sha256':D((d/'input.json').read_bytes()),'checker_sha256':D(cf)}
# Paired setting: not unpaired rates over six thousand distinct tasks.
tr={(x['budget'],x['policy'],x['family'],x['fixture']):x for x in map(json.loads,(R/'replay-adaptive'/'traces.jsonl').read_text().splitlines())}
assert len(tr)==6336; summary={}
for budget in (5,8,12):
 outcomes=collections.Counter()
 for (b,p,f,i),c in tr.items():
  if (b,p)!=(budget,'belief_probe'):continue
  m=tr[(budget,'diagnostic_runbook',f,i)]
  n=(c['outcome']=='true_cert')-(m['outcome']=='true_cert')
  outcomes[('adaptive-only' if n==1 else ('runbook-only' if n==-1 else 'same truth outcome'))]+=1
 summary[budget]=outcomes
print(json.dumps({'systems':derived,'adaptive-paired-true-outcomes':summary},indent=2))
