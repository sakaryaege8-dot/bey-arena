// Bütün sesler WebAudio ile anlık üretilir, dosya yok.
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
  const v = Math.min(1, (e.v || 0) / 18);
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
    case 'dash': hiss(0.22, 0.3, 900, 3000, 1.5); break;
    case 'special': tone(180, 0.7, 0.2, 'sawtooth', 900); hiss(0.8, 0.45, 400, 5000, 0.8); tone(70, 0.6, 0.5, 'sine', 40); break;
    case 'burst': hiss(0.7, 0.9, 4000, 300, 0.5); tone(160, 0.6, 0.7, 'sine', 32); for (let k = 0; k < 6; k++) tone(900 + Math.random() * 2200, 0.2, 0.09, 'triangle', 400, 0.08 + k * 0.07); break;
    case 'out': hiss(0.5, 0.45, 2500, 300); tone(420, 0.6, 0.2, 'sawtooth', 70); break;
    case 'stop': tone(300, 0.5, 0.2, 'triangle', 70); break;
    case 'point': [523, 659, 784].forEach((f, k) => tone(f, 0.25, 0.14, 'square', f, 0.25 + k * 0.1)); break;
    case 'match': [523, 659, 784, 1047, 784, 1047].forEach((f, k) => tone(f, k > 4 ? 0.7 : 0.2, 0.16, 'square', f, k * 0.13)); break;
  }
}
