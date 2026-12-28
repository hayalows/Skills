"""Isolated local process interruption QA for Agora 1.0.10. Never invokes a model/network."""
import os,sys,time,json,signal,subprocess,tempfile,pathlib,hashlib
P=pathlib.Path
cli=P(os.environ.get("AGORA_TEST_CLI","/tmp/agora-audit/repo/agora/scripts/agora.mjs")).resolve()
root=P(tempfile.mkdtemp(prefix="observed-",dir=str(P(__file__).resolve().parent)))
node='/usr/bin/env'; scenarios=[('partial-default','worker',False),('partial-repeatable','worker',True),('accept-returned','check',False),('review-interrupted','verifier',False),('review-postcheck','postcheck',False)]
host="""#!/usr/bin/env node
const f=require('fs'), q=JSON.parse(f.readFileSync(0,'utf8'));
const log=process.env.OBS_DIR+'/calls.ndjson', marker=process.env.OBS_DIR+'/seen-marker';const n=f.existsSync(log)?f.readFileSync(log,'utf8').trim().split('\\n').length+1:1;
f.appendFileSync(log,JSON.stringify({role:q.role,n})+'\\n');
const id='synthetic-'+n, review=q.role==='verifier';
const finish=()=>{if(!review)f.writeFileSync('answer.txt','36\\n');
const b=review?JSON.parse(q.prompt.match(/^Review binding: (.*)$/m)[1]):{};
const exact=f.readFileSync('answer.txt','utf8')==='36\\n';
const text=review?JSON.stringify({...b,verdict:exact?'pass':'fail',reason:'Compared saved integer with 1+2+3+4+5+6+7+8.'}):'Saved the sum.';
console.log(JSON.stringify({ok:true,sessionId:id,costUsd:.001,text}));};
if(q.role===process.env.CUT && !f.existsSync(marker)){if(!review)f.writeFileSync('answer.txt','3');f.writeFileSync(marker,String(process.pid));setTimeout(finish,30000);}else finish();
"""
check="""const f=require('fs'), count=f.existsSync('check-count')?+f.readFileSync('check-count','utf8')+1:1;
f.writeFileSync('check-count',String(count));
const finish=()=>{if(f.readFileSync('answer.txt','utf8')!==String(Array.from({length:8},(_,i)=>i+1).reduce((a,b)=>a+b))+'\\n')process.exitCode=1;};
if(((process.env.CUT==='check'&&count===1)||(process.env.CUT==='postcheck'&&f.readFileSync(process.env.OBS_DIR+'/calls.ndjson','utf8').includes('verifier')))&&!f.existsSync('seen-marker')){
f.writeFileSync('seen-marker',String(process.pid));setTimeout(finish,30000);}else finish();
"""
results=[]
for name,stage,rep in scenarios:
 d=root/name;d.mkdir()
 (d/'host.cjs').write_text(host);(d/'host.cjs').chmod(0o700);(d/'check.cjs').write_text(check)
 spec={'objective':'Add integers 1..8 in this isolated local fixture. No provider calls.','platform':'external','allowedPlatforms':['external'],'verification':{'mode':'independent','reviewProtocol':'scoped-v2','protectedFiles':['check.cjs'],**({'interruptPolicy':'retry-repeatable'} if rep else {})},'criteria':[{'id':'sum','description':'Sum 1..8 and save it on one line','artifacts':['answer.txt'],'check':['node','check.cjs']}],'limits':{'maxSessions':6,'maxCycles':3,'maxAttemptsPerNode':3,'budgetUsd':1,'estCostPerAgent':.01,'sessionTimeoutSec':50,'windowSec':90}}
 (d/'agora.json').write_text(json.dumps(spec)); env={**os.environ,'CUT':stage,'OBS_DIR':str(d),'AGORA_WORKER':str(d/'host.cjs')}
 def cmd(action):return ['node',str(cli),action,str(d),'--json']
 def run(action,dest):
  r=subprocess.run(cmd(action),capture_output=True,text=True,cwd=d,env=env,timeout=20);(d/(dest+'.json')).write_text(r.stdout);(d/(dest+'.stderr')).write_text(r.stderr)
  try: j=json.loads(r.stdout)
  except: return {'exitCode':r.returncode,'stderr':r.stderr[:500]}
  return {'status':j.get('status'),'reason':j.get('stopReason'),'sessions':j.get('sessionCount'),'receipt':bool(j.get('nodes',{}).get('sum',{}).get('receipt')),'exitCode':r.returncode}
 def lines():return [json.loads(l)['role'] for l in (d/'calls.ndjson').read_text().splitlines()]
 with open(d/'start.stdout','w') as out, open(d/'start.stderr','w') as err:
  proc=subprocess.Popen(cmd('start'),stdout=out,stderr=err,cwd=d,env=env)
  until=time.monotonic()+9
  while time.monotonic()<until and not (d/'seen-marker').exists() and proc.poll() is None:time.sleep(.015)
  if not (d/'seen-marker').exists():
   proc.kill() if proc.poll() is None else None;proc.wait()
   results.append({'case':name,'blocked':'marker not reached','stderr':(d/'start.stderr').read_text(),'stdout':(d/'start.stdout').read_text()[:700]});continue
  child=int((d/'seen-marker').read_text());proc.kill();proc.wait()
  # The only other signalled PID is the synthetic checker/adapter owned by this fixture.
  try: os.kill(child,signal.SIGKILL)
  except ProcessLookupError: pass
  time.sleep(.12)
 before=lines();partial=(d/'answer.txt').read_text();s=run('status','pre-resume');a=run('resume','resume');after=lines();b=run('resume','resume-again');final=lines()
 if stage=='worker' and not rep: expected=(a.get('status')!='complete' and before==after==final and not a.get('receipt') and b.get('sessions')==1)
 else: expected=(a.get('status')=='complete' and a.get('receipt') and (1 if not rep else 2)==sum(x!='verifier' for x in after) and (d/'answer.txt').read_text()=='36\n' and final==after and b.get('sessions')==a.get('sessions'))
 results.append({'case':name,'partial':partial,'before':before,'mid':s,'resume':a,'roles':after,'again':b,'additionalDispatchOnSecondResume':after!=final,'oraclePassed':expected})
 (root/'results.json').write_text(json.dumps(results,indent=2))
print(root)
print(json.dumps(results,indent=2))
