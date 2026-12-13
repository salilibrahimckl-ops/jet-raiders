// Jet Raiders — app: menus, input, game loop, host/client glue
'use strict';
const $ = (s) => document.querySelector(s);
const now = () => performance.now() / 1000;

const S = {
  prof: Object.assign({ name: 'Raider' + ((Math.random() * 900 + 100) | 0), costume: 0, color: SUIT_COLORS[0] }, JSON.parse(localStorage.getItem('jr_prof') || '{}')),
  cfg: Object.assign({ mode: 'ffa', map: 'canyon', time: 5, limit: 20, lives: 3, bots: 4, skill: 0, speed: 0.7, move: 'classic' }, JSON.parse(localStorage.getItem('jr_cfg') || '{}'), localStorage.getItem('jr_mig2') ? {} : { skill: 0, speed: 0.7 }),
  net: localStorage.getItem('jr_net') || 'p2p',
  role: null,          // 'local' | 'host' | 'client'
  game: null, myId: 1, roster: new Map(), code: '',
  phase: 'menu', paused: false, setupFor: 'local',
  feed: [], toast: '', toastT: 0, toastCol: '',
  // client side
  me: null, buf: [], info: new Map(), cBullets: [], cmap: null, gid: 0, off: null, offs: [], lastSnap: null, shots: [], pickN: 0, sendT: 0, joined: false,
  lobbyRo: [], helloTimer: 0, deathAt: 0, killer: 0, view: null, tickN: 0,
};
S.prof.costume = fixCostume(S.prof.costume);
const SET_DEF = { aimTurn: 3, aimLine: false, aimSmooth: 0, fireVib: true, stick: 'M', stickType: 'float', fireMode: 'auto', fireAt: 0.5, aimAssist: 1, lefty: false, btnAlpha: 0.5, vib: true,
  quality: 'auto', zoom: 'normal', shake: true, fps: false, names: true, weather: true, dmg: true, vol: 0.8, music: 0.45, sfx: 0.9, amb: 0.6, snd: true, ping: true };
const SET = Object.assign({}, SET_DEF, JSON.parse(localStorage.getItem('jr_set') || '{}'));
if (!localStorage.getItem('jr_mig3')) { SET.aimTurn = 3; SET.aimSmooth = 0; try { localStorage.setItem('jr_mig3', '1'); localStorage.setItem('jr_set', JSON.stringify(SET)); } catch (e) {} }
if (localStorage.getItem('jr_snd') === '0') SET.snd = false;
function applySettings() {
  SND.on = SET.snd; sndVolumes();
  R.lowFx = SET.quality === 'low';
  R.dprCap = { low: 1, medium: 1.5, high: 2, ultra: 3, auto: 2 }[SET.quality] || 2;
  Object.assign(R.opt, { names: SET.names, shake: SET.shake, weather: SET.weather, dmg: SET.dmg, zoom: { near: 1.25, normal: 1, far: 0.8 }[SET.zoom] || 1,
    stickScale: { S: 0.82, M: 1, L: 1.22 }[SET.stick] || 1, lefty: SET.lefty, btnAlpha: SET.btnAlpha, fireMode: SET.fireMode, fireAt: SET.fireAt });
  if (R.cv) resizeRender();
}
function saveSettings() { localStorage.setItem('jr_set', JSON.stringify(SET)); applySettings(); }

// ---------------- screens ----------------
function show(id) {
  document.querySelectorAll('.screen').forEach(e => e.classList.toggle('on', e.id === id));
  document.body.classList.toggle('ingame', id === 'none');
}
function status(el, txt, err) { const e = $(el); e.textContent = txt || ''; e.classList.toggle('err', !!err); }

