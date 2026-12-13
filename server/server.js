// Jet Raiders cloud server: serves the game and relays match traffic between players.
// Zero dependencies — runs on any Node 18+ host (Render, Railway, Fly, a VPS…).
'use strict';
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path');

const PORT = process.env.PORT || 8080;
const WWW = path.join(__dirname, '..', 'www');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.ico': 'image/x-icon' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/health') { res.writeHead(200); return res.end('ok'); }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(WWW, p));
  if (!file.startsWith(WWW)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// ---------- minimal WebSocket (RFC 6455) ----------
function wsSend(sock, str) {
  if (sock.destroyed) return;
  const data = Buffer.from(str), n = data.length; let head;
  if (n < 126) head = Buffer.from([0x81, n]);
  else if (n < 65536) { head = Buffer.alloc(4); head[0] = 0x81; head[1] = 126; head.writeUInt16BE(n, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x81; head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
  sock.write(Buffer.concat([head, data]));
}

function wsAccept(req, sock, onText, onClose) {
  const key = req.headers['sec-websocket-key'];
  if (!key) { sock.destroy(); return; }
  const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
  sock.setNoDelay(true);
  let buf = Buffer.alloc(0), frag = [], closed = false;
  const close = () => { if (closed) return; closed = true; try { sock.destroy(); } catch (e) {} onClose(); };
  sock.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const op = buf[0] & 0x0f, fin = buf[0] & 0x80, masked = buf[1] & 0x80; let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 1 << 20) return close();
      const mOff = off; if (masked) off += 4;
      if (buf.length < off + len) return;
      let payload = buf.subarray(off, off + len);
      if (masked) { const m = buf.subarray(mOff, mOff + 4); payload = Buffer.from(payload); for (let i = 0; i < payload.length; i++) payload[i] ^= m[i & 3]; }
      buf = buf.subarray(off + len);
      if (op === 8) return close();
      if (op === 9) { const h = Buffer.from([0x8a, payload.length]); sock.write(Buffer.concat([h, payload])); continue; }
      if (op === 10) continue;
      if (op === 1 || op === 0) { frag.push(payload); if (fin) { const s = Buffer.concat(frag).toString('utf8'); frag = []; try { onText(s); } catch (e) {} } }
    }
  });
  sock.on('close', close); sock.on('error', close);
}

// ---------- rooms ----------
const rooms = new Map(); // code -> { host: sock, clients: Map(cid -> sock), next }

server.on('upgrade', (req, sock) => {
  if (!(req.url || '').startsWith('/ws')) { sock.destroy(); return; }
  let room = null, cid = 0, role = null;
  const send = (o) => wsSend(sock, JSON.stringify(o));
  wsAccept(req, sock, (txt) => {
    if (!role) {
      let m; try { m = JSON.parse(txt); } catch (e) { return; }
      const code = String(m.room || '').toUpperCase().slice(0, 8);
      if (m.t === 'host') {
        if (rooms.has(code)) return send({ t: 'err', m: 'code-taken' });
        room = { code, host: sock, clients: new Map(), next: 2 }; rooms.set(code, room); role = 'host'; cid = 1;
        send({ t: 'ok', cid: 1 });
      } else if (m.t === 'join') {
        const r = rooms.get(code); if (!r) return send({ t: 'err', m: 'Room ' + code + ' not found.' });
        if (r.clients.size >= 11) return send({ t: 'err', m: 'Room is full.' });
        room = r; role = 'client'; cid = r.next++; r.clients.set(cid, sock);
        send({ t: 'ok', cid }); wsSend(r.host, JSON.stringify({ t: 'join', cid }));
      }
      return;
    }
    // fast path: forward without full re-encoding where possible
    if (role === 'host') {
      const m = JSON.parse(txt); const c = room.clients.get(m.to);
      if (c) wsSend(c, JSON.stringify({ d: m.d }));
    } else {
      const i = txt.indexOf('{', 1); // txt is {"d":{...}}
      wsSend(room.host, '{"from":' + cid + ',"d":' + txt.slice(i, txt.length - 1) + '}');
    }
  }, () => {
    if (!room) return;
    if (role === 'host') { for (const c of room.clients.values()) { wsSend(c, '{"t":"closed"}'); try { c.end(); } catch (e) {} } rooms.delete(room.code); }
    else { room.clients.delete(cid); wsSend(room.host, JSON.stringify({ t: 'leave', cid })); }
  });
});

server.listen(PORT, () => console.log('Jet Raiders server on port ' + PORT));
