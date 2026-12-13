// Jet Raiders — renderer: themed parallax worlds, original soldier art, effects, HUD
'use strict';

const R = { holes: [], opt: { names: true, shake: true, weather: true, dmg: true, zoom: 1 }, decals: [], map: null, cv: null, ctx: null, dpr: 1, W: 0, H: 0, scale: 1, cam: { x: 0, y: 0 }, shake: 0, parts: [], theme: null, themeFor: '', mini: null, flashes: new Map(), hitMark: 0, t: 0, lowFx: false };

function initRender(cv) {
  R.cv = cv; R.ctx = cv.getContext('2d', { alpha: false });
  window.addEventListener('resize', resizeRender); resizeRender();
}
function resizeRender() {
  R.dpr = Math.min(window.devicePixelRatio || 1, R.lowFx ? 1 : (R.dprCap || 2));
  R.W = window.innerWidth; R.H = window.innerHeight;
  R.cv.width = Math.round(R.W * R.dpr); R.cv.height = Math.round(R.H * R.dpr);
  R.cv.style.width = R.W + 'px'; R.cv.style.height = R.H + 'px';
}

// ---------- themes ----------
const THEMES = {
  canyon: { sky: ['#2b1b4a', '#c0506a', '#ff8a4c', '#ffc778'], sun: ['#fff1c1', 0.78, 0.38, 48], layers: [['mesa', '#7b3a5e', 0.15], ['mesa', '#9a4840', 0.3], ['cactus', '#5a2a2a', 0.5]], plat: '#8c4b2e', plat2: '#6e3820', top: '#e09048', deco: 'canyon' },
  frost:  { sky: ['#0b1f3d', '#2f5f99', '#8fbde3', '#dff0fb'], sun: ['#f4fbff', 0.2, 0.25, 34], layers: [['peaks', '#6c8db3', 0.15], ['peaks', '#4c6e93', 0.3], ['pines', '#26475c', 0.5]], plat: '#7d97b0', plat2: '#5f7a94', top: '#f6fcff', deco: 'frost', weather: 'snow' },
  jungle: { sky: ['#0e3b3f', '#2f8a70', '#9fdcab', '#eef7c9'], sun: ['#fffbe0', 0.7, 0.3, 46], layers: [['hills', '#3d7f5c', 0.15], ['canopy', '#2a6346', 0.3], ['canopy', '#1b4733', 0.5]], plat: '#6d6a58', plat2: '#55523f', top: '#5fb33a', deco: 'jungle', weather: 'flies' },
  neon:   { sky: ['#07031a', '#1d0b45', '#46166a', '#8a2a7a'], stars: 1, sun: ['#ff5fa8', 0.75, 0.32, 60, 1], layers: [['city', '#1c1240', 0.15], ['city', '#140a2e', 0.32], ['city2', '#0c061e', 0.5]], plat: '#262640', plat2: '#1a1a2e', top: '#39f3ff', top2: '#ff3fa4', deco: 'neon', weather: 'rain' },
  moon:   { sky: ['#000000', '#05050f', '#0d0d22', '#161630'], stars: 1, earth: 1, layers: [['craters', '#2e2e3a', 0.15], ['craters', '#44444f', 0.32]], plat: '#8a8a94', plat2: '#6b6b75', top: '#d2d2da', deco: 'moon' },
  outpost:{ sky: ['#1d1a3a', '#5a3a6a', '#d0704a', '#f5b860'], sun: ['#ffe0a0', 0.18, 0.42, 44], layers: [['mesa', '#5a3a4a', 0.15], ['bunkers', '#3a2a30', 0.3]], plat: '#a08a68', plat2: '#7a684e', top: '#c8b48a', deco: 'canyon', weather: 'dust' },
  crypt:  { sky: ['#07050a', '#0e0a0c', '#16110f', '#1c1612'], layers: [['cave', '#120e0c', 0.2]], plat: '#5a5048', plat2: '#40382f', top: '#7a6e5e', deco: 'crypt', weather: 'dust' },
  beach:  { sky: ['#1f78d1', '#4aa8ef', '#9fdcff', '#fff4cf'], sun: ['#fffbe6', 0.25, 0.2, 52], clouds: 1, layers: [['sea', '#1a9bc4', 0.08], ['islands', '#2b7a58', 0.18], ['palms', '#1e4f3a', 0.45]], plat: '#d8b878', plat2: '#b8955a', top: '#f5e0a6', deco: 'beach' },
};

function buildTheme(map) {
  const T = THEMES[map.theme], th = { T, layers: [], theme: map.theme };
  const rand = rng(map.W * 7 + map.H);
  for (const [kind, col, f] of T.layers) {
    const LW = 2048, LH = 520, c = document.createElement('canvas'); c.width = LW; c.height = LH;
    const g = c.getContext('2d'); g.fillStyle = col;
    drawLayer(g, kind, col, LW, LH, rand);
    let lc = c;
    if (th.layers.length === 0 && 'filter' in g) { try { const b = document.createElement('canvas'); b.width = LW; b.height = LH; const bg = b.getContext('2d'); bg.filter = 'blur(3px)'; bg.drawImage(c, 0, 0); lc = b; } catch (e) {} }
    th.layers.push({ c: lc, f, LW, LH, col });
  }
  // platform pattern
  const pc = document.createElement('canvas'); pc.width = 128; pc.height = 128; const pg = pc.getContext('2d');
  makeTexture(pg, map.theme, T, rand);
  th.pattern = R.ctx.createPattern(pc, 'repeat');
  // decorations
  th.deco = []; th.props = [];
  const PROPS = { canyon: ['crate', 'barrel', 'rock', 'sandbag', 'cactus', 'tire'], frost: ['crate', 'barrel', 'icerock', 'pine', 'sandbag'], jungle: ['crate', 'bush', 'ruin', 'sandbag', 'barrel', 'fern'],
    neon: ['mcrate', 'barrel', 'lamp', 'vending', 'antenna'], outpost: ['crate', 'sandbag', 'barrel', 'mcrate', 'antenna', 'tire', 'sandbag'], crypt: ['torch', 'bones', 'urn', 'torch', 'rock', 'urn'], moon: ['mcrate', 'tank', 'dish', 'rock', 'antenna'], beach: ['crate', 'barrel', 'palm', 'ring', 'sandbag', 'umbrella'] }[map.theme];
  for (const s of map.solids) {
    if (s[0] < 0 || s[0] >= map.W || s[1] < 0) continue;
    const n = Math.floor(s[2] / 90);
    for (let i = 0; i < n; i++) if (rand() < 0.6) th.deco.push({ x: s[0] + 12 + rand() * (s[2] - 24), y: s[1], s: s, k: rand(), under: rand() < 0.5 });
    const np = Math.max(0, Math.round(s[2] / 160 + rand() * 0.6 - 0.3));
    for (let i = 0; i < np; i++) th.props.push({ x: s[0] + 18 + rand() * Math.max(1, s[2] - 36), y: s[1], t: PROPS[(rand() * PROPS.length) | 0], k: rand(), f: rand() < 0.5 ? 1 : -1 });
  }
  // land outlines come from the shared terrain (exactly what the physics uses)
  terrain(map);
  th.natural = BUILT_THEMES.indexOf(map.theme) < 0;
  th.land = new Map();
  for (const L of map.land) if (L.natural) { const path = new Path2D(); path.moveTo(L.pts[0][0], L.pts[0][1]); for (const q of L.pts) path.lineTo(q[0], q[1]); path.closePath(); th.land.set(L.r, { path, top: L.top, bottom: L.bottom + 20 }); }
  // stars
  th.stars = []; for (let i = 0; i < 140; i++) th.stars.push([rand(), rand() * 0.75, rand() * 1.6 + 0.4, rand() * 6]);
  th.clouds = []; for (let i = 0; i < 8; i++) th.clouds.push([rand() * 3000, rand() * 0.35, 60 + rand() * 90]);
  th.wx = []; for (let i = 0; i < 90; i++) th.wx.push([rand() * map.W, rand() * map.H, rand()]);
  // minimap
  const mm = document.createElement('canvas'); const ms = 104 / map.W; mm.width = 104; mm.height = Math.round(map.H * ms);
  const mg = mm.getContext('2d'); mg.fillStyle = 'rgba(10,14,24,0.55)'; mg.fillRect(0, 0, mm.width, mm.height);
  mg.fillStyle = 'rgba(220,230,240,0.75)';
  for (const s of map.solids) mg.fillRect(s[0] * ms, s[1] * ms, Math.max(1, s[2] * ms), Math.max(1, s[3] * ms));
  th.mini = mm; th.ms = ms;
  return th;
}

function makeTexture(g, theme, T, rand) {
  const S = 128; g.fillStyle = T.plat; g.fillRect(0, 0, S, S);
  const speck = (n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = rand() < 0.5 ? T.plat2 : 'rgba(255,255,255,' + a + ')'; const s = 1.5 + rand() * 4; g.fillRect(rand() * S, rand() * S, s, s * (0.5 + rand())); } };
  if (theme === 'outpost') { // concrete panels
    for (let y = 0; y < S; y += 32) for (let x = 0; x < S; x += 64) { g.fillStyle = shade(T.plat, 0.9 + rand() * 0.15); g.fillRect(x + 1, y + 1, 62, 30); g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x + 1, y + 1, 62, 1.5); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 1, y + 30, 62, 1.5); }
    speck(80, 0.06); g.fillStyle = 'rgba(60,40,20,0.18)'; for (let i = 0; i < 6; i++) g.fillRect(rand() * S, rand() * S, 2, 10 + rand() * 20); return;
  }
  if (theme === 'crypt') { // rough carved stone
    for (let y = 0; y < S; y += 24) for (let x = ((y / 24) % 2) * 20 - 20; x < S; x += 40) { g.fillStyle = shade(T.plat, 0.8 + rand() * 0.3); rr(g, x + 1.5, y + 1.5, 37, 21, 5); g.fill(); g.fillStyle = 'rgba(255,240,220,0.07)'; g.fillRect(x + 3, y + 2, 32, 2); }
    speck(60, 0.05); return;
  }
  if (theme === 'canyon' || theme === 'beach' || theme === 'moon') { // natural rock: layered strata, pebbles and cracks
    for (let y = 0; y < S; y += 6 + rand() * 10) { g.fillStyle = rand() < 0.5 ? shade(T.plat, 1.08) : shade(T.plat, 0.9); g.fillRect(0, y, S, 3 + rand() * 6); }
    for (let i = 0; i < 26; i++) { g.fillStyle = rand() < 0.5 ? shade(T.plat, 0.72) : shade(T.plat, 1.2); g.beginPath(); g.ellipse(rand() * S, rand() * S, 2 + rand() * 5, 1.5 + rand() * 3, rand() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1; for (let i = 0; i < 6; i++) { let x = rand() * S, y = rand() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rand() - 0.5) * 16; y += rand() * 10; g.lineTo(x, y); } g.stroke(); }
    speck(60, 0.06); return;
  }
  if (theme === 'jungle' || theme === 'canyon') {
    // stone blocks with bevel
    const bh = theme === 'jungle' ? 32 : 26;
    for (let y = 0; y < S; y += bh) for (let x = ((y / bh) % 2) * 32 - 32; x < S; x += 64) {
      const w = 64; g.fillStyle = rand() < 0.5 ? T.plat : shade(T.plat, 0.9 + rand() * 0.15); g.fillRect(x + 1, y + 1, w - 2, bh - 2);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 1, y + 1, w - 2, 2); g.fillRect(x + 1, y + 1, 2, bh - 2);
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x + 1, y + bh - 3, w - 2, 2); g.fillRect(x + w - 3, y + 1, 2, bh - 2);
    }
    speck(90, 0.07);
    if (theme === 'jungle') { g.fillStyle = 'rgba(70,140,40,0.35)'; for (let i = 0; i < 10; i++) { g.beginPath(); g.ellipse(rand() * S, rand() * S, 6 + rand() * 8, 3 + rand() * 3, 0, 0, 7); g.fill(); } }
    else { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { let x = rand() * S, y = rand() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rand() - 0.5) * 18; y += rand() * 12; g.lineTo(x, y); } g.stroke(); } }
  } else if (theme === 'frost') {
    speck(60, 0.15);
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1.2; for (let i = 0; i < 9; i++) { const x = rand() * S, y = rand() * S, r = 4 + rand() * 6; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); } }
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, 0, S, 40);
  } else if (theme === 'neon' || theme === 'moon') {
    for (let y = 0; y < S; y += 64) for (let x = 0; x < S; x += 64) {
      g.fillStyle = shade(T.plat, 0.92 + rand() * 0.16); g.fillRect(x + 1, y + 1, 62, 62);
      g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x + 1, y + 1, 62, 2); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 1, y + 61, 62, 2);
      g.fillStyle = 'rgba(0,0,0,0.4)'; for (const [rx, ry] of [[6, 6], [56, 6], [6, 56], [56, 56]]) { g.beginPath(); g.arc(x + rx, y + ry, 2, 0, 7); g.fill(); }
    }
    if (theme === 'neon') { g.fillStyle = 'rgba(57,243,255,0.18)'; g.fillRect(0, 30, S, 2); g.fillRect(0, 94, S, 2); }
    else speck(70, 0.06);
  } else if (theme === 'beach') {
    for (let y = 0; y < S; y += 16) { g.fillStyle = shade(T.plat, 0.9 + rand() * 0.18); g.fillRect(0, y + 1, S, 14); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y + 15, S, 1.5); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(0, y + 1, S, 1); g.fillStyle = 'rgba(80,50,20,0.5)'; g.beginPath(); g.arc((y * 37) % S, y + 8, 1.6, 0, 7); g.fill(); }
    speck(30, 0.08);
  } else speck(90, 0.08);
}

function drawLayer(g, kind, col, LW, LH, rand) {
  g.fillStyle = col; g.beginPath();
  if (kind === 'mesa') {
    g.moveTo(0, LH); let x = 0;
    const tops = [];
    while (x < LW) { const w = 120 + rand() * 260, h = 120 + rand() * 260; g.lineTo(x, LH - h * 0.3); g.lineTo(x + 30, LH - h); g.lineTo(x + w - 30, LH - h); g.lineTo(x + w, LH - h * 0.3); tops.push([x + 30, LH - h, w - 60]); x += w + rand() * 60; }
    g.lineTo(LW, LH); g.fill();
    g.save(); g.globalCompositeOperation = 'source-atop';
    for (let y = 0; y < LH; y += 14 + rand() * 10) { g.fillStyle = rand() < 0.5 ? 'rgba(255,200,150,0.07)' : 'rgba(0,0,0,0.08)'; g.fillRect(0, y, LW, 5 + rand() * 6); }
    g.restore();
    g.fillStyle = 'rgba(255,190,130,0.25)'; for (const [tx, ty, tw] of tops) g.fillRect(tx, ty, tw, 3);
  } else if (kind === 'peaks') {
    g.moveTo(0, LH); let x = 0; const peaks = [];
    while (x < LW + 100) { const h = 180 + rand() * 300, w = 160 + rand() * 200; g.lineTo(x + w / 2, LH - h); g.lineTo(x + w, LH - 60); peaks.push([x + w / 2, LH - h, w]); x += w; }
    g.lineTo(LW, LH); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [px, py, w] of peaks) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + w * 0.16, py + 50); g.lineTo(px + 4, py + 38); g.lineTo(px - w * 0.16, py + 52); g.fill(); }
  } else if (kind === 'pines' || kind === 'cactus' || kind === 'palms') {
    g.fillRect(0, LH - 40, LW, 40);
    for (let x = 0; x < LW; x += 40 + rand() * 90) {
      const h = kind === 'cactus' ? 34 + rand() * 46 : 60 + rand() * 110;
      if (kind === 'pines') { g.beginPath(); g.moveTo(x, LH - 40 - h); g.lineTo(x + h * 0.3, LH - 40); g.lineTo(x - h * 0.3, LH - 40); g.fill(); }
      else if (kind === 'cactus') { const b = LH - 40, w = 5 + h * 0.06; const cap = (cx, cy, ww, hh) => { g.beginPath(); g.moveTo(cx - ww, cy + hh); g.lineTo(cx - ww, cy + ww); g.arc(cx, cy + ww, ww, Math.PI, 0); g.lineTo(cx + ww, cy + hh); g.fill(); };
        cap(x, b - h, w, h); cap(x - w * 2.6, b - h * 0.7, w * 0.7, h * 0.32); g.fillRect(x - w * 2.6, b - h * 0.4, w * 2.6, w * 1.1); if (rand() < 0.7) { cap(x + w * 2.4, b - h * 0.82, w * 0.7, h * 0.3); g.fillRect(x, b - h * 0.55, w * 2.4 + w * 0.7, w * 1.1); }
        if (rand() < 0.4) { g.beginPath(); g.ellipse(x + 30 + rand() * 30, b, 14 + rand() * 12, 8, 0, Math.PI, 0); g.fill(); } }
      else { g.save(); g.translate(x, LH - 40); g.fillRect(-3, -h, 6, h); g.translate(0, -h); for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.ellipse(22, 0, 26, 6, 0, 0, Math.PI * 2); g.fill(); } g.restore(); }
    }
  } else if (kind === 'hills' || kind === 'craters') {
    g.moveTo(0, LH);
    for (let x = 0; x <= LW; x += 16) g.lineTo(x, LH - 160 - Math.sin(x * 0.004 + rand() * 0.05) * 70 - Math.sin(x * 0.013) * 30);
    g.lineTo(LW, LH); g.fill();
    if (kind === 'craters') { g.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 18; i++) { g.beginPath(); g.ellipse(rand() * LW, LH - 60 - rand() * 80, 20 + rand() * 40, 6 + rand() * 8, 0, 0, Math.PI * 2); g.fill(); } }
  } else if (kind === 'canopy') {
    g.fillRect(0, LH - 120, LW, 120);
    for (let x = 0; x < LW; x += 30 + rand() * 50) { g.beginPath(); g.arc(x, LH - 120 - rand() * 80, 50 + rand() * 60, 0, Math.PI * 2); g.fill(); }
  } else if (kind === 'city' || kind === 'city2') {
    for (let x = 0; x < LW; x += 70 + rand() * 60) {
      const w = 60 + rand() * 70, h = 120 + rand() * (kind === 'city' ? 340 : 240);
      g.fillStyle = col; g.fillRect(x, LH - h, w, h);
      for (let wy = LH - h + 12; wy < LH - 10; wy += 18) for (let wx = x + 8; wx < x + w - 10; wx += 14) if (rand() < 0.35) { g.fillStyle = rand() < 0.5 ? 'rgba(255,220,120,0.55)' : (rand() < 0.5 ? 'rgba(80,240,255,0.5)' : 'rgba(255,90,180,0.5)'); g.fillRect(wx, wy, 6, 8); }
    }
  } else if (kind === 'sea') {
    g.fillRect(0, LH - 220, LW, 220); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2;
    for (let i = 0; i < 60; i++) { const x = rand() * LW, y = LH - 210 + rand() * 200; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 4, x + 20, y); g.stroke(); }
  } else if (kind === 'bunkers') {
    g.fillRect(0, LH - 70, LW, 70);
    for (let x = 0; x < LW; x += 150 + rand() * 200) { const w = 60 + rand() * 120, h = 40 + rand() * 90; g.fillRect(x, LH - 70 - h, w, h); if (rand() < 0.5) { g.fillRect(x + w * 0.4, LH - 70 - h - 60, 4, 60); g.fillRect(x + w * 0.4 - 10, LH - 70 - h - 60, 24, 3); } if (rand() < 0.4) { g.beginPath(); g.moveTo(x - 10, LH - 70 - h); g.lineTo(x + w / 2, LH - 70 - h - 25); g.lineTo(x + w + 10, LH - 70 - h); g.fill(); } }
  } else if (kind === 'cave') {
    g.fillRect(0, 0, LW, LH);
    g.fillStyle = 'rgba(255,220,180,0.03)'; for (let i = 0; i < 60; i++) { g.beginPath(); g.ellipse(rand() * LW, rand() * LH, 30 + rand() * 80, 12 + rand() * 30, rand(), 0, 7); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = 0; x < LW; x += 40 + rand() * 60) { const h = 30 + rand() * 120; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 14, h); g.lineTo(x + 28, 0); g.fill(); }
  } else if (kind === 'islands') {
    for (let i = 0; i < 4; i++) { const x = rand() * LW, w = 150 + rand() * 200; g.beginPath(); g.ellipse(x, LH - 200, w, 50 + rand() * 40, 0, Math.PI, 0); g.fill(); }
  }
}

