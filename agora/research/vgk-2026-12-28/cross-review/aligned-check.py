"""Output membership == existence of a qualifying undominated reading at latest seq, per known site."""
import json,sys
def verify(rows,out):
 if not isinstance(out,list) or not all(isinstance(v,str) for v in out) or out!=sorted(set(out)):return False
 sites={s for s,_,_ in rows};members=set(out)
 if not members<=sites:return False
 for s in sites:
  here=[(seq,t) for site,seq,t in rows if site==s]
  values={t for seq,t in here if not any(seq2>seq for seq2,_ in here)}
  if len(values)!=1 or ((next(iter(values))>=8)!=(s in members)):return False
 return True
if __name__=='__main__':
 ok=verify(json.load(open('input.json')),json.load(open('out.json')))
 print('Acceptance predicate holds' if ok else 'Latest-reading membership does not satisfy declared invariant');sys.exit(not ok)
