'use strict';
// Provider calls are intercepted. No real credentials, inference, or charge.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const M = require('../docs/paper-model.js');
const G = require('../docs/paper-drill.js');

const key = 'browser-test-ephemeral-key';
const click = (p, action) => p.locator(`[data-do="${action}"]`).first().click();
const fill = async (p) => {
  await p.fill('#paperKey', key);
  await p.check('#paperConsent');
};
const check = async (p) => {
  const url = new URL(p.url());
  assert(!url.href.includes(key));
  assert(!(await p.content()).includes(key));
  assert(
    !(
      await p.evaluate(() => JSON.stringify([localStorage, sessionStorage, history.state]))
    ).includes(key)
  );
};
async function study(t) {
  const remote = process.env.RD_TEST_AI_URL;
  const site = remote
    ? { url: new URL(remote).origin }
    : await (await import('../cloud/preview.mjs')).preview();
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const p = await b.newPage({
    viewport: { width: 390, height: 820 },
    hasTouch: true,
    isMobile: true,
  });
  const calls = [],
    errors = [],
    submitted = [];
  const state = { mode: 'ok' };
  t.after(async () => {
    await b.close();
    if (!remote) await site.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(submitted, []);
  });
  p.setDefaultTimeout(remote ? 24000 : 8000);
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 140)));
  p.on('request', (r) => {
    if (r.method() !== 'POST') return;
    const u = new URL(r.url());
    if (['deepseek', 'qwen', 'local'].some((id) => M.provider(id).url === r.url())) return;
    if (
      remote &&
      u.origin === site.url &&
      u.pathname.startsWith('/cdn-cgi/challenge-platform/') &&
      !r.postData()?.includes(key)
    )
      return;
    submitted.push(u.origin + u.pathname);
  });
  for (const id of ['deepseek', 'qwen', 'local'])
    await p.route(M.provider(id).url, async (route) => {
      const request = route.request();
      const headers = {
        'access-control-allow-origin': site.url,
        'access-control-allow-headers': 'Content-Type,Authorization',
        'access-control-allow-methods': 'POST',
        'access-control-allow-private-network': 'true',
        'content-type': 'application/json',
      };
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      const data = request.postDataJSON();
      const items = JSON.parse(data.messages[1].content).excerpts;
      calls.push({ data, items, id, auth: request.headers().authorization });
      if (state.mode === 'stop') {
        state.release = () => route.abort().catch(() => {});
        state.started?.();
        return;
      }
      if (state.mode === 'invalid')
        return route.fulfill({ status: 401, headers, body: 'upstream-private-error' });
      const n = data.max_tokens < 1000 ? 1 : 5;
      const steps = items.slice(0, n).map((r, i) => ({
        quote: state.mode === 'unknown' ? 'Undocumented claim' : r.text,
        ref: 'Fabricated source address',
        question: `${id} item ${n}-${i} <strong>safe</strong>`,
        correct: 'Causal reasoning',
        distractors: ['Size only', 'Timing only'],
        why: 'Justification',
      }));
      const named = Object.fromEntries(
        Object.keys(JSON.parse(data.messages[1].content).focus).map((name, i) => [name, steps[i]])
      );
      return route.fulfill({
        headers,
        json: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(named) } }] },
      });
    });
  await p.goto(site.url + '/?lang=zh#paper/ai');
  await p.waitForSelector('#paperModel');
  return { p, calls, state };
}
test(
  'AI upload · consent before a direct request, source selection, regenerate, undo, clean export',
  { timeout: 90000 },
  async (t) => {
    const { p, calls } = await study(t);
    assert.equal(await p.inputValue('#paperModel'), 'deepseek');
    await p.fill('#paperKey', key);
    await p.check('#paperInspect');
    assert.equal(await p.inputValue('#paperKey'), key);
    await p.setInputFiles('#paperFile', {
      name: 'private-path.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        G.examples.zh + '\nReferences\nPRIVATE_INFO_NEVER_IN_PROMPT@example.invalid'
      ),
    });
    await p.waitForSelector('.paper-passages');
    assert.equal(calls.length, 0);
    const first = await p.locator('.paper-passages li').first().innerText();
    await p.locator('[data-paper-source]').first().uncheck();
    await click(p, 'paperRetry');
    await p.waitForSelector('#paperError:not([hidden])');
    assert.equal(calls.length, 0);
    await p.check('#paperConsent');
    await click(p, 'paperRetry');
    await p.waitForSelector('.paper-review');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].auth, 'Bearer ' + key);
    assert.equal(calls[0].id, 'deepseek');
    assert.equal(calls[0].data.model, 'deepseek-flash');
    const body = JSON.stringify(calls[0].data);
    assert(!body.includes('PRIVATE_INFO') && !body.includes('private-path') && !body.includes(key));
    assert(!body.includes(first.trim().split('\n').at(-1)));
    assert.equal(await p.inputValue('#paper-context'), calls[0].items[0].text);
    assert(!(await p.inputValue('#paper-ref')).includes('Fabricated'));
    assert.equal(await p.locator('main strong').filter({ hasText: 'safe' }).count(), 0);
    const initial = await p.inputValue('#paper-question');
    await click(p, 'paperNewAI');
    await p.waitForSelector('.paper-review');
    assert.notEqual(await p.inputValue('#paper-question'), initial);
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[0].items, calls[1].items);
    await click(p, 'paperUndo');
    assert.equal(await p.inputValue('#paper-question'), initial);
    const download = p.waitForEvent('download');
    await click(p, 'paperSave');
    const raw = fs.readFileSync(await (await download).path(), 'utf8');
    assert(
      !raw.includes('test-ephemeral') && !raw.includes('PRIVATE_INFO') && !raw.includes('sourceID')
    );
    assert.equal(JSON.parse(raw).steps.length, 5);
    await check(p);
    await click(p, 'paperReset');
    await click(p, 'paperClear');
    await p.selectOption('#paperModel', 'qwen');
    assert.equal(await p.inputValue('#paperKey'), '');
    assert(!(await p.isChecked('#paperConsent')));
    await fill(p);
    await click(p, 'paperForget');
    assert.equal(await p.inputValue('#paperKey'), '');
    assert(!(await p.isChecked('#paperConsent')));
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
);
test(
  'AI upload · automatic Qwen request, bad credentials, unverified quote, abort and explicit fallback',
  { timeout: 90000 },
  async (t) => {
    const { p, calls, state } = await study(t);
    await p.selectOption('#paperModel', 'qwen');
    await fill(p);
    state.mode = 'invalid';
    await p.setInputFiles('#paperFile', {
      name: 'sample.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from(G.examples.zh),
    });
    await p.waitForSelector('#paperError:not([hidden])');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].id, 'qwen');
    assert.equal(calls[0].data.model, 'qwen-plus');
    assert.equal(calls[0].data.enable_thinking, false);
    assert(!(await p.innerText('main')).includes('upstream-private-error'));
    assert.equal(await p.locator('.paper-review').count(), 0);
    state.mode = 'unknown';
    await click(p, 'paperRetry');
    await p.waitForSelector('#paperError:not([hidden])');
    assert.match(await p.innerText('#paperError'), /原句/);
    assert.equal(calls.length, 2);
    const started = new Promise((resolve) => {
      state.started = resolve;
    });
    state.mode = 'stop';
    await click(p, 'paperRetry');
    await p.waitForSelector('.paper-busy');
    await started;
    await click(p, 'paperCancel');
    await state.release?.();
    await p.waitForSelector('.paper-ready');
    const total = calls.length;
    await click(p, 'paperUseRules');
    await p.waitForSelector('.paper-review');
    assert.equal(await p.locator('.paper-ai-badge').count(), 0);
    assert.equal(calls.length, total);
    await click(p, 'paperUpgrade');
    await p.waitForSelector('.paper-ready');
    await click(p, 'paperDiscard');
    await p.waitForSelector('.paper-review');
    assert.equal(calls.length, total);
    await check(p);
  }
);
test(
  'AI upload · rule draft to provider mode with no second upload and no key on navigation',
  { timeout: 90000 },
  async (t) => {
    const { p, calls } = await study(t);
    await p.locator('[data-do=paperEngine][data-key=rules]').click();
    await click(p, 'paperExample');
    await p.waitForSelector('.paper-review');
    await click(p, 'paperUpgrade');
    await fill(p);
    await click(p, 'paperRetry');
    await p.waitForSelector('.paper-review');
    assert.equal(calls.length, 1);
    assert.equal(await p.locator('.paper-ai-badge').count(), 1);
    await p.locator('a.brand').click();
    await p.waitForSelector('.shelf');
    await p.goBack();
    await p.waitForSelector('.paper-review');
    await click(p, 'paperReset');
    await click(p, 'paperClear');
    if (!(await p.locator('#paperKey').count())) await p.locator('[data-key=ai]').click();
    assert.equal(await p.inputValue('#paperKey'), '');
    await check(p);
  }
);
