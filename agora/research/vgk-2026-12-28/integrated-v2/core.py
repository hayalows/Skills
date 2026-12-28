"""Experimental, deterministic local effect admission kernel. No external effects or provider calls."""
from __future__ import annotations
from dataclasses import dataclass
import copy,fcntl,hashlib,json,os,sqlite3
from pathlib import Path

ZERO='0'*64
def enc(x): return json.dumps(x,sort_keys=True,separators=(',',':'),allow_nan=False)
def digest(x): return hashlib.sha256(enc(x).encode()).hexdigest()
class Denied(Exception): pass
def require(ok,why):
 if not ok: raise Denied(why)
def initial():return dict(run=None,rev=0,goal=None,halt=True,spent=0,limit=0,effects={},declared_intents={},accepted=None)
def intent(id,scope,payload,after=()):
 return {'id':id,'scope':sorted(scope),'payload':payload,'after':sorted(after)}
def signature(i): return digest({k:i[k] for k in ('id','scope','payload')})
def intersects(x,y): return bool(set(x['scope'])&set(y['scope']))
def contract(goal,items):
 require(type(goal)==str and bool(goal),'invalid goal')
 require(bool(items),'empty effect contract')
 ids=[]
 for i in items:
  require(set(i)=={'id','scope','payload','after'},'invalid intent fields')
  require(type(i['id'])==str and bool(i['id']),'invalid id')
  for k in ('scope','after'):
   require(isinstance(i[k],list) and all(isinstance(v,str) and bool(v) for v in i[k]) and i[k]==sorted(set(i[k])) and (k!='scope' or len(i[k])>0),'noncanonical scope/prerequisites')
  ids.append(i['id'])
 require(len(set(ids))==len(ids),'duplicate logical intent')
 return {'goal':goal,'intents':{i['id']:i for i in items}}
def fully_reconciled(s):
 return s['run'] is not None and all(e['status']=='committed' for e in s['effects'].values())
def global_complete(s):
 return not s['halt'] and fully_reconciled(s) and s['accepted'] is not None and proof(s)==s['accepted']
def proof(s):
 """Portable review binding; all expected outputs must come from synthetic trusted witness."""
 if s['goal'] is None:return None
 result=[]
 for id,i in sorted(s['goal']['intents'].items()):
  e=s['effects'].get(id)
  if not (e and e['sig']==signature(i) and e['intent']['after']==i['after'] and e['status']=='committed'):return None
  conflicts=[f for other,f in s['effects'].items() if other!=id and intersects(i,f['intent']) and (f['status']!='committed' or f['order']>e['order'])]
  if conflicts:return None
  result.append([id,e['sig'],e['receipt']])
 return dict(run=s['run'],revision=s['rev'],goalDigest=digest(s['goal']),effects=result)
def transition(state,cmd):
 """Pure reducer; operates entirely on a copy; denial cannot mutate upstream state."""
 s=copy.deepcopy(state);op=cmd['op'];a=cmd.get('args',{});response={}
 if op=='init':
  require(s['run'] is None,'already initialized')
  require(isinstance(a['run'],str) and a['run'] and type(a['limit'])==int and a['limit']>=0,'invalid init')
  s.update(run=a['run'],limit=a['limit'],halt=False)
 elif op=='revise':
  require(s['run'] is not None,'uninitialized')
  c=contract(a['goal'],a['intents'])
  # An id reused in an approved contract cannot change its logical effect signature.
  for id,i in c['intents'].items():
   sig=signature(i)
   if id in s['declared_intents']:require(sig==s['declared_intents'][id],'immutable intent collision')
   else:s['declared_intents'][id]=sig
  s.update(rev=s['rev']+1,goal=c,accepted=None)
 elif op=='stop':
  require(s['run'] is not None,'uninitialized')
  s['halt']=True;s['accepted']=None
  for e in s['effects'].values():
   if e['status']=='reserved':e['status']='unknown'
 elif op=='resume':
  require(s['run'] is not None,'uninitialized');s['halt']=False
 elif op=='reserve':
  require(not s['halt'],'stopped')
  require(a['revision']==s['rev'] and s['goal'] is not None,'obsolete revision')
  id=a['id'];i=s['goal']['intents'].get(id)
  require(i is not None,'not in current owner contract')
  overlaps=[e for other,e in s['effects'].items() if other!=id and intersects(i,e['intent'])]
  require(all(e['status']=='committed' for e in overlaps),'overlap with unresolved effect')
  if id in s['effects']:
   e=s['effects'][id]
   require(e['sig']==signature(i),'immutable intent collision')
   require(e['status']=='committed','own effect unresolved, reconcile')
   require(e['intent']['after']==i['after'],'changed predecessor authority cannot reuse exact intent')
   require(all(e['order']>f['order'] for f in overlaps),'prior receipt superseded')
   response={'decision':'reuse','receipt':e['receipt']}
  else:
   require(set(i['after'])=={e['intent']['id'] for e in overlaps},'missing explicit acknowledged prior overlapping effects')
   require(s['spent']<s['limit'],'lifetime budget exhausted')
   s['spent']+=1;s['accepted']=None
   s['effects'][id]=dict(intent=i,sig=signature(i),status='reserved',order=s['spent'],receipt=None,admittedRevision=s['rev'])
   response={'decision':'reserved','slot':s['spent']}
 elif op=='settle':
  # Fixture oracle only. Real implementations must authenticate the witness and reconcile real effects.
  id=a['id'];e=s['effects'].get(id)
  require(bool(e),'unknown intent')
  require(a['sig']==e['sig'] and a['witness']==digest({'syntheticApplied':e['sig']}),'synthetic witness invalid')
  r=digest({'run':s['run'],'effect':id,'sig':e['sig'],'witness':a['witness']})
  if e['status']=='committed':require(e['receipt']==r,'contradictory settlement')
  e.update(status='committed',receipt=r)
 elif op=='accept':
  require(not s['halt'],'stopped')
  b=proof(s);require(b is not None,'not all current effects verified')
  require(a['review']==b,'review revision or scope mismatch')
  require(fully_reconciled(s),'global exposure unresolved; goal not sealed')
  s['accepted']=b
 else: raise Denied('unsupported operation')
 require(s['spent']<=s['limit'] and s['spent']==len(s['effects']),'lifetime conservation')
 require(all(s['declared_intents'].get(id)==e['sig'] for id,e in s['effects'].items()),'effect identity registry violated')
 require(s['accepted'] is None or global_complete(s),'invalid global acceptance')
 return s,response
