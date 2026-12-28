"""Current-status interface; archives are not their own source of current truth.
Required independent inputs: historical package/contract pin, authority head, trusted clock.
A staging/review publisher must not equate hash identity with external authentication."""
from kernel import attrs,h,inspect,integer,keys,ok
from pathlib import Path
import json,sys

def verify_at(b,pins,head,clock):
    try:
        attrs(pins,'contract package','archive trust pin')
        # Verify archived history against its independently delivered package pin.
        prev=inspect(b,dict(pins,current=b['prior']))
        if prev['history']=='UNTRUSTED':return prev
        def report(status,reason):
            return dict(status=status,reason=reason,history=prev['history'],history_reason=prev['history_reason'])
        if head is None or clock is None:return report('HISTORICAL_ONLY','no authoritative current head or trusted clock')
        attrs(head,'contract active_package facts facts_digest observed_at valid_until','head format')
        attrs(clock,'now','trusted clock format')
        now=clock['now'];start=head['observed_at'];end=head['valid_until']
        ok(all(integer(x) for x in (now,start,end)) and start<end,'invalid authoritative clock window')
        if not(start<=now<end):return report('HISTORICAL_ONLY','no authoritative view covering trusted clock')
        ok(head['facts_digest']==h(head['facts']) and keys(head['facts'],'revision readings context verifier_versions effect'),'current snapshot digest/fields inconsistent')
        if head['contract']!=pins['contract'] or head['active_package']!=pins['package']:return report('STALE','archived release is not the active authority head')
        return inspect(b,dict(pins,current=dict(head['facts'],as_of=now)))
    except (KeyError,ValueError,TypeError,OverflowError,RecursionError) as e:
        return dict(status='REJECTED',reason='invalid external verification input: '+str(e),history='UNTRUSTED',history_reason='')
if __name__=='__main__':
    try:
        if len(sys.argv)!=5:raise ValueError()
        b,pins,head,clock=[json.loads(Path(f).read_text()) for f in sys.argv[1:]]
        result=verify_at(b,pins,head,clock)
    except (ValueError,OSError,UnicodeError,RecursionError):
        result=dict(status='REJECTED',history='UNTRUSTED',reason='unreadable or malformed input',history_reason='')
    print(json.dumps(result,sort_keys=True));sys.exit(0 if result['status']=='VERIFIED' else 1)
