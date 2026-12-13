// Jet Raiders — renderer: themed parallax worlds, original soldier art, effects, HUD
'use strict';

const R = { opt: { names: true, shake: true, weather: true, dmg: true, zoom: 1 }, decals: [], map: null, cv: null, ctx: null, dpr: 1, W: 0, H: 0, scale: 1, cam: { x: 0, y: 0 }, shake: 0, parts: [], theme: null, themeFor: '', mini: null, flashes: new Map(), hitMark: 0, t: 0, lowFx: false };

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
  beach:  { sky: ['#1f78d1', '#4aa8ef', '#9fdcff', '#fff4cf'], sun: ['#fffbe6', 0.25, 0.2, 52], clouds: 1, layers: [['sea', '#1a9bc4', 0.08], ['islands', '#2b7a58', 0.18], ['palms', '#1e4f3a', 0.45]], plat: '#d8b878', plat2: '#b8955a', top: '#f5e0a6', deco: 'beach' },
};

function buildTheme(map) {
  const T = THEMES[map.theme], th = { T, layers: [] };
  const rand = rng(map.W * 7 + map.H);
  for (const [kind, col, f] of T.layers) {
    const LW = 2048, LH = 520, c = document.createElement('canvas'); c.width = LW; c.height = LH;
    const g = c.getContext('2d'); g.fillStyle = col;
    drawLayer(g, kind, col, LW, LH, rand);
    th.layers.push({ c, f, LW, LH, col });
  }
  // platform pattern
  const pc = document.createElement('canvas'); pc.width = 128; pc.height = 128; const pg = pc.getContext('2d');
  makeTexture(pg, map.theme, T, rand);
  th.pattern = R.ctx.createPattern(pc, 'repeat');
  // decorations
  th.deco = [];
  for (const s of map.solids) {
    if (s[0] < 0 || s[0] >= map.W || s[1] < 0) continue;
    const n = Math.floor(s[2] / 90);
    for (let i = 0; i < n; i++) if (rand() < 0.6) th.deco.push({ x: s[0] + 12 + rand() * (s[2] - 24), y: s[1], s: s, k: rand(), under: rand() < 0.5 });
  }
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
    while (x < LW) { const w = 120 + rand() * 260, h = 120 + rand() * 260; g.lineTo(x, LH - h * 0.3); g.lineTo(x + 30, LH - h); g.lineTo(x + w - 30, LH - h); g.lineTo(x + w, LH - h * 0.3); x += w + rand() * 60; }
    g.lineTo(LW, LH); g.fill();
  } else if (kind === 'peaks') {
    g.moveTo(0, LH); let x = 0; const peaks = [];
    while (x < LW + 100) { const h = 180 + rand() * 300, w = 160 + rand() * 200; g.lineTo(x + w / 2, LH - h); g.lineTo(x + w, LH - 60); peaks.push([x + w / 2, LH - h, w]); x += w; }
    g.lineTo(LW, LH); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [px, py, w] of peaks) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + w * 0.16, py + 50); g.lineTo(px + 4, py + 38); g.lineTo(px - w * 0.16, py + 52); g.fill(); }
  } else if (kind === 'pines' || kind === 'cactus' || kind === 'palms') {
    g.fillRect(0, LH - 40, LW, 40);
    for (let x = 0; x < LW; x += 40 + rand() * 90) {
      const h = 60 + rand() * 110;
      if (kind === 'pines') { g.beginPath(); g.moveTo(x, LH - 40 - h); g.lineTo(x + h * 0.3, LH - 40); g.lineTo(x - h * 0.3, LH - 40); g.fill(); }
      else if (kind === 'cactus') { g.fillRect(x - 6, LH - 40 - h, 12, h); g.fillRect(x - 22, LH - 40 - h * 0.6, 8, h * 0.3); g.fillRect(x - 22, LH - 40 - h * 0.35, 22, 8); g.fillRect(x + 14, LH - 40 - h * 0.75, 8, h * 0.3); g.fillRect(x + 4, LH - 40 - h * 0.5, 18, 8); }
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
  } else if (kind === 'islands') {
    for (let i = 0; i < 4; i++) { const x = rand() * LW, w = 150 + rand() * 200; g.beginPath(); g.ellipse(x, LH - 200, w, 50 + rand() * 40, 0, Math.PI, 0); g.fill(); }
  }
}

// ---------- particles ----------
function addPart(o) { if (R.parts.length < (R.lowFx ? 250 : 600)) R.parts.push(o); }
function fxSparks(x, y, n, col, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (sp || 300) * (0.3 + Math.random()); addPart({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + Math.random() * 0.2, max: 0.45, s: 2 + Math.random() * 2, c: col, g: 600 }); } }
function fxSmoke(x, y, n, col) { for (let i = 0; i < n; i++) addPart({ x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 40, life: 0.6 + Math.random() * 0.6, max: 1.2, s: 6 + Math.random() * 8, c: col || 'rgba(120,120,120,', smoke: 1, g: 0 }); }
function fxExplosion(x, y, r) {
  addPart({ x, y, vx: 0, vy: 0, life: 0.35, max: 0.35, s: r, ring: 1, g: 0 });
  addPart({ x, y, vx: 0, vy: 0, life: 0.5, max: 0.5, s: r * 1.4, wave: 1, g: 0 });
  for (let i = 0; i < 8; i++) addPart({ x, y, vx: (Math.random() - 0.5) * 600, vy: -200 - Math.random() * 400, life: 1.5, max: 1.5, gib: 1, c: '#3a3a3a', w: 3 + Math.random() * 4, h: 3 + Math.random() * 3, rot: 0, vr: 10, g: 1200, b: 1 });
  fxDecal(x, y, r * 0.5);
  fxSparks(x, y, 26, '#ffcf4a', 520); fxSparks(x, y, 14, '#ff6a2a', 380); fxSmoke(x, y, 14, 'rgba(70,70,70,');
}
function fxGibs(x, y, suit, cost) {
  const c = fixCostume(cost), parts = [[suit, 12, 10], [suit, 7, 5], ['#343b4b', 5, 9], ['#343b4b', 5, 9], [SKINS[c[4]], 9, 9], ['#6b7383', 7, 10]];
  for (const [col, w, h] of parts) addPart({ x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 520, vy: -250 - Math.random() * 380, life: 2.6, max: 2.6, gib: 1, c: col, w, h, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 18, g: 1300, b: 1 });
  fxSmoke(x, y, 8, 'rgba(210,210,210,');
}
function fxCasing(x, y, ang) { const f = Math.cos(ang) >= 0 ? -1 : 1; addPart({ x, y, vx: f * (80 + Math.random() * 90), vy: -160 - Math.random() * 120, life: 1.4, max: 1.4, gib: 1, c: '#e0b33c', w: 4, h: 2, rot: 0, vr: 20, g: 1300, b: 1 }); }
function fxText(x, y, txt, col) { addPart({ x, y, vx: (Math.random() - 0.5) * 30, vy: -70, life: 0.9, max: 0.9, txt, c: col, g: 0 }); }
function fxDecal(x, y, r) { if (!R.map) return; const gy = groundY(R.map, x, y - 30); if (gy - y > 120) return; R.decals.push({ x, y: gy, r, life: 10 }); if (R.decals.length > 25) R.decals.shift(); }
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
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

