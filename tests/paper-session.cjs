'use strict';
// Defaults to loopback. RD_PAPER_URL runs an opt-in test with the built-in
// example on a deployment you control. Never use a real meeting link.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const remote = process.env.RD_PAPER_URL;
const click = (p, act) => p.locator(`[data-do="${act}"]`).first().click();
const wait = (p, selector) => p.locator(selector).first().waitFor();
const step = (p, i) => p.locator(`[data-do=paperStep][data-key="${i}"]`).first().click();
const voted = (host, n) => wait(host, `[data-received="${n}"]`);
async function vote(p, n) {
  await p.locator('#liveForm .option').nth(n).click();
  await p.locator('#liveForm [type=submit]').click();
  await wait(p, '.live-ack.sent');
}
async function setup(t, lan) {
  const local = remote
    ? null
    : lan
      ? await (await import('../live/serve.mjs')).serve({ port: 0 })
      : await (await import('../cloud/preview.mjs')).preview();
  const base = remote || local.url || local.hostURL;
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const errors = [],
    posts = [],
    sockets = [];
  t.after(async () => {
    await b.close();
    if (local) await local.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(sockets, []);
  });
  async function visit(url, phone = false) {
    const page = await b.newPage({
      viewport: { width: phone ? 375 : 1366, height: 810 },
      hasTouch: phone,
      isMobile: phone,
    });
    page.setDefaultTimeout(remote ? 34000 : 9000);
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)));
    page.on('websocket', () => sockets.push(true));
    page.on('request', (req) => {
      if (req.method() !== 'POST') return;
      const url = new URL(req.url());
      if (
        remote &&
        url.pathname.startsWith('/cdn-cgi/challenge-platform/') &&
        url.origin === new URL(page.url()).origin
      )
        return;
      posts.push([url.pathname, req.postData() || '']);
    });
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            window.copyOf = text;
          },
        },
      })
    );
    await page.goto(url);
    return page;
  }
  const url = new URL(base);
  url.searchParams.set('lang', 'zh');
  url.searchParams.set('v', '0.5.0');
  url.hash = 'meet/B001';
  const host = await visit(url.href);
  await host.locator('.paper-alt').click();
  await wait(host, '#paperDrop');
  return { host, visit, posts };
}
for (const lan of remote ? [false] : [true, false])
  test(
    `paper quiz · ${lan ? 'LAN' : 'cloud'} · review, consent, staged reveal and refresh`,
    { timeout: 175000 },
    async (t) => {
      const { host, visit, posts } = await setup(t, lan);
      assert.equal(await host.evaluate(() => RD.wire.cloud), !lan);
      await click(host, 'paperExample');
      await wait(host, '.paper-review');
      assert.equal(await host.locator('nav [data-do=paperStep]').count(), 5);
      const question = await host.inputValue('#paper-question');
      await click(host, 'paperSwap');
      assert.notEqual(await host.inputValue('#paper-question'), question);
      await click(host, 'paperUndo');
      assert.equal(await host.inputValue('#paper-question'), question);
      await step(host, 2);
      assert.match(await host.inputValue('#paper-question'), /百分点/);
      await click(host, 'paperPreview');
      await wait(host, '.paper-view .projection');
      assert.equal(await host.locator('.paper-source,.paper-view .right').count(), 0);
      await click(host, 'paperPreview');
      await step(host, 0);
      const title = 'Paper club · 研究设计';
      await host.fill('#paper-title', title);
      await host.fill('#paper-why', 'REVIEW_ONLY · 小组的解释');
      await host.locator('[name=paperAnswer][value="2"]').check();
      await step(host, 4);
      await host.fill('#paper-question', 'FINAL_ONLY · 最合适的下一步是什么？');
      await step(host, 0);
      const down = host.waitForEvent('download');
      await click(host, 'paperSave');
      const quiz = JSON.parse(fs.readFileSync(await (await down).path(), 'utf8'));
      assert.equal(quiz.title, title);
      assert.equal(quiz.steps[0].answer, 2);
      assert(!('source' in quiz.steps[0]));
      await click(host, 'paperHost');
      await wait(host, 'dialog [data-do=paperPublish]');
      assert.equal(posts.length, 0);
      await click(host, 'paperPublish');
      await wait(host, '.live-signal.connected');
      await click(host, 'liveCopy');
      const invite = await host.evaluate(() => window.copyOf);
      const addr = new URL(invite);
      assert.equal(addr.origin, new URL(host.url()).origin);
      assert.match(
        addr.hash,
        lan
          ? /^#join\/PAPER\/[a-f0-9]{32}\/lan$/
          : /^#join\/PAPER\/[a-f0-9]{32}\/[A-Za-z0-9_-]{22}$/
      );
      const access = addr.hash.split('/').at(-1);
      assert.equal(new URL(host.url()).hash, '#meet/PAPER');
      assert.equal(posts[0][0], '/api/paper');
      assert.equal(JSON.parse(posts[0][1]).frames.length, 6);
      assert(!posts[0][1].includes(title));
      const [a, b] = await Promise.all([
        visit(invite, true),
        visit(invite.replace('lang=zh', 'lang=en'), true),
      ]);
      await wait(host, '[data-joined="2"]');
      await wait(a, '#liveForm');
      assert.equal(await a.locator('#liveForm h2').innerText(), question);
      await host.reload();
      await wait(host, '.live-signal.connected');
      await click(host, 'liveCopy');
      assert.equal(await host.evaluate(() => window.copyOf), invite);
      for (let i = 0; i < 5; i++) {
        const slot = 4 * i;
        for (const p of [a, b]) {
          await wait(p, `#liveForm[data-stage="${slot}"]`);
          assert.equal(await p.innerText('#liveForm h2'), quiz.steps[i].question);
          const text = await p.innerText('main');
          assert(text.includes(title));
          assert(!text.includes('REVIEW_ONLY') && !text.includes('〔模拟〕'));
          if (i < 4) assert(!text.includes('FINAL_ONLY'));
          assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        }
        await Promise.all([vote(a, i % 3), vote(b, (i + 1) % 3)]);
        await voted(host, 2);
        if (i === 0) {
          await a.reload();
          await wait(a, '.live-ack.sent');
          await click(host, 'liveToggle');
          await wait(host, '.distribution');
        }
        await click(host, 'liveLock');
        await Promise.all([wait(a, '.live-result'), wait(b, '.live-result')]);
        if (i === 0) {
          await click(host, 'liveAgain');
          await Promise.all([
            wait(a, '#liveForm[data-stage="2"]'),
            wait(b, '#liveForm[data-stage="2"]'),
          ]);
          await Promise.all([vote(a, 1), vote(b, 1)]);
          await voted(host, 2);
          await click(host, 'liveLock');
          await wait(host, '.live-compare');
          assert.match(await host.innerText('.live-compare'), /1 人改判/);
        }
        if (i < 4) await click(host, 'liveNext');
      }
      await click(host, 'liveReveal');
      await click(host, 'liveRevealNow');
      for (const p of [host, a, b]) {
        await wait(p, '.live-review');
        assert.equal(await p.locator('.live-review .right').count(), 5);
        assert.match(await p.innerText('.live-review'), /REVIEW_ONLY/);
        assert.match(await p.innerText('.live-review'), /FINAL_ONLY/);
      }
      await click(host, 'liveEnd');
      await click(host, 'liveEndNow');
      for (const p of [host, a, b]) await wait(p, '.live-ended');
      if (!lan) assert(!posts.some(([, s]) => s.includes(access)));
      assert(!posts.some(([, s]) => s.includes('REVIEW_ONLY') || s.includes('FINAL_ONLY')));
      const stale = await visit(invite, true);
      await wait(stale, '.live-ended');
    }
  );
