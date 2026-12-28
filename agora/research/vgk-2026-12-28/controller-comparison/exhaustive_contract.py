"""Enumerate full small declared domain, independent SQLite ranking implementation."""
import itertools,json,sqlite3
from pathlib import Path
from contract import verify
sq=sqlite3.connect(':memory:');sq.execute('create table t(s,seq,temp)')
rows0=list(itertools.product('ab',[0,2],[7,8,9]))
outs=[[],['a'],['b'],['a','b'],['b','a'],['c'],['a','a']]
cases=0;errors=[]
for n in range(4):
 for rows in itertools.product(rows0,repeat=n):
  sq.execute('delete from t');sq.executemany('insert into t values (?,?,?)',rows)
  latest=sq.execute('with x as (select *, dense_rank() over(partition by s order by seq desc) r from t) select s,min(temp),max(temp) from x where r=1 group by s order by s').fetchall()
  for out in outs:
   expected=all(mn==mx for _,mn,mx in latest) and out==[s for s,mn,_ in latest if mn>8]
   if verify(rows,out)!=expected:errors.append({'rows':rows,'output':out,'expected':expected})
   cases+=1
p=Path(__file__).resolve().parent/'evidence-followon'/'contract-oracle-sweep.json'
p.write_text(json.dumps({'comparisons':cases,'formula':'7 candidate outputs * (1 + 12 + 12^2 + 12^3) ordered histories','mismatches':errors},indent=2));print(cases,len(errors))
