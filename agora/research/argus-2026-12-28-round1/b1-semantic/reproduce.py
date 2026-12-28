"""Reusable benign predetermined CLI functional regressions; no external I/O."""
import argparse, pathlib, json, subprocess, os, time, copy, re, hashlib, sys, tempfile
ROOT=pathlib.Path(__file__).resolve().parent
ap=argparse.ArgumentParser();ap.add_argument('--source',type=pathlib.Path,default=ROOT/'src');ap.add_argument('--out',type=pathlib.Path,default=ROOT/'evidence');ap.add_argument('--cases',nargs='*');args=ap.parse_args()
CLI=(args.source/'agora/scripts/agora.mjs').resolve(); OUT=args.out.resolve(); OUT.mkdir(parents=True,exist_ok=True)
LIMIT=2**53-1
def c(n,v,d=(),w=None):
 return dict(id=n,values=[v] if isinstance(v,int) else v,deps=list(d),serviceMs=0,**({'weights':w} if w is not None else {}))
def plan(cs,attempts=2):
 return dict(mode='agora-data-pilot-v1',workload='integer-reconciliation',maxSessions=128,maxUnits=128,maxAttempts=attempts,maxConcurrentRoles=4,criteria=cs)
def exact(spec):
 cs=spec['criteria']; by={}
 for k in cs:
  key=k['id']
  if not isinstance(key,str) or not re.fullmatch(r'[A-Z][A-Z0-9_]{0,23}',key) or key in by:return 'invalid',{}
  by[key]=k
 for k in cs:
  if len(set(k['deps']))!=len(k['deps']) or not set(k['deps'])<=set(by):return 'invalid',{}
 ans={}
 while len(ans)<len(by):
  ready=[k for k in cs if k['id'] not in ans and set(k['deps'])<=set(ans)]
  if not ready:return 'invalid',{}
  for k in ready:
   products=[ans[p]*w for p,w in zip(k['deps'],k.get('weights',[1]*len(k['deps'])))]
   a=sum(k['values'])+sum(products)
   b=0
   for t in reversed(products+k['values']):b+=t
   assert a==b
   if abs(a)>LIMIT:return 'unsupported-final',ans
   ans[k['id']]=a
 return 'valid',ans
def mag(mode):
 cs=[c('A',[100000]*100),c('I',1)]
 last='A'
 for i in range(8):
  cur='P'+str(i)
  cs.append(c(cur,0,[last],[10]))
  last=cur
 if mode=='outside':cs.append(c('OUT',0,[last],[10]));return cs
 cs.append(c('V',0,[last],[1]));cs.append(c('U',0,[last],[1]))
 if mode=='early':cs.append(c('OUT',0,['I','U','V'],[1,10,-10]))
 if mode=='late':cs.append(c('OUT',0,['V','U','I'],[-10,10,1]))
 if mode=='control':cs.append(c('OUT',0,['V','U','I'],[2,2,1]))
 return cs
