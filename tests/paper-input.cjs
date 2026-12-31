'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { deflateRawSync, crc32 } = require('node:zlib');
const { chromium } = require('playwright');
const G = require('../docs/paper-drill.js');
const P = require('../docs/paper-pack.js');
const S = require('../docs/paper-source.js');
// Self-contained synthetic fixtures. Never depend on an author's local files.
const sample = [
  'Comparing two ways to study',
  'Abstract',
  'We investigate whether practice helps learning.',
  'Methods',
  'We recruited 123 volunteers and randomly assigned them to two groups.',
  'Results',
  'Accuracy increased from 50% to 65% at the second test.',
  'The sample was limited to one university.',
  'References',
  'PRIVATE_APPENDIX_DO_NOT_UPLOAD@example.invalid',
];
function pdf(lines) {
  const stream = lines
    .map((s, i) => `BT /F1 ${i === 0 ? 19 : 12} Tf 42 ${720 - i * 22} Td (${s}) Tj ET\n`)
    .join('');
  let data = '%PDF-1.4\n';
  const offsets = [];
  for (const content of [
    '<</Type /Catalog /Pages 2 0 R>>',
    '<</Type /Pages /Kids [3 0 R] /Count 1>>',
    '<</Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R>>',
    '<</Type /Font /Subtype /Type1 /BaseFont /Helvetica>>',
    `<</Length ${stream.length}>>\nstream\n${stream}endstream`,
  ]) {
    offsets.push(data.length);
    data += `${offsets.length} 0 obj\n${content}\nendobj\n`;
  }
  const pos = data.length;
  data +=
    `xref\n0 6\n0000000000 65535 f \n` +
    offsets.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('') +
    `trailer\n<</Size 6 /Root 1 0 R>>\nstartxref\n${pos}\n%%EOF`;
  return Buffer.from(data);
}
function docx() {
  const xml = Buffer.from(
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      G.examples.zh
        .split('\n')
        .map((x) => `<w:p><w:r><w:t>${x}</w:t></w:r></w:p>`)
        .join('') +
      '</w:body></w:document>'
  );
  const body = deflateRawSync(xml),
    name = Buffer.from('word/document.xml');
  const start = Buffer.alloc(30);
  start.writeUInt32LE(0x04034b50);
  start.writeUInt16LE(20, 4);
  start.writeUInt16LE(8, 8);
  start.writeUInt32LE(crc32(xml), 14);
  start.writeUInt32LE(body.length, 18);
  start.writeUInt32LE(xml.length, 22);
  start.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50);
  start.copy(central, 6, 4, 30);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + name.length, 12);
  end.writeUInt32LE(start.length + name.length + body.length, 16);
  return Buffer.concat([start, name, body, central, name, end]);
}
const click = (page, action) => page.locator(`[data-do="${action}"]`).first().click();
const waitFor = (page, selector) => page.locator(selector).first().waitFor();
test(
  'paper input · a PDF, DOCX, plain text, empty scans, edits, AI handoff and quiz import stay local',
  { timeout: 105000 },
  async (t) => {
    const publicUrl = process.env.RD_PAPER_INPUT_URL;
    const server = publicUrl ? null : await (await import('../cloud/preview.mjs')).preview();
    const base = publicUrl ? new URL(publicUrl).origin : server.url;
    const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
    const page = await browser.newPage({ viewport: { width: 390, height: 860 } });
    const external = [],
      posts = [],
      errors = [];
    t.after(async () => {
      await browser.close();
      if (server) await server.close();
    });
    page.setDefaultTimeout(publicUrl ? 30000 : 9000);
    page.on('request', (r) => {
      const url = new URL(r.url());
      if (url.protocol.startsWith('http') && url.origin !== base) external.push(url.origin);
      if (r.method() !== 'POST') return;
      // The public hosting edge can perform a same-origin browser check.
      // Count every other POST as a failure, including unknown endpoints.
      if (
        publicUrl &&
        url.origin === base &&
        url.pathname.startsWith('/cdn-cgi/challenge-platform/')
      ) {
        const body = r.postDataBuffer() || Buffer.alloc(0);
        for (const marker of [
          'PRIVATE_APPENDIX_DO_NOT_UPLOAD',
          '%PDF-',
          'simple.pdf',
          'volunteers and randomly',
          '大学英语词汇',
          '同一所大学',
          'Changed test question',
          'Team & Lab',
        ]) {
          if (body.includes(marker)) errors.push('document marker found in browser check');
        }
        return;
      }
      posts.push(url.pathname);
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            window.copied = text;
          },
        },
      })
    );
    const open = async () => {
      await page.goto(base + '/?lang=zh#paper');
      await page.reload();
      await waitFor(page, '#paperDrop');
    };
    async function file(name, buffer) {
      await open();
      await page.setInputFiles('#paperFile', {
        name,
        buffer,
        mimeType: 'application/octet-stream',
      });
    }
    await file('simple.pdf', pdf(sample));
    await waitFor(page, '.paper-review');
    assert.equal(await page.inputValue('#paper-title'), sample[0]);
    assert.equal(await page.inputValue('#paper-ref'), 'PDF 第 1 页');
    assert(!(await page.innerText('main')).includes('PRIVATE_APPENDIX'));
    await page.locator('nav [data-key="2"]').click();
    assert.match(await page.inputValue('#paper-question'), /百分点/);
    assert((await page.inputValue('#paper-why')).includes('15'));
    await file('image.pdf', pdf([]));
    await waitFor(page, '#paperError:not([hidden])');
    assert.match(await page.innerText('#paperError'), /扫描件/);
    await file('paper.docx', docx());
    await waitFor(page, '.paper-review');
    assert.equal(await page.inputValue('#paper-title'), G.examples.zh.split('\n')[0]);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await file('old.doc', Buffer.from('unsupported'));
    await waitFor(page, '#paperError:not([hidden])');
    assert.match(await page.innerText('#paperError'), /DOCX/);
    await file('study.md', Buffer.from(G.examples.zh));
    await waitFor(page, '.paper-review');
    await open();
    await page.locator('[data-do=paperTab][data-key=paste]').click();
    await page.fill('#paperText', 'Not enough to prepare five questions.');
    await click(page, 'paperGenerate');
    await waitFor(page, '#paperError:not([hidden])');
    await page.fill('#paperText', G.examples.zh);
    await click(page, 'paperGenerate');
    await waitFor(page, '.paper-review');
    const initial = await page.inputValue('#paper-question');
    const q = P.clean(G.draft(G.evidence(S.fromText(G.examples.zh), 'zh'), 'zh')).steps[0];
    await click(page, 'paperAI');
    await click(page, 'paperSingleCopy');
    const prompt = await page.evaluate(() => window.copied);
    assert(prompt.includes('研究问题') && !prompt.includes('68%'));
    await page.fill('#paperJSON', JSON.stringify({ ...q, question: 'Changed test question' }));
    await click(page, 'paperSingleLoad');
    assert.equal(await page.inputValue('#paper-question'), 'Changed test question');
    await click(page, 'paperUndo');
    assert.equal(await page.inputValue('#paper-question'), initial);
    await page.fill('#paper-option1', await page.inputValue('#paper-option0'));
    await click(page, 'paperHost');
    await waitFor(page, '#paperError:not([hidden])');
    assert.match(await page.innerText('#paperError'), /互不相同/);
    await open();
    await click(page, 'paperImport');
    await page.fill('#paperJSON', '{"format":"other"}');
    await click(page, 'paperLoad');
    assert.match(await page.innerText('#paperFormError'), /JSON/);
    const quiz = P.clean(G.draft(G.evidence(S.fromText(G.examples.zh), 'zh'), 'zh'));
    quiz.title = '<em>Team & Lab</em>';
    const json = JSON.stringify({ format: 'researchdrills-paper-v1', ...quiz });
    await page.fill('#paperJSON', '```json\n' + json + '\n```');
    await click(page, 'paperLoad');
    assert.equal(await page.inputValue('#paper-title'), quiz.title);
    assert.equal(await page.locator('main em').count(), 0);
    assert(
      await page.evaluate(
        () => ![localStorage, sessionStorage].some((s) => JSON.stringify(s).includes('Team & Lab'))
      )
    );
    assert.deepEqual(external, []);
    assert.deepEqual(posts, []);
    assert.deepEqual(errors, []);
  }
);
