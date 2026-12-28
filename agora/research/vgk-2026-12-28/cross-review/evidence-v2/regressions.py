from pathlib import Path
import json,subprocess,sys,tempfile
from test_suite import scenario,dump,BASE
from kernel import inspect,h
from conventional import eligible
def rebuild(b,t):
    r=b['receipts'];r['classify']['deps']={'normalize':h(r['normalize'])}
    r['audit']['deps']={n:h(r[n]) for n in ('normalize','classify')};t['package']=h(b)
res=[]
for f,case in [('issued',19),('revision',True)]:
    b,t=scenario();b['receipts']['normalize'][f]=case;rebuild(b,t)
    o=inspect(b,t);assert o['status']=='REJECTED' and not eligible(b,t)
    dump(BASE/'evidence'/('reg-'+f+'-package.json'),b);dump(BASE/'evidence'/('reg-'+f+'-trusted.json'),t)
    res.append([f,o])
with tempfile.TemporaryDirectory() as tmp:
    d=Path(tmp);(d/'bad.json').write_text('{')
    p=subprocess.run([sys.executable,'-I',str(BASE/'kernel.py'),str(d/'bad.json'),str(d/'bad.json')],text=True,capture_output=True,cwd=d)
    o=json.loads(p.stdout);assert p.returncode!=0 and o['status']=='REJECTED' and not p.stderr
    res.append(['malformed-json',o])
dump(BASE/'regressions.json',res);print(json.dumps(res,sort_keys=True))
