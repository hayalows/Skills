#!/usr/bin/env python3
"""Additional product and progress obligations; no external packages."""
from collections import deque,Counter
from functools import lru_cache
from typing import NamedTuple
import json
from model import Evidence,Host,Review,BUDGET,evidence_edges,h_edges,evidence_monitor,h_monitor,expand

class Pair(NamedTuple):
    e:Evidence
    h:Host

def both_edges(s,_):
    for a,v in evidence_edges(s.e,'strict'): yield 'review: '+a,Pair(v,s.h)
    for a,v in h_edges(s.h,'strict'): yield 'host: '+a,Pair(s.e,v)

def both_monitor(s,variant):
    if evidence_monitor(s.e) or h_monitor(s.h): return 'failed component assumption'
    accept=(s.e.receipt is not None); effect=(s.h.phase=='done')
    visible=(accept and effect) if variant=='and' else (accept or effect)
    if visible:
        if not (s.e.receipt and s.e.a_cert and s.e.receipt[:3]==(s.e.goal,s.e.parent,s.e.artifact) and s.e.receipt.who=='independent' and s.e.artifact!=2): return 'goal completed without current independently accepted artifact'
        if not (s.h.effects==1 and s.h.flights==0 and s.h.phase=='done'):return 'goal completed without committed effect evidence'

def allstates(start,edges):
    seen={start}; q=deque([start])
    while q:
        s=q.popleft()
        for _,v in edges(s,'strict'):
            if v not in seen: seen.add(v);q.append(v)
    return seen

def esc(s):
    # Stable suffix: no more crashes, no new revisions, an independent current
    # check returns after finite delay. Permit only meaningful cooperative moves.
    if s.receipt is not None: return
    for a,v in evidence_edges(s,'strict'):
        if not s.online or a.startswith('obtain verified') or (
             a.startswith('receive PASS') and v.inbox.who=='independent' and
             v.inbox[:3]==(s.goal,s.parent,s.artifact)) or a.startswith('accept this'):
            if v!=s: yield v

def hsc(s):
    # Stable suffix: authoritative observations eventually arrive; any still
    # pending submission commits. Select neither timeout nor speculative resend.
    if s.phase=='done': return
    for a,v in h_edges(s,'strict'):
        if a.startswith(('recover;','durably reserve','submit nonrepeatable','host commits','host provides','host attests')):
            if v!=s: yield v

def liveness(states,eligible,step,goal):
    # All progressing orders, not just one path. Infinite voluntary stuttering
    # (e.g. refusing delivery forever) is excluded by stated weak fairness.
    visiting=set()
    @lru_cache(None)
    def longest(s):
        if goal(s):return 0
        if s in visiting:raise AssertionError(('nonterminating cooperative component',s))
        visiting.add(s)
        options=list(step(s))
        if not options:raise AssertionError(('blocked despite precondition',s))
        out=1+max(longest(v) for v in options)
        visiting.remove(s)
        return out
    hist=Counter(longest(s) for s in states if eligible(s))
    return {'eligible_reachable_start_states':sum(hist.values()),'ineligible_not_promised':sum(1 for s in states if not eligible(s)),
            'maximum_nonstutter_steps':max(hist),'longest_path_histogram':dict(sorted(hist.items()))}

def run():
    e=allstates(Evidence(),evidence_edges);h=allstates(Host(),h_edges)
    pair=Pair(Evidence(),Host())
    res=expand(pair,both_edges,lambda x:both_monitor(x,'and'),'and',lambda s:{'complete':s.e.receipt is not None and s.h.phase=='done',
           'partial_evidence_only':s.e.receipt is not None and s.h.phase!='done','unknown_effect_with_receipt':s.e.receipt is not None and s.h.phase=='unknown'})
    weak=expand(pair,both_edges,lambda x:both_monitor(x,'or'),'or',lambda s:{})
    # Convert dataclasses in the negative trace to dictionaries for JSON.
    out={'product':res,'disjunctive-goal-mutant':weak,
         'stable_suffix_all_progressing_paths_evidence':liveness(e,lambda x:x.artifact!=2,esc,lambda x:x.receipt is not None),
         'stable_suffix_all_progressing_paths_effect':liveness(h,lambda x:x.phase in ('done','intent') or x.effects==1 or x.flights>0 or x.reserved<BUDGET,hsc,lambda x:x.phase=='done')}
    assert res['reachable_states']==len(e)*len(h)
    assert weak['result']=='COUNTEREXAMPLE'
    print(json.dumps(out,indent=2,default=lambda x:x.__dict__))
if __name__=='__main__':run()
