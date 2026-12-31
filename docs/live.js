// Synchronized projector and participant views.
(function () {
  'use strict';
  const R = window.DrillRoom;
  const {
    db,
    t,
    h,
    btn,
    ic,
    modal,
    close,
    notify,
    download,
    repo,
    looks: L,
    meeting: M,
    wire: W,
  } = RD;
  const offline = location.protocol === 'file:';
  const storagePrefix = 'researchdrills:live:v1:';
  const hostKey = (key) => storagePrefix + (W.lan ? 'lan:' : W.cloud ? 'cloud:' : 'host:') + key;
  const visitorPrefix = storagePrefix + 'visitor:';
  let current = null;

  function save(key, value) {
    try {
      if (value === null) sessionStorage.removeItem(hostKey(key));
      else sessionStorage.setItem(hostKey(key), value);
    } catch {
      if (current) current.temporary = true;
    }
  }
  function saved(key) {
    try {
      const raw = sessionStorage.getItem(hostKey(key));
      if (!raw) return null;
      if (!W.managed) return R.restore(raw, key);
      const item = JSON.parse(raw);
      if (
        R.validMember(item.secret) &&
        R.validRoom(item.room) &&
        item.expires > Date.now() &&
        (key !== PaperPack.key || PaperPack.validAccess(item.access, W.cloud))
      )
        return item;
    } catch {}
    save(key, null);
    return null;
  }
  function visitor(room) {
    const key = visitorPrefix + room;
    let id = R.random(24);
    try {
      // Scope the random browser identity to this room. No answer history.
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const name = localStorage.key(i);
        if (!name?.startsWith(visitorPrefix)) continue;
        const [time] = String(localStorage.getItem(name)).split('.');
        if (!(Number(time) > Date.now())) localStorage.removeItem(name);
      }
      const stored = String(localStorage.getItem(key)).split('.')[1];
      if (R.validMember(stored)) id = stored;
      else localStorage.setItem(key, Date.now() + R.ttl + '.' + id);
    } catch {
      current.temporary = true;
    }
    return id;
  }
  function leave() {
    const s = current;
    if (!s) return;
    current = null;
    clearTimeout(s.expiry);
    s.connection?.stop();
  }
  function redraw(top = false) {
    const form = document.getElementById('liveForm');
    const choice = form?.querySelector(':checked')?.value;
    const expanded = form?.closest('.look-pair')?.querySelector('details')?.open;
    const focus = document.activeElement;
    const action = focus?.dataset.do;
    RD.draw(top);
    const next = document.getElementById('liveForm');
    if (form && next && next.dataset.stage === form.dataset.stage) {
      if (choice != null) next.elements.namedItem('pick').value = choice;
      const details = next.closest('.look-pair').querySelector('details');
      if (expanded && details) details.open = true;
      if (focus?.name === 'pick') next.querySelector(':checked')?.focus({ preventScroll: true });
    }
    if (!top && action && !document.getElementById('dialog').open) {
      document.querySelector('[data-do="' + action + '"]')?.focus({ preventScroll: true });
    }
  }
  function ended(s, reason) {
    if (current !== s || s.ended) return;
    clearTimeout(s.expiry);
    s.ended = reason;
    s.connection?.stop();
    if (s.host) save(s.key, null);
    else if (['expired', 'ended', 'missing'].includes(reason)) {
      try {
        localStorage.removeItem(visitorPrefix + s.room);
      } catch {}
    }
    s.data = null;
    s.paper = null;
    s.pending = null;
    s.connection = null;
    close();
    redraw(true);
  }
  function start(host, key, room, previous, paper) {
    leave();
    const state = host && !W.managed ? previous || R.create(key) : null;
    const s = (current = {
      host,
      key,
      room: room || previous?.room || state?.room,
      paper,
      status: 'connecting',
      data: null,
      pending: null,
      show: false,
      temporary: false,
    });
    const secret = host ? previous?.secret || R.random(24) : visitor(room);
    const status = (value) => {
      if (current !== s || s.ended || value === s.status) return;
      s.status = value;
      redraw();
    };
    const persist = (state) => {
      if (current === s && !s.ended) save(key, R.serialize(state));
    };
    function receive(data) {
      if (current !== s || s.ended) return;
      if (data.ended || data.error) {
        ended(s, data.error || 'ended');
        return;
      }
      const was = s.data;
      if (was && data.stage < was.stage) return;
      if (!was) {
        s.room = data.room;
        if (host && W.managed)
          save(
            key,
            JSON.stringify({ room: s.room, secret, expires: data.expires, access: paper?.access })
          );
        if (host)
          s.expiry = setTimeout(() => ended(s, 'expired'), Math.max(0, data.expires - Date.now()));
      }
      const sending = Boolean(s.pending);
      let stale = data.stale;
      if (s.pending) {
        if (host) s.pending = null;
        else {
          const { stage, choice } = s.pending;
          const pick = data.mine[stage / 2];
          if (data.stage !== stage || pick !== null) {
            if (pick !== choice) stale = true;
            s.pending = null;
          }
        }
      }
      if (stale)
        notify(
          t(
            '投票已锁定或已有提交，请以当前记录为准。',
            'This poll is locked or already answered. Check the recorded choice.'
          )
        );
      if (was && JSON.stringify(was) === JSON.stringify(data) && !stale) return;
      const changed = was?.stage !== data.stage;
      if (changed) {
        s.show = false;
        if (was) close();
      }
      s.data = data;
      // A vote should never replace the active controls or regenerate the QR.
      if (host && !changed && !sending && !s.temporary) {
        const counterNode = document.querySelector('.live-counter');
        if (counterNode) {
          counterNode.outerHTML = counter(data);
          const scores = document.querySelector('.live-projection .distribution');
          if (s.show && scores) {
            const { step, slot } = R.position(data.stage);
            scores.outerHTML = M.distribution(
              (s.paper?.deck || L.deck(key)).steps[step],
              data.bins[slot],
              false
            );
          }
          return;
        }
      }
      redraw(
        changed ||
          (!host &&
            was?.mine?.[R.position(data.stage).slot] !== data.mine?.[R.position(data.stage).slot])
      );
    }
    queueMicrotask(() => {
      if (current === s && !s.ended)
        s.connection = W.open({
          host,
          key,
          room: s.room,
          secret,
          state,
          status,
          receive,
          persist,
          paper,
        });
    });
    return s;
  }
  window.addEventListener('pagehide', leave);
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) RD.draw();
  });
  window.addEventListener('offline', () => {
    if (current && !current.ended && !W.lan) {
      current.status = 'retry';
      redraw();
    }
  });
  function reconnect() {
    if (!current || current.ended) return;
    current.status = 'connecting';
    redraw();
    current.connection?.retry();
  }
  window.addEventListener('online', () => {
    if (current && current.status !== 'online') reconnect();
  });
  document.addEventListener('visibilitychange', () => {
    if (
      !document.hidden &&
      current &&
      !current.ended &&
      (['retry', 'blocked'].includes(current.status) ||
        (W.cloud && current.status === 'online' && !current.pending))
    )
      current.status === 'online' ? current.connection?.retry() : reconnect();
  });
  const gateway = () => W.pages && RD.route()[2] !== 'direct';
  const cloudStart = (key) => W.cloudURL + '?lang=' + db.lang + '#meet/' + key + '/start';
  const useCloud = () => W.cloud || gateway();
  function alternatives(key) {
    if (!useCloud()) return '';
    const direct = W.cloud ? L.link(key, 'meet') + '/direct' : '#meet/' + key + '/direct';
    return `<a class="text-btn minor" href="${direct}">${t('浏览器直连', 'Use WebRTC')}</a>`;
  }
  const liveLink = (s) =>
    W.joinBase() +
    '?lang=' +
    db.lang +
    (W.cloud ? '' : '&v=0.6.0') +
    '#join/' +
    s.key +
    '/' +
    s.room +
    (s.paper ? '/' + s.paper.access : '');
  const backup = () =>
    W.lan ? '' : btn('liveHelp', t('校园网连不上？', 'Network trouble?'), 'text-btn minor');
  const fallback = (key) =>
    `<a class="text-btn minor" href="#meet/${key}/offline">${t('使用离线投屏', 'Use offline slides')}</a>`;
  function statusBar(s) {
    const online = s.status === 'online';
    const label = {
      connecting: t('连接中', 'Connecting'),
      online: W.lan
        ? t('局域网已连接', 'LAN connected')
        : W.cloud
          ? t('云端同步', 'Live via cloud')
          : t('实时连接', 'Live'),
      retry: t('掉线重连中', 'Reconnecting'),
      blocked: t('暂时连不上，正在重试', 'Connection interrupted. Retrying'),
      paused: t('连接已暂停', 'Connection paused'),
      unsupported: t('浏览器不支持连接', 'Unsupported browser'),
    }[s.status];
    return `<span role="status" class="live-signal ${online ? 'connected' : ''}">${label}</span>`;
  }
  function alert(s) {
    if (s.status === 'online' || s.status === 'connecting') return '';
    return `<div class="live-warning"><span>${W.cloud ? t('云端连接暂时中断。请保持页面打开，恢复后会自动同步。', 'Cloud connection interrupted. Keep the page open to resume automatically.') : s.status === 'unsupported' ? t('请用新版浏览器打开，或在组会电脑启动局域网版。', 'Try another browser or use LAN mode on the host computer.') : s.host ? t('保持此页打开。若网络限制直连，可改用局域网版。', 'Keep this tab open. Try LAN mode if direct connections are blocked.') : t('房间可能已关闭。请确认主持人仍在投屏，或用系统浏览器打开邀请链接。', 'The room may have closed. Check with the host or open the invite in your phone’s browser.')}</span>
    ${s.status !== 'unsupported' ? btn('liveRetry', t('重试', 'Retry'), 'text-btn') : ''}${s.host ? backup() : ''}</div>`;
  }
  const title = (d, i) =>
    `<div class="look-title"><h1>${h(d.title)} <small>${d.key === PaperPack.key ? t('论文组会', 'Paper') : d.key}</small></h1>${i < 5 ? L.progress(i, d) : ''}</div>`;
  function startPanel(d, s) {
    const localGuest = !W.presenter;
    const description = localGuest
      ? t(
          '请在组会电脑用启动窗口中的主持人链接开房。手机扫描投屏二维码即可加入。',
          'Open the host link on the presenting computer. Scan the projected QR code to participate.'
        )
      : useCloud()
        ? t(
            '扫码就能答题，手机和电脑可用不同网络。投票自动汇总，锁定后可讨论再投。',
            'Scan to vote, even on different networks. Lock the poll to discuss and optionally revote.'
          )
        : W.lan
          ? t(
              '连接同一局域网，手机扫码后自动跟题。答卷暂存在组会电脑内存中。',
              'Participants use the same local network. The presenting computer keeps responses in memory.'
            )
          : t(
              '手机扫码加入，提交后自动计票。投屏锁定后，大家可以讨论再投一次。',
              'Scan to join. Votes arrive automatically. Lock each poll to discuss and optionally vote again.'
            );
    return `<div class="host-board live-board">${title(d, 0)}
      <div class="host-grid">${M.slide(d, 0)}
       <aside class="panel live-start">
       <div class="live-symbol">${ic('screen', 30)}</div>
       <h2>${W.lan ? t('局域网答题', 'Local network') : useCloud() ? t('云端实时答题', 'Live cloud voting') : t('浏览器直连', 'Direct voting')}</h2>
       <p>${description}</p>
       ${localGuest ? '' : s ? statusBar(s) : btn('liveStart', t('开启实时组会', 'Start live session'), 'btn primary', d.key)}
       ${s ? alert(s) : ''}
       ${localGuest || s ? '' : RD.paper.link('btn paper-alt')}
       <small>${useCloud() ? t('无需登录。匿名选择暂存于云端。结束时清空，房间最长开放 2 小时。', 'No sign-in. Anonymous votes are held on the server until the room ends. Rooms expire in two hours.') : W.lan ? t('请使用可信的局域网。房间有效期 2 小时。', 'Use a trusted network. Rooms last two hours.') : t('通过 PeerJS 建立连接。答卷暂存在主持人标签页，请保持打开。房间有效期 2 小时。', 'Connects via PeerJS. Keep this tab open to collect votes. Rooms last two hours.')}</small>
       <div class="start-links">${alternatives(d.key)}${fallback(d.key)}${s ? '' : backup()}</div>
       </aside>
      </div></div>`;
  }
  function closedView(s) {
    const reason =
      {
        expired: t('房间已过期', 'Room expired'),
        ended: t('组会已结束', 'Meeting ended'),
        missing: t('房间已关闭或链接不正确', 'Room closed or link invalid'),
        finished: t('这场组会已进入复盘', 'This meeting is in review'),
        invalid: t('无法使用此邀请', 'Invalid invitation'),
        full: t('房间人数已达上限', 'Room at capacity'),
        hostOnly: t('请使用组会电脑开房', 'Start on the host computer'),
      }[s.ended] || t('无法加入组会', 'Unable to join');
    return `<div class="panel receipt live-ended"><div class="round-seal">${ic(s.ended === 'ended' ? 'check' : 'info', 29)}</div>
       <h1>${reason}</h1>
       <p>${s.host ? t('再次开启会生成新的参与链接。', 'Starting again creates a fresh invitation.') : t('如果还有下一轮，请扫描主持人的新二维码。', 'Scan the host’s new QR code for another round.')}</p>
       ${s.host && s.key === PaperPack.key ? RD.paper.link('btn primary') : s.host ? btn('liveStart', t('开一场新的组会', 'Start a new session'), 'btn primary', s.key) : ''}
       <a href="#looks" class="text-btn">${t('返回改判练习', 'Back to Second Look')}</a></div>`;
  }
  const label = (second) => (second ? t('讨论后再投', 'Revote') : t('独立作答', 'First vote'));
  const shareLink = () =>
    btn('liveCopy', ic('copy', 16) + t('复制参与链接', 'Copy join link'), 'btn');
  const invite = (s) => `<aside class="panel live-invite">
    <h2>${t('扫码加入', 'Scan to join')}</h2>
    <button class="qrZoom" type="button" data-do="liveZoom" aria-label="${t('放大二维码', 'Enlarge QR code')}">${M.qr(s.key, liveLink(s))}</button>
    ${shareLink()}
    <small>${W.lan ? t('请连同一局域网', 'Use the same local network') : t('仅与参会者分享链接', 'Share only with your group')}</small>
    </aside>`;
  function changes(data, step) {
    const { both, changed } = data.pairs[step];
    const first = data.bins[step * 2],
      second = data.bins[step * 2 + 1];
    return `<div class="live-compare"><strong>${both ? t(`两轮都答的 ${both} 人中，${changed} 人改判`, `Of ${both} who voted twice, ${changed} switched`) : t('尚无两轮都作答的人', 'No paired votes')}</strong>
    <div>${first.map((n, i) => `<span>${'ABC'[i]} <b>${n}</b> → <b>${second[i]}</b></span>`).join('')}</div></div>`;
  }
  function counter(data) {
    const { slot, locked, second } = R.position(data.stage);
    const n = R.count(data.bins[slot]);
    return `<section class="panel live-counter" aria-live="polite" aria-atomic="true">
      <div><b>${label(second)}</b><span>${locked ? t('已锁定', 'Locked') : t('答题中', 'Open')}</span></div>
      <div class="live-count"><strong data-received="${n}">${n}</strong><span>${t('已答', 'in')}</span>
      <span class="live-joined" data-joined="${data.joined}">${t(`${data.joined} 人已加入`, `${data.joined} joined`)}</span></div>
      <div class="live-track"><i style="width:${data.joined ? (100 * n) / data.joined : 0}%"></i></div></section>`;
  }
  const exportButton = () =>
    btn('liveExport', ic('download', 16) + t('导出统计', 'Export CSV'), 'text-btn minor');
  function toolbar(s) {
    const { data, pending } = s;
    const { step, second, locked, done } = R.position(data.stage);
    const disabled = pending || s.status !== 'online' ? 'disabled' : '';
    const action = (op, name, css = 'btn primary') =>
      btn(op, name, css, String(data.stage), disabled);
    let controls;
    if (done) controls = btn('liveEnd', t('结束组会', 'End session'), 'btn primary');
    else if (locked)
      controls =
        (second ? '' : action('liveAgain', ic('reset', 16) + t('讨论后再投', 'Revote'), 'btn')) +
        (step === 4
          ? action('liveReveal', t('揭晓与复盘', 'Reveal & review'))
          : action('liveNext', t('下一步', 'Next step')));
    else
      controls =
        btn(
          'liveToggle',
          ic('eye', 16) + (s.show ? t('隐藏分布', 'Hide votes') : t('实时分布', 'Show live votes')),
          'text-btn',
          '',
          `aria-pressed="${s.show}"`
        ) + action('liveLock', ic('lock', 16) + t('锁定并讨论', 'Lock & discuss'));
    return `<div class="host-actions live-actions"><div>${statusBar(s)}${exportButton()}</div><div>${controls}</div></div>`;
  }
  function host(s, d) {
    const { data } = s;
    const { step, locked, second, slot, done } = R.position(data.stage);
    const counts = locked || s.show ? data.bins[slot] : null;
    return `<div class="host-board live-board">
      ${title(d, done ? 5 : step)}${alert(s)}
      ${s.temporary ? `<div class="live-warning">${t('此浏览器无法暂存房间。刷新前请导出统计。', 'Room storage is unavailable. Export before reloading.')}</div>` : ''}
      ${
        done
          ? review(s, d)
          : `<div class="host-grid">
        <div class="live-projection">${M.slide(d, step, counts)}
        ${second && locked ? changes(data, step) : ''}
        ${locked ? `<p class="live-cue">${ic('spark', 17)}${t('请持不同意见的人各说一条依据。哪条证据能让你改判？', 'Ask for two different reasons. What evidence would change your mind?')}</p>` : ''}</div>
        <div class="labside">${counter(data)}${invite(s)}</div>
      </div>`
      }
      ${toolbar(s)}
     </div>`;
  }
  function mine(data, i) {
    const answer = data.mine[i];
    return `<span class="live-mine">${answer === null ? t('本轮未提交', 'No vote') : t('我选了 ', 'My vote · ') + 'ABC'[answer]}</span>`;
  }
  function review(s, d) {
    const { data } = s;
    return `<div class="lab-work pool live-review">
      <section class="panel lesson"><div class="overline">${t('组会复盘', 'GROUP REVIEW')}</div>
      <h2>${s.paper ? t('回到论文，核对依据', 'Return to the paper') : h(d.lesson)}</h2><p>${s.paper ? t('以下是主持人确认的参考答案。哪一项最值得回到原文继续讨论？', 'These answers were reviewed by the presenter. Which judgment would you revisit?') : h(d.discussion)}</p></section>
      ${d.steps
        .map((q, i) => {
          const again = Boolean(data.repeats & (1 << i));
          const slot = 2 * i + (again ? 1 : 0);
          const row = data.bins[slot];
          return `<section class="panel pool-question">
          <div class="overline">${(s.paper ? PaperPack.labels(db.lang) : L.names())[i]} · ${label(again)} · ${t(`${R.count(row)} 票`, `${R.count(row)} votes`)}</div>
          <h3>${h(q.question)}</h3>
          ${s.host ? '' : mine(data, slot)}
          <details class="compare-base"><summary>${ic('eye', 15)}${t('查看题面', 'Evidence')}</summary><p>${h(q.context)}</p>${L.facts(q)}</details>
          ${M.distribution(q, row, true)}
          ${again ? changes(data, i) : ''}
          <p class="pool-why">${h(q.why)}${s.paper ? '<br><small>' + h(q.ref) + '</small>' : ''}</p></section>`;
        })
        .join('')}</div>`;
  }
  function participant(s, d) {
    const { data, pending } = s;
    const { step, second, locked, done, slot } = R.position(data.stage);
    const q = d.steps[step];
    const answer = data.mine[slot];
    const ack = answer !== null;
    let response;
    if (locked) {
      response = `<section class="panel live-result">
        <div class="split"><span class="overline">${ic('lock', 16)}${t('本轮已锁定', 'Poll locked')}</span>${mine(data, slot)}</div>
        <h2>${h(q.question)}</h2>${M.distribution(q, data.bins[slot], false)}
        ${second ? changes(data, step) : ''}
        <p class="live-cue">${t('先听听不同的依据。主持人继续时，页面将自动更新。', 'Compare reasons. The next step will appear automatically.')}</p></section>`;
    } else if (ack || pending) {
      const chosen = ack ? answer : pending.choice;
      response = `<section class="panel live-ack ${ack ? 'sent' : 'sending'}" role="status">
       <div class="live-symbol">${ic(ack ? 'check' : 'time', 28)}</div>
       <h2>${ack ? t('已提交', 'Vote received') : t('正在送达', 'Sending vote')}</h2>
       <p><strong>${'ABC'[chosen]}</strong> ${h(q.options[chosen])}</p>
       <p>${ack ? t('等主持人锁定后，自动显示大家的选择。', 'Group votes will appear when the host locks this poll.') : t('暂未收到确认。请保持页面打开，连接恢复后会重试。', 'Waiting for confirmation. Keep this page open to retry on reconnect.')}</p></section>`;
    } else {
      response = `<form id="liveForm" class="panel lab-form look-choice" data-stage="${data.stage}">
        <h2>${h(q.question)}</h2>${L.options(q)}
        <div class="lab-actions"><button type="submit" class="btn primary">${t('提交选择', 'Submit vote')}</button></div>
        <p class="live-note">${s.paper ? t('本题由主持人提供。每轮匿名提交一次。', 'Presenter-provided question. One anonymous vote per poll.') : W.cloud ? t('仅提交本轮匿名选择，房间结束时清空。', 'Only your anonymous vote is submitted. It is cleared when the host ends the room.') : t('主持人会收到你的匿名选择。每轮限交一次。', 'The host receives your anonymous choice. Submit once per poll.')}</p>
        </form>`;
    }
    return `<div class="look-game guest live-guest">
      <div class="live-client-top">${statusBar(s)}<span>${done ? t('共同复盘', 'Review') : label(second)}</span></div>
      ${alert(s)}
      ${s.temporary ? `<p class="live-warning">${t('浏览器无法记住此设备，请勿刷新。', 'Your browser cannot remember this device. Avoid reloading.')}</p>` : ''}
      ${title(d, done ? 5 : step)}
      ${done ? review(s, d) : `<div class="look-pair ${ack || locked || pending ? 'answered' : ''}"><div>${L.briefing(d, step)}</div>${response}</div>`}
     </div>`;
  }
  function connecting(s) {
    return `<section class="panel receipt live-connect">
      ${statusBar(s)}<h1>${t('正在加入组会', 'Joining meeting')} · ${s.key}</h1>
      <p>${W.cloud ? t('通过云端同步题目和匿名选择。无需注册或连接同一 Wi-Fi。', 'Syncing the poll and anonymous votes. No account or shared Wi-Fi needed.') : W.lan ? t('请保持在与组会电脑相同的局域网内。', 'Stay on the same network as the host.') : t('通过 PeerJS 连接主持人。主持人离开页面后，连接会暂停。', 'Connecting to the presenter via PeerJS. The host tab needs to stay open.')}</p>
      ${alert(s)}
    </section>`;
  }
  function paperScreen(hostPage, id, extra) {
    const key = PaperPack.key;
    const valid =
      W.managed &&
      !offline &&
      (hostPage
        ? W.presenter && id === undefined && extra.length === 0
        : R.validRoom(id) && extra.length === 1 && PaperPack.validAccess(extra[0], W.cloud));
    const name = t('论文组会', 'Paper meeting');
    if (!valid) return [closedView({ ended: 'invalid', host: false }), name];
    let s = current;
    if (!s && hostPage) {
      const previous = saved(key);
      if (!previous) return [closedView({ ended: 'missing', host: true, key }), name];
      s = start(true, key, null, previous, { access: previous.access });
    }
    if (!s) s = start(false, key, id, null, { access: extra[0] });
    if (s.ended) return [closedView(s), name];
    if (!s.data)
      return [
        s.host
          ? `<section class="panel receipt live-connect">${statusBar(s)}<h1>${t('正在准备题目', 'Preparing your quiz')}</h1>${alert(s)}</section>`
          : connecting(s),
        name,
      ];
    return [s.host ? host(s, s.paper.deck) : participant(s, s.paper.deck), name];
  }
  function presentPaper(packed) {
    if (!W.managed || !W.presenter || current || RD.route()[0] !== 'paper' || saved(PaperPack.key))
      throw Error('active');
    close();
    history.replaceState(null, '', '#meet/' + PaperPack.key);
    start(true, PaperPack.key, null, null, packed);
    redraw(true);
  }
  function screen(page, key) {
    if (!['meet', 'join'].includes(page) || !R.validKey(key)) return null;
    const [, , id, ...extra] = RD.route();
    const hostPage = page === 'meet';
    if (key === PaperPack.key) return paperScreen(hostPage, id, extra);
    if (hostPage && (offline || id === 'offline')) return null;
    const autoStart = hostPage && W.cloud && id === 'start' && !extra.length;
    const direct = hostPage && !W.managed && id === 'direct';
    if (autoStart) history.replaceState(null, '', '#meet/' + key);
    if (!hostPage && id === undefined) return null;
    if (
      extra.length ||
      (!hostPage && !R.validRoom(id)) ||
      (hostPage && id !== undefined && !autoStart && !direct) ||
      (!hostPage && offline)
    ) {
      return [closedView({ ended: 'invalid', host: false }), t('链接无效', 'Invalid link')];
    }
    let s = current;
    if (!s && !hostPage) s = start(false, key, id);
    if (!s && hostPage && W.presenter) {
      const previous = saved(key);
      if (previous || autoStart) s = start(true, key, null, previous);
    }
    const d = L.deck(key);
    const body = s?.ended
      ? closedView(s)
      : hostPage
        ? s?.data
          ? host(s, d)
          : startPanel(d, s)
        : s.data
          ? participant(s, d)
          : connecting(s);
    return [body, t('实时组会', 'Live meeting') + ' · ' + key];
  }
  function totals(s) {
    const { data, key } = s;
    const lines = [['round', 'step', 'vote', 'A', 'B', 'C', 'total', 'voted_twice', 'changed']];
    for (let i = 0; i <= R.position(data.stage).step; i++) {
      for (let j = 0; j <= (data.repeats & (1 << i) ? 1 : 0); j++) {
        const row = data.bins[2 * i + j];
        const pair = data.pairs[i];
        lines.push([
          key,
          i + 1,
          j ? 'revote' : 'first',
          ...row,
          R.count(row),
          j ? pair.both : '',
          j ? pair.changed : '',
        ]);
      }
    }
    download(
      `ResearchDrills-${key}-live.csv`,
      lines.map((row) => row.join(',')).join('\r\n') + '\r\n',
      'text/csv'
    );
  }
  function command(op, stage) {
    const s = current;
    if (!s?.host || !s.data || s.pending || s.data.stage !== stage) return;
    close();
    s.pending = { op, stage };
    redraw();
    s.connection.send(s.pending);
  }
  function ask(title, description, name, action, stage) {
    modal(
      title,
      `<p>${description}</p><div class="actions">${btn('close', t('取消', 'Cancel'))}${btn(action, name, 'btn primary', String(stage))}</div>`
    );
  }
  function click(action, key, ev) {
    if (!action.startsWith('live')) return false;
    ev.preventDefault();
    const s = current;
    const stage = s?.data?.stage;
    switch (action) {
      case 'liveStart':
        if (W.presenter && R.validKey(key) && key !== PaperPack.key && (!s || s.ended)) {
          if (gateway()) {
            location.assign(cloudStart(key));
            break;
          }
          start(true, key);
          redraw(true);
        }
        break;
      case 'liveHelp':
        modal(
          t('换用局域网版', 'Host on your local network'),
          `<p>${t('当校园网限制访问，或现场没有外网时，主持人可以在电脑上运行局域网版。', 'If your network is restricted or the internet is unavailable, use the LAN host on your computer.')}</p>
           <p>${t('电脑和手机连接同一可信局域网。解压后在 Windows 双击「Start-ResearchDrills.cmd」，其他系统运行 node live/serve.mjs --lan --open。需要 Node.js 20 或以上版本。', 'Connect all devices to one trusted network. Unzip and run Start-ResearchDrills.cmd on Windows, or node live/serve.mjs --lan --open on other systems. Requires Node.js 20+.')}</p>
           <p>${t('在新窗口开启组会，重新扫码。旧房间的投票不会转入新房间。', 'Start a new meeting there and scan its QR code. Votes stay in their original room.')}</p>
           ${RD.link(repo + '/releases/latest/download/ResearchDrills-LAN.zip', ic('download', 17) + t('下载局域网版', 'Download LAN edition'), 'btn primary')}`
        );
        break;
      case 'liveRetry':
        reconnect();
        break;
      case 'liveCopy':
        if (s?.host && s.data) RD.copy(liveLink(s));
        break;
      case 'liveZoom':
        if (s?.host && s.data)
          modal(
            t('扫码加入', 'Scan to join') + ' · ' + s.key,
            `<div class="qr-large">${M.qr(s.key, liveLink(s))}${shareLink()}</div>`
          );
        break;
      case 'liveToggle':
        if (s?.host && s.data) {
          s.show = !s.show;
          redraw();
        }
        break;
      case 'liveExport':
        if (s?.host && s.data) totals(s);
        break;
      case 'liveLock': {
        if (!s?.host || !s.data || stage !== Number(key)) break;
        const n = R.count(s.data.bins[R.position(stage).slot]);
        if (n === 0 || n < s.data.joined) {
          ask(
            t('现在锁定？', 'Lock now?'),
            t(
              `已收 ${n} 票，累计加入 ${s.data.joined} 人。锁定后本轮不再收票。`,
              `${n} votes from ${s.data.joined} joined. Locking stops this poll.`
            ),
            t('锁定', 'Lock'),
            'liveLockNow',
            stage
          );
        } else command('lock', stage);
        break;
      }
      case 'liveLockNow':
        command('lock', Number(key));
        break;
      case 'liveAgain':
        command('again', Number(key));
        break;
      case 'liveNext':
        command('next', Number(key));
        break;
      case 'liveReveal':
        ask(
          t('一起复盘？', 'Reveal the review?'),
          t(
            '所有手机和投屏都将显示五步参考答案与理由。',
            'All devices will display the five answers and explanations.'
          ),
          t('揭晓', 'Reveal'),
          'liveRevealNow',
          Number(key)
        );
        break;
      case 'liveRevealNow':
        command('reveal', Number(key));
        break;
      case 'liveEnd':
        if (!s?.host || !s.data) break;
        modal(
          t('结束本次组会？', 'End this session?'),
          `<p>${t('结束后参与链接失效，房间答卷将清空。如果需要保留统计，请先导出。', 'This closes the link and clears the room. Export the totals first if you need them.')}</p>
           <div class="actions">${exportButton()}${btn('close', t('取消', 'Cancel'))}${btn('liveEndNow', t('结束并清空', 'End and clear'), 'btn primary', String(stage))}</div>`
        );
        break;
      case 'liveEndNow':
        command('end', Number(key));
        break;
    }
    return true;
  }
  function submit(form) {
    if (form.id !== 'liveForm') return false;
    const s = current;
    const choice = new FormData(form).get('pick');
    if (
      !s ||
      s.host ||
      s.pending ||
      !s.data ||
      !['0', '1', '2'].includes(choice) ||
      Number(form.dataset.stage) !== s.data.stage
    )
      return true;
    const { slot, locked, done } = R.position(s.data.stage);
    if (locked || done || s.data.mine[slot] !== null) return true;
    s.pending = { op: 'vote', stage: s.data.stage, choice: Number(choice) };
    redraw(true);
    s.connection.send(s.pending);
    return true;
  }
  RD.live = {
    presentPaper,
    paperActive: () => Boolean(saved(PaperPack.key)),
    screen,
    click,
    submit,
    leave,
    activeHost: () => Boolean(current?.host && current.data),
  };
})();
