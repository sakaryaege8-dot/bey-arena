// Oyunun tüm kuralları ve fiziği. DOM veya three.js bilmez; Node içinde de çalışır.
import { TOPS } from './tops.js';

export const R = 10;            // arena yarıçapı
export const TR = 1.15;         // topaç yarıçapı
export const STEP = 1 / 120;
export const WIN = 3;           // maçı kazandıran puan
export const COUNTDOWN = 3;
export const LAUNCH_TIME = 5;
export const DASH_CD = 1.4;
export const GAPS = [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6]; // çıkış ağızları
export const GAP_HALF = 0.24;

export const bowlY = (r) => 0.028 * r * r;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const inGap = (a) => GAPS.some((g) => Math.abs(wrap(a - g)) < GAP_HALF);

// Fırlatma göstergesi: 0→1→0 üçgen dalga
export function gauge(t) {
  const p = (t / 1.15) % 1;
  return p < 0.5 ? p * 2 : 2 - p * 2;
}

const newTop = (kind) => ({
  kind, x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0,
  spin: 0, energy: 0, lock: 100,
  dashCd: 0, dashT: 0, special: 0, stun: 0, boost: 0,
  launched: false, power: 0,
  state: 'wait',               // wait | play | stop | out | burst
  mx: 0, mz: 0, wantDash: 0, wantSpecial: 0,
});

export class Sim {
  constructor(kinds, rng = Math.random) {
    this.rng = rng;
    this.kinds = kinds;
    this.score = [0, 0];
    this.round = 0;
    this.events = [];
    this.winner = -1;
    this.nextRound();
  }

  emit(e, i, x, z, v) { this.events.push({ e, i, x, z, v }); }

  setPhase(p) { this.phase = p; this.t = 0; }

  nextRound() {
    this.round++;
    const energy = this.tops ? this.tops.map((t) => t.energy * 0.5) : [0, 0];
    this.tops = this.kinds.map(newTop);
    this.tops.forEach((t, i) => { t.x = i ? 6 : -6; t.energy = energy[i]; });
    this.freeze = 0;
    this.roundWinner = -1;
    this.setPhase('ready');
  }

  move(i, x, z) {
    const l = Math.hypot(x, z);
    const k = l > 1 ? 1 / l : 1;
    this.tops[i].mx = x * k;
    this.tops[i].mz = z * k;
  }

  dash(i) { this.tops[i].wantDash = 0.15; }
  special(i) { this.tops[i].wantSpecial = 0.15; }

  launch(i, power) {
    const t = this.tops[i];
    if (this.phase !== 'launch' || t.launched) return;
    t.launched = true;
    t.power = clamp(power, 0, 1);
    this.emit('launch', i, t.x, t.z, t.power);
  }

  step(dt = STEP) {
    this.t += dt;
    switch (this.phase) {
      case 'ready':
        if (this.t >= COUNTDOWN) { this.setPhase('launch'); this.emit('go', -1, 0, 0, 0); }
        break;
      case 'launch':
        if (this.t >= LAUNCH_TIME) for (let i = 0; i < 2; i++) this.launch(i, 0.3);
        if (this.tops.every((t) => t.launched)) this.startBattle();
        break;
      case 'battle':
        if (this.freeze > 0) { this.freeze -= dt; break; }
        this.battle(dt);
        break;
      case 'roundEnd':
        this.battle(dt);
        if (this.t >= 3) {
          const w = this.score.findIndex((s) => s >= WIN);
          if (w >= 0) { this.winner = w; this.setPhase('matchEnd'); this.emit('match', w, 0, 0, 0); }
          else this.nextRound();
        }
        break;
      case 'matchEnd':
        this.battle(dt);
        break;
    }
  }

  startBattle() {
    this.tops.forEach((t, i) => {
      const s = i ? -1 : 1;
      t.state = 'play';
      t.spin = 62 + 38 * t.power;
      if (t.power > 0.93) { t.energy = Math.min(100, t.energy + 20); this.emit('perfect', i, t.x, t.z, 0); }
      t.y = 5;
      t.vz = s * (5 + 5 * t.power);
      t.vx = s * 2;
    });
    this.setPhase('battle');
  }