function buildMenus() {
  // costumes & colours
  const sw = $('#swatches'); sw.innerHTML = '';
  SUIT_COLORS.forEach(c => { const b = document.createElement('button'); b.className = 'sw'; b.style.background = c; b.onclick = () => { S.prof.color = c; markSw(); }; sw.appendChild(b); });
  // modes
  const ICON = {
    ffa: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="10"/><circle cx="16" cy="16" r="3"/><path d="M16 2v7M16 23v7M2 16h7M23 16h7"/></svg>',
    surv: '<svg viewBox="0 0 32 32"><path d="M16 4l10 4v8c0 7-5 11-10 13C11 27 6 23 6 16V8z"/><path d="M16 11v10M11 16h10"/></svg>',
    tdm: '<svg viewBox="0 0 32 32"><circle cx="10" cy="12" r="4"/><circle cx="22" cy="12" r="4"/><path d="M3 27c0-5 3-8 7-8s7 3 7 8M15 27c0-5 3-8 7-8s7 3 7 8"/></svg>',
    tsurv: '<svg viewBox="0 0 32 32"><path d="M16 3l11 4v8c0 8-5 12-11 14C10 27 5 23 5 15V7z"/><circle cx="12" cy="14" r="2.5"/><circle cx="20" cy="14" r="2.5"/><path d="M8 23c1-3 2-4 4-4s3 1 4 4M16 23c1-3 2-4 4-4s3 1 4 4"/></svg>',
    ctf: '<svg viewBox="0 0 32 32"><path d="M8 29V3"/><path d="M8 4h16l-4 6 4 6H8"/></svg>',
    waves: '<svg viewBox="0 0 32 32"><path d="M3 22c4-6 8-6 12 0s8 6 14 0"/><path d="M3 14c4-6 8-6 12 0s8 6 14 0"/><circle cx="16" cy="6" r="2"/></svg>',
  };
  const mb = $('#modes'); mb.innerHTML = '';
  for (const k in MODES) { const b = document.createElement('button'); b.className = 'mcard'; b.dataset.k = k; b.innerHTML = ICON[k] + '<b>' + MODES[k].name.toUpperCase() + '</b>'; b.onclick = () => { S.cfg.mode = k; if (k === 'ctf' && S.cfg.limit > 7) S.cfg.limit = 3; if (k !== 'ctf' && S.cfg.limit < 10) S.cfg.limit = 20; refreshSetup(); }; mb.appendChild(b); }
  const mp = $('#maps'); mp.innerHTML = '';
  for (const m of MAPS) {
    const b = document.createElement('button'); b.className = 'mthumb'; b.dataset.k = m.id;
    b.style.backgroundImage = 'url(' + mapThumb(m) + ')';
    b.innerHTML = '<span>' + m.name + '</span>' + (m.grav < 1 ? '<i>LOW GRAVITY</i>' : m.indoor ? '<i>UNDERGROUND</i>' : m.bg && m.bg.length ? '<i>BUILDINGS</i>' : '');
    b.onclick = () => { S.cfg.map = m.id; refreshSetup(); }; mp.appendChild(b);
  }
}
function markSw() { document.querySelectorAll('#swatches .sw').forEach((b, i) => b.classList.toggle('on', SUIT_COLORS[i] === S.prof.color)); renderCustom(); }
const CTABS = [['hat', 'Head', 0], ['face', 'Face', 1], ['body', 'Outfit', 2], ['pack', 'Jetpack', 3], ['skin', 'Skin', 4], ['colour', 'Colours', 5]];
let ctab = 'hat';
function renderCustom() {
  const tabs = $('#ctabs'); if (!tabs) return;
  tabs.innerHTML = CTABS.map(t => '<button class="seg' + (t[0] === ctab ? ' on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>').join('');
  tabs.querySelectorAll('button').forEach(b => b.onclick = () => { ctab = b.dataset.t; renderCustom(); });
  const box = $('#copts'), c = S.prof.costume; let html = '';
  $('#swwrap').style.display = ctab === 'colour' ? '' : 'none';
  if (ctab === 'skin') html = SKINS.map((col, i) => '<button class="sw' + (c[4] === i ? ' on' : '') + '" data-i="' + i + '" style="background:' + col + '"></button>').join('');
  else if (ctab === 'colour') html = '<div class="lbl">Accent colour</div>' + ACCENTS.map((col, i) => '<button class="sw' + (c[5] === i ? ' on' : '') + '" data-i="' + i + '" style="background:' + col + '"></button>').join('');
  else { const idx = CTABS.find(t => t[0] === ctab)[2]; html = PARTS[ctab].map((n, i) => '<button class="chip' + (c[idx] === i ? ' on' : '') + '" data-i="' + i + '">' + n + '</button>').join(''); }
  box.innerHTML = html;
  box.querySelectorAll('button').forEach(b => b.onclick = () => { const idx = CTABS.find(t => t[0] === ctab)[2]; S.prof.costume[idx] = +b.dataset.i; renderCustom(); });
  $('#cname').textContent = PARTS.hat[c[0]] + ' · ' + PARTS.body[c[2]] + ' · ' + PARTS.pack[c[3]];
}

// ---- settings UI (built from a schema)
const SCHEMA = {
  Controls: [
    ['stick', 'Joystick size', [['S', 'Small'], ['M', 'Medium'], ['L', 'Large']]],
    ['stickType', 'Joystick position', [['float', 'Follows thumb'], ['fixed', 'Fixed']]],
    ['fireMode', 'Shooting', [['auto', 'Push aim stick'], ['button', 'Fire button']]],
    ['fireAt', 'Shoot when aim stick is pushed', 'range', 0.25, 0.9, 0.05, v => Math.round(v * 100) + '%'],
    ['aimTurn', 'Aim turning speed (lower = finer control)', [[3, 'Instant'], [2, 'Fast'], [1, 'Medium'], [0, 'Precise']]],
    ['aimSmooth', 'Aim smoothing (steadier aim)', [[0, 'Off'], [1, 'Light'], [2, 'Strong']]],
    ['aimAssist', 'Aim assist', [[0, 'Off'], [1, 'Light'], [2, 'Strong']]],
    ['lefty', 'Left-handed (swap sticks)', 'toggle'],
    ['btnAlpha', 'Button visibility', 'range', 0.15, 1, 0.05, v => Math.round(v * 100) + '%'],
    ['vib', 'Vibrate when hit', 'toggle'],
    ['fireVib', 'Light vibration when firing', 'toggle'],
  ],
  Graphics: [
    ['quality', 'Quality', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']]],
    ['zoom', 'Camera', [['near', 'Close'], ['normal', 'Normal'], ['far', 'Wide']]],
    ['shake', 'Screen shake', 'toggle'], ['weather', 'Weather (snow, rain)', 'toggle'], ['names', 'Player names', 'toggle'], ['dmg', 'Damage numbers', 'toggle'], ['fps', 'Show FPS', 'toggle'],
  ],
  Sound: [['snd', 'Sound', 'toggle'], ['vol', 'Master volume', 'range', 0, 1, 0.05, v => Math.round(v * 100) + '%'], ['music', 'Music', 'range', 0, 1, 0.05, v => Math.round(v * 100) + '%'], ['sfx', 'Effects (guns, explosions)', 'range', 0, 1, 0.05, v => Math.round(v * 100) + '%'], ['amb', 'Background sounds (wind, birds, rain)', 'range', 0, 1, 0.05, v => Math.round(v * 100) + '%']],
  Online: [['ping', 'Show ping', 'toggle'], ['relay', 'Cloud server address', 'text']],
};
let stab = 'Controls';
function renderSettings() {
  $('#stabs').innerHTML = Object.keys(SCHEMA).map(k => '<button class="seg' + (k === stab ? ' on' : '') + '" data-t="' + k + '">' + k + '</button>').join('');
  $('#stabs').querySelectorAll('button').forEach(b => b.onclick = () => { stab = b.dataset.t; renderSettings(); });
  const box = $('#sbody'); box.innerHTML = '';
  for (const it of SCHEMA[stab]) {
    const [key, label, kind] = it, row = document.createElement('div'); row.className = 'srow';
    if (key === 'relay') {
      row.innerHTML = '<label class="f">' + label + '<input type="text" id="relay" placeholder="e.g. jet-raiders.onrender.com" autocomplete="off" autocapitalize="off"></label><p class="small-note">Only for “Cloud server” matches.</p>';
      box.appendChild(row); const inp = row.querySelector('input'); inp.value = localStorage.getItem('jr_relay') || ''; inp.onchange = () => localStorage.setItem('jr_relay', inp.value.trim()); continue;
    }
    if (Array.isArray(kind)) {
      row.innerHTML = '<div class="lbl">' + label + '</div><div class="segs">' + kind.map(([v, n]) => '<button class="seg' + (SET[key] === v ? ' on' : '') + '" data-v="' + v + '">' + n + '</button>').join('') + '</div>';
      row.querySelectorAll('button').forEach(b => b.onclick = () => { const v = kind.find(k => String(k[0]) === b.dataset.v)[0]; SET[key] = v; saveSettings(); renderSettings(); });
    } else if (kind === 'toggle') {
      row.innerHTML = '<label class="chk"><input type="checkbox"' + (SET[key] ? ' checked' : '') + '> ' + label + '</label>';
      row.querySelector('input').onchange = (e) => { SET[key] = e.target.checked; saveSettings(); };
    } else if (kind === 'range') {
      const [, , , mn, mx, st, fmt] = it;
      row.innerHTML = '<div class="lbl">' + label + ' <b>' + fmt(SET[key]) + '</b></div><input type="range" min="' + mn + '" max="' + mx + '" step="' + st + '" value="' + SET[key] + '">';
      const r = row.querySelector('input'), lb = row.querySelector('b'); r.oninput = () => { SET[key] = +r.value; lb.textContent = fmt(SET[key]); saveSettings(); };
    }
    box.appendChild(row);
  }
}
function saveProf() { S.prof.name = ($('#pname').value || 'Raider').slice(0, 14); localStorage.setItem('jr_prof', JSON.stringify(S.prof)); }

function opt(sel, vals, cur, fmt) { const e = $(sel); e.innerHTML = vals.map(v => '<option value="' + v + '"' + (v == cur ? ' selected' : '') + '>' + fmt(v) + '</option>').join(''); }
function refreshSetup() {
  const c = S.cfg, M = MODES[c.mode];
  document.querySelectorAll('#modes .mcard').forEach(b => b.classList.toggle('on', b.dataset.k === c.mode));
  document.querySelectorAll('#maps .mthumb').forEach(b => b.classList.toggle('on', b.dataset.k === c.map));
  $('#modedesc').textContent = M.desc;
  opt('#o_time', [3, 5, 8, 10, 15], c.time, v => v + ' min');
  const lims = c.mode === 'ctf' ? [1, 3, 5, 7] : [10, 20, 30, 50, 100];
  if (lims.indexOf(+c.limit) < 0) c.limit = lims[1];
  opt('#o_limit', lims, c.limit, v => v + (c.mode === 'ctf' ? ' captures' : ' kills'));
  $('#r_limit').style.display = M.lives ? 'none' : '';
  $('#r_lives').style.display = M.lives ? '' : 'none';
  opt('#o_lives', [1, 2, 3, 5, 10], c.lives, v => v + (v == 1 ? ' life' : ' lives'));
  opt('#o_bots', [0, 1, 2, 3, 4, 5, 6, 7, 9, 11], c.bots, v => v ? v + ' bots' : 'No bots');
  opt('#o_skill', [0, 1, 2], c.skill, v => ['Easy', 'Normal', 'Hard'][v]);
  try { localStorage.setItem('jr_mig2', '1'); } catch (e) {}
  opt('#o_move', ['classic', 'smooth'], c.move || 'classic', v => v === 'classic' ? 'Classic (quick boots, hover)' : 'Smooth (slow, heavy inertia)');
  opt('#o_speed', [0.5, 0.6, 0.7, 0.8, 0.9, 1], c.speed || 0.7, v => ({ 0.5: 'Very slow', 0.6: 'Slow', 0.7: 'Relaxed', 0.8: 'Moderate', 0.9: 'Normal', 1: 'Fast' })[v]);
  $('#r_net').style.display = S.setupFor === 'host' ? '' : 'none';
  document.querySelectorAll('#netseg .seg').forEach(b => b.classList.toggle('on', b.dataset.k === S.net));
  $('#setupgo').textContent = S.setupFor === 'local' ? 'START ▸' : S.setupFor === 'lobby' ? 'SAVE ▸' : 'CREATE ROOM ▸';
  renderSteppers();
  $('#setuptitle').textContent = S.setupFor === 'local' ? 'Play vs Bots' : 'Online Match Settings';
}
// miniature preview drawn from the real map
const THUMBS = {};
function mapThumb(m) {
  if (THUMBS[m.id]) return THUMBS[m.id];
  const T = THEMES[m.theme], W = 320, H = 180, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H); T.sky.forEach((col, i) => gr.addColorStop(i / (T.sky.length - 1), col)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (T.stars) { g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) g.fillRect((i * 73) % W, (i * 37) % (H * 0.6), 1, 1); }
  if (T.sun) { g.fillStyle = T.sun[0]; g.beginPath(); g.arc(W * T.sun[1], H * T.sun[2], 14, 0, 7); g.fill(); }
  if (T.layers[0]) { g.fillStyle = T.layers[0][1]; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 16) g.lineTo(x, H * 0.55 - Math.abs(Math.sin(x * 0.03 + m.W)) * 40); g.lineTo(W, H); g.fill(); }
  const sc = Math.min(W / m.W, H / (m.floor + 60)), ox = (W - m.W * sc) / 2, oy = H - (m.floor + 60) * sc;
  g.save(); g.translate(ox, oy); g.scale(sc, sc);
  for (const r of (m.bg || [])) { g.fillStyle = shade(T.plat, 0.45); g.fillRect(r[0], r[1], r[2], r[3]); }
  for (const r of m.solids) { if (r[0] < 0 || r[0] >= m.W) continue; g.fillStyle = T.plat; g.fillRect(r[0], r[1], r[2], r[3]); g.fillStyle = T.top; g.fillRect(r[0], r[1], r[2], 14); }
  g.restore();
  const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  return (THUMBS[m.id] = c.toDataURL('image/jpeg', 0.85));
}
// arrow selectors (‹ value ›) that drive the hidden selects
function renderSteppers() {
  const c = S.cfg, M = MODES[c.mode];
  const W8 = c.mode === 'waves';
  const rows = [['o_time', 'Time limit', !W8], ['o_limit', M.lives ? null : (c.mode === 'ctf' ? 'Flags to win' : 'Kills to win'), !M.lives], ['o_lives', 'Lives', M.lives], ['o_bots', 'Bots', !W8], ['o_skill', 'Bot skill', true], ['o_move', 'Movement', true], ['o_speed', 'Game speed', true]];
  const box = $('#steppers'); box.innerHTML = '';
  for (const [id, label, vis] of rows) {
    if (!vis) continue;
    const sel = $('#' + id), row = document.createElement('div'); row.className = 'srow2';
    const txt = (sel.options[sel.selectedIndex] || {}).text || '';
    row.innerHTML = '<span class="k">' + label + '</span><div class="stepper"><button>‹</button><div class="v">' + esc(txt.replace(/\s*\(.*\)/, '')) + '</div><button>›</button></div>';
    const [prev, , next] = row.querySelector('.stepper').children;
    const move = (d) => { sel.selectedIndex = (sel.selectedIndex + d + sel.options.length) % sel.options.length; readSetup(); refreshSetup(); };
    prev.onclick = () => move(-1); next.onclick = () => move(1);
    box.appendChild(row);
  }
  const map = MAP_BY_ID[c.map];
  $('#ssum').innerHTML = '<b>' + M.name.toUpperCase() + '</b> · ' + (map ? map.name : '') + (W8 ? ' · ' + c.lives + ' lives · endless waves' : ' · ' + c.time + ' min · ' + c.bots + ' bots · ' + ['Easy', 'Normal', 'Hard'][c.skill]);
}
function readSetup() {
  S.cfg.time = +$('#o_time').value; S.cfg.limit = +$('#o_limit').value; S.cfg.lives = +$('#o_lives').value; S.cfg.bots = +$('#o_bots').value; S.cfg.skill = +$('#o_skill').value; S.cfg.speed = +$('#o_speed').value; S.cfg.move = $('#o_move').value;
  localStorage.setItem('jr_cfg', JSON.stringify(S.cfg)); localStorage.setItem('jr_net', S.net);
}

function wireUI() {
  $('#b_bots').onclick = () => { S.setupFor = 'local'; refreshSetup(); show('setup'); };
  $('#b_host').onclick = () => { S.setupFor = 'host'; refreshSetup(); show('setup'); };
  $('#b_join').onclick = () => { $('#jcode').value = ''; status('#jstatus', ''); document.querySelectorAll('#jnet .seg').forEach(b => b.classList.toggle('on', b.dataset.k === S.net)); show('join'); };
  $('#b_custom').onclick = () => { $('#pname').value = S.prof.name; markSw(); show('custom'); };
  $('#b_settings').onclick = () => { renderSettings(); show('settings'); };
  $('#c_rand').onclick = () => { S.prof.costume = randomCostume(); S.prof.color = SUIT_COLORS[(Math.random() * SUIT_COLORS.length) | 0]; markSw(); };
  document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { if (S.setupFor === 'lobby' && b.closest('#setup')) { show('lobby'); return; } show('menu'); });
  $('#c_save').onclick = () => { saveProf(); $('#mname').textContent = S.prof.name; show('menu'); };
  $('#s_save').onclick = () => { const r = $('#relay'); if (r) localStorage.setItem('jr_relay', r.value.trim()); saveSettings(); show('menu'); };
  $('#s_reset').onclick = () => { Object.assign(SET, SET_DEF); saveSettings(); renderSettings(); };
  document.querySelectorAll('#netseg .seg').forEach(b => b.onclick = () => { S.net = b.dataset.k; refreshSetup(); });
  document.querySelectorAll('#jnet .seg').forEach(b => b.onclick = () => { S.net = b.dataset.k; document.querySelectorAll('#jnet .seg').forEach(x => x.classList.toggle('on', x === b)); });
  $('#setupgo').onclick = () => {
    readSetup();
    if (S.setupFor === 'local') startLocal();
    else if (S.setupFor === 'lobby') { show('lobby'); renderLobby(); }
    else startHosting();
  };
  $('#jgo').onclick = joinRoom;
  $('#lstart').onclick = () => hostStartMatch();
  $('#ledit').onclick = () => { S.setupFor = 'lobby'; refreshSetup(); show('setup'); };
  $('#lleave').onclick = leaveToMenu;
  $('#lteam').onclick = () => { if (S.role === 'client') Net.send({ t: 'team' }); else { const r = S.roster.get(S.myId); if (r) r.team = r.team === 'r' ? 'b' : 'r'; renderLobby(); } };
  $('#lcopy').onclick = () => { try { navigator.clipboard.writeText(S.code); status('#lstatus', 'Code copied — send it to your friends'); } catch (e) {} };
  $('#p_resume').onclick = () => { S.paused = false; show('none'); };
  $('#p_leave').onclick = leaveToMenu;
  $('#e_again').onclick = () => { if (S.role === 'local') startLocal(); else if (S.role === 'host') hostStartMatch(); };
  $('#e_lobby').onclick = () => { if (S.role === 'host') { S.game = null; S.phase = 'lobby'; show('lobby'); renderLobby(); } };
  $('#e_menu').onclick = leaveToMenu;
  $('#board').onclick = () => { $('#board').classList.remove('on'); };
  $('#b_train').onclick = startTraining;
  $('#b_miss').onclick = () => { renderMissions(); show('missions'); };
  $('#qchat').innerHTML = QCHAT.map((q, i) => '<button data-i="' + i + '">' + q + '</button>').join('');
  $('#qchat').querySelectorAll('button').forEach(b => b.onclick = (ev) => { ev.stopPropagation(); sendQuick(+b.dataset.i); });
  $('#b_update').onclick = () => { if (UPD.latest) showUpdate(); else { show('update'); $('#utext').textContent = 'Checks GitHub for a newer version of Jet Raiders.'; checkUpdate(true); } };
  $('#u_go').onclick = () => { if (UPD.latest) doUpdate(); else checkUpdate(true); };
}

