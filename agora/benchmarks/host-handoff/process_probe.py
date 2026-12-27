"""No provider. Test the supported operator and runtime entry points in real processes."""
import hashlib,json,os,subprocess,signal,sys,time,base64,concurrent.futures
from pathlib import Path as P
D=P(__file__).resolve().parent; root=P(sys.argv[1]).resolve();root.mkdir(exist_ok=False)
src=P(sys.argv[2]).resolve()
bin=['node',str(src/'agora/scripts/agora.mjs')];bridge=str(src/'agora/examples/host-bridge.mjs')
sha=lambda x:hashlib.sha256(x).hexdigest()
def one(mode):
 wd=root/mode/'project';wd.mkdir(parents=True);q=wd/'mailbox';q.mkdir();j=wd.parent/'journal';j.mkdir(mode=0o700);wrap=wd.parent/'bridge-pid.sh';pidp=wd.parent/'bridge.pid'
 wrap.write_text('#!/bin/sh\nprintf "%s" "$$" > "'+str(pidp)+'"\nexec node "'+bridge+'"\n');wrap.chmod(0o700)
 env=dict(os.environ,AGORA_BRIDGE_DIR=str(q),AGORA_WORKER=str(wrap),PYTHONDONTWRITEBYTECODE='1')
 def cmd(args,stdin=None):return subprocess.run(bin+args,cwd=wd,env=env,input=stdin,capture_output=True,timeout=9)
 def pop(arg):return subprocess.Popen(bin+[arg],env=env,cwd=wd,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 gate=wd/'check.py';gate.write_text('from pathlib import Path\nassert Path("answer.txt").read_bytes()==b"done"\n')
 noopt=mode=='legacy';fault=mode not in ('clean','normal-check-fail','review-reject-normal','post-seal-conflict','normal-cost-conflict');usd=.007 if mode in ('reported','edit-output-cost','edit-check-cost','normal-cost-conflict') else None
 args=['init','Put the agreed test bytes into answer.txt.','--platform','external','--model','fixture-requested-model','--effort','ultra','--artifact','answer.txt','--protect','check.py','--max-sessions','2','--check',sys.executable,'check.py']
 if not noopt:args[2:2]=['--host-journal',str(j)]
 if mode.startswith('review-reject') or 'check-fail' in mode:args[args.index('--max-sessions')+1]='3'
 rr=cmd(args);assert rr.returncode==0,(mode,rr.stderr)
 cp=pop('start');ap=None
 def until(f,timeout=6):
  end=time.monotonic()+timeout
  while time.monotonic()<end:
   if (v:=f()):return v
   time.sleep(.025)
  raise RuntimeError(mode+' timeout')
 def host(args,obj):
  v=cmd(args,json.dumps(obj).encode());return v.returncode,v.stderr.decode()[-200:]
 def response(id,sid,txt,cost):
  path=q/(id+'.response.json');tmp=q/(id+'.tmp-response');tmp.write_text(json.dumps(dict(id=id,ok=True,sessionId=sid,text=txt,costUsd=cost)));tmp.rename(path)
 try:
  p=until(lambda:next(q.glob('*.request.json'),None));job=json.loads(p.read_bytes());id=job['id'];ap=int(pidp.read_text())
  if fault:os.kill(ap,signal.SIGSTOP);time.sleep(.08)
  launch='LOCAL HOST FIXTURE '+id;raw=b'bad' if mode in ('normal-check-fail','recovered-check-fail') else b'done';s={'ticketId':id,'sessionId':'local-fixture-producer','launchDigest':sha(launch.encode()),'rawLaunchEvidence':launch}
  if not noopt:assert id==job['hostTicket'] and host(['host-launch',id],s)[0]==0
  (wd/'answer.txt').write_bytes(raw);(wd.parent/'one-effect.log').write_text('single-fixture-effect\n')
  return_obj={k:v for k,v in s.items() if k!='rawLaunchEvidence'};return_obj.update(rawReturnBase64=base64.b64encode(raw).decode(),outcome='returned-success',rawReturnDigest=sha(raw),externalEffects='operator-reconciled',costUsd=usd,observedModel=None,observedEffort=None,artifacts={'answer.txt':sha(raw)})
  if mode=='wrong-sender':return_obj['sessionId']='different-local-fixture'
  if mode=='wrong-model':return_obj['observedModel']='other-model'
  if mode=='wrong-raw':return_obj['rawReturnBase64']=base64.b64encode(b'other').decode()
  if mode=='unknown-effect':return_obj['externalEffects']='unknown'
  if mode=='wrong-ticket':return_obj['ticketId']='different-ticket'
  terminal=None;duplicate=None
  if not noopt and mode!='missing':
   terminal=host(['host-return',id],return_obj)
   duplicate=host(['host-return',id],return_obj)
  if mode=='conflict':
   other={**return_obj,'costUsd':0.2};assert host(['host-return',id],other)[0]!=0
  response(id,s['sessionId'],'synthetic return',0.009 if mode=='normal-cost-conflict' else usd)
  if mode in ('edit-output','edit-output-cost'):(wd/'answer.txt').write_text('different')
  if mode in ('edit-check','edit-check-cost'):gate.write_text(gate.read_text()+'# changed')
  if mode=='edit-adapter':wrap.write_text(wrap.read_text()+'# changed')
  if fault:
   cp.kill();cp.wait(4);os.kill(ap,signal.SIGKILL);ap=None;cp=pop('resume')
  def reviewer_or_exit():
   p=next((x for x in q.glob('*.request.json') if x.stem.split('.')[0]!=id),None);return p or ('exit' if cp.poll() is not None else None)
  p=until(reviewer_or_exit,8)
  if isinstance(p,P):
   r=json.loads(p.read_bytes());assert r['role']=='verifier';binding=json.loads(next(x[len('Review binding: '):] for x in r['prompt'].splitlines() if x.startswith('Review binding: ')))
   rs=s['sessionId'] if mode=='same-reviewer' else 'local-fixture-reviewer'
   if mode=='late-conflict':assert host(['host-return',id],{**return_obj,'costUsd':0.2})[0]!=0
   verdict=dict(binding,verdict='pass',reason='Synthetic fixture comparison only.')
   if mode.startswith('review-reject'):verdict.update(verdict='fail',artifact='answer.txt')
   response(r['id'],rs,json.dumps(verdict),None)
  cp.wait(8)
  rep=json.loads(cmd(['report','--json']).stdout)
  if mode=='post-seal-conflict':
   assert rep.get('status')=='complete';assert host(['host-return',id],{**return_obj,'costUsd':0.2})[0]!=0
   for view in ('status','inspect','report'):
    v=json.loads(cmd([view,'--json']).stdout)
    assert v['status']=='incomplete' and not v['verification']['verified'] and v['evidence']['status']=='stale',(mode,view,v)
   rep=json.loads(cmd(['report','--json']).stdout)
  status=rep.get('status');count=rep['counts'];expected=mode in ('clean','good','reported')
  got=dict(mode=mode,status=status,terminal=terminal,duplicate=duplicate,stop=rep.get('stopReason'),counts=count,reported=rep['costs']['reportedTotalUsd'],requests=len(list(q.glob('*.request.json'))),effects=len((wd.parent/'one-effect.log').read_text().splitlines()))
  assert (status=='complete')==expected,(mode,got)
  assert count['producerAttempts']==1 and got['effects']==1,(mode,got)
  if mode in ('normal-check-fail','recovered-check-fail'):assert count['reviewerAttempts']==0
  if mode in ('edit-output-cost','edit-check-cost'):assert got['reported']==.007 and count['reviewerAttempts']==0,(mode,got)
  if expected:assert count['reviewerAttempts']==1 and got['reported']==(usd or 0),(mode,got)
  if mode in ('good','reported','clean'):assert terminal[0]==duplicate[0]==0
  if mode in ('wrong-sender','wrong-model','wrong-raw','unknown-effect','wrong-ticket'):assert terminal[0]!=0 and count['reviewerAttempts']==0
  (wd.parent/'evidence.json').write_text(json.dumps(got,indent=2));return got
 finally:
  if cp.poll() is None:cp.kill();cp.wait()
  if ap:
   try:os.kill(ap,signal.SIGKILL)
   except ProcessLookupError:pass
modes=sys.argv[3:] or ['clean','good','reported','legacy','wrong-sender','wrong-model','wrong-raw','unknown-effect','wrong-ticket','missing','edit-output','edit-check','edit-adapter','same-reviewer','conflict','edit-check-cost','edit-output-cost','normal-check-fail','recovered-check-fail','review-reject-normal','review-reject-recovered','late-conflict','post-seal-conflict','normal-cost-conflict']
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
 out=list(ex.map(one,modes))
print(json.dumps([dict(arm=r['mode'],status=r['status'],requests=r['requests'],reported=r['reported'],effects=r['effects']) for r in out],indent=2))
