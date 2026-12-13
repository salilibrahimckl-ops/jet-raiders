// Jet Raiders — game data: weapons, costumes, colours, maps (all original)
'use strict';

const PW = 24, PH = 44;           // player hitbox
const TICK = 1 / 60;

const WEAPONS = {
  pistol:  { name: 'Pistol',         dmg: 20, rate: 0.26, spread: 0.03, speed: 1500, mag: 12, reload: 1.0, pellets: 1, range: 950,  tier: 1, len: 14, col: '#c9ced6', wt: 1.06, bloom: 0.18 },
  smg:     { name: 'Storm SMG',      dmg: 10, rate: 0.075, spread: 0.08, speed: 1550, mag: 36, reload: 1.4, pellets: 1, range: 800,  tier: 2, len: 20, col: '#8fa3b8', wt: 1.02, bloom: 0.1 },
  rifle:   { name: 'Ranger AR',      dmg: 15, rate: 0.11, spread: 0.03, speed: 1900, mag: 30, reload: 1.6, pellets: 1, range: 1250, tier: 3, len: 26, col: '#6b8f5e', wt: 0.97, bloom: 0.11 },
  shotgun: { name: 'Pump Shotgun',   dmg: 12, rate: 0.75, spread: 0.2,  speed: 1350, mag: 6,  reload: 1.8, pellets: 7, range: 520,  tier: 3, len: 24, col: '#a0703f', wt: 0.95, bloom: 0.35 },
  laser:   { name: 'Photon Laser',   dmg: 32, rate: 0.36, spread: 0.0,  speed: 4200, mag: 10, reload: 1.8, pellets: 1, range: 1700, tier: 4, len: 26, col: '#45e0ff', beam: true, wt: 0.95, bloom: 0.2 },
  sniper:  { name: 'Longshot Sniper',dmg: 90, rate: 1.15, spread: 0.002, speed: 3400, mag: 5, reload: 2.2, pellets: 1, range: 2400, tier: 4, len: 34, col: '#3d4a5c', zoom: 1.4, wt: 0.85, bloom: 0.6 },
  rocket:  { name: 'Rocket Launcher',dmg: 95, rate: 1.25, spread: 0.0,  speed: 760,  mag: 3,  reload: 2.4, pellets: 1, range: 2000, tier: 5, len: 30, col: '#5c6b3d', rocket: true, radius: 150, wt: 0.82, bloom: 0.5 },
  ak:      { name: 'AR-47 Assault',  dmg: 17, rate: 0.12, spread: 0.045, speed: 1850, mag: 30, reload: 1.9, pellets: 1, range: 1200, tier: 3, len: 27, col: '#7a4a22', wt: 0.95, bloom: 0.14 },
  magnum:  { name: 'Magnum',         dmg: 46, rate: 0.5,  spread: 0.02, speed: 2000, mag: 6,  reload: 1.6, pellets: 1, range: 1100, tier: 3, len: 16, col: '#b0b4ba', wt: 1.03, bloom: 0.45 },
  mp:      { name: 'Mini SMG',       dmg: 7,  rate: 0.055, spread: 0.11, speed: 1500, mag: 32, reload: 1.2, pellets: 1, range: 700,  tier: 2, len: 15, col: '#3a3d42', wt: 1.08, bloom: 0.08 },
  lmg:     { name: 'Heavy LMG',      dmg: 12, rate: 0.085, spread: 0.07, speed: 1800, mag: 100, reload: 3.6, pellets: 1, range: 1250, tier: 4, len: 32, col: '#3f4436', wt: 0.8, bloom: 0.07 },
  autosg:  { name: 'Auto Shotgun',   dmg: 9,  rate: 0.3,  spread: 0.22, speed: 1300, mag: 10, reload: 2.4, pellets: 6, range: 480,  tier: 4, len: 26, col: '#33363a', wt: 0.9, bloom: 0.2 },
  dmr:     { name: 'Marksman DMR',   dmg: 44, rate: 0.42, spread: 0.008, speed: 2800, mag: 10, reload: 2.0, pellets: 1, range: 1900, tier: 4, len: 31, col: '#4a4a3a', zoom: 1.2, wt: 0.9, bloom: 0.35 },
  hunter:  { name: '.50 Hunter',     dmg: 140, rate: 1.8, spread: 0.0, speed: 3800, mag: 4,  reload: 2.8, pellets: 1, range: 2800, tier: 5, len: 38, col: '#2c3a2c', zoom: 1.6, wt: 0.8, bloom: 0.8 },
  gl:      { name: 'Grenade Launcher',dmg: 85, rate: 0.8, spread: 0.0, speed: 820,  mag: 6,  reload: 2.6, pellets: 1, range: 1200, tier: 5, len: 22, col: '#4f5a3a', gl: true, radius: 130, wt: 0.85, bloom: 0.4 },
  flamer:  { name: 'Flamethrower',   dmg: 5,  rate: 0.05, spread: 0.12, speed: 560,  mag: 80, reload: 2.4, pellets: 2, range: 300,  tier: 4, len: 26, col: '#a33a2a', flame: true, wt: 0.9, bloom: 0.0 },
};
// scope: how far each gun can zoom the view out (x)
const SCOPE = { pistol: 2, smg: 3, rifle: 3, shotgun: 2, laser: 5, sniper: 7, rocket: 6, ak: 4, magnum: 3, mp: 2, lmg: 4, autosg: 2, dmr: 5, hunter: 7, gl: 5, flamer: 2 };
for (const k in SCOPE) WEAPONS[k].scope = SCOPE[k];
// bare hands
WEAPONS.fists = { name: 'Bare Hands', dmg: 28, rate: 0.42, spread: 0, speed: 1, mag: 1, reload: 0, pellets: 1, range: 40, tier: 0, len: 0, col: '#000', melee: true, wt: 1.1, bloom: 0, scope: 1 };
// dual-wield versions of light guns (pick up a second identical gun)
for (const k of ['pistol', 'magnum', 'mp', 'smg']) {
  const b = WEAPONS[k];
  WEAPONS[k + '2'] = Object.assign({}, b, { name: 'Dual ' + (k === 'mp' ? 'Mini SMGs' : k === 'smg' ? 'Storm SMGs' : b.name + 's'), rate: b.rate * 0.55, mag: b.mag * 2, spread: b.spread * 1.25, reload: b.reload * 1.35, dual: k, tier: b.tier + 1 });
}
// reserve ammo carried with each gun (pistol and fists never run out)
const RESERVE = { pistol: Infinity, fists: Infinity, smg: 72, rifle: 60, shotgun: 18, laser: 20, sniper: 10, rocket: 3, ak: 60, magnum: 18, mp: 64, lmg: 100, autosg: 20, dmr: 20, hunter: 8, gl: 6, flamer: 80 };
for (const k in WEAPONS) WEAPONS[k].res = RESERVE[k] != null ? RESERVE[k] : (WEAPONS[k].dual ? RESERVE[WEAPONS[k].dual] * 2 : 60);
const WEAPON_KEYS = Object.keys(WEAPONS);
// common guns appear often, power weapons are rare
const PICKUP_POOL = ['smg', 'smg', 'rifle', 'rifle', 'rifle', 'shotgun', 'shotgun', 'ak', 'ak', 'ak', 'magnum', 'magnum', 'autosg', 'dmr', 'dmr', 'sniper', 'laser', 'flamer', 'lmg', 'rocket', 'gl', 'hunter'];
const START_POOL = ['mp'];   // everyone starts basic: Pistol + Mini SMG. Everything better is found on the field.
const NADE = { dmg: 95, radius: 160, fuse: 1.1, count: 3 };

