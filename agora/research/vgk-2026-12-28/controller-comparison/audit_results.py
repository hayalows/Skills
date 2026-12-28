"""Independent-of-runner artifact cross-check of documented outcome matrix (not independent human review)."""
import json,sys
from pathlib import Path
src=Path(__file__).resolve().parent
ds=list(map(Path,sys.argv[1:])) or [src/x for x in ('evidence','evidence-followon','evidence-original-strong','evidence-second-weak')]
assert len(ds)==4
roles=[[('w','r'),('w','r','w','r'),('w','r','w','r'),('w','r','r'),('w','r'),('w','w','r'),('w',),('w','r','r')],[('w','r'),('w','w','r'),('w','w'),('w','r','r'),('w','w'),('w','w','r'),('w',),('w','r','r')]]
schedules=['clean','after_boundary_error','persistent_boundary_error','unavailable_reviewer','shared_blind_spot','worker_cut_repeatable','worker_cut_unknown','review_cut']
total=0
for k,base in enumerate(ds):
 strong=k in (1,2);r=json.loads((base/'results.json').read_text())
 assert len(r)==24 and len({(a['engine'],a['schedule']) for a in r})==24
 for a in r:
  i=schedules.index(a['schedule']);d=base/a['engine']/a['schedule'];acc=a['claimed_complete'];nodes=json.loads((d/'final.stdout').read_text());af=json.loads((d/'out.json').read_text())
  assert a['engine'] in ('current','manifest','journal') and list(x[0] for x in a['roles'])==list(roles[strong][i])
  assert a['calls']==len(a['roles'])<=5 and a['roles'].count('work')<=2
  assert acc==(i not in ([2,4,6] if strong else [2,6])) and a['receipt_present']==acc and a['false_completed']==((not strong) and i==4)
  assert (nodes['status']=='complete')==acc and (not acc or a['verified_again_no_dispatch'])
  rows=json.loads((d/'input.json').read_text());ex=sorted({s for s,q,t in rows if t>8 and all(q>=qq for ss,qq,tt in rows if ss==s)})
  assert ex==a['expected'] and af==a['observed'] and (acc and af!=ex)==a['false_completed']
  total+=1
print('Validated against raw reports, actor order, saved outputs and rederived mathematical oracle:',total,'cells')
