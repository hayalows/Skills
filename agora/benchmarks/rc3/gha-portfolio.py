"""Independent, exact reproduction of the user's synthetic Ghana portfolio challenge.
All results are GHS integers; rents, expenses and debt below are 100-GHS units.
"""
from itertools import combinations
from collections import Counter
from fractions import Fraction as F
import json
P = [
  ('A','Accra',180,90,20,40), ('B','Accra',140,70,14,30), ('C','Accra',110,56,12,22),
  ('D','Kumasi',150,78,15,34), ('E','Kumasi',100,55,10,21), ('F','Kumasi',90,48,9,18),
  ('G','Takoradi',125,65,13,25), ('H','Takoradi',85,44,8,16)]
def score(p):
    c = Counter(a[1] for a in p)
    capital, rent, expense, debt = (sum(a[k] for a in p) for k in range(2,6))
    monthly = rent*92 - expense*100 - debt*100
    stress = rent*80 - expense*115 - debt*100
    if len(c)<2 or max(c.values())>2 or capital>450 or debt>100 or stress<=0: return
    return dict(properties=''.join(a[0] for a in p), capitalGHS=capital*1000, debtGHS=debt*100,
                baseAnnualGHS=12*monthly, stressMonthlyGHS=stress)
r = sorted((s for n in (3,4) for p in combinations(P,n) if (s:=score(p))),key=lambda s:(-s['baseAnnualGHS'],s['capitalGHS'],s['properties']))
assert len(r)==66 and [(x['properties'],x['baseAnnualGHS'],x['stressMonthlyGHS']) for x in r[:2]]==[('BEGH',93936,4345),('DFGH',93840,4325)]
print(json.dumps({'feasible':len(r),'winners':r[:2]},indent=2))
