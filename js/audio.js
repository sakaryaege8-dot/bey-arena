// Bütün sesler WebAudio ile anlık üretilir, dosya yok.
import { TOPS } from './tops.js';

let ctx, master, noise;
const hums = [];
export let muted = localStorage.getItem('bey-mute') === '1';

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.7;
  master.connect(comp).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (let i = 0; i < 2; i++) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), n = ctx.createBufferSource(), ng = ctx.createGain();
    o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 1.5; g.gain.value = 0;
    n.buffer = noise; n.loop = true; ng.gain.value = 0.35;
    o.connect(f); n.connect(ng).connect(f); f.connect(g).connect(master);
    o.start(); n.start();
    hums.push({ o, f, g });
  }
}

export function toggleMute() {
  muted = !muted; localStorage.setItem('bey-mute', muted ? '1' : '0');
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.03);
  return muted;
}

function tone(freq, dur, vol, type = 'sine', to = freq, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}

function hiss(dur, vol, f0, f1, q = 1, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}

// Ortam sesi: süzülmüş gürültü + yavaş dalga  [frekans, keskinlik, seviye, dalga hızı, uğultu frekansı]
const AMB = { salon: [700, 0.5, 0.03, 0.35, 0], volkan: [130, 0.7, 0.2, 0.23, 41], buzul: [900, 3, 0.05, 0.13, 0], neon: [4200, 0.4, 0.028, 0.5, 60], tapinak: [2300, 1.2, 0.022, 0.2, 0], uzay: [240, 2, 0.05, 0.09, 55] };
let amb = null, ambId = '';
export function ambient(id) {
  if (!ctx || id === ambId) return;
  ambId = id;
  if (!amb) {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(), o = ctx.createOscillator(), og = ctx.createGain();
    n.buffer = noise; n.loop = true; f.type = 'bandpass'; g.gain.value = lg.gain.value = og.gain.value = 0; o.type = 'triangle';
    n.connect(f).connect(g).connect(master); l.connect(lg).connect(g.gain); o.connect(og).connect(master); n.start(); l.start(); o.start();
    amb = { f, g, l, lg, o, og };
  }
  const a = AMB[id] || [500, 1, 0, 0.2, 0], t = ctx.currentTime;
  amb.f.frequency.setTargetAtTime(a[0], t, 0.3); amb.f.Q.setTargetAtTime(a[1], t, 0.3); amb.g.gain.setTargetAtTime(a[2], t, 0.5); amb.lg.gain.setTargetAtTime(a[2] * 0.45, t, 0.5);
  amb.l.frequency.setTargetAtTime(a[3], t, 0.2); amb.o.frequency.setTargetAtTime(a[4] || 50, t, 0.2); amb.og.gain.setTargetAtTime(a[4] ? 0.035 : 0, t, 0.5);
}

export function hum(view) {
  if (!ctx) return;
  hums.forEach(({ o, f, g }, i) => {
    const t = view && view.tops[i], on = t && t.state === 'play', s = on ? t.spin / 100 : 0;
    const now = ctx.currentTime;
    o.frequency.setTargetAtTime(55 + s * 130 + i * 9, now, 0.05);
    f.frequency.setTargetAtTime(250 + s * 1100, now, 0.05);
    g.gain.setTargetAtTime(on ? 0.02 + s * 0.035 : 0, now, 0.08);
  });
}

export const beep = (hi) => (hi ? (tone(880, 0.5, 0.22, 'square'), tone(1320, 0.5, 0.12, 'square')) : tone(440, 0.14, 0.2, 'square'));
export const click = () => tone(620, 0.06, 0.12, 'triangle', 900);