// ---------- particles ----------
function addPart(o) { if (R.parts.length < (R.lowFx ? 300 : 900)) R.parts.push(o); }
function fxSparks(x, y, n, col, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (sp || 300) * (0.3 + Math.random()); addPart({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + Math.random() * 0.2, max: 0.45, s: 2 + Math.random() * 2, c: col, g: 600 }); } }
function fxSmoke(x, y, n, col) { for (let i = 0; i < n; i++) addPart({ x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 40, life: 0.6 + Math.random() * 0.6, max: 1.2, s: 6 + Math.random() * 8, c: col || 'rgba(120,120,120,', smoke: 1, g: 0 }); }
function fxExplosion(x, y, r) {
  addPart({ x, y, vx: 0, vy: 0, life: 0.12, max: 0.12, s: r * 1.6, flash: 1, g: 0 });
  for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, v = Math.random() * r * 1.6; addPart({ x: x + Math.cos(a) * r * 0.1, y: y + Math.sin(a) * r * 0.1, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 60, life: 0.35 + Math.random() * 0.3, max: 0.65, s: r * (0.16 + Math.random() * 0.14), fire: 1, g: -160 }); }
  for (let i = 0; i < 14; i++) addPart({ x: x + (Math.random() - 0.5) * r * 0.7, y: y + (Math.random() - 0.5) * r * 0.3, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 90, life: 2.2 + Math.random() * 1.6, max: 3.8, s: r * (0.14 + Math.random() * 0.1), c: 'rgba(28,26,25,', smoke: 1, g: -10 });
  const gy = R.map ? groundY(R.map, x, y - 40) : y; if (gy - y < 140) for (let i = 0; i < 10; i++) { const d = i % 2 ? 1 : -1; addPart({ x: x + d * Math.random() * 20, y: gy - 4, vx: d * (140 + Math.random() * 200), vy: -10 - Math.random() * 20, life: 0.9 + Math.random() * 0.6, max: 1.5, s: 8 + Math.random() * 8, c: 'rgba(150,130,110,', smoke: 1, g: 0 }); }
  for (let i = 0; i < 12; i++) addPart({ x, y, vx: (Math.random() - 0.5) * 700, vy: -250 - Math.random() * 450, life: 1.6, max: 1.6, gib: 1, c: i % 3 ? '#3a2e24' : '#5a4a3a', w: 2.5 + Math.random() * 4, h: 2 + Math.random() * 3, rot: 0, vr: 14, g: 1300, b: 1 });
  for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, v = 300 + Math.random() * 600; addPart({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 150, life: 0.4 + Math.random() * 0.6, max: 1.0, s: 2.2, c: '#ffd070', g: 900, ember: 1 }); }
  addPart({ x, y, vx: 0, vy: 0, life: 0.45, max: 0.45, s: r * 1.5, wave: 1, g: 0 });
  fxDecal(x, y, r * 0.55);
}
function fxGibs(x, y, suit, cost) {
  const c = fixCostume(cost), parts = [[suit, 12, 10], [suit, 7, 5], ['#343b4b', 5, 9], ['#343b4b', 5, 9], [SKINS[c[4]], 9, 9], ['#6b7383', 7, 10]];
  for (const [col, w, h] of parts) addPart({ x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 520, vy: -250 - Math.random() * 380, life: 2.6, max: 2.6, gib: 1, c: col, w, h, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 18, g: 1300, b: 1 });
  fxSmoke(x, y, 8, 'rgba(210,210,210,');
}
function fxCasing(x, y, ang) { const f = Math.cos(ang) >= 0 ? -1 : 1; addPart({ x, y, vx: f * (80 + Math.random() * 90), vy: -160 - Math.random() * 120, life: 1.4, max: 1.4, gib: 1, c: '#e0b33c', w: 4, h: 2, rot: 0, vr: 20, g: 1300, b: 1 }); }
function fxText(x, y, txt, col) { addPart({ x, y, vx: (Math.random() - 0.5) * 30, vy: -70, life: 0.9, max: 0.9, txt, c: col, g: 0 }); }
function fxDecal(x, y, r) { if (!R.map) return; const gy = groundY(R.map, x, y - 30); if (gy - y > 120) return; R.decals.push({ x, y: gy, r, life: 10 }); if (R.decals.length > 25) R.decals.shift(); }
function fxImpact(x, y, kind) {
  if (kind === 'p') {
    for (let i = 0; i < 7; i++) addPart({ x, y, vx: (Math.random() - 0.5) * 140, vy: (Math.random() - 0.8) * 140, life: 0.3 + Math.random() * 0.2, max: 0.5, s: 1.8 + Math.random() * 2, c: '#a01818', g: 700 });
    addPart({ x, y, vx: 0, vy: -10, life: 0.35, max: 0.35, s: 5, c: 'rgba(150,20,20,', smoke: 1, g: 0 });
    return;
  }
  const th = R.themeFor;
  const dust = { canyon: 'rgba(200,150,100,', frost: 'rgba(235,245,255,', jungle: 'rgba(150,140,110,', neon: 'rgba(140,140,170,', moon: 'rgba(190,190,200,', beach: 'rgba(235,210,160,', outpost: 'rgba(200,180,140,', crypt: 'rgba(150,135,120,' }[th] || 'rgba(180,180,180,';
  const chip = { canyon: '#7a4428', frost: '#c8dceb', jungle: '#6a6650', neon: '#3a3a52', moon: '#8a8a94', beach: '#c8a86a', outpost: '#9a845e', crypt: '#5a5048' }[th] || '#777';
  const metal = th === 'neon' || th === 'moon';
  for (let i = 0; i < 3; i++) addPart({ x, y, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 30, life: 0.6 + Math.random() * 0.5, max: 1.1, s: 3 + Math.random() * 3, c: dust, smoke: 1, g: 0 });
  for (let i = 0; i < 4; i++) addPart({ x, y, vx: (Math.random() - 0.5) * 220, vy: -80 - Math.random() * 180, life: 0.8, max: 0.8, gib: 1, c: chip, w: 1.6 + Math.random() * 1.6, h: 1.4 + Math.random(), rot: Math.random() * 6, vr: 20, g: 1200, b: 1 });
  fxSparks(x, y, metal ? 6 : 2, '#ffe2a0', metal ? 300 : 180);
  R.holes.push({ x, y, life: 7 }); if (R.holes.length > 60) R.holes.shift();
}
function fxPoof(x, y, color) { fxSmoke(x, y, 10, 'rgba(200,200,200,'); fxSparks(x, y, 14, color || '#ddd', 380); }

function stepParts(dt) {
  for (let i = R.parts.length - 1; i >= 0; i--) {
    const p = R.parts[i]; p.life -= dt; if (p.life <= 0) { R.parts.splice(i, 1); continue; }
    p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.smoke) p.s += 14 * dt;
    if (p.rot != null) p.rot += p.vr * dt;
    if (p.b && R.map) { const gy = groundY(R.map, p.x, p.y - Math.abs(p.vy * dt) - 4); if (p.y > gy) { p.y = gy; p.vy *= -0.38; p.vx *= 0.7; if (p.vr) p.vr *= 0.6; } }
  }
}

// ---------- soldier art (original design) ----------
const SKIN = '#f1c38e';
function chamfer(g, x, y, w, h, c) { g.beginPath(); g.moveTo(x + c, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x, y + h); g.lineTo(x, y + c); g.closePath(); }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }


// ---------- realistic soldiers (original Jet Raiders designs) ----------
const OUT = '#121418';
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g2 = (n >> 8) & 255, b = n & 255; r = clamp(Math.round(r * f), 0, 255); g2 = clamp(Math.round(g2 * f), 0, 255); b = clamp(Math.round(b * f), 0, 255); return '#' + ((1 << 24) | (r << 16) | (g2 << 8) | b).toString(16).slice(1); }
function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); }

// camouflage patterns
const CAMO = new Map(); let camoCtx = null;
function camoPattern(type, base) {
  const key = type + base; let pt = CAMO.get(key); if (pt) return pt;
  const c = document.createElement('canvas'); c.width = c.height = 40; const g = c.getContext('2d');
  const r = rng(type * 77 + 5);
  const pal = [['#4c5a37', '#2f3a22', '#6e5d3c', '#1e2216'], ['#c4ad80', '#a38860', '#8b6e4b', '#dac9a0'], ['#8b8e93', '#5f6267', '#b6b8bb', '#3d3f43'], ['#e7ebef', '#bcc4cc', '#9ea8b2', '#d5dbe1'],
    ['#25282d', '#32363c', '#1b1d21', '#2c3035'], ['#6d7b5b', '#4d5b3d', '#8b966f', '#3b4131'], ['#7b6b3f', '#2b2b1f', '#9a8a5a', '#4a4a2e'], [base, shade(base, 0.85), shade(base, 1.12), shade(base, 0.75)]][type] || [base, base, base, base];
  g.fillStyle = pal[0]; g.fillRect(0, 0, 40, 40);
  if (type === 5) { for (let i = 0; i < 90; i++) { g.fillStyle = pal[1 + (i % 3)]; g.fillRect(((r() * 13) | 0) * 3, ((r() * 13) | 0) * 3, 3, 3); } }
  else if (type === 6) { g.fillStyle = pal[1]; for (let y = 2; y < 40; y += 8) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 40; x += 5) g.lineTo(x, y + Math.sin(x * 0.3 + y) * 2 + (x % 10 ? 1.5 : -1.5)); g.lineTo(40, y + 3); for (let x = 40; x >= 0; x -= 5) g.lineTo(x, y + 3 + Math.sin(x * 0.4) * 1.2); g.fill(); } }
  else if (type === 7) { for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(r() * 40, r() * 40, 2, 2); } }
  else for (let k = 1; k < 4; k++) { g.fillStyle = pal[k]; for (let i = 0; i < 4; i++) { const x = r() * 40, y = r() * 40; for (const [ox, oy] of [[0, 0], [40, 0], [0, 40], [-40, 0], [0, -40]]) { g.beginPath(); g.ellipse(x + ox, y + oy, 3 + r() * 6, 2 + r() * 3.5, r() * 3, 0, 7); g.fill(); } } }
  if (!camoCtx) camoCtx = document.createElement('canvas').getContext('2d');
  pt = camoCtx.createPattern(c, 'repeat'); CAMO.set(key, pt); return pt;
}

function ik(ax, ay, bx, by, l1, l2, pick) {
  const dx = bx - ax, dy = by - ay; let d = Math.hypot(dx, dy) || 0.001; d = Math.min(d, l1 + l2 - 0.01);
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), base = Math.atan2(dy, dx);
  const j1 = [ax + Math.cos(base + a) * l1, ay + Math.sin(base + a) * l1], j2 = [ax + Math.cos(base - a) * l1, ay + Math.sin(base - a) * l1];
  return pick(j1, j2) ? j1 : j2;
}
function seg(g, x1, y1, x2, y2, w, fill) {
  g.lineCap = 'round'; g.strokeStyle = OUT; g.lineWidth = w + 1.6; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  g.strokeStyle = fill; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
}
function boot(g, x, y, f) {
  g.fillStyle = '#1d1a17'; g.strokeStyle = OUT; g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(x - f * 2.2, y - 3.6); g.lineTo(x + f * 1.5, y - 3.6); g.lineTo(x + f * 5, y - 1.6); g.lineTo(x + f * 5, y); g.lineTo(x - f * 2.6, y); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#3a332b'; g.fillRect(Math.min(x - f * 2.6, x + f * 5), y - 0.9, 7.6, 0.9);
}

function drawPack(g, type, f, gear, jet, t) {
  const x = -f * 6.5, y = 11.5;
  const flame = (fx, fy, col, len, w) => {
    if (!jet) return;
    const L = len * (0.8 + Math.random() * 0.45);
    g.globalCompositeOperation = 'lighter';
    g.drawImage(glowSprite(col), fx - 11, fy - 4, 22, L + 12);
    g.fillStyle = col; g.beginPath(); g.moveTo(fx - w, fy); g.quadraticCurveTo(fx, fy + L * 1.1, fx + w, fy); g.fill();
    g.fillStyle = '#fffbe0'; g.beginPath(); g.moveTo(fx - w * 0.45, fy); g.quadraticCurveTo(fx, fy + L * 0.55, fx + w * 0.45, fy); g.fill();
    g.globalCompositeOperation = 'source-over';
  };
  const metal = (x0, y0, w, h, c1, c2) => { const gr = g.createLinearGradient(x0, 0, x0 + w, 0); gr.addColorStop(0, c1); gr.addColorStop(0.45, shade(c1, 1.35)); gr.addColorStop(1, c2); g.fillStyle = gr; rr(g, x0, y0, w, h, 1.6); g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.9; g.stroke(); };
  switch (type) {
    case 1: metal(x - 4.6, y, 4.2, 13, '#7a8088', '#3a3e44'); metal(x + 0.4, y, 4.2, 13, '#7a8088', '#3a3e44'); g.fillStyle = '#2a2d31'; g.fillRect(x - 4.2, y + 13, 3.4, 2); g.fillRect(x + 0.8, y + 13, 3.4, 2); flame(x - 2.5, y + 15, '#ff9a2e', 13, 2); flame(x + 2.5, y + 15, '#ff9a2e', 13, 2); break;
    case 2: metal(x - 5, y - 1, 10, 15, '#6b6f58', '#33362a'); g.fillStyle = '#2a2d31'; g.fillRect(x - 4, y + 14, 8, 2.4); flame(x, y + 16.4, '#ff7a1a', 17, 3.6); break;
    case 3: metal(x - 4, y, 8, 13, '#2c3036', '#16181c'); g.fillStyle = 'rgba(80,220,255,0.6)'; g.fillRect(x - 2.6, y + 3, 1.2, 7); flame(x, y + 13, '#5fd0ff', 12, 2.4); break;
    case 4: metal(x - 3.5, y - 3, 7, 18, '#9a3a30', '#4a1a16'); g.fillStyle = '#d8d8d8'; g.beginPath(); g.moveTo(x - 3.5, y - 3); g.lineTo(x, y - 7); g.lineTo(x + 3.5, y - 3); g.fill(); flame(x, y + 15, '#ffb03a', 18, 3); break;
    default: metal(x - 4.2, y, 8.4, 13.5, '#7b8088', '#3b3f45'); g.fillStyle = gear; g.fillRect(x - 4.2, y + 5, 8.4, 2); g.fillStyle = '#2a2d31'; g.fillRect(x - 3, y + 13.5, 6, 2); flame(x, y + 15.5, '#ff9a2e', 14, 2.8);
  }
}