  battle(dt) {
    const T = this.tops;
    for (let i = 0; i < 2; i++) this.moveTop(i, dt);
    if (T[0].state === 'play' && T[1].state === 'play') this.collide();
    for (let i = 0; i < 2; i++) this.checkTop(i);
    if (this.phase === 'battle') this.judge();
  }

  moveTop(i, dt) {
    const t = this.tops[i], o = this.tops[1 - i], S = TOPS[t.kind];
    if (t.state === 'wait') return;
    if (t.state === 'out') {
      t.vy -= 30 * dt;
      t.x += t.vx * dt; t.z += t.vz * dt; t.y += t.vy * dt;
      if (t.y < -1) { t.y = -1; t.vy *= -0.35; t.vx *= 0.6; t.vz *= 0.6; t.spin *= 0.6; }
      return;
    }
    for (const k of ['dashCd', 'dashT', 'special', 'stun', 'boost', 'wantDash', 'wantSpecial']) t[k] = Math.max(0, t[k] - dt);

    const sf = t.spin / 100, r = Math.hypot(t.x, t.z);
    // Çanak eğimi: her zaman merkeze çeker
    let ax = -2.3 * t.x, az = -2.3 * t.z;

    if (t.state === 'play') {
      // Dönüşün yarattığı doğal yörünge
      if (r > 0.4) {
        const sw = S.swirl * sf * Math.min(1, r / 3);
        ax += (-t.z / r) * sw; az += (t.x / r) * sw;
      }
      const ctrl = t.stun > 0 ? 0 : 0.35 + 0.65 * Math.min(1, sf * 1.4);
      const acc = S.accel * ctrl * (t.boost > 0 ? 1.45 : 1);
      ax += t.mx * acc; az += t.mz * acc;

      const fighting = o.state === 'play';
      const dx = o.x - t.x, dz = o.z - t.z, d = Math.hypot(dx, dz) || 1;
      if (this.phase === 'battle') {
        if (t.wantDash > 0 && t.dashCd <= 0 && t.stun <= 0) this.doDash(i, dx / d, dz / d);
        if (t.wantSpecial > 0 && t.energy >= 100 && t.stun <= 0 && fighting) this.doSpecial(i);
      }
      if (t.special > 0 && fighting) {
        if (S.id === 'ejder') { ax += (dx / d) * 75; az += (dz / d) * 75; }
        if (S.id === 'anka') {
          t.spin = Math.min(100, t.spin + 2.5 * dt);
          if (d < 7.5 && o.y < 3.5) {
            const f = 30 * (1 - d / 9);
            o.vx += (dx / d) * f * dt; o.vz += (dz / d) * f * dt;
          }
        }
      }
      if (this.phase === 'battle') {
        const moving = Math.hypot(t.mx, t.mz) > 0.2 ? 0.5 : 0;
        t.spin = Math.max(0, t.spin - (S.drain + moving) * dt);
        t.energy = Math.min(100, t.energy + 2.2 * dt);
      }
    }

    t.vx += ax * dt; t.vz += az * dt;
    const drag = Math.exp(-(t.state === 'stop' ? 3 : t.dashT > 0 ? 0.6 : 1.5) * dt);
    t.vx *= drag; t.vz *= drag;
    const v = Math.hypot(t.vx, t.vz), cap = 27;
    if (v > cap) { t.vx *= cap / v; t.vz *= cap / v; }
    t.x += t.vx * dt; t.z += t.vz * dt;

    const g = bowlY(Math.hypot(t.x, t.z));
    if (t.y > g + 0.02) {
      t.vy -= 38 * dt; t.y += t.vy * dt;
      if (t.y <= g) {
        t.y = g;
        if (t.vy < -5) { this.emit('land', i, t.x, t.z, -t.vy); t.vy *= -0.25; t.y += 0.03; } else t.vy = 0;
      }
    } else { t.y = g; t.vy = 0; }

    this.walls(i);
  }