// Modular outfits (all original designs): costume = [hat, face, body, pack, skin, accent]
const PARTS = {
  hat: ['Combat Helmet', 'Helmet + Night Vision', 'Beret', 'Boonie Hat', 'Field Cap', 'Hood', 'Kufi', 'Headset', 'Bandana', 'Bare Head', 'Ushanka', 'Helmet + Visor'],
  face: ['Clean', 'Sunglasses', 'Ballistic Goggles', 'Gas Mask', 'Full Beard', 'Stubble', 'Shemagh', 'Face Paint', 'Balaclava'],
  body: ['Woodland', 'Desert', 'Urban', 'Snow', 'Night Ops', 'Digital', 'Tiger Stripe', 'Plain Uniform'],
  pack: ['Standard Jet', 'Twin Thrusters', 'Heavy Lift', 'Stealth Pack', 'Rocket Pack'],
};
const SKINS = ['#f1c9a0', '#dfac7f', '#c48a5c', '#9a6641', '#6b4329'];
const ACCENTS = ['#2e3226', '#4a4f3a', '#6b5b3e', '#3b4552', '#1f2329', '#7a2e2e', '#2e4a7a', '#8a7a55', '#556b2f', '#5a5a5a'];
const COSTUMES = PARTS.hat;
function fixCostume(c) {
  if (typeof c === 'number') return [clamp((c | 0) + 1, 0, PARTS.hat.length - 1), 0, 0, 0, 0, 0];
  if (!Array.isArray(c)) return [1, 0, 0, 0, 0, 0];
  const lim = [PARTS.hat.length, PARTS.face.length, PARTS.body.length, PARTS.pack.length, SKINS.length, ACCENTS.length];
  return lim.map((n, i) => clamp((c[i] | 0), 0, n - 1));
}
function randomCostume() { return [PARTS.hat.length, PARTS.face.length, PARTS.body.length, PARTS.pack.length, SKINS.length, ACCENTS.length].map(n => (Math.random() * n) | 0); }
const SUIT_COLORS = ['#4b5d33', '#6e6a4a', '#8a7650', '#3d4a5a', '#2a2d33', '#5c4a3a', '#6a7a6a', '#7a3a32', '#2f4a6e', '#9a9a8a', '#c2b28a', '#3a5a4a'];
const TEAM_COL = { r: '#e04848', b: '#3a7bff' };
const TEAM_NAME = { r: 'Red', b: 'Blue' };

