"""Recompute the scenarios, then compare all published keys with the player."""
import importlib.util
import json
import re
import shutil
import subprocess
import unittest
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "skills/research-drills/scripts/second.py"
SPEC = importlib.util.spec_from_file_location("second", SOURCE)
second = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(second)
BANK = {code: json.loads((second.BANK / f"{code}.json").read_text("utf-8"))
        for code in second.CODES}


def numbers(row):
    return [int(x.rstrip("%")) for x in row[1:]]


def infer(code, item):
    """Solve each question from its visible numbers or stated allocation."""
    rows, headers, text = item["rows"], item["columns"], item["caption"]
    if code == "M":
        short, long = map(int, re.findall(r"(\d+)%", text))
        cost = [int(x) for x in re.findall(r"(?:Deduct|另扣) (\d+)", text)]
        assert len(cost) == int("Deduct" in text or "另扣" in text)
        assert short + long == 100
        a, b = map(numbers, rows)
        if "error" in headers[1] or "错误率" in headers[1]:
            a, b = ([100 - x for x in v] for v in (a, b))
        lhs = a[0] * short + b[0] * long - sum(cost) * 100
        rhs = a[1] * short + b[1] * long
        return 0 if lhs > rhs else 1 if lhs < rhs else 2
    if code == "R":
        (pool, n), (retained, m) = map(numbers, rows)
        assert m == n == 20
        if headers[1] in ("缺失", "Missing"):
            pool, retained = n - pool, n - retained
        bins = [n - pool, pool - retained, retained]
        assert min(bins) >= 0 and bins.count(max(bins)) == 1
        return bins.index(max(bins))
    if code == "B":
        a, b = map(numbers, rows)
        if a[:2] != b[:2]:
            return 2
        assert a[2] != b[2]
        return int(a[2] > b[2])
    if code == "D":
        (x, u), (y, v) = map(numbers, rows)
        if headers[2] in ("已交回", "Returned"):
            u, v = 100 - u, 100 - v
        assert 0 <= x <= x + u <= 100 and 0 <= y <= y + v <= 100
        return 0 if x > y + v else 1 if y > x + u else 2
    if code == "S":
        data = numbers(rows[0])
        if "基线减新版" in text or "new from baseline" in text:
            data = [-x for x in data]
        assert len(data) == 5
        if sum(data) <= 0:
            return 2
        return 0 if sum(x > 0 for x in data) >= 4 else 1
    if "抽签" in text or "randomly assigned" in text:
        return 0
    if "自行" in text or "chose" in text:
        return 1
    assert "同一班" in text or "One class" in text
    return 2


class SecondLookTests(unittest.TestCase):
    def test_recompute_all_visible_records(self):
        for code, family in BANK.items():
            for lang in ("en", "zh"):
                records = family[lang]["states"]
                self.assertEqual(len(records), 8)
                self.assertEqual(len({json.dumps(x["rows"]) + x["caption"] for x in records}), 8)
                for i, item in enumerate(records):
                    with self.subTest(code=code, lang=lang, row=i):
                        self.assertEqual(infer(code, item), item["answer"])

    def test_dates_before_and_after_anchor(self):
        self.assertEqual(second.today(date(2026, 12, 31)), "M001")
        self.assertEqual(second.today(date(2026, 12, 30)), "W336")
        self.assertEqual(second.today(date(2027, 1, 1)), "R001")
        self.assertEqual(second.today(date(2027, 1, 6)), "M002")

    def test_no_feedback_before_all_five_picks(self):
        for key in ("M001", "S202", "D123", "B011", "R001", "W336"):
            d = second.deck(BANK[key[0]], key, "en")
            for n in range(5):
                out = second.deal(d, "CABAB"[:n])
                self.assertEqual(out["number"], n + 1)
                self.assertNotIn("review", out)
                self.assertFalse(set(out["prompt"]) & {"answer", "feedback", "why", "lesson"})
            correct = "".join("ABC"[s["answer"]] for s in d["steps"])
            recap = second.deal(d, correct)
            self.assertEqual(recap["decisions"], 3)
            self.assertTrue(recap["prediction"] and recap["design"])
            self.assertTrue(all(x["correct"] for x in recap["review"]))

    def test_bad_keys_and_pick_sequences(self):
        for key in ("M000", "D337", "R1000", "W１２３", "L001", "B..1", "", "../M001"):
            with self.assertRaises(ValueError):
                second.split_key(key)
        for picks in ("ABCABC", "A,B", "ABCX", "CB ", "A0"):
            with self.assertRaises(ValueError):
                second.deal(second.deck(BANK["M"], "M001", "en"), picks)

    @unittest.skipUnless(shutil.which("node"), "Node is needed for browser-to-skill parity")
    def test_every_browser_deck_matches_the_skill_in_both_languages(self):
        code = """
        global.window=global;
        require('./docs/data.js');
        const S=require('./docs/second.js');
        for(const code of S.codes) for(let i=0;i<S.count;i++) for(const lang of ['zh','en']){
          const d=S.deck(LOOKS,S.keyAt(code,i),lang);
          const g=S.grade(d,[2,0,1,0,1]);
          console.log(JSON.stringify([d,g]));
        }
        """
        payload = subprocess.check_output(["node", "-e", code], cwd=ROOT, encoding="utf-8")
        lines = payload.splitlines()
        self.assertEqual(len(lines), 4032)
        for raw in lines:
            web, grade = json.loads(raw)
            d = second.deck(BANK[web["code"]], web["key"], web["lang"])
            self.assertEqual(d, web)
            review = second.deal(d, "CABAB")
            self.assertEqual([v["correct"] for v in review["review"]], grade["hits"])
            for name in ("decisions", "design", "prediction"):
                self.assertEqual(grade[name], review[name])


if __name__ == "__main__":
    unittest.main()
