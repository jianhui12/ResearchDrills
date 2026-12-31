"""Deal one screen from a built-in ResearchDrills case without printing future results.

No state or network. Use a transcript such as "h16:1,ff:0" (zero-based predictions).
This is a practice aid. Anyone with the case file can see its answers.
"""
import argparse
import json
from pathlib import Path

CASES = Path(__file__).resolve().parent.parent / 'references' / 'cases'
CASE_IDS = ('attention', 'retrieval', 'devices', 'traffic')


def subset(obj, fields):
    return {key: obj[key] for key in fields.split()}


def deal(case, action, history="", test=None, conclusion=None):
    tests = {e['id']: e for e in case['experiments']}
    seen = {}
    budget = case['budget']
    for entry in history.split(',') if history else []:
        key, sep, choice = entry.partition(':')
        if key not in tests or key in seen or not sep or not choice.isdecimal():
            raise ValueError("Use unique experiment_id:prediction pairs.")
        e = tests[key]
        if not 0 <= int(choice) < len(e['choices']):
            raise ValueError("Prediction is outside the zero-based range.")
        budget -= e['cost']
        if budget < 0:
            raise ValueError("Not enough budget.")
        seen[key] = int(choice)
    out = dict(case=case['id'], remaining=budget, unit=case['unit'])
    if action == 'brief':
        out.update(subset(case, 'title context fact columns rows question beliefs'))
    elif action == 'menu':
        out['available'] = [subset(e, 'id title desc cost') for k, e in tests.items()
                            if k not in seen and e['cost'] <= budget]
    elif action == 'predict':
        if test not in tests or test in seen or tests[test]['cost'] > budget:
            raise ValueError("Choose one available test from menu.")
        out['test'] = subset(tests[test], 'id title desc cost choices')
    elif action == 'reveal':
        if not seen:
            raise ValueError("Add the committed prediction to history first.")
        key = next(reversed(seen))
        e = tests[key]
        out['observed'] = subset(e, 'id title reading observation')
        out['matched'] = e['answer'] == seen[key]
    elif action == 'claims':
        if not seen:
            raise ValueError("Inspect at least one experiment.")
        out['claims'] = [c['text'] for c in case['conclusions']]
    elif action == 'recap':
        if not seen or conclusion is None or not 0 <= conclusion < len(case['conclusions']):
            raise ValueError("Provide at least one test and a zero-based conclusion.")
        claim = case['conclusions'][conclusion]
        route = next((ids for ids in claim['anyOf'] if ids and set(ids) <= seen.keys()), None)
        out['status'] = 'supported' if route else 'missing' if claim['anyOf'] else 'overreach'
        out['predictions'] = dict(hits=sum(tests[k]['answer'] == p for k, p in seen.items()),
                                  total=len(seen))
        out['claim'] = claim['text']
        out['required_routes'] = [[tests[k]['title'] for k in ids] for ids in claim['anyOf']]
        out['feedback'] = claim['feedback']
        out.update(subset(case, 'source lesson forkIdea'))
        out['unseen_for_debrief_only'] = [subset(e, 'title reading') for k, e in tests.items()
                                         if k not in seen]
    else:
        raise ValueError("Unknown stage.")
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('case', choices=CASE_IDS)
    parser.add_argument('action', choices=['brief','menu','predict','reveal','claims','recap'])
    parser.add_argument('--lang', default='zh', choices=['zh','en'])
    parser.add_argument('--history', default='')
    parser.add_argument('--test')
    parser.add_argument('--conclusion', type=int)
    args = parser.parse_args()
    c = json.loads((CASES / f"{args.case}.{args.lang}.json").read_text('utf-8'))
    try:
        output = deal(c, args.action, args.history, args.test, args.conclusion)
    except ValueError as exc:
        parser.error(str(exc))
    print(json.dumps(output, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
