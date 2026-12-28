from copy import deepcopy as dc
from test_suite import scenario
from kernel import h, inspect
from conventional import eligible
import json,subprocess,sys,tempfile,pathlib

def cases():
    def reprior(b,t): t['package']=h(b)
    def fix(b,t):
        rs=b['receipts'];rs['classify']['deps']['normalize']=h(rs['normalize'])
        rs['audit']['deps']={n:h(rs[n]) for n in ['normalize','classify']};reprior(b,t)
    def future(b,t): b['receipts']['normalize']['issued']=22;fix(b,t)
    def missing(b,t): del t['current']['effect']
    def present_failure(b,t): t['current']['effect']='failed'
    def backward_clock(b,t): t['current']['as_of']=20
    def unsupported_rev(b,t): t['current']['revision']=-1
    def audit_context(b,t): t['current']['verifier_versions']['audit']='v2'
    def incomplete(b,t): t['current']['effect']='unknown';del b['receipts']['classify'];reprior(b,t)
    def child_precedes_parent(b,t): b['receipts']['classify']['issued']=1;fix(b,t)
    def wrong_type_bool_revision(b,t): b['receipts']['normalize']['revision']=True;fix(b,t)
    def reopened_footprint(b,t): t['current']['effect']='unknown'
    def final_review_old_producer(b,t): 
        b['contract']['participants']['integrator'].append('builder')
        c=b['contract'];t['contract']=h(c)
        for r in b['receipts'].values(): r['goal']=h(c)
        b['receipts']['audit']['reviewer']='builder';fix(b,t)
    def duplicate_inputs(b,t): t['current']['readings']=[12]
    def artifact_mutated_but_reanchored(b,t): 
        b['artifacts']['normalize']=True;b['receipts']['normalize']['artifact']=h(True);fix(b,t)
    def stale_pass_no_live_time(b,t): pass
    specs=[
        ('future receipt relative to authoritative current time',future,'BLOCKED', True),
        ('missing current effect datum',missing,'REJECTED', True),
        ('authoritative effect failed',present_failure,'BLOCKED', True),
        ('clock regresses before saved prior view',backward_clock,'REJECTED', True),
        ('invalid revision current view',unsupported_rev,'REJECTED', True),
        ('integration checker version changed',audit_context,'STALE', True),
        ('both independent obligation and effect missing',incomplete,'BLOCKED', True),
        ('synthetic child issue clock predates dependency by 9',child_precedes_parent,'REJECTED', True),
        ('boolean receipt revision compared equal to integer',wrong_type_bool_revision,'REJECTED', True),
        ('previous settled effect now unknown',reopened_footprint,'BLOCKED', True),
        ('same producer became integrator',final_review_old_producer,'REJECTED', True),
        ('altered inputs same total',duplicate_inputs,'STALE', True),
        ('typed output boolean instead of sum, pinned by fixture root',artifact_mutated_but_reanchored,'REJECTED',True),
        ('offline old intact trust view, actual latest time absent',stale_pass_no_live_time,'VERIFIED',False),
    ]
    rows=[]
    for name,f,expect,guard in specs:
        b,t=scenario();f(b,t);actual=inspect(b,t)
        row=dict(case=name,actual=actual,conventional_eligible=eligible(b,t),expected=expect,guard_case=guard)
        if guard: assert expect==actual['status'],row
        if not guard: assert actual['status']=='VERIFIED',row
        rows.append(row)
    # No real CLI or network effect: malformed local sample simply demonstrates non-JSON failure path.
    with tempfile.TemporaryDirectory() as tmp:
        p=pathlib.Path(tmp)/'truncated.json';p.write_text('{')
        cmd=[sys.executable,'-I','kernel.py',str(p),'evidence/01-trusted.json']
        out=subprocess.run(cmd,capture_output=True,text=True)
        assert out.returncode==1 and json.loads(out.stdout)['status']=='REJECTED' and not out.stderr;rows.append(dict(case='truncated JSON CLI',returncode=out.returncode,stdout=out.stdout,error=out.stderr,mechanical='refused with structured JSON'))
    return rows
if __name__=='__main__': print(json.dumps(cases(),indent=2))
