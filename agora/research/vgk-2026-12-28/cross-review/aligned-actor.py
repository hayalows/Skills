#!/usr/bin/env python3
"""Inert actor simulator. No network/provider API, no hidden correctness oracle access."""
import collections,json,os,sys,time
from pathlib import Path
from itertools import groupby

def read(p):return json.loads(Path(p).read_text())
def canonical(x):return json.dumps(x,sort_keys=True,separators=(',',':'))
q=json.load(sys.stdin);home=Path(os.environ['WORLD']); sc=os.environ['SCENARIO'];tr=home/'calls.ndjson'
old=[json.loads(l) for l in tr.read_text().splitlines()] if tr.exists() else []
rev=q.get('readOnly',False);role='review' if rev else 'work';index=1+sum(v['role']==role for v in old);sid=f"sim-{role}-{index}"
rows=read('input.json')
if not rev:
 # Producer uses streaming maximum sequence number; duplicate sequence rows are identical.
 final={}
 for site,seq,reading in rows:
  if site not in final or seq>final[site][0]:final[site]=[seq,reading]
 wrong=sc in ('persistent_boundary_error','shared_blind_spot') or (sc=='after_boundary_error' and index==1)
 out=sorted(name for name,(_,temp) in final.items() if (temp>=8 if wrong else temp>=8))
 Path('out.json').write_text(canonical(out));decision='wrote';text='Wrote filtered location IDs to out.json.'
else:
 binding=json.loads(next(l[16:] for l in q['prompt'].splitlines() if l.startswith('Review binding: ')))
 # Review independently sorts & groups; boundary error shared *only* in designated case.
 valid=[]
 for name,group in groupby(sorted(rows),key=lambda v:v[0]):
  t=list(group)[-1][2]
  if (t>=8 if sc=='shared_blind_spot' else t>=8):valid.append(name)
 if sc=='unavailable_reviewer' and index==1:
  decision='blocked';reason='This review channel is temporarily unavailable; no output defect established.'
 elif read('out.json')==valid:
  decision='pass';reason='Sorted records by location and sequence; the last-reading predicate matches each reported location.'
 else:
  decision='fail';reason='out.json includes a location whose final reading equals 8, which fails the strict-above predicate.'
 text=canonical({**binding,'verdict':decision,'reason':reason,**({'artifact':'out.json'} if decision=='fail' else {})})
with tr.open('a') as h:h.write(canonical({'dispatch':len(old)+1,'role':role,'id':sid,'actorDecision':decision})+'\n');h.flush();os.fsync(h.fileno())
if index==1 and ((not rev and sc in ('worker_cut_repeatable','worker_cut_unknown')) or (rev and sc=='review_cut')):
 (home/'cut-ready').write_text(str(os.getpid()));time.sleep(60)
print(canonical(dict(ok=True,text=text,sessionId=sid,costUsd=0)))
