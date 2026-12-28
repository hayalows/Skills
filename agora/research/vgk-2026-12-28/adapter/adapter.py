"""Attribution membrane: deterministic single-writer reference, no provider I/O."""
import json, sqlite3
from copy import deepcopy

def wire(x): return json.dumps(x,sort_keys=True,separators=(',',':'),allow_nan=False)
class Reject(ValueError): pass
class Ledger:
    def __init__(self,db):
        self.db=sqlite3.connect(db,isolation_level=None)
        self.db.executescript("CREATE TABLE IF NOT EXISTS state(k INTEGER PRIMARY KEY, v TEXT); CREATE TABLE IF NOT EXISTS timeline(n INTEGER PRIMARY KEY,v TEXT);")
    def put(self,name,fn):
        self.db.execute('BEGIN IMMEDIATE')
        try:
            row=self.db.execute('SELECT v FROM state WHERE k=1').fetchone()
            s=json.loads(row[0]) if row else None
            s,answer=fn(s)
            self.db.execute('INSERT OR REPLACE INTO state VALUES(1,?)',(wire(s),))
            self.db.execute('INSERT INTO timeline(v) VALUES(?)',(wire(dict(kind=name,result=answer)),))
            self.db.execute('COMMIT'); return answer
        except BaseException:
            self.db.execute('ROLLBACK'); raise
    def state(self):
        return json.loads(self.db.execute('SELECT v FROM state WHERE k=1').fetchone()[0])
    def create(self,intent,cap=3,limit=10):
        def f(s):
            if s is not None or type(cap) is not int or type(limit) is not int or cap<=0 or limit<=0: raise Reject("bad initialization")
            return dict(intent=intent,cap=cap,limit=limit,attempts=[],receipts=[],quarantine=[],closed=False),'opened'
        return self.put('open',f)
    def reserve(self,adapter,profile,model,effort,amount,grant):
        def f(s):
            A=s['attempts']
            if s['closed'] or s['quarantine'] or (A and A[-1]['status']!='preflight_rejected'): raise Reject("not safe to dispatch")
            if not (grant==s['intent'] and adapter in grant['allowed']): raise Reject("scope mismatch")
            if not set(profile)<= {'artifact','poll'} or not set(grant['required']).issubset(profile): raise Reject("unsupported capability")
            if type(amount) is not int or amount<=0 or len(A)>=s['cap'] or sum(a['reserved'] for a in A)+amount>s['limit']: raise Reject("budget/attempt cap")
            n=len(A)+1
            A.append(dict(id=n,adapter=adapter,profile=sorted(profile),requested={'model':model,'effort':effort},
                       status='unknown',reserved=amount,events={},identity={},handle=None,cancel=None,candidate=None,usage=None))
            # Unknown immediately: cannot tell whether crash was just before or after dispatch.
            return s,n
        return self.put('reserve_before_send',f)
    def hear(self,i,source,eid,kind,data):
        # 'source' is the trusted ingress binding, NOT a field chosen by a remote payload.
        # Each event came through an assumed capability-bound transport test double.
        def f(s):
            def q(why):
                s['quarantine'].append([i,source,eid,kind,data,why]); s['closed']=False
                return s,'quarantine:'+why
            if type(i) is not int or not 1<=i<=len(s['attempts']): return q('unbound attempt')
            a=s['attempts'][i-1]
            if source not in (a['adapter']+':local', a['adapter']+':ingress'): return q('wrong ingress')
            key=wire([source,eid]); body=wire([kind,data])
            if key in a['events']:
                if a['events'][key]==body: return s,'duplicate'
                return q('nonidentical duplicate')
            a['events'][key]=body
            local=source.endswith(':local')
            if kind in ('stderr','timeout','chunk','cancel_request','cancel_ack'):
                if kind.startswith('cancel'): a['cancel']=kind
                return s,'recorded' # never infer no effect or completion
            if kind=='preflight_rejected' and local: # local NO-DISPATCH evidence, not a network rejection
                if a['status']!='unknown' or any(json.loads(b)[0] not in ('stderr','preflight_rejected') for b in a['events'].values()):
                    return q('conflicting preflight evidence')
                a['status']='preflight_rejected'; a['reserved']=0; return s,'safe_new_attempt'
            if local or a['status']=='preflight_rejected': return q('conflicting or unsupported authority')
            if kind=='handle':
                if 'poll' not in a['profile'] or not isinstance(data,str) or not data: return q('unusable handle')
                if a['handle'] not in (None,data): return q('conflicting handles')
                a['handle']=data
            elif kind=='model_report':
                if not isinstance(data,dict) or not set(data)<= {'model','effort'} or not all(isinstance(v,str) for v in data.values()): return q('malformed identity')
                for k,v in data.items():
                    if k in a['identity'] and a['identity'][k]['value']!=v: return q('identity conflict')
                    a['identity'][k]={'value':v,'origin':source,'strength':'adapter-channel report; not attested'}
            elif kind=='usage':
                if type(data) is not int or data<0: return q('malformed usage')
                if a['usage'] not in (None,data): return q('conflicting usage')
                a['usage']=data
                if data>a['reserved']: return q('reported amount exceeds local reservation')
            elif kind=='candidate':
                if not isinstance(data,dict) or set(data)!={'artifact','worker'} or not all(type(v) is str and v for v in data.values()): return q('malformed final envelope')
                if a['candidate'] is not None and a['candidate']!=data: return q('two final artifacts')
                a['status']='candidate'; a['candidate']=data
            else: return q('unsupported event')
            return s,'recorded'
        return self.put('ingress',f)
    def next(self):
        s=self.state()
        if s['quarantine']: return 'reconcile'
        if s['closed']: return 'done'
        if not s['attempts']: return 'dispatch_if_authorized'
        a=s['attempts'][-1]
        if a['status']=='preflight_rejected' and len(s['attempts'])<s['cap']: return 'dispatch_if_authorized'
        if a['status']=='candidate': return 'independent_check'
        if a['handle'] and a.get('polls',0)<2: return 'query_same_handle' # separate budget for bounded queries in driver
        return 'park'
    def check(self,reviewer,oracle): # trusted local harness, never called by adapter
        def f(s):
            if s['closed'] or s['quarantine'] or not s['attempts']: raise Reject('blocked check')
            a=s['attempts'][-1]; c=a['candidate']
            if not c or not reviewer or c['worker']==reviewer: raise Reject('no independent checker')
            passed=bool(oracle(s['intent'],c['artifact'])); s['closed']=passed
            s['receipts'].append({'intent':deepcopy(s['intent']),'attempt':a['id'],'artifact':c['artifact'],'reviewer':reviewer,'passed':passed})
            return s,'verified' if passed else 'incorrect'
        return self.put('trusted_check',f)
    def take_poll(self):
        """Reserve one query before it is sent. All retries share the same durable allowance."""
        def f(s):
            if s['closed'] or s['quarantine'] or not s['attempts']: raise Reject('blocked')
            a=s['attempts'][-1]
            if a['status']!='unknown' or not a['handle'] or a.get('polls',0)>=2: raise Reject('no further automatic polling')
            a['polls']=a.get('polls',0)+1
            return s,a['handle']
        return self.put('poll_same_handle',f)