def event(prev,seq,command):
 return dict(seq=seq,prev=prev,command=command)
def chain(head,events):
 s=initial();h=ZERO
 for n,e in enumerate(events,1):
  require(e['seq']==n and e['prev']==h,'chain order mismatch')
  h=digest(e);s,_=transition(s,e['command'])
 require(h==head,'chain head mismatch')
 return s
def atomic(path,blob):
 tmp=path.with_suffix('.tmp')
 with tmp.open('w') as f:f.write(blob);f.flush();os.fsync(f.fileno())
 os.replace(tmp,path)
 fd=os.open(path.parent,os.O_RDONLY);os.fsync(fd);os.close(fd)
def render_view(state,head,events):return {'head':head,'state':state,'events':events}
class Store:
 """No import constructor. Root authority is selected by the operator, never an offline receipt."""
 def __init__(self,engine,path):
  self.engine=engine;self.path=Path(path);self.path.mkdir(parents=True,exist_ok=True)
  if engine=='sqlite':
   with sqlite3.connect(self.path/'journal.db',timeout=20) as db:
    db.execute('pragma journal_mode=WAL');db.execute('pragma synchronous=FULL')
    db.execute('create table if not exists records(seq integer primary key,head text not null,event text not null,state text not null)')
  elif engine!='manifest':raise ValueError(engine)
 def run(self,expected,command=None):
  if self.engine=='sqlite':
   with sqlite3.connect(self.path/'journal.db',timeout=20,isolation_level=None) as db:
    db.execute('pragma synchronous=FULL');db.execute('begin immediate' if command else 'begin')
    try:
     rows=db.execute('select event,head,state from records order by seq').fetchall()
     events=[json.loads(r[0]) for r in rows];head=rows[-1][1] if rows else ZERO;s=json.loads(rows[-1][2]) if rows else initial()
     require(chain(head,events)==s,'snapshot/replay discrepancy')
     if command is None:db.execute('commit');return render_view(s,head,events)
     require(expected==head,'stale snapshot CAS')
     s,resp=transition(s,command);e=event(head,len(events)+1,command);h=digest(e)
     db.execute('insert into records values(?,?,?,?)',(len(events)+1,h,enc(e),enc(s)));db.execute('commit')
     return {'head':h,'state':s,'response':resp}
    except Exception:db.execute('rollback');raise
  else:
   p=self.path/'manifest.json'
   with (self.path/'authority.lock').open('a+') as f:
    fcntl.flock(f,fcntl.LOCK_EX if command else fcntl.LOCK_SH)
    v=json.loads(p.read_text()) if p.exists() else render_view(initial(),ZERO,[])
    require(chain(v['head'],v['events'])==v['state'],'snapshot/replay discrepancy')
    if command is None:return v
    require(expected==v['head'],'stale snapshot CAS')
    s,resp=transition(v['state'],command);e=event(v['head'],len(v['events'])+1,command);h=digest(e)
    atomic(p,enc(render_view(s,h,v['events']+[e])))
    return {'head':h,'state':s,'response':resp}
 def view(self):return self.run(None)
 def apply(self,expected,op,**kw):return self.run(expected,dict(op=op,args=kw))
 def export(self):
  v=self.view();return {'head':v['head'],'events':v['events']}