const MODES = {
  ffa:   { name: 'Deathmatch',      teams: false, lives: false, desc: 'Everyone for themselves. Most kills wins.' },
  surv:  { name: 'Survival',        teams: false, lives: true,  desc: 'Limited lives. Last raider standing wins.' },
  tdm:   { name: 'Team Deathmatch', teams: true,  lives: false, desc: 'Red vs Blue. First team to the kill limit.' },
  tsurv: { name: 'Team Survival',   teams: true,  lives: true,  desc: 'Red vs Blue with limited lives.' },
  ctf:   { name: 'Capture the Flag',teams: true,  lives: false, desc: 'Steal the enemy flag and bring it home.' },
  waves: { name: 'Wave Survival',   teams: true,  lives: true,  desc: 'Team up against growing waves of bots. How many waves can you survive?' },
};

// ---- Maps ----------------------------------------------------------------
// Each map: left half platforms + centre pieces; mirrored for fairness.
function mkMap(o) {
  const W = o.W, H = o.H, solids = [];
  solids.push([0, o.floor, W, H - o.floor + 60]);          // floor
  solids.push([-60, -400, 60, H + 500], [W, -400, 60, H + 500]); // walls
  solids.push([-60, -170, W + 120, 60]);                    // sky ceiling just above the arena
  const thick = (r) => (r[3] <= 28 && !o.keepThin) ? [r[0], r[1], r[2], 46] : r.slice();
  for (const r0 of o.left) { const r = thick(r0); solids.push(r); solids.push([W - r[0] - r[2], r[1], r[2], r[3]]); }
  for (const r of o.center) solids.push(thick(r));
  const bg = [];
  for (const r of (o.bgLeft || [])) { bg.push(r.slice()); bg.push([W - r[0] - r[2], r[1], r[2], r[3]]); }
  for (const r of (o.bgCenter || [])) bg.push(r.slice());
  const mir = (pts) => { const out = []; for (const p of pts) { out.push(p.slice()); if (Math.abs(W - p[0] - p[0]) > 10) out.push([W - p[0], p[1]]); } return out; };
  const spawnsR = o.spawns.map(p => p.slice());
  const spawnsB = o.spawns.map(p => [W - p[0], p[1]]);
  return {
    id: o.id, name: o.name, theme: o.theme, W, H, floor: o.floor, grav: o.grav || 1, bg, indoor: !!o.indoor,
    solids, spawnsR, spawnsB, spawns: spawnsR.concat(spawnsB),
    pickups: mir(o.pickups), medkits: mir(o.medkits),
    baseR: o.spawns[0].slice(), baseB: [W - o.spawns[0][0], o.spawns[0][1]],
  };
}

