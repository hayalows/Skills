#!/usr/bin/env python3
"""Small finite immutable-revision/effect protocol and mutation checks."""
from collections import deque,Counter
from typing import NamedTuple
import json

class Op(NamedTuple):
    phase:str='idle'       # controller's durable projection
    booked:bool=False      # ghost physical reservation occurred (never erased)
    outcome:str='none'     # world: none, pending, cancelled, applied
    observed:str=''        # ghost authoritative attestation issued: absent, commit
    submitted_by:str=''   # ghost outbound principal, not payload
    submitted_at:int=-1   # ghost authorized head at the outbound boundary

class Proposal(NamedTuple):
    checked_head:int
    review_head:int
    effect_evidence:int

class Seal(NamedTuple):
    claimed_head:int
    proposal:Proposal

class S(NamedTuple):
    head:int=0                  # immutable goal revisions (owner changes once)
    ledger:tuple=(Op(),Op())     # X=0 and Y=1; separate immutable effect identities
    reserved:int=0
    review_mask:int=0
    prepared:object=None
    sealed:object=None
    owner_online:bool=True
    imported_head:int=-1        # read-only replica holds a historical head
    denied_replica_emit:bool=False

# Policy is specific and conservative: unresolved prior effects must be
# reconciled before sealing the current revision, but independently reserved
# and authorized work for the new requirement can proceed.
UNCERTAIN=frozenset(('intent','sent','unknown'))
def edit(s,i,op,**kw):
    l=list(s.ledger);l[i]=op
    return s._replace(ledger=tuple(l),**kw)

def events(s,variant):
    for i,o in enumerate(s.ledger):
        name='X' if i==0 else 'Y'
        # Remote events may occur regardless of local liveness or contract edit.
        if o.outcome=='pending':
            yield 'host commits '+name,edit(s,i,o._replace(outcome='applied'))
            yield 'host cancels '+name,edit(s,i,o._replace(outcome='cancelled'))
    if s.imported_head!=s.head:
        yield 'replica imports read-only snapshot at current head',s._replace(imported_head=s.head)
    if s.imported_head!=-1 and not s.denied_replica_emit:
        if variant!='import-clones-authority':
            yield 'replica attempts emit: execution unavailable without owner authority',s._replace(denied_replica_emit=True)
    if variant=='import-clones-authority' and s.imported_head!=-1:
        i=s.imported_head;o=s.ledger[i]
        if o.outcome=='none' and o.observed=='' and o.submitted_by=='':
            # Reusing a copied owner authority is the weakened rule. World
            # records the actual caller, not the authority asserted in payload.
            yield 'imported replica emits original effect request',edit(s,i,o._replace(outcome='pending',submitted_by='replica',submitted_at=s.head))
    if not s.owner_online:
        yield 'owner recovers from durable journal',s._replace(owner_online=True)
        return
    l=tuple(o._replace(phase='unknown') if o.phase in ('intent','sent') else o for o in s.ledger)
    yield 'owner crashes; outstanding intent becomes unknown',s._replace(owner_online=False,ledger=l)
    if s.head==0:
        x=s.ledger[0]
        if x.phase in UNCERTAIN and variant=='erase-obsolete-liability':
            x=x._replace(phase='idle') # world/authorized exposure does not vanish
        elif x.phase=='intent' and variant!='stale-dispatch-grant':
            x=x._replace(phase='unknown') # stop future unauthorized emits, reconcile
        yield 'owner explicitly commits goal rev1 now requires Y, not X',edit(s,0,x,head=1,
                  sealed=None,reserved=0 if variant=='refund-across-revision' else s.reserved)
    for i,o in enumerate(s.ledger):
        name='X' if i==0 else 'Y'
        if i==s.head and o.phase=='idle' and not o.booked and s.reserved<2:
            yield 'reserve '+name+' before submit',edit(s,i,o._replace(phase='intent',booked=True),reserved=s.reserved+1)
        if o.phase=='intent' and (i==s.head or variant=='stale-dispatch-grant'):
            yield 'owner emits '+name+' request',edit(s,i,o._replace(phase='sent',outcome='pending',submitted_by='owner',submitted_at=s.head))
        if o.phase=='sent':
            yield 'timeout on '+name,edit(s,i,o._replace(phase='unknown'))
        if o.phase in ('sent','unknown'):
            if o.outcome in ('none','cancelled') and o.observed=='':
                # Authoritative terminal absence additionally fences future dispatch.
                # It is not a point-in-time negative read: modeled trust assumption.
                yield 'host attests no effect and fences late execution for '+name,edit(s,i,o._replace(phase='absent',observed='absent'))
            if o.outcome=='applied' and o.observed=='':
                yield 'host attests terminal committed '+name,edit(s,i,o._replace(phase='committed',observed='commit'))
    if not (s.review_mask>>s.head)&1:
        yield 'independent reviewer returns PASS for exact current revision',s._replace(review_mask=s.review_mask|(1<<s.head))
    if s.prepared is not None:
        yield 'discard prepared seal without publishing',s._replace(prepared=None)
    if s.prepared is None and s.sealed is None and (s.review_mask>>s.head)&1:
        # Candidate is the result of a snapshot check. Host agent and reviewers
        # have no publish authority. Binding selects the operation's receipt,
        # not just some successful predecessor.
        for i,o in enumerate(s.ledger):
            if o.phase=='committed' and (i==s.head or variant=='any-effect-satisfies-goal'):
                if not any(q.phase in UNCERTAIN for j,q in enumerate(s.ledger) if j==s.head or variant!='ignore-old-liability'):
                    yield 'prepare seal with observed receipt '+('X' if i==0 else 'Y'),s._replace(prepared=Proposal(s.head,s.head,i))
    if s.prepared is not None and (s.prepared.checked_head==s.head or variant=='no-head-CAS'):
        yield 'publish prepared seal at current goal head',s._replace(sealed=Seal(s.head,s.prepared),prepared=None)

