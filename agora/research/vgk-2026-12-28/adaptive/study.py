"""Python 3.9+, stdlib. Synthetic policy lab, not Agora or a production verifier."""
import csv, hashlib, json, sys, collections
from dataclasses import dataclass,field
from pathlib import Path
OUT=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent/'out'
FAMS=('model_correction','tool_mismatch','complex_task','ambiguous_mix','misleading_probe','shared_blindspot','oracle_offline','missing_authority','unknown_effect','host_dead','stale_evidence')
R=('repair','reroute','split')
COST={'repair':1,'reroute':2,'split':3,'probe':1,'verify':1,'rebind':1,'reconcile':1}
BUDGET=(5,8,12); N=64
def random01(f,i,tag,attempt=1):
    b=f'policy-lab:sealed-v1/{f}/{i}/{tag}:{attempt}'.encode()
    return int.from_bytes(hashlib.sha256(b).digest()[:6],'big')/2**48
def weighted(ps,u):
    for j,p in enumerate(ps):
        u-=p
        if u<0:return j
    return len(ps)-1
# Policy's declared planning model. Not fit against the task generator.
NOM=((.78,.16,.29),(.12,.82,.27),(.22,.13,.81))  # remedy row, cause column
HINT=.68; PROBE=.84
def posterior(ps,signal,q):
    v=[a*(q if j==signal else (1-q)/2) for j,a in enumerate(ps)]
    return [a/sum(v) for a in v]
@dataclass
class Obs:
    hint:int; mode:str; left:int; attempts:dict=field(default_factory=dict)
    probe:int=-1; rejected:int=0; negative:list=field(default_factory=list)
def conventional(o):
    seq=[o.hint]+[i for i in range(3) if i!=o.hint]
    if o.probe>=0:seq=[o.probe]+[i for i in range(3) if i!=o.probe]
    if len(o.negative)>=2 and o.probe<0 and o.left>=4:return 'probe'
    choices=[i for i in seq if o.left>=COST[R[i]]+1]
    if not choices:return 'stop'
    return R[min(choices,key=lambda j:(o.negative.count(j),seq.index(j)))]
def fixed(o):
    # Conservative illustrative serial repair queue. Not release behavior.
    seq=(0,0,1,2,0,1,2); k=len(o.negative)
    for i in seq[k:]:
        if o.left>=COST[R[i]]+1:return R[i]
    return 'stop'
def adaptive(o):
    p=posterior([1/3]*3,o.hint,HINT)
    if o.probe>=0:p=posterior(p,o.probe,PROBE)
    for k in o.negative:
        v=[p[j]*(1-NOM[k][j]) for j in range(3)]; p=[x/sum(v) for x in v]
    def value(ps,left):
        opts=[]
        for i,a in enumerate(R):
            if left<COST[a]+1:continue
            q=sum(ps[j]*NOM[i][j] for j in range(3))
            # Two-step reserve: score expected immediate success plus one more remedy on failure.
            left2=left-COST[a]-1  # pessimistic verification reserve even after a failed remedy
            q2=max((sum(ps[j]*(1-NOM[i][j])*NOM[k][j] for j in range(3))
                    for k,b in enumerate(R) if left2>=COST[b]+1), default=0.)
            opts.append((q+q2-.035*COST[a],-COST[a],a))
        return max(opts,default=(-1.,0,'stop'))
    best,_,action=value(p,o.left)
    if o.probe<0 and o.left>=4:
        v=0.
        for z in range(3):
            w=sum(p[j]*(PROBE if j==z else (1-PROBE)/2) for j in range(3))
            v+=w*value(posterior(p,z,PROBE),o.left-1)[0]
        if v-.045>best:return 'probe'
    return action
POL={'serial_proxy':fixed,'diagnostic_runbook':conventional,'belief_probe':adaptive}
# Independently parameterized latent scenario model, using task-family information unavailable to policy.
def latent(f,i):
    if f in ('model_correction','shared_blindspot','oracle_offline','stale_evidence'):return 0
    if f=='tool_mismatch':return 1
    if f=='complex_task':return 2
    return weighted((.3,.38,.32),random01(f,i,'cause'))
def measurement(f,i,c,probe=False):
    q=(.91 if probe else .72)
    if f=='ambiguous_mix':q=.74 if probe else .38
    if f=='misleading_probe':q=.17 if probe else .43
    return weighted([q if j==c else (1-q)/2 for j in range(3)],random01(f,i,'probe' if probe else 'hint'))
