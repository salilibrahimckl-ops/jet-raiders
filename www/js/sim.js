// Jet Raiders — simulation: physics, weapons, modes, bots (host-authoritative)
'use strict';

// ---------- shared physics (used by host and by clients for their own player) ----------
function overlapsSolid(solids, x, y, w, h) {
  for (const r of solids) if (x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1]) return r;
  return null;
}

// movement styles: 'classic' = quick rocket-boot bursts, hover, snappy walking; 'smooth' = slow with heavy inertia
const MOVE = {
  classic: { g: 1350, jet: 2.875, walk: 195, cr: 100, accG: 2200, accA: 1300, decG: 2400, decA: 500, rampUp: 6, rampDn: 7, drain: 21.3, regenG: 70, regenA: 0, up: 600, fall: 680, drag: 0.35, airVx: 0.12, fallBrake: 6 },   // jetpack +50% (lift, climb speed, fuel time)
  smooth:  { g: 1250, jet: 2.5,  walk: 200, cr: 95,  accG: 620,  accA: 380,  decG: 850,  decA: 140, rampUp: 2.4, rampDn: 3.2, drain: 14.7, regenG: 40, regenA: 4, up: 495, fall: 600, drag: 0.9, airVx: 0.25, fallBrake: 3.3 },
};
function stepBody(p, inp, dt, map, cfg) {
  const M = MOVE[(cfg && cfg.move) || 'classic'] || MOVE.classic;
  const g = M.g * map.grav, jetA = g * M.jet;
  p.cr = !!(inp.cr && p.onGround);
  const wt = p.inv ? ((WEAPONS[p.inv[p.slot]] || {}).wt || 1) : 1;
  const target = clamp(inp.mx, -1, 1) * (p.cr ? M.cr : M.walk) * wt * (inp.fire ? 0.85 : 1) * (p.shield > 0 ? 0.9 : 1);
  const pushing = Math.abs(target) > 1, reversing = pushing && Math.sign(target) !== Math.sign(p.vx) && Math.abs(p.vx) > 5;
  const acc = p.onGround ? (pushing ? (reversing ? M.decG : M.accG) : M.decG) : (pushing ? (reversing ? M.accA : M.accA) : M.decA);
  p.vx = approach(p.vx, target, acc * dt);
  const want = p.fuel > 0 ? (inp.jet === true ? 1 : clamp(+inp.jet || 0, 0, 1)) : 0;
  p.th = approach(p.th || 0, want, (want > (p.th || 0) ? M.rampUp : M.rampDn) * dt);
  const jt = p.th; p.jet = jt > 0.08;
  if (p.jet) { p.vy -= jetA * jt * dt; p.fuel = Math.max(0, p.fuel - M.drain * jt * dt); if (p.vy > 0) p.vy *= Math.max(0, 1 - M.fallBrake * jt * dt); }
  else p.fuel = Math.min(100, p.fuel + (p.onGround ? M.regenG : M.regenA) * dt);
  p.vy += g * dt;
  p.vy *= (1 - M.drag * dt);
  if (!p.onGround) p.vx *= (1 - M.airVx * dt);
  if (p.vy < -M.up) p.vy = approach(p.vy, -M.up, 3000 * dt);
  if (p.vy > M.fall) p.vy = M.fall;
  terrain(map);
  if (gHit(map, p.x, p.y, PW, PH)) { for (let k = 1; k <= 80; k++) if (!gHit(map, p.x, p.y - k, PW, PH)) { p.y -= k; break; } }   // never stay inside rock
  const wasGround = p.onGround;
  // horizontal: small steps, climb bumps/slopes up to 12px when on the ground
  let dx = p.vx * dt; const hs = Math.max(1, Math.ceil(Math.abs(dx) / 3));
  for (let i = 0; i < hs; i++) {
    const nx = p.x + dx / hs;
    if (!gHit(map, nx, p.y, PW, PH)) { p.x = nx; continue; }
    let up = 0; if (wasGround || p.onGround) for (let k = 1; k <= 12; k++) if (!gHit(map, nx, p.y - k, PW, PH)) { up = k; break; }
    if (up) { p.x = nx; p.y -= up; } else { p.vx = 0; break; }
  }
  // vertical
  let dy = p.vy * dt; const vs = Math.max(1, Math.ceil(Math.abs(dy) / 3)); p.onGround = false;
  for (let i = 0; i < vs; i++) {
    const ny = p.y + dy / vs;
    if (!gHit(map, p.x, ny, PW, PH)) { p.y = ny; continue; }
    if (dy > 0) { p.onGround = true; for (let k = 0; k < 4 && !gHit(map, p.x, p.y + 1, PW, PH); k++) p.y += 1; }
    else p.bonk = 0.5;   // hit the head on rock above
    p.vy = 0; break;
  }
  if (!p.onGround && p.vy >= 0 && gHit(map, p.x, p.y + 1, PW, PH)) p.onGround = true;
  // stick to the ground when walking down slopes
  if (!p.onGround && wasGround && p.vy >= 0 && !p.jet) for (let k = 1; k <= 10; k++) if (gHit(map, p.x, p.y + k, PW, PH)) { p.y += k - 1; p.onGround = true; p.vy = 0; break; }
  if (p.onGround && Math.abs(p.vx) > 20) p.walk = (p.walk || 0) + dt * Math.abs(p.vx) / 28;
  p.face = Math.cos(p.ang) >= 0 ? 1 : -1;
}

function muzzle(p) {
  const W = WEAPONS[p.inv[p.slot]] || WEAPONS.pistol;
  const cx = p.x + PW / 2, cy = p.y + (p.cr ? 29 : 21), L = 10 + W.len;
  return [cx + Math.cos(p.ang) * L, cy + Math.sin(p.ang) * L, cx, cy];
}