  walls(i) {
    const t = this.tops[i], r = Math.hypot(t.x, t.z), lim = R - TR;
    if (r < lim) return;
    const nx = t.x / r, nz = t.z / r, vn = t.vx * nx + t.vz * nz;
    if (inGap(Math.atan2(t.z, t.x)) && (vn > 6.5 || r > lim + 0.35)) {
      // Çıkış ağzı: yeterince hızlıysa dışarı uçar
      if (r > R + 0.3) {
        if (this.phase === 'battle' && t.state === 'play') {
          t.state = 'out'; t.vy = 3;
          this.emit('out', i, t.x, t.z, vn);
        } else this.bounce(t, nx, nz, vn, lim);
      }
      return;
    }
    if (vn > 3) this.emit('wall', i, nx * R, nz * R, vn);
    if (t.state === 'play' && this.phase === 'battle' && vn > 0) t.spin = Math.max(0, t.spin - vn * 0.05);
    this.bounce(t, nx, nz, vn, lim);
  }

  bounce(t, nx, nz, vn, lim) {
    t.x = nx * lim; t.z = nz * lim;
    if (vn > 0) { t.vx -= nx * vn * 1.75; t.vz -= nz * vn * 1.75; }
  }

  doDash(i, dx, dz) {
    const t = this.tops[i], l = Math.hypot(t.mx, t.mz);
    if (l > 0.2) { dx = t.mx / l; dz = t.mz / l; }
    // Yan hızı kırıp yeni yöne atıl
    t.vx = t.vx * 0.35 + dx * 15; t.vz = t.vz * 0.35 + dz * 15;
    t.dashT = 0.35; t.dashCd = DASH_CD; t.wantDash = 0;
    t.spin = Math.max(1, t.spin - 1.6);
    this.emit('dash', i, t.x, t.z, 0);
  }

  doSpecial(i) {
    const t = this.tops[i], o = this.tops[1 - i], id = TOPS[t.kind].id;
    t.energy = 0; t.wantSpecial = 0;
    if (id === 'ejder') t.special = 1.5;
    if (id === 'kale') t.special = 3.5;
    if (id === 'anka') t.special = 3;
    if (id === 'kurt') {
      t.special = 2.6; t.boost = 2.6;
      o.stun = 1.3; o.vx *= 0.25; o.vz *= 0.25;
      this.hurt(1 - i, 4, 5);
    }
    this.emit('special', i, t.x, t.z, t.kind);
  }

  hurt(i, spin, lock) {
    const t = this.tops[i];
    if (this.phase !== 'battle') return;
    t.spin = Math.max(0, t.spin - spin);
    t.lock = Math.max(0, t.lock - lock);
  }

  collide() {
    const [a, b] = this.tops;
    if (Math.abs(a.y - b.y) > 1.1) return;
    let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (d >= TR * 2) return;
    if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
    const nx = dx / d, nz = dz / d, push = (TR * 2 - d) / 2;
    a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;

    const va = a.vx * nx + a.vz * nz;       // a'nın b'ye doğru hızı
    const vb = -(b.vx * nx + b.vz * nz);    // b'nin a'ya doğru hızı
    const closing = va + vb;
    if (closing <= 0) return;

    const T = [a, b], V = [Math.max(0, va), Math.max(0, vb)];
    const S = T.map((t) => TOPS[t.kind]);
    const shield = T.map((t, i) => t.special > 0 && S[i].id === 'kale');
    const meteor = T.map((t, i) => t.special > 0 && S[i].id === 'ejder');
    const m = T.map((t, i) => S[i].mass * (shield[i] ? 3 : 1));

    // Dönen kenarlar birbirini fazladan iter
    const kick = 1.5 + 3 * (a.spin + b.spin) / 200 + (meteor[0] || meteor[1] ? 8 : 0) + (shield[0] || shield[1] ? 5 : 0);
    const J = (1.75 * closing + kick) / (1 / m[0] + 1 / m[1]);
    a.vx -= nx * J / m[0]; a.vz -= nz * J / m[0];
    b.vx += nx * J / m[1]; b.vz += nz * J / m[1];
    const tk = 1.6 * (a.spin + b.spin) / 200 * Math.min(1, closing / 6);
    a.vx += nz * tk; a.vz -= nx * tk; b.vx -= nz * tk; b.vz += nx * tk;

    for (let i = 0; i < 2; i++) {
      const j = 1 - i, t = T[i], o = T[j];
      let dmg = (V[j] * 0.62 + closing * 0.1) * S[j].atk / S[i].def * (0.5 + 0.5 * o.spin / 100);
      if (o.dashT > 0) dmg *= 1.25;
      if (meteor[j]) dmg = Math.max(dmg, 9) * 1.7;
      if (shield[j]) dmg += closing * 0.25;
      if (shield[i]) dmg *= 0.35;
      this.hurt(i, dmg * 0.36, dmg * 0.62);
      t.energy = Math.min(100, t.energy + closing * 0.4 + dmg * 0.3);
    }
    for (let i = 0; i < 2; i++) if (meteor[i]) T[i].special = 0;
    if (closing > 13) this.freeze = 0.07;
    this.emit('hit', -1, (a.x + b.x) / 2, (a.z + b.z) / 2, closing);
  }

