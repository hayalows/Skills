#!/usr/bin/env python3
"""Business Craft finite-horizon acquisition/cohort and cash-flow screen.
JSON in/out, Python standard library, no network. Expected-value planning, not
an accounting statement, tax calculator or prediction. See references/model.md.
"""
import json, math, sys
from decimal import Decimal, ROUND_CEILING, localcontext

VERSION="1.0.0"
D=Decimal
ZERO=D(0)
ONE=D(1)
RATES={"conversion_rate","churn_rate","refund_rate","default_rate"}
COUNTS={"horizon_months","payment_lag_months"}
FIELDS={"currency","horizon_months","leads_per_month","conversion_rate","acquisition_spend",
 "initial_price","initial_delivery_cost","initial_variable_cost","recurring_price","recurring_delivery_cost",
 "recurring_variable_cost","churn_rate","refund_rate","default_rate","payment_lag_months",
 "fixed_costs","owner_salary","opening_cash","minimum_cash","sales_capacity_new","fulfilment_capacity_active"}

def parse(data):
    if not isinstance(data,dict): raise ValueError("Input must be an object")
    missing=FIELDS-data.keys();extra=data.keys()-FIELDS
    if missing or extra:raise ValueError("Missing: "+", ".join(sorted(missing))+"; unknown: "+", ".join(sorted(extra)))
    if data["currency"]!="GHS":raise ValueError("Use GHS and convert externally with dated, explicit FX assumptions")
    p={"currency":"GHS"}
    for key in sorted(FIELDS-{"currency"}):
        v=data[key]
        if isinstance(v,bool) or not isinstance(v,(int,float,D)):raise ValueError(key+" must be numeric")
        n=D(str(v))
        if not n.is_finite() or n<0 or n>D("1000000000000"):raise ValueError(key+" outside finite nonnegative range")
        if key in RATES and n>1:raise ValueError(key+" must be a fraction from 0 to 1")
        if key in COUNTS:
            if n!=n.to_integral_value():raise ValueError(key+" must be an integer")
            if key=="horizon_months" and not 1<=n<=60:raise ValueError("horizon_months must be 1 to 60")
            if key=="payment_lag_months" and n>60:raise ValueError("payment_lag_months must be 0 to 60")
            p[key]=int(n)
        else:p[key]=n
    if not recurring(p) and p["churn_rate"]!=0:raise ValueError("One-off offer requires zero churn")
    return p

def recurring(p):return any(p[k]>0 for k in ("recurring_price","recurring_delivery_cost","recurring_variable_cost"))
def divide(a,b):return a/b if b is not None and b!=0 else None
def round_up(a):return int(a.to_integral_value(rounding=ROUND_CEILING))
def serial(v):
    if isinstance(v,D):return float(v)
    if isinstance(v,dict):return {k:serial(x) for k,x in v.items()}
    if isinstance(v,list):return [serial(x) for x in v]
    return v

def economics(p,age):
    prefix="initial" if age==0 else "recurring"
    gross=p[prefix+"_price"]
    net=gross*(ONE-p["refund_rate"])
    bad=net*p["default_rate"]
    delivery=p[prefix+"_delivery_cost"]
    variable=p[prefix+"_variable_cost"]
    return dict(net=net,bad=bad,gross_profit=net-delivery,contribution=net-delivery-variable-bad,
                collectible=net-bad,delivery=delivery,variable=variable)

