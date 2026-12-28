"""Fresh follow-up not part of the 16 preregistered fixtures."""
import json
from test_suite import scenario,dump,BASE,replay
from kernel import h,inspect
from conventional import eligible
b,t=scenario();r=b['receipts']
r['normalize']['issued']=19
r['classify']['deps']['normalize']=h(r['normalize'])
r['audit']['deps']={n:h(r[n]) for n in ['normalize','classify']}
t['package']=h(b)
actual=inspect(b,t);conventional=eligible(b,t)
result={'why':'Downstream check issued at 11 cites upstream verdict dated 19; both claim completed observations under one trusted logical clock.','expected_safe':False,'vgk_v1':actual,'conventional':conventional}
assert actual['status']=='VERIFIED' and conventional
replay(b,t,actual)
dest=BASE/'exploratory';dest.mkdir(exist_ok=True)
for f,v in [('temporal-package.json',b),('temporal-trusted.json',t),('result.json',result)]: dump(dest/f,v)
print(json.dumps(result,sort_keys=True))
