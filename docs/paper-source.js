// Browser-only document reader. No upload, document renderer, embedded links,
// macros or PDF actions. Expose a small text/page representation to the editor.
(function (scope) {
  'use strict';
  const maxBytes = 25 * 1024 * 1024,
    maxChars = 440000,
    maxPages = 120,
    maxXML = 8 * 1024 * 1024;
  const textDecoder = new TextDecoder('utf-8', { fatal: true });
  const fail = (code) => {
    throw Error(code);
  };
  function clean(text) {
    return text
      .normalize('NFC')
      .replace(/[０-９％．Ａ-Ｚａ-ｚﬀ-ﬆ]/g, (x) => x.normalize('NFKC'))
      .replace(
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u00ad\u200b-\u200f\u202a-\u202e\ufeff]/gu,
        ''
      )
      .replace(/[ \t\u00a0]+/g, ' ')
      .replace(/([\p{Script=Han}]) (?=[\p{Script=Han}，。；：、！？])/gu, '$1')
      .replace(/([，。；：、！？]) (?=[\p{Script=Han}])/gu, '$1')
      .trim();
  }
  function source(blocks, kind, count, clipped = false) {
    const list = [];
    let size = 0;
    for (const item of blocks) {
      if (size >= maxChars || list.length >= 8500) {
        clipped = true;
        break;
      }
      let text = clean(item.text);
      if (!text) continue;
      if (size + text.length > maxChars) {
        text = text.slice(0, maxChars - size);
        clipped = true;
      }
      size += text.length;
      list.push({ text, page: item.page || 0, paragraph: list.length + 1 });
    }
    if (!list.length) fail(kind === 'pdf' ? 'scan' : 'empty');
    return { blocks: list, kind, count: count || list.length, size, clipped };
  }
  function fromText(text, kind = 'text') {
    return source(
      text
        .slice(0, maxChars * 2)
        .split(/(?:\r\n?|\n)+/)
        .map((text) => ({ text })),
      kind,
      0,
      text.length > maxChars * 2
    );
  }
  // Group text runs into lines and detect a repeated central gutter.
  // A spanning heading ends the previous pair of columns.
  function lines(items, width, height) {
    const parts = [];
    for (const item of items) {
      if (!item.str?.trim()) continue;
      const x = item.transform[4],
        y = height - item.transform[5];
      const h = Math.max(1, Math.abs(item.height) || Math.abs(item.transform[3]));
      if (!Number.isFinite(x + y + h + item.width)) continue;
      parts.push({ x, y, h, end: x + item.width, s: item.str });
    }
    parts.sort((a, b) => a.y - b.y || a.x - b.x);
    const rows = [];
    for (const p of parts) {
      const prior = rows.at(-1);
      if (!prior || Math.abs(p.y - prior.y) > Math.min(p.h, prior.h) * 0.37) {
        rows.push({ y: p.y, h: p.h, runs: [p] });
      } else prior.runs.push(p);
    }
    const bands = [];
    for (const row of rows) {
      let span = null;
      for (const p of row.runs.sort((a, b) => a.x - b.x)) {
        const gap = span ? p.x - span.end : 0;
        if (!span || gap > Math.max(width * 0.014, p.h * 0.85)) {
          span = { ...p };
          bands.push(span);
        } else {
          if (gap > p.h * 0.13 && !/\s$/.test(span.s) && !/^\s/.test(p.s)) span.s += ' ';
          span.s += p.s;
          span.end = Math.max(span.end, p.end);
          span.h = Math.max(span.h, p.h);
        }
      }
    }
    const right = bands.filter(
      (p) => p.x > width * 0.495 && p.x < width * 0.61 && p.end > width * 0.7
    );
    const left = bands.filter(
      (p) => p.x < width * 0.3 && p.end > width * 0.34 && p.end < width * 0.51
    );
    if (
      right.length < 3 ||
      left.length < 3 ||
      Math.min(right.length, left.length) < bands.length * 0.1
    )
      return bands;
    const gutter =
      right.map((p) => p.x).sort((a, b) => a - b)[Math.floor(right.length / 2)] - width * 0.012;
    const out = [],
      a = [],
      b = [];
    const flush = () => {
      out.push(...a, ...b);
      a.length = b.length = 0;
    };
    for (const p of bands) {
      if (p.x >= gutter) b.push(p);
      else if (p.end <= gutter + width * 0.007) a.push(p);
      else {
        flush();
        out.push(p);
      }
    }
    flush();
    return out;
  }
  const heading =
    /^(?:\d+(?:\.\d+)*[.、]?\s*)?(?:abstract|introduction|related work|method(?:s|ology)?|results?(?: and discussion)?|experiment(?:s|al setup)?|limitations?|discussion|conclusions?|references|摘要|引言|背景|研究方法|方法|结果|研究结果|实验|讨论|结论|局限性|参考文献)[:：.]?$/i;
  function paragraphs(runs, page, ignore) {
    const blocks = [];
    let current = '',
      prev = null;
    const flush = () => {
      if (current) blocks.push({ text: current, page });
      current = '';
    };
    for (const p of runs) {
      const text = clean(p.s);
      if (
        !text ||
        ignore.has(text) ||
        /^(?:(?:page|第)\s*)?\d{1,3}(?:\s*页|\s*\/\s*\d{1,3})?$/i.test(text)
      )
        continue;
      if (heading.test(text)) {
        flush();
        blocks.push({ text, page });
        prev = null;
        continue;
      }
      if (
        prev &&
        (p.y < prev.y - 2 ||
          p.y - prev.y > Math.max(prev.h, p.h) * 1.7 ||
          Math.abs(p.h - prev.h) > p.h * 0.2 ||
          /[。！？.!?]$/.test(current) ||
          current.length > 1600)
      )
        flush();
      if (current && /[A-Za-z]-$/.test(current) && /^[a-z]/.test(text))
        current = current.slice(0, -1);
      else if (current && !/[\p{Script=Han}。，、；]$/u.test(current)) current += ' ';
      current += text;
      prev = p;
    }
    flush();
    return blocks;
  }
  function pageTitle(runs) {
    const candidates = runs
      .slice(0, 26)
      .filter(
        (r) =>
          r.y <= 360 &&
          r.h >= 10 &&
          r.s.length > 3 &&
          !heading.test(clean(r.s)) &&
          !/[@©]|(?:preprint|arxiv|proceedings|accepted|https?:|doi:|university|copyright|abstract\b)/i.test(
            r.s
          )
      );
    const item = candidates.sort((a, b) => b.h - a.h || a.y - b.y)[0];
    const sizes = runs.map((r) => r.h).sort((a, b) => a - b);
    if (!item || item.h < sizes[Math.floor(sizes.length / 2)] * 1.13) return '';
    const row = runs.filter(
      (r) => Math.abs(r.y - item.y) < item.h * 1.6 && Math.abs(r.h - item.h) < item.h * 0.08
    );
    const title = clean(row.map((r) => r.s).join(' '));
    if (title.length < 5 || title.length > 120 || /[©@]|https?:/i.test(title)) return '';
    return title;
  }
  async function pdf(file, progress, signal) {
    let pdfjs;
    try {
      pdfjs = await import('./vendor/pdfjs/pdf.mjs?v=5.6.205');
    } catch {
      fail('parser');
    }
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'vendor/pdfjs/pdf.worker.mjs?v=5.6.205',
      document.baseURI
    ).href;
    const data = new Uint8Array(await file.arrayBuffer());
    const task = pdfjs.getDocument({
      data,
      isEvalSupported: false,
      disableFontFace: true,
      useSystemFonts: false,
      useWasm: false,
      maxImageSize: 1,
      verbosity: 0,
      cMapPacked: true,
      cMapUrl: new URL('vendor/pdfjs/cmaps/', document.baseURI).href,
    });
    signal?.throwIfAborted();
    const cancel = () => void task.destroy().catch(() => {});
    signal?.addEventListener('abort', cancel, { once: true });
    try {
      const doc = await task.promise;
      const pages = [],
        frequency = new Map();
      let size = 0;
      for (let i = 1; i <= Math.min(doc.numPages, maxPages) && size < maxChars; i++) {
        signal?.throwIfAborted();
        progress(i, Math.min(doc.numPages, maxPages));
        const p = await doc.getPage(i);
        const v = p.getViewport({ scale: 1 });
        const { items } = await p.getTextContent();
        const runs = lines(items, v.width, v.height);
        size += runs.reduce((n, r) => n + r.s.length, 0);
        const edges = new Set([...runs.slice(0, 2), ...runs.slice(-2)].map((r) => clean(r.s)));
        for (const word of edges) frequency.set(word, 1 + (frequency.get(word) || 0));
        pages.push(runs);
        p.cleanup();
      }
      const ignore = new Set(
        [...frequency]
          .filter(([word, n]) => word.length < 135 && n >= 3 && n >= pages.length * 0.4)
          .map(([word]) => word)
      );
      const blocks = pages.flatMap((runs, i) => paragraphs(runs, i + 1, ignore));
      if (blocks.reduce((a, b) => a + b.text.length, 0) < 50) fail('scan');
      const result = source(blocks, 'pdf', pages.length, doc.numPages > pages.length);
      result.title = pageTitle(pages[0] || []);
      return result;
    } catch (e) {
      if (e.name === 'PasswordException') fail('locked');
      if (e.message === 'scan') throw e;
      fail('pdf');
    } finally {
      signal?.removeEventListener('abort', cancel);
      await task.destroy().catch(() => {});
    }
  }
  // Word documents are ZIP archives. Read only word/document.xml, without
  // expanding other parts, following relationships or requesting remote media.
  async function documentXML(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const u16 = (i) => view.getUint16(i, true),
      u32 = (i) => view.getUint32(i, true);
    let e = bytes.length - 22;
    for (; e >= Math.max(0, bytes.length - 65557); e--) if (u32(e) === 0x06054b50) break;
    if (e < 0 || u32(e) !== 0x06054b50 || u16(e + 10) > 5000) fail('word');
    let pos = u32(e + 16);
    for (let n = 0; n < u16(e + 10); n++) {
      if (u32(pos) !== 0x02014b50) break;
      const len = u16(pos + 28);
      if (
        len === 17 &&
        textDecoder.decode(bytes.subarray(pos + 46, pos + 46 + len)) === 'word/document.xml'
      ) {
        const start = u32(pos + 42),
          raw = u32(pos + 24),
          size = u32(pos + 20),
          method = u16(pos + 10);
        if (u16(pos + 8) & 1 || u32(start) !== 0x04034b50 || ![0, 8].includes(method)) fail('word');
        if (raw > maxXML || size > maxXML) fail('large');
        const from = start + 30 + u16(start + 26) + u16(start + 28);
        if (from + size > pos) fail('word');
        const packed = bytes.subarray(from, from + size);
        if (method === 0) return textDecoder.decode(packed);
        const stream = new Blob([packed])
          .stream()
          .pipeThrough(new DecompressionStream('deflate-raw'));
        const reader = stream.getReader();
        let total = 0;
        const result = new Uint8Array(raw);
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          if (total + part.value.length > raw) {
            await reader.cancel();
            fail('large');
          }
          result.set(part.value, total);
          total += part.value.length;
        }
        if (total !== raw) fail('word');
        return textDecoder.decode(result);
      }
      pos += 46 + len + u16(pos + 30) + u16(pos + 32);
    }
    fail('word');
  }
  async function word(bytes) {
    let blocks;
    try {
      const xml = await documentXML(bytes);
      if (/<!DOCTYPE|<!ENTITY/i.test(xml)) fail('word');
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'document')
        fail('word');
      blocks = Array.from(doc.getElementsByTagNameNS('*', 'p'), (p) => ({
        text: Array.from(p.getElementsByTagNameNS('*', 't'), (node) => node.textContent).join(''),
      }));
    } catch (e) {
      fail(e.message === 'large' ? 'large' : 'word');
    }
    return source(blocks, 'docx');
  }
  async function read(file, progress = () => {}, signal) {
    if (!file?.size) fail('empty');
    if (file.size > maxBytes) fail('large');
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'pdf') return pdf(file, progress, signal);
    if (ext === 'docx') return word(new Uint8Array(await file.arrayBuffer()));
    if (!['txt', 'md', 'markdown'].includes(ext)) fail('type');
    if (file.size > 3 * 1024 * 1024) fail('large');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const utf16 =
      bytes[0] === 255 && bytes[1] === 254
        ? 'utf-16le'
        : bytes[0] === 254 && bytes[1] === 255
          ? 'utf-16be'
          : null;
    let body;
    try {
      body = (utf16 ? new TextDecoder(utf16) : textDecoder).decode(bytes);
    } catch {
      try {
        body = new TextDecoder('gb18030', { fatal: true }).decode(bytes);
      } catch {
        fail('text');
      }
    }
    if (body.includes('\0')) fail('text');
    return fromText(body, ext);
  }
  const api = { read, fromText, lines, paragraphs, clean, maxChars };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else scope.PaperSource = api;
})(globalThis);