function drawHeadgear(g, type, f, hx, hy, gear, suit, camo) {
  g.strokeStyle = OUT; g.lineWidth = 1;
  const helmet = (col) => {
    const gr = g.createLinearGradient(hx - 5, hy - 7, hx + 5, hy); gr.addColorStop(0, shade(col, 1.35)); gr.addColorStop(1, shade(col, 0.75));
    g.fillStyle = gr; g.beginPath(); g.moveTo(hx - 6.4, hy + 0.6); g.bezierCurveTo(hx - 6.6, hy - 8.4, hx + 6.6, hy - 8.4, hx + 6.4, hy + 0.6); g.lineTo(hx + f * 5.5, hy + 1.2); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = shade(col, 0.6); g.fillRect(hx - f * 3.5 - 1.2, hy - 2.4, 2.4, 2.6); // side rail
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(hx - f * 1.5, hy + 0.5); g.lineTo(hx + f * 1.5, hy + 6.2); g.stroke(); g.lineWidth = 1; g.strokeStyle = OUT;
  };
  switch (type) {
    case 1: helmet('#4e5638'); g.fillStyle = '#222'; rr(g, hx + f * 3 - 2, hy - 6.5, 4, 3, 0.8); g.fill(); g.fillStyle = '#1b1d20'; g.fillRect(f > 0 ? hx + 4 : hx - 8.5, hy - 4.6, 4.5, 2.4); g.fillStyle = 'rgba(80,255,120,0.75)'; circ(g, hx + f * 8.6, hy - 3.4, 0.9); g.fill(); break;
    case 2: g.fillStyle = suit === '#2a2d33' ? '#6a1e1e' : shade(suit, 0.8); g.beginPath(); g.ellipse(hx - f * 0.6, hy - 4.6, 6.4, 2.5, -f * 0.18, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#d4b04a'; circ(g, hx + f * 3.4, hy - 4.6, 0.9); g.fill(); g.fillStyle = '#2a1d14'; g.fillRect(hx - 5, hy - 3, 10, 1.2); break;
    case 3: g.fillStyle = camo; g.beginPath(); g.ellipse(hx, hy - 2.4, 9, 1.8, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(hx - 5, hy - 2.4); g.bezierCurveTo(hx - 5, hy - 8, hx + 5, hy - 8, hx + 5, hy - 2.4); g.fill(); g.stroke(); break;
    case 4: g.fillStyle = camo; g.beginPath(); g.moveTo(hx - 5.2, hy - 1.6); g.bezierCurveTo(hx - 5.4, hy - 8.2, hx + 5.4, hy - 8.2, hx + 5.2, hy - 1.6); g.closePath(); g.fill(); g.stroke(); g.fillStyle = shade(gear, 0.9); g.beginPath(); g.moveTo(hx + f * 4, hy - 2.2); g.lineTo(hx + f * 9.5, hy - 1.2); g.lineTo(hx + f * 4, hy - 0.4); g.fill(); g.stroke(); break;
    case 5: g.fillStyle = camo; g.beginPath(); g.moveTo(hx + f * 3.6, hy - 4.2); g.bezierCurveTo(hx + f * 1, hy - 8.2, hx - f * 7.5, hy - 7, hx - f * 7.4, hy + 1); g.lineTo(hx - f * 4.2, hy + 4); g.bezierCurveTo(hx - f * 4.5, hy - 2, hx - f * 1, hy - 4.6, hx + f * 3.6, hy - 4.2); g.closePath(); g.fill(); g.stroke(); break;
    case 6: g.fillStyle = '#f2f2ee'; g.beginPath(); g.moveTo(hx - 4.8, hy - 2.2); g.bezierCurveTo(hx - 4.8, hy - 7.4, hx + 4.8, hy - 7.4, hx + 4.8, hy - 2.2); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = '#cfcfc8'; g.lineWidth = 0.4; for (let i = -3; i <= 3; i += 1.5) { g.beginPath(); g.moveTo(hx + i, hy - 2.4); g.lineTo(hx + i * 0.6, hy - 6.4); g.stroke(); } break;
    case 7: g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(hx, hy - 0.5, 5.6, Math.PI * 1.05, -0.05); g.lineWidth = 1.4; g.strokeStyle = '#2a2a2a'; g.stroke(); g.fillStyle = gear; rr(g, hx - f * 1 - 2.2, hy - 1.4, 4.4, 5, 1.6); g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.8; g.stroke(); g.strokeStyle = '#222'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(hx - f * 1, hy + 2.5); g.quadraticCurveTo(hx + f * 2, hy + 5.5, hx + f * 4.2, hy + 4.8); g.stroke(); break;
    case 8: g.fillStyle = gear === '#2e3226' ? '#6b2a2a' : gear; g.beginPath(); g.moveTo(hx - 5.3, hy - 1); g.bezierCurveTo(hx - 5.4, hy - 7.4, hx + 5.4, hy - 7.4, hx + 5.3, hy - 1); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(hx - f * 5, hy - 2); g.lineTo(hx - f * 9, hy + 1.5); g.lineTo(hx - f * 8, hy - 2.8); g.fill(); g.stroke(); break;
    case 9: g.fillStyle = '#2a1d14'; g.beginPath(); g.moveTo(hx - 4.8, hy - 0.5); g.bezierCurveTo(hx - 5.2, hy - 6.6, hx + 5, hy - 6.8, hx + 4.8, hy - 1.6); g.lineTo(hx + f * 1, hy - 3.6); g.closePath(); g.fill(); break;
    case 10: g.fillStyle = '#5a4634'; g.beginPath(); g.moveTo(hx - 5.6, hy - 1); g.bezierCurveTo(hx - 5.8, hy - 8, hx + 5.8, hy - 8, hx + 5.6, hy - 1); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#8a7258'; rr(g, hx - 6.2, hy - 4.2, 12.4, 2.6, 1.2); g.fill(); rr(g, hx - f * 2.5 - 1.8, hy - 2, 3.6, 6, 1.4); g.fill(); g.stroke(); break;
    case 11: helmet('#3d4552'); g.fillStyle = 'rgba(40,40,40,0.55)'; g.beginPath(); g.moveTo(hx - f * 1.2, hy - 1.8); g.lineTo(hx + f * 6.2, hy - 1.6); g.lineTo(hx + f * 5.6, hy + 5.4); g.lineTo(hx + f * 1, hy + 5.6); g.closePath(); g.fill(); g.strokeStyle = 'rgba(160,220,255,0.6)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(hx + f * 2.5, hy - 1); g.lineTo(hx + f * 4.5, hy + 3); g.stroke(); break;
    default: helmet('#4e5638');
  }
}

function drawFaceGear(g, type, f, hx, hy, skin) {
  switch (type) {
    case 1: g.fillStyle = '#121212'; rr(g, hx + f * 1.2 - (f < 0 ? 4.4 : 0), hy - 1.9, 4.4, 1.9, 0.8); g.fill(); g.fillStyle = 'rgba(120,180,255,0.5)'; g.fillRect(hx + f * 2.2, hy - 1.6, f * 1.2, 0.6); break;
    case 2: g.fillStyle = '#2a2a2a'; g.fillRect(hx - 5, hy - 2.6, 10, 1.4); g.fillStyle = '#e8a33a'; rr(g, hx + f * 1 - (f < 0 ? 5 : 0), hy - 3.2, 5, 2.8, 1); g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.7; g.stroke(); break;
    case 3: g.fillStyle = '#3c423d'; g.beginPath(); g.ellipse(hx + f * 2.4, hy + 2, 3.6, 3.4, 0, 0, 7); g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.8; g.stroke(); g.fillStyle = '#23262a'; circ(g, hx + f * 4.8, hy + 3.4, 2); g.fill(); g.stroke(); g.fillStyle = 'rgba(140,200,180,0.7)'; circ(g, hx + f * 2.8, hy - 1.4, 1.3); g.fill(); break;
    case 4: g.fillStyle = '#3a2618'; g.beginPath(); g.moveTo(hx - f * 1.6, hy + 0.5); g.quadraticCurveTo(hx + f * 1, hy + 8.2, hx + f * 4.8, hy + 4.2); g.lineTo(hx + f * 4.6, hy + 2.6); g.quadraticCurveTo(hx + f * 2.5, hy + 3.4, hx + f * 1, hy + 2); g.closePath(); g.fill(); break;
    case 5: g.fillStyle = 'rgba(40,30,25,0.35)'; g.beginPath(); g.ellipse(hx + f * 2.2, hy + 3.4, 3.2, 2.2, 0, 0, 7); g.fill(); break;
    case 6: g.fillStyle = '#c8b48a'; g.beginPath(); g.moveTo(hx - f * 4.4, hy + 1.6); g.lineTo(hx + f * 5.8, hy + 1.6); g.lineTo(hx + f * 5, hy + 5.6); g.quadraticCurveTo(hx + f * 1, hy + 8.6, hx - f * 3.6, hy + 6.6); g.closePath(); g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.7; g.stroke(); g.strokeStyle = 'rgba(90,60,30,0.4)'; g.lineWidth = 0.45; for (let i = -3.5; i < 5; i += 1.6) { g.beginPath(); g.moveTo(hx + f * i, hy + 1.8); g.lineTo(hx + f * i, hy + 6.2); g.stroke(); } break;
    case 7: g.fillStyle = 'rgba(30,50,20,0.75)'; g.fillRect(hx + f * 0.4 - (f < 0 ? 4.5 : 0), hy + 0.4, 4.5, 0.9); g.fillRect(hx + f * 0.8 - (f < 0 ? 3.6 : 0), hy + 2, 3.6, 0.9); break;
  }
}

// realistic weapon art; gun space: x along barrel from the shoulder pivot, y down
function metalFill(g, y, h, c1, c2) { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, c1); gr.addColorStop(1, c2); return gr; }
function drawGun(g, key) {
  const W = WEAPONS[key] || WEAPONS.pistol, L = W.len;
  g.lineJoin = 'round'; g.lineCap = 'butt';
  const MET = (y, h, a, b) => metalFill(g, y, h, a || '#5a6068', b || '#1c1f23');
  const box = (x, y, w, h, fill, r) => { g.fillStyle = fill; rr(g, x, y, w, h, r == null ? 0.6 : r); g.fill(); g.strokeStyle = '#0c0d0f'; g.lineWidth = 0.7; g.stroke(); };
  const hl = (x, y, w, a) => { g.fillStyle = 'rgba(255,255,255,' + (a || 0.32) + ')'; g.fillRect(x, y, w, 0.55); };
  const dark = (x, y, w, h) => { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, y, w, h); };
  const guard = (x, y) => { g.strokeStyle = '#141619'; g.lineWidth = 0.9; g.beginPath(); g.arc(x, y + 2.2, 2.2, 0.1, Math.PI - 0.1); g.stroke(); };
  const grip = (x, y, h, col, ang) => { g.fillStyle = col || '#1d1f22'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y); g.lineTo(x + 3 - (ang || 1.4), y + h); g.lineTo(x - (ang || 1.4), y + h); g.closePath(); g.fill(); g.strokeStyle = '#0c0d0f'; g.lineWidth = 0.6; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 1; i < h; i += 1.4) g.fillRect(x - (ang || 1.4) * i / h + 0.4, y + i, 2.2, 0.4); };
  const rail = (x, y, w) => { box(x, y, w, 1.4, '#202327', 0.2); g.fillStyle = '#3a3e44'; for (let i = x + 0.6; i < x + w; i += 1.6) g.fillRect(i, y - 0.6, 0.9, 0.7); };
  const mag = (x, y, w, h, curve, col) => { g.fillStyle = col || '#1b1d20'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.quadraticCurveTo(x + w + curve * 0.5, y + h * 0.6, x + w + curve, y + h); g.lineTo(x + curve, y + h); g.quadraticCurveTo(x + curve * 0.5, y + h * 0.6, x, y); g.closePath(); g.fill(); g.strokeStyle = '#0c0d0f'; g.lineWidth = 0.6; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.1)'; for (let i = 1.5; i < h - 0.5; i += 1.6) g.fillRect(x + curve * (i / h) * 0.6 + 0.4, y + i, w - 0.8, 0.45); };
  const brake = (x, y, w, h) => { box(x, y, w, h, '#16181b', 0.4); g.fillStyle = '#3a3e44'; for (let i = x + 1; i < x + w - 0.6; i += 1.6) g.fillRect(i, y + 0.4, 0.7, h - 0.8); };
  const wood = (fill) => { const wg = g.createLinearGradient(0, -3, 0, 4); wg.addColorStop(0, shade(fill, 1.25)); wg.addColorStop(1, shade(fill, 0.7)); return wg; };
  const grain = (x, y, w, h) => { g.strokeStyle = 'rgba(40,20,5,0.35)'; g.lineWidth = 0.35; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x, y + h * (0.25 + i * 0.25)); g.quadraticCurveTo(x + w * 0.5, y + h * (0.15 + i * 0.3), x + w, y + h * (0.3 + i * 0.22)); g.stroke(); } };
  const scope = (x, y, w, big) => { const h = big ? 4.4 : 3.4; box(x, y - h, w, h, MET(y - h, h, '#4a4f57', '#0f1113'), 1.6); hl(x + 1.5, y - h + 0.6, w - 3, 0.45); box(x - 1.2, y - h - 0.6, 2.4, h + 1.2, '#121417', 0.6); box(x + w - 1.2, y - h - 0.8, 2.6, h + 1.6, '#121417', 0.6); g.fillStyle = 'rgba(120,200,255,0.9)'; g.fillRect(x + w + 0.8, y - h + 0.4, 0.6, h - 0.8); box(x + w * 0.35, y, 1.6, 1.6, '#121417', 0.2); box(x + w * 0.65, y, 1.6, 1.6, '#121417', 0.2); };
  switch (key) {
    case 'pistol':
      grip(5, 1.2, 6.2, '#1a1c1f', 1.6); guard(8.6, 1.2);
      box(2.5, -3.2, L + 0.5, 4.4, MET(-3.2, 4.4, '#6c727a', '#24282d'), 0.9); hl(3.5, -2.8, L - 2); dark(L - 3, -2.4, 1.2, 2.2);
      g.fillStyle = '#15171a'; for (let i = 4; i < 8; i += 1) g.fillRect(i, -2.6, 0.45, 2.6); box(L + 2, -2.2, 1.4, 2, '#0e1012', 0.2); break;
    case 'magnum':
      grip(4, 1, 7, '#4a2e1c', 2); guard(8.2, 1);
      box(3, -3.8, 9, 5.4, MET(-3.8, 5.4, '#e0e4ea', '#7a8088'), 1.4); box(6, -3.2, 4.6, 4.2, '#9aa0a8', 2); g.fillStyle = '#5a6068'; for (let i = 0; i < 3; i++) g.fillRect(6.6 + i * 1.4, -3, 0.5, 3.8);
      box(12, -3.4, L - 2, 3, MET(-3.4, 3, '#eef1f5', '#8a9098'), 0.6); hl(12.5, -3.1, L - 3, 0.6); box(L + 8, -4.4, 1.2, 1.2, '#2a2d31', 0.2); break;
    case 'mp':
      grip(3, 2, 6, '#141618', 1.2); mag(6, 2.2, 2.6, 8, 0); guard(8.8, 2);
      box(0.5, -3, L - 1, 5.2, MET(-3, 5.2, '#3e4248', '#15171a'), 0.8); hl(1.5, -2.6, L - 4); dark(5, -1.6, 4, 1.2); box(L - 0.5, -1.2, 4.5, 1.8, '#101214', 0.3); rail(2, -4.2, 7); break;
    case 'smg': case 'smg2':
      g.strokeStyle = '#1b1d20'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-6, -1.4); g.lineTo(1, -1.4); g.moveTo(-6, 1.6); g.lineTo(1, 1.6); g.moveTo(-6, -1.4); g.lineTo(-6, 1.6); g.stroke();
      box(1, -3.2, L * 0.72, 5.8, MET(-3.2, 5.8, '#5a6a7c', '#1e242c')); hl(2, -2.8, L * 0.72 - 2); dark(6, -1.8, 5, 1.2); rail(2, -4.4, L * 0.5);
      box(L * 0.72, -1.6, L * 0.32, 2.4, '#121417', 0.3); brake(L + 1, -1.8, 3.4, 2.8); mag(L * 0.38, 2.6, 3, 8, 0.6); grip(4.5, 2.4, 5, '#16181b', 1.2); guard(8, 2.4); break;
    case 'rifle':
      g.fillStyle = '#222528'; g.beginPath(); g.moveTo(-9, -1.4); g.lineTo(1, -2.6); g.lineTo(1, 2.6); g.lineTo(-9, 3.8); g.closePath(); g.fill(); g.strokeStyle = '#0c0d0f'; g.lineWidth = 0.7; g.stroke(); box(-9.4, -1.8, 1.2, 6, '#141618', 0.3);
      box(1, -3.2, 12, 6, MET(-3.2, 6, '#5c6352', '#20241c')); hl(2, -2.8, 10); dark(5, -1.6, 4.5, 1.3);
      box(13, -2.8, L - 11, 5, MET(-2.8, 5, '#4a5142', '#1c2018')); g.fillStyle = '#121410'; for (let x = 15; x < L; x += 2.6) g.fillRect(x, -1.4, 1.4, 1.8); rail(2, -4.4, L - 4);
      box(L + 2, -1.1, 6, 1.8, '#121417', 0.3); brake(L + 7, -1.7, 3.6, 3); mag(8.5, 2.8, 3.4, 8, 2.6); grip(4, 2.8, 5.4); guard(7.4, 2.8);
      box(4, -7.2, 6.5, 2.6, '#141618', 1); g.fillStyle = 'rgba(255,70,60,0.9)'; circ(g, 9.4, -5.9, 0.6); g.fill(); break;
    case 'ak':
      g.fillStyle = wood('#8a5428'); g.beginPath(); g.moveTo(-10, -1); g.lineTo(1, -2.2); g.lineTo(1, 2.4); g.lineTo(-4, 2.6); g.lineTo(-10, 4.6); g.closePath(); g.fill(); g.strokeStyle = '#0c0d0f'; g.lineWidth = 0.7; g.stroke(); grain(-9, -1, 9, 4);
      box(1, -3, 12.5, 5.6, MET(-3, 5.6, '#3e4247', '#16181b')); hl(2, -2.6, 11); g.fillStyle = '#2a2d31'; g.fillRect(3, -3.6, 9, 0.8); dark(6, -1.6, 5, 1.2);
      g.fillStyle = wood('#9a5e2c'); rr(g, 13.5, -2.4, 8.5, 4.6, 1.4); g.fill(); g.strokeStyle = '#0c0d0f'; g.stroke(); grain(13.5, -2.4, 8.5, 4.6);
      box(13.5, -4.1, 7, 1.6, wood('#9a5e2c'), 0.8); box(22, -1.2, L - 15, 1.8, '#141618', 0.3); box(L - 0.5, -3.6, 1, 2.4, '#141618', 0.2); box(L + 4.5, -2, 3.4, 3, '#141618', 0.6);
      mag(8, 2.6, 3.2, 9.5, 4.2, '#2a1e14'); grip(4.2, 2.6, 5, '#3a2616', 1.6); guard(7.4, 2.6); break;
    case 'shotgun':
      g.fillStyle = wood('#7a4a28'); g.beginPath(); g.moveTo(-10, -1); g.lineTo(2, -2.4); g.lineTo(2, 2.6); g.lineTo(-4, 2.8); g.lineTo(-10, 4.4); g.closePath(); g.fill(); g.strokeStyle = '#0c0d0f'; g.lineWidth = 0.7; g.stroke(); grain(-9, -1, 10, 4); box(-10.4, -1.4, 1.2, 6, '#141618', 0.3);
      box(2, -3, 9.5, 5.6, MET(-3, 5.6, '#4a4f57', '#16181b')); hl(3, -2.6, 8); dark(5, -1.8, 4, 1.1);
      box(11.5, -2.6, L + 3, 2.4, MET(-2.6, 2.4, '#6a7078', '#24272b'), 0.6); hl(12, -2.4, L + 2, 0.5); box(11.5, -0.1, L - 3, 2.2, '#16181b', 0.6);
      g.fillStyle = wood('#8a5428'); rr(g, 15, -0.6, 9, 3.6, 1.2); g.fill(); g.strokeStyle = '#0c0d0f'; g.stroke(); g.fillStyle = 'rgba(0,0,0,0.3)'; for (let x = 16; x < 24; x += 1.3) g.fillRect(x, -0.4, 0.5, 3.2);
      box(L + 13.6, -3.2, 1, 1, '#c8a040', 0.2); grip(4.5, 2.6, 5, '#3a2616', 1.6); guard(7.6, 2.6); break;
    case 'autosg':
      g.fillStyle = '#202326'; g.beginPath(); g.moveTo(-9, -1.4); g.lineTo(1, -2.6); g.lineTo(1, 2.6); g.lineTo(-9, 3.8); g.closePath(); g.fill(); g.strokeStyle = '#0c0d0f'; g.lineWidth = 0.7; g.stroke();
      box(1, -3.2, 13, 6, MET(-3.2, 6, '#3e4248', '#141618')); hl(2, -2.8, 11); rail(2, -4.4, 11); box(14, -2.6, L - 8, 3.6, MET(-2.6, 3.6, '#30343a', '#101214'), 0.6); brake(L + 6, -3, 4, 4.4);
      g.fillStyle = '#1a1c1f'; circ(g, 10.5, 7, 4.8); g.fill(); g.strokeStyle = '#0c0d0f'; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.1)'; circ(g, 9.5, 6, 2.6); g.fill(); g.fillStyle = '#0c0d0f'; circ(g, 10.5, 7, 1); g.fill();
      grip(3.6, 2.8, 5); guard(7, 2.8); break;
    case 'lmg':
      g.fillStyle = '#2a2e24'; g.beginPath(); g.moveTo(-10, -1.6); g.lineTo(1, -2.8); g.lineTo(1, 2.8); g.lineTo(-10, 4); g.closePath(); g.fill(); g.strokeStyle = '#0c0d0f'; g.lineWidth = 0.7; g.stroke();
      box(1, -3.6, 15, 6.8, MET(-3.6, 6.8, '#50574a', '#1c2018')); hl(2, -3.2, 13); dark(9, -2, 5, 1.4); box(2, -5.4, 12, 1.8, '#2a2e24', 0.4);
      box(16, -2.6, L - 12, 4.2, MET(-2.6, 4.2, '#3a3e36', '#141612'), 0.6); g.fillStyle = '#0e100c'; for (let x = 18; x < L + 2; x += 2.4) g.fillRect(x, -2, 1.2, 3); box(L + 4, -1.2, 6, 2.2, '#121417', 0.3); brake(L + 9.5, -1.8, 3.4, 3.4);
      box(5, 3.2, 9, 6.6, MET(3.2, 6.6, '#4a5636', '#232a18'), 1.2); g.fillStyle = '#c8a040'; for (let i = 0; i < 5; i++) g.fillRect(5.5 + i * 1.7, 1.9, 1, 1.5);
      g.strokeStyle = '#1a1c1f'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(L - 3, 1.6); g.lineTo(L - 7, 8); g.moveTo(L - 3, 1.6); g.lineTo(L + 1, 8); g.stroke(); grip(3.5, 3.2, 5); guard(7, 3.2); break;
    case 'dmr':
      g.fillStyle = '#3a3a2e'; g.beginPath(); g.moveTo(-10, -1.4); g.lineTo(2, -2.6); g.lineTo(2, 2.6); g.lineTo(-3, 2.6); g.lineTo(-6, 4.8); g.lineTo(-10, 4.8); g.closePath(); g.fill(); g.strokeStyle = '#0c0d0f'; g.lineWidth = 0.7; g.stroke(); box(-9, -2.6, 6, 1.6, '#2a2a22', 0.6);
      box(2, -3, 13, 5.6, MET(-3, 5.6, '#56564a', '#22221c')); hl(3, -2.6, 11); box(15, -2.2, L - 9, 3.8, MET(-2.2, 3.8, '#4a4a3e', '#1c1c16'), 0.6); box(L + 6, -1, 5, 1.8, '#121417', 0.3); brake(L + 10.5, -1.6, 3, 3);
      scope(4, -3, 11); mag(8, 2.6, 3.2, 6, 0.6); grip(4, 2.6, 5); guard(7.2, 2.6); break;
    case 'sniper':
      g.fillStyle = '#3a3f2e'; g.beginPath(); g.moveTo(-11, -1.6); g.lineTo(2, -2.6); g.lineTo(2, 2.6); g.lineTo(-3, 2.6); g.lineTo(-6, 5); g.lineTo(-11, 5); g.closePath(); g.fill(); g.strokeStyle = '#0c0d0f'; g.lineWidth = 0.7; g.stroke(); box(-10, -2.8, 7, 1.6, '#2e3324', 0.6); box(-11.6, -1.8, 1.2, 7, '#141618', 0.3);
      box(2, -2.8, 13, 5.2, MET(-2.8, 5.2, '#4e5442', '#20241a')); hl(3, -2.4, 11); g.strokeStyle = '#a8a8a8'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(12, -1); g.lineTo(13.5, 1.8); g.stroke(); circ(g, 13.7, 2.2, 0.8); g.fillStyle = '#a8a8a8'; g.fill();
      box(15, -1.6, L - 7, 2.6, MET(-1.6, 2.6, '#3a3e44', '#121417'), 0.4); hl(15.5, -1.4, L - 8, 0.4); brake(L + 8, -2.2, 4, 3.8);
      scope(4, -2.8, 14, true); box(7, 2.4, 3, 3.6, '#141618', 0.4); grip(4, 2.4, 5, '#2a2e22'); guard(7.2, 2.4); break;
    case 'hunter':
      g.fillStyle = '#2c3a2c'; g.beginPath(); g.moveTo(-12, -1.8); g.lineTo(2, -3); g.lineTo(2, 3); g.lineTo(-4, 3); g.lineTo(-7, 5.8); g.lineTo(-12, 5.8); g.closePath(); g.fill(); g.strokeStyle = '#0c0d0f'; g.lineWidth = 0.7; g.stroke(); box(-11, -3.2, 8, 1.8, '#223022', 0.6); box(-12.6, -2, 1.4, 8, '#141618', 0.3);
      box(2, -3.2, 15, 6.4, MET(-3.2, 6.4, '#46544a', '#1a221c')); hl(3, -2.8, 13); dark(7, -1.8, 6, 1.4); rail(3, -4.4, 13);
      box(17, -2, L - 9, 3.4, MET(-2, 3.4, '#33383e', '#0f1113'), 0.4); hl(17.5, -1.8, L - 10, 0.4); box(L + 8, -3.2, 7, 5.8, '#121417', 0.8); g.fillStyle = '#2a2e34'; for (let i = 0; i < 3; i++) g.fillRect(L + 9 + i * 2, -2.6, 1.1, 4.6);
      scope(5, -4.4, 16, true); box(8, 3.2, 4, 5, '#141618', 0.6);
      g.strokeStyle = '#1a1c1f'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(L - 4, 1.4); g.lineTo(L - 9, 8.5); g.moveTo(L - 4, 1.4); g.lineTo(L + 1, 8.5); g.stroke(); grip(4.5, 3.2, 5.4, '#223022'); guard(7.8, 3.2); break;
    case 'rocket':
      box(-9, -4.8, L + 16, 9.6, MET(-4.8, 9.6, '#6b7a4c', '#2a3220'), 3.4); hl(-7, -4.2, L + 12, 0.35); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-9, 1.6, L + 16, 1);
      box(-9.6, -5.2, 3, 10.4, '#1d2217', 1); box(L + 4.6, -5.4, 3, 10.8, '#1d2217', 1); g.fillStyle = '#c8a040'; g.fillRect(2, -4.8, 1.4, 9.6); g.fillRect(L - 4, -4.8, 1.4, 9.6);
      box(6, -9, 7, 4, '#16181b', 0.6); g.fillStyle = 'rgba(120,200,255,0.8)'; g.fillRect(12, -8.2, 0.7, 2.4); grip(5, 4.6, 5.4); guard(8.4, 4.6); grip(15, 4.6, 4.6, '#22261c', 0.8); break;
    case 'gl':
      g.fillStyle = '#33382a'; g.beginPath(); g.moveTo(-8, -1.8); g.lineTo(2, -2.8); g.lineTo(2, 2.8); g.lineTo(-8, 3.6); g.closePath(); g.fill(); g.strokeStyle = '#0c0d0f'; g.lineWidth = 0.7; g.stroke();
      box(2, -4.4, 9.5, 8.8, MET(-4.4, 8.8, '#565e48', '#1e2418'), 2.6); g.fillStyle = 'rgba(0,0,0,0.5)'; for (let i = 0; i < 4; i++) g.fillRect(2.6 + i * 2.3, -4.4, 0.9, 8.8); hl(3, -3.8, 8);
      box(11.5, -3.2, L - 4, 6.4, MET(-3.2, 6.4, '#66724e', '#2a3220'), 2.6); hl(12, -2.8, L - 6, 0.4); box(L + 7, -3.6, 2.4, 7.2, '#16181b', 0.8); box(13, -6.6, 4.4, 2.6, '#16181b', 0.6);
      grip(4.5, 4.2, 5); guard(7.8, 4.2); grip(15, 3.2, 4.4, '#22261c', 0.8); break;
    case 'flamer':
      g.fillStyle = '#2a2d31'; g.beginPath(); g.moveTo(-7, -1.6); g.lineTo(3, -2.4); g.lineTo(3, 2.4); g.lineTo(-7, 3.4); g.closePath(); g.fill(); g.strokeStyle = '#0c0d0f'; g.stroke();
      box(3, -3, L - 3, 5.6, MET(-3, 5.6, '#7a8088', '#2c3035'), 1.6); hl(4, -2.6, L - 5); g.fillStyle = '#1a1c1f'; for (let x = 6; x < L - 2; x += 3) g.fillRect(x, -3, 1, 5.6);
      box(L, -2.2, 9, 4, '#22252a', 1.2); box(L + 9, -2.8, 2, 5.2, '#16181b', 0.6);
      g.fillStyle = MET(3, 7, '#d0453a', '#6a1a14'); rr(g, 5, 3, 10, 7, 3.4); g.fill(); g.strokeStyle = '#0c0d0f'; g.stroke(); hl(7, 3.8, 6, 0.45); g.fillStyle = '#e8c36a'; g.fillRect(8, 5.4, 4, 1.4);
      g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(90,170,255,0.95)'; circ(g, L + 12, 0, 1.3); g.fill(); g.globalCompositeOperation = 'source-over'; grip(4, 2.4, 4.2); break;
    case 'laser':
      box(-4, -3.6, L + 8, 7.2, MET(-3.6, 7.2, '#e4e8ee', '#7a828c'), 3); hl(-2, -3, L + 4, 0.7);
      g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(60,230,255,0.95)'; g.fillRect(2, -0.9, L - 2, 1.8); g.fillStyle = 'rgba(60,230,255,0.35)'; g.fillRect(2, -2, L - 2, 4); g.globalCompositeOperation = 'source-over';
      box(L + 3, -1.8, 7, 3.6, '#2a3036', 1.2); box(L + 9.6, -2.6, 1.6, 5.2, '#1a1f24', 0.4); grip(5, 3.4, 5, '#2a3036'); guard(8.4, 3.4); break;
    default: { const base = WEAPONS[key] && WEAPONS[key].dual; if (base) drawGun(g, base); }
  }
}

