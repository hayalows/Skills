#!/usr/bin/env python3
"""Advisory reflection cues and lexical/ledger overlap. Not a semantic quality judge."""
import argparse, collections, json, re, sys
from lesson_pattern_review import PATTERN as EXPLICIT

INDIRECT = re.compile(r"\b(?:giv(?:e|es|ing|en)|gave)\s+(?:me|us|you)\s+(?:(?:a|the|another)\s+)?(?:chance|opportunity|reason|way|room)\s+to\b|\b(?:allow(?:s|ed)?|enabl(?:e|es|ed)|help(?:s|ed)?)\s+(?:me|us|you)\s+(?:to\s+)?(?:see|notice|understand|reali[sz]e|recognise|recognize|appreciate|learn|think|reflect|remember)\b|\b(?:i(?:['’]ve| have| had)\s+(?:come\s+to|learned\s+to|learnt\s+to)|i\s+(?:came\s+to|began\s+to))\s+(?:see|understand|appreciate|recognise|recognize|realise|realize|notice|think)\b|\bthat(?:['’]s| is)\s+where\s+i\s+find\s+it\s+(?:helpful|useful|important)\b|\b(?:what\s+i(?:['’]ve| have)\s+(?:learned|learnt)|what\s+i\s+(?:learned|learnt))\s+(?:from|is|was)\b|\b(?:it|this|that)\s+reminds\s+me\s+(?:that|of)\b",re.I)

GENERAL_LESSON = re.compile(r"\b(?:teach(?:es|ing)?|taught|show(?:s|ed|n)?|remind(?:s|ed)?)\s+(?:us|you)\s+(?:that|the\s+(?:value|importance|power)\s+of|how\s+to)\b",re.I)

def tokens(s): return re.findall(r"\b[\w]+(?:['’][\w]+)?\b",s.casefold().replace('’',"'"))
def norm(s): return ' '.join(tokens(s))
def review(text):
    paras=[p for p in re.split(r'\n\s*\n',text.strip()) if p.strip()]
    result=[]
    for i,p in enumerate(paras):
        sentences=re.split(r'(?<=[.!?])\s+',p)
        for j,s in enumerate(sentences):
            prose_s=re.sub(r'`[^`\n]+`|“[^”]{1,1200}”|"[^"]{1,1200}"', ' ', s)
            prose_s=re.sub(r"(?<!\w)‘(?:[^’]|’(?=\w)){1,600}’(?!\w)|(?<!\w)'(?:[^'\n]|'(?=\w)){1,600}'(?!\w)", ' ', prose_s)
            matches=sorted({m.group() for pat in (EXPLICIT,INDIRECT,GENERAL_LESSON) for m in pat.finditer(prose_s)})
            if matches: result.append({'paragraph':i+1,'sentence':s,'phrases':matches,'last_sentence':i==len(paras)-1 and j==len(sentences)-1})
    return {'review_candidates':result,'candidate_count':len(result),'note':'Inspect contribution, including unflagged endings. A cue may carry genuine information; no cue is not a pass.'}

def batch(rows, threshold=.65, limit=50):
    """Exact duplicates and repeated editor-provided labels; near matches via token trigrams.
    Posting lists avoid all-pairs comparison of unrelated drafts. Report only first limit near pairs.
    """
    ids=set(); exact=collections.defaultdict(list); claims=collections.defaultdict(list); openings=collections.defaultdict(list); endings=collections.defaultdict(list); inv=collections.defaultdict(list); grams=[]; pairs=[]; near_total=0; missing=[]
    for row in rows:
        if not isinstance(row,dict) or not isinstance(row.get('id'),str) or not row['id'] or not isinstance(row.get('draft'),str) or not row['draft'].strip(): raise ValueError('Every entry needs a nonempty string id and draft')
        ident=row['id']
        if ident in ids: raise ValueError('Duplicate ID: '+ident)
        ids.add(ident); t=tokens(row['draft']); exact[' '.join(t)].append(ident)
        for key,group in [('claim',claims),('opening_move',openings),('ending_move',endings)]:
            v=row.get(key,'');
            if not isinstance(v,str): raise ValueError(key+' must be a string')
            if v.strip(): group[norm(v)].append(ident)
            elif key=='claim': missing.append(ident)
        g=set(zip(t,t[1:],t[2:])); overlaps=collections.Counter(j for x in g for j in inv[x]); idx=len(grams)
        for j,n in overlaps.items():
            old_id,old_g=grams[j]; denom=len(g)+len(old_g)-n
            score=n/denom if denom else 0
            if score>=threshold:
                near_total+=1
                if len(pairs)<limit: pairs.append({'ids':[old_id,ident],'jaccard_trigrams':round(score,3)})
        grams.append((ident,g))
        for x in g: inv[x].append(idx)
    def repeated(groups): return [{'label':k,'ids':v} for k,v in groups.items() if len(v)>1]
    return {'draft_count':len(rows),'exact_duplicate_groups':[v for v in exact.values() if len(v)>1],'repeated_editor_claims':repeated(claims),'repeated_opening_moves':repeated(openings),'repeated_ending_moves':repeated(endings),'missing_claim_labels':missing,'near_pair_count':near_total,'near_pairs_sample':pairs,'near_threshold':threshold,'note':'Lexical similarity and exact editor label matches only. Semantically equivalent claims with different labels may be missed; similar wording can be necessary. Not proof of uniqueness.'}

def main():
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--batch',action='store_true'); args=p.parse_args(); raw=sys.stdin.read()
    print(json.dumps(batch(json.loads(raw)) if args.batch else review(raw),ensure_ascii=False,indent=2))
if __name__=='__main__': main()