// ---------------- local / host ----------------
const CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newCode() { let s = ''; for (let i = 0; i < 4; i++) s += CODE_CH[(Math.random() * CODE_CH.length) | 0]; return s; }

function makeGame(humans) {
  const c = Object.assign({}, S.cfg), M = MODES[c.mode], g = new Game(c);
  const teamCount = { r: 0, b: 0 };
  const list = [...humans];
  for (const h of list) {
    let team = '';
    if (c.mode === 'waves') team = 'r';
    else if (M.teams) { team = h.team && (teamCount[h.team] <= teamCount[h.team === 'r' ? 'b' : 'r']) ? h.team : (teamCount.r <= teamCount.b ? 'r' : 'b'); teamCount[team]++; }
    g.addPlayer(h.id, { name: h.name, costume: h.costume, color: h.color, team });
  }
  const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
  for (let i = 0; i < (c.mode === 'waves' ? 0 : Math.min(c.bots, 12 - list.length)); i++) {
    let team = ''; if (M.teams) { team = teamCount.r <= teamCount.b ? 'r' : 'b'; teamCount[team]++; }
    g.addPlayer(100 + i, { name: names[i % names.length], costume: randomCostume(), color: SUIT_COLORS[(Math.random() * SUIT_COLORS.length) | 0], team, bot: true, skill: c.skill });
  }
  g.onEvent = (e) => handleEvent(e, true);
  g.onFx = (t, x, y) => fxImpact(x, y, t);
  return g;
}

function resetLocalFx() { S.endShown = false; S.xpMsg = ''; R.parts.length = 0; S.feed = []; S.toast = ''; S.cBullets = []; S.paused = false; }

function startLocal() {
  Net.close(); S.role = 'local'; S.myId = 1; resetLocalFx();
  S.game = makeGame([{ id: 1, name: S.prof.name, costume: S.prof.costume, color: S.prof.color, team: '' }]);
  S.phase = 'play'; show('none');
}

function startHosting() {
  S.role = 'host'; S.myId = 1; S.roster = new Map(); S.game = null; S.phase = 'lobby';
  S.roster.set(1, { id: 1, name: S.prof.name, costume: S.prof.costume, color: S.prof.color, team: 'r' });
  show('lobby'); status('#lstatus', S.net === 'p2p' ? 'Creating room…' : 'Connecting to cloud server… (a sleeping free server can take up to a minute)');
  $('#lcode').textContent = '····';
  Net.onJoin = (cid) => {};
  Net.onLeave = (cid) => { const r = S.roster.get(cid); S.roster.delete(cid); if (S.game) S.game.removePlayer(cid); if (r) pushFeed(r.name + ' left'); renderLobby(); };
  Net.onMsg = hostOnMsg;
  Net.onClose = (why) => { if (S.role === 'host') { alertMsg(why || 'Connection lost'); leaveToMenu(); } };
  const attempt = (n) => {
    const code = newCode();
    Net.host(S.net, code).then(() => { S.code = code; $('#lcode').textContent = code; status('#lstatus', 'Room ready. Share the code with friends.'); renderLobby(); })
      .catch(e => { if (e.message === 'code-taken' && n < 4) attempt(n + 1); else { status('#lstatus', e.message, true); } });
  };
  attempt(0);
  renderLobby();
}

function hostOnMsg(cid, m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'hello') {
    let r = S.roster.get(cid);
    if (!r) {
      const cnt = { r: 0, b: 0 }; for (const x of S.roster.values()) if (x.team) cnt[x.team]++;
      r = { id: cid, team: cnt.r <= cnt.b ? 'r' : 'b' }; S.roster.set(cid, r);
      r.name = String(m.name || 'Raider').slice(0, 14); r.costume = fixCostume(m.costume); r.color = SUIT_COLORS.indexOf(m.color) >= 0 ? m.color : SUIT_COLORS[0];
      pushFeed(r.name + ' joined');
      if (S.game && S.game.phase === 'play' && !S.game.players.has(cid)) {
        const M = S.game.mode; let team = '';
        if (S.game.cfg.mode === 'waves') team = 'r';
        else if (M.teams) { const c = { r: 0, b: 0 }; for (const p of S.game.players.values()) c[p.team]++; team = c.r <= c.b ? 'r' : 'b'; }
        S.game.addPlayer(cid, { name: r.name, costume: r.costume, color: r.color, team });
      }
      renderLobby();
    }
  } else if (m.t === 'in') { if (S.game) S.game.onInput(S.game.players.get(cid), m); }
  else if (m.t === 'pi') Net.sendTo(cid, { t: 'po', c: m.c });
  else if (m.t === 'qc' && S.game && (m.i | 0) >= 0 && (m.i | 0) < QCHAT.length) { const r = S.roster.get(cid); if (!r || now() - (r.lastQc || 0) > 2) { if (r) r.lastQc = now(); S.game.emit({ k: 'qc', id: cid, q: m.i | 0 }); } }
  else if (m.t === 'team') { const r = S.roster.get(cid); if (r && !S.game) { r.team = r.team === 'r' ? 'b' : 'r'; renderLobby(); } }
  else if (m.t === 'bye') { Net.kick(cid); Net.onLeave(cid); }
}

function hostStartMatch() {
  if (S.role !== 'host') return;
  resetLocalFx();
  S.game = makeGame([...S.roster.values()]);
  S.phase = 'play'; show('none');
}

function hostSend() {
  if (S.role !== 'host') return;
  S.tickN++;
  const g = S.game, tm = +now().toFixed(3);
  if (!g) {
    if (S.tickN % 10) return;
    const ro = [...S.roster.values()].map(r => [r.id, r.name, r.costume, r.color, r.team]);
    for (const cid of Net.conns.keys()) Net.sendTo(cid, { t: 's', ph: 'lobby', you: cid, cfg: S.cfg, ro, code: S.code, tm });
    return;
  }
  if (S.tickN % 3) return;
  const full = (S.tickN % 15) === 0;
  for (const cid of Net.conns.keys()) {
    const s = g.snapshot(cid, full || !S.roster.get(cid)?.gotInfo); s.tm = tm;
    const r = S.roster.get(cid); if (r) r.gotInfo = true;
    Net.sendTo(cid, s);
  }
}

// ---------------- client ----------------
function joinRoom() {
  const code = $('#jcode').value.trim().toUpperCase();
  if (code.length < 4) { status('#jstatus', 'Enter the 4-letter room code', true); return; }
  localStorage.setItem('jr_net', S.net);
  status('#jstatus', S.net === 'p2p' ? 'Connecting to ' + code + '…' : 'Connecting via cloud server… (may take up to a minute if it was asleep)');
  $('#jgo').disabled = true;
  S.role = 'client'; S.code = code; S.joined = false; S.gid = 0; S.buf = []; S.info = new Map(); S.offs = [];
  Net.onMsg = (cid, m) => clientOnMsg(m);
  Net.onClose = (why) => { if (S.role === 'client') { alertMsg(why || 'Disconnected'); leaveToMenu(); } };
  Net.join(S.net, code).then(() => {
    status('#jstatus', 'Connected! Waiting for host…');
    const hello = () => Net.send({ t: 'hello', name: S.prof.name, costume: S.prof.costume, color: S.prof.color });
    hello(); clearInterval(S.helloTimer); S.helloTimer = setInterval(() => { if (!S.joined) hello(); else clearInterval(S.helloTimer); }, 500);
  }).catch(e => { status('#jstatus', e.message, true); S.role = null; }).finally(() => { $('#jgo').disabled = false; });
}

function newBody(id) {
  return { id, x: 0, y: -999, vx: 0, vy: 0, ang: 0, face: 1, onGround: false, jet: false, fuel: 100, hp: 100, dead: true, inv: ['pistol', 'mp', 'fists'], slot: 0, ammo: [12, 32, 1], cool: 0, reloadT: 0, nades: 3, nadeCool: 0, shotN: 0, spawnN: -1, walk: 0, prot: 0, shield: 0 };
}

function clientOnMsg(m) {
  if (m && m.t === 'po') { const rtt = (now() - m.c) * 1000; S.ping = Math.round(S.ping == null ? rtt : S.ping * 0.7 + rtt * 0.3); return; }
  if (!m || m.t !== 's') return;
  const t = now();
  if (!S.joined) { S.joined = true; S.myId = m.you; }
  S.cfg = m.cfg || S.cfg;
  if (m.ph === 'lobby') {
    S.lobbyRo = m.ro || []; S.phase = 'lobby'; S.gid = 0;
    if (!$('#lobby').classList.contains('on')) { show('lobby'); }
    $('#lcode').textContent = m.code || S.code; renderLobby(); return;
  }
  if (m.gid !== S.gid) { // new match
    S.gid = m.gid; S.cmap = terrain(MAP_BY_ID[m.cfg.map]); S.buf = []; S.offs = []; S.me = newBody(S.myId); S.shots = []; S.pickN = 0; resetLocalFx(); S.lastEv = 0;
  }
  // clock offset (min over recent)
  const off = t - m.tm; S.offs.push([t, off]); while (S.offs.length && t - S.offs[0][0] > 3) S.offs.shift();
  S.off = Math.min(...S.offs.map(o => o[1]));
  m.pm = new Map(m.p.map(e => [e[0], e])); m.qm = new Map(m.pr.map(e => [e[0], e]));
  if (!S.buf.length || m.tm > S.buf[S.buf.length - 1].tm) S.buf.push(m);
  while (S.buf.length > 40) S.buf.shift();
  S.lastSnap = m;
  if (m.info) for (const i of m.info) S.info.set(i[0], { name: i[1], costume: i[2], color: i[3], team: i[4], bot: i[5], k: i[6], d: i[7], cap: i[8], elim: i[9], rs: i[10] });
  // events
  for (const e of m.ev) if (e.i > (S.lastEv || 0)) { S.lastEv = e.i; handleEvent(e, false); }
  // my state
  const me = S.me, pe = m.pm.get(S.myId);
  if (pe) {
    me.hp = pe[7]; me.prot = pe[12]; me.nades = pe[14]; me.shield = pe[16] || 0; me.gas = pe[18] || 0; me.mines = pe[19] || 0;
    if (pe[13] !== me.spawnN) {
      me.spawnN = pe[13]; me.x = pe[1]; me.y = pe[2]; me.vx = 0; me.vy = 0; me.dead = !!pe[8];
      me.inv = [WEAPON_KEYS[pe[10]], WEAPON_KEYS[pe[11]], 'fists']; me.slot = pe[9]; me.ammo = [WEAPONS[me.inv[0]].mag, WEAPONS[me.inv[1]].mag, 1]; me.res = me.inv.map(k => WEAPONS[k].res); me.fuel = 100; me.reloadT = 0; me.cool = 0.3;
    } else {
      if (pe[8] && !me.dead) { me.dead = true; S.deathAt = t; }
      for (let i = 0; i < 2; i++) { const k = WEAPON_KEYS[pe[10 + i]]; if (k !== me.inv[i] && !(k === 'pistol' && me.inv[i] !== 'pistol' && me.ammo[i] <= 0)) { me.inv[i] = k; me.ammo[i] = WEAPONS[k].mag; if (!me.res) me.res = me.inv.map(q => WEAPONS[q].res); me.res[i] = WEAPONS[k].res; me.slot = pe[9]; me.reloadT = 0; } }
    }
  }
  if (m.ph === 'play' && S.phase !== 'play') { S.phase = 'play'; show('none'); }
  if (m.ph === 'end' && S.phase !== 'end') { S.phase = 'end'; showEnd(m.res); }
}

