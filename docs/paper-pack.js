// The editor owns evidence notes. Only the fields below may leave it.
// One public question per packet. The separate answer packet is only
// returned after the host advances to debrief.
(function (scope) {
  'use strict';
  const limits = { title: 120, context: 420, question: 220, option: 190, why: 380, ref: 64 };
  const key = 'PAPER';
  const labels = (lang) =>
    lang === 'zh'
      ? ['研究问题', '研究设计', '主要发现', '证据边界', '下一步']
      : ['Question', 'Design', 'Finding', 'Scope', 'Next test'];
  function field(value, name) {
    if (
      typeof value !== 'string' ||
      !value.trim() ||
      value.trim().length > limits[name] ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value)
    )
      throw Error(name);
    return value.trim();
  }
  function question(q, debrief = true) {
    if (!q || !Array.isArray(q.options) || q.options.length !== 3) throw Error('option');
    const options = q.options.map((value) => field(value, 'option'));
    if (
      new Set(options.map((x) => x.normalize('NFKC').toLowerCase().replace(/\s+/g, ''))).size !== 3
    )
      throw Error('duplicate');
    const result = {
      context: field(q.context, 'context'),
      question: field(q.question, 'question'),
      options,
    };
    if (debrief) {
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 2) throw Error('answer');
      Object.assign(result, {
        answer: q.answer,
        why: field(q.why, 'why'),
        ref: field(q.ref, 'ref'),
      });
    }
    return result;
  }
  function clean(draft) {
    if (!Array.isArray(draft?.steps) || draft.steps.length !== 5) throw Error('steps');
    const steps = draft.steps.map((q) => question(q));
    if (new Set(steps.map((q) => q.context + '\n' + q.question)).size !== 5) throw Error('repeat');
    return { title: field(draft.title, 'title'), steps };
  }
  const encode = new TextEncoder();
  const decode = new TextDecoder('utf-8', { fatal: true });
  function url64(bytes) {
    let text = '';
    for (const b of bytes) text += String.fromCharCode(b);
    return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function bytes(text) {
    if (!/^[A-Za-z0-9_-]+$/.test(text)) throw Error('format');
    return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) =>
      c.charCodeAt(0)
    );
  }
  function validAccess(value, cloud) {
    return cloud
      ? typeof value === 'string' && /^[A-Za-z0-9_-]{21}[AQgw]$/.test(value)
      : value === 'lan';
  }
  const aad = (index) => encode.encode('ResearchDrills/paper/1/' + index);
  const importKey = (raw) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  async function pack(draft, cloud) {
    const d = clean(draft);
    const parts = d.steps.map((q) => ({ title: d.title, item: question(q, false) }));
    parts.push(d);
    // A new key per room and a separate IV for each independent packet.
    // The key stays in the link fragment, never in an API request.
    const k = cloud
      ? await crypto.subtle.generateKey({ name: 'AES-GCM', length: 128 }, true, ['encrypt'])
      : null;
    const access = cloud ? url64(new Uint8Array(await crypto.subtle.exportKey('raw', k))) : 'lan';
    const frames = await Promise.all(
      parts.map(async (part, i) => {
        const data = encode.encode(JSON.stringify(part));
        if (!cloud) return url64(data);
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const ciphertext = await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv, additionalData: aad(i) },
          k,
          data
        );
        const frame = new Uint8Array(iv.length + ciphertext.byteLength);
        frame.set(iv);
        frame.set(new Uint8Array(ciphertext), iv.length);
        return url64(frame);
      })
    );
    return { access, frames };
  }
  async function unpack(frame, index, access, cloud) {
    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index > 5 ||
      !validAccess(access, cloud) ||
      typeof frame !== 'string' ||
      frame.length > 46080
    )
      throw Error('packet');
    const input = bytes(frame);
    const plain = cloud
      ? await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: input.subarray(0, 12), additionalData: aad(index) },
          await importKey(bytes(access)),
          input.subarray(12)
        )
      : input;
    const data = JSON.parse(decode.decode(plain));
    if (index === 5) return { key, ...clean(data) };
    const steps = Array(5).fill(null);
    steps[index] = question(data.item, false);
    return { key, title: field(data.title, 'title'), steps };
  }
  const api = { key, labels, limits, clean, question, pack, unpack, validAccess };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else scope.PaperPack = api;
})(globalThis);
