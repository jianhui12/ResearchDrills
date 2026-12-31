// Optional release material. Run build.py first, then print with Playwright.
'use strict';
const { chromium } = require('playwright'),
  path = require('node:path'),
  fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '../dist');
const browserHTML = pathToFileURL(path.join(root, 'ResearchDrills.html')).href;
async function print() {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  try {
    const p = await b.newPage(),
      sheet = await b.newPage({ javaScriptEnabled: false });
    for (const lang of ['zh', 'en']) {
      await p.goto(browserHTML + '?lang=' + lang);
      const codes = await p.evaluate(() => SecondLook.codes);
      for (const prefix of codes) {
        const key = prefix + '001';
        for (const team of ['student', 'host']) {
          const html = await p.evaluate(
            ([key, host]) => RD.meeting.paper(key, host),
            [key, team === 'host']
          );
          const folder = path.join(root, team, lang);
          fs.mkdirSync(folder, { recursive: true });
          await sheet.setContent(html, { waitUntil: 'load' });
          await sheet.emulateMedia({ media: 'print' });
          await sheet.pdf({
            path: path.join(folder, `ResearchDrills-${key}-${lang}-${team}.pdf`),
            format: 'A4',
            preferCSSPageSize: true,
            printBackground: true,
            tagged: true,
          });
        }
        console.log(lang, key);
      }
    }
  } finally {
    await b.close();
  }
}
print().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
