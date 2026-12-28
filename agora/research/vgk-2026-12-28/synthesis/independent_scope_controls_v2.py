from pathlib import Path
from core import Store,intent,proof,digest,Denied,fully_reconciled,global_complete
import sys
base=Path(sys.argv[1]); X=intent('X',['A'],'blue'); Z=intent('Z',['B'],'green')
for engine in ('sqlite','manifest'):
 for phase in ('reserved','unknown'):
  s=Store(engine,base/(engine+'-'+phase))
  def c(op,**args):return s.apply(s.view()['head'],op,**args)
  c('init',run='independent',limit=2);c('revise',goal='X',intents=[X]);c('reserve',revision=1,id='X')
  if phase=='unknown':c('stop')
  c('revise',goal='disjoint Z only',intents=[Z])
  if phase=='unknown':c('resume')
  c('reserve',revision=2,id='Z')
  st=s.view()['state'];sig=st['effects']['Z']['sig'];c('settle',id='Z',sig=sig,witness=digest({'syntheticApplied':sig}))
  before=s.view();assert proof(before['state']) and not fully_reconciled(before['state']) and not global_complete(before['state'])
  try:c('accept',review=proof(before['state']));raise AssertionError('unexpected global acceptance')
  except Denied as e:assert str(e)=='global exposure unresolved; goal not sealed';assert s.view()==before;print(engine,phase,'correctly refused:',e)
  sig=st['effects']['X']['sig'];c('settle',id='X',sig=sig,witness=digest({'syntheticApplied':sig}));c('accept',review=proof(s.view()['state']));assert global_complete(s.view()['state']) and s.view()['state']['spent']==2
  print(engine,phase,'correctly closes after old X reconciled')
 s=Store(engine,base/(engine+'-intent'))
 c('init',run='test',limit=2);c('revise',goal='X',intents=[X]);before=s.view()
 for changed in (intent('X',['A'],'purple'),intent('X',['C'],'blue')):
  try:c('revise',goal='before reservation',intents=[changed]);raise AssertionError('changed identity authorized')
  except Denied as e:assert str(e)=='immutable intent collision';assert s.view()==before;print(engine,'unreserved ID change correctly refused:',e)
 # Check registry contains original content after dropping X and returning.
 c('revise',goal='Z',intents=[Z]);c('revise',goal='X again',intents=[X]);c('reserve',revision=3,id='X')
 assert s.view()['state']['effects']['X']['sig']==s.view()['state']['declared_intents']['X']
 print(engine,'exact historical ID admissible')
