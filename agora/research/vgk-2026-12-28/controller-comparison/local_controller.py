"""Single writer educational controllers; both retain history, durable intent, identical policy. No services."""
import contextlib,hashlib,json,os,sqlite3,subprocess,sys,tempfile,time
from pathlib import Path
from shutil import copy2
d=Path(os.environ['WORLD']); eng=sys.argv[1]
def enc(x):return json.dumps(x,sort_keys=True,separators=(',',':'))
def dig(x):return hashlib.sha256(x).hexdigest()
def durable(path,blob):
 tmp=path.with_suffix('.tmp')
 with tmp.open('wb') as f:f.write(blob);f.flush();os.fsync(f.fileno())
 os.replace(tmp,path)
 fd=os.open(path.parent,os.O_RDONLY);os.fsync(fd);os.close(fd)
class Store:
 def __init__(self):
  if eng=='journal':
   self.db=sqlite3.connect(d/'controller.sqlite');self.db.execute('pragma journal_mode=WAL');self.db.execute('pragma synchronous=FULL')
   self.db.execute('create table if not exists records (seq integer primary key, kind text, details text, state text)')
  else: self.path=d/'manifest.json'
 def load(self):
  if eng=='journal':
   s=self.db.execute('select state from records order by seq desc limit 1').fetchone();return json.loads(s[0]) if s else None
  return json.loads(self.path.read_text())['state'] if self.path.exists() else None
 def save(self,event,details,s):
  if eng=='journal':
   with self.db:self.db.execute('insert into records(kind,details,state) values(?,?,?)',(event,enc(details),enc(s)))
  else:
   hist=json.loads(self.path.read_text())['history'] if self.path.exists() else []
   durable(self.path,enc(dict(state=s,history=hist+[dict(event=event,details=details)])).encode())
st=Store();s=st.load() or dict(status='open',phase='work',sessions=0,work=0,receipt=None)
def stop(status,reason):
 s.update(status=status,reason=reason);st.save('stop',{'reason':reason},s)
def runcheck(where):return subprocess.run([sys.executable,'check.py'],cwd=where,stdout=subprocess.DEVNULL).returncode==0
def binding(where):
 return dig(enc({p:dig((where/p).read_bytes()) for p in ('input.json','check.py','out.json')}).encode())
def run():
 if s['status']!='open':return
 if s.get('inflight'):
  role=s['inflight'];s['inflight']=None
  if role=='work' and os.environ['SCENARIO']=='worker_cut_unknown':stop('incomplete','unknown producer outcome; reconcile');return
  s['phase']=role;st.save('restart',dict(role=role),s)
 while s['status']=='open':
  role=s['phase']
  if s['sessions']>=5 or (role=='work' and s['work']>=2):stop('incomplete','dispatch or production ceiling');return
  if role=='review' and binding(d)!=s['evidence']:stop('incomplete','changed input or output');return
  if time.time()>s.get('deadline',1e100):stop('incomplete','deadline');return
  s.setdefault('deadline',time.time()+90);s['sessions']+=1;s['inflight']=role
  if role=='work':s['work']+=1
  st.save('reserve',dict(role=role,number=s['sessions']),s)
  with tempfile.TemporaryDirectory(dir=d) as tmp:
   where=d if role=='work' else Path(tmp)
   if role=='review':
    for p in ('input.json','out.json','check.py'):copy2(d/p,where/p)
   b={'criterion':'filter','evidenceDigest':s.get('evidence','')}
   q={'role':role,'readOnly':role=='review','prompt':'Review binding: '+enc(b)}
   r=subprocess.run([os.environ['AGORA_WORKER']],cwd=where,input=enc(q),capture_output=True,text=True,timeout=55)
   res=json.loads(r.stdout);sid=res['sessionId'];s['inflight']=None
   if role=='work':
    s['producer']=sid
    if not runcheck(d):s['phase']='work';st.save('shape-fail',{},s);continue
    s.update(phase='review',evidence=binding(d));st.save('candidate',dict(id=sid,digest=s['evidence']),s)
   else:
    verdict=json.loads(res['text'])
    if any(verdict.get(k)!=v for k,v in b.items()) or sid==s['producer'] or binding(where)!=s['evidence'] or binding(d)!=s['evidence']:stop('incomplete','unbound review');return
    if verdict['verdict']=='pass' and runcheck(d):
     s.update(status='complete',receipt=dict(criterion='filter',producer=s['producer'],reviewer=sid,evidenceDigest=s['evidence']));st.save('accepted',dict(verdict=verdict),s)
    elif verdict['verdict']=='fail':s['phase']='work';st.save('defect',dict(verdict=verdict),s)
    else:s['phase']='review';st.save('blocked',dict(verdict=verdict),s)
run();print(enc(s))
