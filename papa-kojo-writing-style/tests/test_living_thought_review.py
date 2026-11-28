import sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from living_thought_review import review,batch
from lesson_pattern_review import review as old
class Tests(unittest.TestCase):
    def test_single_indirect_regression(self):
        t='Asking why gives me a chance to see the part I may have passed over without understanding.'
        self.assertFalse(old(t)['review_candidate']); self.assertEqual(review(t)['candidate_count'],1); self.assertTrue(review(t)['review_candidates'][0]['last_sentence'])
    def test_cues(self):
        for t in ['Design has taught me patience.','That’s where I find it helpful to slow down.','I’ve come to appreciate the work.','It reminds me that time matters.','The question gives me a reason to look again.','What I learned from the class was important.','The book helped me notice the issue.','This has made me realise something.','My teacher taught me algebra.','The light gave me a chance to read.','Design teaches us the value of clarity.','The lesson reminds us that patience matters.']:
            with self.subTest(t=t): self.assertGreater(review(t)['candidate_count'],0)
    def test_general_indirect_cues(self):
        for t in ["Access to answers gives us a chance to spend more time on questions.", "Practice helps you understand a difficult idea.", "Reading gave us a reason to look again."]:
            with self.subTest(t=t): self.assertGreater(review(t)["candidate_count"],0)
        self.assertEqual(review("Please give us a receipt.")["candidate_count"],0)
    def test_no_cues(self):
        for t in ['A hinge keeps one edge of a door fixed.','Can you explain the second step without the book?','I prefer a black pen.','Please give me a pen.','I learned algebra at school.','We need the signed form by Friday.','I understand your concern.']:
            with self.subTest(t=t): self.assertEqual(review(t)['candidate_count'],0)
    def test_batch(self):
        a=[{'id':'1','draft':'The little ball at the tip rolls across the page.','claim':'Ball motion','opening_move':'object'},{'id':'2','draft':'The little ball at the tip rolls across the page!','claim':'ball motion','opening_move':'object'},{'id':'3','draft':'A pen can dry out when left open.','claim':'Ink drying'}]
        r=batch(a);self.assertEqual(r['exact_duplicate_groups'],[['1','2']]);self.assertEqual(r['near_pair_count'],1);self.assertEqual(len(r['repeated_editor_claims']),1)
    def test_short_duplicates(self): self.assertEqual(batch([{'id':'a','draft':'Thank you!'},{'id':'b','draft':'Thank you.'}])['exact_duplicate_groups'],[['a','b']])
    def test_duplicate_id(self):
        with self.assertRaises(ValueError):batch([{'id':'x','draft':'a'},{'id':'x','draft':'b'}])
    def test_missing_labels(self): self.assertEqual(batch([{'id':'a','draft':'a'}])['missing_claim_labels'],['a'])
    def test_synthetic_thousand(self):
        a=[{'id':str(i),'draft':f'Synthetic record {i}.','claim':f'label {i}'} for i in range(1000)]; a[-1]['draft']=a[0]['draft'];a[-1]['claim']=a[0]['claim'];r=batch(a);self.assertEqual(r['draft_count'],1000);self.assertEqual(r['exact_duplicate_groups'],[['0','999']]);self.assertEqual(r['near_pair_count'],1)
if __name__=='__main__':unittest.main()
