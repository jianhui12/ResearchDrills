'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const S = require('../docs/second.js');
const file = pathToFileURL(path.resolve(__dirname, '../dist/ResearchDrills.html')).href;
const act = (p, k) => p.locator(`[data-do="${k}"]`).first().click();
const option = (p, n) => p.locator('#lookForm .option').nth(n).click();
const commit = (p) => p.locator('#lookForm [type="submit"]').click();
async function downloads(p, k) {
  const waiting = p.waitForEvent('download');
  await act(p, k);
  const dl = await waiting;
  return fs.readFileSync(await dl.path(), 'utf8');
}
async function users(t) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const errors = [],
    requests = [];
  t.after(async () => {
    await browser.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
  });
  return async (route, lang = 'en', width = 1280) => {
    const p = await browser.newPage({ viewport: { width, height: 820 } });
    p.setDefaultTimeout(5500);
    p.on('pageerror', (error) => errors.push(error.message));
    await p.route(/^https?:/, (r) => {
      requests.push(r.request().url());
      return r.abort();
    });
    await p.goto(file + '?lang=' + lang + '#' + route);
    return p;
  };
}
test('two participants, one projector and no server', async (t) => {
  const open = await users(t);
  const host = await open('meet/R001', 'zh');
  const first = await open('join/R001', 'zh', 375);
  const second = await open('join/R001', 'en', 320);
  assert.equal(await host.locator('.join-qr').count(), 1);
  await act(host, 'sheet');
  const worksheet = await downloads(host, 'studentFile');
  const key = await downloads(host, 'hostFile');
  assert(!worksheet.includes('<script'));
  assert(!worksheet.includes('参考选择'));
  assert.equal(key.match(/参考选择/g).length, 5);
  const deck = await host.evaluate(() => RD.looks.deck('R001'));
  for (const q of deck.steps) {
    assert(!worksheet.includes(q.why));
    assert(key.includes(q.why));
  }
  await act(host, 'close');
  for (let i = 0; i < 5; i++) {
    const questions = await first.locator('#lookForm .option span').allTextContents();
    assert.deepEqual(questions, deck.steps[i].options);
    assert.equal(await host.locator('.project-choices span').count(), 3);
    assert(!(await first.locator('body').innerText()).includes(deck.steps[i].why));
    assert.equal(await second.locator('.sure-group,textarea').count(), 0);
    await Promise.all([option(first, i % 3), option(second, (i + 1) % 3)]);
    await Promise.all([commit(first), commit(second), act(host, 'nextSlide')]);
  }
  const a = await first.locator('.ticket b').innerText(),
    b = await second.locator('.ticket b').innerText();
  assert.deepEqual(S.ballot('R001', a), [0, 1, 2, 0, 1]);
  assert.deepEqual(S.ballot('R001', b), [1, 2, 0, 1, 2]);
  assert.equal(await host.locator('.right').count(), 0);
  assert(!(await host.locator('body').innerText()).includes(deck.steps[0].why));
  await act(host, 'importSlips');
  await host
    .locator('#slips textarea')
    .fill(`私人标签 ${a}\n${a}\n${b}\n${S.issue('M001', [1, 2, 1, 2, 0])}\nR001-BBCCD-223333`);
  await host.locator('#slips [type=submit]').click();
  assert.match(await host.locator('.upload-count').innerText(), /新增 2 .*重复 1 .*其他题号 1 .*无效 1/);
  assert(!(await host.evaluate(() => JSON.stringify(sessionStorage).includes('私人标签'))));
  const stats = await downloads(host, 'exportTotals');
  assert(!stats.includes(a) && !stats.includes('私人标签'));
  assert(stats.includes('R001,1,1,1,0,2'));
  await act(host, 'revealGroup');
  assert.equal(await host.locator('.pool-why').count(), 0);
  await act(host, 'showGroup');
  assert.equal(await host.locator('.pool-why').count(), 5);
  assert.equal(await host.locator('.ballot-row.right').count(), 5);
  await act(host, 'hideAnswers');
  assert.equal(await host.locator('.pool-why').count(), 0);
  await host.reload();
  await act(host, 'pool');
  assert.match(await host.locator('.pool h2').innerText(), /2/);
  await act(host, 'clearSlips');
  await act(host, 'confirmClear');
  assert.match(await host.locator('.pool h2').innerText(), /0/);
  await act(first, 'otherGuest');
  await act(first, 'newGuest');
  assert.equal(await first.locator('#lookForm').count(), 1);
});
test('resume, high-confidence misses, bilingual notes, recap export and notebook isolation', async (t) => {
  const open = await users(t);
  const p = await open('looks', 'zh', 390);
  await act(p, 'findKey');
  await p.fill('#roundLookup input', 'm001');
  await p.click('#roundLookup [value="round"]');
  await option(p, 2);
  await p.click('#lookForm .sure-group label:last-child span');
  await p.click('#lookForm .notes summary');
  const note = 'my <script>private</script> comment';
  await p.fill('#lookForm textarea', note);
  await act(p, 'language');
  assert.equal(await p.inputValue('#lookForm textarea'), note);
  assert.equal(await p.locator('#lookForm input:checked').count(), 2);
  await commit(p);
  await p.reload();
  assert.equal(await p.locator('#lookForm').getAttribute('data-index'), '1');
  for (const n of [0, 1, 1, 2]) {
    await option(p, n);
    await commit(p);
  }
  await p.waitForSelector('.look-summary');
  assert.equal(await p.locator('.memo').innerText(), note);
  assert.equal(await p.locator('.memo script').count(), 0);
  await act(p, 'focusWrong');
  assert.equal(await p.locator('.look-row details[open]').count(), 1);
  const transcript = await downloads(p, 'exportLook');
  assert(transcript.includes('M001') && transcript.includes('Very sure'));
  await p.reload();
  await p.waitForSelector('.look-summary');
  await p.click('nav a[href="#log"]');
  await p.click('[data-do="filter"][data-key="looks"]');
  assert.equal(await p.locator('.log-row').count(), 1);
  await act(p, 'removeLook');
  await act(p, 'removeLookNow');
  assert.equal(await p.locator('.log-row').count(), 0);
});
test('a discussion question can become an unmeasured branch, then a draft after a reload', async (t) => {
  const open = await users(t);
  const p = await open('daily', 'zh', 1024);
  await p.waitForSelector('#lookForm');
  const key = await p.locator('#lookForm').getAttribute('data-key');
  assert(S.valid(key));
  for (const i of [2, 1, 0, 2, 1]) {
    await option(p, i);
    await commit(p);
  }
  await p.waitForSelector('.look-summary');
  const question = await p.locator('.branch-tip p').innerText();
  await act(p, 'fork');
  assert.equal(await p.locator('#fork .tip').innerText(), question);
  for (const [field, value] of Object.entries({
    test: 'New pilot',
    hypothesis: 'A larger gain',
    method: 'Hold the budget fixed',
    stop: 'Smaller gain',
  })) {
    await p.fill(`#fork [name=${field}]`, value);
  }
  await p.click('#fork [type=submit]');
  await p.click('nav a[href="#log"]');
  await p.reload();
  const note = await downloads(p, 'exportFork');
  assert(note.includes(question) && note.includes('未测'));
  await act(p, 'editFork');
  assert.equal(await p.inputValue('#fork [name=test]'), 'New pilot');
  await act(p, 'close');
  await act(p, 'convert');
  assert.equal(await p.inputValue('#author [name=reading0]'), '');
  assert.equal(await p.inputValue('#author [name=source]'), '');
  const context = await p.inputValue('#author [name=context]');
  assert(context.includes(question) && context.includes(key));
});