// weapon handling; returns a shot or null. inp: {fire, reload, swap, nade}
function fireLogic(p, inp, dt) {
  const key = p.inv[p.slot], W = WEAPONS[key];
  p.cool -= dt; p.nadeCool -= dt;
  p.bloom = Math.max(0, (p.bloom || 0) - dt * 1.6);   // recoil settles when you stop firing
  if (inp.swap) { p.slot = p.slot === 0 ? 1 : 0; p.reloadT = 0; p.cool = Math.max(p.cool, 0.22); return null; }
  if (inp.fists) { p.slot = p.slot === 2 ? 0 : 2; p.reloadT = 0; p.cool = Math.max(p.cool, 0.15); return null; }
  if (W.melee) {
    if (inp.fire && p.cool <= 0) { p.cool = W.rate; const m = muzzle(p); return { n: ++p.shotN, x: Math.round(m[2]), y: Math.round(m[3]), a: +p.ang.toFixed(3), w: key, s: 0 }; }
    return null;
  }
  if (!p.res) p.res = p.inv.map(k => WEAPONS[k].res);
  if (p.reloadT > 0) { p.reloadT -= dt; if (p.reloadT <= 0) { p.reloadT = 0; const need = WEAPONS[p.inv[p.slot]].mag - p.ammo[p.slot], take = Math.min(need, p.res[p.slot]); p.ammo[p.slot] += take; p.res[p.slot] -= take; } }
  if (inp.reload && p.reloadT <= 0 && p.ammo[p.slot] < W.mag && p.res[p.slot] > 0) p.reloadT = W.reload;
  // completely out of ammo: switch to the other gun (or the pistol) automatically
  if (!W.melee && p.ammo[p.slot] <= 0 && p.res[p.slot] <= 0 && p.reloadT <= 0) {
    const o = p.slot === 0 ? 1 : 0;
    if (p.ammo[o] > 0 || p.res[o] > 0) { p.slot = o; p.cool = Math.max(p.cool, 0.25); return null; }
    p.inv[p.slot] = 'pistol'; p.ammo[p.slot] = WEAPONS.pistol.mag; p.res[p.slot] = Infinity; p.cool = 0.3; return null;
  }
  if (inp.ncycle) { const order = ['frag', 'gas', 'mine'], have = { frag: p.nades, gas: p.gas || 0, mine: p.mines || 0 }; let i = order.indexOf(p.nk || 'frag'); for (let k = 0; k < 3; k++) { i = (i + 1) % 3; if (have[order[i]] > 0) break; } p.nk = order[i]; }
  const nk = p.nk || 'frag', ncount = nk === 'gas' ? (p.gas || 0) : nk === 'mine' ? (p.mines || 0) : p.nades;
  if (inp.nade && ncount > 0 && p.nadeCool <= 0) {
    p.nadeCool = 0.8; const m = muzzle(p);
    return { n: ++p.shotN, x: Math.round(m[2]), y: Math.round(m[3]), a: +p.ang.toFixed(3), w: 'nade', s: 0, k: nk };
  }
  if (inp.fire && p.cool <= 0 && p.reloadT <= 0) {
    if (p.ammo[p.slot] > 0) {
      p.ammo[p.slot]--; p.cool = W.rate;
      if (p.ammo[p.slot] === 0 && p.res[p.slot] > 0) p.reloadT = W.reload;
      const m = muzzle(p);
      const mv = Math.min(1, Math.hypot(p.vx, p.vy) / 220) + (p.bloom || 0);
      p.bloom = Math.min(1.2, (p.bloom || 0) + (W.bloom || 0.15));
      return { n: ++p.shotN, x: Math.round(m[2]), y: Math.round(m[3]), a: +p.ang.toFixed(3), w: key, s: (Math.random() * 1e9) | 0, c: p.cr ? 1 : 0, m: Math.round(Math.min(2, mv) * 10) / 10 };
    } else if (p.reloadT <= 0 && p.res[p.slot] > 0) p.reloadT = W.reload;
  }
  return null;
}

function makeBullets(shot, owner, team, real) {
  const W = WEAPONS[shot.w], r = rng(shot.s), out = [];
  const L = 10 + W.len;
  for (let i = 0; i < W.pellets; i++) {
    const a = shot.a + (r() - 0.5) * 2 * Math.max(W.spread, 0.004) * (shot.c ? 0.5 : 1) * (0.5 + 0.9 * (shot.m || 0));  // still + short bursts = accurate
    const sp = W.speed * (W.pellets > 1 ? 0.85 + r() * 0.3 : 1);
    out.push({ x: shot.x, y: shot.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: W.range / W.speed, dmg: W.dmg, owner, team, w: shot.w, real,
      sx: shot.x + Math.cos(a) * L, sy: shot.y + Math.sin(a) * L, age: 0 });
  }
  return out;
}

// steps bullets; targets = array of {id,x,y,team,dead}; cb(hitType, b, x, y, victim, headshot)
function stepBullets(list, dt, map, targets, teams, cb) {
  terrain(map);
  for (let i = list.length - 1; i >= 0; i--) {
    const b = list[i];
    const x1 = b.x + b.vx * dt, y1 = b.y + b.vy * dt;
    let tBest = 2, hitR = null, victim = null;
    { const t = gRay(map, b.x, b.y, x1, y1); if (t <= 1) { tBest = t; hitR = 1; } }
    for (const p of targets) {
      if (p.dead || p.id === b.owner || (teams && b.team && p.team === b.team)) continue;
      const top = p.cr ? 12 : 0;
      const t = segRect(b.x, b.y, x1, y1, p.x, p.y + top, PW, PH - top);
      if (t >= 0 && t < tBest) { tBest = t; victim = p; }
    }
    b.age += dt;
    if (tBest <= 1) {
      const hx = b.x + (x1 - b.x) * tBest, hy = b.y + (y1 - b.y) * tBest;
      if (victim) cb('p', b, hx, hy, victim, hy < victim.y + (victim.cr ? 26 : 14));
      else cb('w', b, hx, hy);
      list.splice(i, 1); continue;
    }
    b.x = x1; b.y = y1; b.life -= dt;
    if (b.life <= 0) list.splice(i, 1);
  }
}

function hasLOS(map, x0, y0, x1, y1) {
  return gRay(map, x0, y0, x1, y1) > 1;
}

