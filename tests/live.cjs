'use strict';
// Without RD_LIVE_URL these tests stay entirely on loopback. Set that variable
// explicitly to exercise a deployed service. Use RD_DIRECT=1 for WebRTC.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const action = (page, name) => page.locator(`[data-do="${name}"]`).first().click();
const waitFor = (page, selector) => page.locator(selector).first().waitFor();
const arrivals = (page, n) => waitFor(page, `[data-joined="${n}"]`);
const votes = (page, n) => waitFor(page, `[data-received="${n}"]`);
const stage = (page, n) => waitFor(page, `#liveForm[data-stage="${n}"]`);
const ack = (page) => waitFor(page, '.live-ack.sent');
async function vote(page, n) {
  await page.locator('#liveForm .option').nth(n).click();
  await page.click('#liveForm [type=submit]');
  await ack(page);
}
async function lock(host, people) {
  await action(host, 'liveLock');
  await Promise.all(people.map((p) => waitFor(p, '.live-result')));
}
const remote = process.env.RD_LIVE_URL;
async function setup(t) {
  const { serve } = await import('../live/serve.mjs');
  const server = remote
    ? null
    : process.env.RD_CLOUD_PREVIEW
      ? await (await import('../cloud/preview.mjs')).preview()
      : await serve({ port: 0 });
  const base = new URL(remote || (server.hostURL || server.url) + '/');
  let mode = '';
  let roomOrigin = base.origin;
  const errors = [];
  const sockets = [];
  const external = [];
  const browsers = [];
  t.after(async () => {
    await Promise.all(browsers.map((b) => b.close()));
    if (server) await server.close();
    assert.deepEqual(errors, []);
    if (server) {
      assert.deepEqual(sockets, []);
      assert.deepEqual(external, []);
    } else if (mode === 'cloud') assert(!sockets.includes('wss://0.peerjs.com'));
    else assert(sockets.some((s) => s === 'wss://0.peerjs.com'));
  });
  const launch = async () => {
    const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
    browsers.push(browser);
    return browser;
  };
  const main = await launch(),
    phones = await launch();
  const open = async (url, width = 390, context) => {
    const browser = width > 850 ? main : phones;
    const ctx =
      context ||
      (await browser.newContext({ viewport: { width, height: width > 850 ? 768 : 812 } }));
    const page = await ctx.newPage();
    page.setDefaultTimeout(server ? 7000 : 35000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('websocket', (socket) => sockets.push(new URL(socket.url()).origin));
    page.on('request', (r) => {
      if (new URL(r.url()).origin !== base.origin) external.push(new URL(r.url()).origin);
    });
    // Keep the system clipboard untouched.
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            window.copiedText = text;
          },
        },
      })
    );
    await page.goto(url);
    return page;
  };
  const start = async (key = 'B001') => {
    const address = new URL(base);
    address.searchParams.set('lang', 'zh');
    address.searchParams.set('v', '0.5.0');
    address.hash = 'meet/' + key + (process.env.RD_DIRECT ? '/direct' : '');
    const host = await open(address.href, 1366);
    await waitFor(host, '[data-do=liveStart]');
    assert.equal(await host.locator('.join-qr').count(), 0);
    await action(host, 'liveStart');
    await waitFor(host, '.live-signal.connected');
    mode = await host.evaluate(() => (RD.wire.cloud ? 'cloud' : RD.wire.lan ? 'lan' : 'direct'));
    if (process.env.RD_CLOUD_PREVIEW || process.env.RD_EXPECT_CLOUD) assert.equal(mode, 'cloud');
    roomOrigin = new URL(host.url()).origin;
    if (server || mode !== 'cloud') assert.equal(roomOrigin, base.origin);
    await arrivals(host, 0);
    await action(host, 'liveZoom');
    assert.equal(await host.locator('dialog .join-qr').count(), 1);
    await host.locator('dialog [data-do=liveCopy]').click();
    const invite = await host.evaluate(() => window.copiedText);
    await action(host, 'close');
    assert.equal(new URL(invite).origin, roomOrigin);
    assert.match(new URL(invite).hash, new RegExp('^#join/' + key + '/[0-9a-f]{32}$'));
    return { host, invite };
  };
  return { open, start, base };
}

