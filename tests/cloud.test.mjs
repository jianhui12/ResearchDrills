import { test } from 'node:test';
import assert from 'node:assert/strict';
import R from '../docs/room.js';
import P from '../docs/paper-pack.js';
import G from '../docs/paper-drill.js';
import S from '../docs/paper-source.js';
import { bundle } from '../cloud/build.mjs';
import { handle } from '../cloud/worker.mjs';
import { database } from '../cloud/preview.mjs';
const base = 'https://drills.example.org';
function roomFixture(t) {
  const { DB, local } = database();
  t.after(() => local.close());
  const start = Date.now();
  const post = async (data, now = start, origin = base, path = '/api/live') => {
    const req = new Request(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify(data),
    });
    const response = await handle(req, { DB }, {}, now);
    const output = await response.json();
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert(!JSON.stringify(output).includes(data.secret || 'never-present'));
    return { status: response.status, ...output };
  };
  const create = async (key = 'B001') => {
    const person = { key, secret: R.random(24) };
    const result = await post({ ...person, op: 'create' });
    assert.equal(result.status, 200);
    return { ...person, room: result.room };
  };
  return { post, local, create, start };
}
const anonymous = (h) => ({ ...h, secret: R.random(24) });
test('host proof is private, rooms are isolated, malformed and cross-site writes fail', async (t) => {
  const { post, local, create } = roomFixture(t);
  const h = await create(),
    second = await create();
  assert.notEqual(h.room, second.room);
  const { room, ...owner } = h;
  assert.equal((await post({ ...owner, op: 'create' })).room, room);
  const phone = anonymous(h);
  const opened = await post({ ...phone, op: 'join' });
  assert.equal(opened.status, 200);
  assert(!('joined' in opened || 'bins' in opened || 'ballots' in opened || 'host_hash' in opened));
  const stored = JSON.stringify(local.prepare('SELECT * FROM live_rooms').all());
  assert(!stored.includes(h.secret));
  assert(!stored.includes(phone.secret));
  for (const op of ['observe', 'lock', 'end']) {
    assert.equal((await post({ ...phone, op, stage: 0 })).status, 404);
    assert.equal((await post({ ...h, room: second.room, op, stage: 0 })).status, 404);
  }
  assert.equal(
    (await post({ ...h, op: 'lock', stage: 0 }, Date.now(), 'https://elsewhere.example')).status,
    403
  );
  assert.equal((await post({ ...h, op: 'lock', stage: 0, key: 'B002' })).status, 404);
  for (const input of [
    { op: 'vote', stage: 0, choice: -1 },
    { op: 'vote', stage: 1, choice: 1 },
    { op: 'vote', stage: 0, choice: '0' },
    { op: 'sync', note: 'not allowed' },
    { op: 'join', secret: 'x'.repeat(1200) },
    { op: '__proto__' },
    { op: 'next', stage: 0 },
    { op: 'join', key: 'Q001' },
  ])
    assert.equal((await post({ ...h, ...input })).status, 400);
  assert.equal((await post({ ...h, op: 'observe' })).stage, 0);
});
test('simultaneous votes, lost acknowledgements and stale host actions count once', async (t) => {
  const { post, create } = roomFixture(t);
  const h = await create('R336');
  const users = Array.from({ length: R.capacity }, () => anonymous(h));
  await Promise.all(users.map((person) => post({ ...person, op: 'join' })));
  assert.equal((await post({ ...anonymous(h), op: 'join' })).error, 'full');
  assert.equal((await post({ ...users[0], op: 'join' })).status, 200);
  await Promise.all(
    users.flatMap((person, i) =>
      [0, 1].map(() => post({ ...person, op: 'vote', stage: 0, choice: i % 3 }))
    )
  );
  const before = await post({ ...h, op: 'observe' });
  assert.equal(before.joined, 100);
  assert.deepEqual(before.bins[0], [34, 33, 33]);
  const duplicate = await post({ ...users[0], op: 'vote', stage: 0, choice: 2 });
  assert.equal(duplicate.stale, true);
  assert.equal(duplicate.mine[0], 0);
  assert.equal(duplicate.bins, undefined);
  const [a, b] = await Promise.all([0, 1].map(() => post({ ...h, op: 'lock', stage: 0 })));
  assert.equal(a.stage, 1);
  assert.equal(b.stage, 1);
  assert.equal([a, b].filter((r) => r.stale).length, 1);
  const locked = await post({ ...users[0], op: 'sync' });
  assert.deepEqual(locked.bins, before.bins);
  assert(!JSON.stringify(locked).includes(users[1].secret));
  assert(!('members' in locked));
  await post({ ...h, op: 'again', stage: 1 });
  assert.equal((await post({ ...users[1], op: 'vote', stage: 0, choice: 1 })).mine[1], null);
  await Promise.all(
    users.slice(0, 6).map((person) => post({ ...person, op: 'vote', stage: 2, choice: 1 }))
  );
  const after = await post({ ...h, op: 'lock', stage: 2 });
  assert.deepEqual(after.bins[1], [0, 6, 0]);
  assert.deepEqual(after.pairs[0], { both: 6, changed: 4 });
  assert.equal((await post({ ...h, op: 'next', stage: 3 })).stage, 4);
});
test('five steps with late entry and reveal, close deletes ballots, expiry stops reads', async (t) => {
  const { post, create, local, start } = roomFixture(t);
  const h = await create('W007'),
    early = anonymous(h),
    late = anonymous(h);
  const read = () => local.prepare('SELECT COUNT(*) n FROM live_rooms').get().n;
  await post({ ...early, op: 'join' });
  for (let i = 0; i < 5; i++) {
    const stage = i * 4;
    if (i === 2) await post({ ...late, op: 'join' });
    assert.equal((await post({ ...early, op: 'vote', stage, choice: 1 })).mine[stage / 2], 1);
    if (i >= 2) await post({ ...late, op: 'vote', stage, choice: 0 });
    await post({ ...h, op: 'lock', stage });
    const next = await post({ ...h, op: i === 4 ? 'reveal' : 'next', stage: stage + 1 });
    assert.equal(next.stage, stage + 4);
  }
  assert.equal((await post({ ...anonymous(h), op: 'join' })).error, 'finished');
  const end = await post({ ...late, op: 'sync' });
  assert.equal(end.stage, 20);
  assert.deepEqual(end.mine, [null, null, null, null, 0, null, 0, null, 0, null]);
  assert.deepEqual(end.bins[0], [0, 1, 0]);
  assert.deepEqual(end.bins[8], [1, 1, 0]);
  assert.equal((await post({ ...h, op: 'end', stage: 20 })).ended, true);
  assert.equal(read(), 0);
  assert.equal((await post({ ...late, op: 'join' })).error, 'missing');
  const other = await create();
  const later = anonymous(other);
  await post({ ...later, op: 'join' });
  assert.equal(
    (await post({ ...later, op: 'vote', choice: 1, stage: 0 }, start + R.ttl)).ended,
    true
  );
  assert.equal(read(), 0);
  await create();
  assert.equal(
    (await post({ op: 'create', key: 'D001', secret: R.random(24) }, start + R.ttl)).status,
    200
  );
  assert.equal(read(), 1);
});

