"""Host quiz validation for the portable Agent Skill."""
import copy
import importlib.util
from pathlib import Path
import unittest

CHECKER = Path(__file__).resolve().parents[1] / "skills/research-drills/scripts/check_paper.py"
SPEC = importlib.util.spec_from_file_location("quiz_checker", CHECKER)
QUIZ = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(QUIZ)


def example():
    return {
        "format": "researchdrills-paper-v1",
        "title": "小组研讨",
        "steps": [
            {"context": "Evidence", "question": f"Prompt number {i}?",
             "options": ["First", "Second", "Third"], "why": "Reason", "answer": i % 3,
             "ref": f"Page {i+1}"}
            for i in range(5)
        ],
    }


class PaperQuizTests(unittest.TestCase):
    def test_valid(self):
        data = example()
        before = copy.deepcopy(data)
        QUIZ.validate(data)
        self.assertEqual(before, data)

    def test_reject_bad_choices_keys_and_non_quiz_fields(self):
        for name, value in [
            ("options", ["First", " First ", "Third"]),
            ("options", ["a", "A", "B"]),
            ("ref", " "),
            ("answer", True),
            ("answer", 3),
            ("question", "💡" * 111),
            ("source", "Private notes"),
        ]:
            data = example()
            data["steps"][0][name] = value
            with self.subTest(field=name), self.assertRaises(ValueError):
                QUIZ.validate(data)

    def test_reject_wrong_shape_or_duplicate(self):
        good = example()
        for bad in [None, {}, {**good, "extra": "ignored?"}, {**good, "steps": good["steps"][:3]},
                    {**good, "steps": [good["steps"][0]] * 5}]:
            with self.assertRaises(ValueError):
                QUIZ.validate(bad)
