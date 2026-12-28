from copy import deepcopy as dc
from test_suite import BASE,cases,create,dump
from anchored import verify_at
from kernel import h
import json
def split(t):
    f=dict(t['current']);now=f.pop('as_of');p={k:t[k] for k in ('package','contract')}
    hd={'contract':p['contract'],'active_package':p['package'],'facts':f,'facts_digest':h(f),'observed_at':20,'valid_until':101}
    return p,hd,{'now':now}
rows=[]
for i,(name,want) in enumerate(cases,1):
    b,t=create(i);p,hd,clock=split(t);o=verify_at(b,p,hd,clock)
    assert o['status']==want,(i,o);rows.append([name,want]);d=BASE/'evidence'
    for label,v in [('archive-pin',p),('active-head',hd),('trusted-clock',clock)]:dump(d/f'{i:02}-{label}.json',v)
for i,name,want,hist in [
(1,'legitimate newer active head identical facts','STALE','VERIFIED'),(2,'clock at evidence expiry','EXPIRED','VERIFIED'),
(3,'clock at head expiry','HISTORICAL_ONLY','VERIFIED'),(4,'no current head','HISTORICAL_ONLY','VERIFIED'),
(5,'no clock','HISTORICAL_ONLY','VERIFIED'),(6,'supplied facts disagree with authoritative head digest','REJECTED','UNTRUSTED'),
(7,'old trusted snapshot and clock do not establish real present','VERIFIED','VERIFIED')]:
    b,t=create(1);p,hd,clock=split(t)
    if i==1:hd['active_package']=h('next legitimate package')
    if i==2:clock['now']=60
    if i==3:clock['now']=101
    if i==4:hd=None
    if i==5:clock=None
    if i==6:hd['facts']['readings']=[1,1]
    o=verify_at(b,p,hd,clock);assert o['status']==want and o['history']==hist,(i,o)
    rows.append([name,want])
dump(BASE/'anchor-results.json',rows)
print(f'{len(cases)} original outcomes reproduced with explicit head and clock; {len(rows)-len(cases)} post-hoc head/clock controls reproduced.')