function interpView(rt) {
  const B = S.buf; if (!B.length) return null;
  let a = B[B.length - 1], b = a;
  for (let i = B.length - 1; i >= 0; i--) if (B[i].tm <= rt) { a = B[i]; b = B[Math.min(i + 1, B.length - 1)]; break; }
  if (rt < B[0].tm) { a = b = B[0]; }
  const k = b.tm > a.tm ? clamp((rt - a.tm) / (b.tm - a.tm), 0, 1) : 0;
  const players = [];
  for (const e of b.p) {
    if (e[0] === S.myId) continue;
    const o = a.pm.get(e[0]) || e, inf = S.info.get(e[0]) || { name: '?', costume: 0, color: '#888', team: '' };
    const p = { id: e[0], x: lerp(o[1], e[1], k), y: lerp(o[2], e[2], k), vx: e[3], vy: e[4], ang: lerpAng(o[5], e[5], k), jet: !!e[6], hp: e[7], dead: !!e[8], slot: e[9], inv: [WEAPON_KEYS[e[10]], WEAPON_KEYS[e[11]], 'fists'], prot: !!e[12], cr: !!e[15], shield: e[16] || 0,
      name: inf.name, costume: inf.costume, color: inf.color, team: inf.team, onGround: Math.abs(e[4]) < 1 };
    const prev = S.walkMap || (S.walkMap = new Map()); p.walk = (prev.get(p.id) || 0) + Math.abs(p.vx) / 28 / 60; prev.set(p.id, p.walk);
    players.push(p);
  }
  const projs = b.pr.map(e => { const o = a.qm.get(e[0]) || e; return { type: e[1], x: lerp(o[2], e[2], k), y: lerp(o[3], e[3], k), vx: e[4], vy: e[5], st: e[6] || 0, team: e[7] || '' }; });
  return { players, projs };
}

function clientTick(dt, inp) {
  const me = S.me; if (!me || S.phase !== 'play') return;
  if (S.lastSnap && S.lastSnap.gt < 3) inp = { mx: 0, jet: false, fire: false, cr: false, swap: false, nade: false, reload: false, pick: false, ang: inp.ang };
  const sp = (S.cfg && S.cfg.speed) || 0.75;
  if (!me.dead) {
    stepBody(me, inp, dt * sp, S.cmap, S.cfg);
    const sh = fireLogic(me, inp, dt * sp);
    if (sh) {
      S.shots.push(Object.assign({ at: now() }, sh));
      R.flashes.set(me.id, R.t);
      if (sh.w !== 'nade' && !WEAPONS[sh.w].beam && !WEAPONS[sh.w].rocket && !WEAPONS[sh.w].gl && !WEAPONS[sh.w].flame) fxCasing(sh.x, sh.y, sh.a);
      if (sh.w === 'nade') sfxShot('nade');
      else { sfxShot(sh.w); camKick(sh.w, sh.a); if (!WEAPONS[sh.w].rocket && !WEAPONS[sh.w].gl) for (const b of makeBullets(sh, me.id, myTeam(), false)) S.cBullets.push(b); }
    }
    if (inp.pick) S.pickN++;
    if (inp.reload && me.reloadT > 0) sfxReload();
  }
  S.sendT++;
  if (S.sendT % 2 === 0) {
    const t = now(); S.shots = S.shots.filter(s => t - s.at < 0.6);
    if (S.sendT % 60 === 0) Net.send({ t: 'pi', c: now() });
    Net.send({ t: 'in', cr: me.cr ? 1 : 0, x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10, vx: Math.round(me.vx), vy: Math.round(me.vy), a: +me.ang.toFixed(3), f: me.face, j: me.jet ? 1 : 0, sl: me.slot, sn: me.spawnN, fu: Math.round(me.fuel), pk: S.pickN,
      sh: S.shots.map(s => ({ n: s.n, x: s.x, y: s.y, a: s.a, w: s.w, s: s.s })) });
  }
}
function fireBuzz(w) { if (!SET.fireVib || !navigator.vibrate || !IN.touch) return; const W = WEAPONS[w]; if (!W) return; const now2 = performance.now(); if (now2 - (S.lastBuzz || 0) < 70) return; S.lastBuzz = now2; try { navigator.vibrate(W.dmg > 40 || W.rocket || W.gl ? 28 : W.pellets > 1 ? 18 : 8); } catch (e) {} }
function zoomLevels(w) { const m = (WEAPONS[w] || {}).scope || 1; if (m <= 3) return Array.from({ length: m }, (_, i) => i + 1); if (m === 4) return [1, 2, 4]; return [1, 2, Math.round(m * 0.6), m]; }
function curZoom() { const me = mySelf(); if (!me || me.dead) return 1; const lv = zoomLevels(me.inv[me.slot]); if (lv.indexOf(S.zoomLv) < 0) S.zoomLv = 1; return S.zoomLv || 1; }
function cycleZoom() { const me = mySelf(); if (!me) return; const lv = zoomLevels(me.inv[me.slot]); const i = lv.indexOf(curZoom()); S.zoomLv = lv[(i + 1) % lv.length]; sfxCount(false); }
function camKick(w, a) { fireBuzz(w); const W = WEAPONS[w]; if (!W) return; R.kick = Math.min(5, (R.kick || 0) + (W.rocket || W.gl ? 3.5 : W.zoom ? 3 : W.pellets > 1 && !W.flame ? 2.5 : W.flame ? 0.2 : W.dmg > 18 ? 1.2 : 0.6)); R.kickA = a; }
function myTeam() { const i = S.info.get(S.myId); return i ? i.team : ''; }

// ---------------- events / effects ----------------
function nameOf(id) {
  if (S.role === 'client') { const i = S.info.get(id); return i ? i.name : '?'; }
  const p = S.game && S.game.players.get(id); return p ? p.name : (S.roster.get(id)?.name || '?');
}
function teamOf(id) { if (S.role === 'client') return S.info.get(id)?.team || ''; return S.game?.players.get(id)?.team || ''; }
function myPos() { const V = S.view; if (!V) return [0, 0]; const m = V.players.find(p => p.id === S.myId) || V.focus; return m ? [m.x, m.y] : [R.cam.x, R.cam.y]; }
function volAt(x, y) { const d = Math.hypot(x - R.cam.x, y - R.cam.y); return clamp(1.1 - d / 1400, 0, 1); }
function pushFeed(text, mine) { S.feed.unshift({ text, t: 5, mine }); if (S.feed.length > 5) S.feed.pop(); }
function toast(t, col) { S.toast = t; S.toastT = 2.5; S.toastCol = col; }

function handleEvent(e, isHost) {
  const me = S.myId;
  switch (e.k) {
    case 'b': {
      R.flashes.set(e.o, R.t);
      if ((e.o !== me || isHost) && !e.r && !WEAPONS[e.w].beam && !WEAPONS[e.w].flame && Math.abs(e.x - R.cam.x) < 900) fxCasing(e.x, e.y, e.a);
      if (e.o !== me) { sfxShot(e.w, volAt(e.x, e.y) * 0.8); if (!isHost && !e.r) for (const b of makeBullets(e, e.o, teamOf(e.o), false)) S.cBullets.push(b); }
      else if (isHost) { sfxShot(e.w); camKick(e.w, e.a); }
      break;
    }
    case 'ml': sfxHit(true); break;
    case 'pu': R.flashes.set(e.id, R.t); sfxPunch(); break;
    case 'sb': fxSparks(e.x, e.y, 6, '#bfe0ff', 240); sfxClang(volAt(e.x, e.y)); break;
    case 'sx': { const V = S.view, p = V && V.players.find(q => q.id === e.id); if (p) { fxSparks(p.x + PW / 2, p.y + 22, 14, '#cfe6ff', 320); } sfxClang(1); if (e.id === me) toast('Shield broken!', '#8fc4ff'); break; }
    case 'nt': if (e.id !== me) sfxShot('nade', 0.5); else if (isHost) sfxShot('nade'); break;
    case 'x': fxExplosion(e.x, e.y, e.r); sfxBoom(volAt(e.x, e.y)); { const d = Math.hypot(e.x - R.cam.x, e.y - R.cam.y); if (d < 700) R.shake = Math.max(R.shake, 14 * (1 - d / 700)); } break;
    case 'h':
      fxSparks(e.x, e.y + 20, 6, '#ff5a3a', 220);
      if (e.a === me && e.v !== me) { R.hitMark = 0.18; R.hitHs = e.hs; sfxHit(e.hs); if (R.opt.dmg) fxText(e.x, e.y - 6, (e.hs ? '✦' : '') + e.d, e.hs ? '#ff5050' : '#ffe680'); }
      if (e.v === me) { const V = S.view, ap = V && V.players.find(p => p.id === e.a), mp = mySelf(); if (ap && mp && ap.id !== me) { S.dmgDirs = (S.dmgDirs || []).filter(d => d.id !== e.a); S.dmgDirs.push({ id: e.a, a: Math.atan2(ap.y - mp.y, ap.x - mp.x), t: 1.4 }); } }
      if (e.v === me) { sfxHurt(); S.hurtT = 0.35; if (SET.vib && navigator.vibrate) try { navigator.vibrate(25); } catch (x) {} }
      break;
    case 'k': {
      { const vp = S.view && S.view.players.find(p => p.id === e.v); fxGibs(e.x, e.y, vp ? (vp.suit || vp.color) : '#888', e.c); }
      const a = nameOf(e.a), v = nameOf(e.v), w = WEAPONS[e.w] ? WEAPONS[e.w].name : e.w === 'nade' ? 'Grenade' : e.w === 'melee' ? 'Melee' : e.w === 'gas' ? 'Gas' : e.w === 'mine' ? 'Mine' : '';
      pushFeed(e.a === e.v ? v + (e.w === 'fall' ? ' fell off' : ' blew up') : a + ' ▸ ' + w + (e.hs ? ' ✦' : '') + ' ▸ ' + v, e.a === me || e.v === me);
      if (e.v === me) { sfxDie(); S.deathAt = now(); S.killer = e.a; S.streakN = 0; if (S.me) S.me.dead = true; if (SET.vib && navigator.vibrate) try { navigator.vibrate(120); } catch (x) {} }
      if (e.a === me && e.v !== me) {
        missionEvent('kills'); if (e.hs) missionEvent('hs'); if (e.w === 'sniper' || e.w === 'hunter' || e.w === 'dmr') missionEvent('snipe');
        if (['rocket', 'gl', 'nade', 'mine'].indexOf(e.w) >= 0) missionEvent('boom'); if (e.w === 'melee' || e.w === 'fists') missionEvent('melee'); if (WEAPONS[e.w] && WEAPONS[e.w].dual) missionEvent('dual');
        toast((e.hs ? 'HEADSHOT! ' : '') + 'You took down ' + v, '#ffd34a');
        const t = now(); S.streakN = (t - (S.lastKillT || 0) < 4) ? (S.streakN || 1) + 1 : 1; S.lastKillT = t;
        const names = { 2: 'DOUBLE KILL!', 3: 'TRIPLE KILL!', 4: 'MEGA KILL!', 5: 'UNSTOPPABLE!' };
        if (S.streakN >= 2) { S.streak = names[Math.min(5, S.streakN)]; S.streakT = 2; sfxFlag(); }
      }
      break;
    }
    case 'kb': if (!isHost && e.id === me && S.me && !S.me.dead) { S.me.vx += e.vx; S.me.vy += e.vy; } break;
    case 'qc': { const n = nameOf(e.id); pushFeed('💬 ' + n + ': ' + (QCHAT[e.q] || ''), e.id === me); S.bubbles = S.bubbles || new Map(); S.bubbles.set(e.id, { t: 3, txt: QCHAT[e.q] || '' }); sfxPick(); break; }
    case 'pk': if (e.id === me) { missionEvent('pick'); sfxPick(); if (S.role === 'client' && S.me) { const i = S.me.inv.indexOf(e.w); if (i >= 0 && i < 2) { S.me.ammo[i] = WEAPONS[e.w].mag; if (!S.me.res) S.me.res = S.me.inv.map(q => WEAPONS[q].res); S.me.res[i] = WEAPONS[e.w].res; } } } break;
    case 'hp': if (e.id === me) sfxPick(); break;
    case 'gs': sfxGas(volAt(e.x, e.y)); break;
    case 'wv': S.streak = 'WAVE ' + e.n; S.streakT = 2.2; toast(e.c + ' enemies incoming', '#ff9a6a'); sfxCount(true); break;
    case 'wc': toast('Wave ' + e.n + ' cleared! Next wave in 5…', '#8fd07a'); sfxFlag(); break;
    case 'mp': sfxMine(volAt(e.x, e.y)); break;
    case 'f': {
      const tn = TEAM_NAME[e.t], col = TEAM_COL[e.t];
      if (e.e === 'take') toast(nameOf(e.id) + ' took the ' + tn + ' flag!', col);
      else if (e.e === 'cap') { toast(TEAM_NAME[e.t] + ' team captured a flag!', col); sfxFlag(); }
      else if (e.e === 'ret') toast(tn + ' flag returned', col);
      else if (e.e === 'drop') toast(tn + ' flag dropped', col);
      break;
    }
    case 'end': if (isHost) setTimeout(() => showEnd(S.game.result), 900); break;
  }
}