// ---------- the authoritative game ----------
class Game {
  constructor(cfg) {
    this.cfg = cfg;
    this.map = terrain(MAP_BY_ID[cfg.map] || MAPS[0]);
    this.mode = MODES[cfg.mode] || MODES.ffa;
    this.players = new Map();
    this.projs = []; this.bullets = []; this.pickups = []; this.clouds = [];
    this.events = []; this.evId = 0; this.time = 0; this.left = cfg.time * 60;
    this.phase = 'play'; this.ts = { r: 0, b: 0 }; this.wave = 0; this.waveT = cfg.mode === 'waves' ? 2.5 : 0; this.botN = 0;
    if (cfg.mode === 'waves') this.left = 1e9; this.nid = 1; this.result = null;
    this.onEvent = null; this.gid = (Math.random() * 1e9) | 0;
    let pid = 1;
    for (const p of this.map.pickups) this.pickups.push({ id: pid++, x: p[0], y: p[1], kind: 'w', w: PICKUP_POOL[(Math.random() * PICKUP_POOL.length) | 0], active: true, t: 0, fixed: true });
    for (const p of this.map.medkits) this.pickups.push({ id: pid++, x: p[0], y: p[1], kind: 'hp', active: true, t: 0, fixed: true });
    { // more weapons on the field: one spot on most wide platforms
      const have = this.pickups.map(k => [k.x, k.y]);
      for (const r of this.map.solids) {
        if (r[0] < 0 || r[0] >= this.map.W || r[1] < 100 || r[2] < 200 || r[2] > 1500) continue;
        const x = r[0] + r[2] / 2, y = r[1] - 30;
        if (have.some(h => Math.hypot(h[0] - x, h[1] - y) < 430)) continue;
        have.push([x, y]); this.pickups.push({ id: pid++, x: Math.round(x), y, kind: 'w', w: PICKUP_POOL[(Math.random() * PICKUP_POOL.length) | 0], active: true, t: 0, fixed: true });
      }
    }
    { // shields: convert two weapon spots (mirrored pair when possible) into shield spots
      const ws = this.pickups.filter(k => k.kind === 'w');
      const a = ws[Math.floor(ws.length * 0.35)], b = a && ws.find(k => k !== a && Math.abs(k.x - (this.map.W - a.x)) < 40 && Math.abs(k.y - a.y) < 40);
      for (const k of [a, b || ws[Math.floor(ws.length * 0.7)]]) if (k) { k.kind = 'sh'; k.w = null; }
      const rest = this.pickups.filter(k => k.kind === 'w');
      const g1 = rest[Math.floor(rest.length * 0.15)], m1 = rest[Math.floor(rest.length * 0.55)], m2 = rest[Math.floor(rest.length * 0.85)];
      if (g1) { g1.kind = 'gas'; g1.w = null; } if (m1) { m1.kind = 'mine'; m1.w = null; } if (m2 && m2 !== m1) { m2.kind = 'gas'; m2.w = null; }
    }
    this.pid = pid;
    if (cfg.mode === 'ctf') {
      const mk = (b) => ({ x: b[0], y: b[1] + PH, bx: b[0], by: b[1] + PH, home: true, carrier: 0, dropT: 0 });
      this.flags = { r: mk(this.map.baseR), b: mk(this.map.baseB) };
    } else this.flags = null;
  }

  emit(e) { e.i = ++this.evId; e.tm = this.time; this.events.push(e); if (this.onEvent) this.onEvent(e); }

  addPlayer(id, info) {
    const p = {
      id, name: info.name || 'Raider', costume: info.costume, color: info.color || '#3f8f4a', team: info.team || '', bot: !!info.bot, skill: info.skill || 1,
      x: 0, y: -999, vx: 0, vy: 0, ang: 0, face: 1, onGround: false, jet: false, fuel: 100, hp: 100, dead: true, respawnT: 0.05,
      inv: ['pistol', 'mp', 'fists'], slot: 0, ammo: [12, 32, 1], shield: 0, cool: 0, reloadT: 0, nades: NADE.count, nadeCool: 0, shotN: 0, lastShotN: 0, pickN: 0,
      k: 0, d: 0, cap: 0, elim: false, spawnN: 0, prot: 0, lastHurt: -9, walk: 0, ai: {}, wantPick: false, lastFire: -9,
    };
    if (this.mode.lives && this.time > 20) { p.elim = true; } // late joiners spectate survival rounds
    this.players.set(id, p);
    return p;
  }

  removePlayer(id) {
    const p = this.players.get(id); if (!p) return;
    this.dropFlagOf(p);
    this.players.delete(id);
  }

  isEnemy(a, b) { return a.id !== b.id && (!this.mode.teams || a.team !== b.team); }

  spawn(p) {
    const M = this.map;
    let pts = this.mode.teams ? (p.team === 'b' ? M.spawnsB : M.spawnsR) : M.spawns;
    let best = pts[(Math.random() * pts.length) | 0];
    {
      let bestD = -1;
      for (const s of pts) {
        let dmin = 1e9;
        for (const o of this.players.values()) if (o !== p && !o.dead && (!this.mode.teams || o.team !== p.team || Math.hypot(o.x - s[0], o.y - s[1]) < 60)) dmin = Math.min(dmin, Math.hypot(o.x - s[0], o.y - s[1]) * (this.mode.teams && o.team === p.team ? 0.2 : 1));
        dmin = Math.min(dmin, 3000) + Math.random() * 200;
        if (dmin > bestD) { bestD = dmin; best = s; }
      }
    }
    p.x = best[0] - PW / 2; p.y = best[1]; p.vx = 0; p.vy = 0;
    for (let k = 0; k < 120 && gHit(this.map, p.x, p.y, PW, PH); k++) p.y -= 2;
    p.hp = 100; p.fuel = 100; p.dead = false; p.prot = 1.6; p.nades = NADE.count;
    p.inv = ['pistol', START_POOL[(Math.random() * START_POOL.length) | 0], 'fists'];
    p.slot = 1; p.ammo = [WEAPONS[p.inv[0]].mag, WEAPONS[p.inv[1]].mag, 1]; p.res = p.inv.map(k => WEAPONS[k].res); p.gas = 0; p.mines = 0; p.nk = 'frag'; p.reloadT = 0; p.cool = 0.3; p.shield = 0; p.bloom = 0;
    p.spawnN++; p.ai = {}; p.hadPos = false;
    this.emit({ k: 'sp', id: p.id });
  }