# Separately written monitors use immutable goal truth, observations copied
# from host world, emitted sends with actual principal and head, and original
# reservations. They never call the controller's closure or admission helpers.
def violation(s):
    x,y=s.ledger
    if s.reserved!=int(x.booked)+int(y.booked):
        return 'durable authorization count no longer covers issued reservations'
    for name,op,expected_head in [('X',x,0),('Y',y,1)]:
        if op.booked and not op.observed and op.phase not in ('intent','sent','unknown'):
            return 'outstanding liability erased for '+name
        if op.submitted_by and (op.submitted_by!='owner' or not op.booked or op.submitted_at!=expected_head):
            return 'unauthorized physical dispatch for '+name
        if op.observed=='commit' and (op.outcome!='applied' or op.phase!='committed'):
            return 'terminal committed historical receipt invalid or lost for '+name
        if op.observed=='absent' and (op.outcome not in ('none','cancelled') or op.phase!='absent'):
            return 'terminal absence certificate contradicted for '+name
    if s.sealed is None:return None
    # Ground owner truth: G0 says X must really occur; G1 says Y must really
    # occur. The reference oracle reads raw simulated host/authority evidence
    # rather than asking if an arbitrary ledger phase == "committed".
    p=s.sealed.proposal
    need=x if s.head==0 else y
    if s.sealed.claimed_head!=s.head or p.checked_head!=s.head:
        return 'stale prepared acceptance published under changed owner goal'
    if p.review_head!=s.head or not ((s.review_mask>>s.head)&1):
        return 'seal lacks independent current-revision review'
    if p.effect_evidence!=s.head or need.outcome!='applied' or need.observed!='commit':
        return 'current effect requirement is false or not supported by its exact receipt'
    if (x.booked and not x.observed) or (y.booked and not y.observed):
        return 'current seal hides unresolved historical or current liability'

def flags(s):
    x,y=s.ledger
    return {'sealed_rev0':s.sealed is not None and s.head==0,
            'sealed_rev1':s.sealed is not None and s.head==1,
            'head_changed_while_proposal_outstanding':s.prepared is not None and s.prepared.checked_head<s.head,
            'owner_old_committed_new_unfulfilled':s.head==1 and x.outcome=='applied' and y.outcome!='applied',
            'owner_old_unresolved_new_verified':s.head==1 and x.booked and not x.observed and y.observed=='commit',
            'imported_stale_snapshot':s.imported_head!=-1 and s.imported_head!=s.head,
            'read_only_replica_emit_attempt_denied':s.denied_replica_emit,
            'late_old_remote_pending_after_rev':s.head==1 and x.outcome=='pending',
            'both_operations_committed_with_seal':s.sealed is not None and all(o.observed=='commit' for o in s.ledger)}

def check(variant):
    start=S();pre={start:None};q=deque([start]);n=0;examined=0;cover=Counter();first={}
    def trace(s):
        a=[]
        while pre[s] is not None:
            p,e=pre[s];a.append(e);s=p
        return list(reversed(a))
    while q:
        s=q.popleft();examined+=1
        fail=violation(s)
        if fail:
            return {'result':'COUNTEREXAMPLE','failure':fail,'minimal_steps':len(trace(s)),'schedule':trace(s),
                    'final_state':s._asdict(),'examined_through_failure':examined}
        for name,v in flags(s).items():
            if v:
                cover[name]+=1
                if name not in first:first[name]=trace(s)
        for a,t in events(s,variant):
            n+=1
            if t not in pre:pre[t]=s,a;q.append(t)
    return {'result':'SAFE_WITHIN_BOUND','reachable_states':len(pre),'enumerated_edges_including_noops':n,
            'coverage':dict(cover),'shortest_nonvacuity_witnesses':first}

def replay_counterexample():
    # Re-create cross-review's fixed-intent product negative as an explicit
    # sequence of transitions in this revision-aware refinement.
    actions=['reserve X before submit','owner emits X request','host commits X','host attests terminal committed X',
             'owner explicitly commits goal rev1 now requires Y, not X',
             'independent reviewer returns PASS for exact current revision']
    def follow(mode,acts):
        s=S()
        for a in acts:s=dict(events(s,mode))[a]
        return s
    strict=follow('strict',actions)
    weak=follow('any-effect-satisfies-goal',actions+['prepare seal with observed receipt X','publish prepared seal at current goal head'])
    assert 'prepare seal with observed receipt X' not in dict(events(strict,'strict'))
    assert violation(weak)
    return {'old_counterexample_prefix':actions,'strict_can_prepare_or_publish':any(a.startswith(('prepare seal','publish prepared')) for a,_ in events(strict,'strict')),
            'weak_extra_actions':['prepare seal with observed receipt X','publish prepared seal at current goal head'],'weak_failure':violation(weak)}

def main():
    variants=('strict','any-effect-satisfies-goal','erase-obsolete-liability','ignore-old-liability',
              'no-head-CAS','import-clones-authority','refund-across-revision','stale-dispatch-grant')
    r={v:check(v) for v in variants}
    assert r['strict']['result']=='SAFE_WITHIN_BOUND'
    assert all(r[v]['result']=='COUNTEREXAMPLE' for v in variants[1:])
    assert len(r['strict']['coverage'])==9
    out={'formal_refinement':1,'bounds':{'max_revisions':2,'logical_effects':['X','Y'],'max_one_attempt_per_effect':True,'owner_dispatch_limit':2},
         'results':r,'crossreview_negative_regression':replay_counterexample()}
    print(json.dumps(out,indent=2))

if __name__=='__main__':main()
