"""Two-ticket reference abstraction, not actual B1/C1 and not a refinement proof."""
from collections import deque,Counter
from dataclasses import dataclass,replace
from itertools import permutations
from pathlib import Path
import json
@dataclass(frozen=True)
class S:
    a:int=0; b:int=0; clean:bool=True; pending:bool=False; dispute:bool=False; historical:bool=False; pressure:bool=False
# each ticket is 0=no producer,1=correct producer checked,2=review verified; input always valid, effect-free.
def edges(s):
    if not (s.historical or s.dispute or s.pending or s.pressure):
        for k in ('a','b'):
            n=getattr(s,k)
            if n<2: yield (('check producer ' if n==0 else 'check independent review ')+k,replace(s,**{k:n+1}))
        if s.a==s.b==2: yield 'seal',replace(s,historical=True)
    if not s.pressure: yield 'ordinary capacity reached',replace(s,pressure=True)
    if s.clean and not s.pending and (s.a or s.b):
        # independently observed late conflicting result. Truth is separate from persisted status.
        yield 'later contrary observation',replace(s,clean=False,pending=True)
    if s.pending: yield 'commit durable hold',replace(s,dispute=True,pending=False)
    yield 'same-input replay',s
    yield 'restart retaining prior durable state',s
def project(s,mode):
    if mode=='count-only':return s.a>=1 and s.b>=1
    if mode=='committed-only': return s.historical and not s.dispute
    if mode=='ignore-later-evidence': return s.historical
    return s.historical and not s.pending and not s.dispute
def run(mode):
    initial=S();q=deque([initial]);paths={initial:()};bad=[];events=0
    while q:
        s=q.popleft()
        if project(s,mode) and not (s.a==s.b==2 and s.clean):bad.append(s)
        for op,t in edges(s):
            events+=1
            if t not in paths:paths[t]=paths[s]+(op,);q.append(t)
    return {'reachable_states':len(paths),'labelled_transitions_including_noops':events,'unsafe_projected_current_states':len(bad),'shortest_witness':paths[bad[0]] if bad else None}
def schedules():
    ss=[]
    for p in permutations(('pA','pB','vA','vB')):
        if p.index('pA')<p.index('vA') and p.index('pB')<p.index('vB'):ss.append(p)
    return {'valid_topological_schedules':len(ss),'reach_seal_when_fair_resources_and_honest_observations':sum(sim(p) for p in ss),'basis':'exactly four independent completed logical steps; no waiting, no crash, no faults; not elapsed-time or general eventual success'}
def sim(seq):
    s=S()
    for k in seq:
        field=k[1].lower(); kind='check producer ' if k[0]=='p' else 'check independent review '
        s=dict(edges(s))[kind+field]
    return project(dict(edges(s))['seal'],'strict')
if __name__=='__main__':
    result={'scope':'idealized projection over 2 tickets/2 abstract steps each; capacity flag pauses allocation, dispute recording reserved by ideal design; oracle truth independent of projection; model never reads candidate artifacts','policies':{m:run(m) for m in ['strict','count-only','committed-only','ignore-later-evidence']},'positive':schedules()}
    print(json.dumps(result,indent=2))
