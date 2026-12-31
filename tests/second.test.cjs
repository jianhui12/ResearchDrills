'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path');
const S = require('../docs/second.js');
const bank = Object.fromEntries(
  S.codes.map((code) => [
    code,
    JSON.parse(
      fs.readFileSync(
        path.resolve(__dirname, `../skills/research-drills/references/second-look/${code}.json`),
        'utf8'
      )
    ),
  ])
);
test('local days cover 2016 distinct keys before cycling, including leap day', () => {
  const start = new Date(2026, 11, 31, 23, 59);
  const days = Array.from({ length: 2016 }, (_, i) => S.today(new Date(2026, 11, 31 + i, 0, 1)));
  assert.equal(S.today(start), 'M001');
  assert.equal(S.today(new Date(2026, 11, 30)), 'W336');
  assert.equal(new Set(days).size, 2016);
  assert.equal(S.today(new Date(2026, 11, 31 + 2016)), 'M001');
  for (const id of ['M000', 'M337', 'a123', 'm0000', 'Q001', null, 'W001\n', '__proto__'])
    assert(!S.valid(id));
});
const ABC = [0, 1, 2];
for (const code of S.codes)
  test(`all ${code} variants have distinct records, balanced options and identical bilingual rules`, () => {
    const orders = new Set(),
      switchCounts = new Set(),
      sets = Array.from({ length: 5 }, () => new Set());
    for (let i = 0; i < 336; i++) {
      const k = S.keyAt(code, i),
        order = S.order(k);
      assert.equal(new Set(order).size, 3);
      orders.add(order.join());
      const d = S.deck(bank, k, 'zh'),
        en = S.deck(bank, k, 'en');
      assert.deepEqual(
        d.steps.map((q) => q.answer),
        en.steps.map((q) => q.answer)
      );
      const view = S.publicDeck(d);
      for (const [n, q] of d.steps.entries()) {
        assert.equal(new Set(q.options).size, 3);
        assert(ABC.includes(q.answer));
        assert(q.why);
        sets[n].add(q.answer);
        for (const key of ['why', 'answer', 'feedback', 'lesson', 'discussion'])
          assert(!(key in view.steps[n]));
        if (n < 3) {
          assert.deepEqual(q.options, d.steps[0].options);
          const raw = bank[code].zh.states[order[n]];
          assert.equal(q.options[q.answer], bank[code].zh.options[raw.answer]);
        } else {
          const raw = bank[code].zh.probes[(i % 2) * 2 + n - 3];
          assert.equal(q.options[q.answer], raw.options[raw.answer]);
          for (const [j, option] of q.options.entries())
            assert.equal(q.feedback[j], raw.feedback[raw.options.indexOf(option)]);
        }
      }
      const g = S.grade(
        d,
        d.steps.map((q) => q.answer)
      );
      assert.equal(g.decisions, 3);
      assert(g.design && g.prediction);
      switchCounts.add(g.changes.filter((x) => x.expected).length);
    }
    assert.equal(orders.size, 336);
    assert.equal(switchCounts.size, 3);
    for (const set of sets) assert.equal(set.size, 3);
  });
test('a wrong baseline is not counted as an unnecessary switch', () => {
  const d = S.deck(bank, 'M001', 'zh');
  assert.deepEqual(
    S.grade(d, [1, 0, 1, 0, 0]).changes.map((c) => c.label),
    ['recover', 'recover']
  );
  assert.deepEqual(
    S.grade(d, [0, 2, 0, 1, 2]).changes.map((c) => c.label),
    ['flip', 'miss']
  );
  assert.throws(() => S.grade(d, [0, 1, 0, 1]));
});
test('all possible answer strings round-trip without notes or confidence', () => {
  const entries = [];
  for (let i = 0; i < 243; i++) {
    const a = i.toString(3).padStart(5, '0').split('').map(Number);
    const slip = S.issue('B192', a, () => 0.45);
    assert.deepEqual(S.ballot('B192', slip), a);
    entries.push(slip);
  }
  const batch = S.collect('B192', [], entries.join('\n'));
  assert.equal(batch.added, 243);
  assert.deepEqual(
    S.tally('B192', batch.codes),
    Array.from({ length: 5 }, () => [81, 81, 81])
  );
});
test('manual pooling rejects other keys, typos and repeated copies, but counts two identical selections', () => {
  const pick = [2, 1, 0, 0, 1];
  const a = S.issue('M001', pick, () => 0.1),
    b = S.issue('M001', pick, () => 0.2),
    other = S.issue('R002', pick);
  const typo = a.slice(0, 5) + 'A' + a.slice(6);
  const result = S.collect('M001', [a], `Alice ${a}，${b.toLowerCase()}\n${b}  ${typo} ${other}`);
  assert.deepEqual(result, { codes: [a, b], added: 1, duplicate: 2, other: 1, invalid: 1 });
  assert.throws(() => S.ballot('R001', a));
  assert.throws(() => S.issue('R002', [2, 3, 0, 0, 1]));
});
