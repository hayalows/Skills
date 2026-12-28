"""Side-effect-free portable replay; requires trusted provided anchor, no DB/store construction."""
import json,sys
from pathlib import Path
from core import chain,require,Denied,fully_reconciled,global_complete,proof
def verify(packet,trust):
 require(set(packet)=={'head','events'} and packet['head']==trust,'wrong trusted head')
 state=chain(trust,packet['events'])
 return {'historical_head':trust,'revision':state['rev'],'accepted_at_anchor':state['accepted'],'spent_at_anchor':state['spent'],'current_authority':False,'fully_reconciled_at_anchor':fully_reconciled(state),'global_complete_at_anchor':global_complete(state),'goal_local_ready_at_anchor':proof(state) is not None}
if __name__=='__main__':
 if len(sys.argv)!=3:sys.exit('usage: verify_export.py PACKET TRUSTED_HEAD (historical read-only, no action API)')
 try:print(json.dumps(verify(json.loads(Path(sys.argv[1]).read_text()),sys.argv[2]),sort_keys=True))
 except Denied as e:sys.exit(str(e))