// ---------------- input ----------------
const IN = { touch: 'ontouchstart' in window, keys: {}, mx: 0, my: 0, mdown: false, ls: { active: false, id: -1, ox: 0, oy: 0, dx: 0, dy: 0 }, rs: { active: false, id: -1, ox: 0, oy: 0, dx: 0, dy: 0 }, aim: 0, swap: false, nade: false, reload: false, pick: false, tid: new Map() };

function inRect(x, y, b) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }
function inCirc(x, y, b) { return Math.hypot(x - b.x, y - b.y) <= b.r * 1.15; }

function touchStart(ev) {
  if (!document.body.classList.contains('ingame')) return;
  ev.preventDefault(); IN.touch = true; sndInit();
  const L = hudLayout();
  for (const t of ev.changedTouches) {
    const x = t.clientX, y = t.clientY;
    if (inRect(x, y, L.menu)) { openPause(); continue; }
    if (inRect(x, y, L.board)) { toggleBoard(); continue; }
    if (L.chat && S.role && S.role !== 'local' && inRect(x, y, L.chat)) { $('#qchat').classList.toggle('on'); continue; }
    if (inRect(x, y, L.w0) || inRect(x, y, L.w1)) { const want = inRect(x, y, L.w1) ? 1 : 0; const p = mySelf(); if (p && p.slot === 2) { IN.fists = true; if (want === 1) IN.swap2 = true; } else if (p && p.slot !== want) IN.swap = true; continue; }
    if (inRect(x, y, L.fist)) { IN.fists = true; continue; }
    if (inCirc(x, y, L.zoom)) { cycleZoom(); continue; }
    if (inCirc(x, y, L.ntype)) { IN.ncycle = true; continue; }
    if (inCirc(x, y, L.nade)) { IN.nade = true; continue; }
    if (inCirc(x, y, L.reload)) { IN.reload = true; continue; }
    if (S.canPick && inCirc(x, y, L.pick)) { IN.pick = true; continue; }
    if (SET.fireMode === 'button' && inCirc(x, y, L.fire)) { IN.fireId = t.identifier; IN.fireHeld = true; continue; }
    const leftHalf = x < R.W * 0.45, rightHalf = x > R.W * 0.55;
    let st = null;
    if (SET.lefty) st = rightHalf ? 'ls' : leftHalf ? 'rs' : null; else st = leftHalf ? 'ls' : rightHalf ? 'rs' : null;
    if (!st) continue;
    const s = IN[st], base = st === 'ls' ? L.lstick : L.rstick;
    if (s.active) continue;
    if (SET.stickType === 'fixed' && Math.hypot(x - base.x, y - base.y) > base.r * 1.8) continue;
    s.active = true; s.id = t.identifier; s.dx = 0; s.dy = 0;
    if (SET.stickType === 'fixed') { s.ox = base.x; s.oy = base.y; }
    else { s.ox = clamp(x, base.r * 0.8, R.W - base.r * 0.8); s.oy = clamp(y, R.H * 0.3, R.H - base.r * 0.7); }
    IN.tid.set(t.identifier, st);
    touchMoveOne(t);
  }
}
function touchMoveOne(t) {
  const st = IN.tid.get(t.identifier); if (!st) return;
  const s = IN[st], L = hudLayout(), r = (st === 'ls' ? L.lstick : L.rstick).r;
  let dx = (t.clientX - s.ox) / r, dy = (t.clientY - s.oy) / r; const m = Math.hypot(dx, dy);
  if (m > 1) { dx /= m; dy /= m; }
  s.dx = dx; s.dy = dy;
  if (st === 'rs' && m > 0.2) IN.aimT = Math.atan2(dy, dx);
}
function touchMove(ev) { if (!document.body.classList.contains('ingame')) return; ev.preventDefault(); for (const t of ev.changedTouches) touchMoveOne(t); }
function touchEnd(ev) {
  for (const t of ev.changedTouches) {
    if (t.identifier === IN.fireId) { IN.fireHeld = false; IN.fireId = null; } const st = IN.tid.get(t.identifier); if (st) { const s = IN[st]; s.active = false; s.dx = 0; s.dy = 0; IN.tid.delete(t.identifier); } }
}

function readInput() {
  const k = IN.keys; let mx = 0, jet = false, fire = false;
  if (IN.touch) {
    const l = IN.ls, ax = Math.abs(l.dx);
    if (ax > 0.14) mx = Math.sign(l.dx) * clamp((ax - 0.14) / 0.46, 0, 1);
    if (l.dy < -0.22) jet = clamp((-l.dy - 0.22) / 0.58, 0.25, 1);   // analog thrust: push further = fly harder
    IN.crouch = l.active && l.dy > 0.55 && ax < 0.5;
    const r = IN.rs;
    if (IN.aimT != null) {
      // controlled turning: the aim rotates toward the stick at a limited speed, slowing near the target for fine adjustment
      let d = IN.aimT - IN.aim; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const maxTurn = [5, 9, 16, 99][SET.aimTurn == null ? 3 : SET.aimTurn] * TICK, ease = Math.min(1, 0.25 + Math.abs(d) * 1.2);
      const step = clamp(d, -maxTurn * ease, maxTurn * ease);
      IN.aim = lerpAng(IN.aim, IN.aim + step, [1, 0.6, 0.35][SET.aimSmooth == null ? 0 : SET.aimSmooth]);
    }
    fire = SET.fireMode === 'button' ? !!IN.fireHeld : (r.active && Math.hypot(r.dx, r.dy) > SET.fireAt);
    if (r.active && SET.aimAssist) IN.aim = assistAim(IN.aim, SET.aimAssist === 2 ? 0.16 : 0.08);
  }
  if (k.KeyA || k.ArrowLeft) mx = -1; if (k.KeyD || k.ArrowRight) mx = 1;
  if (k.KeyW || k.Space || k.ArrowUp) jet = true;
  if (k.KeyS || k.ArrowDown || k.ControlLeft) IN.crouch = true; else if (!IN.touch) IN.crouch = false;
  if (!IN.touch) {
    const p = mySelf();
    if (p) { const [sx, sy] = worldToScreen(p.x + PW / 2, p.y + 21); IN.aim = Math.atan2(IN.my - sy, IN.mx - sx); }
    fire = fire || IN.mdown;
  }
  if (IN.swap2) { IN.swap2 = false; S.pendSwap = true; } else if (S.pendSwap) { S.pendSwap = false; IN.swap = true; }
  const inp = { mx, jet, fire, cr: !!IN.crouch, fists: IN.fists, ncycle: IN.ncycle, swap: IN.swap, nade: IN.nade, reload: IN.reload, pick: IN.pick, ang: IN.aim };
  IN.swap = IN.nade = IN.reload = IN.pick = IN.fists = IN.ncycle = false;
  return inp;
}

function assistAim(a, maxA) {
  const V = S.view, me = mySelf(); if (!V || !me || me.dead) return a;
  const cx = me.x + PW / 2, cy = me.y + 21; let best = null, bd = maxA;
  for (const p of V.players) {
    if (p.dead || p.id === S.myId || (V.teams && p.team === myTeamAny())) continue;
    const d = Math.hypot(p.x + PW / 2 - cx, p.y + 22 - cy); if (d > 900) continue;
    const pa = Math.atan2(p.y + 22 - cy, p.x + PW / 2 - cx); let df = pa - a; while (df > Math.PI) df -= 2 * Math.PI; while (df < -Math.PI) df += 2 * Math.PI;
    if (Math.abs(df) < bd) { bd = Math.abs(df); best = df; }
  }
  return best == null ? a : a + best * 0.35;
}
function myTeamAny() { if (S.role === 'client') return myTeam(); const p = S.game && S.game.players.get(S.myId); return p ? p.team : ''; }

