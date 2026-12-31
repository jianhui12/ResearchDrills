// Shared projector, QR and print helpers plus the legacy offline slip workflow.
(function () {
  'use strict';
  const S = window.SecondLook,
    L = RD.looks;
  const { db, h, t, ic, btn, logo, notify, modal, close, go, download } = RD;
  const guests = new Map(),
    rooms = new Map(),
    images = new Map();
  const guest = (key) => {
    if (!guests.has(key)) guests.set(key, { answers: [], slip: '' });
    return guests.get(key);
  };
  const resetGuest = (key) => guests.delete(key);
  const roomID = (key) => 'researchdrills:room:v1:' + key;
  function session(key) {
    if (!rooms.has(key)) {
      let slips = [];
      try {
        const saved = JSON.parse(sessionStorage.getItem(roomID(key)) || '[]');
        if (Array.isArray(saved) && saved.length <= 500)
          slips = S.collect(key, [], saved.join(' ')).codes;
      } catch {}
      rooms.set(key, { step: 0, slips, message: null });
    }
    return rooms.get(key);
  }
  function persist(key) {
    try {
      sessionStorage.setItem(roomID(key), JSON.stringify(session(key).slips));
    } catch {
      notify(
        t(
          '当前无法保存，刷新前请导出统计。',
          'Storage unavailable. Export totals before reloading.'
        )
      );
    }
  }
  function qr(key, url = L.link(key, 'join')) {
    if (images.has(url)) return images.get(url);
    const mat = window.qrcode(0, 'M');
    mat.addData(url, 'Byte');
    mat.make();
    const n = mat.getModuleCount(),
      patterns = [];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) if (mat.isDark(y, x)) patterns.push(`M${x} ${y}h1v1h-1Z`);
    }
    const svg = `<svg class="join-qr" viewBox="-4 -4 ${n + 8} ${n + 8}" width="${(n + 8) * 5}" height="${(n + 8) * 5}" role="img" aria-label="${t('扫码加入本题', 'Scan to join')}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect x="-4" y="-4" width="${n + 8}" height="${n + 8}" fill="white"/><path fill="#14132b" d="${patterns.join('')}"/></svg>`;
    if (images.size >= 8) images.delete(images.keys().next().value);
    images.set(url, svg);
    return svg;
  }
  function top(page) {
    const meet = page === 'meet';
    return `<header class="site-head"><div class="wrap bar meet-bar">
 <a class="brand" href="#home">${logo}ResearchDrills</a>
 <span class="meeting-pill">${meet ? t('组会投屏', 'Presenter') : t('组会答题', 'Group response')}</span>
 <div class="tools">${meet ? (RD.route()[1] === PaperPack.key ? '' : btn('sheet', ic('download', 16) + t('讲义', 'Handouts'), 'text-btn')) + (document.fullscreenEnabled ? btn('fullscreen', ic('expand', 18), 'icon-btn', '', `aria-label="${t('切换全屏', 'Toggle fullscreen')}"`) : '') : ''}
 ${btn('language', ic('globe', 17) + t('EN', '中文'), 'lang', '', `aria-label="${t('Switch to English', '切换至中文')}"`)}
 ${meet ? `<a class="text-btn minor" href="#looks" ${RD.live?.activeHost() ? 'data-do="liveEnd"' : ''}>${ic('x', 18)}${t('退出', 'Exit')}</a>` : ''}</div></div></header>`;
  }
  function receipt(key) {
    const g = guest(key);
    return `<div class="receipt panel">
 <div class="round-seal">${ic('check', 30)}</div>
 <div class="overline">${key} · 5 / 5</div>
 <h1>${t('请把答题码交给主持人', 'Give this code to your host')}</h1>
 <p>${t('复制后粘贴到组会聊天，或让主持人手动输入。当前尚未发送。', 'Copy it to the group chat or ask your host to type it in. Nothing has been sent.')}</p>
 <div class="ticket"><b>${g.slip}</b><span>${t('五步选择', 'Responses')} · ${g.answers.map((x) => 'ABC'[x]).join(' → ')}</span></div>
 ${btn('copySlip', ic('copy', 17) + t('复制答题码', 'Copy response code'), 'btn primary', key)}
 <p class="subtle">${t('答题码含题号、五个选择和随机编号。拿到码的人能读出你的选项。刷新前请先复制。', 'The code carries the round key, five readable choices and a random slip ID. Anyone with it can read the choices. Copy before refreshing.')}</p>
 ${btn('otherGuest', ic('reset', 16) + t('下一位使用此设备', 'Next person on this device'), 'text-btn minor', key)}</div>`;
  }
  function invitation(key) {
    return `<aside class="panel invite">
 <h2>${t('离线投屏', 'Offline slides')}</h2>
 <button class="qrZoom" type="button" data-do="qrLarge" data-key="${key}" aria-label="${t('放大二维码', 'Enlarge QR code')}">${qr(key)}</button>
 <b>${key}</b>
 ${btn('copyJoin', ic('copy', 16) + t('复制参与链接', 'Copy join link'), 'btn', key)}
 <p>${t('网络可用时，扫码独立完成五步后手动交码。', 'With internet access, scan to play independently and share codes manually.')}</p>
 <a class="text-btn" href="${location.protocol === 'file:' ? L.link(key, 'meet') : '#meet/' + key}">${t('改用实时答题', 'Switch to live voting')}</a>
 </aside>`;
  }
  function slide(d, i, counts = null) {
    const q = d.steps[i];
    return `<section class="panel projection">
 <div class="split"><div class="overline">${ic('layers', 17)} ${(d.key === PaperPack.key ? PaperPack.labels(db.lang) : L.names())[i]} · ${i + 1} / 5</div>
 <span class="subtle">${d.key === PaperPack.key ? t('论文组会', 'Paper discussion') : i === 1 || i === 2 ? t('独立替换初始材料', 'Independent replacement for the baseline') : t('教学模拟', 'Simulation')}</span></div>
 <p>${h(q.context)}</p>${L.facts(q)}
 <h2>${h(q.question)}</h2>
 ${counts ? distribution(q, counts, false) : `<div class="project-choices">${q.options.map((v, n) => `<div><b>${'ABC'[n]}</b><span>${h(v)}</span></div>`).join('')}</div>`}
 </section>`;
  }
  function distribution(q, bins, show) {
    const total = bins.reduce((a, b) => a + b, 0);
    return `<div class="distribution">${q.options
      .map((x, i) => {
        const correct = show && q.answer === i;
        return `<div class="ballot-row ${correct ? 'right' : ''}">
  <div><b>${'ABC'[i]}</b><span>${h(x)} ${correct ? `<strong>${ic('check', 14)}${t('参考', 'Key')}</strong>` : ''}</span>
  <em>${total ? `${bins[i]} · ${Math.round((100 * bins[i]) / total)}%` : '—'}</em></div>
  <div class="fill"><i style="width:${total ? (100 * bins[i]) / total : 0}%"></i></div></div>`;
      })
      .join('')}</div>`;
  }
  function pool(d, show) {
    const r = session(d.key),
      n = r.slips.length,
      tally = S.tally(d.key, r.slips);
    const dissent = tally.map((row) => n - Math.max(...row));
    const firstSplit = dissent.indexOf(Math.max(...dissent));
    return `<div class="lab-work pool">
 <section class="panel collect-top"><div class="split">
 <div><div class="overline">${show ? t('共同复盘', 'DEBRIEF') : t('本轮汇总 · 暂不揭晓', 'RESPONSES · KEY HIDDEN')}</div>
 <h2>${t(`已收 ${n} 份答题码`, `${n} response codes`)}</h2></div>
 <div class="actions">${btn('importSlips', ic('plus', 18) + t('粘贴答题码', 'Add codes'), 'btn primary', d.key)}
 ${n ? btn('exportTotals', ic('download', 15) + t('导出统计', 'Export totals'), 'text-btn', d.key) : ''}</div></div>
 ${r.message ? `<p role="status" class="upload-count">${h(r.message)}</p>` : ''}
 <p>${n ? (Math.max(...dissent) > 0 ? t(`分歧较大的一步是「${L.names()[firstSplit]}」。请持不同意见的人各说一条依据。`, `A point of disagreement is ${L.names()[firstSplit]}. Ask each side for one reason.`) : t('已收答案一致。哪条新证据最可能让大家改主意？', 'The submitted choices agree. What new evidence could change them?')) : t('请把收集的答题码一次粘贴进来。也可以直接口头讨论，跳过收码。', 'Paste codes collected from participants, or skip collection and discuss verbally.')}</p>
 <small>${t('只在本标签页暂存答题码。不会自动收票，重复码只计一次。', 'Codes stay in this tab. Collection is manual. Each distinct code counts once.')}</small></section>
 ${d.steps
   .map(
     (q, i) => `<section class="panel pool-question">
 <div class="overline">${L.names()[i]}</div><h3>${h(q.question)}</h3>
 <details class="compare-base" ${show ? 'open' : ''}><summary>${ic('eye', 15)}${t('题面', 'Evidence')}</summary><p>${h(q.context)}</p>${L.facts(q)}</details>
 ${distribution(q, tally[i], show)}
 ${show ? `<p class="pool-why">${h(q.why)}</p>` : ''}
 </section>`
   )
   .join('')}
 ${show ? `<section class="panel lesson"><h2>${t('把问题带回组会', 'Take this further')}</h2><p>${h(d.lesson)}</p><p><strong>${h(d.discussion)}</strong></p></section>` : ''}
 ${n ? btn('clearSlips', ic('trash', 16) + t('清空本题答题码', 'Clear this round’s codes'), 'text-btn minor', d.key) : ''}
 </div>`;
  }
  function host(key) {
    const d = L.deck(key),
      r = session(key),
      i = r.step;
    return `<div class="host-board">
 <div class="look-title"><h1>${h(d.title)} <small>${key}</small></h1>
 ${i < 5 ? L.progress(i) : btn('backSlides', ic('left', 15) + t('返回题面', 'Return to slides'), 'text-btn', key)}</div>
 <div class="host-grid">${i < 5 ? slide(d, i) : pool(d, i === 6)}
 <div class="labside">${invitation(key)}${i < 5 && r.slips.length ? `<div class="previous-slips"><span>${t(`本标签页已有 ${r.slips.length} 份答题码。`, `${r.slips.length} codes already in this tab.`)}</span>${btn('clearSlips', t('清空', 'Clear'), 'text-btn', key)}</div>` : ''}</div></div>
 <div class="host-actions">
 ${btn('prevSlide', ic('left', 16) + t('上一步', 'Back'), 'btn', key, i === 0 ? 'disabled' : '')}
 ${i < 5 ? btn('pool', ic('layers', 17) + t('收答题码', 'Collect responses'), 'text-btn', key) : ''}
 ${i === 6 ? btn('hideAnswers', t('隐藏答案', 'Hide key'), 'btn primary', key) : i === 5 ? btn('revealGroup', ic('eye') + t('揭晓并讨论', 'Reveal & discuss'), 'btn primary', key) : btn('nextSlide', (i === 4 ? t('汇总选择', 'Pool responses') : t('下一步', 'Next')) + ic('arrow', 17), 'btn primary', key)}
 </div></div>`;
  }
  // Handouts are standalone, script-free pages. Student sheets receive a public projection.
  function paper(key, teacher = false) {
    const source = L.deck(key),
      d = teacher ? source : S.publicDeck(source);
    const label = teacher
      ? t('主持人参考 · 含答案', 'Host key · answers included')
      : t('学员练习单', 'Participant worksheet');
    const title = `ResearchDrills · ${d.key} · ${label}`;
    const blocks = d.steps.map((q, i) => {
      const ref = teacher
        ? `<div class="why"><b>${t('参考选择', 'Key')} ${'ABC'[q.answer]}</b> · ${h(q.why)}</div>`
        : `<p class="line">${i === 3 ? t('两种解释分别预期什么？', 'What would each explanation predict?') : t('我的依据', 'Reasoning')}</p>`;
      return `<section><h3>${i + 1} · ${L.names()[i]}</h3>
  ${i === 0 || i >= 3 ? `<p>${h(q.context)}</p>` : ''}${L.facts(q)}
  <strong>${h(q.question)}</strong>
  <div class="marks ${i < 3 ? 'short' : ''}">${q.options.map((v, j) => `<span>○ ${'ABC'[j]}　${h(v)}</span>`).join('')}</div>
  ${ref}</section>`;
    });
    const head = `<header><b>ResearchDrills</b><span>${h(d.key)}　/　${label}</span></header>`;
    return `<!doctype html><html lang="${db.lang === 'zh' ? 'zh-CN' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>${title}</title><style>
 @page{size:A4;margin:13mm 15mm}*{box-sizing:border-box}
 body{font-family:'Segoe UI','Microsoft YaHei',sans-serif;line-height:1.48;color:#202039;margin:0;background:#f1f1f7}
 article{background:#fff;max-width:820px;margin:15px auto;padding:38px}
 header{display:flex;justify-content:space-between;align-items:center;color:#5638c9;border-bottom:2px solid;padding-bottom:7px}
 header b{font-size:15pt}h1{font-size:19pt;line-height:1.25;margin:.5em 0 .28em}
 h3{font-size:11pt;margin:0 0 5px;color:#4a3cc0}p{margin:.4em 0}
 table{border-collapse:collapse;margin:6px 0;width:100%}th,td{text-align:left;padding:3px 9px;border:1px solid #ced1de}
 section{break-inside:avoid;border-top:1px solid #ccc;padding-top:10px;margin:10px 0}
 .marks{margin:5px 0;display:grid;gap:3px}.short{display:flex;flex-wrap:wrap;column-gap:18px}
 .line{border-bottom:1px solid #aaa;color:#6e6d7f;padding:3px 0 12px;margin-top:0}
 .why{border-left:3px solid #158365;padding:3px 10px;color:#135845}
 footer{font-size:9pt;margin-top:14px;color:#66677b}
 @media print{body{font-size:${teacher ? '9.6' : '10'}pt;background:white}article{max-width:none;padding:0;margin:0}article+article{break-before:page}header b{font-size:13pt}}
 </style></head><body>
 <article>${head}<h1>${h(d.title)}</h1>
 <p>${t('模拟练习。第 2、3 步分别用新材料替换第 1 步的记录，各自独立。先记录理由再翻页。', 'Simulation. Updates 2 and 3 replace the first record independently. Record reasons before turning the page.')}</p>
 ${blocks.slice(0, 3).join('')}<footer>ResearchDrills · ${key}　1 / 2</footer></article>
 <article>${head}<h1>${t('最后一次实验', 'The last experiment')}</h1><p>${t('先完成实验选择，再读第 5 步。最后一题是条件推演。', 'Commit to an experiment before reading step 5. The final question is hypothetical.')}</p>
 ${blocks.slice(3).join('')}
 <section><h3>${t('组会讨论', 'Discuss')}</h3><p>${teacher ? h(d.lesson) + '<br>' + h(d.discussion) : t('写下一条你愿意保留的结论和一种会让你改主意的新证据。', 'Write one claim you would defend and one piece of evidence that could change your mind.')}</p>
 ${teacher ? `<p>${t('先听两种不同的理由，再给出参考。若另有可行的对照，请写明它能排除哪种解释。', 'Invite two different rationales before revealing the key. For an alternative test, ask which explanation it can exclude.')}</p>` : '<p class="line">　</p><p class="line">　</p>'}</section>
 <footer>ResearchDrills · ${key}　2 / 2</footer></article>
 </body></html>`;
  }
  function printFile(key, teacher) {
    download(
      `ResearchDrills-${key}-${db.lang}-${teacher ? 'HOST-KEY' : 'worksheet'}.html`,
      paper(key, teacher),
      'text/html'
    );
  }
  function exportTotals(key) {
    const counts = S.tally(key, session(key).slips);
    const rows = [
      ['round', 'step', 'A', 'B', 'C', 'total'],
      ...counts.map((row, i) => [key, i + 1, ...row, row.reduce((a, b) => a + b, 0)]),
    ];
    download(
      `ResearchDrills-${key}-votes.csv`,
      rows.map((r) => r.join(',')).join('\r\n') + '\r\n',
      'text/csv'
    );
  }
  function jump(key, step) {
    session(key).step = Math.max(0, Math.min(6, step));
    close();
    RD.draw(true);
  }
  function confirm(title, text, action, key, button) {
    modal(
      title,
      `<p>${text}</p><div class="actions">${btn('close', t('取消', 'Cancel'))}${btn(action, button, 'btn primary', key)}</div>`
    );
  }

  function click(act, key, target) {
    const current = RD.route()[1];
    switch (act) {
      case 'sheet':
        if (S.valid(current))
          modal(
            t('下载本题讲义', 'Download handouts'),
            `<p>${t('下载后用浏览器打开，可直接打印成两页或另存 PDF。学员版仅含题面和作答空间。', 'Open the downloaded HTML to print or save as a two-page PDF. The participant file contains only questions and writing space.')}</p>
 <div class="actions">${btn('studentFile', ic('download', 16) + t('学员练习单', 'Worksheet'), 'btn primary', current)}
 ${btn('hostFile', ic('lock', 16) + t('主持人版 · 含答案', 'Host key · spoilers'), 'btn', current)}</div>`
          );
        break;
      case 'studentFile':
        printFile(key, false);
        break;
      case 'hostFile':
        printFile(key, true);
        break;
      case 'copySlip':
        RD.copy(guest(key).slip);
        break;
      case 'otherGuest':
        confirm(
          t('下一位答题？', 'Next participant?'),
          t(
            '请先复制当前答题码。开始后会清除这份临时作答。',
            'Copy the current code first. This clears the temporary response.'
          ),
          'newGuest',
          key,
          t('开始', 'Start')
        );
        break;
      case 'newGuest':
        resetGuest(key);
        close();
        RD.draw(true);
        break;
      case 'copyJoin':
        RD.copy(L.link(key, 'join'));
        break;
      case 'qrLarge':
        modal(
          t('扫码加入', 'Scan to join') + ' · ' + key,
          `<div class="qr-large">${qr(key)}${btn('copyJoin', ic('copy', 17) + t('复制参与链接', 'Copy link'), 'btn', key)}</div>`
        );
        break;
      case 'fullscreen': {
        const task = document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen();
        task.catch(() => notify(t('浏览器未允许全屏。', 'Fullscreen unavailable.')));
        break;
      }
      case 'prevSlide':
        jump(key, session(key).step - 1);
        break;
      case 'nextSlide':
        jump(key, Math.min(5, session(key).step + 1));
        break;
      case 'backSlides':
        jump(key, 0);
        break;
      case 'pool':
      case 'hideAnswers':
        jump(key, 5);
        break;
      case 'revealGroup':
        confirm(
          t('大家都提交了吗？', 'Ready to reveal?'),
          t(
            '接下来将显示五步参考答案和理由。',
            'The next screen shows all five answers and explanations.'
          ),
          'showGroup',
          key,
          t('揭晓', 'Reveal')
        );
        break;
      case 'showGroup':
        jump(key, 6);
        break;
      case 'exportTotals':
        exportTotals(key);
        break;
      case 'importSlips':
        modal(
          t('汇总答题码', 'Pool response codes') + ' · ' + key,
          `<form id="slips" data-key="${key}"><label class="field"><span>${t('粘贴本题答题码，可粘贴多行', 'Paste codes for this round, one or more lines')}</span>
   <textarea autofocus name="entries" maxlength="80000" rows="6" required autocomplete="off" spellcheck="false" placeholder="${key}-ABCAB-••••••"></textarea></label>
   <p class="subtle">${t('每题至多 500 份。只保留校验通过的本题答题码，忽略其他聊天内容。答题码不能用于验证身份。', 'Up to 500 per round. Only valid codes for this round are stored. Other text is ignored. Codes do not authenticate participants.')}</p>
   <p role="alert" class="hot"></p><div class="actions">${btn('close', t('取消', 'Cancel'))}<button class="btn primary" type="submit">${t('汇总', 'Add responses')}</button></div></form>`
        );
        break;
      case 'clearSlips':
        confirm(
          t('清空本题答题码？', 'Clear responses?'),
          t(
            '当前题号的本地汇总会清空，请先导出需要保留的统计。',
            'Only the pooled codes for this round are removed. Export any totals you need first.'
          ),
          'confirmClear',
          key,
          t('清空', 'Clear')
        );
        break;
      case 'confirmClear':
        session(key).slips = [];
        session(key).message = null;
        persist(key);
        close();
        RD.draw(true);
        break;
      default:
        return false;
    }
    return true;
  }
  function submit(form) {
    if (form.id !== 'slips') return false;
    const { key } = form.dataset;
    const r = session(key);
    let output;
    try {
      output = S.collect(key, r.slips, form.elements.namedItem('entries').value);
    } catch {
      form.querySelector('[role=alert]').textContent = t(
        '每题至多收集 500 份。',
        'A round can hold up to 500 slips.'
      );
      return true;
    }
    const { added, duplicate, other, invalid } = output;
    const result = t(
      `新增 ${added} 份 · 重复 ${duplicate} · 其他题号 ${other} · 无效 ${invalid}`,
      `${added} added · ${duplicate} duplicate · ${other} different round · ${invalid} invalid`
    );
    if (!added) {
      form.querySelector('[role=alert]').textContent = result;
      return true;
    }
    r.slips = output.codes;
    r.message = result;
    persist(key);
    close();
    RD.draw(true);
    return true;
  }
  function onRoute() {
    const [page, key] = RD.route();
    if (page === 'meet' && S.valid(key)) session(key).step = 0;
    if (page !== 'meet' && document.fullscreenElement === document.documentElement)
      document.exitFullscreen().catch(() => {});
  }
  Object.assign(RD, {
    meeting: {
      guest,
      resetGuest,
      receipt,
      host,
      top,
      click,
      submit,
      onRoute,
      paper,
      qr,
      slide,
      distribution,
    },
  });
})();