def calculate(p):
    h=p["horizon_months"];lag=p["payment_lag_months"]
    n=p["leads_per_month"]*p["conversion_rate"];spend=p["acquisition_spend"]
    cac=divide(spend,n);fixed=p["fixed_costs"]+p["owner_salary"]
    ages=h if recurring(p) else 1
    unit_in=[ZERO]*(ages+lag)
    unit_out=[ZERO]*(ages+lag)
    lifetime=ZERO;gross_ltv=ZERO;net_ltv=ZERO
    first=economics(p,0)
    survive=ONE
    for age in range(ages):
        e=economics(p,age)
        lifetime+=survive*e["contribution"];gross_ltv+=survive*e["gross_profit"]
        net_ltv+=survive*e["net"]
        unit_in[age+lag]+=survive*e["collectible"]
        unit_out[age]+=survive*(e["delivery"]+e["variable"])
        survive*=ONE-p["churn_rate"]
    # Earliest positive period-end cumulative cash from one acquisition.
    # If it later goes negative, the earlier crossing is not a durable payback.
    payback=None;running=-cac if cac is not None else None
    if running is not None:
        balances=[]
        for received,spent in zip(unit_in,unit_out):
            running+=received-spent;balances.append(running)
        for k in range(len(balances)):
            if min(balances[k:])>=0:
                payback=30*(k+1);break
    after=first["contribution"]-cac if cac is not None else None
    unit=dict(expected_new_customers=n,cac=cac,first_net_revenue=first["net"],first_expected_bad_debt=first["bad"],
      first_gross_profit=first["gross_profit"],first_contribution_before_cac=first["contribution"],
      first_contribution_after_cac=after,first_cash_collected=unit_in[0],
      first_cash_spent_before_fixed=unit_out[0]+cac if cac is not None else None,
      first_gross_margin=divide(first["gross_profit"],first["net"]),
      first_contribution_margin=divide(first["contribution"],first["net"]),
      horizon_net_revenue_ltv=net_ltv,horizon_gross_profit_ltv=gross_ltv,horizon_contribution_ltv=lifetime,
      ltv_to_cac=divide(lifetime,cac),gross_ltv_to_cac=divide(gross_ltv,cac),
      break_even_cac=max(ZERO,lifetime),target_cac_low=max(ZERO,lifetime)*D(".6"),
      target_cac_high=max(ZERO,lifetime)*D(".7"),cash_payback_days=payback,
      first_period_fixed_break_even_customers=round_up(fixed/after) if after is not None and after>0 else None,
      first_30_day_gross_profit_to_cac=divide(first["gross_profit"],cac),
      first_30_day_cash_contribution_to_cac=divide(unit_in[0]-unit_out[0],cac))
    # Cohort ledger: no opening customers, no debt financing or tax. All
    # delivery/variable expenses incurred even if the customer never pays.
    rev=[ZERO]*h;bad=[ZERO]*h;delivery=[ZERO]*h;variable=[ZERO]*h;active=[ZERO]*h
    inflow=[ZERO]*(h+lag)
    for birth in range(h):
        size=n
        for age in range(min(ages,h-birth)):
            t=birth+age;e=economics(p,age)
            active[t]+=size;rev[t]+=size*e["net"];bad[t]+=size*e["bad"]
            delivery[t]+=size*e["delivery"];variable[t]+=size*e["variable"]
            inflow[t+lag]+=size*e["collectible"];size*=ONE-p["churn_rate"]
    cash=p["opening_cash"];floor=cash;periods=[];profit_total=ZERO;capacity=True
    for t in range(h):
        gp=rev[t]-delivery[t];contribution=gp-variable[t]-bad[t]
        out=delivery[t]+variable[t]+spend+fixed
        before=cash-out # conservative all expenses before collections
        cash=before+inflow[t];floor=min(floor,before,cash)
        profit=contribution-spend-fixed;profit_total+=profit
        sales_ok=n<=p["sales_capacity_new"]
        fulfilment_ok=active[t]<=p["fulfilment_capacity_active"]
        capacity=capacity and sales_ok and fulfilment_ok
        periods.append(dict(period=t+1,new_customers=n,active_customers=active[t],net_revenue=rev[t],
          expected_bad_debt=bad[t],gross_profit=gp,contribution_before_acquisition=contribution,
          acquisition_spend=spend,owner_adjusted_operating_profit=profit,
          cash_collected=inflow[t],cash_spent=out,conservative_precollection_cash=before,
          closing_cash=cash,sales_capacity_ok=sales_ok,fulfilment_capacity_ok=fulfilment_ok))
    return dict(inputs=p,unit=unit,periods=periods,ending_cash=cash,net_cash_change=cash-p["opening_cash"],
                conservative_cash_floor=floor,uncollected_tail=sum(inflow[h:],ZERO),capacity_ok=capacity,
                total_owner_adjusted_operating_profit=profit_total)

