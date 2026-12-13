// Jet Raiders — audio engine: original synthesised music, map ambience and layered sound effects
'use strict';
const SND = { ac: null, on: true, noise: null, master: null, sfx: null, mus: null, amb: null, rev: null, jetG: null, jetR: null,
  track: null, want: null, seqT: 0, step: 0, timer: 0, ambTheme: null, ambNodes: [], ambEv: 0, beatT: 0 };

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
function vset(key, def) { return typeof SET !== 'undefined' && SET[key] != null ? SET[key] : def; }

function sndInit() {
  if (SND.ac) { if (SND.ac.state === 'suspended') SND.ac.resume(); return; }
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    SND.ac = ac;
    SND.master = ac.createGain(); SND.master.connect(ac.destination);
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(SND.master);
    SND.out = comp;
    SND.sfx = ac.createGain(); SND.mus = ac.createGain(); SND.amb = ac.createGain();
    [SND.sfx, SND.mus, SND.amb].forEach(g => g.connect(comp));
    // reverb (generated impulse)
    const len = ac.sampleRate * 2.2, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    SND.rev = ac.createConvolver(); SND.rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = 0.5; SND.rev.connect(rg); rg.connect(comp);
    SND.sfxRev = ac.createGain(); SND.sfxRev.gain.value = 0.16; SND.sfxRev.connect(SND.rev); SND.sfx.connect(SND.sfxRev);
    SND.musRev = ac.createGain(); SND.musRev.gain.value = 0.3; SND.musRev.connect(SND.rev); SND.mus.connect(SND.musRev);
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    SND.noise = b;
    // jetpack: hiss + rumble
    const mk = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(SND.sfx); s.start(); return g; };
    SND.jetG = mk('bandpass', 1100, 0.6); SND.jetR = mk('lowpass', 180, 0.8);
    sndVolumes();
    SND.timer = setInterval(sndSchedule, 25);
  } catch (e) { SND.ac = null; }
}

function sndVolumes() {
  if (!SND.ac) return;
  const on = vset('snd', true) ? 1 : 0, t = SND.ac.currentTime;
  SND.master.gain.setTargetAtTime(on * vset('vol', 0.8), t, 0.05);
  SND.sfx.gain.setTargetAtTime(vset('sfx', 0.9), t, 0.05);
  SND.mus.gain.setTargetAtTime(vset('music', 0.45) * (SND.track === 'battle' ? 0.6 : 1), t, 0.3);
  SND.amb.gain.setTargetAtTime(vset('amb', 0.6), t, 0.3);
}

// ---------- primitives ----------
function osc(t, freq, dur, type, vol, bus, o) {
  o = o || {}; const ac = SND.ac;
  const s = ac.createOscillator(), g = ac.createGain(); s.type = type || 'sine'; s.frequency.setValueAtTime(freq, t);
  if (o.slide) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + (o.slideT || dur));
  if (o.detune) s.detune.value = o.detune;
  const a = o.a || 0.005, r = o.r || dur;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setTargetAtTime(0.0001, t + Math.max(a, dur - r * 0.3), r * 0.35);
  let node = s;
  if (o.lp) { const f = SND.ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); if (o.lpEnd) f.frequency.exponentialRampToValueAtTime(o.lpEnd, t + dur); f.Q.value = o.q || 0.7; s.connect(f); node = f; }
  if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.5; lg.gain.value = o.vib; l.connect(lg); lg.connect(s.frequency); l.start(t); l.stop(t + dur + 0.5); }
  node.connect(g); g.connect(bus || SND.sfx); s.start(t); s.stop(t + dur + r + 0.1);
}
function nz(t, dur, vol, type, freq, bus, o) {
  o = o || {}; const ac = SND.ac;
  const s = ac.createBufferSource(); s.buffer = SND.noise; if (o.rate) s.playbackRate.value = o.rate;
  const f = ac.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.setValueAtTime(freq, t); if (o.fEnd) f.frequency.exponentialRampToValueAtTime(o.fEnd, t + dur); f.Q.value = o.q || 0.8;
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (o.a || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus || SND.sfx); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
}
const ok = () => SND.ac && vset('snd', true);