function drawSoldier(g, p, t) {
  const f = Math.cos(p.ang) >= 0 ? 1 : -1, c = fixCostume(p.costume);
  const skin = SKINS[c[4]], gear = ACCENTS[c[5]], suit = p.suit || p.color, camo = camoPattern(c[2], p.color || suit);
  const cr = !!p.cr, moving = p.onGround && Math.abs(p.vx || 0) > 25, air = !p.onGround;
  const hipY = cr ? 32 : 27.5;
  g.save(); g.translate(p.x + PW / 2, p.y);
  if (p.prot) g.globalAlpha = 0.55 + 0.3 * Math.sin(t * 22);
  g.lineJoin = 'round';
  // feet targets
  const ph = p.walk || 0, run = Math.min(1, Math.abs(p.vx || 0) / 300);
  let feet;
  if (cr) feet = [[-f * 5.5, 44], [f * 7.5, 44]];
  else if (air) feet = [[-f * 4, 42.5], [f * 3.5, 39.5 + Math.sin(t * 6) * 0.8]];
  else if (moving) feet = [0, 1].map(i => { const a = ph + i * Math.PI; return [f * Math.sin(a) * 8 * run, 44 - Math.max(0, -Math.cos(a)) * 4.5 * run]; });
  else feet = [[-f * 3, 44], [f * 3.5, 44]];
  const bob = moving ? -Math.abs(Math.sin(ph)) * 1.4 * run : (p.onGround ? Math.sin(t * 2.6 + (p.id || 0)) * 0.35 : 0);
  const lean = cr ? f * 0.12 : moving ? f * 0.1 * run : air ? f * 0.05 : 0;
  const hips = [[-f * 1.2, hipY + bob], [f * 1.6, hipY + bob]];
  const knee = (h, ft) => ik(h[0], h[1], ft[0], ft[1], 8.6, 8.8, (a, b) => (a[0] - b[0]) * f > 0);
  // pack (behind everything)
  g.save(); g.translate(0, bob); g.rotate(lean); drawPack(g, c[3], f, gear, p.jet, t); g.restore();
  // back leg
  const k0 = knee(hips[0], feet[0]);
  seg(g, hips[0][0], hips[0][1], k0[0], k0[1], 5.4, shade('#000000', 1) && camo); seg(g, k0[0], k0[1], feet[0][0], feet[0][1] - 2.5, 4.8, camo);
  g.fillStyle = 'rgba(0,0,0,0.25)'; circ(g, k0[0], k0[1], 2.4); g.fill(); boot(g, feet[0][0], feet[0][1], f);
  // upper body group
  g.save(); g.translate(0, hipY + bob); g.rotate(lean); g.translate(0, -(hipY + bob) + bob);
  const sh = [f * 0.5, 13.5 + (cr ? 4.5 : 0)];        // shoulder / gun pivot
  const pv = [f * 1, 19 + (cr ? 4.5 : 0)];
  // gun geometry in body space
  const W = WEAPONS[p.inv ? p.inv[p.slot] : 'pistol'] || WEAPONS.pistol;
  const fl = R.flashes.get(p.id), rec = fl ? Math.max(0, 1 - (t - fl) / 0.1) : 0;
  const ca = Math.cos(p.ang), sa = Math.sin(p.ang), kick = -rec * 3;
  const gp = (x, y) => { const yy = f < 0 ? -y : y; return [pv[0] + (x + kick) * ca - yy * sa, pv[1] + (x + kick) * sa + yy * ca]; };
  const isF = (p.inv ? p.inv[p.slot] : '') === 'fists', punch = isF ? Math.max(0, 1 - (t - (R.flashes.get(p.id) || -9)) / 0.18) : 0;
  const grip = isF ? gp(6 + punch * 9, 0) : W.dual ? gp(7, 3) : gp(W.len < 16 ? 7 : 6, 3);
  const fore = isF ? gp(3, 6) : W.dual ? gp(8.5, 7.5) : gp(W.len < 16 ? 7 : Math.min(W.len * 0.62, 22), W.len < 16 ? 2 : 1.5);
  const back = [-f * 1.8, sh[1]], front = [f * 2.2, sh[1] + 0.5];
  const elbow = (s, h) => ik(s[0], s[1], h[0], h[1], 7, 7.4, (a, b) => a[1] > b[1]);
  // back arm to fore-grip
  const e0 = elbow(back, fore); seg(g, back[0], back[1], e0[0], e0[1], 4.6, camo); seg(g, e0[0], e0[1], fore[0], fore[1], 4, camo); g.fillStyle = '#26221e'; circ(g, fore[0], fore[1], 2); g.fill();
  // torso
  const ty = 10.5 + (cr ? 4.5 : 0), tb = hipY + bob;
  g.fillStyle = camo; g.beginPath(); g.moveTo(-f * 5.8, ty + 0.5); g.lineTo(f * 5.6, ty); g.quadraticCurveTo(f * 6.6, ty + 8, f * 5, tb); g.lineTo(-f * 5.2, tb); g.quadraticCurveTo(-f * 6.6, ty + 8, -f * 5.8, ty + 0.5); g.closePath(); g.fill();
  g.strokeStyle = OUT; g.lineWidth = 1; g.stroke();
  // plate carrier
  const vg = g.createLinearGradient(-6, 0, 6, 0); vg.addColorStop(f > 0 ? 0 : 1, shade(gear, 0.7)); vg.addColorStop(f > 0 ? 1 : 0, shade(gear, 1.3));
  g.fillStyle = vg; rr(g, -5.6, ty + 1.8, 11.2, (tb - ty) - 5, 1.6); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.5; for (let y = ty + 4; y < tb - 4; y += 2) { g.beginPath(); g.moveTo(-5, y); g.lineTo(5, y); g.stroke(); }
  g.fillStyle = shade(gear, 0.85); g.strokeStyle = OUT; g.lineWidth = 0.7;
  for (let i = 0; i < 3; i++) { const x = f > 0 ? -0.6 + i * 2.1 : 0.6 - (i + 1) * 2.1; rr(g, x, ty + 8.6, 1.9, 3.6, 0.5); g.fill(); g.stroke(); }
  if (p.suit) { g.fillStyle = p.suit; g.fillRect(-f * 4.6 - 1.2, ty + 3.2, 2.4, 2.4); }  // team patch
  g.fillStyle = '#1e1f22'; g.fillRect(-5.4, tb - 3, 10.8, 2); g.fillStyle = '#8a7a50'; g.fillRect(-1, tb - 3, 2, 2);
  // neck + head
  g.fillStyle = shade(skin, 0.9); g.fillRect(-1.8 + f * 0.4, ty - 3, 3.6, 3.8);
  const hx = f * 0.6, hy = ty - 6.4 + sa * 0.8;
  if (c[0] === 5) { g.fillStyle = camo; g.beginPath(); g.ellipse(hx - f * 1.6, hy - 0.4, 6.4, 7, 0, 0, 7); g.fill(); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke(); }
  const hg = g.createLinearGradient(hx - 4, hy - 5, hx + 4, hy + 5);
  if (c[1] === 8) g.fillStyle = '#1b1c1f'; else { hg.addColorStop(0, shade(skin, 1.12)); hg.addColorStop(1, shade(skin, 0.82)); g.fillStyle = hg; }
  g.beginPath(); g.ellipse(hx, hy, 4.6, 5.3, 0, 0, 7); g.fill(); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke();
  g.beginPath(); g.ellipse(hx + f * 2, hy + 2.6, 2.9, 2.4, 0, 0, 7); g.fill();               // jaw
  g.fillStyle = shade(skin, 0.85); g.beginPath(); g.moveTo(hx + f * 4.3, hy - 0.4); g.lineTo(hx + f * 5.7, hy + 1.4); g.lineTo(hx + f * 4.3, hy + 1.8); g.fill(); // nose
  if (c[1] !== 3) { g.fillStyle = c[1] === 8 ? '#e9c9a6' : 'rgba(0,0,0,0)'; if (c[1] === 8) g.fillRect(hx + f * 0.8 - (f < 0 ? 4 : 0), hy - 1.8, 4, 1.8); g.fillStyle = '#141414'; circ(g, hx + f * 2.7, hy - 0.9, 0.75); g.fill(); g.fillStyle = 'rgba(40,25,15,0.8)'; g.fillRect(hx + f * 1.4 - (f < 0 ? 2.6 : 0), hy - 2.6, 2.6, 0.6); }
  if (c[1] !== 8 && c[0] !== 5 && c[0] !== 7 && c[0] !== 10) { g.fillStyle = shade(skin, 0.78); g.beginPath(); g.ellipse(hx - f * 1.2, hy + 0.2, 1.1, 1.6, 0, 0, 7); g.fill(); }
  drawFaceGear(g, c[1], f, hx, hy, skin);
  drawHeadgear(g, c[0], f, hx, hy, gear, p.color || suit, camo);
  // gun
  const gkey = p.inv ? p.inv[p.slot] : 'pistol', fists = gkey === 'fists';
  g.save(); g.translate(pv[0], pv[1]); g.rotate(p.ang); if (f < 0) g.scale(1, -1); g.translate(kick, 0);
  if (W.dual) { g.save(); g.translate(1.5, 4.5); drawGun(g, W.dual); g.restore(); drawGun(g, W.dual); }
  else if (!fists) drawGun(g, gkey);
  if (rec > 0.55 && !isF) {
    const L = W.len + 10;
    g.globalCompositeOperation = 'lighter';
    g.drawImage(glowSprite('#ffc860'), L - 14, -14, 28, 28);
    g.fillStyle = '#fff1b0'; g.beginPath(); g.moveTo(L, -3.5); g.lineTo(L + 12 + Math.random() * 8, 0); g.lineTo(L, 3.5); g.fill();
    g.fillStyle = 'rgba(255,190,80,0.9)'; g.beginPath(); g.moveTo(L + 2, -5); g.lineTo(L + 6, 0); g.lineTo(L + 2, 5); g.fill();
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
  // front arm to grip (over gun)
  const e1 = elbow(front, grip); seg(g, front[0], front[1], e1[0], e1[1], 4.8, camo); seg(g, e1[0], e1[1], grip[0], grip[1], 4.2, camo);
  g.fillStyle = shade(gear, 0.6); g.beginPath(); g.ellipse(front[0], front[1] + 0.5, 3.2, 2.8, 0, 0, 7); g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.7; g.stroke(); // shoulder pad
  g.fillStyle = '#26221e'; circ(g, grip[0], grip[1], isF ? 2.8 : 2.1); g.fill(); g.stroke();
  if (isF) { g.fillStyle = '#26221e'; circ(g, fore[0], fore[1], 2.6); g.fill(); g.stroke(); }
  // riot shield on the facing side
  if (p.shield > 0) {
    const sx = f * 8.5, sy = ty - 1, hpk = clamp(p.shield / 300, 0, 1);
    g.save(); g.translate(sx, sy);
    const sg = g.createLinearGradient(-4, 0, 4, 0); sg.addColorStop(0, 'rgba(150,180,210,0.55)'); sg.addColorStop(1, 'rgba(70,90,120,0.75)');
    g.fillStyle = sg; g.strokeStyle = OUT; g.lineWidth = 1.2; rr(g, -3.5, 0, 7, 30, 3); g.fill(); g.stroke();
    g.fillStyle = 'rgba(20,25,35,0.6)'; g.fillRect(-3.5, 6, 7, 2.5);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-2.6 * f, 2, 1.2, 24);
    if (hpk < 0.5) { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-3, 12); g.lineTo(0, 16); g.lineTo(-1.5, 21); g.moveTo(0, 16); g.lineTo(3, 18); g.stroke(); }
    if (hpk < 0.25) { g.beginPath(); g.moveTo(3, 4); g.lineTo(0, 9); g.lineTo(2, 13); g.stroke(); }
    g.restore();
  }
  g.restore();
  // front leg (over torso)
  const k1 = knee(hips[1], feet[1]);
  seg(g, hips[1][0], hips[1][1], k1[0], k1[1], 5.6, camo); seg(g, k1[0], k1[1], feet[1][0], feet[1][1] - 2.5, 5, camo);
  g.fillStyle = shade(gear, 0.7); rr(g, k1[0] - 2.2, k1[1] - 2, 4.4, 4, 1.2); g.fill(); g.strokeStyle = OUT; g.lineWidth = 0.6; g.stroke();
  boot(g, feet[1][0], feet[1][1], f);
  g.restore();
}