test(
  'host and phones follow five steps, including a blind revote, late join, refresh, lock and anonymous CSV',
  { timeout: 180000 },
  async (t) => {
    const { start, open } = await setup(t);
    const { host, invite } = await start();
    const [a, b] = await Promise.all([
      open(invite),
      open(invite.replace('lang=zh', 'lang=en'), 320),
    ]);
    await Promise.all([arrivals(host, 2), stage(a, 0), stage(b, 0)]);
    assert.equal(await host.locator('[data-do=importSlips],.ticket').count(), 0);
    assert.equal(await a.locator('textarea,.distribution').count(), 0);
    await a.locator('#liveForm .option').first().click();
    await action(a, 'language');
    assert.equal(await a.inputValue('#liveForm input:checked'), '0');
    await a.click('#liveForm [type=submit]');
    await Promise.all([votes(host, 1), ack(a)]);
    assert.equal(await host.locator('.distribution').count(), 0);
    await action(host, 'liveToggle');
    assert.match(await host.locator('.ballot-row em').first().innerText(), /100%/);
    assert.equal(await b.locator('.distribution').count(), 0);
    await action(host, 'liveLock');
    await waitFor(host, 'dialog [data-do=liveLockNow]');
    await host.locator('dialog .actions [data-do=close]').click();
    await vote(b, 1);
    await votes(host, 2);
    await a.reload();
    await ack(a);
    const tab = await open(invite, 390, a.context());
    await ack(tab);
    assert.equal(await tab.locator('#liveForm').count(), 0);
    await tab.close();
    await arrivals(host, 2);
    await lock(host, [a, b]);
    assert.equal(await a.locator('.ballot-row.right,.pool-why').count(), 0);
    await action(host, 'liveAgain');
    const c = await open(invite, 375);
    const people = [a, b, c];
    await Promise.all([...people.map((p) => stage(p, 2)), arrivals(host, 3)]);
    await Promise.all(people.map((p, i) => vote(p, i === 2 ? 2 : 1)));
    await votes(host, 3);
    await lock(host, people);
    assert.match(await host.innerText('.live-compare'), /2 人中，1 人改判/);
    assert.equal(await host.locator('[data-do=liveAgain]').count(), 0);
    await host.reload();
    await waitFor(host, '.live-signal.connected');
    await arrivals(host, 3);
    await action(host, 'liveCopy');
    assert.equal(await host.evaluate(() => window.copiedText), invite);
    for (let i = 1; i < 5; i++) {
      await action(host, 'liveNext');
      await Promise.all(people.map((p) => stage(p, 4 * i)));
      for (const p of [host, ...people]) {
        assert.equal(await p.locator('.pool-why,.ballot-row.right,.ticket').count(), 0);
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      }
      await Promise.all(people.map((p, n) => vote(p, (n + i) % 3)));
      await votes(host, 3);
      await lock(host, people);
    }
    await action(host, 'liveReveal');
    assert.equal(await a.locator('.pool-why').count(), 0);
    await action(host, 'liveRevealNow');
    for (const p of [host, ...people]) {
      await waitFor(p, '.live-review');
      assert.equal(await p.locator('.ballot-row.right').count(), 5);
      assert.equal(await p.locator('.pool-why').count(), 5);
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    const downloading = host.waitForEvent('download');
    await action(host, 'liveExport');
    const file = await downloading;
    const csv = fs.readFileSync(await file.path(), 'utf8');
    assert.equal(csv.trim().split('\n').length, 7);
    assert.match(csv, /B001,1,first,1,1,0,2,,\r\nB001,1,revote,0,2,1,3,2,1/);
    assert.match(csv, /B001,5,first,1,1,1,3,,/);
    assert(!csv.includes(invite.split('/').pop()));
    assert(!/[0-9a-f]{16}/.test(csv));
    await action(host, 'liveEnd');
    await action(host, 'liveEndNow');
    for (const p of [host, ...people]) await waitFor(p, '.live-ended');
    if (await host.evaluate(() => RD.wire.cloud)) {
      const stale = await open(invite);
      await waitFor(stale, '.live-ended');
      assert.equal(await stale.locator('#liveForm').count(), 0);
    }
    assert.equal(
      await host.evaluate(
        () => Object.keys(sessionStorage).filter((k) => k.startsWith('researchdrills:live:')).length
      ),
      0
    );
  }
);

if (!remote)
  test('a pending vote is not acknowledged while offline, reconnect is idempotent, rooms do not mix', async (t) => {
    const { start, open } = await setup(t);
    const first = await start('S336'),
      other = await start('S336');
    assert.notEqual(first.invite, other.invite);
    const p = await open(first.invite);
    await stage(p, 0);
    await p.context().setOffline(true);
    await p.locator('#liveForm .option').last().click();
    await p.click('#liveForm [type=submit]');
    await waitFor(p, '.live-ack.sending');
    await waitFor(p, '.live-warning');
    await votes(first.host, 0);
    await p.context().setOffline(false);
    await ack(p);
    await votes(first.host, 1);
    await arrivals(other.host, 0);
    await p.reload();
    await ack(p);
    await arrivals(first.host, 1);
    await action(first.host, 'liveEnd');
    await action(first.host, 'liveEndNow');
    await waitFor(p, '.live-ended');
    await action(first.host, 'liveStart');
    await arrivals(first.host, 0);
    await action(first.host, 'liveCopy');
    assert.notEqual(await first.host.evaluate(() => window.copiedText), first.invite);
    const stale = await open(first.invite);
    await waitFor(stale, '.live-ended');
    const broken = await open(first.invite + '/extra');
    await waitFor(broken, '.live-ended');
    await arrivals(first.host, 0);
  });
