'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const G = require('../docs/paper-drill.js');
const S = require('../docs/paper-source.js');
const P = require('../docs/paper-pack.js');
const R = require('../docs/room.js');
const study = (body = G.examples.zh, lang = 'zh') => G.evidence(S.fromText(body), lang);
for (const lang of ['en', 'zh'])
  test(`paper ${lang} · each suggested question has a traceable source and three distinct choices`, () => {
    const ev = study(G.examples[lang], lang),
      draft = G.draft(ev, lang);
    assert.equal(draft.steps.length, 5);
    assert.equal(draft.title, G.examples[lang].split('\n')[0]);
    const key = P.clean(draft).steps;
    const result = key[2];
    assert.equal(result.options[result.answer], '16');
    assert.match(key[1].question, /随机|random/);
    assert(!key[0].options.some((x) => x.includes('120')));
    assert.equal(new Set(key.map((q) => q.answer)).size, 3);
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 10; j++) {
        const q = G.generate(ev, lang, i, j, []);
        assert(ev.records.some((r) => r.text === q.source && r.ref === q.ref));
        assert(!('source' in P.question(q)));
        assert.equal(new Set(q.options).size, 3);
      }
    }
  });
test('works with qualitative excerpts and ignores bibliography and common author metadata', () => {
  const body = `Interviewing editors about peer review
  editor@example.invalid
  Abstract
  This study examines how editors resolve contradictory feedback.
  We conducted interviews with editors from independent presses.
  We found that editors often distinguished accuracy from clarity.
  A limitation is that these interviews did not include student journals.
  References
  We found that this spurious outcome was 95% higher than all others.`;
  const ev = study(body, 'en');
  const quiz = P.clean(G.draft(ev, 'en'));
  assert.equal(ev.records.length, 4);
  assert(!JSON.stringify(quiz).includes('spurious'));
  assert(!JSON.stringify(quiz).includes('example.invalid'));
  assert(!JSON.stringify(quiz).includes('95%'));
  assert(
    quiz.steps.some(
      (q) => q.question.includes('interviews') || q.options.join('').includes('coding scheme')
    )
  );
  assert.throws(() => study('Title only.'), /sparse/);
  assert.throws(() => S.fromText(' '), /empty/);
});
test('separate columns, hyphenation and physical PDF page references', () => {
  const run = (x, y, s, width) => ({
    str: s,
    transform: [1, 0, 0, 1, x, 800 - y],
    height: 10,
    width,
  });
  const raw = [run(24, 30, 'Technical study on document retrieval', 440)];
  for (let i = 0; i < 5; i++) {
    raw.push(run(317, 60 + 12 * i, 'Right passage has sample number ' + i + '.', 253));
    raw.push(run(30, 60 + 12 * i, 'Left passage has sample number ' + i + '.', 249));
  }
  const sorted = S.lines(raw, 600, 800);
  assert.deepEqual(
    sorted.slice(1).map((r) => r.s.split(' ')[0]),
    [...Array(5).fill('Left'), ...Array(5).fill('Right')]
  );
  const blocks = S.paragraphs(
    [
      ...sorted,
      { s: 'We trained indepen-', h: 10, y: 223 },
      { s: 'dent models using this protocol.', h: 10, y: 235 },
    ],
    4,
    new Set()
  );
  assert.match(blocks.at(-1).text, /independent/);
  assert(G.evidence({ blocks }, 'en').records.every((r) => r.ref === 'PDF p. 4'));
});
test('only whitelisted content survives quiz import and publishing', () => {
  const d = G.draft(study(), 'zh');
  d.fullText = 'CONFIDENTIAL';
  d.steps[0].extra = 'SECRET';
  d.steps[1].source = 'PRIVATE_NOTE';
  const sanitized = JSON.stringify(P.clean(d));
  assert(!/CONFIDENTIAL|SECRET|PRIVATE_NOTE|sourceID/.test(sanitized));
  for (const [k, v] of [
    ['answer', 3],
    ['answer', '0'],
    ['context', ' '],
    ['ref', {}],
    ['question', 'x'.repeat(221)],
    ['options', ['a', ' A ', 'C']],
  ]) {
    assert.throws(() => P.question({ ...d.steps[0], [k]: v }));
  }
  assert.throws(() => P.clean({ ...d, steps: d.steps.slice(0, 4) }), /steps/);
  assert.throws(() => P.clean({ ...d, steps: Array(5).fill(d.steps[0]) }), /repeat/);
});
test('exactly one frame per step, no future content, separate debrief in LAN and cloud', async () => {
  for (const cloud of [true, false]) {
    const draft = G.draft(study(), 'zh');
    const { frames, access } = await P.pack(draft, cloud);
    assert(P.validAccess(access, cloud));
    assert(R.validPackets({ op: 'create', key: P.key, frames }));
    assert(!R.validPackets({ op: 'create', key: P.key }));
    assert(!R.validPackets({ op: 'create', key: 'B001', frames }));
    assert(!R.validPackets({ op: 'create', key: P.key, frames: [...frames, '123'] }));
    assert(!R.validPackets({ op: 'sync', key: P.key, seen: -1 }));
    assert(!R.validPackets({ op: 'vote', key: P.key, frames }));
    for (let i = 0; i < 5; i++) {
      const deck = await P.unpack(frames[i], i, access, cloud);
      assert.equal(deck.steps.filter(Boolean).length, 1);
      assert.equal(deck.steps[i].question, draft.steps[i].question);
      assert(!('answer' in deck.steps[i] || 'why' in deck.steps[i] || 'ref' in deck.steps[i]));
    }
    const review = await P.unpack(frames[5], 5, access, cloud);
    assert.deepEqual(review.steps, P.clean(draft).steps);
  }
});
test('printed abstracts with few passages and percentages keep both numbers accurate', () => {
  const text = `Test of reading comprehension
  We investigate the influence of layout on reading speed.
  We recruited 58 participants for a study of reading speed.
  The score increased from 13.2% to 15.1%.`;
  const quiz = P.clean(G.draft(study(text, 'en'), 'en'));
  const q = quiz.steps[2];
  assert.equal(q.options[q.answer], '1.9');
  assert.equal(quiz.steps[1].options[quiz.steps[1].answer], '58');
  assert.equal(quiz.steps[1].context.includes('58'), false);
});
