// Small shared view and persistence helpers. No analytics or external requests.
const RD = (() => {
  'use strict';
  const repo = 'https://github.com/jianhui12/ResearchDrills';
  const storeKey = 'researchdrills:v1';
  const E = window.DrillEngine;
  const db = { lang: '', active: {}, past: [], forks: [], custom: [], draft: null };
  const v = { modal: '', filter: 'all' };
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const read = (k) => (own(db.active, k) ? db.active[k] : null);
  const uid = (prefix = 'r') =>
    prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  let local = true;
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey) || 'null');
    if (saved && saved.version === 1) {
      for (const c of saved.custom || []) {
        try {
          db.custom.push(E.validate(c));
        } catch {
          /* Ignore only the broken import. */
        }
      }
      db.lang = saved.lang;
      db.forks = (saved.forks || []).filter(
        (f) => f && typeof f.id === 'string' && typeof f.test === 'string'
      );
      db.draft = saved.draft || null;
      const all = [...db.custom, ...window.DRILLS.zh];
      for (const c of all) {
        if (saved.active?.[c.id]) {
          try {
            const r = E.restore(c, saved.active[c.id]);
            if (r.phase !== 'done') db.active[c.id] = r;
          } catch {}
        }
      }
      for (const item of saved.past || []) {
        const c = all.find((d) => d.id === item?.run?.caseId);
        if (!c) continue;
        try {
          const run = E.restore(c, item.run);
          if (run.phase === 'done') db.past.push({ run, id: item.id, date: item.date });
        } catch {}
      }
    }
  } catch {
    local = false;
  }
  const param = new URLSearchParams(location.search).get('lang');
  db.lang = ['zh', 'en'].includes(param)
    ? param
    : ['zh', 'en'].includes(db.lang)
      ? db.lang
      : navigator.language?.startsWith('zh')
        ? 'zh'
        : 'en';
  const t = (zh, en) => (db.lang === 'zh' ? zh : en);
  const h = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (a) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[a]
    );
  const card = (id) =>
    window.DRILLS[db.lang].find((c) => c.id === id) || db.custom.find((c) => c.id === id);
  const kind = (c) =>
    ({
      paper: t('论文复盘', 'Paper replay'),
      replay: t('可复跑实验', 'Reproducible'),
      scenario: t('模拟案例', 'Simulation'),
      community: t('自制挑战', 'Custom drill'),
    })[c.kind];
  const date = (n) =>
    new Intl.DateTimeFormat(t('zh-CN', 'en'), {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(n));
  let timer;
  function notify(msg) {
    const el = document.getElementById('notice');
    const layer = document.querySelector('dialog[open]') || document.body;
    if (el.parentNode !== layer) layer.append(el);
    clearTimeout(timer);
    el.textContent = msg;
    el.className = 'on';
    timer = setTimeout(() => (el.className = ''), 3400);
  }
  function save() {
    try {
      localStorage.setItem(storeKey, JSON.stringify({ version: 1, ...db }));
      local = true;
    } catch {
      local = false;
      notify(
        t(
          '无法写入浏览器，请及时导出记录。',
          'Browser storage unavailable. Export your work before leaving.'
        )
      );
    }
  }
  const icons = {
    screen:
      '<rect x="2" y="3.5" width="20" height="14" rx="2"/><path d="M8 21h8m-4-3v3M7 13l3-4 3 2 4-4"/>',
    calendar:
      '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 3v4m10-4v4M8 15l3 3 5-5"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5"/>',
    expand: '<path d="M9 3H3v6M15 3h6v6M9 21H3v-6m12 6h6v-6"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    left: '<path d="M20 12H4m6 6-6-6 6-6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    ext: '<path d="M6 18 18 6M7 6h11v11"/>',
    library:
      '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    book: '<path d="M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14"/>',
    note: '<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M10 3v18M3 7h4m-4 5h4m-4 5h4m6-9h4m-4 4h3"/>',
    pencil: '<path d="M12 20h9M4 16 16 4q2-2 4 0t0 4L8 20l-5 1Z M14 6l4 4"/>',
    plus: '<path d="M12 4v16M4 12h16"/>',
    time: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    flask: '<path d="M9 3h6m-5 0v7l-6 9a1.5 1.5 0 0 0 1.5 2h13a1.5 1.5 0 0 0 1.5-2l-6-9V3M7.5 14.5h9"/>',
    branch:
      '<path d="M6 5v11m0-4c10 0 12-1 12-6"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="4" r="2.5"/>',
    code: '<path d="M8 6 2 12l6 6M16 6l6 6-6 6M14 3l-4 18"/>',
    globe:
      '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.5" ry="9.5"/><path d="M3 12h18"/>',
    github:
      '<path stroke="none" fill="currentColor" d="M12 1.4a10.8 10.8 0 0 0-3.42 21.05c.54.1.74-.23.74-.52v-2c-3 .65-3.64-1.28-3.64-1.28-.5-1.25-1.2-1.58-1.2-1.58-.98-.67.08-.66.08-.66 1.08.08 1.65 1.11 1.65 1.11.96 1.65 2.52 1.17 3.15.9.09-.7.37-1.18.69-1.45-2.4-.27-4.92-1.2-4.92-5.34 0-1.18.42-2.14 1.12-2.9-.11-.27-.48-1.37.11-2.86 0 0 .91-.29 2.97 1.11a10.3 10.3 0 0 1 5.41 0c2.06-1.4 2.97-1.11 2.97-1.11.6 1.49.22 2.59.11 2.86.7.76 1.12 1.72 1.12 2.9 0 4.15-2.53 5.06-4.94 5.33.39.34.73.99.73 2v2.97c0 .29.2.63.75.52A10.8 10.8 0 0 0 12 1.4Z"/>',
    spark: '<path d="M10 4q0 8-8 8 8 0 8 8 0-8 8-8-8 0-8-8ZM19 2v6m-3-3h6m-2 12v4m-2-2h4"/>',
    download: '<path d="M4 16v3q0 1 2 1h12q2 0 2-1v-3M12 3v12m-5-5 5 5 5-5"/>',
    upload: '<path d="M4 16v3q0 1 2 1h12q2 0 2-1v-3M12 15V3M7 8l5-5 5 5"/>',
    x: '<path d="M5 5l14 14M5 19 19 5"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.8 2.4Q12 12.4 12 14m0 3h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V4q0-1-2-1H5q-2 0-2 2v8q0 2 2 2"/>',
    play: '<path d="M6 4.8q0-2 2-.8l12 7q1.8 1 0 2L8 20q-2 1-2-1Z" fill="currentColor" stroke="none"/>',
    reset: '<path d="M4 5v6h6M4 11a8 8 0 1 1 .8 5"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
    trash: '<path d="M3 6h18M9 3h6M6 6l1 15h10l1-15m-8 4v7m4-7v7"/>',
    eye: '<path d="M2 12Q12-4 22 12 12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    target:
      '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  };
  const ic = (id, n = 18) =>
    `<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[id] || ''}</svg>`;
  const logo = `<svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#563aec"/><path d="M7 20 20 13 33 20 20 27Z" fill="white"/><path d="M7 27 20 34 33 27" fill="none" stroke="#cefb71" stroke-width="3.3" stroke-linejoin="round"/><path d="M7 13 20 6 33 13" fill="none" stroke="white" stroke-width="3.3" stroke-linejoin="round"/></svg>`;
  const btn = (action, label, css = 'btn', key = '', extra = '') =>
    `<button type="button" class="${css}" data-do="${action}" data-key="${h(key)}" ${extra}>${label}</button>`;
  const link = (href, label, css = '') =>
    `<a href="${h(href)}" class="${css}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  const money = (c, n) => (n ? `${n} ${h(c.unit)}` : t('免费', 'Free'));
  const field = (name, label, value = '', attrs = '', area = false) =>
    `<label class="field"><span>${label}</span>${area ? `<textarea name="${name}" ${attrs}>${h(value)}</textarea>` : `<input name="${name}" value="${h(value)}" ${attrs}>`}</label>`;
  function download(name, content, type = 'text/plain') {
    const url = URL.createObjectURL(new Blob([content], { type: type + ';charset=utf-8' }));
    const a = document.createElement('a');
    a.download = name;
    a.href = url;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 8000);
  }
  async function copy(s) {
    try {
      await navigator.clipboard.writeText(s);
    } catch {
      const node = document.createElement('textarea');
      node.value = s;
      (document.querySelector('dialog[open]') || document.body).append(node);
      node.select();
      const ok = document.execCommand('copy');
      node.remove();
      if (!ok) {
        window.prompt(t('请手动复制', 'Copy this text'), s);
        return;
      }
    }
    notify(t('已复制到剪贴板', 'Copied to clipboard'));
  }
  function modal(title, body, extra = '') {
    const dlg = document.getElementById('dialog');
    const notice = document.getElementById('notice');
    if (dlg.contains(notice)) document.body.append(notice);
    dlg.className = extra;
    dlg.innerHTML = `<div class="modal-head"><h2 id="dialogTitle">${h(title)}</h2>${btn('close', ic('x', 20), 'icon-btn', '', `aria-label="${t('关闭', 'Close')}"`)}</div><div class="modal-body">${body}</div>`;
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  const close = () => document.getElementById('dialog').close();
  document.getElementById('dialog').addEventListener('close', () => {
    const notice = document.getElementById('notice');
    if (notice.parentNode === document.getElementById('dialog')) {
      notice.className = '';
      document.body.append(notice);
    }
  });
  const go = (hash) => {
    close();
    if (location.hash === '#' + hash) api.draw(true);
    else location.hash = hash;
  };
  const api = {
    db,
    v,
    t,
    h,
    ic,
    logo,
    btn,
    link,
    field,
    money,
    card,
    kind,
    read,
    date,
    save,
    notify,
    copy,
    download,
    modal,
    close,
    go,
    uid,
    E,
    repo,
    isLocal: () => local,
  };
  return api;
})();