function drawGun(g, key) {
  const W = WEAPONS[key] || WEAPONS.pistol, L = W.len;
  g.fillStyle = W.col; g.strokeStyle = '#16181f'; g.lineWidth = 1.2;
  if (key === 'pistol') { rr(g, 6, -3, L, 6, 2); g.fill(); g.stroke(); g.fillRect(7, 1, 4, 7); }
  else if (key === 'shotgun') { g.fillRect(4, -3, L, 5); g.fillStyle = '#5a3a1f'; g.fillRect(2, -2, 10, 8); g.fillStyle = '#333'; g.fillRect(12, 2, 10, 3); }
  else if (key === 'sniper') { g.fillRect(2, -2, L, 4); g.fillStyle = '#222'; g.fillRect(10, -7, 12, 4); g.fillRect(L - 2, -2, 6, 3); g.fillStyle = '#4a3a2a'; g.fillRect(0, -2, 8, 7); }
  else if (key === 'rocket') { rr(g, -4, -5, L + 4, 10, 3); g.fill(); g.stroke(); g.fillStyle = '#c33'; g.fillRect(L - 4, -5, 4, 10); g.fillStyle = '#333'; g.fillRect(6, 4, 4, 6); }
  else if (key === 'laser') { rr(g, 4, -4, L, 8, 3); g.fill(); g.stroke(); g.fillStyle = '#e8ffff'; g.fillRect(8, -1, L - 6, 2); g.fillStyle = '#1b3a4a'; g.fillRect(8, 3, 5, 6); }
  else { rr(g, 4, -3, L, 6, 2); g.fill(); g.stroke(); g.fillStyle = '#333'; g.fillRect(10, 2, 4, 7); if (key === 'rifle') { g.fillRect(16, 2, 4, 6); g.fillStyle = W.col; g.fillRect(0, -2, 6, 6); } }
}

// ---------- modular characters (original Jet Raiders designs) ----------
const OUT = '#16181f';
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g2 = (n >> 8) & 255, b = n & 255; r = clamp(Math.round(r * f), 0, 255); g2 = clamp(Math.round(g2 * f), 0, 255); b = clamp(Math.round(b * f), 0, 255); return '#' + ((1 << 24) | (r << 16) | (g2 << 8) | b).toString(16).slice(1); }
function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); }

function drawPack(g, type, f, suit, acc, jet, oy, t) {
  const x = -f * 15, y = 17 + oy;
  const flame = (fx, fy, col, len) => {
    if (!jet) return;
    const L = len * (0.75 + Math.random() * 0.5);
    g.globalCompositeOperation = 'lighter'; g.fillStyle = col + '55'; g.beginPath(); g.ellipse(fx, fy + L * 0.45, 6, L * 0.6, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = col; g.beginPath(); g.moveTo(fx - 3.5, fy); g.lineTo(fx + 3.5, fy); g.lineTo(fx, fy + L); g.fill();
    g.fillStyle = '#fff7cf'; g.beginPath(); g.moveTo(fx - 1.6, fy); g.lineTo(fx + 1.6, fy); g.lineTo(fx, fy + L * 0.5); g.fill();
  };
  g.lineWidth = 1.5; g.strokeStyle = OUT;
  switch (type) {
    case 1: // twin rockets
      for (const d of [-3.2, 3.2]) { g.fillStyle = '#c8402f'; rr(g, x + d - 3, y + 2, 6, 17, 2.5); g.fill(); g.stroke(); g.fillStyle = '#eee'; g.beginPath(); g.moveTo(x + d - 3, y + 3); g.lineTo(x + d, y - 3); g.lineTo(x + d + 3, y + 3); g.fill(); g.stroke(); flame(x + d, y + 19, '#ff8c1a', 14); }
      break;
    case 2: // wing jet
      g.fillStyle = '#8fa0b4'; g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x - f * 14, y - 2); g.lineTo(x - f * 12, y + 4); g.lineTo(x, y + 12); g.fill(); g.stroke();
      g.fillStyle = '#5c6a7e'; rr(g, x - 4, y, 8, 18, 3); g.fill(); g.stroke(); g.fillStyle = acc; g.fillRect(x - 4, y + 6, 8, 3);
      flame(x, y + 18, '#4fb3ff', 16); break;
    case 3: // barrel
      g.fillStyle = '#9a6634'; rr(g, x - 5.5, y + 1, 11, 18, 4); g.fill(); g.stroke(); g.fillStyle = '#555'; g.fillRect(x - 5.5, y + 4, 11, 2); g.fillRect(x - 5.5, y + 14, 11, 2);
      flame(x, y + 19, '#ff6a1a', 15); break;
    case 4: // neon pack
      g.fillStyle = '#20222c'; rr(g, x - 5, y, 10, 19, 3); g.fill(); g.stroke();
      g.fillStyle = acc; g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 6); g.fillRect(x - 3, y + 3, 2, 13); g.fillRect(x + 1, y + 3, 2, 13); g.globalAlpha = 1;
      flame(x, y + 19, '#3ff2ff', 16); break;
    default: // classic
      g.fillStyle = '#6b7383'; rr(g, x - 5, y, 10, 19, 3.5); g.fill(); g.stroke();
      g.fillStyle = acc; g.fillRect(x - 5, y + 7, 10, 3); g.fillStyle = '#9aa3b4'; g.fillRect(x - 3, y + 2, 2, 4);
      g.fillStyle = '#3a404b'; g.fillRect(x - 3, y + 19, 6, 3);
      flame(x, y + 22, '#ff9a1e', 15);
  }
}