// ---------- music (original compositions) ----------
// chord: [root midi, type] ; type 0 = minor, 1 = major
const SONGS = {
  menu: { bpm: 84, prog: [[57, 0], [53, 1], [48, 1], [55, 1], [50, 0], [57, 0], [53, 1], [52, 1]],
    mel: [[4, 0, 69, 4], [4, 4, 72, 4], [4, 8, 76, 6], [4, 14, 74, 2], [5, 0, 72, 6], [5, 6, 69, 2], [5, 8, 67, 8], [6, 0, 65, 4], [6, 4, 69, 4], [6, 8, 72, 8], [7, 0, 71, 8], [7, 8, 68, 8]] },
  battle: { bpm: 128, prog: [[50, 0], [46, 1], [53, 1], [48, 1], [43, 0], [46, 1], [48, 1], [45, 1]],
    mel: [[0, 0, 74, 2], [0, 3, 77, 2], [0, 6, 81, 3], [0, 10, 79, 2], [0, 12, 77, 4], [1, 0, 74, 3], [1, 4, 70, 2], [1, 6, 72, 2], [1, 8, 74, 6],
      [2, 0, 72, 2], [2, 3, 77, 2], [2, 6, 81, 3], [2, 10, 84, 2], [2, 12, 81, 4], [3, 0, 79, 6], [3, 8, 76, 4], [3, 12, 72, 4]] },
};
function chordNotes(root, type) { return [root, root + (type ? 4 : 3), root + 7]; }

function sndSchedule() {
  if (!SND.ac) return;
  const ac = SND.ac;
  if (SND.want !== SND.track) { SND.track = SND.want; SND.step = 0; SND.seqT = ac.currentTime + 0.1; sndVolumes(); }
  const song = SONGS[SND.track]; if (!song || !vset('snd', true)) return;
  const sp = 60 / song.bpm / 4;
  while (SND.seqT < ac.currentTime + 0.15) { playStep(song, SND.track, SND.step, SND.seqT, sp); SND.seqT += sp; SND.step++; }
}

function playStep(song, name, step, t, sp) {
  const bar = Math.floor(step / 16) % song.prog.length, s = step % 16, cyc = Math.floor(step / (16 * song.prog.length));
  const [root, type] = song.prog[bar], ch = chordNotes(root, type), M = SND.mus;
  if (name === 'menu') {
    if (s === 0) for (const n of ch) for (const dt of [-7, 7]) osc(t, midi(n + 12), sp * 16, 'sawtooth', 0.018, M, { a: 0.9, r: 1.6, lp: 900, detune: dt });
    if (s === 0) osc(t, midi(root - 12), sp * 16, 'sine', 0.09, M, { a: 0.4, r: 1.2 });
    if (s % 2 === 0) { const arp = [0, 1, 2, 1, 2, 0, 1, 2][(s / 2) | 0]; osc(t, midi(ch[arp] + 24 + (s === 8 ? 12 : 0)), sp * 3, 'triangle', 0.045, M, { r: 0.3 }); }
    if (cyc > 0 && (s === 0 || s === 10)) { osc(t, 110, 0.25, 'sine', 0.22, M, { slide: 40, slideT: 0.18 }); }
    if (cyc > 0 && (s === 4 || s === 12)) nz(t, 0.05, 0.03, 'highpass', 7000, M);
    for (const m of song.mel) if (m[0] === bar && m[1] === s && cyc % 2 === 1) osc(t, midi(m[2]), sp * m[3], 'triangle', 0.07, M, { a: 0.03, r: 0.5, vib: 4 });
  } else {
    // drums
    if (s % 4 === 0) osc(t, 150, 0.22, 'sine', 0.5, M, { slide: 42, slideT: 0.12 });
    if (s === 4 || s === 12) { nz(t, 0.18, 0.22, 'bandpass', 1900, M, { q: 0.7 }); osc(t, 190, 0.1, 'triangle', 0.12, M, { slide: 120 }); }
    if (s % 2 === 1) nz(t, 0.035, s % 4 === 3 ? 0.06 : 0.035, 'highpass', 8000, M);
    if (s === 14 && bar % 4 === 3) nz(t, 0.12, 0.12, 'bandpass', 2400, M);
    // bass: driving eighths with octave jumps
    if (s % 2 === 0) osc(t, midi(root - 12 + (s % 8 === 6 ? 12 : 0)), sp * 1.8, 'sawtooth', 0.11, M, { lp: 700, lpEnd: 250, r: 0.12 });
    // stabs
    if (s === 0 || s === 6 || s === 10) for (const n of ch) osc(t, midi(n + 12), sp * 1.5, 'square', 0.022, M, { lp: 2200, r: 0.1 });
    // pad
    if (s === 0) for (const n of ch) osc(t, midi(n + 12), sp * 16, 'sawtooth', 0.012, M, { a: 0.5, r: 0.8, lp: 1200, detune: 6 });
    // lead hook every other cycle
    if (cyc % 2 === 1) for (const m of song.mel) if (m[0] === bar % 4 && m[1] === s) osc(t, midi(m[2]), sp * m[3], 'square', 0.035, M, { a: 0.01, r: 0.25, lp: 3200, vib: 6 });
  }
}