  applyShot(p, sh) {
    if (p.dead) return;
    if (sh.w === 'nade') {
      const kind = sh.k === 'gas' || sh.k === 'mine' ? sh.k : 'frag';
      if (kind === 'gas') { if (!(p.gas > 0)) return; p.gas--; } else if (kind === 'mine') { if (!(p.mines > 0)) return; p.mines--; } else { if (p.nades <= 0) return; p.nades--; }
      const sp = kind === 'mine' ? 520 : 760;
      this.projs.push({ id: this.nid++, type: kind === 'gas' ? 3 : kind === 'mine' ? 4 : 1, life: 90, x: sh.x, y: sh.y, vx: Math.cos(sh.a) * sp + p.vx * 0.4, vy: Math.sin(sh.a) * sp + p.vy * 0.3 - 120, t: NADE.fuse, owner: p.id, team: p.team });
      this.emit({ k: 'nt', id: p.id });
      return;
    }
    const W = WEAPONS[sh.w]; if (!W || (p.inv.indexOf(sh.w) < 0 && sh.w !== 'fists')) return;
    if (W.melee) {
      if (this.time - (p.lastMelee || -9) < W.rate * 0.6) return; p.lastMelee = this.time;
      const cx = p.x + PW / 2, cy = p.y + PH / 2, f = Math.cos(sh.a) >= 0 ? 1 : -1;
      this.emit({ k: 'pu', id: p.id });
      for (const o of this.players.values()) {
        if (o.dead || !this.isEnemy(p, o)) continue;
        const dx = (o.x + PW / 2 - cx) * f, dy = Math.abs(o.y + PH / 2 - cy);
        if (dx > -6 && dx < 40 && dy < 32) {
          const blocked = o.shield > 0 && (o.face || 1) === -f;
          if (blocked) { o.shield -= W.dmg; this.emit({ k: 'sb', id: o.id, x: Math.round(o.x + PW / 2 + o.face * 10), y: Math.round(o.y + 22) }); if (o.shield <= 0) { o.shield = 0; this.emit({ k: 'sx', id: o.id }); } return; }
          o.vx += f * 260; o.vy -= 120; if (!o.bot) this.emit({ k: 'kb', id: o.id, vx: f * 260, vy: -120 });
          this.hurt(o, W.dmg, p.id, 'fists', false); return;
        }
      }
      return;
    }
    if (this.time - p.lastFire < W.rate * 0.45) return; // basic rate guard
    p.lastFire = this.time;
    // point-blank melee (gun-butt strike)
    if (this.time - (p.lastMelee || -9) > 0.45) {
      const cx = p.x + PW / 2, cy = p.y + PH / 2, f = Math.cos(sh.a) >= 0 ? 1 : -1;
      for (const o of this.players.values()) {
        if (o.dead || !this.isEnemy(p, o)) continue;
        const dx = (o.x + PW / 2 - cx) * f, dy = Math.abs(o.y + PH / 2 - cy);
        if (dx > -4 && dx < 34 && dy < 30) { p.lastMelee = this.time; this.emit({ k: 'ml', id: p.id }); o.vx += f * 380; o.vy -= 160; if (!o.bot) this.emit({ k: 'kb', id: o.id, vx: f * 380, vy: -160 }); this.hurt(o, 45, p.id, 'melee', false); return; }
      }
    }
    if (W.gl) {
      this.projs.push({ id: this.nid++, type: 2, x: sh.x, y: sh.y, vx: Math.cos(sh.a) * W.speed + p.vx * 0.3, vy: Math.sin(sh.a) * W.speed - 60, t: 1.2, owner: p.id, team: p.team, b: 0 });
      this.emit({ k: 'b', x: sh.x, y: sh.y, a: sh.a, w: sh.w, s: sh.s, o: p.id, r: 1 });
      return;
    }
    if (W.rocket) {
      this.projs.push({ id: this.nid++, type: 0, x: sh.x, y: sh.y, vx: Math.cos(sh.a) * W.speed, vy: Math.sin(sh.a) * W.speed, t: 3, owner: p.id, team: p.team });
      this.emit({ k: 'b', x: sh.x, y: sh.y, a: sh.a, w: sh.w, s: sh.s, o: p.id, r: 1 });
      return;
    }
    for (const b of makeBullets(sh, p.id, p.team, true)) this.bullets.push(b);
    this.emit({ k: 'b', x: sh.x, y: sh.y, a: sh.a, w: sh.w, s: sh.s, o: p.id });
  }

  hurt(v, dmg, aid, w, hs) {
    if (v.dead || v.prot > 0 || this.phase !== 'play') return;
    if (w !== 'fall') dmg *= 0.4;   // 75% longer life than before (sniper headshots still kill)
    const att = this.players.get(aid); if (att && att.bot && !v.bot) dmg *= [0.55, 0.75, 1][att.skill] ?? 0.75;  // bots hit humans softer
    v.hp -= dmg; v.lastHurt = this.time;
    this.emit({ k: 'h', v: v.id, a: aid, d: Math.round(dmg), hs: hs ? 1 : 0, x: Math.round(v.x + PW / 2), y: Math.round(v.y) });
    if (v.hp <= 0) this.kill(v, aid, w, hs);
  }

  kill(v, aid, w, hs) {
    v.dead = true; v.hp = 0; v.d++; v.respawnT = 3; v.jet = false;
    const a = this.players.get(aid);
    if (a && a !== v) {
      if (this.isEnemy(a, v)) { a.k++; if (this.mode.teams && this.cfg.mode !== 'ctf') this.ts[a.team]++; }
    } else if (!this.mode.teams) v.k = Math.max(0, v.k - 1);
    const cw = v.inv[v.slot];
    if (cw && cw !== 'pistol') this.pickups.push({ id: this.pid++, x: Math.round(v.x + PW / 2), y: Math.round(v.y + PH - 20), kind: 'w', w: cw, active: true, t: 0, fixed: false, ttl: 20 });
    this.dropFlagOf(v);
    if (this.mode.lives && (v.d >= this.cfg.lives || v.oneLife)) v.elim = true;
    this.emit({ k: 'k', a: aid, v: v.id, w: w, hs: hs ? 1 : 0, x: Math.round(v.x + PW / 2), y: Math.round(v.y + PH / 2), c: v.costume });
  }

  dropFlagOf(p) {
    if (!this.flags) return;
    for (const t of ['r', 'b']) {
      const f = this.flags[t];
      if (f.carrier === p.id) { f.carrier = 0; f.x = p.x + PW / 2; f.y = p.y + PH; f.dropT = 20; this.emit({ k: 'f', e: 'drop', t, id: p.id }); }
    }
  }

  explode(x, y, R, dmg, owner, w) {
    this.emit({ k: 'x', x: Math.round(x), y: Math.round(y), r: R });
    for (const p of this.players.values()) {
      if (p.dead) continue;
      const cx = p.x + PW / 2, cy = p.y + PH / 2, d = Math.hypot(cx - x, cy - y);
      if (d > R) continue;
      const f = 1 - d / R;
      const kb = 950 * f, ux = (cx - x) / (d || 1), uy = (cy - y) / (d || 1) - 0.4;
      p.vx += ux * kb; p.vy += uy * kb;
      if (!p.bot) this.emit({ k: 'kb', id: p.id, vx: Math.round(ux * kb), vy: Math.round(uy * kb) });
      const o = this.players.get(owner);
      if (o && o !== p && this.mode.teams && o.team === p.team) continue;
      let dm = dmg * (0.3 + 0.7 * f); if (p.id === owner) dm *= 0.5;
      if (p.shield > 0 && Math.sign(x - cx || 1) === (p.face || 1)) { p.shield -= dm * 0.75; dm *= 0.25; this.emit({ k: 'sb', id: p.id, x: Math.round(cx + p.face * 10), y: Math.round(cy) }); if (p.shield <= 0) { p.shield = 0; this.emit({ k: 'sx', id: p.id }); } }
      this.hurt(p, dm, owner, w, false);
    }
  }

