// Jet Raiders — game data: weapons, costumes, colours, maps (all original)
'use strict';

const PW = 24, PH = 44;           // player hitbox
const TICK = 1 / 60;

const WEAPONS = {
  pistol:  { name: 'Pistol',      dmg: 20, rate: 0.26, spread: 0.035, speed: 1500, mag: 12, reload: 1.0, pellets: 1, range: 950,  tier: 1, len: 14, col: '#c9ced6' },
  smg:     { name: 'Storm SMG',   dmg: 10, rate: 0.075, spread: 0.10, speed: 1550, mag: 36, reload: 1.4, pellets: 1, range: 800,  tier: 2, len: 20, col: '#8fa3b8' },
  rifle:   { name: 'Ranger AR',   dmg: 15, rate: 0.11, spread: 0.035, speed: 1900, mag: 30, reload: 1.6, pellets: 1, range: 1250, tier: 3, len: 26, col: '#6b8f5e' },
  shotgun: { name: 'Thunder SG',  dmg: 12, rate: 0.75, spread: 0.22, speed: 1350, mag: 6,  reload: 1.8, pellets: 7, range: 520,  tier: 3, len: 24, col: '#a0703f' },
  laser:   { name: 'Photon',      dmg: 32, rate: 0.36, spread: 0.0,  speed: 4200, mag: 10, reload: 1.8, pellets: 1, range: 1700, tier: 4, len: 26, col: '#45e0ff', beam: true },
  sniper:  { name: 'Longshot',    dmg: 90, rate: 1.15, spread: 0.003, speed: 3400, mag: 5, reload: 2.2, pellets: 1, range: 2400, tier: 4, len: 34, col: '#3d4a5c', zoom: 1.4 },
  rocket:  { name: 'Boomer RL',   dmg: 95, rate: 1.25, spread: 0.0,  speed: 760,  mag: 3,  reload: 2.4, pellets: 1, range: 2000, tier: 5, len: 30, col: '#5c6b3d', rocket: true, radius: 150 },
};
const WEAPON_KEYS = Object.keys(WEAPONS);
const PICKUP_POOL = ['smg', 'rifle', 'shotgun', 'laser', 'sniper', 'rocket', 'rifle', 'smg', 'shotgun'];
const NADE = { dmg: 95, radius: 160, fuse: 1.9, count: 3 };

// Modular outfits (all original designs): costume = [hat, face, body, pack, skin, accent]
const PARTS = {
  hat: ['None', 'Combat Helmet', 'Beret', 'Ninja Hood', 'Space Helmet', 'Bandana', 'Robot Head', 'Cowboy Hat', 'Horned Helmet', 'Crown', 'Chef Hat', 'Spiky Hair', 'Cap', 'Kufi', 'Headphones', 'Samurai Helmet', 'Beanie', 'Mohawk', 'Top Hat', 'Visor Helmet'],
  face: ['Plain', 'Shades', 'Goggles', 'Gas Mask', 'Beard', 'Moustache', 'Face Mask', 'Eyepatch', 'Cyber Eye', 'War Paint'],
  body: ['Tactical Vest', 'Hoodie', 'Suit', 'Heavy Armor', 'Thobe', 'Tank Top', 'Space Suit', 'Ninja Gi', 'Jacket'],
  pack: ['Classic Jet', 'Twin Rockets', 'Wing Jet', 'Barrel Pack', 'Neon Pack'],
};
const SKINS = ['#f6d1a8', '#eab889', '#cf9564', '#a6714a', '#74492c'];
const ACCENTS = ['#2b2b2b', '#e9e9e9', '#d4a21c', '#c0392b', '#1f6fd1', '#27ae60', '#8e44ad', '#e67e22', '#16a3a3', '#ff4fa3'];
const COSTUMES = PARTS.hat;
function fixCostume(c) {
  if (typeof c === 'number') return [clamp((c | 0) + 1, 0, PARTS.hat.length - 1), 0, 0, 0, 0, 0];
  if (!Array.isArray(c)) return [1, 0, 0, 0, 0, 0];
  const lim = [PARTS.hat.length, PARTS.face.length, PARTS.body.length, PARTS.pack.length, SKINS.length, ACCENTS.length];
  return lim.map((n, i) => clamp((c[i] | 0), 0, n - 1));
}
function randomCostume() { return [PARTS.hat.length, PARTS.face.length, PARTS.body.length, PARTS.pack.length, SKINS.length, ACCENTS.length].map(n => (Math.random() * n) | 0); }
const SUIT_COLORS = ['#3f8f4a', '#5b6b3a', '#2f6fd6', '#1c3f7a', '#d64a3a', '#e3a21a', '#8a4fd1', '#1fa6a0', '#e0659b', '#4a4a4a', '#e8e8e8', '#7a5a3a'];
const TEAM_COL = { r: '#e04848', b: '#3a7bff' };
const TEAM_NAME = { r: 'Red', b: 'Blue' };

const MODES = {
  ffa:   { name: 'Deathmatch',      teams: false, lives: false, desc: 'Everyone for themselves. Most kills wins.' },
  surv:  { name: 'Survival',        teams: false, lives: true,  desc: 'Limited lives. Last raider standing wins.' },
  tdm:   { name: 'Team Deathmatch', teams: true,  lives: false, desc: 'Red vs Blue. First team to the kill limit.' },
  tsurv: { name: 'Team Survival',   teams: true,  lives: true,  desc: 'Red vs Blue with limited lives.' },
  ctf:   { name: 'Capture the Flag',teams: true,  lives: false, desc: 'Steal the enemy flag and bring it home.' },
};

// ---- Maps ----------------------------------------------------------------
// Each map: left half platforms + centre pieces; mirrored for fairness.
function mkMap(o) {
  const W = o.W, H = o.H, solids = [];
  solids.push([0, o.floor, W, H - o.floor + 60]);          // floor
  solids.push([-60, -400, 60, H + 500], [W, -400, 60, H + 500]); // walls
  solids.push([-60, -460, W + 120, 60]);                    // ceiling (high)
  for (const r of o.left) { solids.push(r.slice()); solids.push([W - r[0] - r[2], r[1], r[2], r[3]]); }
  for (const r of o.center) solids.push(r.slice());
  const mir = (pts) => { const out = []; for (const p of pts) { out.push(p.slice()); if (Math.abs(W - p[0] - p[0]) > 10) out.push([W - p[0], p[1]]); } return out; };
  const spawnsR = o.spawns.map(p => p.slice());
  const spawnsB = o.spawns.map(p => [W - p[0], p[1]]);
  return {
    id: o.id, name: o.name, theme: o.theme, W, H, floor: o.floor, grav: o.grav || 1,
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
];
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

if (typeof module !== 'undefined') module.exports = { PARTS, SKINS, ACCENTS, fixCostume, randomCostume, PW, PH, TICK, WEAPONS, WEAPON_KEYS, PICKUP_POOL, NADE, COSTUMES, SUIT_COLORS, TEAM_COL, TEAM_NAME, MODES, MAPS, MAP_BY_ID, BOT_NAMES, rng, clamp, lerp, lerpAng, approach, segRect };