// soft glow sprites (cached per colour)
const GLOWS = new Map();
function glowSprite(col) {
  let c = GLOWS.get(col); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, col); gr.addColorStop(0.35, col + '88'); gr.addColorStop(1, col + '00');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); GLOWS.set(col, c); return c;
}

function groundY(map, x, y) { if (map.grid) { for (let yy = Math.max(y - 2, GRID_OY), lim = y + 400; yy < lim; yy += 2) if (solidAt(map, x, yy)) return yy; return 1e9; } let best = 1e9; for (const r of map.solids) if (x >= r[0] && x <= r[0] + r[2] && r[1] >= y - 2 && r[1] < best) best = r[1]; return best; }
function drawShadow(g, map, p) {
  const cx = p.x + PW / 2, gy = groundY(map, cx, p.y + PH); const d = gy - (p.y + PH);
  if (d > 260) return; const a = 0.35 * (1 - d / 260), w = 14 * (1 - d / 520);
  g.fillStyle = 'rgba(0,0,0,' + a.toFixed(2) + ')'; g.beginPath(); g.ellipse(cx, gy + 1, w, 3.5, 0, 0, 7); g.fill();
}

// ---------- world ----------
function camUpdate(target, dt, map, zoom) {
  const base = Math.min(R.H / 400, R.W / 700) * (R.opt.zoom || 1);
  R.scale = lerp(R.scale || base, base / (zoom || 1), Math.min(1, dt * 4));
  const vw = R.W / R.scale, vh = R.H / R.scale;
  let tx = target.x, ty = target.y;
  tx = clamp(tx, vw / 2 - 40, map.W - vw / 2 + 40); ty = clamp(ty, vh / 2 - 300, map.floor + 120 - vh / 2);
  if (map.W + 80 < vw) tx = map.W / 2;
  R.cam.x = lerp(R.cam.x, tx, Math.min(1, dt * 6)); R.cam.y = lerp(R.cam.y, ty, Math.min(1, dt * 5));
  if (R.kick) { R.cam.x -= Math.cos(R.kickA) * R.kick; R.cam.y -= Math.sin(R.kickA) * R.kick; R.kick = Math.max(0, R.kick - dt * 40); }
}

function buildSky(th) {
  const T = th.T, W = R.W, H = R.H, c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(W * R.dpr)); c.height = Math.max(1, Math.round(H * R.dpr));
  const g = c.getContext('2d'); g.scale(R.dpr, R.dpr);
  const grd = g.createLinearGradient(0, 0, 0, H);
  T.sky.forEach((col, i) => grd.addColorStop(i / (T.sky.length - 1), col));
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  if (T.stars) for (const s of th.stars) { g.globalAlpha = 0.35 + 0.65 * ((s[3] * 7) % 1); g.fillStyle = '#fff'; g.beginPath(); g.arc(s[0] * W, s[1] * H, s[2] * 0.7, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  if (T.sun) { const [col, sx, sy, r, ring] = T.sun; const x = W * sx, y = H * sy; const gl = g.createRadialGradient(x, y, r * 0.3, x, y, r * 4); gl.addColorStop(0, col); gl.addColorStop(0.25, col + '55'); gl.addColorStop(1, col + '00'); g.fillStyle = gl; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (ring) { g.fillStyle = T.sky[1]; for (let i = 0; i < 5; i++) g.fillRect(x - r, y + r * 0.1 + i * r * 0.18, r * 2, r * 0.06 + i * 1.2); } }
  if (T.earth) { const x = W * 0.78, y = H * 0.22, r = 46; const gl = g.createRadialGradient(x, y, r, x, y, r * 1.6); gl.addColorStop(0, 'rgba(90,150,255,0.45)'); gl.addColorStop(1, 'rgba(90,150,255,0)'); g.fillStyle = gl; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); g.fillStyle = '#2f6fd6'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#3fa65a'; g.beginPath(); g.ellipse(x - 12, y - 8, 18, 12, 0.5, 0, 7); g.ellipse(x + 16, y + 14, 12, 9, -0.3, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(x + 14, y + 6, r, 0, 7); g.fill(); }
  // sun rays
  if (T.sun && !T.sun[4]) { const [col, sx, sy] = T.sun; const x = W * sx, y = H * sy; g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) { const a = 1.35 + i * 0.2 + Math.sin(i * 7) * 0.05, len = H * 1.6, w = 0.04 + (i % 3) * 0.02; const gr = g.createLinearGradient(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len); gr.addColorStop(0, col + '1c'); gr.addColorStop(0.6, col + '08'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a - w) * len, y + Math.sin(a - w) * len); g.lineTo(x + Math.cos(a + w) * len, y + Math.sin(a + w) * len); g.closePath(); g.fill(); }
    g.globalCompositeOperation = 'source-over'; }
  // vignette cache
  const v = document.createElement('canvas'); v.width = c.width; v.height = c.height; const vg = v.getContext('2d'); vg.scale(R.dpr, R.dpr);
  const rg = vg.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
  rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.38)'); vg.fillStyle = rg; vg.fillRect(0, 0, W, H);
  // per-map colour tone (warm canyon, cold frost, neon magenta…)
  const tone = { canyon: 'rgba(255,140,60,0.07)', frost: 'rgba(80,160,255,0.07)', jungle: 'rgba(60,200,120,0.05)', neon: 'rgba(200,60,255,0.07)', moon: 'rgba(120,140,200,0.05)', beach: 'rgba(255,220,140,0.05)' }[th.theme];
  if (tone) { const tg = vg.createLinearGradient(0, 0, 0, H); tg.addColorStop(0, tone); tg.addColorStop(1, 'rgba(0,0,0,0)'); vg.fillStyle = tg; vg.fillRect(0, 0, W, H); }
  th.sky = c; th.vig = v; th.skyKey = W + 'x' + H + '@' + R.dpr;
}

function drawBackground(g, map) {
  const th = R.theme, T = th.T, W = R.W, H = R.H;
  if (th.skyKey !== W + 'x' + H + '@' + R.dpr) buildSky(th);
  g.drawImage(th.sky, 0, 0, W, H);
  if (T.clouds) { g.fillStyle = 'rgba(255,255,255,0.8)'; for (const c of th.clouds) { const x = ((c[0] + R.t * 12 - R.cam.x * 0.05) % (W + 400) + W + 400) % (W + 400) - 200, y = H * c[1]; g.beginPath(); g.ellipse(x, y, c[2], c[2] * 0.3, 0, 0, 7); g.ellipse(x + c[2] * 0.4, y - c[2] * 0.15, c[2] * 0.5, c[2] * 0.3, 0, 0, 7); g.fill(); } }
  const s = R.scale;
  for (const L of th.layers) {
    const ls = s * (0.7 + L.f * 0.6);
    const lw = L.LW * ls, lh = L.LH * ls;
    let ox = -((R.cam.x * L.f * s) % lw); if (ox > 0) ox -= lw;
    const bottom = Math.min(H + lh * 0.12, Math.max(H * 0.55, H * 0.5 + (map.floor - 80 - R.cam.y) * s * (0.12 + L.f * 0.45)));
    for (let x = ox; x < W; x += lw) g.drawImage(L.c, x, bottom - lh, lw + 1, lh);
    if (bottom < H) { g.fillStyle = L.col; g.fillRect(0, bottom - 1, W, H - bottom + 1); }
    if (!R.lowFx) { const fogC = T.sky[T.sky.length - 1]; const fg = g.createLinearGradient(0, bottom - lh * 0.5, 0, bottom); fg.addColorStop(0, fogC + '00'); fg.addColorStop(1, fogC + '30'); g.fillStyle = fg; g.fillRect(0, bottom - lh * 0.5, W, lh * 0.5); }
  }
}

function drawDeco(g, map) {
  const th = R.theme, d = th.T.deco;
  for (const o of th.deco) {
    const x = o.x, y = o.y, k = o.k;
    if (d === 'jungle') { if (o.under && o.s[3] < 60) { g.strokeStyle = '#3f8f2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + o.s[3]); g.quadraticCurveTo(x + Math.sin(R.t + k * 9) * 6, y + o.s[3] + 25, x + 2, y + o.s[3] + 30 + k * 40); g.stroke(); } else { g.fillStyle = '#3f9a2a'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + i * 4, y); g.lineTo(x + i * 5 + 2, y - 10 - k * 8); g.lineTo(x + i * 4 + 3, y); g.fill(); } } }
    else if (d === 'frost') { if (o.under && o.s[3] < 60) { g.fillStyle = 'rgba(220,240,255,0.9)'; g.beginPath(); g.moveTo(x - 4, y + o.s[3]); g.lineTo(x, y + o.s[3] + 10 + k * 16); g.lineTo(x + 4, y + o.s[3]); g.fill(); } else { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, 14 + k * 10, 6, 0, Math.PI, 0); g.fill(); } }
    else if (d === 'canyon') { if (k < 0.3) { g.fillStyle = '#3f7a3a'; g.fillRect(x - 3, y - 22, 6, 22); g.fillRect(x - 9, y - 14, 6, 4); g.fillRect(x - 9, y - 18, 3, 6); } else if (k < 0.6) { g.fillStyle = '#6e3820'; g.beginPath(); g.ellipse(x, y, 9, 5, 0, Math.PI, 0); g.fill(); } }
    else if (d === 'beach') { if (k < 0.25) { g.fillStyle = '#ff8a7a'; g.beginPath(); g.arc(x, y - 3, 4, Math.PI, 0); g.fill(); } else if (k < 0.5) { g.fillStyle = '#5aa83a'; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * 3, y); g.lineTo(x + i * 6, y - 9); g.lineTo(x + i * 3 + 2, y); g.fill(); } } }
    else if (d === 'neon') { if (k < 0.3) { g.fillStyle = k < 0.15 ? '#ff3fa4' : '#39f3ff'; g.globalAlpha = 0.6 + 0.4 * Math.sin(R.t * 4 + k * 20); g.fillRect(x - 10, y - 4, 20, 3); g.globalAlpha = 1; } else if (k < 0.45) { g.strokeStyle = '#556'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 26); g.stroke(); g.fillStyle = Math.sin(R.t * 3 + k * 9) > 0 ? '#f33' : '#600'; g.fillRect(x - 2, y - 29, 4, 4); } }
    else if (d === 'moon') { if (k < 0.2) { g.strokeStyle = '#aaa'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 30); g.stroke(); g.fillStyle = '#e8e8f0'; g.beginPath(); g.arc(x, y - 32, 6, Math.PI * 0.8, Math.PI * 2.2); g.fill(); } else if (k < 0.5) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(x, y + 8, 10, 3, 0, 0, 7); g.fill(); } }
  }
}

