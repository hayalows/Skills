#!/usr/bin/env python3
"""Bounded explicit-state transition systems. Python >=3.9, stdlib only."""
from collections import deque, Counter
from typing import NamedTuple
from dataclasses import dataclass, replace, asdict
import json

class Review(NamedTuple):
    goal: int
    parent: int
    artifact: int
    who: str

@dataclass(frozen=True)
class Evidence:
    goal:int=0
    parent:int=0
    artifact:int=0
    a_cert:bool=False
    inbox:object=None
    receipt:object=None
    online:bool=True

def evidence_edges(s,m):
    if not s.online:
        yield 'recover journal; drop no durable records',replace(s,online=True)
        return
    yield 'crash controller',replace(s,online=False)
    if s.goal==0:
        yield 'publish new criterion contract g1',replace(s,goal=1,receipt=None)
    if s.parent==0:
        yield 'revoke upstream proof A0; change to A1',replace(s,parent=1,a_cert=False,receipt=s.receipt if m=='retain-child' else None)
    if not s.a_cert:
        yield 'obtain verified current A certificate',replace(s,a_cert=True)
    for v in range(s.artifact+1,3):
        yield f'publish child artifact b{v}',replace(s,artifact=v,receipt=None)
    if s.inbox is not None:
        yield 'discard delivered message',replace(s,inbox=None)
    if not s.a_cert: return
    # The network can retain one old or repeated pass; a new send can overwrite
    # this bounded inbox. The standard model samples all branch/arrival orders.
    for who in ('producer','independent'):
        r=Review(s.goal,s.parent,s.artifact,who)
        yield 'receive PASS for '+str(r),replace(s,inbox=r)
    r=s.inbox
    if r is None: return
    binds=((s.goal==r.goal or m=='ignore-contract') and
           (s.parent==r.parent or m=='ignore-parent') and
           (s.artifact==r.artifact or m=='ignore-artifact'))
    # Local checker is sound for this finite domain; reviewer may err.
    correct_local=s.artifact!=2
    if m=='unsound-local': correct_local=True
    separate=(r.who=='independent' or m=='allow-self')
    if binds and separate and correct_local:
        yield 'accept this delivery; repeat allowed',replace(s,receipt=r)

def evidence_monitor(s):
    if s.receipt is None: return
    r=s.receipt
    if not s.a_cert or r.parent!=s.parent: return 'accepted child lacks current upstream evidence'
    if r.goal!=s.goal: return 'accepted PASS was for a different contract'
    if r.artifact!=s.artifact: return 'accepted PASS was for a different artifact'
    if r.who!='independent': return 'producer reviewed own result'
    if s.artifact==2: return 'accepted semantically wrong artifact'

class Host(NamedTuple):
    phase: str='ready'
    reserved:int=0       # nonrefundable, durable dispatch-slot authorizations
    sends:int=0          # ghost count: actual adapter submissions
    flights:int=0        # hidden from controller: can execute later
    effects:int=0        # hidden from controller: one logical operation
    online:bool=True

BUDGET=2
def h_edges(s,m):
    # Host can finish while owner process is dead, without returning callback.
    if s.flights:
        yield 'host commits one real simulated effect',s._replace(flights=s.flights-1,effects=s.effects+1)
        yield 'host final-cancels one submission without effect',s._replace(flights=s.flights-1)
    if not s.online:
        yield 'recover; read durable state',s._replace(online=True)
        return
    next_phase='unknown' if s.phase in ('intent','submitted') else s.phase
    yield 'owner crashes; lose volatile knowledge',s._replace(online=False,phase=next_phase,
          reserved=0 if m=='forget-budget' else s.reserved)
    if s.phase=='ready' and s.reserved<BUDGET:
        yield 'durably reserve one dispatch slot',s._replace(phase='intent',reserved=s.reserved+(m!='late-reserve'))
    if s.phase=='intent':
        yield 'submit nonrepeatable task to provider',s._replace(phase='submitted',sends=s.sends+1,flights=s.flights+1)
    if s.phase=='submitted':
        if m=='late-reserve' and s.reserved<s.sends:
            yield 'book slot after send',s._replace(reserved=s.sends)
        yield 'observation times out',s._replace(phase='unknown')
    if s.phase in ('unknown','submitted'):
        if not s.flights and s.effects>0:
            yield 'host provides terminal committed attestation',s._replace(phase='done')
        if not s.flights and not s.effects:
            # A real host must fence all old dispatches; silence is not this fact.
            yield 'host attests no effect AND no future execution',s._replace(phase='ready')
        if s.phase=='unknown' and m=='retry-unknown':
            yield 'timeout treated as permission to resubmit',s._replace(phase='ready')
        if s.phase=='unknown' and m=='guess-committed':
            yield 'declare completion based on timeout',s._replace(phase='done')

