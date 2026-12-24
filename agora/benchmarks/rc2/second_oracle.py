"""Outside-worker exact checker using subset DP with a full completion-time frontier.
Run: python3 second_oracle.py input.json [schedule.json]. No third-party packages.
"""
import json,sys
def solve(p):
    jobs={j['id']:j for j in p['jobs']}; n=len(jobs)
    windows={t for a,b in p['windows'] for t in range(a,b)}
    needs={i:{a for a,b in p['edges'] if b==i} for i in jobs}
    # Fixed (mask,last,time): smaller partial cost dominates; on a cost tie the
    # lexical prefix suffices. Different times are never merged or discarded.
    layer={(0,-1,0):(0,())};visited=0
    for _ in range(n):
        nxt={}
        for (mask,last,clock),(penalty,prefix) in layer.items():
            visited+=1
            for i,j in jobs.items():
                if mask&(1<<i) or any(not mask&(1<<a) for a in needs[i]): continue
                setup=0 if last==-1 else p['setup'][jobs[last]['family']][j['family']]
                duration=setup+j['duration'];begin=max(clock,j['release'])
                while any(t in windows for t in range(begin,begin+duration)):begin+=1
                end=begin+duration
                key=(mask|(1<<i),i,end);value=(penalty+j['weight']*max(0,end-j['due']),prefix+(i,))
                if key not in nxt or value<nxt[key]: nxt[key]=value
        layer=nxt
    cost,end,seq=min((cost,t,seq) for (_,_,t),(cost,seq) in layer.items())
    return {'order':list(seq),'cost':cost,'end':end}
if __name__=='__main__':
    with open(sys.argv[1],encoding='utf-8') as f: answer=solve(json.load(f))
    if len(sys.argv)>2:
        with open(sys.argv[2],encoding='utf-8') as f: actual=json.load(f)
        if actual!=answer: sys.exit('Independent subset DP disagrees with submitted schedule')
    else: print(json.dumps(answer))
