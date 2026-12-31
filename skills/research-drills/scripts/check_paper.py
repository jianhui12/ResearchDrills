"""Validate a ResearchDrills presenter quiz locally without printing its contents."""
import argparse
import json
from pathlib import Path
import re
import unicodedata

UNSAFE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]")


def string(value, field, limit):
    if not isinstance(value, str) or not value.strip() or UNSAFE.search(value):
        raise ValueError(f"{field} must be non-empty plain text")
    result = value.strip()
    if len(result.encode("utf-16-le")) > limit * 2:
        raise ValueError(f"{field} exceeds {limit} UTF-16 units")
    return result


def validate(data):
    if not isinstance(data, dict) or data.get("format") != "researchdrills-paper-v1":
        raise ValueError("expected researchdrills-paper-v1")
    if set(data) != {"format", "title", "steps"}:
        raise ValueError("expected exactly format, title and steps")
    string(data["title"], "title", 120)
    steps = data["steps"]
    if not isinstance(steps, list) or len(steps) != 5:
        raise ValueError("expected five questions")
    prompts = set()
    fields = {"context": 420, "question": 220, "why": 380, "ref": 64}
    for number, step in enumerate(steps, 1):
        if not isinstance(step, dict) or set(step) != set(fields) | {"answer", "options"}:
            raise ValueError(f"question {number} has missing or unexpected fields")
        for field, limit in fields.items():
            string(step[field], f"question {number} {field}", limit)
        prompt = (step["context"].strip(), step["question"].strip())
        if prompt in prompts:
            raise ValueError(f"question {number} repeats an earlier prompt")
        prompts.add(prompt)
        if type(step["answer"]) is not int or step["answer"] not in range(3):
            raise ValueError(f"question {number} answer must be 0, 1 or 2")
        options = step["options"]
        if not isinstance(options, list) or len(options) != 3:
            raise ValueError(f"question {number} needs three choices")
        choices = set()
        for item in options:
            text = string(item, f"question {number} option", 190)
            choices.add("".join(unicodedata.normalize("NFKC", text).lower().split()))
        if len(choices) != 3:
            raise ValueError(f"question {number} has duplicate choices")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("quiz", type=Path)
    args = parser.parse_args()
    try:
        if args.quiz.stat().st_size > 180000:
            raise ValueError("quiz file too large")
        raw = args.quiz.read_text(encoding="utf-8-sig")
        if len(raw.encode("utf-16-le")) > 180000:
            raise ValueError("quiz text too long")
        validate(json.loads(raw))
    except (OSError, ValueError, RecursionError) as error:
        parser.exit(1, f"Invalid quiz. {error}\n")
    print("Five questions validated. Verify each source and answer before sharing.")


if __name__ == "__main__":
    main()
