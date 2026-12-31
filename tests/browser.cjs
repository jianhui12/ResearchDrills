// Optional smoke test. Build first, then run with Playwright and its Chromium browser.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

const file = pathToFileURL(path.resolve(__dirname, '../dist/ResearchDrills.html')).href;
const action = (name) => '[data-do="' + name + '"]';
const submit = 'button[type="submit"]';

test('offline player, rewind, lab notebook and authoring round-trip', async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  t.after(() => browser.close());
  const p = await browser.newPage({ locale: 'zh-CN', viewport: { width: 390, height: 844 } });
  const errors = [],
    requests = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/^https?:/, (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  const click = (s) => p.locator(s).first().click({ timeout: 4500 });
  const act = (name) => click(action(name));
  const choose = async (id) => {
    await click('.exp-row[data-key="' + id + '"]');
    await click('dialog .option');
    await click('dialog ' + submit);
    await p.waitForSelector('.finding');
  };
  const finish = async (status) => {
    await act('decide');
    await click('#conclude .option');
    await click('#conclude ' + submit);
    await p.waitForSelector('.summary .' + status);
  };
  await p.goto(file + '?lang=zh#play/retrieval');
  await click('#belief .option');
  await act('language');
  assert.equal(await p.locator('#belief input:checked').count(), 1);
  await click('#belief ' + submit);
  await choose('trace');
  await act('again');
  await choose('restore');
  await act('again');
  await choose('shuffle');
  await finish('missing');
  await click('[data-do="rewind"][data-step="2"]');
  await act('doRewind');
  await p.waitForSelector('.exp-row');
  assert.equal(await p.locator('.exp-row:disabled').count(), 2);
  await choose('neutral');
  await finish('supported');
  await p.reload();
  await p.waitForSelector('.route-pair');
  assert.equal(await p.locator('.route-pair .verdict').count(), 2);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await act('fork');
  for (const [name, value] of Object.entries({
    test: 'Independent sample',
    hypothesis: 'Improves accuracy',
    method: 'Recheck two matched sets',
    stop: 'No gain',
  }))
    await p.fill('#fork [name="' + name + '"]', value);
  await click('#fork ' + submit);
  await click('nav a[href="#log"]');
  await act('convert');
  await p.waitForSelector('#author');
  assert.equal(await p.inputValue('[name=reading0]'), '');
  await p.fill('[name=reading0]', '5 of 10 in both groups');
  await p.selectOption('[name=answer0]', '1');
  await p.selectOption('[name=best]', '1');
  await p.fill('[name=lesson]', 'This comparison did not improve accuracy.');
  await p.fill('[name=source]', 'Simulated example.');
  await p.reload();
  assert.equal(await p.inputValue('[name=source]'), 'Simulated example.');
  await click('#author ' + submit);
  await p.waitForSelector('#belief');
  await click('nav a[href="#home"]');
  const download = p.waitForEvent('download');
  await act('exportCase');
  await p.locator('#importFile').setInputFiles(await (await download).path());
  await act('confirmImport');
  await p.waitForSelector('#belief');
  assert.equal(await p.locator('.lab-title h1').innerText(), 'Independent sample');
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
});
