"""Read-only derived reporting view over either historical proof-of-concept store (not a producer/repair path)."""
import hashlib,json,sqlite3,sys
from pathlib import Path
d=Path(sys.argv[2]);eng=sys.argv[1]
if eng=='manifest':s=json.loads((d/'manifest.json').read_text())['state']
else:
 con=sqlite3.connect((d/'controller.sqlite').resolve().as_uri()+'?mode=ro',uri=True)
 s=json.loads(con.execute('select state from records order by seq desc limit 1').fetchone()[0])
if s.get('receipt'):
 try:
  files={p:hashlib.sha256((d/p).read_bytes()).hexdigest() for p in ('input.json','out.json','check.py')}
  current=hashlib.sha256(json.dumps(files,sort_keys=True,separators=(',',':')).encode()).hexdigest()
 except OSError:current=None
 if current!=s['receipt']['evidenceDigest']:
  s['historicalReceipt']=s.pop('receipt');s['status']='incomplete';s['receipt']=None;s['reason']='Scoped evidence changed; prior decision is historical'
print(json.dumps(s))
