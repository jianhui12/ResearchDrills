'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const R = require('../docs/room.js');
const S = require('../docs/second.js');
const user = () => R.random(24);
const join = (state, id) => R.respond(state, id, { op: 'join' });
const vote = (state, id, choice, stage = state.stage) =>
  R.respond(state, id, { op: 'vote', stage, choice });
const control = (state, op) => R.control(state, op, state.stage);
test('room identity is independent of the drill. Both transports use the public key range', () => {
  for (const prefix of 'MRBDSWXY')
    for (let n = 0; n <= 337; n++) {
      const key = prefix + String(n).padStart(3, '0');
      assert.equal(R.validKey(key), S.valid(key));
    }
  for (const bad of [null, undefined, {}, 'M12', 'M1234', 'a001', 'B001\n'])
    assert.equal(R.validKey(bad), false);
  const a = R.create('R001'),
    b = R.create('R001');
  assert.notEqual(a.room, b.room);
  assert(R.validRoom(a.room));
  const id = user();
  join(a, id);
  vote(a, id, 2);
  assert.deepEqual(vote(b, id, 1), { error: 'missing' });
  assert.equal(R.hostView(b).joined, 0);
  assert.throws(() => R.create('A000'));
});
test('a participant can only read their own choice until lock and cannot drive slides', () => {
  const s = R.create('B001'),
    a = user(),
    b = user();
  for (const id of [a, b]) {
    const first = join(s, id);
    assert(R.validView(first, s.room, s.key, false));
    assert(!('joined' in first || 'members' in first || 'bins' in first));
    assert(!JSON.stringify(first).includes(id));
  }
  for (const op of [
    'lock',
    'again',
    'next',
    'reveal',
    'end',
    'observe',
    'create',
    '__proto__',
    'toString',
  ]) {
    assert.equal(R.respond(s, a, { op, stage: 0 }).error, 'invalid');
  }
  for (const choice of [-1, 3, '2', true, null, NaN, {}, [1]])
    assert.equal(vote(s, a, choice).error, 'invalid');
  assert.equal(vote(s, a, 1).mine[0], 1);
  const duplicate = vote(s, a, 2);
  assert.equal(duplicate.stale, true);
  assert.equal(duplicate.mine[0], 1);
  assert.equal(join(s, a).mine[0], 1);
  assert.equal(join(s, b).mine[0], null);
  assert.deepEqual(R.hostView(s).bins[0], [0, 1, 0]);
  assert.equal(R.hostView(s).joined, 2);
  assert(!JSON.stringify(R.hostView(s)).includes(a));
  assert.equal(control(s, 'next').error, 'invalid');
  assert.equal(control(s, 'reveal').error, 'invalid');
  control(s, 'lock');
  assert.equal(vote(s, b, 2, 0).stale, true);
  assert.equal(vote(s, b, 1).mine[0], null);
  const result = R.guestView(s, b);
  assert.deepEqual(result.bins[0], [0, 1, 0]);
  result.bins[0][1] = 42;
  result.mine[1] = 2;
  assert.equal(R.guestView(s, b).mine[1], null);
  assert.deepEqual(R.hostView(s).bins[0], [0, 1, 0]);
});
test('revote matches only participants who voted twice. Late joins and old requests never overwrite a ballot', () => {
  const s = R.create('W336');
  const [a, b, c, d] = Array.from({ length: 4 }, user);
  for (const id of [a, b, c]) join(s, id);
  vote(s, a, 0);
  vote(s, b, 1);
  vote(s, c, 1);
  control(s, 'lock');
  control(s, 'again');
  assert.equal(s.stage, 2);
  assert.equal(R.control(s, 'next', 1).stale, true);
  assert.equal(s.stage, 2);
  assert.equal(join(s, d).bins, undefined);
  assert.equal(vote(s, d, 0, 0).stale, true);
  vote(s, d, 1);
  vote(s, a, 2);
  vote(s, b, 1);
  let result = control(s, 'lock');
  assert.equal(control(s, 'again').error, 'invalid');
  assert.deepEqual(result.pairs[0], { both: 2, changed: 1 });
  assert.deepEqual(result.bins.slice(0, 2), [
    [1, 2, 0],
    [0, 2, 1],
  ]);
  assert.equal(result.repeats, 1);
  assert.equal(control(s, 'next').stage, 4);
  assert.equal(vote(s, c, 1, 2).stale, true);
  assert.equal(R.count(R.hostView(s).bins[2]), 0);
});
test('all 32 optional second-vote paths reach a single shared debrief, survive refresh and end cleanly', () => {
  for (let repeats = 0; repeats < 32; repeats++) {
    let s = R.create('W334');
    const id = user();
    join(s, id);
    for (let i = 0; i < 5; i++) {
      assert.equal(R.position(s.stage).step, i);
      const original = vote(s, id, i % 3);
      assert.equal(original.mine[2 * i], i % 3);
      control(s, 'lock');
      if (repeats & (1 << i)) {
        control(s, 'again');
        vote(s, id, 1);
        control(s, 'lock');
      }
      if (i < 4) assert.equal(control(s, 'reveal').error, 'invalid');
      control(s, i < 4 ? 'next' : 'reveal');
      const saved = R.serialize(s);
      assert.throws(() => R.restore(saved, 'R001'));
      const before = R.hostView(s);
      s = R.restore(saved, s.key);
      assert.deepEqual(R.hostView(s), before);
      assert(R.validView(before, s.room, s.key, true));
    }
    assert.equal(s.stage, 20);
    assert.equal(s.repeats, repeats);
    assert.equal(join(s, user()).error, 'finished');
    assert.equal(R.guestView(s, id).stage, 20);
    assert.equal(control(s, 'next').error, 'invalid');
    assert.equal(control(s, 'end').ended, true);
    assert.equal(s.members.size, 0);
    assert.equal(join(s, id).error, 'expired');
  }
});
test('rooms have a size cap, a two-hour lifetime and strict snapshot validation', () => {
  const s = R.create('M336');
  const id = user();
  join(s, id);
  for (let i = 1; i < R.capacity; i++) join(s, user());
  assert.equal(join(s, user()).error, 'full');
  assert.equal(join(s, id).stage, 0);
  assert.equal(R.ttl, 7200000);
  assert.equal(R.respond(s, id, { op: 'vote', choice: 1, stage: 0 }, s.expires).error, 'expired');
  assert.equal(R.control(s, 'lock', 0, s.expires).error, 'expired');
  assert.throws(() => R.restore(R.serialize(s), s.key, s.expires));
  assert.throws(() => R.restore('{"members":[]}', s.key));
  const bad = JSON.parse(R.serialize(s));
  bad.members[0][1][0] = '<script>';
  assert.throws(() => R.restore(JSON.stringify(bad), s.key));
  const valid = R.guestView(s, id);
  for (const invalid of [
    { stage: -1 },
    { stage: 1 },
    { repeats: 32 },
    { mine: ['0'] },
    { room: 'not-allowed' },
  ])
    assert(!R.validView({ ...valid, ...invalid }, s.room, s.key, false));
});
test('LAN host accepts votes concurrently, never serves unrelated files and only controls a room with its own secret', async (t) => {
  const { serve } = await import('../live/serve.mjs');
  const server = await serve({ port: 0 });
  t.after(() => server.close());
  const base = server.hostURL;
  const post = async (body, origin = base) => {
    const result = await fetch(base + '/api/live', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify(body),
    });
    return { status: result.status, data: await result.json() };
  };
  for (const file of [
    '/live/serve.mjs',
    '/.git/config',
    '/README.md',
    '/api/live',
    '/vendor/peer.js',
  ]) {
    const response = await fetch(base + file);
    assert([404, 405].includes(response.status));
  }
  const h = { op: 'create', key: 'D120', secret: user() };
  assert.equal((await post(h, 'https://invalid.example')).status, 403);
  assert.equal((await post({ ...h, extra: 'a'.repeat(1050) })).status, 413);
  const { data: first } = await post(h);
  assert.equal((await post(h)).data.room, first.room);
  const host = { ...h, room: first.room, op: 'observe' };
  assert.equal((await post({ ...host, op: 'lock', stage: 0, secret: user() })).status, 404);
  const remote = await post({ ...host, op: 'observe', key: 'D121' });
  assert.equal(remote.status, 404);
  const ids = Array.from({ length: 32 }, user);
  const guest = (secret, op, choice) =>
    post({ key: h.key, room: first.room, op, secret, stage: 0, choice });
  const wake = post({ ...host, wait: { stage: 0, received: 0, joined: 0 } });
  await Promise.all(ids.map((id) => guest(id, 'join')));
  assert((await wake).data.joined > 0);
  await Promise.all(ids.flatMap((id, n) => [guest(id, 'vote', n % 3), guest(id, 'vote', n % 3)]));
  const result = (await post(host)).data;
  assert.equal(result.joined, 32);
  assert.deepEqual(result.bins[0], [11, 11, 10]);
  const closed = await post({ ...host, op: 'end', stage: 0 });
  assert.equal(closed.data.ended, true);
  assert.equal((await guest(ids[0], 'join')).status, 404);
});
