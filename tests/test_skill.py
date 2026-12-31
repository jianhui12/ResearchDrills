"""The AI host and the offline player must use the same evidence."""
import importlib.util
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills" / "research-drills"


def module(name, file):
    spec = importlib.util.spec_from_file_location(name, file)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


build = module("build", ROOT / "scripts" / "build.py")
dealer = module("dealer", SKILL / "scripts" / "deal.py")
devices = module("devices", ROOT / "examples" / "fingerprints.py")
cases = build.cases()


def card(key, lang="zh"):
    return next(c for c in cases[lang] if c["id"] == key)


class SkillTests(unittest.TestCase):
    def test_player_and_skill_share_cases(self):
        self.assertEqual(list(dealer.CASE_IDS), build.IDS)
        self.assertEqual(build.packed_data(), (ROOT / "docs/data.js").read_text("utf-8"))
        bundled = build.bundle()
        self.assertNotIn('<script src="', bundled)
        self.assertNotIn('rel="stylesheet"', bundled)
        self.assertIn("window.DRILLS=", bundled)

    def test_only_the_current_stage_is_visible(self):
        for lang in cases:
            for c in cases[lang]:
                with self.subTest(case=c["id"], lang=lang):
                    opening = dealer.deal(c, "brief")
                    self.assertEqual(opening["remaining"], c["budget"])
                    self.assertNotIn("experiments", opening)
                    self.assertNotIn("conclusions", opening)
                    menu = dealer.deal(c, "menu")["available"]
                    self.assertEqual(len(menu), len(c["experiments"]))
                    for opt in menu:
                        self.assertEqual(set(opt), {"id", "title", "desc", "cost"})
                        prediction = dealer.deal(c, "predict", test=opt["id"])["test"]
                        self.assertEqual(set(prediction), set(opt) | {"choices"})
                        history = opt["id"] + ":0"
                        result = dealer.deal(c, "reveal", history)
                        self.assertEqual(result["remaining"], c["budget"] - opt["cost"])
                        self.assertEqual(result["observed"]["id"], opt["id"])
                        claims = dealer.deal(c, "claims", history)
                        self.assertTrue(all(isinstance(x, str) for x in claims["claims"]))
                        self.assertNotIn("anyOf", json.dumps(claims))

    def test_block_uncommitted_reveals_repeats_and_bad_predictions(self):
        c = card("attention")
        for invalid in ["", "h16:9", "h16:1,h16:0", "h16:0,h32:0,ff:0", "x:0", "h16:-1"]:
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                dealer.deal(c, "reveal", invalid)
        with self.assertRaises(ValueError):
            dealer.deal(c, "predict", "h16:0", "h16")
        with self.assertRaises(ValueError):
            dealer.deal(c, "claims")

    def test_free_evidence_at_zero_budget(self):
        c = card("retrieval")
        pair = "neutral:0,restore:2"
        menu = dealer.deal(c, "menu", pair)
        self.assertEqual(menu["remaining"], 0)
        self.assertEqual([e["id"] for e in menu["available"]], ["trace"])
        self.assertEqual(dealer.deal(c, "menu", pair + ",trace:0")["available"], [])

    def test_forecasts_and_evidence_are_independent(self):
        c = card("retrieval", "en")
        short = dealer.deal(c, "recap", "restore:2", conclusion=0)
        self.assertEqual(short["predictions"], {"hits": 1, "total": 1})
        self.assertEqual(short["status"], "missing")
        both = dealer.deal(c, "recap", "neutral:2,restore:0", conclusion=0)
        self.assertEqual(both["predictions"], {"hits": 0, "total": 2})
        self.assertEqual(both["status"], "supported")
        self.assertEqual(dealer.deal(c, "recap", "trace:0", conclusion=1)["status"], "overreach")

    def test_every_accepted_evidence_route_is_playable(self):
        for lang in cases:
            for c in cases[lang]:
                for i, claim in enumerate(c["conclusions"]):
                    for route in claim["anyOf"]:
                        history = ",".join(key + ":0" for key in route)
                        recap = dealer.deal(c, "recap", history, conclusion=i)
                        self.assertEqual(recap["status"], "supported")
                        self.assertGreaterEqual(recap["remaining"], 0)

    def test_reproduce_device_case(self):
        results = devices.report()
        self.assertEqual(results["baseline"]["correct"], 192)
        self.assertEqual(results["baseline"]["devices_in_both"], 96)
        self.assertEqual(results["group"]["devices_in_both"], 0)
        self.assertEqual(results["group"]["correct"], 107)
        for lang in cases:
            for e in card("devices", lang)["experiments"]:
                measured = results[e["id"]]
                self.assertIn(f"{measured['correct']} / {measured['test']}", e["reading"])
                self.assertIn(f"{measured['accuracy_pct']:g}%", e["reading"])


if __name__ == "__main__":
    unittest.main()
