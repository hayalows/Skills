"""Replay archived CLEAN snapshots; mutate only derived copies of that synthetic artifact, never the release."""
from pathlib import Path
from shutil import copytree
import json,sys,subprocess,os
src=Path(__file__).resolve().parent; cli=sys.argv[1];root=Path(sys.argv[2]) if len(sys.argv)>2 else src/'freshness-evidence';root.mkdir(exist_ok=False,parents=True);results=[]
for eng in ['current','manifest','journal']:
 d=root/eng;copytree(src/'evidence'/eng/'clean',d);f=d/'out.json';orig=f.read_bytes();trace=(d/'calls.ndjson').read_bytes()
 for mode in ['original']+(['fresh-read'] if eng!='current' else []):
  for state,data in [('original',orig),('edited',b'["new"]'),('restored',orig)]:
   f.write_bytes(data)
   cmd=['node',cli,'status',str(d),'--json'] if eng=='current' else ([sys.executable,str(src/'local_controller.py'),eng] if mode=='original' else [sys.executable,str(src/'verified_read.py'),eng,str(d)])
   p=subprocess.run(cmd,text=True,capture_output=True,env={**os.environ,'WORLD':str(d),'SCENARIO':'clean','AGORA_WORKER':str(src/'actor.py')});o=json.loads(p.stdout);(d/f'{mode}-{state}.json').write_text(json.dumps(o,indent=2))
   node=o['nodes']['filter'] if eng=='current' else o
   results.append(dict(engine=eng,version=mode,state=state,observed=o['status'],receipt_present=bool(node.get('receipt')),historical=bool(node.get('historicalReceipt')),no_new_dispatch=(d/'calls.ndjson').read_bytes()==trace,matched_expectation=(o['status']=='complete')==(state!='edited')))
(root/'report.json').write_text(json.dumps(results,indent=2));print(json.dumps(results,indent=1))