function wireInput() {
  const cv = $('#cv');
  cv.addEventListener('touchstart', touchStart, { passive: false });
  cv.addEventListener('touchmove', touchMove, { passive: false });
  cv.addEventListener('touchend', touchEnd); cv.addEventListener('touchcancel', touchEnd);
  cv.addEventListener('mousemove', (e) => { IN.mx = e.clientX; IN.my = e.clientY; if (!e.sourceCapabilities || !e.sourceCapabilities.firesTouchEvents) IN.touch = false; });
  cv.addEventListener('mousedown', (e) => { if (IN.touch) return; sndInit(); const L = hudLayout(); if (inRect(e.clientX, e.clientY, L.menu)) return openPause(); if (inRect(e.clientX, e.clientY, L.fist)) { IN.fists = true; return; } if (inRect(e.clientX, e.clientY, L.board)) return toggleBoard(); if (inRect(e.clientX, e.clientY, L.w0) || inRect(e.clientX, e.clientY, L.w1)) { IN.swap = true; return; } IN.mdown = true; });
  window.addEventListener('mouseup', () => IN.mdown = false);
  cv.addEventListener('wheel', (e) => { IN.swap = true; e.preventDefault(); }, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    IN.keys[e.code] = true; sndInit();
    if (!document.body.classList.contains('ingame')) { if (e.code === 'Escape' && $('#pause').classList.contains('on')) { S.paused = false; show('none'); } return; }
    if (e.code === 'KeyQ' || e.code === 'Digit1' || e.code === 'Digit2') IN.swap = e.code === 'KeyQ' || (mySelf() && mySelf().slot !== (e.code === 'Digit2' ? 1 : 0));
    if (e.code === 'KeyF' || e.code === 'Digit3') IN.fists = true; if (e.code === 'KeyZ') cycleZoom();
    if (e.code === 'KeyT') IN.ncycle = true;
    if (e.code === 'KeyG') IN.nade = true; if (e.code === 'KeyR') IN.reload = true; if (e.code === 'KeyE') IN.pick = true;
    if (e.code === 'Tab') { e.preventDefault(); showBoard(true); }
    if (e.code === 'Escape') openPause();
    if (e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { IN.keys[e.code] = false; if (e.code === 'Tab') showBoard(false); });
  window.addEventListener('blur', () => { IN.keys = {}; IN.mdown = false; });
}

function mySelf() {
  if (S.role === 'client') return S.me;
  return S.game ? S.game.players.get(S.myId) : null;
}

// ---------------- overlays ----------------
function openPause() { if (S.role === 'local') S.paused = true; $('#pausehint').textContent = S.role === 'local' ? 'Game paused' : 'Online match keeps running'; show('pause'); }
function toggleBoard() { showBoard(!$('#board').classList.contains('on')); }
function boardRows() {
  let rows;
  if (S.role === 'client') rows = [...S.info.entries()].map(([id, i]) => ({ id, name: i.name, team: i.team, k: i.k, d: i.d, cap: i.cap, elim: i.elim, bot: i.bot }));
  else rows = S.game ? [...S.game.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team, k: p.k, d: p.d, cap: p.cap, elim: p.elim, bot: p.bot })) : [];
  rows.sort((a, b) => (b.k + b.cap * 3) - (a.k + a.cap * 3) || a.d - b.d);
  return rows;
}
function boardHTML() {
  const c = S.role === 'client' ? S.cfg : S.game?.cfg || S.cfg, M = MODES[c.mode];
  const rows = boardRows();
  const hdr = '<tr><th>Raider</th><th>Kills</th><th>Deaths</th>' + (c.mode === 'ctf' ? '<th>Flags</th>' : '') + (M.lives ? '<th>Lives</th>' : '') + '</tr>';
  return '<table>' + hdr + rows.map(r => '<tr class="' + (r.id === S.myId ? 'me' : '') + '"><td><span class="dot" style="background:' + (M.teams ? TEAM_COL[r.team] : '#ffd34a') + '"></span>' + esc(r.name) + (r.bot ? ' <small>BOT</small>' : '') + '</td><td>' + r.k + '</td><td>' + r.d + '</td>' + (c.mode === 'ctf' ? '<td>' + r.cap + '</td>' : '') + (M.lives ? '<td>' + (r.elim ? '✖' : Math.max(0, c.lives - r.d)) + '</td>' : '') + '</tr>').join('') + '</table>';
}
function showBoard(on) { const b = $('#board'); if (on) { b.querySelector('.inner').innerHTML = '<h3>' + MODES[(S.game?.cfg || S.cfg).mode].name + '</h3>' + boardHTML() + '<p class="hint">Tap anywhere to close</p>'; } b.classList.toggle('on', on); }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function showEnd(res) {
  if (S.phase !== 'end' || !S.endShown) awardXP(res);
  S.phase = 'end';
  $('#e_title').textContent = res ? res.text : 'Match over';
  $('#e_title').style.color = res && res.team ? TEAM_COL[res.team] : '#ffd34a';
  $('#e_table').innerHTML = (S.xpMsg ? '<div class="xpbox">' + S.xpMsg + '</div>' : '') + boardHTML();
  $('#e_again').style.display = S.role === 'client' ? 'none' : '';
  $('#e_lobby').style.display = S.role === 'host' ? '' : 'none';
  $('#e_wait').style.display = S.role === 'client' ? '' : 'none';
  show('end');
}

// ---------------- Boot Camp training ----------------
const TUT = [
  { t: 'MOVE — drag the LEFT stick left or right (A / D)', ok: (p, T) => Math.abs(p.x - T.x0) > 140 },
  { t: 'FLY — push the LEFT stick UP to fire your jetpack (W / Space)', ok: (p, T) => p.y < T.y0 - 110 },
  { t: 'AIM & SHOOT — push the RIGHT stick; push it to the edge to fire', ok: (p, T) => p.shotN - T.s0 >= 6 },
  { t: 'PICK UP — walk to a glowing gun and tap TAKE (E)', ok: (p) => p.inv.slice(0, 2).some(k => k !== 'pistol' && k !== 'mp') },
  { t: 'GRENADE — tap 💣 to throw one (G)', ok: (p, T) => p.nades < T.n0 },
  { t: 'CROUCH — pull the LEFT stick DOWN for steadier aim (S)', ok: (p, T) => (T.cr = p.cr ? (T.cr || 0) + 1 / 60 : 0) > 0.4 },
  { t: 'FINAL TEST — defeat the training bot!', ok: (p) => p.k >= 1, start: () => { const b = S.game.addPlayer(150, { name: 'Training Bot', costume: [9, 0, 7, 0, 1, 9], color: '#9a9a8a', bot: true, skill: 0 }); b.respawnT = 1; } },
];
function startTraining() {
  Net.close(); S.role = 'local'; S.myId = 1; resetLocalFx();
  const keep = S.cfg; S.cfg = Object.assign({}, keep, { mode: 'ffa', map: 'canyon', time: 15, limit: 1, bots: 0, speed: Math.min(keep.speed || 0.7, 0.7) });
  S.game = makeGame([{ id: 1, name: S.prof.name, costume: S.prof.costume, color: S.prof.color, team: '' }]);
  S.game.cfg.limit = 999; S.cfg = keep;
  S.tut = { i: -1 }; S.phase = 'play'; show('none');
}
function tutTick(dt) {
  const T = S.tut; if (!T || !S.game) return null;
  const p = S.game.players.get(S.myId); if (!p || p.dead || S.game.time < 3) return T.i >= 0 ? TUT[T.i] : null;
  if (T.i < 0 || (T.i < TUT.length && TUT[T.i].ok(p, T))) {
    if (T.i >= 0) { sfxPick(); toast('✔ ' + ['Nice moves!', 'Great flying!', 'Good shooting!', 'Weapon acquired!', 'Fire in the hole!', 'Steady!', 'Bot defeated!'][T.i], '#8fd07a'); }
    T.i++;
    if (T.i >= TUT.length) { S.tut = null; try { localStorage.setItem('jr_trained', '1'); } catch (e) {} STATS.xp += 200; localStorage.setItem('jr_stats', JSON.stringify(STATS)); updateRankUI(); missionEvent('train');
      toast('TRAINING COMPLETE! +200 XP', '#e8c36a'); setTimeout(() => { if (S.role === 'local') leaveToMenu(); }, 2500); return null; }
    Object.assign(T, { x0: p.x, y0: p.y, s0: p.shotN, n0: p.nades, cr: 0 });
    if (TUT[T.i].start) TUT[T.i].start();
  }
  return TUT[T.i];
}

// ---------------- daily missions ----------------
const MISSION_POOL = [
  { id: 'kills', t: 'Get {n} kills', n: [10, 15, 25] }, { id: 'hs', t: 'Land {n} headshots', n: [3, 5, 8] }, { id: 'snipe', t: 'Get {n} kills with sniper rifles', n: [2, 4, 6] },
  { id: 'boom', t: 'Get {n} kills with explosives', n: [2, 3, 5] }, { id: 'melee', t: 'Get {n} melee or bare-hands kills', n: [1, 2, 3] }, { id: 'wins', t: 'Win {n} matches', n: [1, 2, 3] },
  { id: 'play', t: 'Play {n} matches', n: [2, 3, 5] }, { id: 'wave', t: 'Reach wave {n} in Wave Survival', n: [3, 5, 7] }, { id: 'pick', t: 'Pick up {n} weapons', n: [5, 10, 15] }, { id: 'dual', t: 'Get {n} kills while dual wielding', n: [2, 4, 6] },
];
function todayKey() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function missions() {
  const key = todayKey(); let M = null; try { M = JSON.parse(localStorage.getItem('jr_miss') || 'null'); } catch (e) {}
  if (!M || M.day !== key) {
    const r = rng(key.split('-').reduce((a, b) => a * 31 + +b, 7)), pool = MISSION_POOL.slice(), list = [];
    for (let i = 0; i < 3; i++) { const m = pool.splice((r() * pool.length) | 0, 1)[0]; list.push({ id: m.id, t: m.t.replace('{n}', m.n[i]), goal: m.n[i], p: 0, done: false }); }
    M = { day: key, list }; localStorage.setItem('jr_miss', JSON.stringify(M));
  }
  return M;
}
function missionEvent(id, amount, value) {
  const M = missions(); let changed = false;
  for (const m of M.list) {
    if (m.done || m.id !== id) continue;
    if (id === 'wave') m.p = Math.max(m.p, value || 0); else m.p += amount || 1;
    changed = true;
    if (m.p >= m.goal) { m.done = true; STATS.xp += 300; localStorage.setItem('jr_stats', JSON.stringify(STATS)); toast('🎯 Mission complete: ' + m.t + ' (+300 XP)', '#e8c36a'); sfxFlag(); updateRankUI(); }
  }
  if (changed) localStorage.setItem('jr_miss', JSON.stringify(M));
}
function renderMissions() {
  const M = missions();
  $('#mlist').innerHTML = M.list.map(m => '<div class="mis' + (m.done ? ' done' : '') + '"><div class="mt">' + (m.done ? '✔ ' : '') + esc(m.t) + '</div><div class="mbar"><i style="width:' + Math.min(100, m.p / m.goal * 100) + '%"></i></div><div class="mp">' + Math.min(m.p, m.goal) + ' / ' + m.goal + ' · +300 XP</div></div>').join('');
  const left = M.list.filter(m => !m.done).length; const b = $('#b_miss'); if (b) b.querySelector('small').textContent = left ? left + ' active today' : 'All done today ✔';
}

// ---------------- quick chat ----------------
const QCHAT = ['Nice shot!', 'Follow me!', 'Need help!', 'Watch out!', 'Attack!', 'Defend!', 'Good game!', '😂'];
function sendQuick(i) {
  if (S.role === 'client') Net.send({ t: 'qc', i });
  else if (S.game) S.game.emit({ k: 'qc', id: S.myId, q: i });
  $('#qchat').classList.remove('on');
}

// ---------------- XP, levels, stats ----------------
const STATS = Object.assign({ xp: 0, kills: 0, deaths: 0, wins: 0, matches: 0, best: 0 }, JSON.parse(localStorage.getItem('jr_stats') || '{}'));
function levelOf(xp) { return Math.floor(Math.sqrt(xp / 120)) + 1; }
function xpFor(l) { return (l - 1) * (l - 1) * 120; }
const RANKS = ['Recruit', 'Private', 'Corporal', 'Sergeant', 'Lieutenant', 'Captain', 'Major', 'Colonel', 'General', 'Legend'];
function rankOf(l) { return RANKS[Math.min(RANKS.length - 1, Math.floor((l - 1) / 3))]; }
function awardXP(res) {
  if (S.endShown) return; S.endShown = true;
  const me = boardRows().find(r => r.id === S.myId); if (!me) { S.xpMsg = ''; return; }
  const won = !!res && (res.id === S.myId || (res.team && res.team === me.team) || (res.waves >= 5));
  const before = levelOf(STATS.xp);
  const gain = 60 + me.k * 40 + (me.cap || 0) * 120 + (won ? 200 : 0) + (res && res.waves ? res.waves * 80 : 0);
  STATS.xp += gain; STATS.kills += me.k; STATS.deaths += me.d; STATS.matches++; if (won) STATS.wins++; STATS.best = Math.max(STATS.best, me.k);
  localStorage.setItem('jr_stats', JSON.stringify(STATS));
  const after = levelOf(STATS.xp);
  S.xpMsg = '+' + gain + ' XP' + (won ? ' · Victory bonus' : '') + (after > before ? ' · <b>LEVEL UP! Level ' + after + ' — ' + rankOf(after) + '</b>' : '');
  sfxWin(won); updateRankUI(); missionEvent('play'); if (won) missionEvent('wins'); if (res && res.waves != null) missionEvent('wave', 0, res.waves);
}
function updateRankUI() {
  const l = levelOf(STATS.xp), a = xpFor(l), b = xpFor(l + 1), pct = Math.round((STATS.xp - a) / (b - a) * 100);
  const el = $('#mrank'); if (el) el.innerHTML = 'Lv ' + l + ' · ' + rankOf(l) + '<i style="width:' + pct + '%"></i>';
  const st = $('#mstats'); if (st) st.textContent = STATS.matches ? STATS.kills + ' kills · ' + STATS.wins + ' wins · ' + STATS.matches + ' matches' : '';
}

