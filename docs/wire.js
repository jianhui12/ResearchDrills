// A paper host can include one reviewed packet set at creation.
// Votes never contain the paper, personal notebook or source evidence.
(function () {
  'use strict';
  const R = window.DrillRoom;
  const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.content;
  const lan = meta('rd-server') === 'lan';
  const cloud = meta('rd-server') === 'cloud';
  const managed = lan || cloud;
  const cloudURL = 'https://researchdrills-live.suppleblimp128.chatgpt.site/';
  const pages =
    location.origin === 'https://jianhui12.github.io' &&
    location.pathname.startsWith('/ResearchDrills/');
  const joinBase = () => (lan ? meta('rd-join') : new URL('./', location.href).href);
  const presenter = !lan || meta('rd-presenter') === 'yes';

  // LAN uses long polling. The hosted endpoint uses short HTTPS requests. Cancel only our own
  // obsolete request, never allow an older response to replace a newer one.
  function server({ host, key, room, secret, receive, status, paper }) {
    let closed = false,
      sequence = 0,
      controller,
      timer,
      failures = 0;
    let next = { op: host ? (room ? 'observe' : 'create') : 'join' };
    if (paper?.frames) next.frames = paper.frames;
    let seen;
    async function run() {
      if (closed) return;
      clearTimeout(timer);
      const id = ++sequence;
      controller?.abort();
      const aborter = (controller = new AbortController());
      const timeout = setTimeout(() => aborter.abort(), next.wait ? 22500 : cloud ? 12000 : 6500);
      try {
        const response = await fetch(next.frames ? '/api/paper' : '/api/live', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          credentials: 'omit',
          body: JSON.stringify({ ...next, key, room, secret, seen }),
          signal: aborter.signal,
        });
        const data = await response.json();
        if (closed || sequence !== id) return;
        if (data.ended || data.error) {
          if (data.error === 'busy' || response.status >= 500) throw Error('busy');
          receive(data);
          return;
        }
        if (!room && host && R.validRoom(data.room)) room = data.room;
        if (!R.validView(data, room, key, host)) throw Error('response');
        if (paper) {
          const index = Math.floor(data.stage / 4);
          if (seen !== index) {
            try {
              const deck = await PaperPack.unpack(data.frame, index, paper.access, cloud);
              if (closed || sequence !== id) return;
              paper.deck = deck;
              paper.frames = null;
              seen = index;
            } catch {
              if (!closed && sequence === id) receive({ error: 'invalid' });
              return;
            }
          }
          delete data.frame;
        }
        failures = 0;
        const wait = { stage: data.stage };
        if (host) {
          wait.joined = data.joined;
          wait.received = R.count(data.bins[R.position(data.stage).slot]);
        } else wait.mine = JSON.stringify(data.mine);
        next = { op: host ? 'observe' : 'sync' };
        if (lan) next.wait = wait;
        receive(data);
        status('online');
        if (!closed && sequence === id) {
          const delay = lan
            ? 20
            : document.hidden
              ? 8000
              : data.stage === 20
                ? 3500
                : host
                  ? 850
                  : 1150;
          timer = setTimeout(run, delay);
        }
      } catch {
        if (closed || sequence !== id) return;
        failures++;
        status(failures > 2 ? 'blocked' : 'retry');
        if (next.wait) delete next.wait;
        timer = setTimeout(run, Math.min(5000, 500 * 2 ** Math.min(4, failures)));
      } finally {
        clearTimeout(timeout);
      }
    }
    function retry() {
      if (next.wait) delete next.wait;
      run();
    }
    function stop() {
      closed = true;
      clearTimeout(timer);
      controller?.abort();
    }
    run();
    return {
      send(message) {
        next = message;
        run();
      },
      retry,
      stop,
    };
  }

  // Load the vendored client only for a direct meeting. Solo play, offline
  // projection and local Wi-Fi rooms never need a signalling connection.
  let library;
  function loadPeer() {
    if (window.Peer) return Promise.resolve();
    if (!library)
      library = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'vendor/peer.js?v=0.5.0';
        script.onload = () => (window.Peer ? resolve() : reject(Error('peer')));
        script.onerror = () => reject(Error('script'));
        document.head.append(script);
      }).catch((error) => {
        library = null;
        throw error;
      });
    return library;
  }
  // The public signalling ID is distinct from the invitation capability.
  async function peerID(room) {
    const bytes = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode('research-drills/v1/' + room)
    );
    return (
      'rd3-' + Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
    );
  }
  const channel = 'rd-v1';
  function direct({ host, key, room, secret, state, receive, status, persist }) {
    let peer,
      upstream,
      timer,
      watchdog,
      pulse,
      closed = false;
    let generation = 0,
      failures = 0,
      lastHeard = 0,
      queued = null;
    const guests = new Map();
    function clear() {
      generation++;
      clearTimeout(timer);
      clearTimeout(watchdog);
      clearInterval(pulse);
      upstream = null;
      guests.clear();
      const old = peer;
      peer = null;
      try {
        old?.destroy();
      } catch {}
    }
    function stop() {
      closed = true;
      clear();
    }
    function fail() {
      if (closed) return;
      clear();
      failures++;
      if (failures >= 6) {
        status('paused');
        return;
      }
      status(failures >= 3 ? 'blocked' : 'retry');
      timer = setTimeout(
        connect,
        Math.min(10000, 700 * 2 ** Math.min(4, failures)) + Math.random() * 300
      );
    }
    function ready() {
      failures = 0;
      clearTimeout(watchdog);
      status('online');
    }
    function post(conn, data) {
      if (!conn?.open) return false;
      try {
        conn.send(data);
        return true;
      } catch {
        return false;
      }
    }
    function publish() {
      persist(state);
      receive(R.hostView(state));
    }
    function attach(conn, g) {
      if (
        closed ||
        !host ||
        conn.label !== channel ||
        conn.serialization !== 'json' ||
        guests.size >= 2 * R.capacity
      ) {
        conn.close();
        return;
      }
      guests.set(conn, null);
      const deadline = setTimeout(() => {
        if (!guests.get(conn)) {
          guests.delete(conn);
          conn.close();
        }
      }, 10000);
      const forget = () => {
        clearTimeout(deadline);
        guests.delete(conn);
      };
      conn.on('close', forget);
      conn.on('error', forget);
      conn.on('data', (msg) => {
        if (closed || g !== generation || !guests.has(conn) || !msg) return;
        let id = guests.get(conn);
        if (!id) {
          if (
            msg.op !== 'join' ||
            msg.key !== key ||
            msg.room !== room ||
            !R.validMember(msg.secret)
          ) {
            post(conn, { error: 'missing' });
            return;
          }
          clearTimeout(deadline);
          id = msg.secret;
          guests.set(conn, id);
        }
        // Use the connection's own visitor ID. Ignore attempts to select a
        // different ballot, change slides or read presenter data.
        const before = state.members.size;
        const data = R.respond(state, id, msg);
        post(conn, data);
        if (data.error) return;
        if (before !== state.members.size || msg.op === 'vote') {
          publish();
          if (msg.op === 'vote') {
            for (const [other, who] of guests)
              if (other !== conn && who === id) post(other, R.guestView(state, id));
          }
        }
      });
    }
    function join(target, g) {
      const conn = (upstream = peer.connect(target, {
        label: channel,
        reliable: true,
        serialization: 'json',
      }));
      if (!conn) {
        fail();
        return;
      }
      const lost = () => {
        if (g === generation) fail();
      };
      conn.on('close', lost);
      conn.on('error', lost);
      conn.on('open', () => {
        if (g !== generation) return;
        if (!post(conn, { op: 'join', room, key, secret })) lost();
      });
      conn.on('data', (data) => {
        if (g !== generation) return;
        if (data?.ended || data?.error) {
          receive(data);
          return;
        }
        if (!R.validView(data, room, key, false)) {
          lost();
          return;
        }
        lastHeard = Date.now();
        ready();
        receive(data);
        if (closed) return;
        if (queued) {
          if (data.stage !== queued.stage || data.mine[queued.stage / 2] !== null) queued = null;
          else if (!post(conn, queued)) lost();
        }
        if (!pulse)
          pulse = setInterval(() => {
            if (Date.now() - lastHeard > 18000 || !post(conn, { op: 'sync' })) lost();
          }, 6000);
      });
    }
    async function connect() {
      if (closed) return;
      clear();
      pulse = null;
      const g = generation;
      if (!window.RTCPeerConnection || !crypto.subtle) {
        status('unsupported');
        return;
      }
      if (navigator.onLine === false) {
        fail();
        return;
      }
      watchdog = setTimeout(() => {
        if (g === generation) fail();
      }, 14000);
      try {
        const [target] = await Promise.all([peerID(room), loadPeer()]);
        if (g !== generation) return;
        const instance = (peer = new window.Peer(host ? target : 'rd3g-' + R.random(), {
          secure: true,
          debug: 0,
        }));
        const lost = () => {
          if (g === generation) fail();
        };
        instance.on('error', (error) => {
          if (host && ['webrtc', 'peer-unavailable'].includes(error.type)) return;
          lost();
        });
        instance.on('disconnected', lost);
        instance.on('close', lost);
        instance.on('call', (call) => call.close());
        instance.on('connection', (conn) => {
          if (g === generation) attach(conn, g);
        });
        instance.on('open', () => {
          if (g !== generation) return;
          if (host) {
            publish();
            ready();
          } else join(target, g);
        });
      } catch {
        if (g === generation) fail();
      }
    }
    function send(message) {
      if (closed) return;
      if (!host) {
        queued = message;
        if (!post(upstream, message)) connect();
        return;
      }
      const data = R.control(state, message.op, message.stage);
      if (data.error) {
        receive(data);
        return;
      }
      if (!data.ended) persist(state);
      for (const [conn, id] of guests) {
        if (id) post(conn, data.ended ? { ended: true } : R.guestView(state, id));
      }
      if (data.ended) {
        // Let the ordered channels drain the final notification before closing.
        closed = true;
        setTimeout(clear, 500);
      }
      receive(data);
    }
    connect();
    return {
      send,
      retry() {
        failures = 0;
        connect();
      },
      stop: () => {
        if (!closed) stop();
      },
    };
  }
  RD.wire = {
    lan,
    cloud,
    managed,
    pages,
    cloudURL,
    joinBase,
    presenter,
    open: managed ? server : direct,
  };
})();
