"""Run benign local intended flows using public candidate CLIs. No actual host, private journal edits or credential use."""
import json,hashlib,base64,tempfile,subprocess,os
from pathlib import Path
P=Path(__file__).resolve().parent
R=Path(tempfile.mkdtemp(prefix='argus-contract-'))
results=[]; trace=[]
def chk(k,val,expected):results.append({'name':k,'observed':val,'expected':expected,'pass':val==expected})
def cli(typ,op,d,arg=None,data=None):
    x=['node',str(P/(typ+'-src')/'agora/scripts/agora.mjs'),{'c1':'data-relay-lab','b1':'capsule-lab'}[typ],op,str(d)]
    if arg is not None:x.append(str(arg))
    res=subprocess.run(x,input=json.dumps(data) if data is not None else None,capture_output=True,text=True,timeout=25)
    try:y=json.loads(res.stdout)
    except ValueError:y={'status':'unparsed','stderr':res.stderr}
    trace.append({'lab':typ,'op':op,'code':res.returncode,'status':y.get('status'),'log':y,'stderr':res.stderr})
    if res.returncode:raise RuntimeError(f'{op}: {res.stderr} {y}')
    return y
def b64blob(key,b):
    return {key+'B64':base64.b64encode(b).decode(),key+'Digest':hashlib.sha256(b).hexdigest()}
def put(p,x):p.write_text(json.dumps(x))
def b1(label,vals):
    d=R/label;d.mkdir(mode=0o700);inp=d/'in.json'
    spec={'mode':'agora-data-pilot-v1','workload':'integer-reconciliation','maxSessions':4,'maxUnits':4,'maxAttempts':1,'criteria':[{'id':i,'deps':[],'values':list(v),'serviceMs':0} for i,v in zip(['A','B'],vals)]};put(inp,spec)
    z=cli('b1','run',d,inp);s=cli('b1','status',d);chk(label+'.completion',z['status'],'complete');chk(label+'.readback',s['status'],'complete')
    # input is the owner's ordinary plan outside private run state. Plan changes intentionally before next run.
    spec['criteria'][0]['values'][0]+=1;put(inp,spec)
    revised=cli('b1','status',d);chk(label+'.original-owner-plan-revision-invalidates-checkpoint',revised['status'],'stale')
    return z
def c1(label,vals):
    d=R/label;d.mkdir(mode=0o700);inp=d/'in.json';spec={'protocol':'agora-c1-integer-roots-v1','width':1,'maxSessions':4,'maxUnits':4,'maxAttempts':1,'deadlineMs':900000,'route':{'host':'fixture','requestedModel':'offline-contract','requestedEffort':'none','requestedTier':'local','license':'owner-licensed-plan'},'criteria':[{'id':i,'values':list(v)} for i,v in zip(['A','B'],vals)],'stopOnUnknown':True};put(inp,spec)
    z=cli('c1','run',d,inp);early=[];first=None
    for n in range(4):
        offer=z['offers'][0];t=offer['ticket'];g=cli('c1','host-intent',d,t);p=g['packet'];common={'ticket':t,'intentId':g['intentId'],'packetDigest':g['packetDigest'],'routeDigest':g['routeDigest'],**b64blob('observation',b'synthetic local transcript')}
        identity={'hostRoleId':'role-'+t,'hostExecutionId':'exec-'+t}
        admit={**common,'outcome':'admitted',**identity}
        a=cli('c1','host-admission',d,t,admit)
        result=({'ticket':t,'inputDigest':p['inputDigest'],'sum':sum(p['input']['values'])} if p['role']=='producer' else {'ticket':t,'criterion':p['criterion'],'evidenceDigest':p['evidenceDigest'],'verdict':'pass','reason':'I recomputed the integer sum and compared the staged value.'})
        f={**common,**identity,'outcome':'completed','finalEventId':'evt-'+t,'singleTurn':True,'exactExecution':True,'untruncated':True,'noTools':True,**b64blob('rawFinal',json.dumps(result).encode())}
        ret=cli('c1','host-final',d,t,f);early.extend([g['seal'],a['seal'],ret['seal']])
        trueOutput=(p['role']!='reviewer' or sum(p['input']['values'])==p['artifact']['value']);chk(label+'.arithmetic'+str(n),trueOutput,True)
        if first is None:first=(t,f)
        z=cli('c1','advance',d)
    chk(label+'.no-premature-seals',sum(x is not None for x in early),0);chk(label+'.complete',z['status'],'complete')
    chk(label+'.two-specific-accepted',sorted(z['accepted']),['A','B']);chk(label+'.distinct-producer-reviewer-count',len({g['hostRoleId'] for g in z['ledger']}),4)
    dup=cli('c1','host-final',d,*first);chk(label+'.duplicate',dup['witnessDisposition'],'duplicate');chk(label+'.no-head-change',dup['head'],z['head'])
    spec['criteria'][0]['values'][0]+=1;put(inp,spec)
    revised=cli('c1','status',d);chk(label+'.immutable-copy-continues-original-goal',revised['seal']['proof'],z['seal']['proof'])
    return z
# Public demonstration input. Private qualification vectors are NOT redistributed.
vals=[[17,-3,6],[89,-40,5,-10]]
try:
    x=[b1(k,vals) for k in ('b1-alpha','b1-beta')]
    y=[c1(k,vals) for k in ('c1-alpha','c1-beta')]
    chk('C1-independent-run-ids-distinct',len({z['runId'] for z in y}),2)
    chk('C1-independent-seals-distinct',len({z['seal']['proof'] for z in y}),2)
    chk('C1-independent-input-plan-digest-same',len({z['planDigest'] for z in y}),1)
    chk('C1-independent-receipts-distinct',len({z['accepted'][s]['receipt'] for z in y for s in ('A','B')}),4)
    chk('B1-independent-receipts-distinct',len({z['accepted'][s]['receipt'] for z in x for s in ('A','B')}),4)
finally:
    (P/'run-workdir-private.txt').write_text(str(R));(P/'candidate-trace-private.json').write_text(json.dumps(trace));(P/'candidate-controls.json').write_text(json.dumps({'checks':results,'passed':sum(x['pass'] for x in results),'total':len(results),'cli_calls':len(trace),'independent_fixture_runs':4},indent=2));print((P/'candidate-controls.json').read_text())