def scenarios(p):
    down=dict(p);up=dict(p)
    # Same contact volume, spend up 20%, conversion down 20%: CAC rises 50%
    # together if base conversion is positive. Do not apply a second CAC multiplier.
    down["acquisition_spend"]*=D("1.2");down["conversion_rate"]*=D(".8")
    down["refund_rate"]=min(ONE,p["refund_rate"]+D(".05"))
    down["default_rate"]=min(ONE,p["default_rate"]+D(".02"))
    for key in ("initial_delivery_cost","recurring_delivery_cost"):down[key]*=D("1.1")
    up["conversion_rate"]=min(ONE,p["conversion_rate"]*D("1.1"))
    up["refund_rate"]=max(ZERO,p["refund_rate"]-D(".02"))
    up["default_rate"]=max(ZERO,p["default_rate"]-D(".01"))
    return down,up

def screen(base,down):
    p=base["inputs"];u=base["unit"];checks={}
    def gate(name,ok):checks[name]=bool(ok)
    gate("sales_exist",u["expected_new_customers"]>0)
    gate("positive_first_contribution_after_cac",u["first_contribution_after_cac"] is not None and u["first_contribution_after_cac"]>0)
    gate("positive_owner_adjusted_operating_profit",base["total_owner_adjusted_operating_profit"]>0)
    gate("positive_base_cash_change",base["net_cash_change"]>0)
    gate("base_cash_survives_conservative_order",base["conservative_cash_floor"]>=p["minimum_cash"])
    gate("downside_cash_survives_conservative_order",down["conservative_cash_floor"]>=p["minimum_cash"])
    gate("base_capacity",base["capacity_ok"]);gate("downside_capacity",down["capacity_ok"])
    if u["cac"] is not None and u["cac"]>0:
        gate("ltv_to_cac_at_least_3",u["ltv_to_cac"] is not None and u["ltv_to_cac"]>=3)
        gate("cac_at_most_70_percent_of_break_even",u["cac"]<=u["target_cac_high"])
        gate("durable_cash_payback_within_30_days",u["cash_payback_days"] is not None and u["cash_payback_days"]<=30)
    failing=[k for k,v in checks.items() if not v]
    status="hold" if failing else "review_required" if u["cac"]==0 else "passes_model_screen"
    return dict(status=status,checks=checks,failed=failing,notice="Conditional model screen only. Verify observed inputs, cash timing, obligations, capacity and legal constraints before any scale decision.")

def main():
    try:
        data=json.load(sys.stdin,parse_float=D,parse_constant=lambda x: (_ for _ in ()).throw(ValueError("Non-finite number")))
        with localcontext() as ctx:
            ctx.prec=40
            p=parse(data);down,up=scenarios(p)
            b,d,u=calculate(p),calculate(down),calculate(up)
            result=dict(version=VERSION,currency="GHS",base=b,downside=d,upside=u,screen=screen(b,d),
                assumptions=["30-day model periods, not exact due dates","No opening customers, tax, inventory financing, debt or capital expenditure",
                "Expected fractional customers; demand is not clipped at capacity","Refunds reduce revenue immediately; default affects remaining invoices",
                "Collections occur after stated lag; tail receivables are not cash in horizon","Fixed cost includes explicit separate owner salary only once",
                "Expected cohort survival uses constant churn; refund/default do not separately change retention",
                "Downside and upside are illustrative parameter shocks, not probabilities"])
            print(json.dumps(serial(result),indent=2,allow_nan=False))
        return 0
    except (ValueError,TypeError,ArithmeticError,OverflowError) as exc:
        print(json.dumps({"error":str(exc)},ensure_ascii=False));return 2

if __name__=="__main__":sys.exit(main())
