#!/usr/bin/env python3
"""Development-only CLI comparison. Does not generate prose or score voice."""
import argparse, hashlib, json, pathlib, subprocess, sys, tempfile
ROOT=pathlib.Path(__file__).resolve().parents[3]
SKILL="papa-kojo-writing-style"
STABLE="279922ce3446fa5b952d7226fd152b28425529aa"
GEMINI="bb48d7438ccde8f225ac7a8b4149ca9ea97d3ac7"
# Intentionally paired positive/negative cases; written before this CLI run.
# A negative is a cue we believe should not require revision, not proof of poor prose.
CASES=[
("reversal_true","original_check.py","post","The invoice is not paid. It is due on Friday.","contrast_flip",False),
("reversal_style","original_check.py","post","Good design is not decoration. It is clarity.","contrast_flip",True),
("reversal_true2","original_check.py","post","The venue was not open. It was locked until nine.","contrast_flip",False),
("reversal_style2","original_check.py","post","Success is not luck. It is discipline.","contrast_flip",True),
("quoted_double","original_check.py","post",'The manager quoted "ensure we unlock a seamless journey" in the meeting.',"avoid_word",False),
("quoted_straight_single","original_check.py","post","The manager quoted 'ensure we unlock a seamless journey' in the meeting.","avoid_word",False),
("quoted_curly_single","original_check.py","post","The manager quoted ‘ensure we unlock a seamless journey’ in the meeting.","avoid_word",False),
("unquoted_avoid","original_check.py","post","We will unlock a seamless journey for customers.","avoid_word",True),
("quote_emoji","original_check.py","formal",'The message contained the exact text "Well done! 🎉".',"register_emoji",False),
("emoji_formal","original_check.py","formal","Thank you for the report 🎉.","register_emoji",True),
("quote_exclamation","original_check.py","formal",'The supplied quotation was "Stop!".',"register_exclamation",False),
("ordinary_exclamation","original_check.py","formal","The report is ready!","register_exclamation",True),
("transition_personal","original_check.py","post","The shop was busy. However, the cash was missing.","formal_transition",True),
("transition_formal","original_check.py","formal","The report was late. However, the totals were accurate.","formal_transition",False),
("intensifier","original_check.py","post","That meeting was extremely useful for the team.","ornate_intensifier",True),
("intensifier_deeply","original_check.py","post","The meeting was deeply transformative.","ornate_intensifier",True),
("plain_intensifier","original_check.py","post","The meeting was very useful.","ornate_intensifier",False),
("quote_intensifier","original_check.py","post",'She described it as "extremely useful".',"ornate_intensifier",False),
("approved_say_find","conversation_check.py","longform","Say you find that evenings are hard.","detached_say",False),
("detached_say_have","conversation_check.py","longform","Say you have a shop with two customers.","detached_say",True),
("detached_say_sell","conversation_check.py","longform","Say you sell a shirt for GH₵120.","detached_say",True),
("genuine_instruction","conversation_check.py","longform","Say hello to your neighbour.","detached_say",False),
("formal_assumption","conversation_check.py","formal","Suppose a shirt costs GH₵120.","detached_suppose",False),
("detached_suppose","conversation_check.py","longform","Suppose a shirt costs GH₵120.","detached_suppose",True),
]
def cli(path,args,text):
    proc=subprocess.run([sys.executable,str(path),*args],input=text,text=True,encoding="utf-8",capture_output=True,timeout=30)
    if proc.returncode: raise RuntimeError(f"{path.name}: {proc.returncode}: {proc.stderr}")
    return json.loads(proc.stdout)
def run_tree(tree):
    rows=[]
    for id,script,reg,body,flag,want in CASES:
        args=["--register",reg]+(["--json"] if script=="original_check.py" else [])
        data=cli(tree/"scripts"/script,args,body)
        got=flag in {f["id"] for f in data["flags"]}
        rows.append(dict(id=id,expected=want,observed=got,match=got==want,flags=[f["id"] for f in data["flags"]]))
    # Comma metric: actual punctuation commas should count when adjacent to a digit
    # except commas inside digit-grouped numbers. Reference answer is two.
    metric_text="On Monday I checked 3, and on Tuesday I checked 4, while the total cost was 1,200 cedis."
    metric=cli(tree/"scripts"/"original_check.py",["--register","post","--json"],metric_text)["metrics"]
    tests=[]
    for test in sorted((tree/"tests").glob("*.py")):
        if not (test.name.startswith("test_") or test.name.endswith("_e2e.py")): continue
        source=test.read_text(encoding="utf-8")
        if "__main__" not in source:
            tests.append(dict(file=test.name,status="not_run",reason="no direct CLI entrypoint"));continue
        r=subprocess.run([sys.executable,str(test)],cwd=tree,capture_output=True,text=True,encoding="utf-8",timeout=120)
        tests.append(dict(file=test.name,status="pass" if r.returncode==0 else "fail",returncode=r.returncode,output=(r.stdout+"\n"+r.stderr)[-4000:]))
    return dict(cases=rows,matches=sum(x["match"] for x in rows),total=len(rows),metrics=metric,expected_commas=2,existing_tests=tests)
def main():
    p=argparse.ArgumentParser()
    p.add_argument("stable",type=pathlib.Path);p.add_argument("gemini",type=pathlib.Path);p.add_argument("--out",type=pathlib.Path,required=True)
    args=p.parse_args()
    data={name:run_tree(path.resolve()) for name,path in [("stable",args.stable),("gemini",args.gemini)]}
    data["limitations"]="Synthetic, developer-authored diagnostics; no new writing, author voice score, or generalization conclusion. Legacy checker does not implement all new flags."
    args.out.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    for n in ("stable","gemini"):
        r=data[n]
        print(n, r["matches"],"/",r["total"],"cases; existing tests",[(x["file"],x["status"]) for x in r["existing_tests"]])
        print("metric",r["metrics"])
        print("mismatches",[x["id"] for x in r["cases"] if not x["match"]])
if __name__=="__main__":main()
