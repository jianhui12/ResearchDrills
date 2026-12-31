// Build a dependency-free Worker from the actual ResearchDrills player.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const root = new URL('../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');
function bundle() {
  let index = read('docs/index.html');
  const scripts = [],
    styles = [];
  index = index
    .replace(/<script src="([a-z/-]+\.js)\?v=[\d.]+"><\/script>\s*/g, (_, name) => {
      scripts.push(read('docs/' + name));
      return '';
    })
    .replace(/<link rel="stylesheet" href="([a-z-]+\.css)\?v=[\d.]+">\s*/g, (_, name) => {
      styles.push(read('docs/' + name));
      return '';
    });
  if (
    !scripts.length ||
    !styles.length ||
    index.includes('script src=') ||
    index.includes('rel="stylesheet"')
  )
    throw Error('Unexpected assets in docs/index.html');
  // A scan during a rolling deploy must never mix different player versions.
  const js = scripts.join('\n;\n').replace(/<\/script/gi, '<\\/script');
  const css = styles.join('\n').replace(/<\/style/gi, '<\\/style');
  index = index
    .replace(
      '</head>',
      () => `<meta name="rd-server" content="cloud">\n<style>${css}</style>\n</head>`
    )
    .replace('</body>', () => `<script nonce="__RD_SCRIPT_NONCE__">${js}</script>\n</body>`)
    .replace(
      '<title>ResearchDrills · 科研挑战</title>',
      '<title>ResearchDrills Live · 实时组会</title>'
    )
    .replace(
      'Choose experiments on a limited budget. Predict before the evidence appears. Try a daily evidence challenge, host a lab meeting or build a drill.',
      'Scan to vote in a live research meeting. 扫码答题，自动汇总，讨论后再投。'
    );
  const code = read('cloud/worker.mjs')
    .replace(
      "import R from '../docs/room.js';",
      () =>
        `const R=(()=>{const module={exports:{}};\n${read('docs/room.js')}\nreturn module.exports;})();`
    )
    .replace(/export \{ handle \};\s*$/, '');
  const pdfFiles = {
    'pdf.mjs': read('docs/vendor/pdfjs/pdf.mjs'),
    'pdf.worker.mjs': read('docs/vendor/pdfjs/pdf.worker.mjs'),
    maps: JSON.parse(read('docs/vendor/pdfjs/maps.json')),
  };
  return (
    code +
    `\nconst pdfFiles=${JSON.stringify(pdfFiles)};\nconst page=${JSON.stringify(index)};\nexport default { fetch(request,env){return handle(request,env,page,Date.now(),pdfFiles);} };\n`
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const code = bundle();
  const worker = new URL('dist/server/index.js', root);
  const manifest = new URL('.openai/hosting.json', root);
  const built = new URL('dist/.openai/hosting.json', root);
  mkdirSync(new URL('dist/server/', root), { recursive: true });
  writeFileSync(worker, code);
  if (existsSync(manifest)) {
    const config = JSON.parse(readFileSync(manifest, 'utf8'));
    if (config.d1 !== 'DB' || config.static || !config.project_id)
      throw Error('Invalid hosting manifest');
    mkdirSync(new URL('dist/.openai/', root), { recursive: true });
    copyFileSync(manifest, built);
  }
  const { default: app } = await import(
    'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
  );
  const health = await app.fetch(new Request('https://example.org/api/health'), {});
  if (!health.ok || (await health.json()).version !== 1) throw Error('Invalid worker');
  console.log('Built and checked dist/server/index.js', Buffer.byteLength(code), 'bytes');
}

export { bundle };
