import R from '../docs/room.js';

// D1 owns the current stage. Every mutation includes its authorization and
// preconditions in the same SQL statement, independent of client retries.
const maxRooms = 256;
const hostActions = ['observe', 'lock', 'again', 'next', 'reveal', 'end'];
const guestActions = ['join', 'sync', 'vote'];
const encode = new TextEncoder();
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};
const json = (data, status = 200) => Response.json(data, { status, headers });
const problem = (code, status = 400) => json({ error: code }, status);
const stageOK = (stage) => Number.isInteger(stage) && stage >= 0 && stage <= 20;
const ballot = (picks) => Array.from({ length: 10 }, (_, n) => picks['v' + n] ?? null);
const toMembers = (raw) =>
  new Map(Object.entries(JSON.parse(raw)).map(([id, row]) => [id, ballot(row)]));
async function hash(text) {
  const buffer = await crypto.subtle.digest('SHA-256', encode.encode(text));
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function body(req, maxBytes) {
  if (
    req.headers.get('Content-Type')?.split(';')[0] !== 'application/json' ||
    Number(req.headers.get('Content-Length')) > maxBytes ||
    !req.body
  )
    return null;
  const reader = req.body.getReader();
  const declared = Number(req.headers.get('Content-Length'));
  const buffer = new Uint8Array(declared > 0 ? declared : maxBytes);
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > buffer.length) {
        await reader.cancel();
        return null;
      }
      buffer.set(value, offset);
      offset += value.length;
    }
    return JSON.parse(new TextDecoder().decode(buffer.subarray(0, offset)));
  } catch {
    return null;
  }
}

async function live(db, input, now) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).some(
      (k) => !['op', 'key', 'room', 'secret', 'stage', 'choice', 'frames', 'seen'].includes(k)
    )
  )
    return problem('invalid');
  const { op, key, secret, room, stage, choice } = input;
  if (!R.validKey(key) || !R.validMember(secret) || !R.validPackets(input))
    return problem('invalid');
  const sql = (query, ...params) => db.prepare(query).bind(...params);
  // The index comes from the current server stage, never the client.
  // Suppress unchanged packets on repeat polls and late vote retries.
  const paper = key === 'PAPER';
  const common =
    'id,drill,stage,repeats,expires_at' +
    (paper
      ? ", CASE WHEN CAST(stage/4 AS INTEGER)<>? THEN json_extract(paper_frames,'$[' || CAST(stage/4 AS INTEGER) || ']') END AS frame"
      : '');
  const seen = paper ? [input.seen ?? -1] : [];
  const send = (row, data) => json(row.frame ? { ...data, frame: row.frame } : data);
  const project = (row) => ({
    room: row.id,
    key: row.drill,
    stage: row.stage,
    repeats: row.repeats,
    expires: row.expires_at,
  });
  if (op === 'create') {
    // An acknowledgement can get lost. Repeating the same host proof recovers
    // the same still-open room, without accepting client-supplied room IDs.
    if (room != null) return problem('invalid');
    const proof = await hash('host/' + secret);
    const batch = await db.batch([
      sql('DELETE FROM live_rooms WHERE expires_at<=?', now),
      sql(
        `INSERT OR IGNORE INTO live_rooms (id,host_hash,drill,expires_at,paper_frames)
        SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM live_rooms) < ?`,
        R.random(),
        proof,
        key,
        now + R.ttl,
        paper ? JSON.stringify(input.frames) : null,
        maxRooms
      ),
      sql(
        `SELECT ${common},ballots FROM live_rooms WHERE host_hash=? AND drill=?`,
        ...seen,
        proof,
        key
      ),
    ]);
    const row = batch[2].results[0];
    if (!row) return problem('busy', 429);
    return send(row, R.hostView({ ...project(row), members: toMembers(row.ballots) }));
  }
  const host = hostActions.includes(op);
  if (!R.validRoom(room) || (!host && !guestActions.includes(op))) return problem('invalid');
  const proof = await hash(host ? 'host/' + secret : 'member/' + room + '/' + secret);
  const id = 'm' + proof;
  const path = '$.' + id;
  const where = 'id=? AND drill=? AND expires_at>?' + (host ? ' AND host_hash=?' : '');
  const args = host ? [room, key, now, proof] : [room, key, now];
  const statements = [];
  if (op === 'join') {
    statements.push(
      sql(
        `UPDATE live_rooms SET
      ballots=json_set(ballots,?,json_object()), joined=joined+1
      WHERE ${where} AND stage<20 AND joined<? AND json_type(ballots,?) IS NULL`,
        path,
        ...args,
        R.capacity,
        path
      )
    );
  } else if (op === 'vote') {
    if (
      !stageOK(stage) ||
      stage === 20 ||
      stage % 2 !== 0 ||
      !Number.isInteger(choice) ||
      choice < 0 ||
      choice > 2
    )
      return problem('invalid');
    const field = path + '.v' + stage / 2;
    statements.push(
      sql(
        `UPDATE live_rooms SET ballots=json_set(ballots,?,CAST(? AS INTEGER))
      WHERE ${where} AND stage=? AND json_type(ballots,?)='object'
      AND json_type(ballots,?) IS NULL`,
        field,
        choice,
        ...args,
        stage,
        path,
        field
      )
    );
  } else if (host && op !== 'observe') {
    if (!stageOK(stage)) return problem('invalid');
    if (op === 'end') {
      statements.push(sql(`DELETE FROM live_rooms WHERE ${where} AND stage=?`, ...args, stage));
    } else {
      // Reuse the same transition table as the direct and local editions.
      // The compare-and-set guards against double-clicks and old host tabs.
      const transition = R.control(
        { room, key, stage, repeats: 0, expires: now + R.ttl, members: new Map() },
        op,
        stage,
        now
      );
      if (transition.error) return problem('invalid');
      statements.push(
        sql(
          `UPDATE live_rooms SET stage=?,repeats=(repeats | ?)
        WHERE ${where} AND stage=?`,
          transition.stage,
          transition.repeats,
          ...args,
          stage
        )
      );
    }
  }
  // A phone never receives other ballots. During an open poll, even the
  // database projection for phones contains only the requesting browser's row.
  statements.push(
    host
      ? sql(`SELECT ${common},ballots FROM live_rooms WHERE ${where}`, ...seen, ...args)
      : sql(
          `SELECT ${common},json_extract(ballots,?) AS mine,
    CASE WHEN stage%2=1 OR stage=20 THEN ballots ELSE NULL END AS ballots
    FROM live_rooms WHERE ${where}`,
          ...seen,
          path,
          ...args
        )
  );
  const results = await db.batch(statements);
  const row = results[results.length - 1].results[0];
  if (!row) {
    if (op === 'end' && results[0].meta.changes) return json({ ended: true });
    // Expiry is enforced on every read and write even when the room is idle.
    await sql('DELETE FROM live_rooms WHERE id=? AND expires_at<=?', room, now).run();
    if (op === 'sync' || op === 'vote') return json({ ended: true });
    return problem('missing', 404);
  }
  const state = project(row);
  if (host) {
    const data = R.hostView({ ...state, members: toMembers(row.ballots) });
    if (op !== 'observe' && !results[0].meta.changes) data.stale = true;
    return send(row, data);
  }
  if (row.mine == null) {
    if (op === 'join' && row.stage === 20) return problem('finished', 410);
    if (op === 'join') return problem('full', 409);
    return problem('missing', 404);
  }
  const members = row.ballots
    ? toMembers(row.ballots)
    : new Map([[id, ballot(JSON.parse(row.mine))]]);
  const data = R.guestView({ ...state, members }, id);
  if (op === 'vote' && data.mine[stage / 2] !== choice) data.stale = true;
  return send(row, data);
}

