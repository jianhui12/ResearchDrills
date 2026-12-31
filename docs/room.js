// Shared transitions, vote accounting and projections for all three transports.
(function (scope) {
  'use strict';
  const ttl = 2 * 60 * 60 * 1000;
  const capacity = 100;
  const hex = (value, n) =>
    typeof value === 'string' && value.length === n && /^[a-f0-9]+$/.test(value);
  const validRoom = (value) => hex(value, 32);
  const validMember = (value) => hex(value, 48);
  const validKey = (key) =>
    key === 'PAPER' ||
    (typeof key === 'string' &&
      /^[MRBDSW]\d{3}$/.test(key) &&
      +key.slice(1) > 0 &&
      +key.slice(1) <= 336);
  // A paper is created once. Only a packet for the server's current step
  // may be returned, even if a client claims to have seen another step.
  const validPackets = (input) => {
    if (
      'seen' in input &&
      (input.key !== 'PAPER' || !Number.isInteger(input.seen) || input.seen < 0 || input.seen > 5)
    )
      return false;
    if (input.key !== 'PAPER' || input.op !== 'create') return !('frames' in input);
    const { frames } = input;
    return (
      !('seen' in input) &&
      Array.isArray(frames) &&
      frames.length === 6 &&
      frames.every(
        (f, i) =>
          typeof f === 'string' &&
          f.length >= 72 &&
          f.length <= (i === 5 ? 46080 : 8192) &&
          /^[A-Za-z0-9_-]+$/.test(f)
      )
    );
  };
  const random = (bytes = 16) =>
    Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (n) =>
      n.toString(16).padStart(2, '0')
    ).join('');
  // Step i uses stages 4i (vote), 4i+1 (locked), and optionally 4i+2
  // (revote), 4i+3 (locked). Stage 20 is the final debrief.
  function position(stage) {
    const slot = Math.min(9, Math.floor(stage / 2));
    return {
      slot,
      step: Math.floor(slot / 2),
      second: slot % 2 === 1,
      locked: stage % 2 === 1,
      done: stage === 20,
    };
  }
  const pick = (value) => Number.isInteger(value) && value >= 0 && value <= 2;
  const validBallot = (a) =>
    Array.isArray(a) && a.length === 10 && a.every((x) => x === null || pick(x));
  const count = (row) => row.reduce((a, b) => a + b, 0);
  const validStage = (x) => Number.isInteger(x) && x >= 0 && x <= 20;
  const validRepeats = (x) => Number.isInteger(x) && x >= 0 && x <= 31;
  const validBins = (bins) =>
    Array.isArray(bins) &&
    bins.length === 10 &&
    bins.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 3 &&
        row.every((n) => Number.isInteger(n) && n >= 0) &&
        count(row) <= capacity
    );
  const validPairs = (pairs) =>
    Array.isArray(pairs) &&
    pairs.length === 5 &&
    pairs.every(
      (p) =>
        p &&
        Number.isInteger(p.both) &&
        Number.isInteger(p.changed) &&
        p.changed >= 0 &&
        p.changed <= p.both &&
        p.both <= capacity
    );
  function validView(d, room, key, host) {
    if (
      !d ||
      d.room !== room ||
      d.key !== key ||
      !validStage(d.stage) ||
      !validRepeats(d.repeats) ||
      !Number.isSafeInteger(d.expires)
    )
      return false;
    const { locked, done } = position(d.stage);
    if (host || locked || done) {
      if (!validBins(d.bins) || !validPairs(d.pairs)) return false;
    }
    return host
      ? Number.isInteger(d.joined) && d.joined >= 0 && d.joined <= capacity
      : validBallot(d.mine);
  }
  function create(key, now = Date.now()) {
    if (!validKey(key)) throw Error('key');
    return { room: random(), key, stage: 0, repeats: 0, expires: now + ttl, members: new Map() };
  }
  function serialize(state) {
    return JSON.stringify({ ...state, members: [...state.members] });
  }
  function restore(json, key, now = Date.now()) {
    const d = JSON.parse(json);
    if (
      !d ||
      !validRoom(d.room) ||
      d.key !== key ||
      !validKey(key) ||
      !validStage(d.stage) ||
      !validRepeats(d.repeats) ||
      !Number.isSafeInteger(d.expires) ||
      d.expires <= now ||
      !Array.isArray(d.members) ||
      d.members.length > capacity ||
      !d.members.every(
        (entry) => Array.isArray(entry) && validMember(entry[0]) && validBallot(entry[1])
      )
    )
      throw Error('invalid session');
    return {
      room: d.room,
      key,
      stage: d.stage,
      repeats: d.repeats,
      expires: d.expires,
      members: new Map(d.members),
    };
  }
  function totals(state) {
    const bins = Array.from({ length: 10 }, () => [0, 0, 0]);
    const pairs = Array.from({ length: 5 }, () => ({ both: 0, changed: 0 }));
    for (const choices of state.members.values()) {
      choices.forEach((answer, i) => {
        if (answer === null) return;
        bins[i][answer]++;
        if (i % 2 && choices[i - 1] !== null) {
          const pair = pairs[(i - 1) / 2];
          pair.both++;
          if (answer !== choices[i - 1]) pair.changed++;
        }
      });
    }
    return { bins, pairs };
  }
  function base({ room, key, stage, repeats, expires }) {
    return { room, key, stage, repeats, expires };
  }
  function hostView(state) {
    return { ...base(state), joined: state.members.size, ...totals(state) };
  }
  function guestView(state, id) {
    const ballot = state.members.get(id);
    if (!ballot) return { error: 'missing' };
    const { done, locked } = position(state.stage);
    return { ...base(state), mine: [...ballot], ...(done || locked ? totals(state) : {}) };
  }
  // This is the only command surface exposed to participant connections.
  function respond(state, id, message, now = Date.now()) {
    if (state.expires <= now) return { error: 'expired' };
    if (!validMember(id) || !message || !['join', 'sync', 'vote'].includes(message.op))
      return { error: 'invalid' };
    if (!state.members.has(id)) {
      if (message.op !== 'join') return { error: 'missing' };
      if (state.stage === 20) return { error: 'finished' };
      if (state.members.size >= capacity) return { error: 'full' };
      state.members.set(id, Array(10).fill(null));
    }
    if (message.op === 'vote') {
      const { slot, locked, done } = position(state.stage);
      const ballot = state.members.get(id);
      if (!pick(message.choice) || !validStage(message.stage)) return { error: 'invalid' };
      if (state.stage === message.stage && !locked && !done && ballot[slot] === null) {
        ballot[slot] = message.choice;
      }
      const data = guestView(state, id);
      if (data.mine[Math.floor(message.stage / 2)] !== message.choice) data.stale = true;
      return data;
    }
    return guestView(state, id);
  }
  function control(state, op, stage, now = Date.now()) {
    if (state.expires <= now) return { error: 'expired' };
    if (state.stage !== stage) return { ...hostView(state), stale: true };
    if (op === 'end') {
      state.expires = 0;
      state.members.clear();
      return { ended: true };
    }
    const { step, second, locked, done } = position(stage);
    if (done) return { error: 'invalid' };
    if (op === 'lock' && !locked) state.stage++;
    else if (op === 'again' && locked && !second) {
      state.repeats |= 1 << step;
      state.stage++;
    } else if (op === 'next' && locked && step < 4) state.stage = 4 * (step + 1);
    else if (op === 'reveal' && locked && step === 4) state.stage = 20;
    else return { error: 'invalid' };
    return hostView(state);
  }
  const api = {
    ttl,
    capacity,
    validRoom,
    validMember,
    validKey,
    validPackets,
    validView,
    random,
    position,
    count,
    create,
    serialize,
    restore,
    hostView,
    guestView,
    respond,
    control,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else scope.DrillRoom = api;
})(globalThis);
