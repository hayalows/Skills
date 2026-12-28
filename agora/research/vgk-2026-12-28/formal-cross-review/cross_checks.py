"""Independent check of saved receipts and architecture scope. No changes to source copies."""
import collections as C, itertools as I, json, sys, pathlib
root=pathlib.Path(__file__).parent
sys.path.insert(0,str(root/'formal'))
import model as formal, progress, provider
def closure(start,trans,check,variant):
    """Separate checker from model.expand; layer set enumeration and independent properties."""
    states={start};layer={start};edges=0;k=0
    while layer:
        bad=[s for s in layer if not check(s)]
        if bad:return ('violation',k)
        added=set()
        for s in layer:
            out=list(trans(s,variant))
            edges+=len(out)
            added.update(t for _,t in out)
        layer=added-states
        states|=added;k+=1
    return ('complete',len(states),edges)
def current(s):
    if s.receipt is None:return True
    return (s.a_cert,s.receipt.who,s.receipt.goal,s.receipt.parent,s.receipt.artifact,s.artifact in (0,1))==(True,'independent',s.goal,s.parent,s.artifact,True)
def effectok(s):
    if not s.sends<=s.reserved<=2:return False
    if not 0<=s.effects<=1:return False
    if s.phase=='done':return (s.effects,s.flights)==(1,0)
    return True
def productok(s):
    return current(s.e) and effectok(s.h)
def provok(s):
    return s.effects<=1 and (s.phase!='done' or s.effects==1)
checks=[('evidence',formal.Evidence(),formal.evidence_edges,current,'strict',(384,1184)),
        ('effect',formal.Host(),formal.h_edges,effectok,'strict',(52,99)),
        ('product',progress.Pair(formal.Evidence(),formal.Host()),progress.both_edges,productok,'and',(19968,99584)),
        ('provider',provider.World(),provider.edges,provok,'strict',(33,35))]
for n,s,e,k,v,want in checks:
    x=closure(s,e,k,v)
    assert x==('complete',*want),(n,x)
    print(n,x)
r=json.loads((root/'formal/results.json').read_text())
for n,start,trans,check in [('evidence',formal.Evidence(),formal.evidence_edges,current),('effect',formal.Host(),formal.h_edges,effectok)]:
    for mode,z in r[n].items():
        if mode in ('strict','forget-budget:actual-cap-only'):continue
        x=closure(start,trans,check,mode)
        assert x==('violation',z['minimal_steps']),(mode,x)
        s=start
        for a in z['schedule']:s=dict(trans(s,mode))[a]
        assert not check(s)
        print(mode,x)
for mode,z in json.loads((root/'formal/provider.json').read_text()).items():
    if mode=='strict':continue
    x=closure(provider.World(),provider.edges,provok,mode)
    assert x==('violation',z['minimal_steps'])
    s=provider.World()
    for a in z['schedule']:s=dict(provider.edges(s,mode))[a]
    assert not provok(s)
    print(mode,x)
# Explicit changed-effect requirement witness outside the fixed-intent product envelope.
s=progress.Pair(formal.Evidence(),formal.Host())
seq=['host: durably reserve one dispatch slot',
     'host: submit nonrepeatable task to provider',
     'host: host commits one real simulated effect',
     'host: host provides terminal committed attestation',
     'review: publish new criterion contract g1',
     'review: obtain verified current A certificate',
     "review: receive PASS for Review(goal=1, parent=0, artifact=0, who='independent')",
     'review: accept this delivery; repeat allowed']
for act in seq:s=dict(progress.both_edges(s,'and'))[act]
assert s.e.receipt is not None and s.h.phase=='done' and progress.both_monitor(s,'and') is None
assert s.e.goal==1
print('PRODUCT-SCOPE-WITNESS: goal revision 1 accepts; only goal-0 effect was committed (if requirement changed, old intent cannot satisfy it).',s)
# Infer all aggregate fields independently from complete trace records and reconcile decision equivalence.
fr=json.loads((root/'faults/results.json').read_text())
fields=tuple(next(iter(fr['results'].values())).keys())
tr=fr['traces']
for p,summary in fr['results'].items():
    ts=[t for t in tr if t['policy']==p]
    assert len(ts)==72
    assert all(summary[c]==sum(bool(t[c]) for t in ts) for c in fields)
a=[t for t in tr if t['policy']=='proposal'];b=[t for t in tr if t['policy']=='conventional_manifest']
outcomes=['fixture','decision','observed_presence','sink_application_count','verified_stage','terminal_goal','sibling_completed','false_goal']
assert len(a)==len(b)==72 and all(all(x[f]==y[f] for f in outcomes) for x,y in zip(a,b))
for m,n in fr['identity_correct'].items():assert n==sum(t['accepted'] for t in fr['identity_traces'] if t['method']==m)
print('FAULTS: all aggregate counts rederived from records; strong decisions and outcomes pairwise identical, 72/72.')
