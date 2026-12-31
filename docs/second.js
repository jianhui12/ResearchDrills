// Pure Second Look rules. Key ordering is versioned by the published family codes.
// Keep the same material for a shared key regardless of time zone or language.
(function (scope) {
  'use strict';
  const codes = ['M', 'R', 'B', 'D', 'S', 'W'];
  const count = 336;
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  function parse(key) {
    if (typeof key !== 'string' || !/^[MRBDSW][0-9]{3}$/.test(key)) throw new Error('round key');
    const number = Number(key.slice(1));
    if (number < 1 || number > count) throw new Error('round number');
    return [key[0], number - 1];
  }
  const valid = (key) => {
    try {
      parse(key);
      return true;
    } catch {
      return false;
    }
  };
  const mod = (a, b) => ((a % b) + b) % b;
  function keyAt(code, index) {
    if (!codes.includes(code) || !Number.isSafeInteger(index)) throw new Error('round index');
    return code + String(mod(index, count) + 1).padStart(3, '0');
  }
  function today(date = new Date()) {
    const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    const day = Math.round((local - Date.UTC(2026, 11, 31)) / 86400000);
    return keyAt(codes[mod(day, codes.length)], Math.floor(day / codes.length));
  }
  function next(key, step = 1) {
    const [code, i] = parse(key);
    return keyAt(code, i + step);
  }
  // Unrank an ordered sample of 3 out of 8 without replacement.
  // 53 is coprime to 336. Consecutive days in a family change the starting facts.
  function order(key) {
    const [, i] = parse(key);
    const n = (i * 53) % count,
      pool = Array.from({ length: 8 }, (_, j) => j);
    return [Math.floor(n / 42), Math.floor((n % 42) / 6), n % 6].map((pos) => pool.splice(pos, 1)[0]);
  }
  const perms = [
    [0, 1, 2],
    [1, 2, 0],
    [2, 0, 1],
    [0, 2, 1],
    [1, 0, 2],
    [2, 1, 0],
  ];
  function arrange(screen, rotation) {
    const indices = perms[rotation % 6];
    return {
      ...screen,
      options: indices.map((i) => screen.options[i]),
      answer: indices.indexOf(screen.answer),
      ...(screen.feedback ? { feedback: indices.map((i) => screen.feedback[i]) } : {}),
    };
  }
  function deck(bank, key, lang) {
    const [code, i] = parse(key);
    const c = bank[code][lang];
    const decisions = order(key).map((j) =>
      arrange(
        {
          context: c.setup,
          question: c.question,
          options: c.options,
          ...c.states[j],
        },
        i
      )
    );
    const start = (i % 2) * 2;
    const probes = c.probes
      .slice(start, start + 2)
      .map((q, n) => arrange(q, n === 0 ? Math.floor(i / 4) + i * 3 : Math.floor(i / 9) + i * 5));
    return {
      key,
      code,
      lang,
      title: c.title,
      topic: c.topic,
      teaser: c.teaser,
      steps: [...decisions, ...probes],
      lesson: c.lesson,
      discussion: c.discussion,
    };
  }
  function publicStep(s) {
    const { context, caption, columns, rows, question, options } = s;
    return { context, ...(caption ? { caption, columns, rows } : {}), question, options };
  }
  function publicDeck(d) {
    const { key, lang, title } = d;
    return { key, lang, title, steps: d.steps.map(publicStep) };
  }
  function checkPicks(answers, complete = true) {
    if (
      !Array.isArray(answers) ||
      answers.length > 5 ||
      (complete && answers.length !== 5) ||
      !Array.from(answers).every((x) => [0, 1, 2].includes(x))
    )
      throw new Error('answers');
  }
  function grade(d, answers) {
    checkPicks(answers);
    const target = d.steps.map((q) => q.answer);
    const hits = target.map((x, i) => answers[i] === x);
    const decisions = hits.slice(0, 3).filter(Boolean).length;
    const changes = [1, 2].map((i) => {
      const expected = target[0] !== target[i],
        changed = answers[0] !== answers[i];
      const label = !hits[0]
        ? hits[i]
          ? 'recover'
          : 'review'
        : hits[i]
          ? changed
            ? 'switch'
            : 'hold'
          : expected
            ? changed
              ? 'other'
              : 'miss'
            : 'flip';
      return { expected, changed, label };
    });
    return { hits, decisions, design: hits[3], prediction: hits[4], changes };
  }
  // A ballot is a compact transcription of five choices with a random slip ID.
  // The final character catches common typos. A code is not proof of identity.
  function seal(s) {
    let sum = 0;
    for (let i = 0; i < s.length; i++) sum = (sum * 19 + s.charCodeAt(i)) % 32;
    return alphabet[sum];
  }
  function issue(key, answers, random = Math.random) {
    parse(key);
    checkPicks(answers);
    const slip = Array.from({ length: 5 }, () => alphabet[Math.floor(random() * 32)]).join('');
    const body = key + '-' + answers.map((x) => 'ABC'[x]).join('') + '-' + slip;
    return body + seal(body);
  }
  const format = /^[MRBDSW]\d{3}-[ABC]{5}-[2-9A-HJ-NP-Z]{6}$/;
  function ballot(key, str) {
    if (
      typeof str !== 'string' ||
      !valid(key) ||
      !format.test(str) ||
      !str.startsWith(key + '-') ||
      seal(str.slice(0, -1)) !== str.slice(-1)
    )
      throw new Error('invalid ballot');
    return str
      .slice(5, 10)
      .split('')
      .map((x) => 'ABC'.indexOf(x));
  }
  function collect(key, prior, raw) {
    parse(key);
    const saved = new Set(prior);
    const counts = { added: 0, duplicate: 0, other: 0, invalid: 0 };
    // Ignore names and surrounding messages. Only codes can be persisted.
    const parts = raw
      .toUpperCase()
      .split(/[^A-Z0-9-]+/)
      .filter(Boolean);
    for (const code of parts) {
      if (!code.includes('-') && !/^[MRBDSW]\d{3}/.test(code)) continue;
      const task = code.slice(0, 4);
      try {
        ballot(task, code);
      } catch {
        counts.invalid++;
        continue;
      }
      if (task !== key) {
        counts.other++;
        continue;
      }
      if (saved.has(code)) {
        counts.duplicate++;
        continue;
      }
      saved.add(code);
      counts.added++;
    }
    if (saved.size > 500) throw new Error('ballot limit');
    if (!Object.values(counts).some(Boolean)) counts.invalid = 1;
    return { codes: [...saved], ...counts };
  }
  function tally(key, entries) {
    const counts = Array.from({ length: 5 }, () => [0, 0, 0]);
    for (const b of new Set(entries)) ballot(key, b).forEach((vote, i) => counts[i][vote]++);
    return counts;
  }
  const api = {
    codes,
    count,
    valid,
    today,
    next,
    keyAt,
    order,
    deck,
    grade,
    checkPicks,
    publicStep,
    publicDeck,
    issue,
    ballot,
    collect,
    tally,
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else scope.SecondLook = api;
})(globalThis);