function renderLobby() {
  const host = S.role === 'host';
  const ro = host ? [...S.roster.values()].map(r => [r.id, r.name, r.costume, r.color, r.team]) : S.lobbyRo;
  const c = S.cfg, M = MODES[c.mode];
  $('#lnet').textContent = (Net.kind === 'relay' || (!host && S.net === 'relay')) ? 'Cloud server' : 'Phone host (direct)';
  $('#lsummary').textContent = M.name + ' · ' + (MAP_BY_ID[c.map]?.name || '') + ' · ' + c.time + ' min · ' + (M.lives ? c.lives + ' lives' : c.limit + (c.mode === 'ctf' ? ' caps' : ' kills')) + ' · ' + (c.move === 'smooth' ? 'Smooth' : 'Classic') + ' · ' + c.bots + ' bots · ' + ({ 0.5: 'Very slow', 0.6: 'Slow', 0.7: 'Relaxed', 0.8: 'Moderate', 0.9: 'Normal', 1: 'Fast' }[c.speed] || 'Relaxed') + ' speed';
  $('#lplayers').innerHTML = ro.map(r => '<li><span class="dot" style="background:' + (M.teams ? TEAM_COL[r[4]] : r[3]) + '"></span>' + esc(r[1]) + (r[0] === S.myId ? ' <small>(you)</small>' : '') + (r[0] === 1 ? ' <small>HOST</small>' : '') + '</li>').join('');
  $('#lstart').style.display = host ? '' : 'none'; $('#ledit').style.display = host ? '' : 'none';
  $('#lteam').style.display = M.teams ? '' : 'none';
  $('#lwait').style.display = host ? 'none' : '';
}

function alertMsg(t) { const e = $('#alert'); e.textContent = t; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 3500); }

function leaveToMenu() {
  if (S.role === 'client') Net.send({ t: 'bye' });
  const r = S.role; S.role = null; Net.onClose = null; Net.close(); S.game = null; S.phase = 'menu'; S.paused = false; clearInterval(S.helloTimer);
  S.tut = null; $('#qchat').classList.remove('on'); resetLocalFx(); sfxJet(false); show('menu'); renderMissions();
}

// ---------------- main loop ----------------
let lastT = performance.now(), acc = 0;
function frame(nowMs) {
  requestAnimationFrame(frame);
  let dt = (nowMs - lastT) / 1000; lastT = nowMs; if (dt > 0.1) dt = 0.1; if (dt <= 0) return;
  const ingame = S.phase === 'play' || S.phase === 'end';
  { const inMatch = ingame && S.role; const me = inMatch ? mySelf() : null; const map = inMatch ? (S.role === 'client' ? S.cmap : S.game && S.game.map) : null;
    sndUpdate(dt, inMatch ? (S.phase === 'end' ? 'menu' : 'battle') : 'menu', map ? map.theme : null, !!(me && !me.dead && me.hp < 30 && S.phase === 'play')); }
  if (S.role === 'host' && !S.game) { acc += dt; while (acc >= TICK) { hostSend(); acc -= TICK; } drawMenuBg(dt); return; }
  if (!ingame || !S.role) { drawMenuBg(dt); acc = 0; return; }
  acc += dt; let first = true; let steps = 0;
  while (acc >= TICK && steps < 6) {
    const inp = first ? readInput() : Object.assign(readInput(), { swap: false, nade: false, reload: false, pick: false, fists: false, ncycle: false });
    first = false; steps++; acc -= TICK;
    if (S.role === 'client') { if (S.me) { S.me.px = S.me.x; S.me.py = S.me.y; } clientTick(TICK, applyAim(inp)); }
    else if (S.game) for (const p of S.game.players.values()) { p.px = p.x; p.py = p.y; }
    if (S.role === 'client') {}
    else if (!S.paused) { const p = mySelf(); if (p) p.ang = inp.ang; const ip = applyAim(inp); if (ip.reload && p && !p.dead) sfxReload(); S.game.tick(TICK, S.myId, ip); hostSend(); }
  }
  if (S.role === 'client') stepBullets(S.cBullets, dt * ((S.cfg && S.cfg.speed) || 0.75), S.cmap, (S.view ? S.view.players : []).concat(S.me ? [Object.assign({}, S.me, { team: myTeam() })] : []), MODES[S.cfg.mode].teams, (t, b, x, y) => fxImpact(x, y, t));
  S.alpha = clamp(acc / TICK, 0, 1);
  if (acc > TICK * 3) acc = 0; // fell far behind: drop backlog instead of speeding up
  perfWatch(dt);
  renderGame(dt);
}
function applyAim(inp) { const p = mySelf(); if (p && !p.dead) { p.ang = inp.ang; } return inp; }

function buildView() {
  let V;
  if (S.role === 'client') {
    const rt = now() - (S.off || 0) - 0.1;
    const iv = interpView(rt) || { players: [], projs: [] };
    const m = S.lastSnap, inf = S.info.get(S.myId) || { name: S.prof.name, costume: S.prof.costume, color: S.prof.color, team: '' };
    const me = Object.assign({}, S.me, { name: inf.name, costume: inf.costume, color: inf.color, team: inf.team });
    if (S.me && S.me.px != null && Math.abs(S.me.x - S.me.px) < 80 && Math.abs(S.me.y - S.me.py) < 80) { me.x = lerp(S.me.px, S.me.x, S.alpha || 0); me.y = lerp(S.me.py, S.me.y, S.alpha || 0); }
    const players = iv.players.concat(S.me ? [me] : []);
    V = { map: S.cmap, players, me: S.myId, projs: iv.projs, bullets: S.cBullets, teams: MODES[S.cfg.mode].teams,
      pickups: m ? m.pu.map(e => ({ id: e[0], x: e[1], y: e[2], kind: e[3] === -1 ? 'hp' : e[3] === -2 ? 'sh' : e[3] === -3 ? 'gas' : e[3] === -4 ? 'mine' : 'w', w: WEAPON_KEYS[e[3]], active: !!e[4] })) : [],
      clouds: m && m.cl ? m.cl : [],
      flags: m && m.fl ? m.fl : null, tl: m ? m.tl : 0, ts: m ? m.ts : [0, 0] };
  } else {
    const g = S.game;
    const a = S.paused ? 1 : (S.alpha || 0);
    const ip = (p) => (p.px == null || Math.abs(p.x - p.px) > 80 || Math.abs(p.y - p.py) > 80) ? p : Object.assign({}, p, { x: lerp(p.px, p.x, a), y: lerp(p.py, p.y, a) });
    V = { clouds: g.clouds.map(c => [c.x, c.y, c.r, c.t]), map: g.map, players: [...g.players.values()].map(ip), me: S.myId, projs: g.projs.map(q => Object.assign({}, q, { st: q.type === 4 ? (q.stuck && q.arm <= 0 ? 2 : q.stuck ? 1 : 0) : 0 })), bullets: g.bullets, teams: g.mode.teams, pickups: g.pickups,
      flags: g.flags ? ['r', 'b'].map(t => [g.flags[t].x, g.flags[t].y, g.flags[t].home, g.flags[t].carrier]) : null, tl: g.left, ts: [g.ts.r, g.ts.b] };
  }
  if (V.teams) for (const p of V.players) p.suit = TEAM_COL[p.team];
  const self = mySelf(), meV = V.players.find(p => p.id === S.myId);
  if (false && self && meV) {
    const W = WEAPONS[self.inv[self.slot]];
    if (W && !W.flame && !W.melee) { const mv = Math.min(1, Math.hypot(self.vx, self.vy) / 220) + (self.bloom || 0); V.aim = { x: meV.x + PW / 2, y: meV.y + (meV.cr ? 29 : 21), a: self.ang, len: Math.min(W.range * 0.85, 520 + (curZoom() - 1) * 160), spread: Math.max(W.spread, 0.004) * (self.cr ? 0.5 : 1) * (0.5 + 0.9 * Math.min(2, mv)) }; }
  }
  return V;
}

