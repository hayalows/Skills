#!/usr/bin/env python3
"""Test the public JSON CLI, with synthetic inputs only. Run from any directory."""
import json, math, pathlib, random, subprocess, sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
CLI=ROOT/"scripts"/"business_model.py"
BASE=dict(currency="GHS",horizon_months=3,leads_per_month=100,conversion_rate=.2,
    acquisition_spend=2000,initial_price=500,initial_delivery_cost=100,
    initial_variable_cost=50,recurring_price=0,recurring_delivery_cost=0,
    recurring_variable_cost=0,churn_rate=0,refund_rate=0,default_rate=0,
    payment_lag_months=0,fixed_costs=1000,owner_salary=500,opening_cash=10000,
    minimum_cash=1000,sales_capacity_new=30,fulfilment_capacity_active=50)
records=[]
def run(**changes):
    data={**BASE,**changes}
    p=subprocess.run([sys.executable,str(CLI)],input=json.dumps(data),capture_output=True,text=True,encoding="utf-8",timeout=10)
    assert p.returncode==0, p.stderr
    return json.loads(p.stdout)
def eq(a,b):
    assert math.isclose(a,b,abs_tol=1e-7,rel_tol=1e-10),(a,b)
def case(name,fn):
    try: fn(); records.append(dict(name=name,status="pass"))
    except Exception as e: records.append(dict(name=name,status="fail",error=repr(e)))
def standard():
    r=run(); b=r["base"]; u=b["unit"]
    for key,val in dict(expected_new_customers=20,cac=100,first_net_revenue=500,first_gross_profit=400,
                        first_contribution_before_cac=350,first_contribution_after_cac=250,
                        horizon_contribution_ltv=350,ltv_to_cac=3.5,break_even_cac=350,
                        first_period_fixed_break_even_customers=6,cash_payback_days=30).items():eq(u[key],val)
    eq(b["periods"][0]["owner_adjusted_operating_profit"],3500)
    eq(b["ending_cash"],20500)
    assert r["screen"]["status"]=="passes_model_screen"
def lag():
    r=run(payment_lag_months=1);b=r["base"]
    eq(b["periods"][0]["cash_collected"],0);eq(b["periods"][0]["closing_cash"],3500)
    eq(b["ending_cash"],10500);eq(b["uncollected_tail"],10000)
    eq(b["unit"]["cash_payback_days"],60)
    assert r["screen"]["status"]!="passes_model_screen"
def recurring():
    b=run(horizon_months=3,initial_price=100,initial_delivery_cost=20,initial_variable_cost=10,
          recurring_price=100,recurring_delivery_cost=20,recurring_variable_cost=10,churn_rate=.5)["base"]
    eq(b["unit"]["horizon_contribution_ltv"],122.5)
    eq(b["periods"][2]["active_customers"],35)
    eq(b["periods"][2]["net_revenue"],3500)
def refunds_defaults():
    u=run(refund_rate=.1,default_rate=.2)["base"]["unit"]
    eq(u["first_net_revenue"],450);eq(u["first_expected_bad_debt"],90)
    eq(u["first_gross_profit"],350);eq(u["first_contribution_before_cac"],210)
    eq(u["first_cash_collected"],360)
def downside():
    r=run();u=r["downside"]["unit"]
    eq(u["cac"],150);eq(u["expected_new_customers"],16)
    eq(r["downside"]["inputs"]["refund_rate"],.05)
    eq(r["downside"]["inputs"]["initial_delivery_cost"],110)
def loss():
    r=run(initial_price=120)
    assert r["base"]["unit"]["first_contribution_after_cac"]<0
    assert r["screen"]["status"]=="hold"
def no_sales():
    r=run(conversion_rate=0)
    assert r["base"]["unit"]["cac"] is None
    assert r["base"]["unit"]["ltv_to_cac"] is None
    assert r["screen"]["status"]=="hold"
    eq(r["base"]["ending_cash"],-500)
def organic():
    r=run(acquisition_spend=0)
    eq(r["base"]["unit"]["cac"],0)
    assert r["base"]["unit"]["ltv_to_cac"] is None
    assert r["screen"]["status"]=="review_required"
def capacity():
    r=run(sales_capacity_new=10)
    assert not r["base"]["capacity_ok"];assert r["screen"]["status"]=="hold"
def recurring_capacity():
    r=run(recurring_price=500,recurring_delivery_cost=100,recurring_variable_cost=50,fulfilment_capacity_active=30)
    assert not r["base"]["capacity_ok"]
def cash_floor():
    r=run(opening_cash=1000,minimum_cash=500)
    assert r["base"]["ending_cash"]>1000
    assert r["base"]["conservative_cash_floor"]<500
    assert r["screen"]["status"]=="hold"
