"""Finite approved truth-table example. Local toy, no remote actions."""
from dataclasses import dataclass
from typing import Optional
DOMAIN=('cold','warm','hot','missing')
INTENT=(0,1,2,None)  # lookup fixed by the independent owner for the four permitted labels
CANDIDATES={'intended':(0,1,2,None),'silently_default_missing':(0,1,2,0),'wrong_hot':(0,1,3,None)}
@dataclass(frozen=True)
class Result:
    status:str; covered:tuple; missing:tuple
def gate(cand,checks,manifest,sealed,era,receipt_era,owner=True):
    if not owner:return Result('needs_owner',(),tuple(manifest))
    if not sealed:return Result('scope_unbounded',(),tuple(manifest))
    if era!=receipt_era:return Result('receipt_stale',(),tuple(manifest))
    covered=tuple(x for x in manifest if x in checks)
    missing=tuple(x for x in manifest if x not in checks)
    if any(cand[DOMAIN.index(x)]!=INTENT[DOMAIN.index(x)] for x in covered):
        return Result('rejected',covered,missing)
    if missing:return Result('verified_subset_only',covered,missing)
    return Result('certified_for_manifest',covered,())
def main():
    for label,c in CANDIDATES.items():
        v=gate(c,DOMAIN[:2],DOMAIN,True,1,1)
        assert v.status=='verified_subset_only'
        z=gate(c,DOMAIN,DOMAIN,True,1,1)
        assert (z.status=='certified_for_manifest')==(c==INTENT)
        print(label,v.status,'->',z.status)
    assert gate(INTENT,DOMAIN,DOMAIN,False,1,1).status=='scope_unbounded'
    assert gate(INTENT,DOMAIN,DOMAIN,True,2,1).status=='receipt_stale'
    assert gate(INTENT,DOMAIN,DOMAIN,True,1,1,False).status=='needs_owner'
    # If owner supplies a mistaken smaller domain, the claim must name only that domain.
    r=gate(CANDIDATES['silently_default_missing'],DOMAIN[:3],DOMAIN[:3],True,1,1)
    assert r.status=='certified_for_manifest' and 'missing' not in r.covered
    print('Incomplete owner manifest: certified ONLY for',r.covered,'(not the intended larger domain).')
if __name__=='__main__':main()