  doPick(p) {
    if (p.dead) return;
    const cx = p.x + PW / 2, cy = p.y + PH / 2;
    let best = null, bd = 70;
    for (const k of this.pickups) if (k.active && k.kind === 'w') { const d = Math.hypot(k.x - cx, k.y - cy); if (d < bd) { bd = d; best = k; } }
    if (!best) return;
    if (p.slot === 2) p.slot = p.inv[0] === 'pistol' || p.inv[0] === 'pistol2' ? 0 : 1;
    const other = p.slot ^ 1, cur = p.inv[p.slot];
    if (cur === best.w && WEAPONS[best.w + '2']) p.inv[p.slot] = best.w + '2';            // second identical light gun -> dual wield
    else if (p.inv[other] === best.w && WEAPONS[best.w + '2']) { p.slot = other; p.inv[p.slot] = best.w + '2'; }
    else if (p.inv[other] === best.w || p.inv[other] === best.w + '2') p.slot = other;
    else if (cur !== best.w + '2') p.inv[p.slot] = best.w;
    p.ammo[p.slot] = WEAPONS[p.inv[p.slot]].mag; if (!p.res) p.res = p.inv.map(k => WEAPONS[k].res); p.res[p.slot] = WEAPONS[p.inv[p.slot]].res; p.reloadT = 0;
    if (best.fixed) { best.active = false; best.t = 10; } else best.dead = true;
    this.emit({ k: 'pk', id: p.id, w: p.inv[p.slot] });
  }

  // remote client's state message
  onInput(p, m) {
    if (!p || this.phase !== 'play') return;
    if (this.time < 3) m = Object.assign({}, m, { sh: [] });
    if (m.sh) for (const sh of m.sh) if (sh.n > p.lastShotN) { p.lastShotN = sh.n; if (m.sn === p.spawnN && Math.hypot(sh.x - (p.x + PW / 2), sh.y - (p.y + 22)) < 90) this.applyShot(p, sh); }
    if (p.dead || m.sn !== p.spawnN) return;
    const nx = clamp(+m.x || 0, 0, this.map.W - PW), ny = clamp(+m.y || 0, -160, this.map.H + 300);
    const el = Math.max(0.03, this.time - (p.lastInT || this.time - 0.05)); p.lastInT = this.time;
    const maxMove = 1100 * el * (this.cfg.speed || 1) + 70;           // generous: covers lag, knockback and explosions
    if (p.hadPos && Math.hypot(nx - p.x, ny - p.y) > maxMove) { p.strikes = (p.strikes || 0) + 1; return; }   // teleport / speed hack: ignore
    if (gHit(this.map, nx, ny + 4, PW, PH - 8)) { p.strikes = (p.strikes || 0) + 1; return; }               // inside solid rock: ignore
    p.hadPos = true;
    p.x = nx; p.y = ny;
    p.vx = +m.vx || 0; p.vy = +m.vy || 0; p.ang = +m.a || 0; p.face = m.f || 1; p.jet = !!m.j; p.slot = m.sl === 2 ? 2 : m.sl ? 1 : 0; p.fuel = m.fu || 0; p.cr = !!m.cr;
    if (m.pk > p.pickN) { p.pickN = m.pk; this.doPick(p); }
  }

