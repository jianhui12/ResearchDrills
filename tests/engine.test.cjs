'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const E = require('../docs/engine.js');
const dir = path.join(__dirname, '../skills/research-drills/references/cases');
const cases = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
const pick = (id, lang = 'zh') => cases.find((c) => c.id === id && c.lang === lang);
const a = pick('attention');
const compare = (c, ids, choice) => {
  let r = E.start(c, 1);
  for (const id of ids) {
    if (r.trials.length) r = E.advance(c, r, 'choose');
    r = E.reveal(c, r, id, 0);
  }
  return E.grade(c, E.finish(c, E.advance(c, r, 'decide'), choice));
};

test('English and Chinese copies have identical rules', () => {
  assert.equal(cases.length, 8);
  const rules = (c) => [
    c.budget,
    c.kind,
    c.beliefs.length,
    c.experiments.map((e) => [e.id, e.cost, e.answer, e.choices.length]),
    c.conclusions.map((a) => a.anyOf),
    c.source.url,
  ];
  for (const c of cases) {
    E.validate(c);
    assert.deepEqual(rules(c), rules(pick(c.id, 'en')));
  }
});

for (const c of cases) {
  test(`${c.id} / ${c.lang} · enumerate reachable paths, early stops and reloads`, () => {
    const seen = new Set();
    let decisions = 0;
    function visit(r) {
      assert.deepEqual(E.restore(c, r), r);
      if (r.trials.length) {
        const decision = E.advance(c, r, 'decide');
        for (let i = 0; i < c.conclusions.length; i++) {
          const final = E.finish(c, decision, i, 'test note'),
            result = E.grade(c, final);
          const observations = new Set(r.trials.map((tr) => tr.id));
          const paths = c.conclusions[i].anyOf;
          const ok = paths.some((ids) => ids.every((x) => observations.has(x)));
          assert.equal(result.status, ok ? 'supported' : paths.length ? 'missing' : 'overreach');
          assert.deepEqual(E.restore(c, final), final);
          assert.equal(result.hits, r.trials.length);
          assert.ok(result.left >= 0);
          if (ok) seen.add(i);
          decisions++;
        }
      }
      for (const e of E.open(c, r)) {
        const next = r.phase === 'observe' ? E.advance(c, r, 'choose') : r;
        const newr = E.reveal(c, next, e.id, e.answer);
        assert.equal(E.remaining(c, newr), E.remaining(c, r) - e.cost);
        assert.ok(!E.open(c, newr).some((x) => x.id === e.id));
        visit(newr);
      }
    }
    visit(E.start(c, 0));
    assert.ok(decisions > 0);
    assert.equal(seen.size, c.conclusions.filter((a) => a.anyOf.length).length);
  });
}
test('a forecast hit is different from support for a claim', () => {
  const x = compare(a, ['ff'], 1),
    y = compare(a, ['h32'], 1);
  assert.equal(x.hits, 1);
  assert.equal(x.status, 'missing');
  assert.equal(y.hits, 0);
  assert.equal(y.status, 'supported');
  assert.equal(compare(a, ['h16', 'h32'], 0).status, 'overreach');
});
test('a matched comparison requires BOTH interventions', () => {
  const c = pick('retrieval');
  assert.equal(compare(c, ['trace', 'restore'], 0).status, 'missing');
  assert.equal(compare(c, ['restore', 'neutral'], 0).status, 'supported');
  assert.equal(compare(c, ['restore', 'neutral', 'trace'], 2).status, 'supported');
});
test('observations cannot be repeated, forged or overspent', () => {
  const r = E.start(a, 0);
  assert.throws(() => E.advance(a, r, 'decide'));
  assert.throws(() => E.reveal(a, r, 'h16', -1));
  assert.throws(() => E.reveal(a, r, 'unknown', 0));
  const a1 = E.reveal(a, r, 'ff', 0);
  assert.throws(() => E.reveal(a, a1, 'h16', 0));
  const a2 = E.advance(a, a1, 'choose');
  assert.throws(() => E.reveal(a, a2, 'ff', 2));
  const a3 = E.reveal(a, a2, 'h16', 2);
  assert.throws(() => E.advance(a, a3, 'choose'));
  assert.throws(() => E.restore(a, { ...a3, trials: [...a3.trials, { id: 'h32', pred: 0 }] }));
  assert.throws(() => E.finish(a, a3, 1));
  assert.throws(() => E.start(a, 70));
  assert.equal(r.trials.length, 0);
});
test('custom files need reachable evidence and a safe source URL', () => {
  for (const change of [
    (c) => (c.format = 'unknown'),
    (c) => (c.extra = true),
    (c) => (c.id = '../test'),
    (c) => (c.budget = 0),
    (c) => (c.experiments[0].cost = -1),
    (c) => (c.experiments[1].id = c.experiments[0].id),
    (c) => (c.experiments[0].answer = 9),
    (c) => (c.experiments[0].reading = ' '),
    (c) => (c.conclusions[0].anyOf = [[]]),
    (c) => (c.conclusions[0].anyOf = [['h16', 'h32', 'ff']]),
    (c) => (c.conclusions[0].anyOf = [['unmeasured']]),
    (c) => c.conclusions.forEach((o) => (o.anyOf = [])),
    (c) => (c.source.url = 'file:///unavailable'),
    (c) => c.rows[0].pop(),
    (c) => (c.source.url = 'https://a@b.test'),
  ]) {
    const trial = structuredClone(a);
    change(trial);
    assert.throws(() => E.validate(trial));
  }
});
test('rewind restores only earlier evidence and preserves the first run', () => {
  const c = pick('retrieval');
  let run = E.start(c, 0, 'check the log first');
  run = E.reveal(c, run, 'trace', 1);
  run = E.reveal(c, E.advance(c, run, 'choose'), 'restore', 1);
  run = E.reveal(c, E.advance(c, run, 'choose'), 'shuffle', 1);
  const first = E.finish(c, E.advance(c, run, 'decide'), 0);
  const alternate = E.rewind(c, first, 2, 'r-11');
  assert.equal(E.remaining(c, alternate), 20);
  assert.equal(alternate.trials.length, 2);
  assert.deepEqual(E.restore(c, alternate), alternate);
  assert.equal(alternate.choice, undefined);
  const second = E.finish(c, E.advance(c, E.reveal(c, alternate, 'neutral', 0), 'decide'), 0);
  assert.equal(E.grade(c, first).status, 'missing');
  assert.equal(E.grade(c, second).status, 'supported');
  assert.throws(() => E.rewind(c, first, 3, 'r-11'));
  assert.equal(E.remaining(c, E.rewind(c, first, 0, 'r-11')), 40);
});
