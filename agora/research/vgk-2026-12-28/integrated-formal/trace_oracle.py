#!/usr/bin/env python3
"""Independent-of-monitor event accounting/reconstruction (same author, not external review).

Frozen transition relation is imported, but no controller eligibility helper,
ghost outcomes, monitor, or BFS from refinement.py is called.
"""
from refinement import S, events
from typing import NamedTuple
from collections import deque
import json

class Ref(NamedTuple):
    approved:str='X'
    reservations:frozenset=frozenset()
    dispatched:frozenset=frozenset()
    applications:frozenset=frozenset()
    cancelled:frozenset=frozenset()
    witnesses:frozenset=frozenset()
    reviews:frozenset=frozenset()
    reader_copy:str=''
    pre:tuple=()
    seal:tuple=()

def step(r,event):
    if event=='replica imports read-only snapshot at current head':return r._replace(reader_copy=r.approved)
    if event.startswith('replica attempts emit:'):return r
    if event.startswith('owner explicitly commits'):
        assert r.approved=='X'
        return r._replace(approved='Y',seal=())
    if event.startswith('reserve '):
        o=event.split()[1]
        assert o==r.approved and o not in r.reservations,'invalid reservation'
        return r._replace(reservations=r.reservations|{o})
    if event.startswith('owner emits ') or event.startswith('imported replica emits'):
        o=event.split()[2] if event.startswith('owner emits ') else r.reader_copy
        assert event.startswith('owner emits ') and o==r.approved and o in r.reservations and o not in r.dispatched,'unauthorized actual outbound request'
        return r._replace(dispatched=r.dispatched|{o})
    if event.startswith('host commits '):
        o=event.split()[-1]
        assert o in r.dispatched and o not in r.cancelled|r.applications,'contradictory external commit'
        return r._replace(applications=r.applications|{o})
    if event.startswith('host cancels '):
        o=event.split()[-1]
        assert o in r.dispatched and o not in r.cancelled|r.applications,'contradictory cancellation'
        return r._replace(cancelled=r.cancelled|{o})
    if event.startswith('host attests '):
        o=event.split()[-1]
        if 'committed' in event:assert o in r.applications,'invented commit witness'
        else:assert o not in r.dispatched or o in r.cancelled,'not terminally absent'
        assert o in r.reservations
        return r._replace(witnesses=r.witnesses|{o})
    if event.startswith('independent reviewer returns '):return r._replace(reviews=r.reviews|{r.approved})
    if event.startswith('prepare seal '):
        o=event.split()[-1]
        return r._replace(pre=(r.approved,o))
    if event.startswith('discard prepared'):return r._replace(pre=())
    if event.startswith('publish prepared'):
        # The expected effect is determined by the owner approval history,
        # regardless of what the controller claims in its completion status.
        assert r.approved in r.applications & r.witnesses & r.reviews,'no verified exact requirement'
        assert r.pre==(r.approved,r.approved),'stale or wrong prepared proof'
        assert r.reservations==r.witnesses,'unfinished obligations hidden'
        return r._replace(seal=(r.approved,r.approved),pre=())
    if event.startswith(('owner crashes','owner recovers','timeout on ')):return r
    raise AssertionError(('unrecognized event',event))

def match(r,s):
    assert ('X','Y')[s.head]==r.approved
    assert len(r.reservations)==s.reserved,'reservation erased in projection'
    for o,p in zip(('X','Y'),s.ledger):
        if o in r.reservations-r.witnesses:assert p.phase in ('intent','sent','unknown'),'liability erased in projection'
        if o in r.witnesses:assert p.phase==('committed' if o in r.applications else 'absent')
    if r.seal:assert s.sealed is not None
    else:assert s.sealed is None

def run(mode):
    start=S();z=Ref();seen={start:z};q=deque([(start,0)])
    edges=0
    while q:
        s,d=q.popleft();r=seen[s]
        for e,t in events(s,mode):
            edges+=1
            try:
                nxt=step(r,e);match(nxt,t)
            except AssertionError as ex:
                return {'violation_depth':d+1,'witnessed_rule':str(ex)}
            if t in seen:
                assert seen[t]==nxt,('trace-derived states disagree for same replayed node',t,seen[t],nxt)
            else:
                seen[t]=nxt;q.append((t,d+1))
    return {'reachable_states':len(seen),'enumerated_edges':edges}

if __name__=='__main__':
    modes=tuple(json.load(open('results.json'))['results'])
    actual={v:run(v) for v in modes}
    saved=json.load(open('results.json'))['results']
    assert actual['strict']['reachable_states']==saved['strict']['reachable_states']
    assert actual['strict']['enumerated_edges']==saved['strict']['enumerated_edges_including_noops']
    for m in modes[1:]:assert actual[m]['violation_depth']==saved[m]['minimal_steps'],m
    print(json.dumps(actual,indent=2))