export function sound(e) {
  const v = Math.min(1, (e.v || 0) / 32);
  switch (e.e) {
    case 'hit': {
      const b = 700 + Math.random() * 500;
      [1, 1.47, 2.09, 2.76, 3.9].forEach((m, k) => tone(b * m, 0.12 + v * 0.5 / (k + 1), (0.05 + v * 0.16) / (k * 0.6 + 1), k % 2 ? 'triangle' : 'sine'));
      hiss(0.09, 0.15 + v * 0.5, 3200, 1200);
      if (v > 0.5) tone(130, 0.25, v * 0.5, 'sine', 45);
      break;
    }
    case 'wall': tone(210, 0.12, 0.08 + v * 0.2, 'triangle', 90); break;
    case 'land': tone(120, 0.2, 0.3, 'sine', 50); break;
    case 'launch': hiss(0.35, 0.5, 700, 5000, 2); break;
    case 'dash': hiss(0.28, 0.42, 700, 4200, 1.2); tone(95, 0.2, 0.3, 'sine', 190); break;
    case 'guard': tone(420, 0.22, 0.14, 'triangle', 880); hiss(0.18, 0.16, 1800, 4200, 3); break;
    case 'block': tone(190, 0.22, 0.4, 'triangle', 95); tone(620, 0.16, 0.14, 'sine', 420); hiss(0.1, 0.35, 1600, 700); break;
    case 'parry': [1, 1.5, 2.02, 3.01, 4.2].forEach((m, k) => tone(1050 * m, 0.9 / (k * 0.5 + 1), 0.22 / (k * 0.4 + 1), k % 2 ? 'triangle' : 'sine')); tone(120, 0.4, 0.8, 'sine', 38); hiss(0.3, 0.7, 7000, 1500, 0.7); break;
    case 'cast': tone(70, 1.15, 0.3, 'sawtooth', 620); tone(140, 1.15, 0.16, 'square', 1240); hiss(1.15, 0.28, 250, 6500, 1.4); for (let k = 0; k < 9; k++) tone(500 + k * 130, 0.1, 0.05, 'triangle', 900 + k * 160, 0.1 + k * 0.11); break;
    case 'special':
      if (TOPS[e.v]?.id === 'drago') { tone(160, 2.3, 0.28, 'sawtooth', 90); tone(320, 2.3, 0.14, 'square', 210); for (let k = 0; k < 9; k++) hiss(0.34, 0.5, 2600, 1400, 0.7, k * 0.25); }
      tone(75, 0.9, 0.75, 'sine', 30); hiss(0.7, 0.7, 5000, 250, 0.5); tone(240, 0.5, 0.2, 'sawtooth', 60); break;
    case 'clash': [1, 1.41, 2.2, 3.3].forEach((m, k) => tone(520 * m, 0.9 / (k * 0.5 + 1), 0.2, 'triangle')); hiss(0.5, 0.9, 5200, 700, 0.6); tone(85, 0.7, 0.9, 'sine', 32); tone(110, 2.2, 0.16, 'sawtooth', 440); break;
    case 'mash': tone(380 + Math.min(20, e.v) * 38, 0.09, 0.15, e.i ? 'triangle' : 'square', 700 + e.v * 40); hiss(0.07, 0.3, 3800, 1800, 1); break;
    case 'clashEnd': tone(100, 1, 1, 'sine', 26); hiss(0.9, 1, 4500, 140, 0.4); [660, 880, 1320].forEach((f, k) => tone(f, 0.3, 0.13, 'square', f, 0.12 + k * 0.08)); break;
    case 'venom': for (let k = 0; k < 3; k++) hiss(0.35, 0.5, 6500 - k * 900, 2500, 3, k * 0.05); if (e.v) { tone(130, 0.3, 0.6, 'sawtooth', 45); tone(900, 0.5, 0.12, 'sine', 180, 0.06); } break;
    case 'pulse': tone(70, 0.5, 0.6, 'sine', 45); hiss(0.5, 0.45, 900, 200, 0.6); break;
    case 'nova': tone(95, 1.5, 1, 'sine', 22); hiss(1.5, 1, 2200, 80, 0.4); hiss(0.3, 0.8, 6000, 900, 0.5); [330, 440, 660].forEach((f) => tone(f, 1.1, 0.1, 'triangle', f * 1.5)); break;
    case 'mirage': tone(1200 + e.v * 180, 0.16, 0.16, 'square', 300); hiss(0.18, 0.5, 5200, 1500, 1); tone(90, 0.2, 0.4, 'sine', 45); break;
    case 'slash': hiss(0.2, 0.55, 1200, 6500, 1.6); if (e.v) { [1, 1.5, 2.3, 3.1].forEach((m, k) => tone(820 * m, 0.5 / (k + 1), 0.16, 'triangle')); tone(90, 0.3, 0.6, 'sine', 40); } break;
    case 'feather': hiss(0.1, 0.25, 5000, 8000, 3); tone(1700 + Math.random() * 500, 0.09, 0.07, 'triangle', 900); break;
    case 'ram': hiss(0.4, 0.7, 700, 6000, 0.8); tone(110, 0.4, 0.5, 'sawtooth', 420); break;
    case 'bite': tone(170, 0.55, 0.45, 'sawtooth', 48); hiss(0.45, 0.7, 2600, 280, 0.7); tone(75, 0.4, 0.6, 'sine', 32); break;
    case 'burst': hiss(0.7, 0.9, 4000, 300, 0.5); tone(160, 0.6, 0.7, 'sine', 32); for (let k = 0; k < 6; k++) tone(900 + Math.random() * 2200, 0.2, 0.09, 'triangle', 400, 0.08 + k * 0.07); break;
    case 'out': hiss(0.5, 0.45, 2500, 300); tone(420, 0.6, 0.2, 'sawtooth', 70); break;
    case 'stop': tone(300, 0.5, 0.2, 'triangle', 70); break;
    case 'point': [523, 659, 784].forEach((f, k) => tone(f, 0.25, 0.14, 'square', f, 0.25 + k * 0.1)); break;
    case 'match': [523, 659, 784, 1047, 784, 1047].forEach((f, k) => tone(f, k > 4 ? 0.7 : 0.2, 0.16, 'square', f, k * 0.13)); break;
  }
}