const MAPS = [
  mkMap({ id: 'canyon', name: 'Sunset Canyon', theme: 'canyon', W: 2800, H: 1500, floor: 1400,
    left: [[0,1180,340,240],[420,1060,240,28],[760,1250,300,160],[700,900,260,28],[340,760,240,28],[80,600,260,28],[560,560,200,28],[940,680,220,28],[1060,420,200,28],[300,380,200,28],[1110,1040,120,28]],
    center: [[1250,1220,300,190],[1280,860,240,28],[1300,520,200,28]],
    spawns: [[170,1130],[540,1010],[460,710],[180,550]],
    pickups: [[830,850],[400,330],[1150,370],[1400,810],[1400,1170]], medkits: [[1030,630]] }),
  mkMap({ id: 'frost', name: 'Frost Peak', theme: 'frost', W: 2600, H: 1700, floor: 1600,
    left: [[0,1400,300,220],[380,1460,400,160],[300,1250,220,28],[600,1120,260,28],[150,1000,240,28],[450,850,200,28],[100,680,220,28],[700,700,240,28],[400,520,240,28],[900,500,200,28],[150,330,200,28],[700,300,220,28],[1000,950,180,28]],
    center: [[1200,1380,200,240],[1150,1180,300,28],[1200,780,200,28],[1150,420,300,28]],
    spawns: [[150,1350],[580,1410],[380,800],[240,630]],
    pickups: [[500,470],[800,250],[1300,370],[1300,1130],[1300,730]], medkits: [[1060,900]] }),
  mkMap({ id: 'jungle', name: 'Jungle Ruins', theme: 'jungle', W: 3000, H: 1400, floor: 1300,
    left: [[0,1100,320,220],[420,1180,180,140],[700,1000,120,320],[600,840,320,28],[250,900,220,28],[80,700,220,28],[400,620,240,28],[900,700,260,28],[1100,1000,240,320],[1100,480,220,28],[600,420,220,28],[200,360,200,28]],
    center: [[1400,820,200,28],[1350,1100,300,28],[1420,500,160,28]],
    spawns: [[160,1050],[500,1130],[300,850],[150,650]],
    pickups: [[760,790],[1200,430],[1500,770],[1500,1050],[1500,450]], medkits: [[700,370]] }),
  mkMap({ id: 'neon', name: 'Neon City', theme: 'neon', W: 2800, H: 1500, floor: 1400,
    left: [[0,1000,360,420],[480,1150,300,270],[880,900,260,520],[300,820,160,28],[600,720,220,28],[120,620,220,28],[450,500,200,28],[950,600,200,28],[750,380,220,28],[150,300,200,28]],
    center: [[1250,1100,300,320],[1300,700,200,28],[1220,420,360,28]],
    spawns: [[180,950],[620,1100],[1000,850],[200,570]],
    pickups: [[1010,550],[850,330],[1400,1050],[1400,370],[1400,650]], medkits: [[550,670]] }),
  mkMap({ id: 'moon', name: 'Moon Base', theme: 'moon', W: 2600, H: 1600, floor: 1500, grav: 0.55,
    left: [[0,1300,280,220],[360,1400,300,120],[700,1250,200,270],[250,1080,200,28],[550,980,240,28],[100,820,200,28],[400,700,240,28],[800,800,200,28],[1000,560,200,28],[200,480,240,28],[650,400,200,28]],
    center: [[1150,1350,300,170],[1200,1000,200,28],[1150,650,300,28],[1220,320,160,28]],
    spawns: [[140,1250],[500,1350],[350,1030],[480,650]],
    pickups: [[880,750],[700,350],[1300,600],[1300,270],[1300,950]], medkits: [[1080,510]] }),
  mkMap({ id: 'beach', name: 'Coral Beach', theme: 'beach', W: 2800, H: 1400, floor: 1300,
    left: [[0,1120,300,200],[360,1200,260,120],[700,1080,220,28],[350,950,260,28],[80,800,220,28],[600,760,280,28],[950,880,180,28],[300,600,220,28],[800,520,240,28],[100,420,200,28],[1050,380,200,28]],
    center: [[1250,1150,300,170],[1280,900,240,28],[1300,620,200,28],[1250,350,300,28]],
    spawns: [[150,1070],[480,1150],[450,900],[180,750]],
    pickups: [[720,710],[900,470],[1400,570],[1400,1100],[1400,850]], medkits: [[1040,830]] }),
  // ---- built-up maps (original layouts) ----
  mkMap({ id: 'outpost', name: 'Sandstorm Outpost', theme: 'outpost', W: 3000, H: 1600, floor: 1440,
    left: [
      [0, 1180, 380, 270], [380, 1300, 200, 150],                 // home cliff + step
      [470, 900, 150, 24], [455, 820, 180, 18], [470, 924, 14, 160], [606, 924, 14, 160], // watchtower
      [720, 1230, 230, 22], [720, 1252, 22, 108], [928, 1252, 22, 108],          // guard hut (roof + walls, doors under)
      [1080, 1010, 40, 300],                                    // compound outer wall (door at the bottom)
      [1120, 1180, 300, 30],                                    // compound 1st floor (left wing)
      [1060, 990, 380, 34],                                     // compound roof (left)
      [1140, 1100, 110, 20],                                    // inner shelf
      [260, 980, 160, 26], [120, 760, 220, 26], [700, 620, 200, 26], [1000, 760, 160, 26],
    ],
    center: [[1440, 990, 120, 34], [1400, 880, 200, 110], [1420, 1180, 160, 30]],
    bgLeft: [[1080, 990, 420, 450], [455, 820, 180, 340]], bgCenter: [[1440, 990, 120, 450]],
    spawns: [[140, 1130], [470, 1250], [820, 1180], [200, 710]],
    pickups: [[1180, 1130], [1270, 1380], [550, 770], [1500, 830], [1500, 1380]], medkits: [[1170, 1050]], keepThin: true }),
  mkMap({ id: 'crypt', name: 'Ancient Crypts', theme: 'crypt', W: 2800, H: 1500, floor: 1400, indoor: true,
    left: [
      [0, -40, 1400, 160],                                      // rock ceiling
      [0, 420, 640, 110], [840, 420, 480, 110],                 // rock band 1 (with shafts)
      [180, 840, 520, 120], [900, 840, 400, 120],               // rock band 2
      [280, 120, 90, 110], [1060, 120, 130, 80],                // stalactites
      [520, 660, 60, 180],                                      // pillar level 2
      [300, 1230, 240, 34], [760, 1110, 180, 34], [1040, 1250, 140, 150], // chamber
      [0, 1220, 140, 180],
    ],
    center: [[1320, 1260, 160, 140], [1330, 420, 140, 40], [1300, 840, 200, 40]],
    bgCenter: [[0, 0, 2800, 1500]],
    spawns: [[150, 360], [80, 790], [80, 1170], [620, 1340]],
    pickups: [[740, 380], [1200, 380], [620, 790], [1100, 790], [850, 1060], [1400, 1210], [1400, 790]], medkits: [[430, 1180]], keepThin: false }),
];
// ---- solid terrain: irregular land outlines + collision grid (shared by physics and drawing) ----
const GRID_C = 4, GRID_OY = -480;
const BUILT_THEMES = ['neon', 'outpost'];
function makeLand(map) {
  const natural = BUILT_THEMES.indexOf(map.theme) < 0, out = [];
  const pts0 = [].concat(map.spawns, map.pickups, map.medkits);
  for (const r of map.solids) {
    const x = r[0], y = r[1], w = r[2], h = r[3];
    if (!natural || x < -10 || x >= map.W || y < -100) { out.push({ r, pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], top: null, bottom: y + h, natural: false }); continue; }
    const lr = rng((x * 31 + y * 17 + w * 7 + h) | 0), thin = h <= 70;
    const maxD = thin ? Math.min(60, Math.max(16, w * 0.24)) : 6;
    // room below each column: never hang into another surface, a spawn or a pickup
    const room = (cx) => {
      let lim = 1e9;
      for (const o of map.solids) if (o !== r && cx >= o[0] - 6 && cx <= o[0] + o[2] + 6 && o[1] >= y + h - 2) lim = Math.min(lim, o[1] - (y + h) - 70);
      for (const q of pts0) if (Math.abs(q[0] - cx) < 34 && q[1] > y + h - 40) lim = Math.min(lim, q[1] - 50 - (y + h));
      return Math.max(0, lim);
    };
    const top = [], pts = [];
    const n = Math.max(3, Math.round(w / 18));
    for (let i = 0; i <= n; i++) { const t = i / n; let yy = y + (lr() - 0.5) * 2.4; if (i === 0 || i === n) yy = y + 2.5; top.push([x - 2 + t * (w + 4), yy]); }
    for (const q of top) pts.push(q);
    const sideN = Math.max(1, Math.round(h / 14));
    for (let i = 1; i <= sideN; i++) pts.push([x + w + 1 + (lr() - 0.4) * 4, y + 3 + (h - 3) * i / sideN]);
    const bn = Math.max(3, Math.round(w / 16)); let deepest = y + h;
    for (let i = 1; i < bn; i++) {
      const t = 1 - i / bn, cx = x + t * w;
      let d = thin ? maxD * Math.pow(Math.sin(Math.PI * t), 0.85) * (0.65 + 0.35 * lr()) : lr() * maxD;
      if (thin && lr() < 0.16) d += 8 + lr() * 14;
      d = Math.min(d, room(cx));
      pts.push([cx + (lr() - 0.5) * 5, y + h + d]); deepest = Math.max(deepest, y + h + d);
    }
    for (let i = sideN; i >= 1; i--) pts.push([x - 1 - (lr() - 0.4) * 4, y + 3 + (h - 3) * i / sideN]);
    out.push({ r, pts, top, bottom: deepest, natural: true });
  }
  return out;
}
function buildGrid(map) {
  const c = GRID_C, gw = Math.ceil(map.W / c), gh = Math.ceil((map.H + 200 - GRID_OY) / c), cells = new Uint8Array(gw * gh);
  for (const L of map.land) {
    const P = L.pts; let minY = 1e9, maxY = -1e9;
    for (const q of P) { if (q[1] < minY) minY = q[1]; if (q[1] > maxY) maxY = q[1]; }
    const r0 = Math.max(0, Math.floor((minY - GRID_OY) / c)), r1 = Math.min(gh - 1, Math.floor((maxY - GRID_OY) / c));
    for (let row = r0; row <= r1; row++) {
      const yy = GRID_OY + (row + 0.5) * c, xs = [];
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const a = P[i], b = P[j];
        if ((a[1] > yy) !== (b[1] > yy)) xs.push(a[0] + (yy - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort((u, v) => u - v);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const c0 = Math.max(0, Math.ceil(xs[k] / c - 0.5)), c1 = Math.min(gw - 1, Math.floor(xs[k + 1] / c - 0.5));
        for (let col = c0; col <= c1; col++) cells[row * gw + col] = 1;
      }
    }
  }
  map.grid = { c, gw, gh, cells };
}
function terrain(map) { if (!map.grid) { map.land = makeLand(map); buildGrid(map); } return map; }
function solidAt(map, x, y) {
  const G = map.grid; if (x < 0 || x >= map.W) return true;
  const col = (x / G.c) | 0, row = ((y - GRID_OY) / G.c) | 0;
  if (row < 0) return false; if (row >= G.gh) return true;
  return G.cells[row * G.gw + col] === 1;
}
function gHit(map, x, y, w, h) {
  const G = map.grid, c = G.c;
  if (x < 0 || x + w > map.W) return true;
  const c0 = Math.floor(x / c), c1 = Math.floor((x + w - 0.01) / c), r0 = Math.floor((y - GRID_OY) / c), r1 = Math.floor((y + h - 0.01 - GRID_OY) / c);
  for (let row = Math.max(0, r0); row <= r1; row++) { if (row >= G.gh) return true; const base = row * G.gw; for (let col = c0; col <= c1; col++) if (G.cells[base + col]) return true; }
  return false;
}
// first solid point along a segment: returns t in [0,1] or 2 if clear
function gRay(map, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3));
  for (let i = 1; i <= n; i++) { const t = i / n; if (solidAt(map, x0 + dx * t, y0 + dy * t)) return (i - 1) / n; }
  return 2;
}

