"""Preserve actual, synthetic outcome traces. No external requests, no live identities."""
from adapter import Ledger, Reject
import json,os,tempfile
def record(name,run):
    with tempfile.TemporaryDirectory() as t:
        l=Ledger(os.path.join(t,'s')); grant=dict(goal='return 7',revision='r1',allowed=['relay','native'],required=['artifact'])
        l.create(grant,2,10); l.reserve('native',['artifact','poll'],'Requested-M','ultra',5,grant)
        verdict=run(l,grant)
        out=dict(scenario=name,outcome=verdict,next=l.next(),snapshot=l.state(),actions=[json.loads(x[0]) for x in l.db.execute('select v from timeline order by n')]); l.db.close()
        return out
def late(l,g):
    l.hear(1,'native:ingress','h','handle','ABC')
    l.hear(1,'native:ingress','p','chunk','{');l.take_poll();l.hear(1,'native:ingress','p','chunk','{')
    l.hear(1,'native:ingress','final','candidate',{'artifact':'7','worker':'A'}); return l.check('offline B',lambda g,a:a=='7')
def unknown(l,g):
    l.hear(1,'native:local','e','stderr',{'exit':1,'bytes':197})
    try: l.reserve('relay',['artifact'],'Other-M','medium',5,g)
    except Reject as e: return str(e)
def wrong(l,g):
    l.hear(1,'native:ingress','final','candidate',{'artifact':'8','worker':'A'});return l.check('offline B',lambda g,a:a=='7')
def false_oracle(l,g):
    l.hear(1,'native:ingress','final','candidate',{'artifact':'8','worker':'A'})
    r=l.check('offline B',lambda g,a: a.isdecimal()); return r+' (incorrect by external 7 test): oracle misses semantics'
def bad_trust(l,g):
    simulated_effects=['native']   # hidden from the ledger; double falsely calls this a trusted preflight rejection
    l.hear(1,'native:local','e','preflight_rejected','claimed not sent')
    l.reserve('relay',['artifact'],'Other-M','medium',5,g); simulated_effects.append('relay')
    return 'hidden world executed '+','.join(simulated_effects)+': correctness requires truthful no-dispatch boundary'
if __name__=='__main__':
    print(json.dumps([record(n,r) for n,r in [('delayed-delivery',late),('ambiguous-nonzero-exit',unknown),('wrong-artifact',wrong),('known-limit-correlated-oracle',false_oracle),('known-limit-false-trusted-non-dispatch',bad_trust)]],indent=2))
