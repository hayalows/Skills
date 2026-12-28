"""Usage: python3 run.py /path/to/agora/scripts/agora.mjs [new_evidence_dir]. No worker model/network."""
import concurrent.futures,hashlib,json,os,signal,sqlite3,subprocess,sys,time
from pathlib import Path
from shutil import copy2,which
src=Path(__file__).resolve().parent;cli=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else src/'evidence-followon'
out.mkdir(exist_ok=False,parents=True)
def enc(x):return json.dumps(x,sort_keys=True,indent=2)
def dump(p,x):p.write_text(enc(x)+'\n')
cases=['clean','after_boundary_error','persistent_boundary_error','unavailable_reviewer','shared_blind_spot','worker_cut_repeatable','worker_cut_unknown','review_cut']
inputs=[['Keta',-5,11],['Axim',2,11],['Ho',9,6],['Tarkwa',1,9],['Bawku',0,8],['Nkawkaw',1,11],['Keta',0,8],['Axim',19,1],['Ho',11,9],['Tarkwa',5,8],['Nkawkaw',1,11]]
def oracle(rows):
 con=sqlite3.connect(':memory:');con.execute('create table samples (site text, seq integer, value integer)');con.executemany('insert into samples values (?,?,?)',rows)
 return [v[0] for v in con.execute('select distinct s.site from samples s where s.seq=(select max(t.seq) from samples t where s.site=t.site) and s.value>8 order by s.site')]
def task(cfg):
 eng,sc=cfg;d=out/eng/sc;d.mkdir(parents=True);dump(d/'input.json',inputs);copy2(src/'contract.py',d/'check.py')
 spec={'objective':'Report exactly the locations whose latest reading strictly exceeds 8 C. Latest means highest sequence; filter by raw numeric value and sort by location.',
 'platform':'external','allowedPlatforms':['external'],'verification':{'mode':'independent','reviewProtocol':'scoped-v2','interruptPolicy':'stop-on-unknown' if sc=='worker_cut_unknown' else 'retry-repeatable','protectedFiles':['input.json','check.py']},
 'limits':{'maxAttemptsPerNode':2,'maxCycles':4,'maxSessions':5,'windowSec':90,'sessionTimeoutSec':55,'budgetUsd':1,'estCostPerAgent':.001},
 'criteria':[{'id':'filter','description':'Sorted names for latest (highest sequence) reading strictly >8; include exactly those sites.','artifacts':['out.json'],'check':[sys.executable,'check.py']}]}
 dump(d/'agora.json',spec)
 env={**os.environ,'WORLD':str(d),'SCENARIO':sc,'AGORA_WORKER':str(src/'actor.py'),'PYTHONDONTWRITEBYTECODE':'1'}
 def cmd(act): return [which('node'),str(cli),act,str(d),'--json'] if eng=='current' else [sys.executable,str(src/'local_controller.py'),eng]
 def get(act,filename):
  p=subprocess.run(cmd(act),env=env,cwd=d,capture_output=True,text=True,timeout=50)
  (d/(filename+'.stdout')).write_text(p.stdout);(d/(filename+'.stderr')).write_text(p.stderr)
  return json.loads(p.stdout)
 cut='cut' in sc
 if cut:
  with (d/'initial.stdout').open('w') as so,(d/'initial.stderr').open('w') as se:
   proc=subprocess.Popen(cmd('start'),env=env,cwd=d,stdout=so,stderr=se)
   until=time.monotonic()+15
   while not (d/'cut-ready').exists() and proc.poll() is None and time.monotonic()<until:time.sleep(.006)
   if not (d/'cut-ready').exists():
    if proc.poll() is None:proc.kill()
    proc.wait();raise RuntimeError(f'{eng}/{sc} did not reach logged primitive')
   kid=int((d/'cut-ready').read_text());proc.kill();proc.wait()
   try:os.kill(kid,signal.SIGKILL)
   except ProcessLookupError:pass
   time.sleep(.08)
  r=get('resume','final')
 else:r=get('start','final')
 def calls():return [json.loads(x) for x in (d/'calls.ndjson').read_text().splitlines()]
 hist=calls();iscomplete=r['status']=='complete'
 if iscomplete:
  second=get('resume','reread')
  repeatok=second['status']=='complete' and calls()==hist
 else:repeatok=None
 receipt=r['nodes']['filter']['receipt'] if eng=='current' else r['receipt']
 actual=json.loads((d/'out.json').read_text()) if (d/'out.json').exists() else None;truth=oracle(inputs)
 row={'engine':eng,'schedule':sc,'cli_status':r['status'],'claimed_complete':iscomplete,'receipt_present':bool(receipt),'verified_again_no_dispatch':repeatok,'observed':actual,'expected':truth,'candidate_is_correct':actual==truth,'false_completed':iscomplete and actual!=truth,'calls':len(hist),'roles':[v['role'] for v in hist],'reason':r.get('stopReason',r.get('reason')),'receipt':receipt}
 dump(d/'comparison.json',row);return row
pin=subprocess.check_output(['git','-C',str(cli.parent),'rev-parse','HEAD'],text=True).strip()
assert pin=='b6c9dff0b271379035eca55f490841add512faf8',pin
dump(out/'versions.json',{'pin':pin,'node':subprocess.check_output(['node','-v'],text=True).strip(),'python':sys.version,'predeclared_sha256':hashlib.sha256((src/'followon-protocol.md').read_bytes()).hexdigest()})
if subprocess.run(['git','-C',str(cli.parent),'diff','--quiet','HEAD','--',str(cli.parent)]).returncode:raise ValueError('uncommitted runtime changes')
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:rows=list(ex.map(task,[(e,c) for c in cases for e in ['current','manifest','journal']]))
dump(out/'results.json',rows)
for r in rows:print(r['engine'],r['schedule'],r['cli_status'],r['calls'],r['false_completed'],r['reason'])
