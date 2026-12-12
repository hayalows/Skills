import unittest,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from conversation_check import review

class ConversationTests(unittest.TestCase):
    def test_exact_regression(self):
        text='Suppose a shirt costs GH₵200 and the shop reduces the price to GH₵120.'
        for register in ('longform','post'):
            self.assertEqual(review(text,register)['flags'][0]['id'],'detached_suppose')
    def test_variants(self):
        for text in ['So, suppose you pay in cash.','Now suppose there is no cash left.','Then, suppose we use a different number.','Well, suppose a farmer has no money.','Suppose, for example, the price drops.','Take a farmer who needs seed.','Take a small shop.','Say I need a new shirt.','Say a shirt costs GH₵200.','Consider a shop that buys on credit.','Imagine you need to pay a bill.','Picture a shop with no stock.','Think of a shop with two customers.','Assume a customer pays next month.']:
            with self.subTest(text=text): self.assertGreater(len(review(text)['flags']),0)
    def test_later_sentence_and_heading(self):
        for text in ['A price is a number. Suppose a shirt costs GH₵200.','The cost matters.\n\nSuppose a customer pays late.','# A title\nSuppose a customer pays late.']:
            with self.subTest(text=text): self.assertEqual(review(text)['flags'][0]['id'],'detached_suppose')
    def test_approved_and_direct(self):
        for text in ['You can walk into a shop with GH₵200, spend GH₵120 on a shirt and leave with GH₵80. But how much you’ve actually saved depends on why you went into the shop in the first place.','If the price drops, you spend less on the same item.','The shop sold a shirt for GH₵120.','I suppose the price is fair.','The word suppose is sometimes useful.','A shirt can cost more than you expected.','Let us look at the figures.']:
            with self.subTest(text=text): self.assertFalse(review(text)['flags'])
    def test_scope(self):
        for reg in ('formal','chat','comment','message'):
            self.assertFalse(review('Suppose x is a real number.',reg)['flags'])
        # Educational proofs may be flagged in longform; no automatic rewrite.
        self.assertTrue(review('Suppose x is a real number.','longform')['flags'])
    def test_literals(self):
        for text in ['“Suppose a shirt costs GH₵200.”','"Suppose we pay today."','‘Suppose we pay today.’','`Suppose x is real.`','> Suppose x is real.','```text\nSuppose a shirt costs GH₵200.\n```']:
            with self.subTest(text=text): self.assertFalse(review(text)['flags'])
    def test_invitations_and_questions(self):
        self.assertTrue(any(f['id']=='repeated_invitation' for f in review('Let us start here. The price is fixed. Let us check the total.')['flags']))
        self.assertTrue(any(f['id']=='question_run' for f in review('What happened? Why did it happen? What should we do?')['flags']))
    def test_genuine_instruction(self):
        self.assertFalse(review('Take your ID to the bank.')['flags'])
        self.assertFalse(review('Say hello to your neighbour.')['flags'])
        self.assertFalse(review('Consider your budget before buying.')['flags'])
        self.assertFalse(review('Say you find that evenings are hard.')['flags'])
if __name__=='__main__':unittest.main()
