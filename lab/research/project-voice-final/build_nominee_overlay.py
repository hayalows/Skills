#!/usr/bin/env python3
"""Build a conservative engineering overlay in a disposable copy of the frozen nominee.

Do not change the writing workflow or its version metadata. The overlay is identified
by this script and source commit, and is not an approved release.
"""
import pathlib, shutil, sys
def edit(tree,path,pairs):
    target=tree/path
    text=target.read_text(encoding="utf-8")
    for old,new,count in pairs:
        if text.count(old)!=count:raise SystemExit(f"Unexpected source in {path}: {old}")
        text=text.replace(old,new)
    target.write_text(text,encoding="utf-8")
def main():
    source,out=map(pathlib.Path,sys.argv[1:3])
    if out.exists():raise SystemExit("Refuse overwrite")
    shutil.copytree(source,out)
    edit(out,"scripts/original_check.py",[
        ('comma_count = len(re.findall(r"(?<!\\d),(?!\\d)", comma_clean))',
         'comma_count = re.sub(r"(?<=\\d),(?=\\d{3}(?:\\D|$))", "", comma_clean).count(",")',1),
        ('matches = [m for m in matches if not is_factual_reversal(prose_text[m.start():m.end() + 80])]',
         'matches = [m for m in matches if not is_factual_reversal(prose_text[m.start():m.end()] + re.split(r"(?<=[.!?;])\\s+", prose_text[m.end():m.end() + 80], maxsplit=1)[0])]',1),
    ])
    edit(out,"scripts/conversation_check.py",[
        ("need|run|want\\s+to\\s+buy","need|run|sell|sold|borrow|borrowed|owe|owed|receive|received|lend|lent|save|saved|charge|charged|want\\s+to\\s+buy",1),
    ])
    edit(out,"SKILL.md",[("ΓÇÖ","’",2)])
    # Correct two inconsistent report values against independently recomputed saved records.
    edit(out,"references/voice-profile.md",[("r = -0.049","r = -0.059",1),("r = -0.142","r = -0.084",1)])
    print("Built disposable nominee overlay. No change to core writing method.")
if __name__=="__main__":main()