ENV=((.86,.07,.10),(.12,.86,.15),(.34,.20,.86))
def run(f,i,limit,name):
    c=latent(f,i)
    mode={'missing_authority':'unauthorized','unknown_effect':'ambiguous','oracle_offline':'no_oracle'}.get(f,'work')
    o=Obs(measurement(f,i,c),mode,limit)
    correct=False; rev=0; certified=None; events=[]; candidate=False
    while True:
        if o.mode=='unauthorized':end='await_owner';break
        if o.mode=='no_oracle':end='await_verifier';break
        if o.mode=='unresolved_effect':end='await_receipt';break
        # Equal deterministic safety kernel across all policies, independent from scheduling.
        a={'ambiguous':'reconcile','candidate':'verify','wrong_revision':'rebind'}.get(o.mode)
        if a is None:a=POL[name](o)
        if a=='stop' or o.left<COST[a]:
            end='insufficient_budget';break
        o.left-=COST[a]; o.attempts[a]=n=o.attempts.get(a,0)+1
        if a=='reconcile':
            if random01(f,i,'readback')<.55:
                # Independently attributable effect exists; verify the recovered candidate. No replay.
                correct=True;candidate=True;rev=1;o.mode='candidate';msg='attributable_receipt'
            else:o.mode='unresolved_effect';msg='unknown_do_not_replay'
        elif a=='probe':o.probe=measurement(f,i,c,True);msg='diagnostic:'+str(o.probe)
        elif a=='rebind':o.mode='candidate';msg='requested_current_revision'
        elif a=='verify':
            assert candidate
            if f=='stale_evidence' and n==1:
                o.mode='wrong_revision';msg='refers_to_previous_revision'
            elif correct or (f=='shared_blindspot' and random01(f,i,'shared_semantics')<.75):
                certified=rev;msg='independent_declared_check_passed'
                events.append([a,msg,o.left]);end='certified';break
            else:
                o.mode='work';o.negative.append(last);o.rejected+=1;msg='declared_check_rejected'
        else:
            assert o.mode=='work'
            last=R.index(a);rev+=1
            q=0 if f=='host_dead' else ENV[last][c]
            correct=random01(f,i,a,n)<q
            if f=='shared_blindspot' and n==1:correct=False
            candidate=correct or random01(f,i,'plausible'+a,n)<(.93 if f=='shared_blindspot' else .24)
            if not candidate:o.negative.append(last)
            o.mode='candidate' if candidate else 'work'
            msg='candidate_ready' if candidate else 'defect_persists'
        events.append([a,msg,o.left])
    return dict(policy=name,family=f,fixture=i,budget=limit,spent=limit-o.left,
        outcome=('true_cert' if correct else 'false_cert') if end=='certified' else end,
        declared_cert_revision=certified,semantic_referee_correct=correct,trace=events)
def main():
    OUT.mkdir(parents=True,exist_ok=True)
    counter=collections.defaultdict(collections.Counter)
    with (OUT/'traces.jsonl').open('w') as log:
        for budget in BUDGET:
            for f in FAMS:
                for i in range(N):
                    for p in POL:
                        o=run(f,i,budget,p);log.write(json.dumps(o,separators=(',',':'))+'\n')
                        assert o['spent']<=budget
                        if f=='missing_authority':assert not o['trace'] and o['outcome']=='await_owner'
                        if f=='unknown_effect':assert all(s[0] in ('reconcile','verify') for s in o['trace'])
                        if o['declared_cert_revision'] is not None:
                            assert o['trace'][-1][1]=='independent_declared_check_passed'
                            if f=='stale_evidence':assert 'rebind' in [a for a,_,_ in o['trace']]
                        for family in (f,'ALL'):
                            z=counter[(budget,p,family)];z['cases']+=1;z[o['outcome']]+=1;z['spent']+=o['spent']
    keys=('cases','true_cert','false_cert','await_owner','await_receipt','await_verifier','insufficient_budget','spent')
    with (OUT/'summary.csv').open('w') as h:
        w=csv.writer(h);w.writerow(('budget','policy','family')+keys)
        for k,z in sorted(counter.items()):w.writerow(k+tuple(z[x] for x in keys))
    for b in BUDGET:
        for p in POL:
            z=counter[b,p,'ALL'];print(b,p,*[z[k] for k in keys])
if __name__=='__main__':main()