function renderGame(dt) {
  const V = buildView(); S.view = V;
  if (S.bubbles) { for (const [id, b] of S.bubbles) { b.t -= dt; if (b.t <= 0) S.bubbles.delete(id); } V.bubbles = S.bubbles; }
  const me = V.players.find(p => p.id === S.myId);
  const self = mySelf();
  // camera
  let focus = me && !me.dead ? me : null;
  if (!focus) { const k = V.players.find(p => p.id === S.killer && !p.dead); focus = k || V.players.find(p => !p.dead) || me; }
  V.focus = focus;
  if (focus) {
    const tx = focus === me ? Math.cos(me.ang) * 90 : 0, ty = focus === me ? Math.sin(me.ang) * 55 : 0;
    S.lookX = lerp(S.lookX || 0, tx, Math.min(1, dt * 3.5)); S.lookY = lerp(S.lookY || 0, ty, Math.min(1, dt * 3.5));
    const ax = S.lookX, ay = S.lookY;
    const zoom = 1 + (curZoom() - 1) * 0.13;
    camUpdate({ x: focus.x + PW / 2 + ax, y: focus.y + PH / 2 + ay }, dt, V.map, zoom);
  }
  drawWorld(V, dt);
  sfxJet(me && !me.dead && me.jet ? 1 : 0);
  if (me && !me.dead && me.onGround && Math.abs(me.vx || 0) > 60) { const st = Math.floor((me.walk || 0) / Math.PI); if (st !== S.stepIdx) { S.stepIdx = st; sfxStep(); } }
  // hud
  S.feed.forEach(f => f.t -= dt); S.feed = S.feed.filter(f => f.t > 0);
  if (S.toastT > 0) { S.toastT -= dt; if (S.toastT <= 0) S.toast = ''; }
  let canPick = null;
  if (me && !me.dead) { for (const k of V.pickups) if (k.active && k.kind === 'w' && Math.hypot(k.x - me.x - PW / 2, k.y - me.y - PH / 2) < 70 && (me.inv.indexOf(k.w) < 0 || WEAPONS[k.w + '2'])) { canPick = me.inv.indexOf(k.w) >= 0 && WEAPONS[k.w + '2'] ? k.w + '2' : k.w; break; } }
  S.canPick = canPick;
  let msg = '';
  const cfg = S.role === 'client' ? S.cfg : S.game.cfg, M = MODES[cfg.mode];
  const gt = S.role === 'client' ? (S.lastSnap ? S.lastSnap.gt : 9) : S.game.time;
  if (gt < 3.8 && S.phase === 'play') { S.cdLast = S.cdLast || 0; const n = Math.ceil(3 - gt); const lbl = gt < 3 ? String(n) : 'FIGHT!'; if (lbl !== S.cdLbl) { S.cdLbl = lbl; sfxCount(gt >= 3); } S.streak = lbl; S.streakT = 0.2; }
  if (S.phase === 'end') msg = '';
  else if (me && me.dead) {
    let elim = false, rs = 3;
    if (S.role === 'client') { const i = S.info.get(S.myId); elim = i && i.elim; rs = Math.max(0, Math.ceil(3 - (now() - S.deathAt))); }
    else { const p = S.game.players.get(S.myId); elim = p.elim; rs = Math.ceil(Math.max(0, p.respawnT)); }
    msg = elim ? 'Eliminated — spectating' : (me.spawnN === 0 || me.spawnN === -1 ? 'Get ready…' : 'Respawning in ' + Math.max(1, rs));
  }
  if (S.hurtT > 0) { S.hurtT -= dt; const g = R.ctx; g.setTransform(R.dpr, 0, 0, R.dpr, 0, 0); const gr = g.createRadialGradient(R.W / 2, R.H / 2, R.H * 0.3, R.W / 2, R.H / 2, R.H * 0.9); gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, 'rgba(255,0,0,' + (S.hurtT * 1.2).toFixed(2) + ')'); g.fillStyle = gr; g.fillRect(0, 0, R.W, R.H); }
  const myScore = S.role === 'client' ? (S.info.get(S.myId)?.k || 0) : (S.game.players.get(S.myId)?.k || 0);
  const src = self || { hp: 0, fuel: 0, inv: ['pistol', 'smg'], slot: 0, ammo: [0, 0], nades: 0, reloadT: 0, ang: 0 };
  const aimP = me || focus || { x: 0, y: 0, ang: 0 };
  drawHUD({
    res: (src.res || [Infinity, Infinity, Infinity]), nk: src.nk || 'frag', gas: src.gas || 0, mines: src.mines || 0,
    hp: me ? me.hp : 0, fuel: src.fuel, inv: src.inv, slot: src.slot, ammo: src.ammo, reloading: src.reloadT > 0, nades: me ? (S.role === 'client' ? S.me.nades : src.nades) : 0,
    timeLeft: V.tl, wave: S.role === 'client' ? (S.lastSnap && S.lastSnap.wv) : (S.game && S.game.cfg.mode === 'waves' ? [S.game.wave, [...S.game.players.values()].filter(p => p.bot && !p.elim).length] : null), teams: M.teams, ts: V.ts, myScore: S.tut ? 'TRAINING' : myScore + (cfg.mode === 'ffa' ? ' / ' + cfg.limit : ''), players: V.players, me: S.myId, flags: V.flags, feed: S.feed,
    msg, toast: S.toast, toastCol: S.toastCol, touch: IN.touch, ls: IN.ls, rs: IN.rs, dead: !me || me.dead, canPick,
    shield: me && !me.dead ? (me.shield || 0) : 0, zoomLv: curZoom(), maxZoom: self && !self.dead ? ((WEAPONS[self.inv[self.slot]] || {}).scope || 1) : 1,
    tut: S.tut ? (() => { const st = tutTick(dt); return st ? { t: st.t, i: S.tut ? S.tut.i : TUT.length, n: TUT.length } : null; })() : null,
    bubbles: S.bubbles, online: S.role === 'client' || (S.role === 'host' && Net.conns.size > 0),
    dmgDirs: (S.dmgDirs = (S.dmgDirs || []).filter(d => (d.t -= dt) > 0)),
    fps: SET.fps ? S.fps : 0, ping: SET.ping && S.role === 'client' ? (S.ping || 0) : null, firing: !!IN.fireHeld,
    streak: (S.streakT > 0 ? (S.streakT -= dt, S.streak) : ''),
    aimX: aimP.x + PW / 2 + Math.cos(aimP.ang) * 140, aimY: aimP.y + 21 + Math.sin(aimP.ang) * 140, showAll: cfg.mode === 'ffa' || cfg.mode === 'surv',
  });
}

// auto quality: if the phone can't keep up, lower resolution and effects
const PERF = { t: 0, n: 0, slow: 0, done: false };
function perfWatch(dt) {
  S.fpsAcc = (S.fpsAcc || 0) + dt; S.fpsN = (S.fpsN || 0) + 1; if (S.fpsAcc >= 0.5) { S.fps = Math.round(S.fpsN / S.fpsAcc); S.fpsAcc = 0; S.fpsN = 0; }
  if (PERF.done || R.lowFx || SET.quality !== 'auto') return;
  PERF.t += dt; PERF.n++;
  if (PERF.t >= 2) { const avg = PERF.t / PERF.n; if (avg > 0.024) PERF.slow++; else PERF.slow = 0; PERF.t = 0; PERF.n = 0;
    if (PERF.slow >= 2) { R.lowFx = true; resizeRender(); PERF.done = true; toast('Switched to smooth mode for this phone', '#9fe0ff'); } }
}

// ---------------- updates (one tap: download new game code and restart) ----------------
const UPD = { repo: 'salilibrahimckl-ops/jet-raiders', build: 0, sha: '', latest: null, busy: false };
function loadVersion() {
  const J = window.__JR || {}; UPD.build = J.build || 0; UPD.sha = J.sha || '';
  return Promise.resolve();
}
function isApp() { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); }
const RAW = (sha, f) => 'https://raw.githubusercontent.com/' + UPD.repo + '/' + sha + '/www/' + f;
function getJSON(u) { return fetch(u, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }); }
function checkUpdate(manual) {
  const btn = $('#b_update'), st = (t, err) => status('#ustatus', t, err);
  if (manual) st('Checking for updates…');
  return getJSON('https://api.github.com/repos/' + UPD.repo + '/commits/main').then(c => {
    const sha = c.sha;
    if (!sha || sha === UPD.sha) { UPD.latest = null; btn.classList.remove('new'); btn.textContent = '⟳ Update'; if (manual) st('You have the latest version.'); return; }
    return getJSON(RAW(sha, 'ota.json')).then(o => {
      if (isApp() && UPD.build && o.minApk && UPD.build < o.minApk) {
        // rare: the Android part itself changed, a full install is needed once
        return getJSON('https://api.github.com/repos/' + UPD.repo + '/releases/latest').then(rel => {
          const apk = (rel.assets || []).find(a => /\.apk$/.test(a.name));
          UPD.latest = apk ? { apk: apk.browser_download_url } : null;
        });
      }
      UPD.latest = { sha, files: o.files || [] };
    }).then(() => {
      if (!UPD.latest) return;
      btn.classList.add('new'); btn.textContent = '⬇ Update available';
      if (manual) showUpdate();
    });
  }).catch(() => { if (manual) st('Could not check — are you online?', true); });
}
function showUpdate() {
  const L = UPD.latest; if (!L) return;
  $('#utext').textContent = L.apk ? 'This update changes the Android app itself, so it needs one normal install. Tap Update, open the downloaded file and tap Install.' : 'A new version is ready. Tap Update — it downloads and restarts the game automatically in a few seconds.';
  status('#ustatus', ''); show('update');
}
function doUpdate() {
  const L = UPD.latest; if (!L || UPD.busy) return;
  if (L.apk) { status('#ustatus', 'Downloading… open the file when it finishes, then tap Install.'); location.href = L.apk; return; }
  UPD.busy = true; const files = {}; let done = 0;
  status('#ustatus', 'Downloading update… 0%');
  Promise.all(L.files.map(f => fetch(RAW(L.sha, f), { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(f); return r.text(); }).then(t => { files[f] = t; done++; status('#ustatus', 'Downloading update… ' + Math.round(done / L.files.length * 100) + '%'); })))
    .then(() => {
      if (!files['game.html']) throw new Error('incomplete');
      localStorage.setItem('jr_ota', JSON.stringify({ sha: L.sha, apk: UPD.build, files }));
      localStorage.removeItem('jr_boot');
      status('#ustatus', 'Installing… restarting'); setTimeout(() => location.replace('index.html'), 400);
    })
    .catch(e => { UPD.busy = false; status('#ustatus', 'Update failed (' + e.message + '). Check your internet and try again.', true); });
}

// live bot battle behind the menu
let menuT = 0, MG = null, menuFocus = 0, menuFocusT = 0;
function menuGame() {
  const m = MAPS[(Math.random() * MAPS.length) | 0];
  const g = new Game({ mode: 'tdm', map: m.id, time: 999, limit: 9999, lives: 3, bots: 0, skill: 1 });
  const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
  for (let i = 0; i < 8; i++) g.addPlayer(200 + i, { name: names[i], costume: randomCostume(), color: SUIT_COLORS[(Math.random() * SUIT_COLORS.length) | 0], team: i % 2 ? 'b' : 'r', bot: true, skill: 1 });
  g.onEvent = (e) => { if (e.k === 'x') fxExplosion(e.x, e.y, e.r); else if (e.k === 'b') { R.flashes.set(e.o, R.t); if (!WEAPONS[e.w].beam && !e.r) fxCasing(e.x, e.y, e.a); } else if (e.k === 'k') { const p = g.players.get(e.v); fxGibs(e.x, e.y, p ? TEAM_COL[p.team] : '#888', e.c); } };
  g.onFx = (t, x, y) => fxImpact(x, y, t);
  return g;
}
function drawMenuBg(dt) {
  menuT += dt;
  if (!MG || MG.phase !== 'play' || menuT > 90) { MG = menuGame(); menuT = 0; R.parts.length = 0; }
  let acc = Math.min(dt, 0.05);
  for (const p of MG.players.values()) { p.px = p.x; p.py = p.y; }
  while (acc > 0) { const st = Math.min(TICK, acc); MG.tick(st); acc -= st; }
  menuFocusT -= dt;
  let f = MG.players.get(menuFocus);
  if (!f || f.dead || menuFocusT <= 0) { const alive = [...MG.players.values()].filter(p => !p.dead); if (alive.length) { f = alive[(Math.random() * alive.length) | 0]; menuFocus = f.id; menuFocusT = 7; } }
  const V = { map: MG.map, players: [...MG.players.values()].map(p => Object.assign({}, p, { suit: TEAM_COL[p.team] })), me: -1, projs: MG.projs, bullets: MG.bullets, pickups: MG.pickups, flags: null, teams: true };
  if (f) camUpdate({ x: f.x + PW / 2 + 140, y: f.y + 10 }, dt, MG.map, 0.95);
  drawWorld(V, dt);
  const pc = $('#preview');
  if ($('#custom').classList.contains('on')) drawPreview(pc, S.prof.costume, S.prof.color, R.t * 2);
  if ($('#menu').classList.contains('on')) drawPreview($('#mpreview'), S.prof.costume, S.prof.color, R.t * 2);
}

// ---------------- boot ----------------
window.addEventListener('load', () => {
  initRender($('#cv')); applySettings();
  buildMenus(); wireUI(); wireInput(); refreshSetup();
  $('#mname').textContent = S.prof.name;
  show('menu');
  requestAnimationFrame(frame);
  updateRankUI(); renderMissions();
  if (!localStorage.getItem('jr_trained')) $('#b_train').classList.add('newb');
  loadVersion().then(() => { $('#ver').textContent = (UPD.build ? 'Build ' + UPD.build : '') + (UPD.sha ? ' · v' + UPD.sha.slice(0, 7) : '') + ((window.__JR || {}).src === 'ota' ? ' (updated)' : ''); setTimeout(() => checkUpdate(false), 1500); });
  setTimeout(() => { try { localStorage.setItem('jr_boot', 'ok'); } catch (e) {} }, 4000);
  document.addEventListener('click', sndInit, { once: true });
  document.addEventListener('click', (e) => { if (e.target.closest('button') && SET.vib && navigator.vibrate) try { navigator.vibrate(6); } catch (x) {} });
  try { const C = window.Capacitor; if (C && C.Plugins && C.Plugins.StatusBar) C.Plugins.StatusBar.hide(); } catch (e) {}
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor) navigator.serviceWorker.register('sw.js').catch(() => {});
  const ck = () => document.body.classList.toggle('portrait', window.innerHeight > window.innerWidth && IN.touch);
  window.addEventListener('resize', ck); ck();
  document.addEventListener('visibilitychange', () => { if (document.hidden) { sfxJet(false); if (S.role === 'local' && S.phase === 'play') openPause(); } });
});