// ---------- map ambience ----------
function sndAmbient(theme) {
  if (!SND.ac || theme === SND.ambTheme) return;
  for (const n of SND.ambNodes) { try { n.stop(); } catch (e) {} }
  SND.ambNodes = []; SND.ambTheme = theme;
  if (!theme) return;
  const ac = SND.ac, A = SND.amb;
  const loopNoise = (type, f, q, vol, lfoRate, lfoDepth, fLfo) => {
    const s = ac.createBufferSource(); s.buffer = SND.noise; s.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ac.createGain(); g.gain.value = vol; s.connect(fl); fl.connect(g); g.connect(A); s.start();
    if (lfoRate) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = lfoRate; lg.gain.value = lfoDepth; l.connect(lg); lg.connect(g.gain); l.start(); SND.ambNodes.push(l);
      if (fLfo) { const lg2 = ac.createGain(); lg2.gain.value = fLfo; l.connect(lg2); lg2.connect(fl.frequency); } }
    SND.ambNodes.push(s);
  };
  const drone = (f, vol) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.value = vol; o.connect(g); g.connect(A); o.start(); SND.ambNodes.push(o); };
  switch (theme) {
    case 'canyon': loopNoise('bandpass', 420, 0.6, 0.09, 0.09, 0.06, 180); break;
    case 'frost': loopNoise('bandpass', 750, 0.9, 0.08, 0.13, 0.06, 350); loopNoise('highpass', 5000, 0.5, 0.012); break;
    case 'jungle': loopNoise('lowpass', 500, 0.5, 0.03); break;
    case 'neon': loopNoise('highpass', 2800, 0.4, 0.05); drone(55, 0.025); drone(110.5, 0.012); break;
    case 'moon': drone(55, 0.04); drone(82.8, 0.03); drone(110, 0.012); break;
    case 'beach': loopNoise('lowpass', 650, 0.6, 0.12, 0.11, 0.1, 300); break;
  }
}
function sndAmbTick(dt) {
  if (!ok() || !SND.ambTheme) return;
  SND.ambEv -= dt; if (SND.ambEv > 0) return;
  SND.ambEv = 1.2 + Math.random() * 3;
  const t = SND.ac.currentTime, A = SND.amb;
  switch (SND.ambTheme) {
    case 'jungle': { const f = 2200 + Math.random() * 1800; for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) osc(t + i * 0.13, f, 0.09, 'sine', 0.05, A, { slide: f * 1.4, slideT: 0.08 }); if (Math.random() < 0.4) osc(t + 0.5, 3600, 0.6, 'square', 0.006, A, { vib: 80 }); break; }
    case 'beach': if (Math.random() < 0.5) { osc(t, 1500, 0.35, 'sine', 0.04, A, { slide: 900 }); osc(t + 0.4, 1400, 0.3, 'sine', 0.035, A, { slide: 850 }); } break;
    case 'neon': if (Math.random() < 0.15) osc(t, 620, 2.6, 'sine', 0.018, A, { slide: 880, slideT: 1.3, a: 0.4, r: 1 }); break;
    case 'moon': if (Math.random() < 0.4) { for (let i = 0; i < 3; i++) osc(t + i * 0.12, 1800, 0.05, 'square', 0.012, A); } break;
    case 'canyon': if (Math.random() < 0.2) osc(t, 1200, 0.5, 'sine', 0.02, A, { slide: 700 }); break;
    case 'frost': if (Math.random() < 0.3) nz(t, 1.6, 0.05, 'bandpass', 1200, A, { a: 0.6, fEnd: 500 }); break;
  }
}

