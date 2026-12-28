"""Run with python3 tests.py [new output folder]. No provider or effect executor."""
import copy,hashlib,json,multiprocessing as mp,os,subprocess,sys,traceback
from pathlib import Path
from core import Store,Denied,digest,enc,intent,proof,signature
from verify_export import verify

HERE=Path(__file__).resolve().parent
out=Path(sys.argv[1]) if len(sys.argv)>1 else HERE/'evidence'
out.mkdir(exist_ok=False,parents=True)
X=intent('X',['asset:A'],'reserved marker blue')
Y=intent('Y',['asset:A'],'reserved marker red',['X'])
Z=intent('Z',['asset:B'],'reserved marker green')
P=intent('P',['asset:C'],'reserved marker yellow')
Q=intent('Q',['asset:D'],'reserved marker violet')

def cmd(s,op,**kw):return s.apply(s.view()['head'],op,**kw)
def start(s,goal,items,cap=5):
 cmd(s,'init',run=s.path.name,limit=cap);revise(s,goal,items)
def revise(s,name,intents):return cmd(s,'revise',goal=name,intents=intents)
def reserve(s,i):return cmd(s,'reserve',revision=s.view()['state']['rev'],id=i)
def settle(s,i):
 e=s.view()['state']['effects'][i]
 return cmd(s,'settle',id=i,sig=e['sig'],witness=digest({'syntheticApplied':e['sig']}))
def currentproof(s):return proof(s.view()['state'])
def review(s):return cmd(s,'accept',review=currentproof(s))
def descriptor(s):
 v=s.view();state=v['state'];return {'head':v['head'],'revision':state['rev'],'goal_accepted':state['accepted'] is not None,'slots':state['spent'],'limit':state['limit'],'effect_states':{k:e['status'] for k,e in state['effects'].items()}}
def rejected(s,reason,f):
 before=s.view()
 try:f()
 except Denied as e:
  assert reason in str(e),(reason,str(e));after=s.view();assert before==after,'denial changed state'
  return {'expected':reason,'observed':str(e),'head_unchanged':True}
 raise AssertionError('unexpected authorization: '+reason)

def old_pending_review(s):
 start(s,'initial',[X]);reserve(s,'X');settle(s,'X')
 b=currentproof(s);head=s.view()['head'];revise(s,'changed purpose',[X]);events=[]
 events.append(rejected(s,'stale snapshot',lambda:s.apply(head,'accept',review=b)))
 events.append(rejected(s,'review revision',lambda:cmd(s,'accept',review=b)))
 assert currentproof(s)!=b
 review(s)
 return events

def different_effect(s):
 start(s,'blue',[X]);reserve(s,'X');settle(s,'X');old=review(s)['state']['accepted'];receipt0=s.view()['state']['effects']['X']['receipt']
 revise(s,'red needs explicit ordered authority',[intent('Y',['asset:A'],'reserved marker red')])
 a=rejected(s,'not all current effects',lambda:cmd(s,'accept',review=old))
 b=rejected(s,'missing explicit acknowledged',lambda:reserve(s,'Y'))
 revise(s,'red explicitly follows blue',[Y]);reserve(s,'Y')
 c=rejected(s,'not all current effects',lambda:cmd(s,'accept',review=old))
 d=rejected(s,'synthetic witness invalid',lambda:cmd(s,'settle',id='Y',sig=signature(X),witness=digest({'syntheticApplied':signature(X)})))
 settle(s,'Y');review(s);new=s.view()['state']
 assert new['accepted']['effects'][0][0]=='Y' and new['effects']['X']['receipt']==receipt0 and new['effects']['Y']['receipt']!=receipt0 and new['spent']==2
 return [a,b,c,d]

def unknown_overlap(s):
 start(s,'blue pending',[X]);reserve(s,'X');cmd(s,'stop');revise(s,'other approved work',[Y,Z]);cmd(s,'resume')
 a=rejected(s,'overlap with unresolved',lambda:reserve(s,'Y'));reserve(s,'Z');settle(s,'Z')
 assert s.view()['state']['effects']['X']['status']=='unknown' and not currentproof(s)
 revise(s,'same uncertain effect',[X]);b=rejected(s,'own effect unresolved',lambda:reserve(s,'X'))
 return [a,b]

def exact_reuse(s):
 start(s,'first',[X]);reserve(s,'X');settle(s,'X');old=review(s)['state']['accepted'];receipt=s.view()['state']['effects']['X']['receipt']
 revise(s,'new review scope',[X]);assert s.view()['state']['accepted'] is None
 a=rejected(s,'review revision',lambda:cmd(s,'accept',review=old));reuse=reserve(s,'X')
 assert reuse['response']=={'decision':'reuse','receipt':receipt} and reuse['state']['spent']==1
 b=rejected(s,'immutable intent collision',lambda:revise(s,'changed same identity',[intent('X',['asset:A'],'altered')]))
 review(s)
 return [a,b,{'reuse':reuse['response'],'slots':reuse['state']['spent']}]

def reserve_worker(eng,path,head,rev,id,barrier,queue,die_after=False):
 if barrier:barrier.wait()
 s=Store(eng,path)
 try:
  r=s.apply(head,'reserve',revision=rev,id=id);queue.put({'id':id,'result':'admitted','slot':r['state']['spent']})
 except Denied as e:queue.put({'id':id,'result':'denied','reason':str(e)})
 # Fixture owns the process. Reservation persisted even if this actor returns no effect result.
 if die_after:os._exit(0)
