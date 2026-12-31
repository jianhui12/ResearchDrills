"""A repeatable, synthetic device-classification experiment. Standard library only.

Readings from the same device resemble each other. Binary labels are assigned
without using the device features, balanced across each block of eight devices.
Coordinates are arbitrary measurements without physical units.
"""
import json
import random
from collections import Counter


def generate():
    rng = random.Random(20261231)
    rows = []
    for block in range(12):
        labels = [0, 1] * 4
        rng.shuffle(labels)
        for index, label in enumerate(labels):
            identity = block * 8 + index
            signature = [rng.uniform(-1, 1) for _ in range(8)]
            for repeat in range(10):
                x = tuple(k + rng.uniform(-0.018, 0.018) for k in signature)
                rows.append((identity, repeat, label, x))
    return rows


def evaluate(rows, *, hold_out, shuffle_device_labels=False, k=1, first_only=False):
    labels = {i: y for i, _, y, _ in rows}
    if shuffle_device_labels:
        shuffled = list(labels.values())
        random.Random(31).shuffle(shuffled)
        labels = dict(zip(labels, shuffled))
    train, test = [], []
    for device, repeat, _, x in rows:
        held = device >= 72 if hold_out else repeat >= 8
        if not held and first_only and repeat != 0:
            continue
        (test if held else train).append((device, labels[device], x))
    hits = 0
    for _, y, q in test:
        nearest = sorted((sum((a - b) ** 2 for a, b in zip(x, q)), cls)
                         for _, cls, x in train)[:k]
        predicted = Counter(c for _, c in nearest).most_common(1)[0][0]
        hits += int(predicted == y)
    return dict(train=len(train), test=len(test), correct=hits,
                accuracy_pct=round(100 * hits / len(test), 1),
                devices_in_both=len({r[0] for r in train} & {r[0] for r in test}))


def report():
    rows = generate()
    return {
        'baseline': evaluate(rows, hold_out=False),
        'group': evaluate(rows, hold_out=True),
        'scramble': evaluate(rows, hold_out=False, shuffle_device_labels=True),
        'five': evaluate(rows, hold_out=False, k=5),
        'thin': evaluate(rows, hold_out=False, first_only=True),
    }


if __name__ == '__main__':
    print(json.dumps(report(), indent=2))
