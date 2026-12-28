"""V2 targeted cases using unchanged V1 fixture helpers; use an absolute new output directory."""
from pathlib import Path
# Original V1 runner wasn't structured as a library. Reuse its source definitions, not its program body.
src=Path(__file__).with_name('tests.py')
exec(compile(src.read_text().split('\nCASES=')[0],str(src),'exec'))
from core import global_complete,fully_reconciled

def disjoint_cannot_seal(s):
 start(s,'X first',[X],cap=2);reserve(s,'X')
 revise(s,'disjoint new goal',[Z]);reserve(s,'Z');settle(s,'Z')
 assert currentproof(s) is not None
 v=s.view()['state'];assert not fully_reconciled(v) and not global_complete(v) and not v['accepted']
 a=rejected(s,'global exposure unresolved',lambda:review(s))
 bun=s.export();rep=verify(bun,bun['head'])
 assert rep['goal_local_ready_at_anchor'] and not rep['fully_reconciled_at_anchor'] and not rep['global_complete_at_anchor'] and not rep['current_authority']
 cmd(s,'stop');cmd(s,'resume');assert s.view()['state']['effects']['X']['status']=='unknown' and currentproof(s) is not None
 b=rejected(s,'global exposure unresolved',lambda:review(s))
 settle(s,'X');assert fully_reconciled(s.view()['state']);review(s)
 v=s.view()['state'];assert global_complete(v) and v['spent']==2
 return [a,b,{'unsealed_export':rep,'resolved_global_complete':global_complete(v),'spent':v['spent']}]

def declared_not_reserved(s):
 start(s,'first',[X]);assert 'X' not in s.view()['state']['effects'] and s.view()['state']['declared_intents']['X']==signature(X)
 revise(s,'disjoint done',[Z]);reserve(s,'Z');settle(s,'Z');review(s)
 a=rejected(s,'immutable intent collision',lambda:revise(s,'old changed payload',[intent('X',['asset:A'],'different')]))
 b=rejected(s,'immutable intent collision',lambda:revise(s,'old changed scope',[intent('X',['asset:C'],'reserved marker blue')]))
 revise(s,'old unchanged',[X]);reserve(s,'X');settle(s,'X');review(s)
 st=s.view()['state'];assert len(st['declared_intents'])==2 and st['declared_intents']['X']==signature(X) and global_complete(st)
 return [a,b,{'registered':st['declared_intents']['X'],'admitted':st['effects']['X']['sig']}]

def superseded_registry(s):
 start(s,'blue',[X]);reserve(s,'X');settle(s,'X');review(s)
 revise(s,'red',[Y]);reserve(s,'Y');settle(s,'Y');review(s)
 revise(s,'new disjoint',[Z]);before=s.view()['state'];assert before['declared_intents']['X']==signature(X)
 a=rejected(s,'immutable intent collision',lambda:revise(s,'historical X altered',[intent('X',['asset:A'],'new blue')]))
 revise(s,'original X',[X]);b=rejected(s,'prior receipt superseded',lambda:reserve(s,'X'))
 assert not currentproof(s)
 return [a,b]

def predecessor_and_empty(s):
 start(s,'first',[X]);reserve(s,'X');settle(s,'X');review(s)
 revise(s,'same intent different authority',[intent('X',['asset:A'],'reserved marker blue',['Z'])])
 a=rejected(s,'changed predecessor',lambda:reserve(s,'X'))
 b=rejected(s,'not all current effects',lambda:review(s))
 c=rejected(s,'empty effect contract',lambda:revise(s,'goal string but no declared obligation',[]))
 revise(s,'exact X again',[X]);r=reserve(s,'X');assert r['response']['decision']=='reuse';review(s)
 st=s.view()['state'];assert st['spent']==1 and global_complete(st)
 return [a,b,c,{'exact_reuse':r['response'],'slots':st['spent']}]

results=[]
for fn in [disjoint_cannot_seal,declared_not_reserved,superseded_registry,predecessor_and_empty]:
 for eng in ['sqlite','manifest']:
  s=Store(eng,out/eng/fn.__name__)
  try:r={'case':fn.__name__,'engine':eng,'passed':True,'details':fn(s),'state':descriptor(s)}
  except Exception:r={'case':fn.__name__,'engine':eng,'passed':False,'traceback':traceback.format_exc()}
  (s.path/'result.json').write_text(json.dumps(r,indent=2));(s.path/'terminal-state.json').write_text(json.dumps(s.view(),indent=2));results.append(r)
(out/'results.json').write_text(json.dumps(results,indent=2));print(json.dumps(results,indent=2));assert all(r['passed'] for r in results)