def h_monitor(s):
    if s.sends>BUDGET: return 'more actual submissions than declared allowance'
    if s.effects>1: return 'duplicated a nonrepeatable external effect'
    if s.phase=='done' and (s.effects!=1 or s.flights): return 'uncertified claimed completion'
    if s.sends>s.reserved: return 'dispatch not covered by durable nonrefundable reservation'

def expand(start,edges,monitor,variant,flags):
    queue=deque([start]); pred={start:None}; num_edges=0; hits=Counter()
    def trace(n):
        a=[]
        while pred[n] is not None:
            prev,act=pred[n]; a.append(act); n=prev
        return a[::-1]
    while queue:
        s=queue.popleft()
        for k,v in flags(s).items():
            if v: hits[k]+=1
        violation=monitor(s)
        if violation:
            return {'result':'COUNTEREXAMPLE','property':violation,'minimal_steps':len(trace(s)),'schedule':trace(s),
                    'last_state':dict(s._asdict()) if isinstance(s,tuple) else asdict(s)}
        for a,t in edges(s,variant):
            num_edges+=1
            if t not in pred:
                pred[t]=s,a;queue.append(t)
    return {'result':'NO_VIOLATION_WITHIN_BOUNDS','reachable_states':len(pred),'enumerated_edges_including_stutter':num_edges,'coverage':dict(hits)}

def hflags(s):
    return {'success':s.phase=='done','unknown_then_host_committed':s.phase=='unknown' and s.effects==1,
            'pending_even_while_down':not s.online and s.flights>0,'budget_exhausted_no_success':s.phase=='ready' and s.reserved==2}
def eflags(s):
    return {'accepted':s.receipt is not None,'stale_message':s.inbox is not None and (s.inbox[:3]!=(s.goal,s.parent,s.artifact)),
            'wrong_candidate_reachable':s.artifact==2,'success_after_both_revisions':s.goal==1 and s.parent==1 and s.receipt is not None}

def h_public(s):
    return (s.phase,s.reserved,s.online)

def run():
    e={'strict':expand(Evidence(),evidence_edges,evidence_monitor,'strict',eflags)}
    for m in ('ignore-contract','ignore-parent','ignore-artifact','allow-self','retain-child','unsound-local'):
        e[m]=expand(Evidence(),evidence_edges,evidence_monitor,m,eflags)
    h={'strict':expand(Host(),h_edges,h_monitor,'strict',hflags)}
    for m in ('forget-budget','late-reserve','retry-unknown','guess-committed'):
        h[m]=expand(Host(),h_edges,h_monitor,m,hflags)
    # The stronger derived accounting invariant can detect a refund before a
    # ceiling overrun. Check the visible overrun separately to preserve its trace.
    h['forget-budget:actual-cap-only']=expand(Host(),h_edges,lambda s:'actual dispatch cap exceeded' if s.sends>BUDGET else None,'forget-budget',hflags)
    assert all(t['result']=='COUNTEREXAMPLE' for models in (e,h) for k,t in models.items() if k!='strict')
    assert all(models['strict']['result'].startswith('NO_VIOLATION') and all(models['strict']['coverage'].values()) for models in (e,h))
    # Two constructive worlds with the same controller-visible record, sourced
    # from a single real transition path each.
    def follow(acts):
        s=Host()
        for act in acts: s=dict(h_edges(s,'strict'))[act]
        return s
    prefix=['durably reserve one dispatch slot','submit nonrepeatable task to provider','observation times out']
    w0=follow(prefix+['host final-cancels one submission without effect'])
    w1=follow(prefix+['host commits one real simulated effect'])
    assert h_public(w0)==h_public(w1) and w0.effects==0 and w1.effects==1
    out={'model_version':1,'iteration_order':'deterministic breadth-first','evidence':e,'effect':h,
         'indistinguishability':{'common_observation':h_public(w0),'common_prefix':prefix,'possible_truths':[w0._asdict(),w1._asdict()]}}
    print(json.dumps(out,indent=2))

if __name__=='__main__':run()
