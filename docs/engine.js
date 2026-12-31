// Shared, deterministic drill rules. This file contains no browser or model calls.
(function (scope) {
  'use strict';
  const check = (pass, field) => {
    if (!pass) throw new Error(field);
  };
  const slug = (s) => typeof s === 'string' && /^[a-z][a-z0-9-]{0,55}$/.test(s);
  const string = (s, max = 500) => typeof s === 'string' && !!s.trim() && s.length <= max;
  const range = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
  const list = (xs, lo, hi) => Array.isArray(xs) && range(xs.length, lo, hi);
  const options = (xs) =>
    list(xs, 2, 6) && xs.every((x) => string(x, 220)) && new Set(xs).size === xs.length;
  const keys = (o, fields, path) => {
    check(o && typeof o === 'object' && !Array.isArray(o), path);
    const fieldsSet = new Set(fields.split(' '));
    check(
      Object.keys(o).every((k) => fieldsSet.has(k)),
      path + ' / unknown field'
    );
  };

  function validate(c) {
    keys(
      c,
      'id format lang kind title minutes budget unit intro context fact columns rows question beliefs experiments conclusions lesson forkIdea source',
      'drill'
    );
    check(c.format === 'researchdrills/v1', 'format');
    check(slug(c.id), 'id');
    check(['zh', 'en'].includes(c.lang), 'lang');
    check(['paper', 'replay', 'scenario', 'community'].includes(c.kind), 'kind');
    check(range(c.budget, 1, 10000), 'budget');
    check(range(c.minutes, 1, 180), 'minutes');
    for (const [k, max] of Object.entries({
      title: 100,
      unit: 24,
      intro: 250,
      context: 3000,
      fact: 1500,
      question: 500,
      lesson: 2400,
      forkIdea: 600,
    })) {
      check(string(c[k], max), k);
    }
    check(list(c.columns, 0, 6) && c.columns.every((s) => string(s, 100)), 'columns');
    check(
      list(c.rows, c.columns.length ? 1 : 0, c.columns.length ? 16 : 0) &&
        c.rows.every(
          (r) => list(r, c.columns.length, c.columns.length) && r.every((s) => string(s, 140))
        ),
      'rows'
    );
    check(options(c.beliefs), 'beliefs');
    check(list(c.experiments, 1, 12), 'experiments');
    const costs = new Map();
    c.experiments.forEach((e, i) => {
      const at = 'experiments[' + i + ']';
      keys(e, 'id title desc cost choices answer reading observation', at);
      check(slug(e.id) && !costs.has(e.id), at + '.id');
      check(range(e.cost, 0, c.budget), at + '.cost');
      check(options(e.choices) && range(e.answer, 0, e.choices.length - 1), at + '.choices/answer');
      check(
        string(e.title, 140) &&
          string(e.desc, 750) &&
          string(e.reading, 250) &&
          string(e.observation, 1800),
        at + '.text'
      );
      costs.set(e.id, e.cost);
    });
    check(list(c.conclusions, 2, 8), 'conclusions');
    let reachable = false;
    c.conclusions.forEach((a, i) => {
      const at = 'conclusions[' + i + ']';
      keys(a, 'text anyOf feedback', at);
      check(string(a.text, 600) && string(a.feedback, 1300), at + '.text');
      check(list(a.anyOf, 0, 30), at + '.anyOf');
      for (const route of a.anyOf) {
        check(
          list(route, 1, costs.size) &&
            new Set(route).size === route.length &&
            route.every((id) => costs.has(id)),
          at + '.evidence'
        );
        check(route.reduce((sum, id) => sum + costs.get(id), 0) <= c.budget, at + '.budget');
        reachable = true;
      }
    });
    check(reachable, 'conclusions / no reachable evidence');
    keys(c.source, 'label url', 'source');
    check(string(c.source.label, 600), 'source.label');
    check(typeof c.source.url === 'string' && c.source.url.length <= 800, 'source.url');
    if (c.source.url) {
      const link = new URL(c.source.url);
      check(link.protocol === 'https:' && !link.username && !link.password, 'source.url (https)');
    }
    return c;
  }

  const lookup = (c, id) => c.experiments.find((e) => e.id === id);
  const used = (run, id) => run.trials.some((t) => t.id === id);
  const remaining = (c, run) => c.budget - run.trials.reduce((n, t) => n + lookup(c, t.id).cost, 0);
  const open = (c, r) => c.experiments.filter((e) => !used(r, e.id) && e.cost <= remaining(c, r));
  function start(c, belief, reason = '') {
    check(range(belief, 0, c.beliefs.length - 1), 'belief');
    check(typeof reason === 'string' && reason.length <= 1200, 'reason');
    return { caseId: c.id, belief, reason, trials: [], phase: 'choose' };
  }
  function reveal(c, run, id, pred, why = '') {
    check(run.caseId === c.id && run.phase === 'choose', 'phase');
    const ex = lookup(c, id);
    check(ex && !used(run, id), 'experiment');
    check(ex.cost <= remaining(c, run), 'budget');
    check(range(pred, 0, ex.choices.length - 1), 'forecast');
    check(typeof why === 'string' && why.length <= 1200, 'why');
    return { ...run, trials: [...run.trials, { id, pred, why }], phase: 'observe' };
  }
  function advance(c, run, phase) {
    check(
      run.caseId === c.id &&
        run.trials.length > 0 &&
        ['choose', 'decide', 'observe'].includes(run.phase),
      'phase'
    );
    check(phase === 'decide' || (phase === 'choose' && open(c, run).length), 'phase');
    return { ...run, phase };
  }
  function finish(c, run, choice, comment = '') {
    check(run.caseId === c.id && run.phase === 'decide' && run.trials.length > 0, 'phase');
    check(range(choice, 0, c.conclusions.length - 1), 'conclusion');
    check(typeof comment === 'string' && comment.length <= 1200, 'comment');
    return { ...run, phase: 'done', choice, comment };
  }
  function grade(c, run) {
    check(run.caseId === c.id && run.phase === 'done', 'phase');
    const ans = c.conclusions[run.choice];
    const matches = ans.anyOf.find((set) => set.every((id) => used(run, id)));
    const hits = run.trials.filter((t) => lookup(c, t.id).answer === t.pred).length;
    return {
      status: matches ? 'supported' : ans.anyOf.length ? 'missing' : 'overreach',
      hits,
      evidence: matches || [],
      routes: ans.anyOf,
      left: remaining(c, run),
    };
  }
  function rewind(c, run, index, parent) {
    check(run.phase === 'done' && run.caseId === c.id, 'phase');
    check(range(index, 0, run.trials.length - 1) && slug(parent), 'checkpoint');
    // A counterfactual route starts before the chosen observation.
    return restore(c, { ...run, phase: 'choose', trials: run.trials.slice(0, index), parent });
  }
  function restore(c, record) {
    // Rebuild from actions so a corrupt save can never create extra credit.
    check(record && record.caseId === c.id && list(record.trials, 0, c.experiments.length), 'record');
    let r = start(c, record.belief, record.reason);
    for (const t of record.trials) {
      if (r.phase === 'observe') r = advance(c, r, 'choose');
      r = reveal(c, r, t.id, t.pred, t.why);
    }
    if (record.phase === 'done') r = finish(c, advance(c, r, 'decide'), record.choice, record.comment);
    else if (record.phase !== r.phase) r = advance(c, r, record.phase);
    if (record.parent && slug(record.parent)) r.parent = record.parent;
    return r;
  }

  const api = {
    validate,
    start,
    reveal,
    advance,
    finish,
    grade,
    restore,
    rewind,
    lookup,
    remaining,
    open,
    used,
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else scope.DrillEngine = api;
})(globalThis);