  tick(rdt, localId, localInp) {
    const dt = rdt * (this.cfg.speed || 0.75);
    this.time += dt;
    this.events = this.events.filter(e => this.time - e.tm < 0.45);
    if (this.phase !== 'play') return;
    this.left -= rdt;
    const S = this.map.solids;
    for (const p of this.players.values()) {
      if (p.dead) {
        if (!p.elim) { p.respawnT -= dt; if (p.respawnT <= 0) this.spawn(p); }
        continue;
      }
      if (p.prot > 0) p.prot -= dt;
      let inp = null;
      if (p.bot) inp = this.botThink(p, dt);
      else if (p.id === localId && localInp) inp = localInp;
      if (inp && this.time < 3) inp = { mx: 0, jet: false, fire: false, cr: false, swap: false, nade: false, reload: false, pick: false };
      if (inp) {
        stepBody(p, inp, dt, this.map, this.cfg);
        const sh = fireLogic(p, inp, dt);
        if (sh) this.applyShot(p, sh);
        if (inp.pick || p.wantPick) { p.wantPick = false; this.doPick(p); }
      }
      if (this.time - p.lastHurt > 4 && p.hp < 100) p.hp = Math.min(100, p.hp + 14 * dt);
      const cx = p.x + PW / 2, cy = p.y + PH / 2;
      for (const k of this.pickups) {
        if (!k.active || Math.hypot(k.x - cx, k.y - cy) >= 45) continue;
        if (k.kind === 'hp' && p.hp < 100) { p.hp = 100; k.active = false; k.t = 20; this.emit({ k: 'hp', id: p.id }); }
        else if (k.kind === 'sh' && p.shield < 150) { p.shield = 300; k.active = false; k.t = 22; this.emit({ k: 'hp', id: p.id }); }
        else if (k.kind === 'gas' && (p.gas || 0) < 4) { p.gas = Math.min(4, (p.gas || 0) + 2); k.active = false; k.t = 18; this.emit({ k: 'hp', id: p.id }); }
        else if (k.kind === 'mine' && (p.mines || 0) < 4) { p.mines = Math.min(4, (p.mines || 0) + 2); k.active = false; k.t = 18; this.emit({ k: 'hp', id: p.id }); }
      }
      if (p.y > this.map.H + 200) this.kill(p, p.id, 'fall', false);
      if (this.flags && !p.dead) this.flagLogic(p);
    }
    // bullets
    const targets = [...this.players.values()];
    stepBullets(this.bullets, dt, this.map, targets, this.mode.teams, (t, b, x, y, v, hs) => {
      if (t === 'p' && v.shield > 0 && Math.sign(b.vx || 1) === -(v.face || 1)) {
        v.shield -= b.dmg; this.emit({ k: 'sb', id: v.id, x: Math.round(x), y: Math.round(y) });
        if (v.shield <= 0) { v.shield = 0; this.emit({ k: 'sx', id: v.id }); }
        return;
      }
      if (this.onFx) this.onFx(t, x, y);
      if (t === 'p') this.hurt(v, b.dmg * (hs ? ((WEAPONS[b.w] || {}).zoom ? 3 : 1.5) : 1), b.owner, b.w, hs);
    });
    // projectiles
    const g = 1250 * this.map.grav;
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const r = this.projs[i]; r.t -= dt;
      if (r.type === 0) {
        const x1 = r.x + r.vx * dt, y1 = r.y + r.vy * dt; let hit = 2;
        { const t = gRay(this.map, r.x, r.y, x1, y1); if (t <= 1) hit = t; }
        for (const p of targets) { if (p.dead || p.id === r.owner) continue; const t = segRect(r.x, r.y, x1, y1, p.x, p.y, PW, PH); if (t >= 0 && t < hit) hit = t; }
        if (hit <= 1 || r.t <= 0) { const hx = r.x + (x1 - r.x) * Math.min(1, hit), hy = r.y + (y1 - r.y) * Math.min(1, hit); this.projs.splice(i, 1); this.explode(hx, hy, WEAPONS.rocket.radius, WEAPONS.rocket.dmg, r.owner, 'rocket'); continue; }
        r.x = x1; r.y = y1;
      } else if (r.type === 2) {
        r.vy += g * 0.8 * dt;
        let hitP = false;
        for (const p of targets) { if (p.dead || p.id === r.owner) continue; if (r.x > p.x - 4 && r.x < p.x + PW + 4 && r.y > p.y && r.y < p.y + PH) { hitP = true; break; } }
        r.x += r.vx * dt; if (gHit(this.map, r.x - 4, r.y - 4, 8, 8)) { r.x -= r.vx * dt; r.b++; }
        r.y += r.vy * dt; if (gHit(this.map, r.x - 4, r.y - 4, 8, 8)) { r.y -= r.vy * dt; r.b++; }
        if (hitP || r.t <= 0 || r.b > 0) { this.projs.splice(i, 1); this.explode(r.x, r.y, WEAPONS.gl.radius, WEAPONS.gl.dmg, r.owner, 'gl'); }
      } else if (r.type === 4) {   // proximity mine: sticks where it lands, arms, triggers on enemies
        r.life -= dt;
        if (!r.stuck) {
          r.vy += g * dt;
          r.x += r.vx * dt; if (gHit(this.map, r.x - 4, r.y - 3, 8, 6)) { r.x -= r.vx * dt; r.stuck = 1; }
          r.y += r.vy * dt; if (gHit(this.map, r.x - 4, r.y - 3, 8, 6)) { r.y -= r.vy * dt; r.stuck = 1; }
          if (r.stuck) { r.vx = r.vy = 0; r.arm = 0.9; this.emit({ k: 'mp', x: Math.round(r.x), y: Math.round(r.y) }); }
        } else {
          r.arm -= dt;
          if (r.arm <= 0) for (const p of targets) {
            if (p.dead || p.id === r.owner || (this.mode.teams && p.team === r.team)) continue;
            if (Math.hypot(p.x + PW / 2 - r.x, p.y + PH / 2 - r.y) < 48) { r.life = 0; break; }
          }
        }
        if (r.life <= 0) { this.projs.splice(i, 1); this.explode(r.x, r.y, 130, 110, r.owner, 'mine'); }
      } else {
        r.vy += g * dt;
        let touch = false;
        for (const p of targets) { if (p.dead || p.id === r.owner || (this.mode.teams && p.team === r.team)) continue; if (r.x > p.x - 3 && r.x < p.x + PW + 3 && r.y > p.y && r.y < p.y + PH) { touch = true; break; } }
        r.x += r.vx * dt; if (gHit(this.map, r.x - 5, r.y - 5, 10, 10)) { r.x -= r.vx * dt; r.vx *= -0.15; }
        r.y += r.vy * dt; if (gHit(this.map, r.x - 5, r.y - 5, 10, 10)) { r.y -= r.vy * dt; r.vy *= -0.1; r.vx *= 0.35; if (Math.abs(r.vy) < 40) r.vy = 0; }
        if (touch || r.t <= 0) {
          this.projs.splice(i, 1);
          if (r.type === 3) { this.clouds.push({ id: this.nid++, x: r.x, y: r.y - 10, r: 115, t: 7, owner: r.owner, team: r.team }); this.emit({ k: 'gs', x: Math.round(r.x), y: Math.round(r.y) }); }
          else this.explode(r.x, r.y, NADE.radius, NADE.dmg, r.owner, 'nade');
        }
      }
    }
    // poison gas clouds
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i]; c.t -= dt; if (c.t <= 0) { this.clouds.splice(i, 1); continue; }
      const o = this.players.get(c.owner);
      for (const p of this.players.values()) {
        if (p.dead || p.prot > 0) continue;
        if (o && o !== p && this.mode.teams && o.team === p.team) continue;
        if (Math.hypot(p.x + PW / 2 - c.x, p.y + PH / 2 - c.y) > c.r) continue;
        p.gasAcc = (p.gasAcc || 0) + 30 * dt * (p.id === c.owner ? 0.5 : 1);
        if (p.gasAcc >= 6) { const d = p.gasAcc; p.gasAcc = 0; this.hurt(p, d, c.owner, 'gas', false); }
      }
    }
    // pickups
    for (const k of this.pickups) {
      if (!k.fixed) { k.ttl -= dt; if (k.ttl <= 0) k.dead = true; continue; }
      if (!k.active) { k.t -= dt; if (k.t <= 0) { k.active = true; if (k.kind === 'w') k.w = PICKUP_POOL[(Math.random() * PICKUP_POOL.length) | 0]; } }
    }
    this.pickups = this.pickups.filter(k => !k.dead);
    if (this.flags) for (const t of ['r', 'b']) { const f = this.flags[t]; if (!f.home && !f.carrier) { f.dropT -= dt; if (f.dropT <= 0) this.returnFlag(t); } }
    if (this.cfg.mode === 'waves') this.waveLogic(dt);
    this.checkEnd();
  }

  waveLogic(dt) {
    const alive = [...this.players.values()].filter(p => p.bot && !p.elim).length;
    if (alive > 0) return;
    if (this.waveT <= 0) { this.waveT = this.wave === 0 ? 2.5 : 5; if (this.wave > 0) this.emit({ k: 'wc', n: this.wave }); }
    this.waveT -= dt;
    if (this.waveT > 0) return;
    // clear the fallen and send the next wave
    for (const [id, p] of this.players) if (p.bot) this.players.delete(id);
    this.wave++;
    const n = Math.min(12, 1 + this.wave), skill = this.wave < 3 ? 0 : this.wave < 6 ? 1 : 2;
    const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
    for (let i = 0; i < n; i++) {
      const b = this.addPlayer(300 + (this.botN++), { name: names[i % names.length], costume: randomCostume(), color: SUIT_COLORS[(Math.random() * SUIT_COLORS.length) | 0], team: 'b', bot: true, skill });
      b.oneLife = true; b.respawnT = 0.2 + i * 0.35;
    }
    this.emit({ k: 'wv', n: this.wave, c: n });
  }

  returnFlag(t) { const f = this.flags[t]; f.home = true; f.carrier = 0; f.x = f.bx; f.y = f.by; this.emit({ k: 'f', e: 'ret', t }); }

  flagLogic(p) {
    if (!p.team) return;
    const en = p.team === 'r' ? 'b' : 'r', ef = this.flags[en], own = this.flags[p.team];
    const cx = p.x + PW / 2, cy = p.y + PH / 2;
    const near = (f) => Math.hypot(f.x - cx, (f.y - 30) - cy) < 46;
    if (!ef.carrier && near(ef)) { ef.carrier = p.id; ef.home = false; this.emit({ k: 'f', e: 'take', t: en, id: p.id }); }
    if (!own.home && !own.carrier && near(own)) { this.returnFlag(p.team); }
    if (ef.carrier === p.id) {
      ef.x = cx; ef.y = p.y + PH;
      if (own.home && Math.hypot(own.bx - cx, (own.by - 30) - cy) < 60) {
        this.ts[p.team]++; p.cap++; this.returnFlag(en); this.emit({ k: 'f', e: 'cap', t: p.team, id: p.id });
      }
    }
  }

  checkEnd() {
    const c = this.cfg, ps = [...this.players.values()];
    let over = this.left <= 0;
    if (c.mode === 'ffa') over = over || ps.some(p => p.k >= c.limit);
    if (c.mode === 'tdm' || c.mode === 'ctf') over = over || this.ts.r >= c.limit || this.ts.b >= c.limit;
    if (c.mode === 'surv' && ps.length >= 2) over = over || ps.filter(p => !p.elim).length <= 1;
    if (c.mode === 'waves') {
      const humans = ps.filter(p => !p.bot);
      if (humans.length && humans.every(p => p.elim)) { this.phase = 'end'; this.result = { text: 'Survived ' + Math.max(0, this.wave - 1) + ' wave' + (this.wave - 1 === 1 ? '' : 's'), waves: Math.max(0, this.wave - 1), team: '' }; this.emit({ k: 'end' }); }
      return;
    }
    if (c.mode === 'tsurv') {
      const alive = new Set(ps.filter(p => !p.elim).map(p => p.team));
      const teams = new Set(ps.map(p => p.team));
      if (teams.size >= 2) over = over || alive.size <= 1;
    }
    if (!over) return;
    this.phase = 'end';
    let text;
    if (this.mode.teams) {
      let r = this.ts.r, b = this.ts.b;
      if (this.mode.lives) { r = ps.filter(p => p.team === 'r' && !p.elim).length; b = ps.filter(p => p.team === 'b' && !p.elim).length; }
      text = r === b ? 'Draw!' : (r > b ? 'Red team wins!' : 'Blue team wins!');
      this.result = { text, team: r === b ? '' : (r > b ? 'r' : 'b') };
    } else {
      let pool = this.mode.lives ? ps.filter(p => !p.elim) : ps; if (!pool.length) pool = ps;
      pool.sort((a, b) => b.k - a.k || a.d - b.d);
      const w = pool[0];
      this.result = { text: w ? w.name + ' wins!' : 'Match over', id: w ? w.id : 0 };
    }
    this.emit({ k: 'end' });
  }

  // ---------- bots ----------
  botThink(p, dt) {
    const ai = p.ai, S = this.map.solids, sk = p.skill; // 0 easy,1 normal,2 hard
    if (!ai.init) Object.assign(ai, { init: 1, t: 0, tgt: 0, los: false, seen: 0, strafe: 1, strafeT: 0, lastX: p.x, stuckT: 0, unstick: 0, jetLock: false, err: 0, errT: 0, goal: null, role: p.id % 2 });
    const cx = p.x + PW / 2, cy = p.y + 20;
    ai.t -= dt;
    if (ai.t <= 0) {
      ai.t = 0.18 + Math.random() * 0.12;
      let best = null, bd = 1e9;
      for (const o of this.players.values()) {
        if (o.dead || !this.isEnemy(p, o)) continue;
        const d = Math.hypot(o.x - p.x, o.y - p.y) * (o.prot > 0 ? 1.5 : 1);
        if (d < bd) { bd = d; best = o; }
      }
      ai.tgt = best ? best.id : 0;
      const nowLos = best ? hasLOS(this.map, cx, cy, best.x + PW / 2, best.y + 20) : false;
      if (nowLos && !ai.los) ai.seen = 0;
      ai.los = nowLos;
      // goals
      ai.goal = null;
      if (this.flags && p.team) {
        const en = p.team === 'r' ? 'b' : 'r', ef = this.flags[en], own = this.flags[p.team];
        if (ef.carrier === p.id) ai.goal = [own.bx, own.by - 30];
        else if (own.carrier) { const c = this.players.get(own.carrier); if (c) { ai.tgt = c.id; ai.goal = [c.x, c.y]; ai.los = hasLOS(this.map, cx, cy, c.x + PW / 2, c.y + 20); } }
        else if (!own.home) ai.goal = [own.x, own.y - 30];
        else if (ai.role === 1 || !ai.los) ai.goal = [ef.x, ef.y - 30];
      }
      if (!ai.goal) {
        const dry = p.res && (p.ammo[1] + (p.res[1] === Infinity ? 999 : p.res[1])) < 8;
        const tier = dry ? 1 : Math.max(WEAPONS[p.inv[0]].tier, WEAPONS[p.inv[1]].tier);
        let pk = null, pd = p.hp < 45 ? 700 : (tier < 4 ? 520 : 0);
        for (const k of this.pickups) {
          if (!k.active) continue;
          if (k.kind === 'hp' && p.hp >= 45) continue;
          if (k.kind === 'sh' && p.shield > 100) continue;
          if (k.kind === 'w' && WEAPONS[k.w].tier <= tier) continue;
          const d = Math.hypot(k.x - cx, k.y - cy); if (d < pd) { pd = d; pk = k; }
        }
        if (pk && !(ai.los && bd < 350)) { ai.goal = [pk.x, pk.y]; if (pk.kind === 'w' && pd < 60) p.wantPick = true; }
        if (p.slot === 2) ai.doSwap = true;
      }
      // weapon choice
      if (best) {
        const w0 = WEAPONS[p.inv[0]], w1 = WEAPONS[p.inv[1]];
        const score = (w, a) => (a > 0 ? 1 : 0.2) * (w.tier + (bd < 220 && w.pellets > 1 ? 3 : 0) + (bd > 700 && w.zoom ? 2 : 0) - (bd < 160 && (w.rocket || w.gl) ? 4 : 0) + (bd < 260 && w.flame ? 3 : 0) - (bd > 320 && w.flame ? 4 : 0));
        const want = score(w1, p.ammo[1]) > score(w0, p.ammo[0]) ? 1 : 0;
        if (want !== p.slot && p.reloadT <= 0) ai.doSwap = true;
      }
      if (best && ai.los && p.nades > 0 && bd > 180 && bd < 520 && Math.random() < [0.005, 0.02, 0.05][sk]) ai.doNade = true;
    }
    const tgt = this.players.get(ai.tgt);
    let gx, gy;
    if (ai.goal) { gx = ai.goal[0]; gy = ai.goal[1]; }
    else if (tgt) {
      const W = WEAPONS[p.inv[p.slot]];
      const ideal = W.flame ? 130 : W.pellets > 1 ? 110 : W.zoom ? 600 : (W.rocket || W.gl) ? 420 : 280;
      const dx = tgt.x - p.x;
      ai.strafeT -= dt; if (ai.strafeT <= 0) { ai.strafeT = 0.6 + Math.random() * 1.2; ai.strafe = Math.random() < 0.5 ? -1 : 1; }
      if (ai.los && Math.abs(dx) < ideal) gx = p.x + ai.strafe * 120; else gx = tgt.x;
      gy = tgt.y - (ai.los ? 40 : 0);
    } else { gx = this.map.W / 2; gy = this.map.H / 2; }
    let mx = 0; const dx = gx - cx;
    if (Math.abs(dx) > 26) mx = Math.sign(dx);
    let jet = false;
    if (gy < p.y - 50) jet = true;
    if (mx && gHit(this.map, p.x + mx * 22, p.y + 6, PW, PH - 18)) jet = true;
    if (mx && Math.abs(p.x - ai.lastX) < 1.5) { ai.stuckT += dt; if (ai.stuckT > 0.5) { ai.unstick = 0.7; ai.stuckT = 0; } } else ai.stuckT = 0;
    ai.lastX = p.x;
    if (ai.unstick > 0) { ai.unstick -= dt; jet = true; }
    if (p.bonk > 0) { p.bonk -= dt; if (!ai.side || ai.sideT <= 0) { ai.side = Math.random() < 0.5 ? -1 : 1; ai.sideT = 1.2; } }
    if (ai.sideT > 0) { ai.sideT -= dt; mx = ai.side; if (ai.sideT > 0.6) jet = false; }
    if (this.time - p.lastHurt < 0.6 && Math.random() < 0.05) ai.unstick = 0.3;
    if (!p.onGround && p.vy > 300 && gy < p.y + 100) jet = true; // don't fall far
    if (p.fuel < 6) ai.jetLock = true; if (ai.jetLock && p.fuel > 45) ai.jetLock = false;
    if (ai.jetLock) jet = false;
    // aim
    let fire = false;
    if (tgt && !tgt.dead) {
      const W = WEAPONS[p.inv[p.slot]];
      const tx = tgt.x + PW / 2, ty = tgt.y + 22, d = Math.hypot(tx - cx, ty - cy);
      const lead = Math.min(0.5, d / W.speed) * [0.2, 0.5, 0.8][sk];
      ai.errT -= dt; if (ai.errT <= 0) { ai.errT = 0.4; ai.err = (Math.random() - 0.5) * 2 * [0.32, 0.17, 0.07][sk]; }
      let want = Math.atan2(ty + tgt.vy * lead - cy - (W.rocket ? -10 : 0), tx + tgt.vx * lead - cx) + ai.err;
      if (ai.doNade) want -= 0.35 * Math.sign(Math.cos(want));
      p.ang = lerpAng(p.ang, want, Math.min(1, [3.5, 7, 13][sk] * dt));
      if (ai.los) ai.seen += dt;
      let ad = want - p.ang; while (ad > Math.PI) ad -= 2 * Math.PI; while (ad < -Math.PI) ad += 2 * Math.PI;
      fire = ai.los && ai.seen > [1.1, 0.6, 0.28][sk] && (p.bloom || 0) < [0.9, 0.7, 0.5][sk] && d < W.range * 0.95 && Math.abs(ad) < 0.25 && !((W.rocket || W.gl) && d < 130);
      if (!ai.los && mx) p.ang = lerpAng(p.ang, mx > 0 ? 0 : Math.PI, 4 * dt);
    } else if (mx) p.ang = lerpAng(p.ang, mx > 0 ? 0 : Math.PI, 4 * dt);
    const inp = { mx, jet, fire, swap: !!ai.doSwap, nade: !!(ai.doNade && tgt), reload: false, pick: false };
    ai.doSwap = false; ai.doNade = false;
    return inp;
  }

  // ---------- network snapshot ----------
  snapshot(forId, full) {
    const r = Math.round, WI = (k) => WEAPON_KEYS.indexOf(k);
    const s = { t: 's', gid: this.gid, gt: Math.round(this.time * 10) / 10, ph: this.phase, tl: Math.max(0, r(this.left)), ts: [this.ts.r, this.ts.b], cfg: this.cfg, you: forId };
    s.p = [];
    for (const p of this.players.values()) s.p.push([p.id, r(p.x), r(p.y), r(p.vx), r(p.vy), +p.ang.toFixed(2), p.jet ? 1 : 0, Math.ceil(p.hp), p.dead ? 1 : 0, p.slot, WI(p.inv[0]), WI(p.inv[1]), p.prot > 0 ? 1 : 0, p.spawnN, p.nades, p.cr ? 1 : 0, Math.ceil(p.shield || 0), p.face || 1, p.gas || 0, p.mines || 0]);
    if (full) s.info = [...this.players.values()].map(p => [p.id, p.name, p.costume, p.color, p.team, p.bot ? 1 : 0, p.k, p.d, p.cap, p.elim ? 1 : 0, p.dead ? Math.ceil(p.respawnT) : 0]);
    s.pr = this.projs.map(q => [q.id, q.type, r(q.x), r(q.y), r(q.vx), r(q.vy), q.type === 4 ? (q.stuck && q.arm <= 0 ? 2 : q.stuck ? 1 : 0) : 0, q.team || '']);
    s.cl = this.clouds.map(c => [r(c.x), r(c.y), c.r, +c.t.toFixed(1)]);
    s.pu = this.pickups.map(k => [k.id, k.x, k.y, k.kind === 'hp' ? -1 : k.kind === 'sh' ? -2 : k.kind === 'gas' ? -3 : k.kind === 'mine' ? -4 : WI(k.w), k.active ? 1 : 0]);
    if (this.flags) s.fl = ['r', 'b'].map(t => { const f = this.flags[t]; return [r(f.x), r(f.y), f.home ? 1 : 0, f.carrier]; });
    s.ev = this.events;
    if (this.result) s.res = this.result;
    if (this.cfg.mode === 'waves') s.wv = [this.wave, [...this.players.values()].filter(p => p.bot && !p.elim).length, Math.max(0, Math.ceil(this.waveT))];
    return s;
  }
}

if (typeof module !== 'undefined') module.exports = { Game, stepBody, fireLogic, makeBullets, stepBullets, hasLOS, muzzle, overlapsSolid };