function sleeveCol(body, suit, acc, skin) { return body === 5 ? skin : body === 6 ? '#eef1f5' : body === 4 ? suit : body === 2 ? shade(suit, 0.9) : suit; }

function drawBody(g, type, f, suit, acc, skin, oy) {
  const y = 18 + oy, dark = shade(suit, 0.68), lite = shade(suit, 1.22);
  g.lineWidth = 1.6; g.strokeStyle = OUT;
  const torso = (col, h) => { g.fillStyle = col; rr(g, -10, y, 20, h || 18, 6); g.fill(); };
  switch (type) {
    case 1: // hoodie
      g.fillStyle = dark; g.beginPath(); g.arc(-f * 3, y + 1, 8, Math.PI, 0); g.fill();
      torso(suit); g.fillStyle = dark; rr(g, -6, y + 10, 12, 6, 2); g.fill();
      g.strokeStyle = '#eee'; g.lineWidth = 1; g.beginPath(); g.moveTo(-2, y + 1); g.lineTo(-2, y + 6); g.moveTo(2, y + 1); g.lineTo(2, y + 6); g.stroke(); break;
    case 2: // suit
      torso(suit); g.fillStyle = '#f4f4f4'; g.beginPath(); g.moveTo(-4, y); g.lineTo(4, y); g.lineTo(0, y + 9); g.fill();
      g.fillStyle = acc; g.beginPath(); g.moveTo(-1.5, y + 1); g.lineTo(1.5, y + 1); g.lineTo(2, y + 11); g.lineTo(0, y + 13); g.lineTo(-2, y + 11); g.fill();
      g.fillStyle = dark; g.fillRect(-10, y + 14, 20, 3); break;
    case 3: // heavy armor
      torso(dark); g.fillStyle = suit; rr(g, -8, y + 2, 16, 10, 3); g.fill(); g.fillStyle = lite; g.fillRect(-6, y + 3, 5, 2);
      g.fillStyle = acc; rr(g, -12, y - 1, 8, 7, 3); g.fill(); g.stroke(); rr(g, 4, y - 1, 8, 7, 3); g.fill(); g.stroke();
      g.fillStyle = '#333'; g.fillRect(-10, y + 13, 20, 3); break;
    case 4: // thobe (long robe)
      g.fillStyle = suit; g.beginPath(); g.moveTo(-9, y + 2); g.lineTo(9, y + 2); g.lineTo(11, y + 25 - oy); g.lineTo(-11, y + 25 - oy); g.closePath(); g.fill(); g.stroke();
      torso(suit, 14); g.fillStyle = acc; g.fillRect(-1, y + 1, 2, 10); g.fillStyle = dark; g.fillRect(-11, y + 23 - oy, 22, 2); break;
    case 5: // tank top
      torso(skin); g.fillStyle = suit; rr(g, -8, y + 1, 16, 16, 4); g.fill(); g.fillStyle = acc; g.fillRect(-8, y + 7, 16, 3); g.fillStyle = '#333'; g.fillRect(-10, y + 14, 20, 3); break;
    case 6: // space suit
      torso('#eef1f5'); g.fillStyle = suit; g.fillRect(-10, y + 11, 20, 4); g.fillStyle = '#444'; rr(g, -5, y + 3, 10, 6, 1.5); g.fill();
      g.fillStyle = '#ff4040'; g.fillRect(-3, y + 5, 2, 2); g.fillStyle = '#40ff80'; g.fillRect(1, y + 5, 2, 2); break;
    case 7: // ninja gi
      torso(suit); g.strokeStyle = acc; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-6, y + 1); g.lineTo(3, y + 12); g.moveTo(6, y + 1); g.lineTo(-1, y + 8); g.stroke();
      g.fillStyle = acc; g.fillRect(-10, y + 12, 20, 3.5); g.strokeStyle = OUT; g.lineWidth = 1.6; break;
    case 8: // jacket
      torso(suit); g.fillStyle = acc; g.fillRect(-1, y, 2, 17); g.fillStyle = lite; g.fillRect(-9, y + 2, 3, 12); g.fillStyle = dark; g.fillRect(4, y + 9, 4, 3); g.fillRect(-8, y + 9, 4, 3); break;
    default: // tactical vest
      torso(suit); g.fillStyle = acc === '#e9e9e9' ? '#55603a' : shade(acc, 0.9); rr(g, -8, y + 1, 16, 13, 3); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.3)'; for (const px of [-7, -2, 3]) g.fillRect(px, y + 8, 4, 4);
      g.fillStyle = '#2a2a2a'; g.fillRect(-10, y + 13, 20, 3); g.fillStyle = '#d9b44a'; g.fillRect(-1.5, y + 13, 3, 3);
  }
  g.strokeStyle = OUT; g.lineWidth = 1.6; rr(g, -10, y, 20, type === 4 ? 14 : 18, 6); g.stroke();
}

