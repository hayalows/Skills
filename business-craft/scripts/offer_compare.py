"""Compare incremental 30-day acquisition/offer scenarios. No dependencies."""
import json
import math
import sys
from decimal import Decimal as D, InvalidOperation

RATES = ("qualified_rate", "purchase_rate", "refund_rate", "default_rate", "collected_fraction")
AMOUNTS = ("leads", "price", "delivery_cost", "variable_cost", "acquisition_spend",
           "free_cost_per_lead", "fixed_cost", "hours_per_lead", "hours_per_customer",
           "available_hours", "opening_cash", "reserve_floor")
FIELDS = set(RATES + AMOUNTS)

def dec(x):
    if isinstance(x, bool) or not isinstance(x, (int,float,D)):
        raise ValueError("Expected a JSON number")
    v = D(str(x))
    if not v.is_finite() or v < 0 or v > D("1e12"):
        raise ValueError("Numbers must be finite, nonnegative, <= 1e12")
    return v

def divide(a,b):
    return a/b if b else None

def evaluate(raw):
    if not isinstance(raw,dict) or set(raw) != FIELDS:
        raise ValueError("Scenario fields do not match the documented contract")
    s={k:dec(v) for k,v in raw.items()}
    if any(s[k]>1 for k in RATES):
        raise ValueError("Rates must be <= 1")
    leads=s["leads"]
    buyers=leads*s["qualified_rate"]*s["purchase_rate"]
    net_unit=s["price"]*(1-s["refund_rate"])*(1-s["default_rate"])
    cost_unit=s["delivery_cost"]+s["variable_cost"]
    front=s["acquisition_spend"]+leads*s["free_cost_per_lead"]+s["fixed_cost"]
    costs=front+buyers*cost_unit
    revenue=buyers*net_unit
    collections=revenue*s["collected_fraction"]
    contribution=revenue-costs
    cash_change=collections-costs
    low=s["opening_cash"]-costs
    hours=leads*s["hours_per_lead"]+buyers*s["hours_per_customer"]
    margin=net_unit-cost_unit
    cash_margin=net_unit*s["collected_fraction"]-cost_unit
    viable_margin = margin>0
    be_buyers=front/margin if viable_margin else None
    cash_be_buyers=front/cash_margin if cash_margin>0 else None
    qualified=leads*s["qualified_rate"]
    checks={"positive_buyers":buyers>0,"positive_contribution":contribution>0,
            "positive_cash_change":cash_change>=0,"reserve":low>=s["reserve_floor"],
            "capacity":hours<=s["available_hours"]}
    return {"expected_buyers":buyers,"net_revenue":revenue,"cash_collected":collections,
            "costs":costs,"contribution":contribution,"cash_change":cash_change,
            "conservative_cash_floor":low,"required_hours":hours,
            "acquisition_cost_per_buyer":divide(s["acquisition_spend"]+leads*s["free_cost_per_lead"],buyers),
            "contribution_per_buyer_before_campaign":margin,
            "break_even_buyers":be_buyers,"break_even_purchase_rate":divide(be_buyers,qualified) if be_buyers is not None else None,
            "cash_break_even_buyers":cash_be_buyers,"cash_break_even_purchase_rate":divide(cash_be_buyers,qualified) if cash_be_buyers is not None else None,
            "checks":checks,"passes":all(checks.values())}

def compare(payload):
    if not isinstance(payload,dict) or set(payload)!={"currency","baseline","alternatives"}:
        raise ValueError("Expected currency, baseline and alternatives")
    currency=payload["currency"]
    if not isinstance(currency,str) or len(currency)!=3 or not currency.isascii() or not currency.isalpha() or currency!=currency.upper():
        raise ValueError("Use a three-letter uppercase currency code; no FX conversion")
    alternatives=payload["alternatives"]
    if not isinstance(alternatives,list) or not 1<=len(alternatives)<=50:
        raise ValueError("Supply 1 to 50 alternatives")
    def option(x):
        if not isinstance(x,dict) or set(x)!={"name","evidence","base","downside"}:
            raise ValueError("Expected name, evidence, base and downside")
        if not isinstance(x["name"],str) or not x["name"].strip() or len(x["name"])>120:
            raise ValueError("Invalid name")
        if x["evidence"] not in ("observed","estimated","hypothetical"):
            raise ValueError("Invalid evidence status")
        for key in ("opening_cash","reserve_floor","available_hours"):
            if x["base"].get(key)!=x["downside"].get(key):
                raise ValueError("Compare scenarios on the same resource limits")
        return {"name":x["name"],"evidence":x["evidence"],"base":evaluate(x["base"]),"downside":evaluate(x["downside"])}
    baseline=option(payload["baseline"])
    results=[]; names={baseline["name"]}
    for x in alternatives:
        for key in ("opening_cash","reserve_floor","available_hours"):
            if x["base"].get(key)!=payload["baseline"]["base"].get(key):
                raise ValueError("Alternatives must share cash reserve and capacity limits")
        r=option(x)
        if r["name"] in names: raise ValueError("Duplicate alternative name")
        names.add(r["name"])
        r["base_incremental_contribution"]=r["base"]["contribution"]-baseline["base"]["contribution"]
        r["downside_incremental_contribution"]=r["downside"]["contribution"]-baseline["downside"]["contribution"]
        r["eligible_for_trial_review"]=(r["base"]["passes"] and r["downside"]["passes"]
               and r["base_incremental_contribution"]>0 and r["downside_incremental_contribution"]>=0)
        results.append(r)
    eligible=[r for r in results if r["eligible_for_trial_review"]]
    eligible.sort(key=lambda x:(x["downside_incremental_contribution"],x["base_incremental_contribution"]),reverse=True)
    return {"currency":currency,"baseline":baseline,"alternatives":results,
            "candidate":eligible[0]["name"] if eligible else None,
            "decision":"trial_review_only" if eligible else "hold_or_repair",
            "limitations":"Expected 30-day scenario, not a forecast. Costs assumed before collections. Excludes existing liabilities, tax and long-term cohorts. No spending authorization. Review evidence and experiment design."}

def convert(x):
    if isinstance(x,D):
        return float(x)
    raise TypeError("Unsupported output")

if __name__=="__main__":
    try:
        payload=json.load(sys.stdin,parse_float=D,parse_int=D)
        result=compare(payload)
        print(json.dumps(result,default=convert,allow_nan=False,indent=2))
    except (ValueError,TypeError,KeyError,AttributeError,InvalidOperation,OverflowError) as e:
        print(json.dumps({"error":str(e)}))
        sys.exit(1)