function drawProp(g, o) {
  const x = o.x, y = o.y, k = o.k; g.lineJoin = 'round'; g.strokeStyle = OUT; g.lineWidth = 1;
  const lg = (x0, y0, x1, y1, a, b) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; };
  switch (o.t) {
    case 'crate': case 'mcrate': {
      const s = 18 + k * 8, m = o.t === 'mcrate';
      g.fillStyle = m ? lg(x, y - s, x + s, y, '#6c7480', '#3a4048') : lg(x, y - s, x + s, y, '#b88a52', '#7a5530'); g.fillRect(x - s / 2, y - s, s, s); g.strokeRect(x - s / 2, y - s, s, s);
      g.strokeStyle = m ? '#2a2e34' : '#5a3d22'; g.lineWidth = 2; g.strokeRect(x - s / 2 + 2, y - s + 2, s - 4, s - 4); g.beginPath(); g.moveTo(x - s / 2 + 3, y - 3); g.lineTo(x + s / 2 - 3, y - s + 3); g.stroke();
      if (R.themeFor === 'frost') { g.fillStyle = '#f4fbff'; g.beginPath(); g.ellipse(x, y - s, s / 2 + 1, 3, 0, Math.PI, 0); g.fill(); }
      if (k > 0.6) { const s2 = s * 0.7; g.fillStyle = m ? '#59616c' : '#a67a46'; g.fillRect(x - s / 2 + o.f * 4, y - s - s2, s2, s2); g.strokeStyle = OUT; g.lineWidth = 1; g.strokeRect(x - s / 2 + o.f * 4, y - s - s2, s2, s2); }
      break; }
    case 'barrel': { const col = ['#a83228', '#2d5a8a', '#4a5a2a', '#c48a20'][(k * 4) | 0]; g.fillStyle = lg(x - 7, 0, x + 7, 0, shade(col, 1.3), shade(col, 0.6)); rr(g, x - 7, y - 20, 14, 20, 2); g.fill(); g.stroke(); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x - 7, y - 15, 14, 1.6); g.fillRect(x - 7, y - 6, 14, 1.6); g.fillStyle = shade(col, 0.5); g.beginPath(); g.ellipse(x, y - 20, 7, 2, 0, 0, 7); g.fill(); g.stroke(); break; }
    case 'rock': case 'icerock': { const ice = o.t === 'icerock', w = 14 + k * 14; g.fillStyle = ice ? lg(x, y - w, x, y, '#e6f4ff', '#8fb0c8') : lg(x, y - w, x, y, '#a0866a', '#5e4a38'); g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2.6, y - w * 0.5); g.lineTo(x - w / 8, y - w * 0.7); g.lineTo(x + w / 3, y - w * 0.55); g.lineTo(x + w / 2, y); g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(x - w / 2.6, y - w * 0.5); g.lineTo(x - w / 8, y - w * 0.7); g.lineTo(x - w / 10, y - w * 0.4); g.fill(); break; }
    case 'sandbag': { const n = 3 + ((k * 2) | 0); for (let r = 0; r < 2; r++) for (let i = 0; i < n - r; i++) { const bx = x - n * 5 + i * 10 + r * 5, by = y - 5 - r * 8; g.fillStyle = lg(bx, by - 4, bx, by + 4, '#c8b48a', '#8a7650'); g.beginPath(); g.ellipse(bx, by, 6, 4.4, 0, 0, 7); g.fill(); g.stroke(); } break; }
    case 'cactus': g.fillStyle = lg(x - 4, 0, x + 4, 0, '#5a9a4a', '#2e5a26'); rr(g, x - 4, y - 30, 8, 30, 4); g.fill(); g.stroke(); rr(g, x - 13, y - 22, 6, 12, 3); g.fill(); g.stroke(); g.fillRect(x - 10, y - 13, 7, 4); break;
    case 'torch': g.fillStyle = '#4a3a2a'; g.fillRect(x - 1.5, y - 34, 3, 16); g.fillStyle = '#2a2a2a'; g.fillRect(x - 4, y - 36, 8, 4);
      { const fl = 0.8 + Math.sin(R.t * 13 + k * 20) * 0.12 + Math.random() * 0.08; g.fillStyle = '#ffb02e'; g.beginPath(); g.ellipse(x, y - 42, 4 * fl, 7 * fl, 0, 0, 7); g.fill(); g.fillStyle = '#fff3b0'; g.beginPath(); g.ellipse(x, y - 40, 2, 3.5, 0, 0, 7); g.fill();
        if (!R.lowFx) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 * fl; g.drawImage(glowSprite('#ff9a30'), x - 70, y - 110, 140, 140); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } } break;
    case 'bones': g.fillStyle = '#d8cfb8'; g.beginPath(); g.ellipse(x, y - 5, 6, 5, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#222'; g.fillRect(x - 3, y - 7, 2, 2); g.fillRect(x + 1, y - 7, 2, 2); g.strokeStyle = '#d8cfb8'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + 6, y - 1); g.lineTo(x + 18, y - 3); g.stroke(); break;
    case 'urn': g.fillStyle = lg(x - 7, 0, x + 7, 0, '#9a6a3a', '#4a2e18'); g.beginPath(); g.moveTo(x - 4, y - 22); g.lineTo(x + 4, y - 22); g.quadraticCurveTo(x + 10, y - 12, x + 5, y); g.lineTo(x - 5, y); g.quadraticCurveTo(x - 10, y - 12, x - 4, y - 22); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,220,150,0.25)'; g.fillRect(x - 6, y - 14, 12, 2); break;
    case 'tire': g.fillStyle = '#1e1e1e'; g.beginPath(); g.ellipse(x, y - 4, 10, 4, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#444'; g.beginPath(); g.ellipse(x, y - 4.5, 4, 1.6, 0, 0, 7); g.fill(); break;
    case 'pine': g.fillStyle = '#5a3a22'; g.fillRect(x - 2, y - 8, 4, 8); for (let i = 0; i < 3; i++) { g.fillStyle = shade('#2e5a3a', 1 + i * 0.1); g.beginPath(); g.moveTo(x, y - 44 + i * 10); g.lineTo(x + 13 - i * 2, y - 14 - i * 2 + i * 0); g.lineTo(x - 13 + i * 2, y - 14 - i * 2); g.closePath(); g.fill(); g.stroke(); } g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y - 44); g.lineTo(x + 4, y - 37); g.lineTo(x - 4, y - 37); g.fill(); break;
    case 'bush': case 'fern': for (let i = 0; i < 5; i++) { g.fillStyle = shade('#3f7a2e', 0.8 + i * 0.08); g.beginPath(); g.ellipse(x - 12 + i * 6, y - 7 - Math.sin(i * 1.7) * 3, 8, 7, 0, 0, 7); g.fill(); } if (o.t === 'fern') { g.strokeStyle = '#2e6a22'; g.lineWidth = 2; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + i * 6, y - 20, x + i * 12, y - 16); g.stroke(); } } break;
    case 'ruin': g.fillStyle = lg(x - 8, 0, x + 8, 0, '#9a9680', '#5e5a48'); g.fillRect(x - 8, y - 34, 16, 34); g.strokeRect(x - 8, y - 34, 16, 34); g.fillStyle = '#7a7660'; g.fillRect(x - 11, y - 38, 22, 5); g.strokeRect(x - 11, y - 38, 22, 5); g.fillStyle = 'rgba(70,140,40,0.6)'; g.fillRect(x - 8, y - 30, 5, 18); break;
    case 'lamp': g.fillStyle = '#2a2d36'; g.fillRect(x - 1.5, y - 52, 3, 52); g.fillRect(x - 1.5, y - 52, o.f * 12, 3); g.fillStyle = '#ff4fa3'; g.fillRect(x + o.f * 10 - 3, y - 50, 6, 3); if (!R.lowFx) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55; g.drawImage(glowSprite('#ff4fa3'), x + o.f * 10 - 28, y - 70, 56, 56); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } break;
    case 'vending': g.fillStyle = lg(x - 9, 0, x + 9, 0, '#3a2a6a', '#1a1238'); rr(g, x - 9, y - 30, 18, 30, 2); g.fill(); g.stroke(); g.fillStyle = 'rgba(57,243,255,0.75)'; g.fillRect(x - 6, y - 26, 8, 14); g.fillStyle = '#ff4fa3'; g.fillRect(x + 4, y - 26, 2, 6); break;
    case 'antenna': g.strokeStyle = '#6a7080'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 40); g.moveTo(x - 8, y - 30); g.lineTo(x + 8, y - 30); g.moveTo(x - 5, y - 36); g.lineTo(x + 5, y - 36); g.stroke(); g.fillStyle = Math.sin(R.t * 4 + k * 9) > 0 ? '#ff3b3b' : '#5a1010'; circ(g, x, y - 41, 2); g.fill(); break;
    case 'tank': g.fillStyle = lg(x - 5, 0, x + 5, 0, '#f0f0f4', '#9aa0aa'); rr(g, x - 5, y - 24, 10, 24, 5); g.fill(); g.stroke(); g.fillStyle = '#e84a3a'; g.fillRect(x - 5, y - 16, 10, 3); break;
    case 'dish': g.fillStyle = '#9aa0aa'; g.fillRect(x - 2, y - 14, 4, 14); g.fillStyle = lg(x - 14, 0, x + 14, 0, '#f4f4f8', '#a0a6b0'); g.beginPath(); g.ellipse(x, y - 20, 14, 7, -0.5 * o.f, 0, Math.PI); g.fill(); g.stroke(); break;
    case 'palm': g.strokeStyle = '#7a5a34'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + o.f * 8, y - 30, x + o.f * 4, y - 56); g.stroke(); g.fillStyle = '#3f8a3a'; for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.55; g.beginPath(); g.ellipse(x + o.f * 4 + Math.cos(a) * 14, y - 56 + Math.sin(a) * 6 + 6, 16, 4, a, 0, 7); g.fill(); } break;
    case 'ring': g.strokeStyle = '#e8402f'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y - 9, 8, 8, 0, 0, 7); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x, y - 9, 8, i * 1.57, i * 1.57 + 0.5); g.stroke(); } break;
    case 'umbrella': g.strokeStyle = '#ddd'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + o.f * 3, y - 34); g.stroke(); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#fff' : '#e8402f'; g.beginPath(); g.moveTo(x + o.f * 3, y - 36); g.arc(x + o.f * 3, y - 30, 20, Math.PI + i * Math.PI / 4, Math.PI + (i + 1) * Math.PI / 4); g.fill(); } break;
  }
}

function drawLand(g, r, L, T) {
  const th = R.theme.theme;
  // soft shadow behind
  g.save(); g.translate(5, 7); g.fillStyle = 'rgba(0,0,0,0.2)'; g.fill(L.path); g.restore();
  // rock body with texture, then depth shading toward the underside
  g.fillStyle = R.theme.pattern; g.fill(L.path);
  const dg = g.createLinearGradient(0, r[1], 0, L.bottom); dg.addColorStop(0, 'rgba(0,0,0,0)'); dg.addColorStop(0.55, 'rgba(0,0,0,0.18)'); dg.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = dg; g.fill(L.path);
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.3; g.lineJoin = 'round'; g.stroke(L.path);
  // surface cap following the uneven top
  const tp = L.top; g.lineCap = 'round'; g.lineJoin = 'round';
  const line = (w, col, dy) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(tp[0][0], tp[0][1] + dy); for (const p of tp) g.lineTo(p[0], p[1] + dy); g.stroke(); };
  line(8, shade(T.top, 0.75), 3);
  line(6.5, T.top, 1.5);
  line(1.6, 'rgba(255,255,255,0.45)', -1);
  if (th === 'frost' || th === 'jungle' || th === 'beach') { // drips / grass fringe hanging over the edge
    g.fillStyle = th === 'frost' ? '#f6fcff' : th === 'jungle' ? '#4f9a30' : shade(T.top, 0.9);
    for (let i = 1; i < tp.length - 1; i += 1) { const p = tp[i], k = (i * 7919) % 5; if (k > 2) continue; g.beginPath(); g.moveTo(p[0] - 3, p[1] + 4); g.lineTo(p[0] + 3, p[1] + 4); g.lineTo(p[0] + (k - 1), p[1] + 9 + k * 2.5); g.closePath(); g.fill(); }
  }
  g.lineCap = 'butt';
}

