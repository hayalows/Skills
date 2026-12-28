"""Independent conventional implementation: full manual-style checklist over the pinned
release; no incremental state, no scheduling. Does not call the kernel checker.
Uses the same canonical serialization and trusted external issuer/clock as VGK."""
from kernel import h
def eligible(b,t):
    try:
        p=b['contract'];s=t['current'];r=b['receipts'];a=b['artifacts']
        if h(b)!=t['package'] or h(p)!=t['contract']:return False
        if s['effect']!='settled':return False
        if set(r)!=set(a) or set(a)!={'normalize','classify','audit'}:return False
        if p['order']!=['normalize','classify'] or p['nodes']!={'normalize':[],'classify':['normalize']}:return False
        v=sum(s['readings']);flag=(v>=p['threshold'] if p['inclusive'] else v>p['threshold'])
        if h(a)!=h({'normalize':v,'classify':flag,'audit':{'total':v,'over':flag}}):return False
        people=p['participants'];employed=set()
        for name,dependencies in (('normalize',[]),('classify',['normalize']),('audit',['normalize','classify'])):
            e=r[name];k=e['reviewer'];x=e['checker'];u=e['producer']
            if not (x in people['checker'] and u in people['producer'] and k in people['integrator' if name=='audit' else 'reviewer'] and len({k,x,u})==3):return False
            if name=='audit' and k in employed:return False
            employed.update((k,x,u))
            if not (e['checked'] is True and e['reviewed'] is True and e['goal']==t['contract'] and e['node']==name and e['artifact']==h(a[name]) and isinstance(e['attempt'],int) and e['attempt']>0):return False
            if not(e['revision']==s['revision'] and e['issued']<=s['as_of']<e['expires']):return False
            if type(e['revision']) is not int or any(not(r[d]['issued']<=e['issued']<r[d]['expires']) for d in dependencies):return False
            if e['deps']!={d:h(r[d]) for d in dependencies}:return False
            if e['context']!=h([name,s['context'],s['readings'] if name=='normalize' else None,s['revision'],s['verifier_versions'][name]]):return False
        return True
    except (KeyError,ValueError,TypeError):return False
