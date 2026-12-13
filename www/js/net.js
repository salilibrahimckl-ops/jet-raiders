// Jet Raiders — networking: phone-hosted P2P (WebRTC via PeerJS) or cloud relay (WebSocket)
'use strict';
const NET_PREFIX = 'jetraiders-v1-';

const Net = {
  kind: null, role: null, peer: null, ws: null, conns: new Map(), conn: null, nextCid: 2, myCid: 0,
  onJoin: null, onMsg: null, onLeave: null, onClose: null,

  loadPeer() {
    if (window.Peer) return Promise.resolve();
    const load = (src) => new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
    return load('lib/peerjs.min.js').catch(() => load('https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'))
      .then(() => { if (!window.Peer) throw new Error('no peer'); })
      .catch(() => { throw new Error('Could not load the online module. Check your internet connection.'); });
  },

  relayUrl() {
    let u = (localStorage.getItem('jr_relay') || '').trim();
    if (!u && (location.protocol === 'http:' || (location.protocol === 'https:' && !/^localhost$|github\.io$/.test(location.hostname)))) u = location.host;
    if (!u) return '';
    if (!/^wss?:\/\//.test(u)) u = (/^http:/.test(u) || location.protocol === 'http:' && !/^https:/.test(u) ? 'ws://' : 'wss://') + u.replace(/^https?:\/\//, '');
    if (!/\/ws$/.test(u)) u = u.replace(/\/$/, '') + '/ws';
    return u;
  },

  host(kind, code) {
    this.close(); this.kind = kind; this.role = 'host';
    if (kind === 'p2p') {
      return this.loadPeer().then(() => new Promise((ok, bad) => {
        const peer = new Peer(NET_PREFIX + code, { debug: 0 }); this.peer = peer;
        peer.on('open', () => ok(code));
        peer.on('error', (e) => { if (e.type === 'unavailable-id') bad(new Error('code-taken')); else if (!this._opened) bad(new Error('Could not start the room (' + e.type + ')')); });
        peer.on('open', () => { this._opened = true; });
        peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
        peer.on('connection', (c) => {
          const cid = this.nextCid++;
          c.on('open', () => { this.conns.set(cid, c); this.onJoin && this.onJoin(cid); });
          c.on('data', (d) => this.onMsg && this.onMsg(cid, d));
          c.on('close', () => { if (this.conns.delete(cid)) this.onLeave && this.onLeave(cid); });
          c.on('error', () => {});
        });
      }));
    }
    return this._relay({ t: 'host', room: code }).then(() => code);
  },

  join(kind, code) {
    this.close(); this.kind = kind; this.role = 'client';
    if (kind === 'p2p') {
      return this.loadPeer().then(() => new Promise((ok, bad) => {
        const peer = new Peer({ debug: 0 }); this.peer = peer; let done = false;
        const fail = (m) => { if (!done) { done = true; bad(new Error(m)); } };
        setTimeout(() => fail('Could not reach the room. Check the code, or try Cloud server.'), 15000);
        peer.on('error', (e) => fail(e.type === 'peer-unavailable' ? 'Room ' + code + ' not found.' : 'Connection error (' + e.type + ')'));
        peer.on('open', () => {
          const c = peer.connect(NET_PREFIX + code, { reliable: false, serialization: 'json' }); this.conn = c;
          c.on('open', () => { done = true; ok(); });
          c.on('data', (d) => this.onMsg && this.onMsg(1, d));
          c.on('close', () => this.onClose && this.onClose('Host left the game'));
          c.on('error', () => {});
        });
      }));
    }
    return this._relay({ t: 'join', room: code });
  },

  _relay(first) {
    return new Promise((ok, bad) => {
      const url = this.relayUrl();
      if (!url) return bad(new Error('Set your cloud server address in Settings first.'));
      let ws; try { ws = new WebSocket(url); } catch (e) { return bad(new Error('Bad server address')); }
      this.ws = ws; let done = false;
      const t = setTimeout(() => { if (!done) { done = true; bad(new Error('Cloud server not responding (free servers can take ~1 min to wake up — try again).')); try { ws.close(); } catch (e) {} } }, 20000);
      ws.onopen = () => ws.send(JSON.stringify(first));
      ws.onerror = () => { if (!done) { done = true; clearTimeout(t); bad(new Error('Could not connect to cloud server')); } };
      ws.onclose = () => { if (done && this.ws === ws) this.onClose && this.onClose('Disconnected from server'); };
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.t === 'ok') { done = true; clearTimeout(t); this.myCid = m.cid; ok(); return; }
        if (m.t === 'err') { if (!done) { done = true; clearTimeout(t); bad(new Error(m.m)); } return; }
        if (this.role === 'host') {
          if (m.t === 'join') { this.conns.set(m.cid, 1); this.onJoin && this.onJoin(m.cid); }
          else if (m.t === 'leave') { if (this.conns.delete(m.cid)) this.onLeave && this.onLeave(m.cid); }
          else if (m.from) this.onMsg && this.onMsg(m.from, m.d);
        } else {
          if (m.t === 'closed') this.onClose && this.onClose('Host left the game');
          else if (m.d) this.onMsg && this.onMsg(1, m.d);
        }
      };
    });
  },

  send(msg) { // client -> host
    if (this.kind === 'p2p') { if (this.conn && this.conn.open) try { this.conn.send(msg); } catch (e) {} }
    else if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify({ d: msg }));
  },
  sendTo(cid, msg) { // host -> client
    if (this.kind === 'p2p') { const c = this.conns.get(cid); if (c && c.open) try { c.send(msg); } catch (e) {} }
    else if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify({ to: cid, d: msg }));
  },
  kick(cid) { if (this.kind === 'p2p') { const c = this.conns.get(cid); if (c) c.close(); } this.conns.delete(cid); },
  close() {
    const oc = this.onClose; this.onClose = null;
    try { if (this.peer) this.peer.destroy(); } catch (e) {}
    try { if (this.ws) this.ws.close(); } catch (e) {}
    this.peer = null; this.ws = null; this.conn = null; this.conns = new Map(); this.kind = null; this.role = null; this._opened = false;
    this.onClose = oc;
  },
};
