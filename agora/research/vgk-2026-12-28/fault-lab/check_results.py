"""Independent-of-lab, closed-form checker for complete JSON schedule records."""
import itertools,json,sys
from collections import Counter
from pathlib import Path
path=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).with_name('results.json')
r=json.loads(path.read_text())
worlds=set(itertools.product(['early','late','never'],['exact','lagged'],[False,True],[0,2,3],[False,True]))
policies={'conventional_manifest','proposal','serial_stop','unsafe_read_retry','unsafe_any_ttl'}
assert len(r['traces'])==360
coverage=Counter();correct=Counter()
for trace in r['traces']:
    f=trace['fixture'];p=trace['policy']
    o,read,barrier,ttl,dep=w=tuple(f[k] for k in ['original','read','barrier','ttl','dependent'])
    assert w in worlds and p in policies
    coverage[p,w]+=1
    b=barrier and p!='serial_stop'
    obs=o=='early' and (b or read=='exact')
    strong=p in ('conventional_manifest','proposal')
    if p=='serial_stop':should_accept=False
    elif p=='unsafe_read_retry':should_accept=True
    elif p=='unsafe_any_ttl':should_accept=obs or b or ttl>0
    elif strong:should_accept=obs or b or ttl>2
    retry=should_accept and not obs
    original_survives=o=='early' or (o=='late' and not b)
    # Any retry/first pair is separated by exactly 2 ticks; no event simulation.
    n=int(original_survives)+int(retry)-int(original_survives and retry and ttl>2)
    assert trace['sink_application_count']==n
    assert trace['verified_stage']==should_accept
    assert trace['false_goal']==(should_accept and n!=1)
    assert trace['terminal_goal']==should_accept
    assert trace['sibling_completed']==(p!='serial_stop' and (should_accept or not dep))
    if should_accept and n==1:correct[p]+=1
assert set(coverage)==set(itertools.product(policies,worlds)) and set(coverage.values())=={1}
assert len(r['identity_traces'])==24
ident_order=set(itertools.permutations([('X','first',1),('X','retry',2),('Y','first',2)]))
ident_types={'operation','payload_only','per_attempt','plan_version'}
seen=set()
for t in r['identity_traces']:
    m=t['method'];order=tuple(map(tuple,t['order']))
    assert (m,order) not in seen;seen.add((m,order));assert m in ident_types and order in ident_order
    theo=(Counter(X=1,Y=1) if m=='operation' else (Counter([order[0][0]]) if m=='payload_only' else Counter(X=2,Y=1)))
    assert Counter(t['rows'])==theo
    assert t['accepted']==(theo==Counter(X=1,Y=1))
assert seen==set(itertools.product(ident_types,ident_order))
print('PASS: 360/360 schedule/policy rows and 24/24 delivery-order/key rows; sound full completions:',dict(correct))
