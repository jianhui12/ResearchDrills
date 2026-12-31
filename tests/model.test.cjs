'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const M = require('../docs/paper-model.js');
const S = require('../docs/paper-source.js');
const P = require('../docs/paper-pack.js');
const G = require('../docs/paper-drill.js');
const full = G.evidence(S.fromText(G.examples.zh), 'zh');
const rows = M.excerpts(full, 'local');
const output = (list) => JSON.stringify({ steps: list });
const steps = rows.slice(0, 5).map((r, i) => ({
  quote: r.text,
  question: `What does study ${i} measure?`,
  correct: 'the outcome',
  distractors: ['the comparison', 'the duration'],
  why: 'This is the observed measure.',
  ref: 'Invented p. 999',
  answer: 74,
}));
const opts = { rows, lang: 'zh', id: 'deepseek', key: 'test-key-only', allowed: true };
const envelope = (items = steps, reason = 'stop') =>
  Response.json({ choices: [{ message: { content: output(items) }, finish_reason: reason }] });
test('models · limit, balance and minimize the source packet independently of document size', () => {
  const corpus =
    G.examples.zh +
    '\nReview this confidential number 13600000000 for all corrections.\n' +
    'Here is sk-abcdefghijklmnopqrstuvwxyz to discuss after the meeting.\n' +
    Array.from(
      { length: 450 },
      (_, j) =>
        `Study ${j} used a relatively long observation protocol to document the timing of practice sessions.`
    ).join('\n');
  const ev = G.evidence(S.fromText(corpus), 'zh');
  for (const [id, count, size] of [
    ['qwen', 64, 11200],
    ['local', 28, 4200],
  ]) {
    const ex = M.excerpts(ev, id);
    const joined = ex.map((x) => x.text).join('');
    assert(ex.length <= count && joined.length <= size);
    assert.doesNotMatch(joined, /13600000000|sk-abcdef/);
    assert.match(joined, /随机分配/);
    assert.match(joined, /52%/);
    assert.match(joined, /其他年龄段/);
    assert.equal(new Set(ex.map((x) => x.index)).size, ex.length);
  }
});
test('models · local evidence supplies source, context and citation, never the model', () => {
  const data = structuredClone(steps);
  data[1].quote = data[1].quote.slice(2, 23);
  data[2].quote = data[2].quote.replace(/\s/g, '');
  const quiz = M.decode('```json\n' + output(data) + '\n```', rows);
  assert.equal(new Set(quiz.map((x) => x.answer)).size, 3);
  for (const [i, q] of quiz.entries()) {
    assert.equal(q.source, rows[i].text);
    assert.equal(q.context, q.source);
    assert.equal(q.ref, rows[i].ref);
    assert.equal(q.options[q.answer], steps[i].correct);
  }
  const stripped = P.clean({ title: 'Title', steps: quiz });
  assert(!('source' in stripped.steps[0]));
  assert(!JSON.stringify(stripped).includes('Invented p.'));
  assert.equal(M.decode(output([data[4]]), rows, 4).length, 1);
});
test('models · reject fabricated or ambiguous evidence, duplicate choices, broken keys and repeated prompts', () => {
  const alter = (diff) => output([{ ...steps[0], ...diff }, ...steps.slice(1)]);
  for (const quote of ['no such evidence', 'token', undefined, '', 37]) {
    assert.throws(() => M.decode(alter({ quote, id: 1 }), rows), /aiSource/);
  }
  const same = [
    { index: 1, ref: 'p.1', text: 'This is the same group in cohort A.' },
    { index: 2, ref: 'p.2', text: 'This is the same group in cohort B.' },
  ];
  assert.throws(
    () => M.decode(output([{ ...steps[0], quote: 'This is the same group' }]), same, 0),
    /aiSource/
  );
  assert.throws(
    () => M.decode(alter({ distractors: ['the comparison', 'the outcome'] }), rows),
    /aiFormat/
  );
  assert.throws(() => M.decode(alter({ question: steps[1].question }), rows), /aiFormat/);
  assert.throws(() => M.decode(alter({ correct: 17 }), rows), /aiFormat/);
  assert.throws(() => M.decode(output(steps.slice(0, 4)), rows), /aiFormat/);
  assert.throws(
    () => M.decode(output(steps.map((s) => ({ ...s, quote: steps[0].quote }))), rows),
    /aiSource/
  );
});
test('models · providers have fixed destinations, no tools, and no host or file metadata', () => {
  for (const id of ['constructor', 'https://example.invalid', '__proto__', '', null])
    assert.throws(() => M.provider(id));
  for (const id of ['local', 'deepseek', 'qwen']) {
    const p = M.request({
      ...opts,
      id,
      room: 'ROOM',
      filename: 'FILE_NAME',
      secret: 'AUTH',
      host: 'PRIVATE',
    });
    const data = JSON.parse(p.messages[1].content);
    assert.equal(data.excerpts.length, rows.length);
    assert.deepEqual(Object.keys(data.excerpts[0]), ['id', 'text']);
    assert(!JSON.stringify(p).match(/ROOM|FILE_NAME|AUTH|PRIVATE|test-key-only/));
    assert(!('tools' in p));
    assert.equal(p.messages[0].role, 'system');
    assert(!p.messages[0].content.includes(rows[0].text));
    assert.equal(p.response_format.type, 'json_object');
    if (id === 'local') assert.equal(p.count, 5);
    if (id === 'deepseek') assert.equal(p.thinking.type, 'disabled');
    if (id === 'qwen') assert.equal(p.enable_thinking, false);
  }
  assert.equal(M.request({ ...opts, id: 'local', slot: 2, avoid: { sourceID: 1 } }).count, 1);
});
test('models · require consent and a key before a provider call, never forward a key to localhost', async (t) => {
  const calls = [];
  t.mock.method(global, 'fetch', async (url, init) => {
    calls.push({ url, init });
    return envelope();
  });
  await assert.rejects(M.generate({ ...opts, key: '' }), /aiAuth/);
  await assert.rejects(M.generate({ ...opts, allowed: false }), /aiConsent/);
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(M.generate({ ...opts, signal: abort.signal }), /cancel/);
  assert.equal(calls.length, 0);
  for (const id of ['deepseek', 'qwen', 'local']) {
    assert.equal((await M.generate({ ...opts, id })).length, 5);
    const { url, init } = calls.at(-1);
    assert.equal(url, M.provider(id).url);
    assert.equal(init.headers.Authorization, id === 'local' ? undefined : 'Bearer ' + opts.key);
    assert.equal(init.credentials, 'omit');
    assert.equal(init.redirect, 'error');
    assert.equal(init.referrerPolicy, 'no-referrer');
    assert(!init.body.includes(opts.key));
  }
});
test('models · suppress upstream error details and avoid implicit retries or fallback', async (t) => {
  const replies = [
    new Response('private error text', { status: 401 }),
    new Response('quota', { status: 429 }),
    envelope(steps, 'length'),
    new Response('malformed'),
  ];
  const f = t.mock.method(global, 'fetch', async () => replies.shift());
  for (const reason of ['aiAuth', 'aiRate', 'aiLength', 'aiFormat']) {
    await assert.rejects(M.generate(opts), { message: reason });
  }
  assert.equal(f.mock.callCount(), 4);
});
test('models · after removing an excerpt, each topic only references the remaining rows', () => {
  const subset = rows.filter((r, i) => i !== 5);
  const input = M.request({ ...opts, id: 'local', rows: subset });
  const a = JSON.parse(input.messages[1].content);
  assert(!input.messages[1].content.includes(rows[5].text));
  const keys = ['aim', 'design', 'finding', 'scope', 'nextTest'];
  assert.deepEqual(Object.keys(a.focus), keys);
  for (const indices of Object.values(a.focus)) {
    assert(indices.length >= 1 && indices.length <= 5);
    assert(indices.every((i) => i >= 1 && i <= subset.length));
  }
  const one = M.request({ ...opts, id: 'local', slot: 2 });
  assert.deepEqual(Object.keys(JSON.parse(one.messages[1].content).focus), ['finding']);
  const result = M.decode(
    JSON.stringify(Object.fromEntries(keys.map((x, i) => [x, steps[i]]))),
    rows
  );
  assert.deepEqual(
    result.map((q) => q.question),
    steps.map((q) => q.question)
  );
});
test('models · reading checks flag numbers, limits, intentions and causal overclaims', () => {
  const flags = (source, claim) =>
    M.flags({ source, question: 'Which?', options: [claim], answer: 0, why: 'One study.' });
  assert.deepEqual(
    flags('To evaluate if it generalizes we performed experiments.', '已经证明有效'),
    ['purpose']
  );
  assert.deepEqual(flags('The new system used less than 10 units.', 'It used 10 units.'), [
    'threshold',
  ]);
  assert.deepEqual(flags('The results were 56% and 63%.', 'A gap of 7 points.'), ['numbers']);
  assert.deepEqual(
    flags('Sleep was associated with test scores.', 'The observed effect is causal.'),
    ['causal']
  );
  assert.deepEqual(
    flags('A controlled trial measured temperature.', 'The outcome was temperature.'),
    []
  );
});