test('cloud scans get one self-contained player with a fresh script nonce and no room writes', async () => {
  const { default: worker } = await import(
    'data:text/javascript;base64,' + Buffer.from(bundle()).toString('base64')
  );
  const get = (path, method = 'GET') => worker.fetch(new Request(base + path, { method }), {});
  const first = await get('/?lang=zh');
  const page = await first.text();
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('cache-control'), 'no-store');
  const nonce = page.match(/<script nonce="([0-9a-f]+)">/)[1];
  assert(first.headers.get('content-security-policy').includes(`'nonce-${nonce}'`));
  assert(page.includes('<meta name="rd-server" content="cloud">'));
  assert(!page.includes('script src=') && !page.includes('rel="stylesheet"'));
  assert(!page.includes('__RD_SCRIPT_NONCE__'));
  assert(!(await (await get('/index.html')).text()).includes(nonce));
  assert.equal(await (await get('/', 'HEAD')).text(), '');
  assert.equal((await get('/unknown')).status, 404);
});

test('cloud paper rooms disclose one approved frame, keep the key private and delete the quiz on end', async (t) => {
  const { post, start, local } = roomFixture(t);
  const deck = G.draft(G.evidence(S.fromText(G.examples.zh), 'zh'), 'zh');
  const { access, frames } = await P.pack(deck, true);
  const owner = { key: 'PAPER', secret: R.random(24) };
  const input = { ...owner, op: 'create', frames };
  const create = (payload) => post(payload, start, base, '/api/paper');
  assert.equal((await create({ ...input, frames: frames.slice(0, 5) })).status, 400);
  assert.equal((await create({ ...input, fullText: 'not allowed' })).status, 400);
  assert.equal((await create({ ...input, key: 'B001' })).status, 400);
  assert.equal((await post(input)).status, 400);
  const first = await create(input);
  const host = { ...owner, room: first.room };
  const phone = anonymous(host);
  assert.equal(first.frame, frames[0]);
  assert.equal((await create(input)).room, host.room);
  const stored = JSON.stringify(local.prepare('SELECT * FROM live_rooms').all());
  assert(
    !stored.includes(access) && !stored.includes(deck.title) && !stored.includes(owner.secret)
  );
  const joined = await post({ ...phone, op: 'join' });
  assert.equal(joined.frame, frames[0]);
  assert.equal((await post({ ...phone, op: 'sync', seen: 0 })).frame, undefined);
  assert.equal((await post({ ...phone, op: 'sync', seen: 5 })).frame, frames[0]);
  assert.equal((await post({ ...phone, op: 'observe' })).status, 404);
  assert.equal((await post({ ...phone, op: 'sync', stage: 20 })).frame, frames[0]);
  for (let i = 0; i < 5; i++) {
    const locked = await post({ ...host, op: 'lock', stage: i * 4 });
    assert.equal(locked.frame, frames[i]);
    assert(!JSON.stringify(locked).includes(frames[5]));
    const next = await post({
      ...host,
      op: i === 4 ? 'reveal' : 'next',
      stage: i * 4 + 1,
      seen: i,
    });
    assert.equal(next.frame, frames[i + 1]);
    const sync = await post({ ...phone, op: 'sync', seen: i });
    assert.equal(sync.frame, frames[i + 1]);
  }
  const review = await post({ ...phone, op: 'sync' });
  assert.deepEqual((await P.unpack(review.frame, 5, access, true)).steps, P.clean(deck).steps);
  assert.equal((await post({ ...host, op: 'end', stage: 20 })).ended, true);
  assert.equal(local.prepare('SELECT count(*) n FROM live_rooms').get().n, 0);
  assert.equal((await post({ ...phone, op: 'join' })).status, 404);
});