async function handle(request, env, page, now = Date.now(), pdfFiles) {
  const url = new URL(request.url);
  const isPaperCreation = url.pathname === '/api/paper';
  if (isPaperCreation || url.pathname === '/api/live') {
    if (request.method !== 'POST') return problem('method', 405);
    const origin = request.headers.get('Origin');
    if ((origin && origin !== url.origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site')
      return problem('origin', 403);
    try {
      const input = await body(request, isPaperCreation ? 96 * 1024 : 1024);
      if (isPaperCreation !== (input?.key === 'PAPER' && input.op === 'create'))
        return problem('invalid');
      return await live(env.DB, input, now);
    } catch {
      // Never put request bodies, credentials or votes in logs or errors.
      return problem('unavailable', 503);
    }
  }
  if (!['GET', 'HEAD'].includes(request.method)) return problem('method', 405);
  if (url.pathname === '/api/health') return json({ service: 'ResearchDrills Live', version: 1 });
  if (pdfFiles && url.pathname.startsWith('/vendor/pdfjs/')) {
    const name = url.pathname.slice('/vendor/pdfjs/'.length);
    const cmap = name.match(/^cmaps\/([A-Za-z0-9_-]+\.bcmap)$/);
    const type = cmap ? 'application/octet-stream' : 'text/javascript; charset=utf-8';
    let asset;
    if (cmap && pdfFiles.maps[cmap[1]])
      asset = Uint8Array.from(atob(pdfFiles.maps[cmap[1]]), (c) => c.charCodeAt(0));
    else if (name === 'pdf.mjs' || name === 'pdf.worker.mjs') asset = pdfFiles[name];
    if (!asset) return problem('missing', 404);
    return new Response(request.method === 'HEAD' ? null : asset, {
      headers: { ...headers, 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' },
    });
  }
  if (!['/', '/index.html'].includes(url.pathname)) return problem('missing', 404);
  const nonce = R.random();
  const h = {
    ...headers,
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': `default-src 'self'; connect-src 'self' https://api.deepseek.com/chat/completions https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions http://127.0.0.1:17847/api/quiz; script-src 'self' 'nonce-${nonce}'; object-src 'none'; base-uri 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; form-action 'self'`,
    'Permissions-Policy': 'camera=(),microphone=(),geolocation=()',
  };
  const html =
    request.method === 'HEAD'
      ? null
      : page.replace('nonce="__RD_SCRIPT_NONCE__"', `nonce="${nonce}"`);
  return new Response(html, { headers: h });
}

export { handle };
