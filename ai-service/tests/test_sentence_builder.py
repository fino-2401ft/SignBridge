import sys
import unittest
from pathlib import Path

# Ensure ai-service/ is on sys.path for `from src.sentence_builder import ...`
AI_SERVICE_ROOT = Path(__file__).resolve().parent.parent
if str(AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_ROOT))

from src.sentence_builder import detect_sentence_type, polish  # noqa: E402


class TestSentenceBuilder(unittest.TestCase):
    def test_statement_with_location_inserts_preposition(self) -> None:
        result = polish(["i", "go", "school"], modality="statement")
        self.assertEqual(result.sentence_type, "statement")
        self.assertEqual(result.source, "nltk")
        self.assertEqual(result.text, "I go to school.")

    def test_wh_question_detection(self) -> None:
        stype = detect_sentence_type(["where", "you", "go"])
        self.assertEqual(stype, "wh_question")

    def test_yes_no_question_punctuation(self) -> None:
        result = polish(["you", "like", "coffee"], modality="question")
        self.assertEqual(result.sentence_type, "yn_question")
        self.assertTrue(result.text.endswith("?"))

    def test_negation_and_emphasis(self) -> None:
        neg = polish(["i", "not", "go"], modality="statement")
        self.assertEqual(neg.sentence_type, "negation")
        emph = polish(["we", "play", "game"], modality="emphasis")
        self.assertTrue(emph.text.endswith("!"))

    def test_empty_words_returns_empty_result(self) -> None:
        result = polish([])
        self.assertEqual(result.text, "")


if __name__ == "__main__":
    unittest.main()