def all_refunded():
    r=run(refund_rate=1)
    eq(r["base"]["unit"]["first_net_revenue"],0)
    assert r["base"]["unit"]["first_gross_margin"] is None
    assert r["screen"]["status"]=="hold"
def churn_all():
    b=run(recurring_price=500,recurring_delivery_cost=100,churn_rate=1)["base"]
    eq(b["periods"][1]["active_customers"],20)
    eq(b["unit"]["horizon_contribution_ltv"],350)
def reject(name,changes=None,remove=None):
    data={**BASE,**(changes or {})}
    if remove:del data[remove]
    p=subprocess.run([sys.executable,str(CLI)],input=json.dumps(data),capture_output=True,text=True,encoding="utf-8",timeout=10)
    assert p.returncode!=0,name
    assert "error" in json.loads(p.stdout),p.stdout
for name,fn in [("one_off_known_answer",standard),("payment_lag",lag),("recurring_survival",recurring),
    ("refund_then_default",refunds_defaults),("joint_stress_no_double_count",downside),("negative_unit",loss),
    ("zero_sales",no_sales),("zero_cac",organic),("sales_capacity",capacity),("delivery_capacity",recurring_capacity),
    ("intraperiod_cash",cash_floor),("all_refunded",all_refunded),("full_churn",churn_all)]:case(name,fn)
for name,changes,remove in [
    ("missing",None,"initial_price"),("bad_currency",{"currency":"USD"},None),
    ("negative",{"initial_delivery_cost":-1},None),("bad_rate",{"refund_rate":1.01},None),
    ("bool",{"leads_per_month":True},None),("nan",{"initial_price":float("nan")},None),
    ("bad_horizon",{"horizon_months":0},None),("fractional_horizon",{"horizon_months":2.5},None),
    ("bad_lag",{"payment_lag_months":-1},None),("unknown",{"bogus":2},None),
    ("no_recurring_churn",{"churn_rate":.1},None),("negative_cash",{"opening_cash":-1},None)]:
    case(name,lambda n=name,c=changes,m=remove:reject(n,c,m))
# Independently expand cash and accrual ledgers by customer cohort. 100 seeded inputs.
rng=random.Random(161216)
def random_ledger(i):
    h=rng.randint(1,8); leads=rng.randint(1,90); cv=rng.choice([.1,.25,.4,.7]); n=leads*cv
    r=rng.choice([0,.05,.2]); d=rng.choice([0,.1,.3]); c=rng.choice([0,.2,.6,1])
    lag=rng.randint(0,3); recur=rng.choice([0,1]); c=c if recur else 0
    price=rng.randint(10,500); rp=rng.randint(10,200)*recur
    cost=rng.randint(0,150); rc=rng.randint(0,90)*recur
    var=rng.randint(0,40); rv=rng.randint(0,20)*recur
    spend=rng.randint(0,1000); fixed=rng.randint(0,500); salary=rng.randint(0,400)
    b=run(horizon_months=h,leads_per_month=leads,conversion_rate=cv,refund_rate=r,default_rate=d,
          churn_rate=c,payment_lag_months=lag,initial_price=price,recurring_price=rp,
          initial_delivery_cost=cost,recurring_delivery_cost=rc,initial_variable_cost=var,
          recurring_variable_cost=rv,acquisition_spend=spend,fixed_costs=fixed,owner_salary=salary)["base"]
    cash=BASE["opening_cash"];tail=0; total_profit=0
    inflow=[0]*(h+lag); revenue=[0]*h; expense=[0]*h; bad=[0]*h
    for birth in range(h):
        size=n
        for age in range(h-birth if recur else 1):
            t=birth+age; p=price if age==0 else rp; co=cost if age==0 else rc; v=var if age==0 else rv
            net=size*p*(1-r)
            revenue[t]+=net; bad[t]+=net*d; expense[t]+=size*(co+v)
            inflow[t+lag]+=net*(1-d);size*=1-c
    for t,row in enumerate(b["periods"]):
        out=expense[t]+spend+fixed+salary
        cash+=inflow[t]-out; profit=revenue[t]-bad[t]-out; total_profit+=profit
        eq(row["closing_cash"],cash);eq(row["owner_adjusted_operating_profit"],profit)
    eq(b["ending_cash"],cash);eq(b["total_owner_adjusted_operating_profit"],total_profit)
    eq(b["uncollected_tail"],sum(inflow[h:]))
for i in range(100):case(f"seeded_cohort_{i:03}",lambda i=i:random_ledger(i))
report={"passed":sum(x["status"]=="pass" for x in records),"total":len(records),"cases":records}
print(json.dumps(report,indent=2))
sys.exit(report["passed"]!=report["total"])