  checkTop(i) {
    const t = this.tops[i];
    if (t.state !== 'play' || this.phase !== 'battle') return;
    if (t.lock <= 0) { t.state = 'burst'; t.spin = 0; this.emit('burst', i, t.x, t.z, 0); }
    else if (t.spin <= 0) { t.state = 'stop'; this.emit('stop', i, t.x, t.z, 0); }
  }

  judge() {
    const dead = this.tops.map((t) => t.state !== 'play');
    if (!dead[0] && !dead[1]) return;
    if (dead[0] && dead[1]) this.emit('draw', -1, 0, 0, 0);
    else {
      const l = dead[0] ? 0 : 1, w = 1 - l, pts = this.tops[l].state === 'stop' ? 1 : 2;
      this.score[w] += pts;
      this.roundWinner = w;
      this.emit('point', w, 0, 0, pts);
    }
    this.setPhase('roundEnd');
  }

  takeEvents() { const e = this.events; this.events = []; return e; }

  view() {
    return {
      phase: this.phase, t: this.t, round: this.round, score: [...this.score], winner: this.winner,
      tops: this.tops.map((t) => ({
        kind: t.kind, x: t.x, y: t.y, z: t.z, vx: t.vx, vz: t.vz, spin: t.spin, energy: t.energy, lock: t.lock,
        dashCd: t.dashCd, dashT: t.dashT, special: t.special, stun: t.stun, state: t.state, launched: t.launched,
      })),
    };
  }
}

// ---- Ağ için küçük paketler ----
const PH = ['ready', 'launch', 'battle', 'roundEnd', 'matchEnd'];
const ST = ['wait', 'play', 'stop', 'out', 'burst'];
const NUM = ['kind', 'x', 'y', 'z', 'vx', 'vz', 'spin', 'energy', 'lock', 'dashCd', 'dashT', 'special', 'stun'];
const rd = (v) => Math.round(v * 1000) / 1000;

export const pack = (v) => [PH.indexOf(v.phase), rd(v.t), v.round, v.score, v.winner,
  v.tops.map((t) => [...NUM.map((k) => rd(t[k])), ST.indexOf(t.state), t.launched ? 1 : 0])];

export const unpack = (p) => ({
  phase: PH[p[0]], t: p[1], round: p[2], score: p[3], winner: p[4],
  tops: p[5].map((a) => {
    const t = {};
    NUM.forEach((k, i) => { t[k] = a[i]; });
    t.state = ST[a[NUM.length]]; t.launched = !!a[NUM.length + 1];
    return t;
  }),
});

export function lerpView(a, b, f) {
  if (a.phase !== b.phase || a.round !== b.round) return f < 1 ? a : b;
  const v = { ...b, t: a.t + (b.t - a.t) * f };
  v.tops = b.tops.map((tb, i) => {
    const ta = a.tops[i], t = { ...tb };
    if (ta.state === 'wait') return t;
    for (const k of ['x', 'y', 'z', 'spin', 'energy', 'lock', 'dashCd']) t[k] = ta[k] + (tb[k] - ta[k]) * f;
    return t;
  });
  return v;
}
