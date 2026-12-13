#!/usr/bin/env python3
"""Predeclared CLI boundary tests for a disposable overlay, not voice judging."""
import json, pathlib, subprocess, sys
# Expected counts use the nominee's documented prose-only date/place exclusions.
# Unmatched quote syntax is intentionally left as original prose.
METRIC_CASES=[
 ("after_number","I paid 3, and she paid 4.",200.0),
 ("two_after_numbers","I paid 3, and she paid 4, before noon.",285.7),
 ("thousands","We paid 1,200 cedis, and left.",200.0),
 ("millions","We paid 12,345,678 cedis.",0.0),
 ("decimal","We paid 2,500.50 cedis, then left.",200.0),
 ("numeric_list","The figures were 2,3, and 4.",500.0),
 ("quoted_commas",'He wrote "one, two, three" and left, quietly.',200.0),
 ("date","On Monday, 12 December, 2026, we met.",200.0),
]
FLAG_CASES=[
 ("rhetoric_followed_by_schedule","original_check.py","post","Success is not luck. It is discipline. The session starts on Monday.","contrast_flip",True),
 ("rhetoric_followed_by_amount","original_check.py","post","Leadership is not control. It is trust. The fee is GH₵50.","contrast_flip",True),
 ("genuine_time","original_check.py","post","The meeting is not on Tuesday. It is on Wednesday at 10 a.m.","contrast_flip",False),
 ("genuine_amount","original_check.py","post","The fee is not $120. It is $95.","contrast_flip",False),
 ("genuine_status","original_check.py","post","The invoice is not paid. It is due on Friday.","contrast_flip",False),
 ("sell","conversation_check.py","longform","Say you sell a shirt for GH₵120.","detached_say",True),
 ("borrow","conversation_check.py","longform","Say you borrow money from a friend.","detached_say",True),
 ("owe","conversation_check.py","longform","Say you owe a supplier for the stock.","detached_say",True),
 ("receive","conversation_check.py","longform","Let us say you receive a late invoice.","detached_say",True),
 ("approved","conversation_check.py","longform","Say you find that evenings are hard.","detached_say",False),
 ("instruction","conversation_check.py","longform","Say hello to your neighbour.","detached_say",False),
 ("formal","conversation_check.py","formal","Say you sell a shirt for GH₵120.","detached_say",False),
]
def call(tree,script,reg,body):
    args=["--register",reg]+(["--json"] if script=="original_check.py" else [])
    p=subprocess.run([sys.executable,str(tree/"scripts"/script),*args],input=body,text=True,encoding="utf-8",capture_output=True,timeout=20,check=True)
    return json.loads(p.stdout)
def run(tree):
    rows=[]
    for id,body,expected in METRIC_CASES:
        got=call(tree,"original_check.py","post",body)["metrics"]["comma_per_1k"]
        rows.append(dict(id=id,expected=expected,observed=got,match=got==expected))
    for id,script,reg,body,flag,expected in FLAG_CASES:
        got=flag in {f["id"] for f in call(tree,script,reg,body)["flags"]}
        rows.append(dict(id=id,expected=expected,observed=got,match=got==expected))
    return dict(matches=sum(x["match"] for x in rows),total=len(rows),rows=rows)
if __name__=="__main__":
    data={name:run(pathlib.Path(path)) for name,path in zip(("nominee","overlay"),sys.argv[1:3])}
    pathlib.Path(sys.argv[3]).write_text(json.dumps(data,indent=2)+"\n",encoding="utf-8")
    for name,r in data.items():print(name,r["matches"],"/",r["total"],"boundary cases",[(x["id"],x["expected"],x["observed"]) for x in r["rows"] if not x["match"]])
    if any(x["match"] and not y["match"] for x,y in zip(data["nominee"]["rows"],data["overlay"]["rows"])):raise SystemExit("Regression on frozen boundary cases")