diamond=[c('Z',2,['L','R'],[-1,2]),c('R',0,['N','P'],[0,-2]),c('P',20),c('L',3,['P','N'],[-2,1]),c('N',-5)]
two=[c('N',9),c('M',1,['N'],[0])]
portfolio=[c('NET',0,['SALES','REFUND','CANCEL'],[1,-1,-1]),c('PORT',10,['NET','OTHER'],[2,1]),c('REFUND',[12,32]),c('OTHER',[-4,120]),c('CANCEL',72),c('SALES',[300,450])]
specs={'S01':plan(diamond),'S02':plan(two),'S03':plan(two),'S04':plan([c('A',2),c('B',1,['A','A'])]),'S05':plan([c('A',2,['C']),c('B',2,['A']),c('C',2,['B'])]),'S06':plan([c('A',2,['B'])]),'S07':plan([c(['A'],4)]),'S08':plan(two),'S09':plan(two),'S10':plan(two,1),'S11':plan(mag('early')),'S12':plan(mag('late')),'S13':plan(mag('control')),'S14':plan(mag('outside')),'S15':plan(portfolio)}
def dump(p,x):p.write_text(json.dumps(x,indent=2,sort_keys=True,ensure_ascii=False)+'\n')
def call(root,work,label,op,*rest):
 cmd=['node',str(CLI),'capsule-lab',op,str(work),*rest];t=time.monotonic()
 try:
  p=subprocess.run(cmd,text=True,capture_output=True,timeout=30);stdout,stderr,rc=p.stdout,p.stderr,p.returncode
 except subprocess.TimeoutExpired as e:stdout,stderr,rc=str(e.stdout),str(e.stderr),-999
 (root/(label+'.stdout')).write_text(stdout);(root/(label+'.stderr')).write_text(stderr)
 try:j=json.loads(stdout.strip().splitlines()[-1])
 except Exception:j={}
 return j,dict(status=j.get('status'),reason=j.get('reason'),rc=rc,elapsed_s=round(time.monotonic()-t,4),sessions=j.get('sessions'),held=j.get('held'),terminal=any(e['type']=='terminal' for e in j.get('events',[])),actors=len(j.get('ledger',[])))
def test(n,sp):
 root=OUT/n;root.mkdir(exist_ok=False);work=root/'work';work.mkdir(mode=0o700); f=root/'plan.json';dump(f,sp);orig=f.read_bytes();typ,expected=exact(sp);probes={};details={}
 opts=['--dev-wrong-twice=N'] if n=='S09' else ['--dev-bad-review-once=N'] if n=='S10' else []
 j,probes['run']=call(root,work,'run','run',str(f),*opts)
 status=j.get('status');accepted=j.get('accepted',{});ledger=j.get('ledger',[]);values={k:v.get('value') for k,v in accepted.items()}
 def sound():
  if status!='complete' or values!=expected:return False
  for k in sp['criteria']:
   a=accepted[k['id']];p=next((r for r in ledger if r['ticket']==a['producer']),{});r=next((r for r in ledger if r['ticket']==a['reviewer']),{})
   if not p or not r or p.get('role')!='producer' or r.get('role')!='reviewer' or not p.get('sessionId') or p['sessionId']==r.get('sessionId') or not a.get('receipt') or a.get('deps')!={i:accepted[i]['receipt'] for i in k['deps']}:return False
  return True
 if n in ['S02','S03']:
  k=copy.deepcopy(sp)
  if n=='S02':k['criteria'][1]['weights']=[1]
  else:k['criteria'].reverse()
  dump(f,k);_,s=call(root,work,'edited-status','status');_,r=call(root,work,'edited-resume','resume');f.write_bytes(orig);jj,restored=call(root,work,'restored-status','status');probes.update(edited_status=s,edited_resume=r,restored_status=restored)
  passed=sound() and s['status']=='stale' and r['status']=='stale' and restored['status']=='complete' and jj['accepted']==accepted and len(jj['ledger'])==len(ledger)
 elif n in ['S04','S05','S06','S07']:passed=status=='refused' and j.get('sessions')==0 and not (work/'.agora-data-pilot').exists()
 elif n in ['S09','S10']:passed=status=='blocked' and not accepted and not any(r.get('criterion')=='M' for r in ledger) and not any(x['type']=='terminal' for x in j.get('events',[]))
 elif n=='S14':
  _,s=call(root,work,'status','status');_,r=call(root,work,'resume','resume');_,s2=call(root,work,'status2','status');probes.update(initial_status=s,resume=r,final_status=s2)
  passed=not any(p['status']=='complete' for p in probes.values());details['durably_explains']=s2['status'] in ['blocked','hold','refused','capped','stale'] and bool(s2['reason'])
 else:passed=sound()
 res=dict(case=n,pass_required=passed,ref_type=typ,expected=expected,observed=values,probes=probes,**details);dump(root/'result.json',res);print(n,passed,status,probes['run']['reason'],details,flush=True);return res
results=[test(n,sp) for n,sp in specs.items() if not args.cases or n in args.cases];dump(OUT/'results.json',results)