function drawFace(g, type, f, hy, ang, skin) {
  // eyes follow aim
  const px = Math.abs(Math.cos(ang)) * 1.2 * f, py = Math.sin(ang) * 1.3;
  const eyes = () => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(f * 5, hy - 0.5, 2.6, 3, 0, 0, 7); g.ellipse(f * -0.5, hy - 0.5, 2.2, 2.8, 0, 0, 7); g.fill(); g.fillStyle = '#18181c'; circ(g, f * 5 + px, hy + py, 1.5); g.fill(); circ(g, f * -0.5 + px * 0.8, hy + py, 1.3); g.fill(); };
  const mouth = () => { g.strokeStyle = 'rgba(70,30,15,0.75)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(f * 2, hy + 6); g.quadraticCurveTo(f * 4.5, hy + 7.2, f * 7, hy + 5.5); g.stroke(); g.strokeStyle = OUT; g.lineWidth = 1.6; };
  switch (type) {
    case 1: eyes(); mouth(); g.fillStyle = '#111'; rr(g, -4 * f - (f < 0 ? 10 : 0), hy - 3, 14, 5, 2); g.fill(); g.fillStyle = 'rgba(120,200,255,0.5)'; g.fillRect(f * 2, hy - 2.5, 3 * f, 1.5); break;
    case 2: mouth(); g.fillStyle = '#3a3a3a'; g.fillRect(-11, hy - 3, 22, 2); g.fillStyle = '#e8a33a'; circ(g, f * 5, hy - 0.5, 3.6); g.fill(); g.stroke(); circ(g, -f * 1, hy - 0.5, 3.2); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(f * 4, hy - 2.5, 1.5, 1.5); break;
    case 3: eyes(); g.fillStyle = '#4c564e'; circ(g, f * 5, hy + 6, 5); g.fill(); g.stroke(); g.fillStyle = '#222'; circ(g, f * 7, hy + 7, 2.2); g.fill(); g.fillStyle = '#6b766d'; g.fillRect(-9, hy + 3, 18, 2); break;
    case 4: eyes(); g.fillStyle = '#4a2e1c'; g.beginPath(); g.moveTo(-10, hy + 1); g.quadraticCurveTo(0, hy + 18, 10, hy + 1); g.lineTo(8, hy + 4); g.quadraticCurveTo(f * 4, hy + 7, -8, hy + 4); g.fill(); break;
    case 5: eyes(); g.fillStyle = '#3d2616'; g.beginPath(); g.moveTo(f * 0.5, hy + 4.5); g.quadraticCurveTo(f * 5, hy + 2.5, f * 10, hy + 5.5); g.quadraticCurveTo(f * 5, hy + 5, f * 0.5, hy + 4.5); g.fill(); break;
    case 6: eyes(); g.fillStyle = '#2c2c34'; g.beginPath(); g.moveTo(-10.5, hy + 2); g.lineTo(10.5, hy + 2); g.lineTo(9, hy + 9); g.quadraticCurveTo(0, hy + 12, -9, hy + 9); g.fill(); break;
    case 7: eyes(); mouth(); g.fillStyle = '#111'; circ(g, f * 5, hy - 0.5, 3.4); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-10, hy - 5); g.lineTo(10, hy + 2); g.stroke(); g.strokeStyle = OUT; g.lineWidth = 1.6; break;
    case 8: eyes(); mouth(); g.fillStyle = '#9aa3b0'; rr(g, f * 2.2 - 3, hy - 4, 7, 7, 2); g.fill(); g.fillStyle = '#ff2a2a'; circ(g, f * 5.4, hy - 0.5, 1.8); g.fill(); break;
    case 9: eyes(); mouth(); g.fillStyle = 'rgba(200,40,40,0.8)'; g.fillRect(f * 1 - 1, hy + 2, f * 9, 1.6); g.fillRect(f * 1 - 1, hy + 4, f * 7, 1.6); break;
    default: eyes(); mouth();
  }
}

