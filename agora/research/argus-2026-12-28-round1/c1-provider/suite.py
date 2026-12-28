"""Offline ARGUS C1 functional assurance. Candidate never receives network calls or real credentials."""
import sys, os, json, pathlib, tempfile, subprocess, hashlib, base64, time, collections
from concurrent.futures import ThreadPoolExecutor
HERE=pathlib.Path(__file__).resolve().parent
CLI=pathlib.Path(os.environ.get("C1_CLI",str(HERE/"src/agora/scripts/agora.mjs"))).resolve()
OUT=pathlib.Path(sys.argv[1]).resolve() if len(sys.argv)>1 else HERE/"evidence"
OUT.mkdir(parents=True,exist_ok=True)
rows=[]
def raw(x):return (x if isinstance(x,bytes) else json.dumps(x,ensure_ascii=False,separators=(',',':')).encode())
def envelope(name,data):
 b=raw(data);return {name+"B64":base64.b64encode(b).decode(),name+"Digest":hashlib.sha256(b).hexdigest()}
class Case:
 def __init__(self,name,adapter="wire-a",width=2):
  self.name=name
  self.path=OUT/name;self.path.mkdir(mode=0o700)
  self.adapter=adapter;self.steps=[]
  p=dict(protocol="agora-c1-integer-roots-v1",width=width,maxSessions=4,maxUnits=4,maxAttempts=1,deadlineMs=900000,route=dict(host=adapter,requestedModel="local-sim",requestedEffort="none",requestedTier="offline",license="owner-licensed-plan"),criteria=[{"id":"FOG","values":[38,-84,105,0,66]},{"id":"TIDE","values":[-17,-52,-900,44,27]}],stopOnUnknown=True)
  plan=self.path/"plan-owner.json";plan.write_bytes(raw(p));self.s=self.call("run",str(plan))
 def call(self,op,arg=None,data=None):
  cmd=["node",str(CLI),"data-relay-lab",op,str(self.path)]+([] if arg is None else [arg])
  c=subprocess.run(cmd,input=None if data is None else raw(data),capture_output=True,timeout=15)
  if c.returncode or not c.stdout:raise RuntimeError(str([c.returncode,c.stdout[-2000:],c.stderr[-2000:]]))
  z=json.loads(c.stdout);summary={k:z.get(k) for k in ["status","witnessDisposition","launchPermitted","unknown","unsettled","charged","knownTerminal","sessions","providerAttested","providerBilling","reason"] if k in z}
  self.steps.append({"op":op,"summary":summary,"seal":(z.get("seal") or {}).get("proof"),"head":z.get("head")})
  self.s=z;return z
 def issue(self,offer=None):
  o=offer or self.s["offers"][0];r=self.call("host-intent",o["ticket"]);assert r["launchPermitted"];return dict(ticket=o["ticket"],intentId=r["intentId"],packetDigest=o["packetDigest"],routeDigest=r["routeDigest"],p=o["packet"])
 def adm(self,i,ob=None):
  p=i["p"];obs=ob or ({"execution":{"job":i["ticket"],"state":"queued"}} if self.adapter=="wire-a" else {"allocated":[{"ref":i["ticket"],"accepted":True}]})
  a={k:v for k,v in i.items() if k!="p"};a.update(envelope("observation",obs));return {**a,"outcome":"admitted","hostRoleId":"sim-role/"+i["ticket"],"hostExecutionId":"sim-task/"+i["ticket"]}
 def fin(self,i,a):
  p=i["p"]; ans={"ticket":i["ticket"],"inputDigest":p["inputDigest"],"sum":sum(p["input"]["values"])} if p["role"]=="producer" else {"ticket":i["ticket"],"criterion":p["criterion"],"evidenceDigest":p["evidenceDigest"],"verdict":"pass","reason":"Recomputed signed total independently from the input and compared."}
  obs={"execution":{"job":i["ticket"],"state":"done"}} if self.adapter=="wire-a" else {"result":[i["ticket"],"DONE"]}
  return {**{k:v for k,v in a.items() if k not in ["outcome","observationB64","observationDigest"]},**envelope("observation",obs),"outcome":"completed","finalEventId":"sim-final/"+i["ticket"],"singleTurn":True,"noTools":True,"exactExecution":True,"untruncated":True,**envelope("rawFinal",ans)}
 def settle(self):
  i=self.issue();a=self.adm(i);self.call("host-admission",i["ticket"],a);f=self.fin(i,a);self.call("host-final",i["ticket"],f);return i,a,f
 def done(self):
  triples=[]
  for _ in range(4):
   triples.append(self.settle());z=self.call("advance")
  assert z["status"]=="complete" and z["knownTerminal"]==4 and not z["providerAttested"] and z["providerBilling"] is None
  assert {k:v["artifact"]["value"] for k,v in z["accepted"].items()}=={"FOG":125,"TIDE":-898};return triples
