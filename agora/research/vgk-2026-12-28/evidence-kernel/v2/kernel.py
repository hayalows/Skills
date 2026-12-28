"""Offline evidence verifier for a frozen, tiny synthetic DSL; python >= 3.9, stdlib.
Manifest publisher and transport of trusted pin/current view are out of scope.
No shell, plugins, network, providers, eval or effect replay."""
import argparse, hashlib, json, re
from pathlib import Path

def blob(x):
    return json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False).encode()
def h(x): return hashlib.sha256(blob(x)).hexdigest()
def ok(b,s):
    if not b: raise ValueError(s)
def keys(x,s): return type(x) is dict and set(x)==set(s.split())
def integer(x): return type(x) is int and abs(x)<=10**9
def attrs(x,s,why): ok(keys(x,s),why)
def body(text): return text
class Stale(ValueError): pass
class Expired(ValueError): pass
class Pending(ValueError): pass

def rules(c):
    attrs(c,'version text nodes order threshold inclusive integration effect required_context participants','bad contract')
    ok(integer(c['version']) and c['version']==1 and type(c['text']) is str,'schema')
    ok(c['order']==['normalize','classify'] and c['nodes']=={'normalize':[],'classify':['normalize']} and c['integration']=='audit' and c['effect']=='synthetic-ledger','unsupported graph or contract')
    ok(integer(c['threshold']) and type(c['inclusive']) is bool and c['required_context']=='scale-v1','unsupported predicate/context')
    p=c['participants']; attrs(p,'producer checker reviewer integrator','principal policy')
    ok(all(type(v) is list and len(v)>0 and all(type(t) is str and len(t)>0 for t in v) for v in p.values()),'principal policy')

def fact_valid(s):
    attrs(s,'revision readings context verifier_versions effect as_of','facts shape')
    ok(integer(s['revision']) and s['revision']>0 and integer(s['as_of']) and type(s['readings']) is list and 0<len(s['readings'])<=100 and all(integer(x) for x in s['readings']),'fact types')
    ok(s['context']=='scale-v1' and s['effect'] in ('settled','unknown','failed'),'unsupported world state')
    v=s['verifier_versions'];attrs(v,'normalize classify audit','policy versions')
    ok(all(isinstance(z,str) and z for z in v.values()),'version types')
def context(n,s):
    return h([n,s['context'],s['readings'] if n=='normalize' else None,s['revision'],s['verifier_versions'][n]])
def receipt_shape(r):
    attrs(r,'node goal revision context deps artifact producer checker reviewer checked reviewed issued expires attempt','INCOMPLETE: receipt fields')
    ok(integer(r['revision']) and r['revision']>0,'INCOMPLETE: non-integer revision')
    ok(r['checked'] is True and r['reviewed'] is True,'INCOMPLETE: attestation absent')
    ok(integer(r['issued']) and integer(r['expires']) and r['issued'] < r['expires'] and integer(r['attempt']) and r['attempt']>0,'INCOMPLETE: receipt validity')
    ok(type(r['deps']) is dict and type(r['artifact']) is str,'INCOMPLETE: bindings')
def attest(n,r,s,c):
    receipt_shape(r)
    ok(n==r['node'] and r['goal']==h(c),'wrong obligation/contract')
    p=c['participants']
    ids=[r['producer'],r['checker'],r['reviewer']]
    for role,pid in zip(('producer','checker','integrator' if n=='audit' else 'reviewer'),ids):
        ok(type(pid) is str and pid in p[role],'unapproved role/identity')
    ok(len(set(ids))==3,'not independent')
    if r['issued']>s['as_of']: raise Pending('future receipt')
    if r['expires']<=s['as_of']: raise Expired('evidence expired: '+n)
    if s['revision']!=r['revision'] or r['context']!=context(n,s):raise Stale('context/revision changed: '+n)

def pred(n,c,s,a):
    if n=='normalize':return integer(a[n]) and a[n]==sum(s['readings'])
    if n=='classify':
        return type(a[n]) is bool and a[n]==(a['normalize']>=c['threshold'] if c['inclusive'] else a['normalize']>c['threshold'])
    y=a[n];return keys(y,'total over') and integer(y['total']) and type(y['over']) is bool and y['total']==a['normalize'] and y['over']==a['classify']
def release(b,s):
    c=b['contract'];rules(c);fact_valid(s);rs=b['receipts'];arts=b['artifacts']
    ok(type(rs) is dict and type(arts) is dict,'receipt map')
    nodes=c['order']+[c['integration']]
    if not(set(nodes)<=set(arts) and set(nodes)<=set(rs)):raise Pending('obligation or seal missing')
    ok(set(rs)==set(arts)==set(nodes),'unrecognized obligation')
    if s['effect']!='settled':raise Pending('required effect '+s['effect'])
    for n in nodes:
        r=rs[n];attest(n,r,s,c)
        dep=c['order'] if n=='audit' else c['nodes'][n]
        expected={d:h(rs[d]) for d in dep}
        if r['deps']!=expected:raise Stale('dependency receipt changed: '+n)
        ok(all(rs[d]['issued']<=r['issued']<rs[d]['expires'] for d in dep),'dependency receipt not yet available or expired at downstream issue: '+n)
        ok(r['artifact']==h(arts[n]),'artifact differs: '+n)
        ok(pred(n,c,s,arts),'predicate rejected: '+n)
    # This policy explicitly requires a final reviewer distinct from every prior principal.
    ok(all(rs['audit']['reviewer'] not in (rs[n]['producer'],rs[n]['checker'],rs[n]['reviewer']) for n in c['order']),'integration not independent')
    return 'VERIFIED'
def run(f,*args):
    try:return f(*args),''
    except Stale as e:return 'STALE',str(e)
    except Expired as e:return 'EXPIRED',str(e)
    except Pending as e:return 'BLOCKED',str(e)
    except (ValueError,TypeError,KeyError,OverflowError) as e:return 'REJECTED',str(e)
def inspect(bundle,trust):
    try:
        attrs(trust,'contract package current','trust input')
        attrs(bundle,'format contract receipts artifacts prior','bundle shape')
        ok(integer(bundle['format']) and bundle['format']==1 and h(bundle)==trust['package'] and h(bundle['contract'])==trust['contract'],'trusted anchor mismatch')
        rules(bundle['contract']);fact_valid(trust['current']);fact_valid(bundle['prior'])
        cur=trust['current']; old=bundle['prior']
        ok(cur['as_of']>=old['as_of'] and cur['revision']>=old['revision'],'current snapshot behind history')
        past,pmsg=run(release,bundle,old); now,msg=run(release,bundle,cur)
        return {'status':now,'history':past,'reason':msg,'history_reason':pmsg}
    except (ValueError,TypeError,KeyError,OverflowError) as e:return {'status':'REJECTED','history':'UNTRUSTED','reason':str(e),'history_reason':''}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('bundle');p.add_argument('trusted');args=p.parse_args()
    try:
        b,t=(json.loads(Path(f).read_text()) for f in (args.bundle,args.trusted));result=inspect(b,t)
    except (ValueError,OSError,UnicodeError,RecursionError) as e:
        result={'status':'REJECTED','history':'UNTRUSTED','reason':'unreadable or malformed input','history_reason':''}
    print(json.dumps(result,sort_keys=True));raise SystemExit(0 if result['status']=='VERIFIED' else 1)
