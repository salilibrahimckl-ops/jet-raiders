// Jet Raiders — synthesised sound (no audio files needed)
'use strict';
const SND = { ac: null, on: true, noise: null, master: null, jetG: null };

function sndInit() {
  if (SND.ac) { if (SND.ac.state === 'suspended') SND.ac.resume(); return; }
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    SND.ac = ac; SND.master = ac.createGain(); SND.master.gain.value = (typeof SET !== 'undefined' ? SET.vol : 0.7) * 0.8; SND.master.connect(ac.destination);
    const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    SND.noise = b;
    // looping jet hiss
    const src = ac.createBufferSource(); src.buffer = b; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.7;
    SND.jetG = ac.createGain(); SND.jetG.gain.value = 0;
    src.connect(f); f.connect(SND.jetG); SND.jetG.connect(SND.master); src.start();
  } catch (e) { SND.ac = null; }
}

function noiseHit(dur, freq, vol, type, q) {
  const ac = SND.ac; if (!ac || !SND.on) return;
  const t = ac.currentTime, s = ac.createBufferSource(); s.buffer = SND.noise;
  const f = ac.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq; if (q) f.Q.value = q;
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(SND.master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
function tone(freq, dur, vol, type, slide) {
  const ac = SND.ac; if (!ac || !SND.on) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(SND.master); o.start(t); o.stop(t + dur + 0.02);
}

function sfxShot(w, vol) {
  vol = vol == null ? 1 : vol; if (vol < 0.03) return;
  switch (w) {
    case 'pistol': noiseHit(0.12, 2600, 0.5 * vol); tone(320, 0.06, 0.12 * vol, 'square', 120); break;
    case 'smg': noiseHit(0.07, 3200, 0.35 * vol); break;
    case 'rifle': noiseHit(0.1, 2200, 0.45 * vol); tone(200, 0.05, 0.1 * vol, 'sawtooth', 90); break;
    case 'shotgun': noiseHit(0.3, 1400, 0.8 * vol); tone(110, 0.15, 0.2 * vol, 'sawtooth', 50); break;
    case 'sniper': noiseHit(0.45, 1800, 0.9 * vol); tone(160, 0.25, 0.25 * vol, 'sawtooth', 40); break;
    case 'laser': tone(1400, 0.18, 0.18 * vol, 'sawtooth', 300); break;
    case 'rocket': noiseHit(0.5, 700, 0.6 * vol); break;
    case 'nade': tone(500, 0.08, 0.12 * vol, 'triangle', 300); break;
  }
}
function sfxBoom(vol) { vol = vol == null ? 1 : vol; noiseHit(0.9, 500, 1.1 * vol); tone(70, 0.6, 0.5 * vol, 'sine', 30); }
function sfxHit(hs) { tone(hs ? 1500 : 1100, 0.05, 0.12, 'square'); }
function sfxHurt() { tone(220, 0.12, 0.15, 'square', 120); }
function sfxPick() { tone(660, 0.07, 0.15, 'triangle'); setTimeout(() => tone(990, 0.09, 0.15, 'triangle'), 70); }
function sfxDie() { tone(400, 0.5, 0.2, 'sawtooth', 60); }
function sfxFlag() { tone(523, 0.12, 0.18, 'triangle'); setTimeout(() => tone(659, 0.12, 0.18, 'triangle'), 120); setTimeout(() => tone(784, 0.2, 0.18, 'triangle'), 240); }
function sfxReload() { tone(300, 0.04, 0.1, 'square'); setTimeout(() => tone(450, 0.04, 0.1, 'square'), 120); }
function sfxJet(on) { if (!SND.jetG || !SND.ac) return; SND.jetG.gain.setTargetAtTime(on && SND.on ? 0.22 : 0, SND.ac.currentTime, 0.05); }