function drawWeather(g, map) {
  const w = R.theme.T.weather; if (!w || R.lowFx || !R.opt.weather) return;
  const x0 = R.cam.x - R.W / R.scale / 2, y0 = R.cam.y - R.H / R.scale / 2, vw = R.W / R.scale, vh = R.H / R.scale;
  for (const p of R.theme.wx) {
    let x, y;
    if (w === 'snow') { x = ((p[0] + Math.sin(R.t + p[2] * 10) * 30 + R.t * 20) % vw + vw) % vw + x0; y = ((p[1] + R.t * (40 + p[2] * 40)) % vh + vh) % vh + y0; g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(x, y, 2 + p[2] * 2, 2 + p[2] * 2); }
    else if (w === 'rain') { x = ((p[0] - R.t * 120) % vw + vw) % vw + x0; y = ((p[1] + R.t * 700 * (0.7 + p[2] * 0.5)) % vh + vh) % vh + y0; g.strokeStyle = 'rgba(150,180,255,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y + 14); g.stroke(); }
    else if (w === 'dust') { x = ((p[0] + R.t * 18 + Math.sin(R.t * 0.5 + p[2] * 9) * 20) % vw + vw) % vw + x0; y = ((p[1] + Math.sin(R.t * 0.3 + p[2] * 20) * 15) % vh + vh) % vh + y0; g.fillStyle = 'rgba(255,230,190,' + (0.15 + p[2] * 0.25).toFixed(2) + ')'; g.fillRect(x, y, 1.6, 1.6); }
    else if (w === 'flies') { x = ((p[0] + Math.sin(R.t * 0.7 + p[2] * 20) * 40) % vw + vw) % vw + x0; y = ((p[1] + Math.cos(R.t * 0.5 + p[2] * 9) * 30) % vh + vh) % vh + y0; g.fillStyle = 'rgba(230,255,140,' + (0.3 + 0.7 * Math.abs(Math.sin(R.t * 2 + p[2] * 30))) + ')'; g.fillRect(x, y, 2.5, 2.5); }
  }
}

function drawPickup(g, k) {
  if (!k.active) { if (k.fixed !== false) { g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(k.x - 16, k.y + 14, 32, 3); } return; }
  const bob = Math.sin(R.t * 3 + k.id) * 3;
  if (!R.lowFx) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55 + 0.25 * Math.sin(R.t * 4 + k.id); g.drawImage(glowSprite(k.kind === 'hp' ? '#ff6060' : k.kind === 'sh' ? '#80c0ff' : k.kind === 'gas' ? '#a0e060' : k.kind === 'mine' ? '#ff7060' : '#ffe680'), k.x - 28, k.y + bob - 28, 56, 56); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(k.x, k.y + 22, 14 - bob, 3, 0, 0, 7); g.fill();
  if (k.kind === 'gas' || k.kind === 'mine') { g.save(); g.translate(k.x, k.y + bob);
    if (k.kind === 'gas') { g.fillStyle = '#5a7a3a'; g.strokeStyle = OUT; g.lineWidth = 1; rr(g, -6, -9, 12, 18, 3); g.fill(); g.stroke(); g.fillStyle = '#c8d84a'; g.fillRect(-6, -1, 12, 3); g.fillStyle = '#333'; g.fillRect(-3, -12, 6, 3); }
    else { g.fillStyle = '#2e3328'; g.strokeStyle = OUT; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 2, 11, 5, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#4a5238'; g.fillRect(-6, -4, 12, 4); g.fillStyle = '#ff3030'; g.beginPath(); g.arc(0, -5, 2, 0, 7); g.fill(); }
    g.restore(); if (R.opt.names !== false) { g.font = 'bold 9px system-ui'; g.textAlign = 'center'; g.fillStyle = k.kind === 'gas' ? '#c8e88a' : '#ffb0a0'; g.fillText(k.kind === 'gas' ? 'Gas Grenades' : 'Proximity Mines', k.x, k.y - 20 + bob); } return; }
  if (k.kind === 'sh') { g.save(); g.translate(k.x, k.y + bob); const sg = g.createLinearGradient(-8, 0, 8, 0); sg.addColorStop(0, 'rgba(160,190,220,0.8)'); sg.addColorStop(1, 'rgba(70,90,120,0.9)'); g.fillStyle = sg; g.strokeStyle = OUT; g.lineWidth = 1.2; rr(g, -8, -14, 16, 28, 4); g.fill(); g.stroke(); g.fillStyle = 'rgba(20,25,35,0.6)'; g.fillRect(-8, -8, 16, 3); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(-5, -11, 2, 22); g.restore();
    if (R.opt.names !== false) { g.font = 'bold 9px system-ui'; g.textAlign = 'center'; g.fillStyle = '#cfe6ff'; g.fillText('Riot Shield', k.x, k.y - 20 + bob); } return; }
  if (k.kind === 'hp') { g.fillStyle = '#fff'; rr(g, k.x - 11, k.y - 9 + bob, 22, 18, 3); g.fill(); g.fillStyle = '#e33'; g.fillRect(k.x - 2.5, k.y - 6 + bob, 5, 12); g.fillRect(k.x - 6, k.y - 2.5 + bob, 12, 5); }
  else { g.save(); g.translate(k.x - (WEAPONS[k.w].len + 10) / 2, k.y + bob); drawGun(g, k.w); g.restore();
    if (R.opt.names !== false) { g.font = 'bold 9px system-ui'; g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillText(WEAPONS[k.w].name, k.x + 0.8, k.y - 15 + bob); g.fillStyle = '#ffe9a8'; g.fillText(WEAPONS[k.w].name, k.x, k.y - 16 + bob); } }
}

function drawFlag(g, f, team, carried) {
  const x = f[0], y = f[1];
  if (!carried) { g.fillStyle = TEAM_COL[team] + '55'; g.beginPath(); g.ellipse(x, y, 26, 6, 0, 0, 7); g.fill(); }
  g.strokeStyle = '#ddd'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - (carried ? 70 : 60)); g.stroke();
  const top = y - (carried ? 70 : 60); g.fillStyle = TEAM_COL[team]; g.beginPath(); g.moveTo(x, top);
  for (let i = 0; i <= 6; i++) g.lineTo(x + i * 5, top + Math.sin(R.t * 8 + i) * 2);
  for (let i = 6; i >= 0; i--) g.lineTo(x + i * 5, top + 18 + Math.sin(R.t * 8 + i) * 2);
  g.fill();
}

function drawBullet(g, b) {
  const sp = Math.hypot(b.vx, b.vy), W = WEAPONS[b.w];
  if (W.flame) { const k = clamp(b.age / (W.range / W.speed), 0, 1), r = 6 + k * 22; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.9 * (1 - k * 0.7); g.drawImage(glowSprite(k < 0.3 ? '#ffe9a0' : k < 0.65 ? '#ff8a20' : '#c0301a'), b.x - r, b.y - r, r * 2, r * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; if (k > 0.6 && Math.random() < 0.15) fxSmoke(b.x, b.y, 1, 'rgba(60,50,45,'); return; }
  const tl = Math.min((W.beam ? 160 : W.zoom ? 220 : 50), Math.hypot(b.x - b.sx, b.y - b.sy));
  const ux = b.vx / sp, uy = b.vy / sp;
  const col = W.beam ? '#7ff3ff' : W.zoom ? '#ffffff' : '#ffd36a';
  g.lineCap = 'round';
  if (!R.lowFx) { g.globalAlpha = 0.28; g.strokeStyle = col; g.lineWidth = W.beam ? 9 : 6; g.beginPath(); g.moveTo(b.x - ux * tl * 0.7, b.y - uy * tl * 0.7); g.lineTo(b.x, b.y); g.stroke(); g.globalAlpha = 1; }
  g.strokeStyle = col; g.lineWidth = W.beam ? 3.5 : W.zoom ? 2.5 : 2.2;
  g.beginPath(); g.moveTo(b.x - ux * tl, b.y - uy * tl); g.lineTo(b.x, b.y); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x, b.y, 1.8, 0, 7); g.fill(); g.lineCap = 'butt';
}

function drawProj(g, q) {
  if (q.type === 0) {
    const a = Math.atan2(q.vy, q.vx); g.save(); g.translate(q.x, q.y); g.rotate(a);
    g.fillStyle = '#6b7a46'; rr(g, -10, -3.5, 18, 7, 3); g.fill(); g.fillStyle = '#d33'; g.fillRect(6, -3.5, 4, 7);
    g.fillStyle = '#ffb02e'; g.beginPath(); g.moveTo(-10, -3); g.lineTo(-20 - Math.random() * 8, 0); g.lineTo(-10, 3); g.fill(); g.restore();
    if (Math.random() < 0.7) fxSmoke(q.x - Math.cos(a) * 14, q.y - Math.sin(a) * 14, 1, 'rgba(160,160,160,');
  } else if (q.type === 3) {
    g.fillStyle = '#5a7a3a'; g.strokeStyle = OUT; g.lineWidth = 1; rr(g, q.x - 4, q.y - 6, 8, 12, 2); g.fill(); g.stroke(); g.fillStyle = '#c8d84a'; g.fillRect(q.x - 4, q.y - 1, 8, 2); g.fillStyle = '#333'; g.fillRect(q.x - 2, q.y - 8, 4, 2);
    if (Math.random() < 0.4) fxSmoke(q.x, q.y, 1, 'rgba(150,200,90,');
  } else if (q.type === 4) {
    g.fillStyle = '#2e3328'; g.strokeStyle = OUT; g.lineWidth = 1; g.beginPath(); g.ellipse(q.x, q.y, 7, 3.5, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#4a5238'; g.fillRect(q.x - 4, q.y - 4.5, 8, 2);
    const on = q.st === 2 ? Math.sin(R.t * 10) > 0 : q.st === 1; g.fillStyle = on ? '#ff3030' : '#601010'; g.beginPath(); g.arc(q.x, q.y - 4, 1.6, 0, 7); g.fill();
    if (on && !R.lowFx) { g.globalCompositeOperation = 'lighter'; g.drawImage(glowSprite('#ff3030'), q.x - 9, q.y - 13, 18, 18); g.globalCompositeOperation = 'source-over'; }
  } else if (q.type === 2) {
    g.fillStyle = '#4f5a3a'; g.strokeStyle = OUT; g.lineWidth = 1; g.beginPath(); g.ellipse(q.x, q.y, 5.5, 4, Math.atan2(q.vy, q.vx), 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#d4a21c'; g.fillRect(q.x - 1, q.y - 4, 2, 8); if (Math.random() < 0.5) fxSmoke(q.x, q.y, 1, 'rgba(170,170,170,');
  } else {
    g.fillStyle = '#3f5a2a'; g.beginPath(); g.arc(q.x, q.y, 6, 0, 7); g.fill();
    g.fillStyle = Math.sin(R.t * 20) > 0 ? '#ff3030' : '#601010'; g.fillRect(q.x - 1.5, q.y - 8, 3, 3);
  }
}

// view: {map, players, me, projs, pickups, flags, bullets, teams}
function drawWorld(V, dt) {
  const g = R.ctx, map = V.map;
  if (R.themeFor !== map.id) { R.theme = buildTheme(map); R.themeFor = map.id; }
  R.t += dt; R.map = map; stepParts(dt); if (!R.opt.shake) R.shake = 0;
  g.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
  drawBackground(g, map);
  let sx = 0, sy = 0; if (R.shake > 0) { R.shake = Math.max(0, R.shake - dt * 30); sx = (Math.random() - 0.5) * R.shake; sy = (Math.random() - 0.5) * R.shake; }
  const s = R.scale;
  g.setTransform(R.dpr * s, 0, 0, R.dpr * s, R.dpr * (R.W / 2 - R.cam.x * s + sx), R.dpr * (R.H / 2 - R.cam.y * s + sy));
  const T = R.theme.T, vx0 = R.cam.x - R.W / s / 2 - 50, vx1 = R.cam.x + R.W / s / 2 + 50;
  // interior backdrops (rooms, tunnels)
  if (map.bg && map.bg.length) {
    for (const r of map.bg) { if (r[0] > vx1 || r[0] + r[2] < vx0) continue; g.fillStyle = R.theme.pattern; g.fillRect(r[0], r[1], r[2], r[3]); g.fillStyle = map.indoor ? 'rgba(6,4,3,0.72)' : 'rgba(10,8,12,0.55)'; g.fillRect(r[0], r[1], r[2], r[3]); }
    if (!map.indoor) for (const r of map.bg) { if (r[0] > vx1 || r[0] + r[2] < vx0) continue; g.fillStyle = 'rgba(255,210,140,0.12)'; for (let wx = r[0] + 30; wx < r[0] + r[2] - 40; wx += 90) for (let wy = r[1] + 50; wy < r[1] + r[3] - 60; wy += 110) g.fillRect(wx, wy, 26, 18); }
  }
  // platforms
  for (const r of map.solids) {
    if (r[0] > vx1 || r[0] + r[2] < vx0 || r[1] < -100) continue;
    const land = R.theme.land && R.theme.land.get(r);
    if (land) { drawLand(g, r, land, T); continue; }
    if (!R.lowFx && r[3] < 80) { const sg = g.createLinearGradient(0, r[1] + r[3], 0, r[1] + r[3] + 34); sg.addColorStop(0, 'rgba(0,0,0,0.28)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sg; g.fillRect(r[0] + 4, r[1] + r[3], r[2] - 8, 34); }
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(r[0] + 6, r[1] + 8, r[2], Math.min(r[3], 40)); // drop shadow
    g.fillStyle = R.theme.pattern; g.fillRect(r[0], r[1], r[2], r[3]);
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(r[0], r[1], 3, r[3]);
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(r[0] + r[2] - 3, r[1], 3, r[3]);
    g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(r[0], r[1] + r[3] - 5, r[2], 5);
    g.fillStyle = T.top; g.fillRect(r[0] - 2, r[1] - 1, r[2] + 4, 8);
    g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(r[0] - 2, r[1] - 1, r[2] + 4, 2);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(r[0], r[1] + 7, r[2], 2);
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.2; g.strokeRect(r[0] - 2, r[1] - 1, r[2] + 4, r[3] + 1);
    if (T.top2) { g.fillStyle = T.top2; g.globalAlpha = 0.5 + 0.3 * Math.sin(R.t * 3); g.fillRect(r[0], r[1] + r[3] - 3, r[2], 2); g.globalAlpha = 1; }
  }
  for (let i = R.holes.length - 1; i >= 0; i--) { const h = R.holes[i]; h.life -= dt; if (h.life <= 0) { R.holes.splice(i, 1); continue; } const a = Math.min(1, h.life / 2); g.fillStyle = 'rgba(0,0,0,' + (0.65 * a).toFixed(2) + ')'; g.beginPath(); g.arc(h.x, h.y, 1.6, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,' + (0.18 * a).toFixed(2) + ')'; g.lineWidth = 0.6; g.beginPath(); g.arc(h.x, h.y, 2.4, 0, 7); g.stroke(); }
  drawDeco(g, map);
  for (const o of R.theme.props) if (o.x > vx0 && o.x < vx1) drawProp(g, o);
  for (let i = R.decals.length - 1; i >= 0; i--) { const d = R.decals[i]; d.life -= dt; if (d.life <= 0) { R.decals.splice(i, 1); continue; } g.fillStyle = 'rgba(20,14,10,' + (Math.min(1, d.life / 3) * 0.5).toFixed(2) + ')'; g.beginPath(); g.ellipse(d.x, d.y + 2, d.r, d.r * 0.22, 0, 0, 7); g.fill(); }
  for (const k of V.pickups) drawPickup(g, k);
  if (V.flags) { const carried = (i) => !!V.flags[i][3]; if (!carried(0)) drawFlag(g, V.flags[0], 'r', 0); if (!carried(1)) drawFlag(g, V.flags[1], 'b', 0); }
  // players
  for (const p of V.players) {
    if (p.dead) continue;
    if (V.flags) for (let i = 0; i < 2; i++) if (V.flags[i][3] === p.id) drawFlag(g, [p.x + PW / 2 - 14 * (Math.cos(p.ang) >= 0 ? 1 : -1), p.y + PH], i ? 'b' : 'r', 1);
    drawShadow(g, map, p);
    drawSoldier(g, p, R.t);
    if (p.jet && Math.random() < 0.5) { const f = Math.cos(p.ang) >= 0 ? 1 : -1; addPart({ x: p.x + PW / 2 - f * 15, y: p.y + 40, vx: (Math.random() - 0.5) * 40, vy: 160, life: 0.25, max: 0.25, s: 4, c: '#ffb02e', g: 0 }); }
    // name + small hp bar
    const isMe = p.id === V.me;
    if (!R.opt.names && !isMe) continue;
    g.font = 'bold 11px system-ui, sans-serif'; g.textAlign = 'center';
    const nc = V.teams ? TEAM_COL[p.team] : (isMe ? '#fff' : '#ffe9a8');
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillText(p.name, p.x + PW / 2 + 1, p.y - 13);
    g.fillStyle = nc; g.fillText(p.name, p.x + PW / 2, p.y - 14);
    const bub = V.bubbles && V.bubbles.get(p.id);
    if (bub) { g.font = 'bold 10px system-ui'; const tw = g.measureText(bub.txt).width + 12, bx2 = p.x + PW / 2 - tw / 2, by2 = p.y - 46; g.globalAlpha = Math.min(1, bub.t * 2); g.fillStyle = 'rgba(245,240,225,0.95)'; rr(g, bx2, by2, tw, 17, 6); g.fill(); g.beginPath(); g.moveTo(p.x + PW / 2 - 4, by2 + 17); g.lineTo(p.x + PW / 2 + 4, by2 + 17); g.lineTo(p.x + PW / 2, by2 + 22); g.fill(); g.fillStyle = '#1a1408'; g.textAlign = 'center'; g.fillText(bub.txt, p.x + PW / 2, by2 + 12); g.globalAlpha = 1; }
    if (!isMe) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(p.x - 4, p.y - 9, 32, 4); g.fillStyle = p.hp > 50 ? '#4cd964' : p.hp > 25 ? '#ffcc00' : '#ff3b30'; g.fillRect(p.x - 4, p.y - 9, 32 * Math.max(0, p.hp) / 100, 4); }
  }
  if (V.aim) {
    const A = V.aim, ex = A.x + Math.cos(A.a) * A.len, ey = A.y + Math.sin(A.a) * A.len; let t = 1;
    for (const r of map.solids) { const k = segRect(A.x, A.y, ex, ey, r[0], r[1], r[2], r[3]); if (k >= 0 && k < t) t = k; }
    const L = A.len * t, cone = Math.min(0.35, A.spread);
    g.save(); g.translate(A.x, A.y); g.rotate(A.a);
    if (cone > 0.006) { g.fillStyle = 'rgba(255,80,60,0.08)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(L, -Math.tan(cone) * L); g.lineTo(L, Math.tan(cone) * L); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(255,70,60,0.75)'; g.lineWidth = 1.4; g.setLineDash([6, 7]); g.lineDashOffset = -R.t * 30; g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#ff4a3a'; g.beginPath(); g.arc(L, 0, 2.6, 0, 7); g.fill(); g.restore();
  }
  for (const q of V.projs) drawProj(g, q);
  if (V.clouds) for (const c of V.clouds) {
    const a = Math.min(1, c[3] / 1.5), n = 7;
    for (let i = 0; i < n; i++) { const ang = i / n * 6.28 + R.t * 0.3, d = c[2] * 0.45 * (0.6 + 0.4 * Math.sin(R.t * 0.7 + i)); const x = c[0] + Math.cos(ang) * d, y = c[1] + Math.sin(ang) * d * 0.6; const rr2 = c[2] * 0.55;
      const gg = g.createRadialGradient(x, y, 0, x, y, rr2); gg.addColorStop(0, 'rgba(140,200,70,' + (0.32 * a).toFixed(2) + ')'); gg.addColorStop(1, 'rgba(110,170,50,0)'); g.fillStyle = gg; g.fillRect(x - rr2, y - rr2, rr2 * 2, rr2 * 2); }
    if (Math.random() < 0.3) addPart({ x: c[0] + (Math.random() - 0.5) * c[2], y: c[1] + (Math.random() - 0.5) * c[2] * 0.6, vx: (Math.random() - 0.5) * 20, vy: -10, life: 1.2, max: 1.2, s: 8, c: 'rgba(150,210,80,', smoke: 1, g: 0 });
  }
  for (const b of V.bullets) drawBullet(g, b);
  // particles
  for (const p of R.parts) {
    const a = Math.max(0, p.life / p.max);
    if (p.ring) { if (!R.lowFx) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glowSprite('#ffa030'), p.x - p.s * 2.4, p.y - p.s * 2.4, p.s * 4.8, p.s * 4.8); g.globalCompositeOperation = 'source-over'; } g.globalAlpha = a; const rad = p.s * (1.15 - a * 0.85); const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad); gr.addColorStop(0, 'rgba(255,250,200,1)'); gr.addColorStop(0.4, 'rgba(255,170,40,0.9)'); gr.addColorStop(1, 'rgba(255,80,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, rad, 0, 7); g.fill(); g.globalAlpha = 1; continue; }
    if (p.flash) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glowSprite('#fff8e0'), p.x - p.s * 2, p.y - p.s * 2, p.s * 4, p.s * 4); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; continue; }
    if (p.fire) { const k = 1 - a; g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glowSprite(k < 0.35 ? '#fff0b0' : k < 0.65 ? '#ffa030' : '#c0401a'), p.x - p.s * 2, p.y - p.s * 2, p.s * 4, p.s * 4); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; p.s *= 1.012; continue; }
    if (p.ember) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.strokeStyle = p.c; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025); g.stroke(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; continue; }
    if (p.smoke) { g.fillStyle = p.c + (a * 0.5).toFixed(2) + ')'; g.beginPath(); g.arc(p.x, p.y, p.s, 0, 7); g.fill(); continue; }
    if (p.wave) { g.globalAlpha = a * 0.7; g.strokeStyle = '#fff'; g.lineWidth = 3 * a + 0.5; g.beginPath(); g.arc(p.x, p.y, p.s * (1 - a), 0, 7); g.stroke(); g.globalAlpha = 1; continue; }
    if (p.gib) { g.save(); g.globalAlpha = Math.min(1, a * 3); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.c; g.strokeStyle = OUT; g.lineWidth = 1; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); if (p.w > 4) g.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); continue; }
    if (p.txt) { g.globalAlpha = Math.min(1, a * 2); g.font = 'bold 13px system-ui'; g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillText(p.txt, p.x + 1, p.y + 1); g.fillStyle = p.c; g.fillText(p.txt, p.x, p.y); g.globalAlpha = 1; continue; }
    g.globalAlpha = a; g.fillStyle = p.c; g.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); g.globalAlpha = 1;
  }
  drawWeather(g, map);
  g.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
  if (R.theme.vig) g.drawImage(R.theme.vig, 0, 0, R.W, R.H);
}

function worldToScreen(x, y) { return [(x - R.cam.x) * R.scale + R.W / 2, (y - R.cam.y) * R.scale + R.H / 2]; }
function screenToWorld(x, y) { return [(x - R.W / 2) / R.scale + R.cam.x, (y - R.H / 2) / R.scale + R.cam.y]; }

