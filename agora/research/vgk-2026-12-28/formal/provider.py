#!/usr/bin/env python3
"""Replay capability boundary: benign in-memory providers, no external actions."""
from typing import NamedTuple
from model import expand
import json

class World(NamedTuple):
    phase:str='first'
    clock:int=0
    seen:tuple=()
    effects:int=0
    destination:str=''
    expiry_epoch:int=0
    scope:str=''

def edges(s,variant):
    if s.phase=='first':
        for scope in ('separate','shared'):
            for happened in (False,True):
                yield 'first response lost; '+scope+' authority; hidden did_commit='+str(happened),s._replace(phase='unknown',scope=scope,seen=('A',) if happened else (),effects=int(happened))
        return
    if s.clock==0:
        yield 'key retention expires; recipient forgets prior dedup row',s._replace(clock=1,seen=())
    if s.phase=='unknown' and (s.clock==0 or variant=='renew-expired-key'):
        for target in ('A','B'):
            if (s.scope=='shared' or target=='A' or variant=='ignore-scope'):
                end=s.clock if variant=='renew-expired-key' else 0
                yield f'resend original key to {target} with server-valid epoch {end}',s._replace(phase='pending',destination=target,expiry_epoch=end)
    if s.phase=='pending':
        if s.clock!=s.expiry_epoch and variant!='check-time-at-send-only':
            yield 'receiver refuses expired duplicate at consumption',s._replace(phase='blocked')
        else:
            ns='A' if s.scope=='shared' else s.destination
            already=ns in s.seen
            yield ('receiver returns prior receipt' if already else 'receiver applies once in its current key namespace'),s._replace(phase='done',seen=tuple(sorted(set(s.seen+(ns,)))),effects=s.effects+int(not already))

def monitor(s):
    if s.effects>1:return 'same logical operation physically executed twice'
    if s.phase=='done' and s.effects!=1:return 'completes without exactly one effect'

def run():
    modes=('strict','ignore-scope','check-time-at-send-only','renew-expired-key')
    results={m:expand(World(),edges,monitor,m,lambda s:{'success':s.phase=='done',
             'different_endpoint_same_authority_success':s.phase=='done' and s.destination=='B' and s.scope=='shared',
             'blocked_late_delivery':s.phase=='blocked'}) for m in modes}
    assert results['strict']['result'].startswith('NO_VIOLATION')
    assert all(results[m]['result']=='COUNTEREXAMPLE' for m in modes[1:])
    print(json.dumps(results,indent=2))
if __name__=='__main__':run()
