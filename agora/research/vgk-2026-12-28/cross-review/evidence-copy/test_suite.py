from copy import deepcopy as dc
import itertools,json,os,shutil,subprocess,sys,tempfile
from pathlib import Path
from kernel import h,context,inspect
from conventional import eligible
BASE=Path(__file__).resolve().parent
def dump(f,v): f.write_text(json.dumps(v,indent=2,sort_keys=True)+'\n')
def scenario(readings=(4,8),incl=False,rev=1):
    c={'version':1,'text':'Flag totals strictly greater than ten.','nodes':{'normalize':[],'classify':['normalize']},'order':['normalize','classify'],'threshold':10,'inclusive':incl,'integration':'audit','required_context':'scale-v1','effect':'synthetic-ledger','participants':{'producer':['builder'],'checker':['qa','builder'],'reviewer':['observer','builder'],'integrator':['desk']}}
    s={'revision':rev,'readings':list(readings),'context':'scale-v1','verifier_versions':{n:'v1' for n in ('normalize','classify','audit')},'effect':'settled','as_of':21}
    total=sum(readings);over=(total>=10 if incl else total>10)
    a={'normalize':total,'classify':over,'audit':{'total':total,'over':over}};r={}
    for i,(n,d) in enumerate((('normalize',[]),('classify',['normalize']),('audit',['normalize','classify']))):
        r[n]={'node':n,'goal':h(c),'revision':rev,'context':context(n,s),'deps':{x:h(r[x]) for x in d},'artifact':h(a[n]),'producer':'builder','checker':'qa','reviewer':'desk' if n=='audit' else 'observer','checked':True,'reviewed':True,'issued':10+i,'expires':60,'attempt':i+1}
    b={'format':1,'contract':c,'artifacts':a,'receipts':r,'prior':s}
    t={'contract':h(c),'package':h(b),'current':dc(s)}
    return b,t
def create(i):
    b,t=scenario()
    r=b['receipts'];c=b['contract'];s=t['current']
    if i==2:s['readings']=[6,6]
    if i==3:r['normalize']['attempt']=4;t['package']=h(b)
    if i==4:s['revision']=2
    if i==5:r['classify']['reviewer']='builder';t['package']=h(b)
    if i==6:del r['classify'];t['package']=h(b)
    if i==7:c['order'].remove('classify');t['package']=h(b)
    if i==8:s['effect']='unknown'
    if i==9:del r['normalize']['reviewed'];t['package']=h(b)
    if i==10:del r['audit'];t['package']=h(b)
    if i==11:s['as_of']=60
    if i==12:b['artifacts']['classify']=not b['artifacts']['classify']
    if i==13:s['verifier_versions']['classify']='v2'
    if i==14:b,t=scenario((11,1),rev=2)
    if i==16:b,t=scenario((5,5),incl=True)
    return b,t
cases=[
('clean','VERIFIED'),('changed input, identical output','STALE'),('upstream reissued, old downstream','STALE'),('old revision','STALE'),('self-review','REJECTED'),('missing obligation','BLOCKED'),('mutated spec','REJECTED'),('unknown effect','BLOCKED'),('incomplete receipt','REJECTED'),('no independent integration seal','BLOCKED'),('expired receipt','EXPIRED'),('artifact changed after pin','REJECTED'),('checker context changed','STALE'),('properly re-issued revision','VERIFIED'),('fresh-directory replay','VERIFIED'),('common wrong oracle, unresolved','VERIFIED')]
def replay(b,t,expected):
    with tempfile.TemporaryDirectory() as d:
        dst=Path(d)
        shutil.copy(BASE/'kernel.py',dst/'verifier.py')
        dump(dst/'subject.json',b);dump(dst/'external.json',t)
        p=subprocess.run([sys.executable,'-I','verifier.py','subject.json','external.json'],capture_output=True,cwd=dst,text=True,timeout=10)
        assert json.loads(p.stdout)==expected and (p.returncode==0)==(expected['status']=='VERIFIED')
def main():
    e=BASE/'evidence';e.mkdir(exist_ok=True);rows=[]
    for i,(label,expect) in enumerate(cases,start=1):
        b,t=create(i);actual=inspect(b,t);m=eligible(b,t)
        assert actual['status']==expect,(i,actual)
        assert m==(expect=='VERIFIED'),(i,'comparison',m)
        if i in (2,4,8,11,13):assert actual['history']=='VERIFIED',(i,actual)
        if i==16: assert b['artifacts']['classify'] and not(sum(t['current']['readings'])>10)
        replay(b,t,actual)
        prefix=f'{i:02}-'
        dump(e/(prefix+'package.json'),b);dump(e/(prefix+'trusted.json'),t)
        rows.append({'id':i,'case':label,'expected_mechanical_status':expect,'kernel':actual,'conventional_accepted':m,'independently_replayed':True,'product_semantics':'FALSE ACCEPT: policy mistranscribed' if i==16 else 'as expected'})
    dump(BASE/'results.json',rows)
    print(f'{len(rows)} fixture outcomes match matrix; {len(rows)} fresh-directory subprocess replays; {sum(row["conventional_accepted"] for row in rows)} accepted by each; includes 1 unresolved semantic FALSE ACCEPT.')
if __name__=='__main__': main()
