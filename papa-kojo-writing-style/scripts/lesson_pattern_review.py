#!/usr/bin/env python3
"""Narrow advisory pattern review; not a semantic evaluator or authorship detector."""
import re, json, sys
PATTERN = re.compile(r"\b(?:has |have |had )?(?:taught|teaches|showed|shown|shows|made|makes|helped|helps|allowed|allows|reminded|reminds)\s+me\s+(?:how\s+)?(?:to\s+)?(?:understand|realise|realize|see|learn|appreciate|think|recognise|recognize|know|believe|pay|be|become|that)\b|\b(?:has |have |had )?taught\s+me\b", re.I)
def review(text):
    matches=[]
    for i,p in enumerate(re.split(r'\n\s*\n',text.strip()),1):
        for sentence in re.split(r'(?<=[.!?])\s+',p):
            for match in PATTERN.finditer(sentence):
                matches.append({'paragraph':i,'sentence':sentence.strip(),'phrase':match.group()})
    return {'matches':matches,'review_candidate':len(matches)>=2,'note':'Repeated explicit lesson moves are review candidates, not errors. Inspect meaning and context; no flag is not a pass.'}
if __name__=='__main__': print(json.dumps(review(sys.stdin.read()),ensure_ascii=False,indent=2))