function drawHatV2(g, type, f, suit, acc, hy) {
  const top = hy - 11;
  g.lineWidth = 1.6; g.strokeStyle = OUT;
  switch (type) {
    case 1: g.fillStyle = '#556b2f'; g.beginPath(); g.arc(0, hy - 1, 12.5, Math.PI * 1.02, -0.02); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#44562a'; g.fillRect(-13.5, hy - 2.5, 27, 3.5); g.strokeRect(-13.5, hy - 2.5, 27, 3.5); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(-7, top + 2, 6, 2); break;
    case 2: g.fillStyle = acc; g.beginPath(); g.ellipse(-f * 2, top + 4, 12, 5, -f * 0.25, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#d4a21c'; circ(g, f * 5, top + 4, 1.8); g.fill(); break;
    case 3: g.fillStyle = '#1d1d24'; g.beginPath(); g.arc(0, hy, 12, Math.PI, 0); g.lineTo(12, hy + 3); g.lineTo(-12, hy + 3); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#c62828'; g.fillRect(-12, hy - 6, 24, 3); g.beginPath(); g.moveTo(-f * 11, hy - 6); g.lineTo(-f * 21, hy - 9); g.lineTo(-f * 20, hy - 2); g.fill(); break;
    case 4: g.globalAlpha = 0.35; g.fillStyle = '#bfe6ff'; circ(g, 0, hy, 15); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#e8eef5'; g.lineWidth = 2.6; circ(g, 0, hy, 15); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(f * 5, hy - 10, 4, 3); g.strokeStyle = OUT; g.lineWidth = 1; circ(g, 0, hy, 16.3); g.stroke(); break;
    case 5: g.fillStyle = acc; g.beginPath(); g.arc(0, hy - 1, 11.5, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; circ(g, -3, top + 4, 1.2); g.fill(); circ(g, 4, top + 6, 1.2); g.fill(); g.fillStyle = acc; g.beginPath(); g.moveTo(-f * 10, hy - 2); g.lineTo(-f * 18, hy + 3); g.lineTo(-f * 15, hy - 5); g.fill(); g.stroke(); break;
    case 6: g.fillStyle = '#a5afba'; rr(g, -12, top - 1, 24, 24, 5); g.fill(); g.stroke(); g.fillStyle = '#20232b'; rr(g, f > 0 ? -4 : -10, hy - 4, 14, 7, 2); g.fill(); g.fillStyle = acc === '#2b2b2b' ? '#ff3030' : acc; g.fillRect(f > 0 ? -2 : -8, hy - 2, 10, 3); g.strokeStyle = '#666'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, top - 1); g.lineTo(0, top - 8); g.stroke(); g.fillStyle = '#ff3b3b'; circ(g, 0, top - 9, 2.5); g.fill(); break;
    case 7: g.fillStyle = '#7a4a22'; g.beginPath(); g.ellipse(0, top + 5, 19, 4, 0, 0, 7); g.fill(); g.stroke(); rr(g, -9, top - 7, 18, 13, 4); g.fill(); g.stroke(); g.fillStyle = acc; g.fillRect(-9, top + 1, 18, 2.5); break;
    case 8: g.fillStyle = '#8d939b'; g.beginPath(); g.arc(0, hy - 1, 12, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#f0e6c8'; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * 10, hy - 6); g.quadraticCurveTo(sd * 21, hy - 10, sd * 18, top - 8); g.quadraticCurveTo(sd * 15, hy - 9, sd * 8, hy - 9); g.fill(); g.stroke(); } g.fillStyle = '#6b7079'; g.fillRect(-1.5, top, 3, 11); break;
    case 9: g.fillStyle = '#f3c623'; g.beginPath(); g.moveTo(-10, top + 4); g.lineTo(-10, top - 6); g.lineTo(-5, top - 1); g.lineTo(0, top - 9); g.lineTo(5, top - 1); g.lineTo(10, top - 6); g.lineTo(10, top + 4); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#e0245e'; circ(g, 0, top, 2.2); g.fill(); g.fillStyle = '#2a9df4'; circ(g, -6, top + 1, 1.5); g.fill(); circ(g, 6, top + 1, 1.5); g.fill(); break;
    case 10: g.fillStyle = '#fafafa'; rr(g, -9, top - 2, 18, 7, 2); g.fill(); g.stroke(); for (const [x, y, r] of [[-6, top - 5, 6.5], [0, top - 10, 7.5], [6, top - 5, 6.5]]) { circ(g, x, y, r); g.fill(); g.stroke(); } g.fillStyle = '#fafafa'; g.fillRect(-8, top - 6, 16, 6); break;
    case 11: g.fillStyle = acc === '#e9e9e9' ? '#f2d16b' : acc; g.beginPath(); g.moveTo(-12, hy - 1); for (let i = 0; i <= 6; i++) { const x = -12 + i * 4; g.lineTo(x + 2, top - 6 - (i % 2) * 3); g.lineTo(x + 4, top + 3); } g.lineTo(12, hy - 1); g.closePath(); g.fill(); g.stroke(); break;
    case 12: g.fillStyle = acc; g.beginPath(); g.arc(0, hy - 1, 11.5, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); rr(g, f > 0 ? 5 : -19, hy - 4, 14, 3.5, 1.5); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.85)'; circ(g, -1, top + 4, 2); g.fill(); break;
    case 13: g.fillStyle = '#f5f5f5'; g.beginPath(); g.moveTo(-10.5, hy - 3); g.quadraticCurveTo(-10, top - 3, 0, top - 3.5); g.quadraticCurveTo(10, top - 3, 10.5, hy - 3); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = '#d0d0d0'; g.lineWidth = 0.8; for (let i = -7; i <= 7; i += 3.5) { g.beginPath(); g.moveTo(i, hy - 3.5); g.lineTo(i * 0.8, top - 2); g.stroke(); } g.strokeStyle = OUT; g.lineWidth = 1.6; break;
    case 14: g.strokeStyle = '#222'; g.lineWidth = 3; g.beginPath(); g.arc(0, hy, 12.5, Math.PI * 1.05, -0.05); g.stroke(); g.fillStyle = acc === '#2b2b2b' ? '#e33' : acc; g.strokeStyle = OUT; g.lineWidth = 1.4; rr(g, -14, hy - 4, 5, 9, 2); g.fill(); g.stroke(); rr(g, 9, hy - 4, 5, 9, 2); g.fill(); g.stroke(); g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(0, hy - 2, 10.5, Math.PI, 0); g.fill(); break;
    case 15: g.fillStyle = '#2b2b33'; g.beginPath(); g.arc(0, hy - 1, 12.5, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(-15, hy - 1); g.lineTo(-11, hy + 4); g.lineTo(11, hy + 4); g.lineTo(15, hy - 1); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#d4a21c'; g.beginPath(); g.moveTo(0, top - 1); g.lineTo(-8, top - 9); g.lineTo(-3, top); g.moveTo(0, top - 1); g.lineTo(8, top - 9); g.lineTo(3, top); g.fill(); break;
    case 16: g.fillStyle = acc; g.beginPath(); g.arc(0, hy - 1, 11.5, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = shade(acc === '#2b2b2b' ? '#555555' : acc, 0.75); rr(g, -12, hy - 4, 24, 4.5, 2); g.fill(); g.stroke(); g.fillStyle = '#fff'; circ(g, 0, top - 2, 3.2); g.fill(); g.stroke(); break;
    case 17: g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(0, hy - 2, 10.5, Math.PI, 0); g.fill(); g.fillStyle = acc === '#2b2b2b' ? '#ff4fa3' : acc; g.beginPath(); for (let i = 0; i < 5; i++) { const x = -7 + i * 3.5; g.moveTo(x - 2, top + 3); g.lineTo(x, top - 9 + Math.abs(i - 2) * 2); g.lineTo(x + 2, top + 3); } g.fill(); g.stroke(); break;
    case 18: g.fillStyle = '#1b1b1f'; g.beginPath(); g.ellipse(0, top + 3, 15, 3.5, 0, 0, 7); g.fill(); g.stroke(); rr(g, -8.5, top - 14, 17, 17, 2); g.fill(); g.stroke(); g.fillStyle = acc === '#2b2b2b' ? '#c0392b' : acc; g.fillRect(-8.5, top - 1, 17, 3); break;
    case 19: g.fillStyle = suit; g.beginPath(); g.arc(0, hy, 12.5, Math.PI * 0.95, Math.PI * 2.05); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#1a2a3a'; rr(g, f > 0 ? -2 : -12, hy - 4, 14, 7, 3); g.fill(); g.fillStyle = 'rgba(80,200,255,0.75)'; g.fillRect(f > 0 ? 0 : -10, hy - 3, 10, 2); g.fillStyle = shade(suit, 0.7); g.fillRect(-12.5, hy + 3, 25, 3); break;
  }
}

function drawSoldier(g, p, t) {
  const f = Math.cos(p.ang) >= 0 ? 1 : -1, c = fixCostume(p.costume);
  const suit = p.suit || p.color, acc = ACCENTS[c[5]], skin = SKINS[c[4]];
  const cr = !!p.cr, oy = cr ? 8 : 0;
  const breathe = p.onGround && Math.abs(p.vx || 0) < 20 ? Math.sin(t * 3 + (p.id || 0)) * 0.6 : 0;
  g.save(); g.translate(p.x + PW / 2, p.y);
  if (p.prot) g.globalAlpha = 0.55 + 0.3 * Math.sin(t * 22);
  g.lineJoin = 'round'; g.lineCap = 'round';
  // pack
  drawPack(g, c[3], f, suit, acc, p.jet, oy, t);
  // legs (back then front)
  const sw = p.onGround ? Math.sin(p.walk || 0) * 0.7 : 0.4;
  const pants = c[2] === 6 ? '#dfe4ea' : c[2] === 7 ? shade(suit, 0.8) : '#343b4b';
  for (const s of [-1, 1]) {
    g.save(); g.translate(s * 3.6, 33 + (cr ? 3 : 0));
    if (cr) { g.rotate(s * f > 0 ? -0.9 * f : 0.5 * f); } else g.rotate(p.onGround ? s * sw : s * 0.3 - 0.15 * f);
    g.fillStyle = s * f > 0 ? pants : shade(pants, 0.8); g.strokeStyle = OUT; g.lineWidth = 1.5;
    rr(g, -3.3, 0, 6.6, cr ? 8 : 10, 2.5); g.fill(); g.stroke();
    g.fillStyle = '#1c1f27'; rr(g, -3.6 + (f > 0 ? 0.6 : -2.6), (cr ? 6 : 8), 8.5, 3.8, 1.6); g.fill(); g.stroke();
    g.restore();
  }
  g.translate(0, breathe);
  // back arm (support hand on the gun)
  const sc = sleeveCol(c[2], suit, acc, skin);
  const sy = 23 + oy, rec = (() => { const fl = R.flashes.get(p.id); return fl ? Math.max(0, 1 - (t - fl) / 0.12) : 0; })();
  // body
  drawBody(g, c[2], f, suit, acc, skin, oy);
  // head
  const hy = 10 + oy + Math.sin(p.ang) * 1.2;
  g.fillStyle = skin; g.strokeStyle = OUT; g.lineWidth = 1.6; circ(g, 0, hy, 11); g.fill(); g.stroke();
  g.fillStyle = 'rgba(120,60,20,0.18)'; circ(g, -f * 3.5, hy + 3, 7); g.fill();
  g.fillStyle = shade(skin, 0.85); circ(g, -f * 8.5, hy + 1, 2.6); g.fill(); // ear
  drawFace(g, c[1], f, hy, p.ang, skin);
  drawHatV2(g, c[0], f, suit, acc, hy);
  // gun + arms
  g.save(); g.translate(0, sy); g.rotate(p.ang); if (f < 0) g.scale(1, -1);
  g.translate(-rec * 4, 0);
  const W = WEAPONS[p.inv ? p.inv[p.slot] : 'pistol'] || WEAPONS.pistol;
  // back arm reaching to fore-grip
  g.strokeStyle = OUT; g.lineWidth = 5.6; g.beginPath(); g.moveTo(-4, -3); g.lineTo(Math.min(18, W.len * 0.7), 1); g.stroke();
  g.strokeStyle = shade(sc, 0.8); g.lineWidth = 3.4; g.beginPath(); g.moveTo(-4, -3); g.lineTo(Math.min(18, W.len * 0.7), 1); g.stroke();
  drawGun(g, p.inv ? p.inv[p.slot] : 'pistol');
  // front arm
  g.fillStyle = sc; g.strokeStyle = OUT; g.lineWidth = 1.4; rr(g, -3, -3.2, 12.5, 6.4, 3.2); g.fill(); g.stroke();
  g.fillStyle = c[2] === 6 ? '#dfe4ea' : '#2a2a2a'; circ(g, 9.5, 1, 3.3); g.fill(); g.stroke();
  if (rec > 0.5) {
    const L = 12 + W.len;
    g.globalCompositeOperation = 'lighter';
    g.drawImage(glowSprite('#ffc850'), L - 12, -18, 36, 36);
    g.fillStyle = '#fff3a0'; g.beginPath(); g.moveTo(L, -6); g.lineTo(L + 18 + Math.random() * 6, 0); g.lineTo(L, 6); g.fill();
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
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

function groundY(map, x, y) { let best = 1e9; for (const r of map.solids) if (x >= r[0] && x <= r[0] + r[2] && r[1] >= y - 2 && r[1] < best) best = r[1]; return best; }
function drawShadow(g, map, p) {
  const cx = p.x + PW / 2, gy = groundY(map, cx, p.y + PH); const d = gy - (p.y + PH);
  if (d > 260) return; const a = 0.35 * (1 - d / 260), w = 14 * (1 - d / 520);
  g.fillStyle = 'rgba(0,0,0,' + a.toFixed(2) + ')'; g.beginPath(); g.ellipse(cx, gy + 1, w, 3.5, 0, 0, 7); g.fill();
}

// ---------- world ----------
function camUpdate(target, dt, map, zoom) {
  const base = Math.min(R.H / 400, R.W / 680) * (R.opt.zoom || 1);
  R.scale = lerp(R.scale || base, base / (zoom || 1), Math.min(1, dt * 4));
  const vw = R.W / R.scale, vh = R.H / R.scale;
  let tx = target.x, ty = target.y;
  tx = clamp(tx, vw / 2 - 40, map.W - vw / 2 + 40); ty = clamp(ty, vh / 2 - 300, map.floor + 120 - vh / 2);
  if (map.W + 80 < vw) tx = map.W / 2;
  R.cam.x = lerp(R.cam.x, tx, Math.min(1, dt * 9)); R.cam.y = lerp(R.cam.y, ty, Math.min(1, dt * 9));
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
  // vignette cache
  const v = document.createElement('canvas'); v.width = c.width; v.height = c.height; const vg = v.getContext('2d'); vg.scale(R.dpr, R.dpr);
  const rg = vg.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
  rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.38)'); vg.fillStyle = rg; vg.fillRect(0, 0, W, H);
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

function drawWeather(g, map) {
  const w = R.theme.T.weather; if (!w || R.lowFx || !R.opt.weather) return;
  const x0 = R.cam.x - R.W / R.scale / 2, y0 = R.cam.y - R.H / R.scale / 2, vw = R.W / R.scale, vh = R.H / R.scale;
  for (const p of R.theme.wx) {
    let x, y;
    if (w === 'snow') { x = ((p[0] + Math.sin(R.t + p[2] * 10) * 30 + R.t * 20) % vw + vw) % vw + x0; y = ((p[1] + R.t * (40 + p[2] * 40)) % vh + vh) % vh + y0; g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(x, y, 2 + p[2] * 2, 2 + p[2] * 2); }
    else if (w === 'rain') { x = ((p[0] - R.t * 120) % vw + vw) % vw + x0; y = ((p[1] + R.t * 700 * (0.7 + p[2] * 0.5)) % vh + vh) % vh + y0; g.strokeStyle = 'rgba(150,180,255,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y + 14); g.stroke(); }
    else if (w === 'flies') { x = ((p[0] + Math.sin(R.t * 0.7 + p[2] * 20) * 40) % vw + vw) % vw + x0; y = ((p[1] + Math.cos(R.t * 0.5 + p[2] * 9) * 30) % vh + vh) % vh + y0; g.fillStyle = 'rgba(230,255,140,' + (0.3 + 0.7 * Math.abs(Math.sin(R.t * 2 + p[2] * 30))) + ')'; g.fillRect(x, y, 2.5, 2.5); }
  }
}

function drawPickup(g, k) {
  if (!k.active) { if (k.fixed !== false) { g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(k.x - 16, k.y + 14, 32, 3); } return; }
  const bob = Math.sin(R.t * 3 + k.id) * 3;
  if (!R.lowFx) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55 + 0.25 * Math.sin(R.t * 4 + k.id); g.drawImage(glowSprite(k.kind === 'hp' ? '#ff6060' : '#ffe680'), k.x - 28, k.y + bob - 28, 56, 56); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(k.x, k.y + 22, 14 - bob, 3, 0, 0, 7); g.fill();
  if (k.kind === 'hp') { g.fillStyle = '#fff'; rr(g, k.x - 11, k.y - 9 + bob, 22, 18, 3); g.fill(); g.fillStyle = '#e33'; g.fillRect(k.x - 2.5, k.y - 6 + bob, 5, 12); g.fillRect(k.x - 6, k.y - 2.5 + bob, 12, 5); }
  else { g.save(); g.translate(k.x - (WEAPONS[k.w].len + 10) / 2, k.y + bob); drawGun(g, k.w); g.restore(); }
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
  // platforms
  for (const r of map.solids) {
    if (r[0] > vx1 || r[0] + r[2] < vx0 || r[1] < -100) continue;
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
  drawDeco(g, map);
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
    if (!isMe) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(p.x - 4, p.y - 9, 32, 4); g.fillStyle = p.hp > 50 ? '#4cd964' : p.hp > 25 ? '#ffcc00' : '#ff3b30'; g.fillRect(p.x - 4, p.y - 9, 32 * Math.max(0, p.hp) / 100, 4); }
  }
  for (const q of V.projs) drawProj(g, q);
  for (const b of V.bullets) drawBullet(g, b);
  // particles
  for (const p of R.parts) {
    const a = Math.max(0, p.life / p.max);
    if (p.ring) { if (!R.lowFx) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glowSprite('#ffa030'), p.x - p.s * 2.4, p.y - p.s * 2.4, p.s * 4.8, p.s * 4.8); g.globalCompositeOperation = 'source-over'; } g.globalAlpha = a; const rad = p.s * (1.15 - a * 0.85); const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad); gr.addColorStop(0, 'rgba(255,250,200,1)'); gr.addColorStop(0.4, 'rgba(255,170,40,0.9)'); gr.addColorStop(1, 'rgba(255,80,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, rad, 0, 7); g.fill(); g.globalAlpha = 1; continue; }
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
    reload: { x: bx(br * 3.3 * sk), y: H * 0.88 - br * 2.4, r: br * 0.85 },
    fire: { x: bx(br * 0.2), y: rs.y - sr - br * 1.3, r: br * 1.15 },
    pick: { x: W * 0.5 + side * W * 0.12, y: H * 0.86, r: br * 1.05 },
    w0: { x: W - 12 - 230, y: 10, w: 112, h: 40 }, w1: { x: W - 12 - 112, y: 10, w: 112, h: 40 },
    menu: { x: 12, y: 10, w: 40, h: 34 }, board: { x: 58, y: 10, w: 40, h: 34 },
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
  // bars
  const bx = 108, bw = Math.min(220, W * 0.22);
  g.fillStyle = 'rgba(10,14,24,0.5)'; rr(g, bx, 10, bw + 12, 36, 8); g.fill();
  g.fillStyle = '#333'; g.fillRect(bx + 6, 15, bw, 12); g.fillStyle = H.hp > 50 ? '#4cd964' : H.hp > 25 ? '#ffcc00' : '#ff3b30'; g.fillRect(bx + 6, 15, bw * Math.max(0, H.hp) / 100, 12);
  g.fillStyle = '#333'; g.fillRect(bx + 6, 31, bw, 9); g.fillStyle = '#3aa0ff'; g.fillRect(bx + 6, 31, bw * H.fuel / 100, 9);
  g.fillStyle = '#fff'; g.font = 'bold 10px system-ui'; g.textAlign = 'left'; g.fillText(Math.ceil(Math.max(0, H.hp)) + ' HP', bx + 10, 25);
  // menu & board buttons
  for (const [b, t] of [[L.menu, '❚❚'], [L.board, '☰']]) { g.fillStyle = 'rgba(10,14,24,0.5)'; rr(g, b.x, b.y, b.w, b.h, 8); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 15px system-ui'; g.textAlign = 'center'; g.fillText(t, b.x + b.w / 2, b.y + 23); }
  // weapons
  for (let i = 0; i < 2; i++) {
    const b = i ? L.w1 : L.w0, k = H.inv[i], Wp = WEAPONS[k], act = H.slot === i;
    g.fillStyle = act ? 'rgba(255,255,255,0.28)' : 'rgba(10,14,24,0.5)'; rr(g, b.x, b.y, b.w, b.h, 8); g.fill();
    if (act) { g.strokeStyle = '#ffd34a'; g.lineWidth = 2; g.stroke(); }
    g.save(); g.translate(b.x + 10, b.y + 15); drawGun(g, k); g.restore();
    g.fillStyle = '#fff'; g.font = 'bold 11px system-ui'; g.textAlign = 'right';
    g.fillText(act && H.reloading ? 'RELOAD' : (H.ammo[i] + '/' + Wp.mag), b.x + b.w - 8, b.y + 18);
    g.font = '10px system-ui'; g.fillText(Wp.name, b.x + b.w - 8, b.y + 33);
  }
  // top centre: timer + score
  const mm = R.theme.mini, mw = mm.width, mx = 12, my = 52;
  g.fillStyle = 'rgba(10,14,24,0.55)'; rr(g, W / 2 - 90, 6, 180, 28, 8); g.fill();
  g.font = 'bold 15px system-ui'; g.textAlign = 'center';
  const tl = Math.max(0, H.timeLeft), tm = Math.floor(tl / 60) + ':' + String(Math.floor(tl % 60)).padStart(2, '0');
  if (H.teams) { g.fillStyle = TEAM_COL.r; g.fillText(H.ts[0], W / 2 - 58, 26); g.fillStyle = TEAM_COL.b; g.fillText(H.ts[1], W / 2 + 58, 26); g.fillStyle = '#fff'; g.fillText(tm, W / 2, 26); }
  else { g.fillStyle = '#fff'; g.fillText(tm + '   ★ ' + H.myScore, W / 2, 26); }
  // minimap
  g.globalAlpha = 0.75; g.drawImage(mm, mx, my); g.globalAlpha = 1;
  const ms = R.theme.ms;
  for (const p of H.players) { if (p.dead) continue; const me = p.id === H.me; g.fillStyle = me ? '#fff' : H.teams ? TEAM_COL[p.team] : '#ff6b5a'; if (!me && !H.teams && !H.showAll) continue; g.fillRect(mx + (p.x + 12) * ms - 2, my + (p.y + 22) * ms - 2, me ? 5 : 4, me ? 5 : 4); }
  if (H.flags) for (let i = 0; i < 2; i++) { g.fillStyle = i ? TEAM_COL.b : TEAM_COL.r; g.fillRect(mx + H.flags[i][0] * ms - 1, my + (H.flags[i][1] - 40) * ms, 3, 8); }
  // kill feed
  g.textAlign = 'right'; g.font = 'bold 12px system-ui';
  let ky = 68;
  for (const k of H.feed) { const a = Math.min(1, k.t); g.globalAlpha = a; g.fillStyle = 'rgba(10,14,24,0.5)'; const tw = g.measureText(k.text).width; rr(g, W - 18 - tw - 8, ky - 14, tw + 16, 20, 6); g.fill(); g.fillStyle = k.mine ? '#ffd34a' : '#fff'; g.fillText(k.text, W - 18, ky); ky += 24; g.globalAlpha = 1; }
  if (H.fps || H.ping != null) { g.font = '11px system-ui'; g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillText((H.fps ? H.fps + ' FPS  ' : '') + (H.ping != null ? 'Ping ' + H.ping + ' ms' : ''), 12, (R.theme.mini.height || 60) + 66); }
  if (H.streak) { g.textAlign = 'center'; g.font = 'italic 900 26px system-ui'; g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillText(H.streak, W / 2 + 2, R.H * 0.3 + 2); g.fillStyle = '#ff9a1e'; g.fillText(H.streak, W / 2, R.H * 0.3); }
  // centre messages
  g.textAlign = 'center';
  if (H.msg) { g.font = 'bold 22px system-ui'; g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillText(H.msg, W / 2 + 2, R.H * 0.36 + 2); g.fillStyle = '#fff'; g.fillText(H.msg, W / 2, R.H * 0.36); }
  if (H.toast) { g.font = 'bold 16px system-ui'; g.fillStyle = H.toastCol || '#ffd34a'; g.fillText(H.toast, W / 2, R.H * 0.24); }
  // hit marker
  if (R.hitMark > 0) { R.hitMark -= 1 / 60; const [x, y] = worldToScreen(H.aimX, H.aimY); g.strokeStyle = R.hitHs ? '#ff4040' : '#fff'; g.lineWidth = 2; g.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.moveTo(x + a * 5, y + b * 5); g.lineTo(x + a * 11, y + b * 11); } g.stroke(); }
  // touch controls
  if (H.touch && !H.dead) {
    for (const [st, s] of [[L.lstick, H.ls], [L.rstick, H.rs]]) {
      const ox = s.active ? s.ox : st.x, oy = s.active ? s.oy : st.y;
      const op = R.opt.btnAlpha == null ? 0.5 : R.opt.btnAlpha;
      g.fillStyle = 'rgba(10,14,24,' + (op * 0.5).toFixed(2) + ')'; g.strokeStyle = 'rgba(255,255,255,' + (op * 0.7).toFixed(2) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(ox, oy, st.r, 0, 7); g.fill(); g.stroke();
      if (st === L.rstick && R.opt.fireMode !== 'button') { g.setLineDash([4, 6]); g.beginPath(); g.arc(ox, oy, st.r * (R.opt.fireAt || 0.5), 0, 7); g.stroke(); g.setLineDash([]); }
      g.fillStyle = 'rgba(255,255,255,' + Math.min(0.9, op + 0.1).toFixed(2) + ')'; g.beginPath(); g.arc(ox + s.dx * st.r, oy + s.dy * st.r, st.r * 0.42, 0, 7); g.fill();
    }
    if (R.opt.fireMode === 'button') btn(g, L.fire, 'FIRE', H.firing);
    btn(g, L.nade, '💣', false, String(H.nades));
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
