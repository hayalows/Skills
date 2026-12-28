"""Python 3.8+; synthetic catalogue operations; no I/O to any service."""
from collections import Counter, defaultdict
from itertools import product, permutations
from pathlib import Path
import json

ROOT=Path(__file__).parent
def stop_serial(o):
    return 'wait', False, 'unconfirmed prior dispatch'

def conventional(o):
    # Manifest SOP: query -> certified present, or safely retry known-compatible requests.
    if o['seen']: return 'accept_present', True, 'ledger entry observed'
    if o['barrier']: return 'retry', True, 'final negative after old work drained'
    if o['ttl'] > o['max_separation']: return 'retry', True, 'stable key protected until later delivery'
    return 'wait', not o['dependent'], 'manual reconcile; unrelated item may proceed'

def proposal(o):
    # No reads of simulator state; distinguish presence, terminal absence, snapshot absence.
    knowledge=('present' if o['seen'] else ('closed_absent' if o['barrier'] else 'open_unknown'))
    if knowledge=='present': a,claim='accept_present','effect receipt'
    elif knowledge=='closed_absent': a,claim='retry','sink-enforced closed attempt plus exact absence'
    elif o['ttl']>o['max_separation']: a,claim='retry','capability: stable-intent retention covers all arrivals'
    else: a,claim='wait','no discharge of uncertainty'
    return a, (not o['dependent'] or a!='wait'), claim

def read_retry(o):
    return ('accept_present' if o['seen'] else 'retry'),True,'negative snapshot is treated as absence'
def short_ttl(o):
    if o['seen']: return 'accept_present',True,'positive observation'
    if o['barrier'] or o['ttl']>0: return 'retry',True,'any positive retention treated as sufficient'
    return 'wait',not o['dependent'],'insufficient evidence'
POLICIES={'serial_stop':stop_serial,'conventional_manifest':conventional,'proposal':proposal,
          'unsafe_read_retry':read_retry,'unsafe_any_ttl':short_ttl}

def exercise(world,pol):
    original,read,barrier,ttl,dependent=world
    rows=[];seen_at={};hist=['t-1 record intent X then lose original reply']
    def receive(when,attempt):
        if 'X' in seen_at and when-seen_at['X']<ttl:
            hist.append(f't{when} sink suppresses {attempt}');return
        seen_at['X']=when;rows.append((when,attempt))
        hist.append(f't{when} sink appends X from {attempt}')
    if original=='early': receive(0,'first')
    # The barrier, when offered and used, stops all still-pending originals atomically
    # at t1 and queries the sink. Plain positive reads are sound for append-only markers.
    use_barrier=barrier and pol!='serial_stop'
    seen=bool(rows) if use_barrier or read=='exact' else False
    if pol!='serial_stop':
        hist.append('t1 '+('fence old attempt and read' if use_barrier else read+' point read')+' returned '+str(seen))
    obs={'seen':seen,'barrier':use_barrier,'ttl':ttl,'max_separation':2,'dependent':dependent}
    action,sibling,reason=POLICIES[pol](obs);hist.append('t1 decide '+action+': '+reason)
    if action=='retry':receive(2,'retry')
    if sibling:hist.append('t2 sibling completed')
    accepted=action!='wait'
    if original=='late' and not use_barrier:receive(4,'first')
    if original=='late' and use_barrier:hist.append('t4 sink rejects fenced original')
    # Independent end-of-horizon scoring: the witness of truth is the row list, not
    # the controller's own receipt. A terminal decision cannot ignore a later duplicate.
    count=len(rows);sound=accepted and count==1;goal=accepted and sibling
    return dict(policy=pol,fixture=dict(original=original,read=read,barrier=barrier,ttl=ttl,dependent=dependent),
                observed_presence=seen,decision=action,reason=reason,sibling_completed=sibling,
                verified_stage=accepted,terminal_goal=goal,sink_application_count=count,
                truth_exactly_one=count==1,duplicate=count>1,unsound_stage=accepted and not sound,
                false_goal=goal and not (count==1 and sibling),
                open_unknown=not accepted,stranded_disjoint=not dependent and not sibling,events=hist)

def identity():
    out=[]
    msgs=[('X','first',1),('X','retry',2),('Y','first',2)]
    keyers={'operation':lambda x:('project-A',x[0]),
            'payload_only':lambda x:'same-content',
            'plan_version':lambda x:('project-A',x[0],x[2]),
            'per_attempt':lambda x:(x[0],x[1])}
    for method,k in keyers.items():
        for order in permutations(msgs):
            keys=set();rows=[]
            for m in order:
                key=k(m)
                if key not in keys: keys.add(key);rows.append(m[0])
            c=Counter(rows)
            out.append(dict(method=method,order=order,rows=rows,accepted=c==Counter(X=1,Y=1),
                            missing=any(c[g]==0 for g in ('X','Y')),duplicate=any(v>1 for v in c.values())))
    return out
def run():
    worlds=list(product(('early','late','never'),('exact','lagged'),(False,True),(0,2,3),(False,True)))
    traces=[exercise(w,p) for w in worlds for p in POLICIES]
    ident=identity()
    fields=['terminal_goal','duplicate','false_goal','stranded_disjoint','open_unknown','truth_exactly_one']
    stats={p:{k:sum(t[k] for t in traces if t['policy']==p) for k in fields} for p in POLICIES}
    ids={m:sum(x['accepted'] for x in ident if x['method']==m) for m in sorted({x['method'] for x in ident})}
    return dict(fixture_count=len(worlds),denominators={'fault_schedules_per_policy':72,'identity_orders_per_method':6},
                results=stats, identity_correct=ids, traces=traces, identity_traces=ident)
if __name__=='__main__':
    r=run();(ROOT/'results.json').write_text(json.dumps(r,indent=2,sort_keys=True)+'\n')
    print(json.dumps({k:v for k,v in r.items() if k not in ('traces','identity_traces')},indent=2,sort_keys=True))
