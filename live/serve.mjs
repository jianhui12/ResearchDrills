// Run with Node.js 20+ (built-ins only).
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { isIPv4 } from 'node:net';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { parseArgs } from 'node:util';
import R from '../docs/room.js';
const MAX_BODY = 1024;

const web = new URL('../docs/', import.meta.url);
const index = readFileSync(new URL('index.html', web), 'utf8');
const assets = new Set(
  Array.from(index.matchAll(/(?:src|href)="([a-z/-]+\.(?:js|css))\?/g), (match) => '/' + match[1])
);
const local = '127.0.0.1';

function addresses() {
  return Object.entries(networkInterfaces())
    .flatMap(([name, items]) =>
      items
        .filter((i) => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.'))
        .map((i) => ({ name, address: i.address }))
    )
    .sort(
      (a, b) =>
        Number(/vmware|vpn|wsl|virtual|docker|tun|vbox/i.test(a.name)) -
        Number(/vmware|vpn|wsl|virtual|docker|tun|vbox/i.test(b.name))
    );
}

// Only the loopback listener accepts host actions. The token of the host
// tab never goes into the invitation.
function service() {
  const rooms = new Map();
  function expire() {
    for (const [id, item] of rooms) {
      if (item.state.expires <= Date.now()) {
        rooms.delete(id);
        wake(id);
      }
    }
  }
  function execute(input, localAccess) {
    const { op, room, key, secret } = input;
    if (!R.validKey(key) || !R.validMember(secret) || !R.validPackets(input))
      return { error: 'invalid' };
    const guest = ['join', 'sync', 'vote'].includes(op);
    if (!localAccess && !guest) return { error: 'hostOnly' };
    if (op === 'create') {
      expire();
      for (const entry of rooms.values()) {
        if (entry.host === secret && entry.state.key === key) return R.hostView(entry.state);
      }
      if (rooms.size >= 20) return { error: 'busy' };
      const state = R.create(key);
      rooms.set(state.room, { state, host: secret, frames: input.frames });
      return R.hostView(state);
    }
    const entry = rooms.get(room);
    if (!entry || entry.state.key !== key || (!guest && entry.host !== secret))
      return { error: 'missing' };
    const { state } = entry;
    if (state.expires <= Date.now()) return { error: 'expired' };
    if (guest) {
      const joined = state.members.size;
      const data = R.respond(state, secret, input);
      if (!data.error && (joined !== state.members.size || op === 'vote')) wake(room);
      return data;
    }
    if (op === 'observe') return R.hostView(state);
    const data = R.control(state, op, input.stage);
    if (data.ended) rooms.delete(room);
    if (!data.error) wake(room, data.ended ? 'ended' : true);
    return data;
  }

  function view(input, localAccess) {
    const data = execute(input, localAccess);
    if (!data.error && data.key === 'PAPER' && !data.ended) {
      const index = Math.floor(data.stage / 4);
      if (index !== input.seen) data.frame = rooms.get(data.room).frames[index];
    }
    return data;
  }
  const listeners = new Map();
  const wake = (room, value = true) => {
    for (const finish of [...(listeners.get(room) || [])]) finish(value);
  };
  // Wake the request immediately on a change, with a heartbeat as backup.
  async function handle(input, localAccess, res) {
    const data = view(input, localAccess);
    const { op, room, wait } = input;
    if (
      data.error ||
      !['observe', 'sync'].includes(op) ||
      !wait ||
      wait.stage !== data.stage ||
      res.destroyed
    )
      return data;
    if (op === 'observe') {
      const received = data.bins[Math.min(9, Math.floor(data.stage / 2))].reduce(
        (a, b) => a + b,
        0
      );
      if (wait.joined !== data.joined || wait.received !== received) return data;
    } else if (wait.mine !== JSON.stringify(data.mine)) return data;
    const pending = listeners.get(room) || new Set();
    if (pending.size >= 240) return { error: 'busy' };
    listeners.set(room, pending);
    const changed = await new Promise((resolve) => {
      const onClose = () => finish(false);
      const timer = setTimeout(onClose, 16000);
      function finish(value) {
        pending.delete(finish);
        if (!pending.size) listeners.delete(room);
        clearTimeout(timer);
        res.off('close', onClose);
        resolve(value);
      }
      res.once('close', onClose);
      pending.add(finish);
    });
    if (changed === 'ended') return { ended: true };
    return changed && !res.destroyed ? view(input, localAccess) : data;
  }
  return {
    handle,
    expire,
    stop() {
      rooms.clear();
      for (const room of listeners.keys()) wake(room);
    },
  };
}

async function serve({ port = 8787, address = local } = {}) {
  if (
    !Number.isInteger(port) ||
    port < 0 ||
    port > 65535 ||
    !isIPv4(address) ||
    (address !== local && !addresses().some((i) => i.address === address))
  )
    throw Error('Select an IPv4 address on this computer.');
  const sessions = service();
  let cmaps;
  const sweeper = setInterval(sessions.expire, 60000);
  sweeper.unref();
  const servers = [];
  let hostURL, joinURL;
  const handler = async (req, res) => {
    const httpError = (status, error) => {
      if (!res.destroyed) {
        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ error }));
      }
    };
    try {
      const origin = 'http://' + req.headers.host;
      // Use the loopback listener for the host and a selected network adapter
      // for participants. Never accept an unrelated Host via DNS rebinding.
      const isLocal = req.socket.localAddress === local;
      if (
        (isLocal && ![hostURL, 'http://localhost:' + port].includes(origin)) ||
        (!isLocal && origin !== joinURL)
      )
        return httpError(403, 'origin');
      const pathname = new URL(req.url, origin).pathname;
      const isPaperCreation = pathname === '/api/paper';
      if (isPaperCreation || pathname === '/api/live') {
        if (isPaperCreation && !isLocal) return httpError(403, 'hostOnly');
        if (req.method !== 'POST') return httpError(405, 'method');
        if (req.headers.origin && req.headers.origin !== origin) return httpError(403, 'origin');
        let size = 0;
        const chunks = [];
        for await (const piece of req) {
          size += piece.length;
          if (size > (isPaperCreation ? 96 * MAX_BODY : MAX_BODY)) return httpError(413, 'invalid');
          chunks.push(piece);
        }
        if (req.headers['content-type']?.split(';')[0] !== 'application/json')
          return httpError(415, 'invalid');
        let input;
        try {
          input = JSON.parse(Buffer.concat(chunks).toString());
        } catch {}
        if (!input || typeof input !== 'object' || Array.isArray(input))
          return httpError(400, 'invalid');
        if (isPaperCreation !== (input.key === 'PAPER' && input.op === 'create'))
          return httpError(400, 'invalid');
        const data = await sessions.handle(input, isLocal, res);
        if (res.destroyed) return;
        const status =
          {
            invalid: 400,
            hostOnly: 403,
            missing: 404,
            full: 409,
            finished: 410,
            expired: 410,
            busy: 429,
          }[data.error] || 200;
        res.writeHead(status, {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(JSON.stringify(data));
        return;
      }
      if (!['GET', 'HEAD'].includes(req.method)) return httpError(405, 'method');
      if (isLocal && pathname.startsWith('/vendor/pdfjs/')) {
        const name = pathname.slice('/vendor/pdfjs/'.length);
        const cmap = name.match(/^cmaps\/([A-Za-z0-9_-]+\.bcmap)$/);
        let asset;
        if (cmap) {
          cmaps ??= JSON.parse(readFileSync(new URL('vendor/pdfjs/maps.json', web), 'utf8'));
          if (cmaps[cmap[1]]) asset = Buffer.from(cmaps[cmap[1]], 'base64');
        } else if (name === 'pdf.mjs' || name === 'pdf.worker.mjs')
          asset = readFileSync(new URL(pathname.slice(1), web));
        if (!asset) return httpError(404, 'missing');
        res.writeHead(200, {
          'Content-Type': cmap ? 'application/octet-stream' : 'text/javascript; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(asset);
        return;
      }
      const page = pathname === '/' || pathname === '/index.html';
      if (!page && !assets.has(pathname)) return httpError(404, 'missing');
      const content = page
        ? index.replace(
            '</head>',
            `<meta name="rd-server" content="lan">
        <meta name="rd-join" content="${joinURL}/">
        <meta name="rd-presenter" content="${isLocal ? 'yes' : 'no'}"></head>`
          )
        : readFileSync(new URL(pathname.slice(1), web));
      const type = page ? 'text/html' : pathname.endsWith('.css') ? 'text/css' : 'text/javascript';
      res.writeHead(200, {
        'Content-Type': type + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'X-Frame-Options': 'DENY',
      });
      res.end(content);
    } catch {
      httpError(500, 'unavailable');
    }
  };
  async function listen(ip) {
    const server = createServer((req, res) => void handler(req, res));
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, ip, resolve);
    });
    servers.push(server);
    port = server.address().port;
  }
  async function close() {
    clearInterval(sweeper);
    sessions.stop();
    await Promise.all(
      servers.map(
        (server) =>
          new Promise((resolve) => {
            server.close(resolve);
            server.closeAllConnections();
          })
      )
    );
  }
  try {
    await listen(local);
    hostURL = 'http://' + local + ':' + port;
    joinURL = 'http://' + address + ':' + port;
    if (address !== local) await listen(address);
    return { hostURL, joinURL, close };
  } catch (error) {
    await close();
    throw error;
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      lan: { type: 'boolean' },
      address: { type: 'string' },
      port: { type: 'string' },
      open: { type: 'boolean' },
      list: { type: 'boolean' },
    },
  });
  if (values.list) {
    for (const entry of addresses()) console.log(entry.address, entry.name);
    return;
  }
  const address = values.address || (values.lan ? addresses()[0]?.address : local);
  if (!address) throw Error('No network interface. Connect to the lab network first.');
  const app = await serve({ port: Number(values.port || 8787), address });
  const url = app.hostURL + '/?lang=zh#meet/B001';
  console.log(`ResearchDrills · Host / 主持人  ${url}`);
  if (address === local)
    console.log('Test on this device only. For trusted Wi-Fi, start with --lan.');
  else
    console.log(
      `Participants / 学员  ${app.joinURL}/  ·  ${address}\n同一局域网内扫码参加。Keep this window open. Ctrl+C to stop and clear room data.`
    );
  if (values.open) {
    const [command, ...args] =
      process.platform === 'win32'
        ? ['rundll32.exe', 'url.dll,FileProtocolHandler']
        : process.platform === 'darwin'
          ? ['open']
          : ['xdg-open'];
    const child = spawn(command, [...args, url], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.on('error', () => console.log(url));
    child.unref();
  }
  process.once('SIGINT', () => void app.close());
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

export { serve, addresses };