// ---------- HUD ----------
function hudLayout() {
  const W = R.W, H = R.H, u = Math.min(W, H * 1.6) / 100; // unit
  const br = Math.max(26, u * 3.4), sk = R.opt.stickScale || 1, sr = Math.max(58, u * 7.5) * sk;
  const L = { x: W * 0.14, y: H * 0.70 }, Rr = { x: W * 0.85, y: H * 0.68 };
  const lefty = !!R.opt.lefty;
  const ls = lefty ? Rr : L, rs = lefty ? L : Rr, side = lefty ? -1 : 1;
  const bx = (dx) => rs.x - side * dx;
  return {
    u, br, lefty,
    lstick: { x: ls.x, y: ls.y, r: sr },
    rstick: { x: rs.x, y: rs.y, r: sr },
    nade: { x: bx(br * 3.4 * sk), y: H * 0.88, r: br },
    ntype: { x: bx(br * 3.4 * sk) - side * br * 1.55, y: H * 0.88 + br * 0.35, r: br * 0.55 },
    reload: { x: bx(br * 3.3 * sk), y: H * 0.88 - br * 2.4, r: br * 0.85 },
    fire: { x: bx(br * 0.2), y: rs.y - sr - br * 1.3, r: br * 1.15 },
    pick: { x: W * 0.5 + side * W * 0.12, y: H * 0.86, r: br * 1.05 },
    w0: { x: W - 12 - 240, y: 8, w: 116, h: 42 }, w1: { x: W - 12 - 116, y: 8, w: 116, h: 42 }, fist: { x: W - 12 - 240 - 48, y: 8, w: 42, h: 42 },
    zoom: { x: rs.x - side * (br * 3.0 * sk), y: rs.y - sr - br * 0.6, r: br * 0.85 },
    menu: { x: 12, y: 10, w: 40, h: 34 }, board: { x: 58, y: 10, w: 40, h: 34 }, chat: { x: 12, y: H - 52 - (R.opt.lefty ? 0 : 0) - Math.max(58, u * 7.5) * sk * 2.2, w: 44, h: 36 },
  };
}

function btn(g, b, label, active, sub) {
  const op = R.opt.btnAlpha == null ? 0.5 : R.opt.btnAlpha;
  g.fillStyle = active ? 'rgba(255,255,255,' + (op * 0.65).toFixed(2) + ')' : 'rgba(10,14,24,' + (op * 0.8).toFixed(2) + ')'; g.strokeStyle = 'rgba(255,255,255,' + Math.min(1, op + 0.1).toFixed(2) + ')'; g.lineWidth = 2;
  g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold ' + Math.round(b.r * 0.42) + 'px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(label, b.x, b.y - (sub ? b.r * 0.15 : 0));
  if (sub) { g.font = Math.round(b.r * 0.32) + 'px system-ui'; g.fillText(sub, b.x, b.y + b.r * 0.38); }
  g.textBaseline = 'alphabetic';
}

function drawHUD(H) {
  const g = R.ctx, L = hudLayout(), W = R.W;
  g.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
  // ---- health & fuel panel (glass) ----
  const bx = 108, bw = Math.max(70, Math.min(220, W / 2 - 100 - bx - 60)), hp = Math.max(0, H.hp);
  const glass = (x, y, w, h, r) => { const gg = g.createLinearGradient(0, y, 0, y + h); gg.addColorStop(0, 'rgba(30,34,40,0.86)'); gg.addColorStop(1, 'rgba(12,14,17,0.86)'); g.fillStyle = gg; chamfer(g, x, y, w, h, Math.min(8, h * 0.25)); g.fill(); g.strokeStyle = 'rgba(214,166,72,0.45)'; g.lineWidth = 1; g.stroke(); };
  glass(bx, 8, bw + 52, 40, 12);
  g.fillStyle = hp > 50 ? '#4cd964' : hp > 25 ? '#ffcc00' : '#ff3b30'; g.font = 'bold 18px system-ui'; g.textAlign = 'center'; g.fillText('✚', bx + 20, 34);
  g.fillStyle = 'rgba(0,0,0,0.45)'; rr(g, bx + 38, 15, bw, 13, 4); g.fill();
  const hg = g.createLinearGradient(bx + 38, 0, bx + 38 + bw, 0); if (hp > 50) { hg.addColorStop(0, '#2fbf55'); hg.addColorStop(1, '#8af0a0'); } else if (hp > 25) { hg.addColorStop(0, '#e0a800'); hg.addColorStop(1, '#ffe066'); } else { hg.addColorStop(0, '#c0201a'); hg.addColorStop(1, '#ff6a5a'); }
  g.fillStyle = hg; rr(g, bx + 38, 15, Math.max(0.01, bw * hp / 100), 13, 4); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(bx + 40, 16, Math.max(0, bw * hp / 100 - 4), 3);
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1; for (let i = 1; i < 10; i++) { const x = bx + 38 + bw * i / 10; g.beginPath(); g.moveTo(x, 15); g.lineTo(x, 28); g.stroke(); }
  g.fillStyle = '#fff'; g.font = 'bold 11px system-ui'; g.textAlign = 'right'; g.fillText(Math.ceil(hp), bx + 34 + bw, 25.5);
  g.fillStyle = 'rgba(0,0,0,0.45)'; rr(g, bx + 38, 33, bw, 7, 3); g.fill();
  const fg = g.createLinearGradient(bx + 38, 0, bx + 38 + bw, 0); fg.addColorStop(0, '#2a7bff'); fg.addColorStop(1, '#7fd0ff'); g.fillStyle = H.fuel < 20 ? '#ff8a3a' : fg; rr(g, bx + 38, 33, Math.max(0.01, bw * H.fuel / 100), 7, 3); g.fill();
  g.fillStyle = 'rgba(160,210,255,0.9)'; g.font = 'bold 9px system-ui'; g.textAlign = 'left'; g.fillText('JET', bx + 41 + bw, 40);
  if (H.shield > 0) { glass(bx, 50, bw + 52, 16, 6); g.fillStyle = 'rgba(0,0,0,0.45)'; rr(g, bx + 38, 54, bw, 8, 3); g.fill(); g.fillStyle = '#8fc4ff'; rr(g, bx + 38, 54, bw * Math.min(1, H.shield / 300), 8, 3); g.fill(); g.fillStyle = '#cfe6ff'; g.font = 'bold 9px system-ui'; g.textAlign = 'center'; g.fillText('🛡', bx + 20, 62); }
  // fists card + zoom
  { const b = L.fist, act = H.slot === 2; glass(b.x, b.y, b.w, b.h, 10); if (act) { g.strokeStyle = '#e8c36a'; g.lineWidth = 2; chamfer(g, b.x, b.y, b.w, b.h, 8); g.stroke(); } g.font = '18px system-ui'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('✊', b.x + b.w / 2, b.y + 27); }
  // menu & board buttons
  for (const [b, t] of [[L.menu, '❚❚'], [L.board, '☰']]) { glass(b.x, b.y, b.w, b.h, 10); g.fillStyle = '#fff'; g.font = 'bold 15px system-ui'; g.textAlign = 'center'; g.fillText(t, b.x + b.w / 2, b.y + 23); }
  // ---- weapon cards ----
  for (let i = 0; i < 2; i++) {
    const b = i ? L.w1 : L.w0, k = H.inv[i], Wp = WEAPONS[k], act = H.slot === i;
    glass(b.x, b.y, b.w, b.h, 10);
    if (act) { const ag = g.createLinearGradient(b.x, 0, b.x + b.w, 0); ag.addColorStop(0, 'rgba(214,166,72,0.32)'); ag.addColorStop(1, 'rgba(214,166,72,0.06)'); g.fillStyle = ag; chamfer(g, b.x, b.y, b.w, b.h, 8); g.fill(); g.strokeStyle = '#e8c36a'; g.lineWidth = 2; g.stroke(); }
    g.save(); g.translate(b.x + 14, b.y + 15); const sc = Math.min(1.1, 52 / (Wp.len + 20)); g.scale(sc, sc); if (Wp.dual) { g.save(); g.translate(3, 7); drawGun(g, Wp.dual); g.restore(); drawGun(g, Wp.dual); } else drawGun(g, k); g.restore();
    g.textAlign = 'right';
    if (act && H.reloading) { g.fillStyle = '#e8c36a'; g.font = 'bold 12px system-ui'; g.fillText('RELOADING', b.x + b.w - 8, b.y + 18); }
    else { const rs = H.res ? H.res[i] : Infinity, out = H.ammo[i] <= 0 && rs <= 0; g.fillStyle = out ? '#ff4a3a' : H.ammo[i] <= Math.ceil(Wp.mag * 0.2) ? '#ff8a5a' : '#fff'; g.font = 'bold 16px system-ui'; g.fillText(out ? 'EMPTY' : H.ammo[i], b.x + b.w - 32, b.y + 19); g.fillStyle = rs <= 0 ? '#ff6a5a' : 'rgba(255,255,255,0.6)'; g.font = 'bold 10px system-ui'; g.fillText('|' + (rs === Infinity ? '∞' : rs), b.x + b.w - 8, b.y + 19); }
    g.fillStyle = act ? '#e8c36a' : 'rgba(236,231,218,0.65)'; g.font = 'bold 9px system-ui'; Wp.name = Wp.name;  g.fillText(Wp.name, b.x + b.w - 8, b.y + 33);
  }
  // top centre: timer + score
  const mm = R.theme.mini, mw = mm.width, mx = 12, my = 52;
  { const gg = g.createLinearGradient(0, 6, 0, 34); gg.addColorStop(0, 'rgba(30,34,40,0.88)'); gg.addColorStop(1, 'rgba(12,14,17,0.88)'); g.fillStyle = gg; g.beginPath(); g.moveTo(W / 2 - 100, 6); g.lineTo(W / 2 + 100, 6); g.lineTo(W / 2 + 88, 34); g.lineTo(W / 2 - 88, 34); g.closePath(); g.fill(); g.strokeStyle = 'rgba(214,166,72,0.5)'; g.lineWidth = 1; g.stroke(); }
  g.font = 'bold 15px system-ui'; g.textAlign = 'center';
  const tl = Math.max(0, H.timeLeft), tm = Math.floor(tl / 60) + ':' + String(Math.floor(tl % 60)).padStart(2, '0');
  if (H.wave) { g.fillStyle = '#e8c36a'; g.fillText('WAVE ' + H.wave[0] + '   ·   ' + H.wave[1] + ' left', W / 2, 26); }
  else if (H.teams) { g.fillStyle = TEAM_COL.r; g.fillText(H.ts[0], W / 2 - 58, 26); g.fillStyle = TEAM_COL.b; g.fillText(H.ts[1], W / 2 + 58, 26); g.fillStyle = '#fff'; g.fillText(tm, W / 2, 26); }
  else { g.fillStyle = '#fff'; g.fillText(tm + '   ★ ' + H.myScore, W / 2, 26); }
  // minimap
  g.globalAlpha = 0.75; g.drawImage(mm, mx, my); g.globalAlpha = 1;
  const ms = R.theme.ms;
  for (const p of H.players) { if (p.dead) continue; const me = p.id === H.me; g.fillStyle = me ? '#fff' : H.teams ? TEAM_COL[p.team] : '#ff6b5a'; if (!me && !H.teams && !H.showAll) continue; g.fillRect(mx + (p.x + 12) * ms - 2, my + (p.y + 22) * ms - 2, me ? 5 : 4, me ? 5 : 4); }
  if (H.flags) for (let i = 0; i < 2; i++) { g.fillStyle = i ? TEAM_COL.b : TEAM_COL.r; g.fillRect(mx + H.flags[i][0] * ms - 1, my + (H.flags[i][1] - 40) * ms, 3, 8); }
  // kill feed
  g.textAlign = 'right'; g.font = 'bold 12px system-ui';
  let ky = 68;
  for (const k of H.feed) { const a = Math.min(1, k.t); g.globalAlpha = a; g.fillStyle = 'rgba(12,14,17,0.72)'; const tw = g.measureText(k.text).width; chamfer(g, W - 18 - tw - 8, ky - 14, tw + 16, 20, 5); g.fill(); g.fillStyle = k.mine ? '#e8c36a' : '#ece7da'; g.fillText(k.text, W - 18, ky); ky += 24; g.globalAlpha = 1; }
  if (H.fps || H.ping != null) { g.font = '11px system-ui'; g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillText((H.fps ? H.fps + ' FPS  ' : '') + (H.ping != null ? 'Ping ' + H.ping + ' ms' : ''), 12, (R.theme.mini.height || 60) + 66); }
  if (H.streak) { g.textAlign = 'center'; g.font = 'italic 900 26px system-ui'; g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillText(H.streak, W / 2 + 2, R.H * 0.3 + 2); g.fillStyle = '#ff9a1e'; g.fillText(H.streak, W / 2, R.H * 0.3); }
  // centre messages
  g.textAlign = 'center';
  if (H.msg) { g.font = 'bold 22px system-ui'; g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillText(H.msg, W / 2 + 2, R.H * 0.36 + 2); g.fillStyle = '#fff'; g.fillText(H.msg, W / 2, R.H * 0.36); }
  if (H.toast) { g.font = 'bold 16px system-ui'; g.fillStyle = H.toastCol || '#ffd34a'; g.fillText(H.toast, W / 2, R.H * 0.24); }
  // training instructions
  if (H.tut) { const tw = Math.min(W - 40, 560); const x = W / 2 - tw / 2, y = R.H * 0.16; g.fillStyle = 'rgba(12,14,17,0.82)'; chamfer(g, x, y, tw, 46, 10); g.fill(); g.strokeStyle = '#e8c36a'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#e8c36a'; g.font = 'bold 10px system-ui'; g.textAlign = 'left'; g.fillText('BOOT CAMP  ' + Math.min(H.tut.i + 1, H.tut.n) + ' / ' + H.tut.n, x + 14, y + 16); g.fillStyle = '#fff'; g.font = 'bold 14px system-ui'; g.fillText(H.tut.t, x + 14, y + 36, tw - 28); }
  // quick chat button (online only)
  if (H.online && !H.dead) { const b = L.chat; glass(b.x, b.y, b.w, b.h, 8); g.fillStyle = '#fff'; g.font = '16px system-ui'; g.textAlign = 'center'; g.fillText('💬', b.x + b.w / 2, b.y + 24); }
  // damage direction
  if (H.dmgDirs) for (const d of H.dmgDirs) { const a = Math.min(1, d.t); g.save(); g.translate(W / 2, R.H / 2); g.rotate(d.a); g.globalAlpha = a; const rg = g.createLinearGradient(R.H * 0.28, 0, R.H * 0.36, 0); rg.addColorStop(0, 'rgba(255,40,30,0)'); rg.addColorStop(1, 'rgba(255,40,30,0.85)'); g.strokeStyle = rg; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, R.H * 0.34, -0.32, 0.32); g.stroke(); g.restore(); }
  // hit marker
  if (R.hitMark > 0) { R.hitMark -= 1 / 60; const [x, y] = worldToScreen(H.aimX, H.aimY); g.strokeStyle = R.hitHs ? '#ff4040' : '#fff'; g.lineWidth = 2; g.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.moveTo(x + a * 5, y + b * 5); g.lineTo(x + a * 11, y + b * 11); } g.stroke(); }
  // touch controls
  if (H.touch && !H.dead) {
    for (const [st, s] of [[L.lstick, H.ls], [L.rstick, H.rs]]) {
      const ox = s.active ? s.ox : st.x, oy = s.active ? s.oy : st.y;
      const op = R.opt.btnAlpha == null ? 0.5 : R.opt.btnAlpha;
      g.fillStyle = 'rgba(10,14,24,' + (op * 0.5).toFixed(2) + ')'; g.strokeStyle = 'rgba(255,255,255,' + (op * 0.7).toFixed(2) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(ox, oy, st.r, 0, 7); g.fill(); g.stroke();
      if (st === L.rstick && R.opt.fireMode !== 'button') { g.setLineDash([4, 6]); g.beginPath(); g.arc(ox, oy, st.r * (R.opt.fireAt || 0.5), 0, 7); g.stroke(); g.setLineDash([]); }
      { const kx = ox + s.dx * st.r, ky = oy + s.dy * st.r, kr = st.r * 0.42, kg = g.createRadialGradient(kx - kr * 0.3, ky - kr * 0.3, kr * 0.1, kx, ky, kr); kg.addColorStop(0, 'rgba(255,255,255,' + Math.min(0.95, op + 0.25).toFixed(2) + ')'); kg.addColorStop(1, 'rgba(170,185,210,' + Math.min(0.8, op).toFixed(2) + ')'); g.fillStyle = kg; g.beginPath(); g.arc(kx, ky, kr, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5; g.stroke(); }
    }
    if (R.opt.fireMode === 'button') btn(g, L.fire, 'FIRE', H.firing);
    { const cnt = H.nk === 'gas' ? H.gas : H.nk === 'mine' ? H.mines : H.nades; btn(g, L.nade, H.nk === 'gas' ? '☁' : H.nk === 'mine' ? '◉' : '💣', false, String(cnt)); if (H.gas || H.mines) btn(g, L.ntype, '⇄', false); }
    if (H.maxZoom > 1) btn(g, L.zoom, '🔍', H.zoomLv > 1, H.zoomLv + 'x');
    btn(g, L.reload, '↻', false);
    if (H.canPick) btn(g, L.pick, 'TAKE', true, WEAPONS[H.canPick].name);
  } else if (!H.touch && !H.dead) {
    const [x, y] = worldToScreen(H.aimX, H.aimY); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 9, 0, 7); g.moveTo(x - 14, y); g.lineTo(x - 5, y); g.moveTo(x + 5, y); g.lineTo(x + 14, y); g.moveTo(x, y - 14); g.lineTo(x, y - 5); g.moveTo(x, y + 5); g.lineTo(x, y + 14); g.stroke();
    if (H.canPick) { g.fillStyle = '#ffd34a'; g.font = 'bold 14px system-ui'; g.fillText('Press E to take ' + WEAPONS[H.canPick].name, W / 2, R.H * 0.8); }
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = '12px system-ui'; g.textAlign = 'left'; g.fillText('💣 ' + H.nades, 12, R.H - 14);
  }
}

// preview for customise screen
function drawPreview(cv, costume, color, t) {
  const g = cv.getContext('2d'); const s = cv.width / 64;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
  g.setTransform(s, 0, 0, s, 0, 0);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(32, 66, 16, 3.5, 0, 0, 7); g.fill();
  drawSoldier(g, { id: -1, x: 32 - PW / 2, y: 22, ang: -0.12 + Math.sin(t * 0.8) * 0.12, costume, color, inv: ['rifle', 'pistol'], slot: 0, onGround: true, walk: 0, vx: 0, jet: Math.sin(t * 1.1) > 0.55 }, t);
}