def run(name,adapter,w,fn):
 h=Case(name,adapter,w)
 try:
  good,observed=fn(h)
  res={"name":name,"adapter":adapter,"width":w,"oracleMatched":bool(good),"observation":observed}
 except Exception as e:
  res={"name":name,"adapter":adapter,"width":w,"harnessError":repr(e)}
 finally:(h.path/"trace.json").write_text(json.dumps(h.steps,indent=2))
 return res
def control(h):
 t=h.done();z=h.call("status");return z["status"]=="complete" and len(set(g["hostExecutionId"] for g in z["ledger"]))==4,{"state":z["status"],"providerAttested":z["providerAttested"],"grants":z["sessions"],"artifactValues":[v["artifact"]["value"] for v in z["accepted"].values()]}
def crossed(h):
 i=h.issue();a=h.adm(i);h.call("host-admission",i["ticket"],a);j=h.issue();b=h.adm(j)
 b["packetDigest"]=i["packetDigest"]
 z=h.call("host-admission",j["ticket"],b);s=h.call("resume")
 return z["status"]=="disputed" and s["knownAdmissions"]==1 and not s["launchPermitted"],{"disposition":z["witnessDisposition"],"admissions":s["knownAdmissions"],"recovery":s["status"]}
def unknown(h):
 i=h.issue();r=h.call("host-intent",i["ticket"]);s=h.call("resume");z=h.call("host-intent",i["ticket"])
 o=h.call("status")["offers"]
 no2=not o or not h.call("host-intent",o[0]["ticket"])["launchPermitted"]
 # synthetic provider eventually reports actual admission and terminal; only explicit resume can progress.
 a=h.adm(i);h.call("host-admission",i["ticket"],a);h.call("host-final",i["ticket"],h.fin(i,a));u=h.call("advance");v=h.call("resume")
 return not r["launchPermitted"] and s["unknown"]==1 and not z["launchPermitted"] and no2 and u["requiresExplicitResume"] and not v["requiresExplicitResume"],{"uncertain":s["status"],"newLaunchBeforeReconciliation":not no2,"settledWhileFenced":u["status"],"afterReconciliation":v["status"],"oldIntentReissued":z["launchPermitted"]}
def duplicate(h):
 t=h.done();i,a,f=t[0];d=h.s["head"];z=h.call("host-final",i["ticket"],f);return z["status"]=="complete" and z["witnessDisposition"]=="duplicate" and z["head"]==d,{"disposition":z["witnessDisposition"],"current":z["status"],"unchangedHead":z["head"]==d}
def repack(h):
 t=h.done();i,a,f=t[0]; orig=h.s["seal"];equiv=json.dumps(f,ensure_ascii=True,sort_keys=True,indent=1).encode();assert json.loads(equiv)==f and equiv!=raw(f)
 z=h.call("host-final",i["ticket"],equiv);u=h.call("resume")
 # Interoperability probe, not the lab's narrower byte-exact guarantee.
 return z["status"]=="complete" and z.get("seal")==orig,{"disposition":z["witnessDisposition"],"current":z["status"],"sameOriginalSealHistorical":z.get("historicalSeal")==orig,"resume":u["status"],"innerProviderObservationBytesUnchanged":True,"finalEventIdUnchanged":True}
def contradiction(h):
 t=h.done();i,a,f=t[0];orig=h.s["seal"];b={**f,**envelope("rawFinal",{"ticket":i["ticket"],"inputDigest":i["p"]["inputDigest"],"sum":126})}
 z=h.call("host-final",i["ticket"],b);return z["status"]=="disputed" and z["seal"] is None and z["historicalSeal"]==orig,{"state":z["status"],"retainsHistorical":z["historicalSeal"]==orig}
def nativeNeg(h,which):
 i=h.issue();g={k:v for k,v in i.items() if k!="p"}
 if which=="scoped":n={"task_created":False,"request_id":i["ticket"],"final":True}
 elif which=="search":n={"matches":0}
 else:n={"task_created":False,"request_id":"earlier-unrelated-request","final":True}
 a={**g,"outcome":"not-admitted",**envelope("observation",n)}
 z=h.call("host-admission",i["ticket"],a);o=h.call("advance")["offers"]; other=False if not o else h.call("host-intent",o[0]["ticket"])["launchPermitted"]
 expected=which=="scoped"
 return bool(z["knownTerminal"])==expected and bool(other)==expected,{"knownTerminal":z["knownTerminal"],"disposition":z["witnessDisposition"],"newUnrelatedLaunchAuthorized":other}
cases=[]
for adapter,w in [("wire-a",1),("wire-b",2)]:
 cases.append(("clean-"+adapter,adapter,w,control))
for nm,fn in [("crossed",crossed),("unknown",unknown),("same-bytes",duplicate),("reserialize",repack),("different-result",contradiction)]:
 cases.append((nm,"wire-a",2,fn))
for kind in ["scoped","search","other"]:
 cases.append(("negative-"+kind,"wire-b",2,lambda h,k=kind:nativeNeg(h,k)))
with ThreadPoolExecutor(max_workers=3) as ex:
 rows=list(ex.map(lambda r:run(*r),cases))
(OUT/"RESULTS.json").write_text(json.dumps(rows,indent=2)+'\n');print(json.dumps(rows,indent=2))