def conservation(s):
 start(s,'three independent effects',[X,Z,P],cap=2)
 view=s.view();p=mp.Process(target=reserve_worker,args=(s.engine,str(s.path),view['head'],view['state']['rev'],'X',None,None,False))
 # Child process exits without a completion witness; queue used normally, nothing beyond reserve.
 q=mp.Queue();p=mp.Process(target=reserve_worker,args=(s.engine,str(s.path),view['head'],view['state']['rev'],'X',None,q,False));p.start();p.join(8);assert p.exitcode==0
 output=q.get(timeout=2);assert output['result']=='admitted'
 new=Store(s.engine,s.path)
 assert new.view()['state']['spent']==1
 cmd(new,'stop');cmd(new,'resume');assert new.view()['state']['effects']['X']['status']=='unknown'
 reserve(new,'Z');settle(new,'Z');a=rejected(new,'lifetime budget exhausted',lambda:reserve(new,'P'))
 revise(new,'only other effect',[P]);b=rejected(new,'lifetime budget exhausted',lambda:reserve(new,'P'))
 return [output,a,b]

def concurrent_last(s):
 start(s,'two independent effects',[P,Q],cap=1);v=s.view();barrier=mp.Barrier(2);q=mp.Queue()
 children=[mp.Process(target=reserve_worker,args=(s.engine,str(s.path),v['head'],v['state']['rev'],i,barrier,q)) for i in ('P','Q')]
 for c in children:c.start()
 for c in children:
  c.join(10)
  if c.is_alive():c.terminate();c.join();raise AssertionError('concurrency deadline')
  assert c.exitcode==0
 ret=[q.get(timeout=2),q.get(timeout=2)]
 assert sum(d['result']=='admitted' for d in ret)==1 and s.view()['state']['spent']==1
 loss=next(d for d in ret if d['result']=='denied')
 assert loss['reason']=='stale snapshot CAS'
 again=rejected(s,'lifetime budget exhausted',lambda:reserve(s,loss['id']))
 return ret+[again]

def stale_even_same_revision(s):
 start(s,'disjoint effects',[P,Q]);old=s.view();reserve(s,'P');assert s.view()['state']['rev']==old['state']['rev']
 a=rejected(s,'stale snapshot',lambda:s.apply(old['head'],'reserve',revision=old['state']['rev'],id='Q'))
 reserve(s,'Q')
 return [a]

def verify_is_readonly(s):
 start(s,'first',[X]);reserve(s,'X');settle(s,'X');review(s)
 bundle=s.export();path=s.path/'export.json';path.write_text(enc(bundle));anchor=bundle['head']
 revise(s,'later contract',[Z]);v=s.view();hash_before=digest(v)
 # Executable receives exactly the portable JSON and trusted historical anchor. No store open.
 env={**os.environ,'PYTHONDONTWRITEBYTECODE':'1'}
 r=subprocess.run([sys.executable,str(HERE/'verify_export.py'),str(path),anchor],text=True,capture_output=True,env=env,cwd=s.path)
 verdict=json.loads(r.stdout);assert r.returncode==0 and verdict['current_authority']==False and verdict['accepted_at_anchor'] is not None and verdict['revision']==1
 wrong=subprocess.run([sys.executable,str(HERE/'verify_export.py'),str(path),v['head']],text=True,capture_output=True,env=env,cwd=s.path)
 assert wrong.returncode!=0 and 'wrong trusted head' in wrong.stderr
 changed=copy.deepcopy(bundle);changed['events'][1]['command']['args']['goal']='changed historical purpose';tampered=s.path/'edited-export-copy.json';tampered.write_text(enc(changed))
 alteration=subprocess.run([sys.executable,str(HERE/'verify_export.py'),str(tampered),anchor],text=True,capture_output=True,env=env,cwd=s.path)
 assert alteration.returncode!=0
 assert hash_before==digest(s.view())
 a=rejected(s,'unsupported operation',lambda:cmd(s,'import',packet=bundle))
 b=rejected(s,'not in current owner contract',lambda:reserve(s,'X'))
 assert s.view()['head']==v['head']
 return [verdict,{'wrong_anchor_rejected':wrong.stderr.strip(),'edited_packet_rejected':alteration.stderr.strip(),'live_state_unchanged':True},a,b]

def stale_reuse(s):
 start(s,'blue',[X]);reserve(s,'X');settle(s,'X');review(s)
 revise(s,'red follows blue',[Y]);reserve(s,'Y');settle(s,'Y');review(s)
 revise(s,'blue again?',[X])
 assert not currentproof(s)
 a=rejected(s,'prior receipt superseded',lambda:reserve(s,'X'))
 b=rejected(s,'not all current effects',lambda:review(s))
 return [a,b]

CASES=[old_pending_review,different_effect,unknown_overlap,exact_reuse,conservation,concurrent_last,stale_even_same_revision,verify_is_readonly,stale_reuse]
results=[]
for fn in CASES:
 for eng in ['sqlite','manifest']:
  s=Store(eng,out/eng/fn.__name__)
  try:
   ret=fn(s);r={'case':fn.__name__,'engine':eng,'passed':True,'details':ret,'state':descriptor(s)}
  except Exception:
   r={'case':fn.__name__,'engine':eng,'passed':False,'traceback':traceback.format_exc()}
   print(r['traceback'],flush=True)
  (s.path/'result.json').write_text(json.dumps(r,indent=2))
  (s.path/'terminal-state.json').write_text(json.dumps(s.view(),indent=2))
  results.append(r)
(out/'results.json').write_text(json.dumps(results,indent=2))
print(json.dumps([dict(case=r['case'],engine=r['engine'],passed=r['passed']) for r in results],indent=2))
assert all(r['passed'] for r in results)