const MAP_BY_ID = Object.fromEntries(MAPS.map(m => [m.id, m]));

const BOT_NAMES = ['Viper', 'Maverick', 'Tusker', 'Comet', 'Blaze', 'Ghost', 'Rocket Raja', 'Kaali', 'Thunder', 'Zap', 'Falcon', 'Nova', 'Bullet Babu', 'Rex'];

// seeded RNG
function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function lerpAng(a, b, t) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }
function approach(v, t, d) { return v < t ? Math.min(v + d, t) : Math.max(v - d, t); }

// segment vs AABB, returns t in [0,1] or -1
function segRect(x0, y0, x1, y1, rx, ry, rw, rh) {
  let tmin = 0, tmax = 1; const dx = x1 - x0, dy = y1 - y0;
  if (Math.abs(dx) < 1e-9) { if (x0 < rx || x0 > rx + rw) return -1; }
  else { let t1 = (rx - x0) / dx, t2 = (rx + rw - x0) / dx; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return -1; }
  if (Math.abs(dy) < 1e-9) { if (y0 < ry || y0 > ry + rh) return -1; }
  else { let t1 = (ry - y0) / dy, t2 = (ry + rh - y0) / dy; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return -1; }
  return tmin;
}

if (typeof module !== 'undefined') module.exports = { terrain, solidAt, gHit, gRay, START_POOL, PARTS, SKINS, ACCENTS, fixCostume, randomCostume, PW, PH, TICK, WEAPONS, WEAPON_KEYS, PICKUP_POOL, NADE, COSTUMES, SUIT_COLORS, TEAM_COL, TEAM_NAME, MODES, MAPS, MAP_BY_ID, BOT_NAMES, rng, clamp, lerp, lerpAng, approach, segRect };
