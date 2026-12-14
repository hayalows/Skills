"""Deterministic regression and property tests for the offer comparator."""
import copy, random, sys, pathlib, json, subprocess
from decimal import Decimal as D
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"scripts"))
from offer_compare import evaluate,compare
def scenario(**kw):
    s=dict(leads=100,qualified_rate=.5,purchase_rate=.2,price=500,delivery_cost=100,variable_cost=20,refund_rate=0,default_rate=0,collected_fraction=1,acquisition_spend=500,free_cost_per_lead=0,fixed_cost=0,hours_per_lead=.1,hours_per_customer=2,available_hours=100,opening_cash=10000,reserve_floor=1000)
    s.update(kw);return s
def option(name,base,down=None,evidence="hypothetical"):
    return dict(name=name,evidence=evidence,base=base,downside=down or copy.deepcopy(base))
def run():
    s=scenario();r=evaluate(s)
    assert r["expected_buyers"]==10 and r["contribution"]==3300
    assert r["cash_change"]==3300 and r["required_hours"]==30
    assert r["conservative_cash_floor"]==8300 and r["passes"]
    assert r["acquisition_cost_per_buyer"]==50
    assert evaluate(scenario(leads=0))["acquisition_cost_per_buyer"] is None
    assert not evaluate(scenario(leads=0))["passes"]
    assert evaluate(scenario(price=0))["break_even_buyers"] is None
    assert not evaluate(scenario(collected_fraction=0))["passes"]
    assert not evaluate(scenario(available_hours=1))["passes"]
    assert not evaluate(scenario(opening_cash=1000))["passes"]
    assert evaluate(scenario(refund_rate=1))["net_revenue"]==0
    assert evaluate(scenario(default_rate=1))["net_revenue"]==0
    assert evaluate(scenario(free_cost_per_lead=10))["contribution"]==2300
    b=option("baseline",s)
    p=option("premium",scenario(price=700),scenario(price=650,purchase_rate=.19))
    f=option("free",scenario(leads=200,free_cost_per_lead=20),scenario(leads=200,free_cost_per_lead=25,purchase_rate=.1))
    data=dict(currency="GHS",baseline=b,alternatives=[f,p])
    ans=compare(data)
    assert ans["candidate"]=="premium" and ans["decision"]=="trial_review_only"
    assert not ans["alternatives"][0]["eligible_for_trial_review"]
    assert compare(dict(currency="GHS",baseline=b,alternatives=[f]))["candidate"] is None
    for bad in [scenario(purchase_rate=1.1),scenario(leads=-1),scenario(leads=True),scenario(price=float("inf")),scenario(extra=1)]:
        try: evaluate(bad)
        except ValueError: pass
        else: raise AssertionError("invalid accepted")
    rng=random.Random(20261214)
    for _ in range(1000):
        q=scenario(leads=rng.randint(0,1000),price=rng.randint(0,1000),purchase_rate=rng.random(),qualified_rate=rng.random(),refund_rate=rng.random(),default_rate=rng.random(),collected_fraction=rng.random(),delivery_cost=rng.randint(0,500),free_cost_per_lead=rng.randint(0,20))
        a=evaluate(q)
        assert a["cash_change"]<=a["contribution"]
        assert a["cash_change"]==a["cash_collected"]-a["costs"]
        assert a["expected_buyers"]<=D(str(q["leads"]))
        higher=evaluate(dict(q,acquisition_spend=q["acquisition_spend"]+1))
        assert abs(a["contribution"]-higher["contribution"]-1)<D("1e-20")
        assert not higher["passes"] or a["passes"]
    script=pathlib.Path(__file__).resolve().parents[1]/"scripts"/"offer_compare.py"
    proc=subprocess.run([sys.executable,str(script)],input=json.dumps(data),capture_output=True,text=True)
    assert proc.returncode==0 and json.loads(proc.stdout)["candidate"]=="premium"
    proc=subprocess.run([sys.executable,str(script)],input="{}",capture_output=True,text=True)
    assert proc.returncode!=0 and "error" in json.loads(proc.stdout)
    print("PASS: fixed cases, invalid inputs, CLI integration, 1000 deterministic randomized cases")
if __name__=="__main__": run()
