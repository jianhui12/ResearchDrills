"""Deal a Second Look round one screen at a time, offline. Python 3.9+."""
import argparse
import json
from datetime import date
from pathlib import Path

BANK = Path(__file__).resolve().parents[1] / "references" / "second-look"
CODES = "MRBDSW"
PERMS = ((0, 1, 2), (1, 2, 0), (2, 0, 1), (0, 2, 1), (1, 0, 2), (2, 1, 0))


def today(day=None):
    offset = ((day or date.today()) - date(2026, 12, 31)).days
    return f"{CODES[offset % 6]}{offset // 6 % 336 + 1:03}"


def split_key(key):
    if (len(key) != 4 or key[0] not in CODES or not key.isascii()
            or not key[1:].isdigit() or not 1 <= int(key[1:]) <= 336):
        raise ValueError("Use a key such as M001 or W029.")
    return key[0], int(key[1:]) - 1


def order(index):
    rank = index * 53 % 336
    pool = list(range(8))
    return [pool.pop(j) for j in (rank // 42, rank % 42 // 6, rank % 6)]


def arrange(item, turn):
    indices = PERMS[turn % 6]
    result = dict(item, answer=indices.index(item["answer"]))
    for k in ("options", "feedback"):
        if k in item:
            result[k] = [item[k][j] for j in indices]
    return result


def deck(family, key, lang):
    code, i = split_key(key)
    c = family[lang]
    base = dict(context=c["setup"], question=c["question"], options=c["options"])
    steps = [arrange(dict(base, **c["states"][s]), i) for s in order(i)]
    start = 2 * (i % 2)
    steps.extend([arrange(c["probes"][start], i // 4 + i * 3),
                  arrange(c["probes"][start + 1], i // 9 + i * 5)])
    return dict(key=key, code=code, lang=lang, title=c["title"], topic=c["topic"],
                teaser=c["teaser"], steps=steps, lesson=c["lesson"], discussion=c["discussion"])


def deal(d, picks=""):
    if len(picks) > 5 or any(letter not in "ABC" for letter in picks):
        raise ValueError("Supply up to five choices, e.g. BAC.")
    out = dict(key=d["key"], title=d["title"], lang=d["lang"], total=5)
    if len(picks) < 5:
        step = d["steps"][len(picks)]
        public = ("context", "caption", "columns", "rows", "question", "options")
        kinds = ("baseline", "alternative_1", "alternative_2", "experiment", "prediction")
        out.update(number=len(picks) + 1, kind=kinds[len(picks)],
                   prompt={k: step[k] for k in public if k in step})
        return out

    recap = []
    for i, (choice, step) in enumerate(zip(picks, d["steps"])):
        index = "ABC".index(choice)
        right = step["answer"]
        row = dict(choice=step["options"][index], expected=step["options"][right],
                   correct=index == right, why=step["why"])
        if i in (1, 2):
            row.update(expected_switch=right != d["steps"][0]["answer"],
                       switched=choice != picks[0])
        if i >= 3:
            row["feedback"] = step["feedback"][index]
        recap.append(row)
    out.update(review=recap, decisions=sum(q["correct"] for q in recap[:3]),
               design=recap[3]["correct"], prediction=recap[4]["correct"],
               lesson=d["lesson"], discussion=d["discussion"])
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("key", default="today", nargs="?")
    parser.add_argument("--lang", choices=("zh", "en"), default="zh")
    parser.add_argument("--picks", default="")
    args = parser.parse_args()
    try:
        key = today() if args.key.lower() == "today" else args.key.upper()
        code, _ = split_key(key)
        family = json.loads((BANK / (code + ".json")).read_text("utf-8"))
        output = deal(deck(family, key, args.lang), args.picks.upper())
    except ValueError as exc:
        parser.error(str(exc))
    print(json.dumps(output, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
