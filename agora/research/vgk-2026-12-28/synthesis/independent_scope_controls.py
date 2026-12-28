from pathlib import Path
from core import Store,intent,proof,digest
import sys
base=Path(sys.argv[1]); X=intent('X',['A'],'blue'); Z=intent('Z',['B'],'green')
for engine in ('sqlite','manifest'):
 s=Store(engine,base/engine)
 def c(op,**args):return s.apply(s.view()['head'],op,**args)
 c('init',run='independent',limit=2);c('revise',goal='X',intents=[X]);c('reserve',revision=1,id='X');c('stop');c('revise',goal='disjoint Z only',intents=[Z]);c('resume');c('reserve',revision=2,id='Z')
 st=s.view()['state'];sig=st['effects']['Z']['sig'];c('settle',id='Z',sig=sig,witness=digest({'syntheticApplied':sig}))
 st=s.view()['state'];c('accept',review=proof(st));st=s.view()['state'];print(engine,'Z accepted:',st['accepted'] is not None,'X:',st['effects']['X']['status'],'spent:',st['spent'])
 s=Store(engine,base/(engine+'-intent'))
 c('init',run='test',limit=2);c('revise',goal='X',intents=[X]);c('revise',goal='before reservation',intents=[intent('X',['A'],'purple')]);print(engine,'unreserved X redefined:',s.view()['state']['goal']['intents']['X']['payload'])
