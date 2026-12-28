import json,unittest,tempfile,os
from adapter import Ledger,Reject
class Fixture(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.path=os.path.join(self.tmp.name,'state'); self.a=Ledger(self.path)
        self.intent=dict(revision='r1',goal='3+4 as one decimal string',allowed=['native','relay'],required=['artifact'],effect='local_artifact')
        self.a.create(self.intent,2,10)
    def tearDown(self): self.a.db.close(); self.tmp.cleanup()
    def cold(self):
        self.a.db.close(); self.a=Ledger(self.path)
    def start(self,p='native',caps=('artifact','poll'),amount=5):
        return self.a.reserve(p,caps,'requested-exact','high',amount,self.intent)
    def msg(self,n,k,d,src='native:ingress',attempt=1):
        return self.a.hear(attempt,src,n,k,d)
    def artifact(self,n='a',v='7',s='native:ingress',i=1):
        return self.msg(n,'candidate',dict(artifact=v,worker='producer'),s,i)
    def check(self,who='independent-local-verifier'):
        return self.a.check(who,lambda intent,artifact: intent['revision']=='r1' and artifact==str(3+4))
    def test_partial_duplicate_delayed_final_cold(self):
        self.start(); self.msg('p','chunk','{"artifact"'); self.msg('h','handle','task-1'); self.cold()
        self.assertEqual('query_same_handle',self.a.next()); self.assertEqual('task-1',self.a.take_poll()); self.artifact()
        self.assertEqual(self.artifact(),'duplicate'); self.assertEqual(self.a.next(),'independent_check'); self.assertEqual(self.check(),'verified')
        self.cold(); self.assertEqual(self.a.next(),'done'); self.assertEqual(len(self.a.state()['attempts']),1)
    def test_lost_ack_or_crash_after_reservation_unknown_no_fallback(self):
        self.start(); self.cold(); self.assertEqual(self.a.next(),'park')
        with self.assertRaises(Reject): self.start('relay')
        self.assertEqual(self.a.state()['attempts'][0]['reserved'],5)
    def test_no_native_events_does_not_infer_backend(self):
        self.start(); self.msg('e','stderr',{'exit':1,'bytes':197},'native:local')
        a=self.a.state()['attempts'][0]
        self.assertEqual((self.a.next(),a['identity'],a['usage']),('park',{},None))
    def test_cancel_acks_do_not_establish_undo_or_no_bill(self):
        self.start(); self.msg('c','cancel_request',None,'native:local'); self.msg('ack','cancel_ack','received')
        self.assertEqual(self.a.next(),'park'); self.assertIsNone(self.a.state()['attempts'][0]['usage'])
        self.artifact(); self.assertEqual(self.check(),'verified')
    def test_nonidentical_duplicate_retained_reopens_closed(self):
        self.start(); self.artifact(); self.check(); self.artifact(v='8')
        self.assertEqual(self.a.next(),'reconcile'); self.assertFalse(self.a.state()['closed']); self.assertEqual(len(self.a.state()['receipts']),1)
    def test_different_terminal_reports_quarantined(self):
        self.start(); self.artifact(); self.artifact('b','8'); self.assertEqual(self.a.next(),'reconcile')
    def test_unknown_handle_was_not_made_up(self):
        self.start(caps=['artifact']); self.msg('h','handle','abc'); self.assertEqual('reconcile',self.a.next())
    def test_bind_authority_and_confine_fallback(self):
        self.start(); self.msg('x','preflight_rejected','bad format','native:local'); self.assertEqual(self.a.next(),'dispatch_if_authorized')
        self.start('relay'); self.artifact(s='relay:ingress',i=2); self.assertEqual(self.check(),'verified'); a=self.a.state()['attempts']
        self.assertEqual([x['reserved'] for x in a],[0,5]); self.assertEqual(a[1]['identity'],{})
    def test_fallback_closed_after_cap(self):
        self.start(); self.msg('x','preflight_rejected','never sent','native:local'); self.start('relay')
        self.msg('y','preflight_rejected','never sent','relay:local',2); self.assertEqual(self.a.next(),'park')
        with self.assertRaises(Reject): self.start()
    def test_unsupported_and_expensive_and_scope(self):
        with self.assertRaises(Reject): self.start(caps=[])
        with self.assertRaises(Reject): self.start(amount=11)
        with self.assertRaises(Reject): self.a.reserve('relay',['artifact'],'m','l',5,dict(self.intent,revision='r2'))
        self.assertEqual(self.a.state()['attempts'],[])
    def test_source_evidence_is_not_independent_attestation(self):
        self.start(); self.msg('m','model_report',{'model':'different-version'})
        a=self.a.state()['attempts'][0]
        self.assertEqual(a['requested']['model'],'requested-exact'); self.assertNotIn('effort',a['identity'])
        self.assertIn('not attested',a['identity']['model']['strength'])
    def test_missing_or_wrong_final_never_passes_on_schema(self):
        self.start(); self.artifact(v='8')
        with self.assertRaises(Reject): self.check('producer')
        self.assertEqual('incorrect',self.check()); self.assertFalse(self.a.state()['closed'])
    def test_handle_queries_are_bounded_through_restarts(self):
        self.start(); self.msg('h','handle','one'); self.a.take_poll(); self.cold(); self.a.take_poll(); self.cold()
        self.assertEqual('park',self.a.next())
        with self.assertRaises(Reject): self.a.take_poll()
        self.artifact(); self.assertEqual('verified',self.check())
    def test_foreign_attempt_and_source_quarantined(self):
        self.start(); self.artifact(s='relay:ingress'); self.artifact(i=8)
        self.assertEqual(len(self.a.state()['quarantine']),2)
    def test_missing_artifact_wrong_shape_cannot_complete(self):
        self.start(); self.msg('x','candidate',{'verified':True})
        self.assertEqual(self.a.next(),'reconcile'); self.assertFalse(self.a.state()['closed'])
    def test_provider_overage_remains_unresolved(self):
        self.start(); self.msg('usage','usage',9); s=self.a.state(); self.assertEqual((s['attempts'][0]['usage'],self.a.next()),(9,'reconcile'))
    def test_network_rejection_is_not_an_observation_of_non_dispatch(self):
        self.start(); self.msg('reject','preflight_rejected','rejected via remote channel')
        self.assertEqual(self.a.next(),'reconcile')
        with self.assertRaises(Reject): self.start('relay')
    def test_no_dispatch_contradicted_by_late_bound_result(self):
        self.start(); self.msg('n','preflight_rejected','not sent','native:local'); self.start('relay'); self.artifact()
        self.assertEqual(self.a.next(),'reconcile')
if __name__=='__main__': unittest.main(verbosity=2)
