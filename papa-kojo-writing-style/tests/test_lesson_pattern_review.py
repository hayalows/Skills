import sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from lesson_pattern_review import review
class TestLessonReview(unittest.TestCase):
    def test_fixtures(self):
        fixtures = [("Design taught me patience. Finance has helped me understand risk.",True),("Design has made me realise something. Technology showed me how to learn.",True),("Design taught me patience, while technology has helped me understand risk.",True),("My teacher taught me algebra.",False),("The ball rolls against the paper. Ink moves onto the page.",False),("Design taught me patience. I learned a little at a time.",False),("A single thought can lead to a second question.",False)]
        for text, expected in fixtures:
            with self.subTest(text=text): self.assertEqual(review(text)["review_candidate"],expected)
if __name__=="__main__": unittest.main()