// ---------- sound effects ----------
const GUN = {
  pistol:  { crack: 0.35, cf: 3000, body: 0.5, bf: 1400, bd: 0.16, thump: 0.25, tf: 160 },
  smg:     { crack: 0.25, cf: 3600, body: 0.35, bf: 1800, bd: 0.09, thump: 0.15, tf: 180 },
  rifle:   { crack: 0.4, cf: 3200, body: 0.55, bf: 1200, bd: 0.18, thump: 0.3, tf: 130 },
  shotgun: { crack: 0.4, cf: 2400, body: 0.9, bf: 800, bd: 0.42, thump: 0.5, tf: 90 },
  sniper:  { crack: 0.6, cf: 2800, body: 0.9, bf: 900, bd: 0.6, thump: 0.55, tf: 80 },
  rocket:  { crack: 0.1, cf: 1500, body: 0.7, bf: 500, bd: 0.7, thump: 0.3, tf: 70 },
  ak:      { crack: 0.45, cf: 2900, body: 0.65, bf: 1000, bd: 0.2, thump: 0.35, tf: 115 },
  magnum:  { crack: 0.55, cf: 2600, body: 0.8, bf: 900, bd: 0.35, thump: 0.5, tf: 95 },
  mp:      { crack: 0.2, cf: 4000, body: 0.3, bf: 2000, bd: 0.07, thump: 0.12, tf: 200 },
  lmg:     { crack: 0.4, cf: 2800, body: 0.6, bf: 1000, bd: 0.17, thump: 0.35, tf: 110 },
  autosg:  { crack: 0.35, cf: 2400, body: 0.75, bf: 850, bd: 0.3, thump: 0.42, tf: 95 },
  dmr:     { crack: 0.55, cf: 3000, body: 0.75, bf: 1000, bd: 0.4, thump: 0.45, tf: 90 },
  hunter:  { crack: 0.7, cf: 2600, body: 1.0, bf: 700, bd: 0.8, thump: 0.7, tf: 65 },
  gl:      { crack: 0.1, cf: 1200, body: 0.5, bf: 600, bd: 0.25, thump: 0.5, tf: 90 },
};
function sfxShot(w, vol) {
  if (!ok()) return; vol = vol == null ? 1 : vol; if (vol < 0.03) return;
  const t = SND.ac.currentTime, P = (0.92 + Math.random() * 0.16);
  if (w === 'laser') { osc(t, 1800 * P, 0.2, 'sawtooth', 0.12 * vol, SND.sfx, { slide: 260, lp: 4000 }); osc(t, 900 * P, 0.15, 'square', 0.06 * vol, SND.sfx, { slide: 200 }); return; }
  if (w === 'flamer') { nz(t, 0.12, 0.12 * vol, 'bandpass', 700 + Math.random() * 300, SND.sfx, { q: 0.4 }); return; }
  if (w === 'nade') { osc(t, 500, 0.06, 'triangle', 0.1 * vol); nz(t, 0.15, 0.08 * vol, 'bandpass', 1200); return; }
  const g = GUN[w] || GUN.pistol;
  nz(t, 0.06, g.crack * vol, 'highpass', g.cf * P, SND.sfx, { q: 0.5 });
  nz(t, g.bd, g.body * vol, 'lowpass', g.bf * P, SND.sfx, { fEnd: g.bf * 0.3 });
  osc(t, g.tf * P, Math.min(0.25, g.bd), 'sine', g.thump * vol, SND.sfx, { slide: 35, slideT: Math.min(0.2, g.bd) });
  if (w === 'shotgun') setTimeout(() => ok() && sfxPump(), 320);
}
function sfxPump() { const t = SND.ac.currentTime; nz(t, 0.05, 0.12, 'bandpass', 2500); nz(t + 0.12, 0.06, 0.14, 'bandpass', 1800); }
function sfxBoom(vol) {
  if (!ok()) return; vol = vol == null ? 1 : vol; if (vol < 0.03) return; const t = SND.ac.currentTime;
  osc(t, 70, 1.1, 'sine', 0.9 * vol, SND.sfx, { slide: 24, slideT: 0.9 });
  nz(t, 1.4, 0.9 * vol, 'lowpass', 1400, SND.sfx, { fEnd: 120 });
  nz(t, 0.25, 0.5 * vol, 'highpass', 2500, SND.sfx);
  for (let i = 0; i < 6; i++) nz(t + 0.15 + Math.random() * 0.6, 0.05, 0.08 * vol, 'bandpass', 3000 + Math.random() * 2000);
}
function sfxHit(hs) { if (!ok()) return; const t = SND.ac.currentTime; osc(t, hs ? 1700 : 1250, 0.06, 'square', 0.09, SND.sfx, { lp: 5000 }); if (hs) osc(t + 0.05, 2300, 0.08, 'triangle', 0.08); }
function sfxHurt() { if (!ok()) return; const t = SND.ac.currentTime; nz(t, 0.12, 0.25, 'lowpass', 900); osc(t, 160, 0.15, 'sine', 0.25, SND.sfx, { slide: 70 }); }
function sfxPick() { if (!ok()) return; const t = SND.ac.currentTime; nz(t, 0.05, 0.15, 'bandpass', 2400); osc(t + 0.04, 880, 0.08, 'triangle', 0.1); osc(t + 0.11, 1320, 0.12, 'triangle', 0.1); }
function sfxDie() { if (!ok()) return; const t = SND.ac.currentTime; osc(t, 330, 0.9, 'sawtooth', 0.08, SND.sfx, { slide: 55, lp: 1200 }); nz(t, 0.4, 0.3, 'lowpass', 600); }
function sfxFlag() { if (!ok()) return; const t = SND.ac.currentTime; [[0, 62], [0.12, 66], [0.24, 69], [0.4, 74]].forEach(([d, n]) => { osc(t + d, midi(n), 0.35, 'sawtooth', 0.06, SND.sfx, { lp: 2500, a: 0.02 }); osc(t + d, midi(n - 12), 0.35, 'square', 0.03, SND.sfx, { lp: 1500 }); }); }
function sfxReload() { if (!ok()) return; const t = SND.ac.currentTime; nz(t, 0.04, 0.14, 'bandpass', 3000); nz(t + 0.25, 0.05, 0.16, 'bandpass', 2000); nz(t + 0.42, 0.04, 0.18, 'bandpass', 3500); }
function sfxStep() { if (!ok()) return; const t = SND.ac.currentTime; nz(t, 0.07, 0.07 + Math.random() * 0.04, 'lowpass', 500 + Math.random() * 300); }
function sfxCount(go) { if (!ok()) return; const t = SND.ac.currentTime; if (go) { [62, 66, 69].forEach(n => osc(t, midi(n + 12), 0.5, 'sawtooth', 0.06, SND.sfx, { lp: 3000 })); osc(t, midi(50), 0.6, 'square', 0.05, SND.sfx, { lp: 900 }); } else osc(t, 880, 0.12, 'square', 0.07, SND.sfx, { lp: 3000 }); }
function sfxWin(won) { if (!ok()) return; const t = SND.ac.currentTime; const seq = won ? [[0, 62], [0.15, 66], [0.3, 69], [0.45, 74], [0.75, 78]] : [[0, 64], [0.25, 62], [0.5, 59], [0.8, 57]]; seq.forEach(([d, n]) => osc(t + d, midi(n), 0.45, 'triangle', 0.09, SND.sfx, { a: 0.02, vib: 3 })); }
function sfxPunch() { if (!ok()) return; const t = SND.ac.currentTime; nz(t, 0.08, 0.35, 'lowpass', 700); osc(t, 120, 0.08, 'sine', 0.25, SND.sfx, { slide: 60 }); }
function sfxClang(vol) { if (!ok()) return; vol = vol == null ? 1 : vol; if (vol < 0.03) return; const t = SND.ac.currentTime; osc(t, 1250, 0.25, 'triangle', 0.08 * vol, SND.sfx, { slide: 1150 }); osc(t, 1870, 0.18, 'sine', 0.05 * vol); nz(t, 0.05, 0.12 * vol, 'highpass', 3500); }
function sfxGas(vol) { if (!ok()) return; vol = vol == null ? 1 : vol; if (vol < 0.03) return; const t = SND.ac.currentTime; nz(t, 1.6, 0.35 * vol, 'highpass', 2500, SND.sfx, { a: 0.05, fEnd: 900 }); osc(t, 220, 0.15, 'sine', 0.15 * vol, SND.sfx, { slide: 120 }); }
function sfxMine(vol) { if (!ok()) return; vol = vol == null ? 1 : vol; if (vol < 0.03) return; const t = SND.ac.currentTime; osc(t, 1600, 0.05, 'square', 0.08 * vol); osc(t + 0.12, 2100, 0.07, 'square', 0.08 * vol); }
function sfxHeart() { if (!ok()) return; const t = SND.ac.currentTime; osc(t, 62, 0.12, 'sine', 0.35, SND.sfx, { slide: 40 }); osc(t + 0.18, 55, 0.12, 'sine', 0.28, SND.sfx, { slide: 38 }); }
function sfxJet(level) {
  if (!SND.jetG || !SND.ac) return; const v = ok() ? (level === true ? 1 : level || 0) : 0, t = SND.ac.currentTime;
  SND.jetG.gain.setTargetAtTime(v * 0.16, t, 0.05); SND.jetR.gain.setTargetAtTime(v * 0.35, t, 0.05);
}

// called every frame from the game loop
function sndUpdate(dt, want, theme, lowHp) {
  if (!SND.ac) return;
  SND.want = want; sndAmbient(theme); sndAmbTick(dt);
  if (lowHp) { SND.beatT -= dt; if (SND.beatT <= 0) { SND.beatT = 0.85; sfxHeart(); } } else SND.beatT = 0;
}
