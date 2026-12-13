import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import conversation_check as cc
import living_thought_review as ltr
import original_check as oc


class FrontierCheckerTests(unittest.TestCase):
    def test_quotation_stripping_multiline_and_single_quotes(self):
        multiline = 'He wrote:\n"This is a crucial journey —\nand we must ensure success."\nI kept my reply short.'
        res = oc.scan(multiline, "formal")
        self.assertEqual([f["id"] for f in res["flags"]], [])

        straight_sq = "He told me 'this is a crucial journey' yesterday, and I nodded."
        curly_sq = "She said ‘it’s a crucial journey’ and walked away."
        self.assertEqual([f["id"] for f in oc.scan(straight_sq, "formal")["flags"]], [])
        self.assertEqual([f["id"] for f in oc.scan(curly_sq, "formal")["flags"]], [])

        quoted_punct = 'The client wrote: "Wait, please, don\'t stop, really, it\'s amazing! 🎉" We replied clearly.'
        res_qp = oc.scan(quoted_punct, "formal")
        self.assertEqual([f["id"] for f in res_qp["flags"]], [])
        self.assertEqual(res_qp["metrics"]["comma_per_1k"], 0.0)

        quoted_ltr = 'He wrote "what I learnt from that trip was patience." I only noted the date.'
        self.assertEqual(ltr.review(quoted_ltr)["candidate_count"], 0)

    def test_genuine_factual_reversals_not_flagged_but_rhetorical_flips_caught(self):
        factual = [
            "The meeting is not on Tuesday. It is on Wednesday at 10 a.m.",
            "The invoice is not GHc 500. It is GHc 420.",
            "The workshop is not in Accra. It is in Kumasi.",
            "The shipment did not arrive today. It arrives tomorrow.",
            "The fee is not $120. It is $95.",
        ]
        for text in factual:
            ids = [f["id"] for f in oc.scan(text, "message")["flags"]]
            self.assertNotIn("contrast_flip", ids, f"False positive on factual correction: {text}")

        rhetorical = [
            "Success is not about luck. It is about consistency.",
            "This isn't a design problem. It's a clarity problem.",
            "Leadership is not control. It is trust.",
            "Most people don't run out of money on a big day. They run out on the small ones.",
        ]
        for text in rhetorical:
            ids = [f["id"] for f in oc.scan(text, "post")["flags"]]
            self.assertIn("contrast_flip", ids, f"Missed rhetorical contrast flip: {text}")

    def test_intensity_words_true_and_false_positives(self):
        for text in [
            "I am deeply grateful for your support.",
            "The delay was utterly frustrating and tremendously costly.",
            "This is exceptionally rare and vastly overstated.",
        ]:
            ids = [f["id"] for f in oc.scan(text, "post")["flags"]]
            self.assertIn("ornate_intensifier", ids, f"Missed ornate intensifier: {text}")

        for text in [
            "I am very grateful and really glad you came.",
            "Extreme heat damages the battery, and deep wells cost more to dig.",
            "The cable was deeply buried under the road.",
        ]:
            ids = [f["id"] for f in oc.scan(text, "post")["flags"]]
            self.assertNotIn("ornate_intensifier", ids, f"False positive on intensity word: {text}")

    def test_punctuation_measurements(self):
        dated = 'On Tuesday, 12 December, 2026, in Kumasi, Ghana, he said "Wait, stop, check, and verify." Plain work continues.'
        res = oc.scan(dated, "formal")
        self.assertLess(res["metrics"]["comma_per_1k"], 250.0)

        self.assertIn("em_dash", [f["id"] for f in oc.scan("We waited two hours -- nobody arrived.", "post")["flags"]])
        self.assertNotIn("em_dash", [f["id"] for f in oc.scan("Read pages 10–15 before Monday.", "post")["flags"]])
        self.assertNotIn("em_dash", [f["id"] for f in oc.scan("Run the script with --json enabled.", "post")["flags"]])

    def test_detached_example_recognition_missed_and_false_positives(self):
        missed_cases = [
            "For instance, imagine a shop owner who sells rice on credit.",
            "Let's say you run a small printing business in Kumasi.",
            "Picture this: you wake up late and miss the bus.",
            "Consider what happens when a buyer waits three days.",
            "Think about a trader who keeps no record of daily sales.",
        ]
        for text in missed_cases:
            flags = cc.review(text, "longform")["flags"]
            self.assertTrue(flags, f"Missed detached example setup: {text}")

        fp_cases = [
            "Think of your family first when you pick the shift.",
            "Take a look at the attached invoice and let me know if the total matches.",
            "Consider your budget before signing any lease.",
            "She passed the exam after two tries. Imagine how relieved she felt.",
            'The textbook opens:\n"Suppose a shirt costs 50 cedis.\nNow double the price."\nThat style feels stiff.',
        ]
        for text in fp_cases:
            flags = cc.review(text, "longform")["flags"]
            self.assertEqual(flags, [], f"False positive in conversation_check: {text} -> {flags}")

    def test_approved_v12_sample_remains_zero_flags(self):
        txt = (ROOT / "references/approved-refined-v12.md").read_text(encoding="utf-8")
        sample = txt.split("## Approved example (full text)\n")[1].split("## Measurement")[0].strip()
        self.assertEqual(oc.scan(sample, "longform")["flags"], [])
        self.assertEqual(cc.review(sample, "longform")["flags"], [])


if __name__ == "__main__":
    unittest.main()
