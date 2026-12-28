// Oyunun tüm kuralları ve fiziği. DOM veya three.js bilmez; Node içinde de çalışır.
import { TOPS } from './tops.js';

export const R = 19;            // arena yarıçapı
export const TR = 1.15;         // topaç yarıçapı
export const STEP = 1 / 120;
export const WIN = 3;           // maçı kazandıran puan
export const COUNTDOWN = 3;
export const LAUNCH_TIME = 5;
export const CAST = 1.15;          // ultimate hazırlık süresi
export const VMAX = 48;
export const CLASH_T = 2.4;        // düello süresi
export const CLASH_LEAD = 10;      // bu farka ulaşan erken kazanır
const CLASH_SYNC = 0.12;           // iki saldırı en fazla bu kadar arayla başlamış olmalı (sn)
const CLASH_HEAD = 14;             // ikisi de rakibine en az bu hızla gelmeli: kafa kafaya
const CLASH_CD = 12;               // iki düello arasındaki en kısa süre
export const GUARD_T = 0.5;         // kalkanın açık kaldığı süre
export const PARRY_T = 0.18;       // ilk anlar: karşı vuruş
export const GUARD_CD = 1.4;
const PARRY_SPIN = 11;             // karşı vuruşun rakipten kopardığı dönüş (darbe şiddeti ayrıca eklenir)
const CLASH_SPIN = 24;             // düelloyu kaybedenin dönüş kaybı
const OPEN_T = 0.4;                // boşa giden savunmadan sonra açıkta kalma
const HS = 0.6;                     // çarpışma hızını hasara çeviren ölçek
export const GAPS = [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6]; // çıkış ağızları
export const GAP_HALF = 0.125;

export const BOWL = 0.0105;         // çanağın derinliği
export const bowlY = (r) => BOWL * r * r;
const OUT_V = 27;                  // çıkıştan düşmek için gereken dışa doğru hız
const DS = 0.33, DL = 0.56;          // darbenin dönüşe ve zırha etkisi
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Serap ikizlerinin dalış yönleri
export const MIRAGE = (k) => k * Math.PI / 2 + 0.5 + (k % 2) * 0.35;
export const inGap = (a) => GAPS.some((g) => Math.abs(wrap(a - g)) < GAP_HALF);

// Fırlatma göstergesi: 0→1→0 üçgen dalga
export function gauge(t) {
  const p = (t / 1.15) % 1;
  return p < 0.5 ? p * 2 : 2 - p * 2;
}

const newTop = (kind) => ({
  kind, x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0,
  spin: 0, energy: 0, lock: 100,
  dashCd: 0, dashT: 0, special: 0, stun: 0, cast: 0,
  aim: false, beam: 0, poison: 0, guard: 0, guardCd: 0, open: 0, blocked: false, last: null, dashAge: 9, zig: 0, strike: 0, hitCd: 0,
  launched: false, power: 0,
  state: 'wait',               // wait | play | stop | out | burst
  mx: 0, mz: 0, wantDash: 0, wantSpecial: 0, wantGuard: 0, guardLag: 0,
});

export class Sim {
  constructor(kinds, rng = Math.random, closed = false) {
    this.closed = closed;            // kapalı arena: çıkış ağızları duvar
    this.rng = rng;
    this.kinds = kinds;
    this.score = [0, 0];
    this.round = 0;
    this.events = [];
    this.winner = -1;
    this.nextRound();
  }

  emit(e, i, x, z, v, n = 0, k = 0) { this.events.push({ e, i, x, z, v, n, k }); }

  setPhase(p) { this.phase = p; this.t = 0; }

  nextRound() {
    this.round++;
    const energy = this.tops ? this.tops.map((t) => t.energy * 0.5) : [0, 0];
    this.tops = this.kinds.map(newTop);
    this.tops.forEach((t, i) => { t.x = i ? 11 : -11; t.energy = energy[i]; });
    this.freeze = 0; this.freezeCd = 0; this.clash = null; this.clashCd = 0;
    this.roundWinner = -1;
    this.setPhase('ready');
  }

  move(i, x, z) {
    const l = Math.hypot(x, z);
    const k = l > 1 ? 1 / l : 1;
    this.tops[i].mx = x * k;
    this.tops[i].mz = z * k;
  }

  dash(i) { if (this.clash) this.mash(i); else this.tops[i].wantDash = 0.15; }
  special(i) { if (!this.clash) this.tops[i].wantSpecial = 0.15; }

  // lag: misafirin ekranı ne kadar geriden geliyor (sn). Savunma onun gördüğü ana göre sayılır.
  guard(i, lag = 0) {
    const t = this.tops[i], h = t.last;
    if (this.clash || this.phase !== 'battle') return;
    t.wantGuard = 0.1; t.guardLag = clamp(lag, 0, 0.3);
    const gap = h ? h.t - (this.t - t.guardLag) : -1;
    if (gap < 0 || !h.can || t.state !== 'play') return;
    // Oyuncu kendi ekranında darbeden önce basmış: darbeyi geri al
    const o = this.tops[1 - i], dx = o.x - t.x, dz = o.z - t.z, d = Math.hypot(dx, dz) || 1, k = gap <= PARRY_T ? 1 : 0.55;
    t.last = null; t.wantGuard = 0; t.guardCd = GUARD_CD;
    t.spin += h.spin * k; t.lock += h.lock * k;
    if (k === 1 && o.state === 'play') this.parry(i, dx / d, dz / d, h.v, h.lock / DL); else this.emit('block', i, t.x + dx / d * TR, t.z + dz / d * TR, h.v, Math.atan2(dz, dx));
  }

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
        if (this.clash) this.stepClash(dt); else this.battle(dt);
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
      t.y = 7;
      t.vz = s * (9 + 9 * t.power);
      t.vx = s * 4;
    });
    this.setPhase('battle');
  }

  battle(dt) {
    const T = this.tops;
    this.freezeCd -= dt; this.clashCd -= dt;
    for (const t of T) t.dashAge += dt;
    // Biri ultimate hazırlarken rakibi ağır çekime girer
    const sd = [0, 1].map((i) => (T[1 - i].cast > 0 && T[i].cast <= 0 ? dt * 0.3 : dt));
    for (let i = 0; i < 2; i++) this.moveTop(i, sd[i]);
    if (T[0].state === 'play' && T[1].state === 'play') this.collide();
    for (let i = 0; i < 2; i++) this.checkTop(i);
    if (this.phase === 'battle') this.judge();
  }

  stop(sec) { if (this.freezeCd <= 0) { this.freeze = sec; this.freezeCd = 0.3; } }

  moveTop(i, dt) {
    const t = this.tops[i], o = this.tops[1 - i], S = TOPS[t.kind];
    if (t.state === 'wait') return;
    if (t.state === 'out') {
      t.vy -= 30 * dt;
      t.x += t.vx * dt; t.z += t.vz * dt; t.y += t.vy * dt;
      if (t.y < -1) { t.y = -1; t.vy *= -0.35; t.vx *= 0.6; t.vz *= 0.6; t.spin *= 0.6; }
      return;
    }
    const fight = this.phase === 'battle' && t.state === 'play' && o.state === 'play';
    if (!fight) t.cast = t.special = 0;
    const wasCast = t.cast, wasSpecial = t.special;
    for (const k of ['dashCd', 'dashT', 'special', 'stun', 'cast', 'hitCd', 'guardCd', 'open', 'wantDash', 'wantSpecial', 'wantGuard']) t[k] = Math.max(0, t[k] - dt);
    if (t.guard > 0) {
      t.guard = fight ? Math.max(0, t.guard - dt) : 0;
      if (t.guard <= 0 && fight && !t.blocked) t.open = OPEN_T;
    }
    if (wasCast > 0 && t.cast <= 0) this.release(i);
    if (t.poison > 0) { t.poison = fight ? Math.max(0, t.poison - dt) : 0; this.hurt(i, 0.75 * dt, 1.25 * dt); }

    const sf = t.spin / 100, r = Math.hypot(t.x, t.z);
    const dx = o.x - t.x, dz = o.z - t.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    // Çanak eğimi: her zaman merkeze çeker
    let ax = -1.95 * t.x, az = -1.95 * t.z, drag = t.state === 'stop' ? 3 : t.dashT > 0 ? 0.5 : t.guard > 0 ? 3 : 1.55;

    if (t.cast > 0) { ax = az = 0; drag = 7; } else if (t.state === 'play') {
      // Dönüşün yarattığı doğal yörünge
      if (r > 0.4) {
        const sw = S.swirl * sf * Math.min(1, r / 4);
        ax += (-t.z / r) * sw; az += (t.x / r) * sw;
      }
      const ctrl = t.stun > 0 ? 0 : 0.35 + 0.65 * Math.min(1, sf * 1.4);
      let acc = S.accel * ctrl * (t.guard > 0 || t.open > 0 ? 0.55 : 1);
      // Ters yöne basınca kenarları yere basar: keskin dönüş
      if (t.mx * t.vx + t.mz * t.vz < 0) acc *= 1.55;
      ax += t.mx * acc; az += t.mz * acc;
      if (this.phase === 'battle') {
        if (t.wantGuard > 0 && t.guardCd <= 0 && t.stun <= 0 && t.dashT <= 0 && t.special <= 0 && fight) this.doGuard(i);
        if (t.wantDash > 0 && t.dashCd <= 0 && t.stun <= 0 && t.guard <= 0 && t.open <= 0) this.doDash(i, ux, uz);
        if (t.wantSpecial > 0 && t.energy >= 100 && t.stun <= 0 && fight) this.doSpecial(i);
      }
      if (t.dashT > 0 && t.aim) this.steerDash(t, S, ux, uz, dt);
      if (t.special > 0 && S.id === 'drago') drag = 4.5;   // nefes sırasında ağırlaşır
      if (fight && wasSpecial > 0) this.runSpecial(i, dt, dx, dz, d);
    }
    if (this.phase === 'battle' && t.state === 'play' && t.cast <= 0) {
      const moving = Math.hypot(t.mx, t.mz) > 0.2 ? 0.5 : 0;
      t.spin = Math.max(0, t.spin - (S.drain + moving) * dt);
      t.energy = Math.min(100, t.energy + 2.4 * dt);
    }

    t.vx += ax * dt; t.vz += az * dt;
    const dr = Math.exp(-drag * dt);
    t.vx *= dr; t.vz *= dr;
    const v = Math.hypot(t.vx, t.vz);
    if (v > VMAX) { t.vx *= VMAX / v; t.vz *= VMAX / v; }
    t.x += t.vx * dt; t.z += t.vz * dt;

    const g = bowlY(Math.hypot(t.x, t.z));
    if (t.y > g + 0.02 || t.vy > 0) {
      t.vy -= 42 * dt; t.y += t.vy * dt;
      if (t.y <= g) {
        t.y = g;
        if (t.vy < -6) { this.emit('land', i, t.x, t.z, -t.vy); t.vy *= -0.25; t.y += 0.03; } else t.vy = 0;
      }
    } else { t.y = g; t.vy = 0; }

    this.walls(i);
  }

  walls(i) {
    const t = this.tops[i], r = Math.hypot(t.x, t.z), lim = R - TR;
    if (r < lim) return;
    const nx = t.x / r, nz = t.z / r, vn = t.vx * nx + t.vz * nz;
    if (!this.closed && t.cast <= 0 && inGap(Math.atan2(t.z, t.x)) && (vn > OUT_V || r > lim + 0.35)) {
      // Çıkış ağzı: yeterince hızlıysa dışarı uçar
      if (r > R + 0.3) {
        if (this.phase === 'battle' && t.state === 'play') {
          t.state = 'out'; t.vy = 5;
          this.emit('out', i, t.x, t.z, vn);
        } else this.bounce(t, nx, nz, vn, lim);
      }
      return;
    }
    if (vn > 6) this.emit('wall', i, nx * R, nz * R, vn, Math.atan2(nz, nx));
    if (t.state === 'play' && this.phase === 'battle' && vn > 0) t.spin = Math.max(0, t.spin - vn * 0.03);
    this.bounce(t, nx, nz, vn, lim);
  }

  bounce(t, nx, nz, vn, lim) {
    t.x = nx * lim; t.z = nz * lim;
    if (vn > 0) { t.vx -= nx * vn * 1.75; t.vz -= nz * vn * 1.75; }
  }

  // Savunma: kısa süreli kalkan. Tam zamanında açılırsa darbeyi geri çevirir.
  doGuard(i) {
    const t = this.tops[i];
    t.guard = GUARD_T - t.guardLag; t.guardCd = GUARD_CD; t.wantGuard = 0; t.blocked = false; t.open = 0;
    this.emit('guard', i, t.x, t.z, 0);
  }

  // Karşı vuruş: i savunan, (nx, nz) saldırana doğru
  parry(i, nx, nz, v, dmg) {
    const t = this.tops[i], o = this.tops[1 - i];
    t.guard = t.open = 0; t.blocked = true; t.guardCd = 0.5; t.dashCd = 0; t.hitCd = 0.12;
    t.energy = Math.min(100, t.energy + 14);
    t.vx = -nx * 3; t.vz = -nz * 3;
    o.vx = nx * 25; o.vz = nz * 25; o.dashT = 0; o.dashCd = Math.max(o.dashCd, 0.9);
    o.stun = Math.max(o.stun, 0.6);
    this.hurt(1 - i, PARRY_SPIN + dmg * 0.55 * DS, dmg * 0.55 * DL);
    this.freezeCd = 0; this.stop(0.11);
    this.emit('parry', i, t.x + nx * TR, t.z + nz * TR, v, Math.atan2(nz, nx));
  }

  // Normal saldırı: her topacın atılışı farklı
  doDash(i, ux, uz) {
    const t = this.tops[i], S = TOPS[t.kind], K = S.skill, l = Math.hypot(t.mx, t.mz);
    let dx = ux, dz = uz;
    t.aim = true;
    if (l > 0.2) {
      const mx = t.mx / l, mz = t.mz / l;
      // Rakibe doğru basılıyorsa kilitlen, başka yöne basılıyorsa kaçış atılması
      if (mx * ux + mz * uz < 0.45) { dx = mx; dz = mz; t.aim = false; }
    }
    if (t.aim && S.id === 'serap') {
      const a = (this.rng() < 0.5 ? -1 : 1) * 0.6, c = Math.cos(a), s = Math.sin(a);
      [dx, dz] = [dx * c - dz * s, dx * s + dz * c];
    }
    t.zig = S.id === 'serap' ? 1 : 0;
    t.vx = t.vx * 0.15 + dx * K.speed; t.vz = t.vz * 0.15 + dz * K.speed;
    t.dashT = K.dur; t.dashAge = 0; t.dashCd = K.cd; t.wantDash = 0;
    t.spin = Math.max(1, t.spin - K.cost);
    this.emit('dash', i, t.x, t.z, K.speed, Math.atan2(dz, dx));
  }

  steerDash(t, S, ux, uz, dt) {
    const v = Math.hypot(t.vx, t.vz) || 1;
    if (S.id === 'serap') {
      // Zikzak: yolun yarısında birden rakibe kırılır
      if (t.zig && t.dashT < S.skill.dur * 0.62) { t.zig = 0; t.vx = ux * v; t.vz = uz * v; }
      return;
    }
    if (S.id === 'kobra') {
      // Yılan gibi kıvrılarak yaklaşır
      const a = 0.85 * Math.cos(t.dashT * 24), c = Math.cos(a), s = Math.sin(a);
      t.vx = (ux * c - uz * s) * v; t.vz = (ux * s + uz * c) * v;
      return;
    }
    const f = 1 - Math.exp(-5 * dt);
    let nx = t.vx / v + (ux - t.vx / v) * f, nz = t.vz / v + (uz - t.vz / v) * f;
    const n = Math.hypot(nx, nz) || 1;
    t.vx = nx / n * v; t.vz = nz / n * v;
  }

  // Ultimate: önce enerji toplama, sonra release()
  doSpecial(i) {
    const t = this.tops[i];
    t.energy = 0; t.wantSpecial = 0; t.dashT = t.guard = t.open = 0; t.cast = CAST;
    this.emit('cast', i, t.x, t.z, t.kind);
  }

  release(i) {
    const t = this.tops[i], o = this.tops[1 - i], id = TOPS[t.kind].id;
    const dx = o.x - t.x, dz = o.z - t.z, d = Math.hypot(dx, dz) || 1;
    this.emit('special', i, t.x, t.z, t.kind);
    if (id === 'kobra') { t.special = 2.9; t.strike = 0.35; }
    if (id === 'drago') { t.special = 2.3; t.beam = Math.atan2(dz, dx); }
    if (id === 'gunes') { t.special = 2.6; t.strike = 0.4; }
    if (id === 'serap') { t.special = 2.5; t.strike = 0.45; t.zig = 0; }
    if (id === 'kilic') { t.special = 2.3; t.strike = 0.12; }
    if (id === 'kanat') { t.special = 2.5; t.strike = 0.25; t.zig = 0; }
    if (id === 'ayejder') { t.special = 1.9; t.strike = 0.75; }
  }

  runSpecial(i, dt, dx, dz, d) {
    const t = this.tops[i], o = this.tops[1 - i], id = TOPS[t.kind].id, ux = dx / d, uz = dz / d;
    if (id === 'kobra' && t.special > 0) {
      t.strike -= dt;
      if (t.strike <= 0) {
        t.strike += 0.85;
        const near = d < 14;
        this.emit('venom', i, o.x, o.z, near ? 1 : 0, Math.atan2(uz, ux));
        if (near) { o.poison = 3; o.stun = Math.max(o.stun, 0.35); o.vx = ux * 14; o.vz = uz * 14; this.ultHit(1 - i, 2.2, 4.6); this.stop(0.06); }
      }
    }
    if (id === 'drago' && t.special > 0) {
      // Işın rakibe doğru döner ama ani kaçışa yetişemez
      const want = Math.atan2(uz, ux), df = wrap(want - t.beam);
      t.beam = wrap(t.beam + clamp(df, -1.7 * dt, 1.7 * dt));
      const bx = Math.cos(t.beam), bz = Math.sin(t.beam);
      if (dx * bx + dz * bz > 0 && Math.abs(dx * bz - dz * bx) < 2.1) {
        o.vx += bx * 62 * dt; o.vz += bz * 62 * dt;
        this.ultHit(1 - i, 4.6 * dt, 9.5 * dt);
      }
    }
    if (id === 'gunes') {
      if (t.special > 0) {
        t.strike -= dt;
        if (t.strike <= 0) {
          t.strike += 0.45;
          this.emit('pulse', i, t.x, t.z, d);
          if (d < 10.5) { o.vx += ux * 11; o.vz += uz * 11; this.ultHit(1 - i, 1.2, 2.5); }
        }
      } else {
        this.emit('nova', i, t.x, t.z, 0);
        if (d < 12) { const f = 1 - 0.55 * d / 12; o.vx = ux * 40 * f; o.vz = uz * 40 * f; this.ultHit(1 - i, 7 * f, 14 * f); this.stop(0.12); }
      }
    }
    if (id === 'serap' && t.special > 0) {
      t.strike -= dt;
      if (t.strike <= 0 && t.zig < 5) {
        t.strike += 0.42;
        const k = t.zig++;
        if (k < 4) {
          const a = MIRAGE(k), ax = -Math.cos(a), az = -Math.sin(a);
          this.emit('mirage', i, o.x, o.z, k, Math.atan2(az, ax));
          o.vx = ax * 17; o.vz = az * 17; this.ultHit(1 - i, 1.6, 3.4); t.spin = Math.min(100, t.spin + 0.8);
        } else {
          t.vx = ux * 48; t.vz = uz * 48; t.dashT = 0.4; t.aim = true;
          this.emit('ram', i, t.x, t.z, d, Math.atan2(uz, ux));
        }
      }
    }
    if (id === 'kilic' && t.special > 0) {
      // Dev kılıç: her turda menzildekini biçer
      t.vx += ux * 50 * dt; t.vz += uz * 50 * dt;
      t.strike -= dt;
      if (t.strike <= 0) {
        t.strike += 0.42;
        const near = d < 7.4 && o.y < 4;
        this.emit('slash', i, t.x, t.z, near ? 1 : 0, Math.atan2(uz, ux));
        if (near) { o.vx = ux * 23 - uz * 12; o.vz = uz * 23 + ux * 12; this.ultHit(1 - i, 1.7, 3.6); this.stop(0.05); }
      }
    }
    if (id === 'kanat' && t.special > 0) {
      if (t.special > 0.5) {
        // Rakibin çevresinde ışık hızında tur
        const k = 1 - Math.exp(-9 * dt), rad = (d - 6) * 7;
        t.vx += (ux * rad - uz * 38 - t.vx) * k; t.vz += (uz * rad + ux * 38 - t.vz) * k;
        t.strike -= dt;
        if (t.strike <= 0) { t.strike += 0.24; this.emit('feather', i, t.x, t.z, d, Math.atan2(uz, ux)); if (d < 11) this.ultHit(1 - i, 0.7, 1.5); }
      } else if (!t.zig) {
        t.zig = 1; t.vx = ux * 48; t.vz = uz * 48; t.dashT = 0.45; t.aim = true;
        this.emit('ram', i, t.x, t.z, d, Math.atan2(uz, ux));
      }
    }
    if (id === 'ayejder') {
      t.strike -= dt;
      if (t.strike <= 0 && t.special > 0) {
        t.strike += 0.75;
        const near = d < 18 && o.y < 4;
        this.emit('bite', i, o.x, o.z, near ? 1 : 0, Math.atan2(uz, ux));
        if (near) {
          const s = t.special > 0.8 ? 1 : -1;
          o.vx = ux * 12 - uz * 19 * s; o.vz = uz * 12 + ux * 19 * s; o.stun = Math.max(o.stun, 0.3);
          this.ultHit(1 - i, 3.6, 7.5); t.spin = Math.min(100, t.spin + 3); this.stop(0.07);
        }
      }
    }
  }

  ultHit(i, spin, lock) {
    const t = this.tops[i], S = TOPS[t.kind];
    if (t.guard > 0) t.blocked = true;
    const k = (t.cast > 0 ? 0.4 : t.guard > 0 ? 0.6 : 1) / S.def;
    this.hurt(i, spin * k, lock * k);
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

    if (this.phase === 'battle' && this.clashCd <= 0 && Math.abs(a.dashAge - b.dashAge) <= CLASH_SYNC && va > CLASH_HEAD && vb > CLASH_HEAD
      && [a, b].every((t) => t.dashT > 0 && t.special <= 0 && t.cast <= 0)) {
      this.startClash(nx, nz, closing);
      return;
    }

    const T = [a, b], V = [Math.max(0, va), Math.max(0, vb)];
    const S = T.map((t) => TOPS[t.kind]);
    const lunge = T.map((t) => t.dashT > 0);
    for (let i = 0; i < 2; i++) {
      const j = 1 - i, s = i ? -1 : 1;
      if (T[i].guard > GUARD_T - PARRY_T && T[j].guard <= 0 && T[j].cast <= 0 && (lunge[j] || V[j] > 12)) {
        this.parry(i, nx * s, nz * s, closing, (V[j] * HS * 0.62 + closing * HS * 0.1) * S[j].atk * (lunge[j] ? S[j].skill.atk : 1));
        return;
      }
    }
    const m = T.map((t, i) => S[i].mass * (t.cast > 0 ? 4 : t.guard > 0 ? 2.2 : lunge[i] ? 1.5 : 1));

    // Dönen kenarlar birbirini fazladan iter; atılan taraf rakibi savurur
    let kick = 2.5 + 5 * (a.spin + b.spin) / 200;
    for (let i = 0; i < 2; i++) if (lunge[i]) kick += S[i].skill.push;
    const J = (1.6 * closing + kick) / (1 / m[0] + 1 / m[1]);
    a.vx -= nx * J / m[0]; a.vz -= nz * J / m[0];
    b.vx += nx * J / m[1]; b.vz += nz * J / m[1];
    // Dönüş yönündeki sürtünme ikisini de yana kaydırır
    const tk = 5 * (a.spin + b.spin) / 200 * Math.min(1, closing / 12);
    a.vx += nz * tk; a.vz -= nx * tk; b.vx -= nz * tk; b.vz += nx * tk;

    const c = closing * HS;
    for (let i = 0; i < 2; i++) {
      const j = 1 - i, t = T[i], o = T[j];
      let dmg = (V[j] * HS * 0.62 + c * 0.1) * S[j].atk / S[i].def * (0.5 + 0.5 * o.spin / 100);
      if (lunge[j]) dmg *= S[j].skill.atk;
      if (lunge[j] && o.special > 0 && (S[j].id === 'kanat' || S[j].id === 'serap')) dmg *= 1.8;
      if (t.cast > 0) dmg *= 0.4;
      if (lunge[i] && S[i].id === 'gunes') dmg *= 0.7;
      // Art arda sürtünmeler tam hasar vermesin
      if (t.hitCd > 0) dmg *= 0.35;
      const guarded = t.guard > 0;
      if (guarded) {
        dmg *= 0.45;
        if (closing > 8) { if (!t.blocked) this.emit('block', i, (a.x + b.x) / 2, (a.z + b.z) / 2, closing, i ? Math.atan2(-nz, -nx) : Math.atan2(nz, nx)); t.blocked = true; }
      } else if (t.open > 0) dmg *= 1.3;
      if (lunge[j] || V[j] > 12) t.last = { t: this.t, v: closing, spin: Math.min(t.spin, dmg * DS), lock: Math.min(t.lock, dmg * DL), can: !guarded && t.guardCd <= 0 && t.stun <= 0 && !lunge[i] && t.special <= 0 && t.cast <= 0 };
      this.hurt(i, dmg * DS, dmg * DL);
      if (!guarded && lunge[j] && closing > 14) {
        if (S[j].id === 'serap' || S[j].id === 'ayejder') { const st = Math.min(1.2, t.spin); this.hurt(i, st, 0); o.spin = Math.min(100, o.spin + st); }
        if (S[j].id === 'kobra') t.poison = Math.max(t.poison, 2.6);
      }
      t.energy = Math.min(100, t.energy + (t.hitCd > 0 ? 0.3 : 1) * (c * 0.4 + dmg * 0.3));
    }
    const heavy = lunge[0] || lunge[1];
    if (closing > 12) for (const t of T) t.hitCd = 0.12;
    for (let i = 0; i < 2; i++) if (lunge[i]) T[i].dashT = 0;
    if (closing > 18) this.stop(0.035 + Math.min(0.06, closing * 0.0011) * (heavy ? 1 : 0.6));
    this.emit('hit', -1, (a.x + b.x) / 2, (a.z + b.z) / 2, closing, Math.atan2(nz, nx), (lunge[0] ? 1 : 0) + (lunge[1] ? 2 : 0));
  }

  // ---- Clash: iki saldırı kafa kafaya gelince tuşa basma düellosu ----
  startClash(nx, nz, v) {
    const [a, b] = this.tops;
    let x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
    const r = Math.hypot(x, z), k = r > R * 0.62 ? R * 0.62 / r : 1;
    x *= k; z *= k;
    this.clash = { t: CLASH_T, n: [0, 0], cd: [0, 0], x, z, nx, nz, off: 0 };
    for (const t of this.tops) { t.vx = t.vz = t.vy = t.dashT = t.stun = 0; }
    this.emit('clash', -1, x, z, v, Math.atan2(nz, nx));
  }

  mash(i) {
    const c = this.clash;
    if (c.cd[i] > 0) return;       // insan üstü hızları sayma
    c.cd[i] = 0.045; c.n[i]++;
    this.emit('mash', i, c.x + c.nx * c.off, c.z + c.nz * c.off, c.n[i], Math.atan2(c.nz, c.nx));
  }

  stepClash(dt) {
    const c = this.clash, [a, b] = this.tops, lead = c.n[0] - c.n[1];
    c.t -= dt; c.cd[0] -= dt; c.cd[1] -= dt;
    // Önde olan rakibini adım adım iter
    c.off += (clamp(lead * 0.28, -2.8, 2.8) - c.off) * (1 - Math.exp(-9 * dt));
    const cx = c.x + c.nx * c.off, cz = c.z + c.nz * c.off, f = 1 - Math.exp(-22 * dt);
    [[a, -1], [b, 1]].forEach(([t, s]) => {
      t.x += (cx + c.nx * TR * s - t.x) * f; t.z += (cz + c.nz * TR * s - t.z) * f;
      t.y = bowlY(Math.hypot(t.x, t.z)); t.vx = t.vz = t.vy = 0;
    });
    if (c.t <= 0 || Math.abs(lead) >= CLASH_LEAD) this.endClash(lead, cx, cz);
  }

  endClash(lead, x, z) {
    const { nx, nz } = this.clash, w = lead > 0 ? 0 : lead < 0 ? 1 : -1;
    this.clash = null; this.clashCd = CLASH_CD;
    this.tops.forEach((t, i) => {
      const s = i ? 1 : -1;
      t.dashCd = 0.6; t.dashAge = 9; t.wantDash = t.wantSpecial = 0;
      if (w < 0) { t.vx = nx * s * 20; t.vz = nz * s * 20; this.ultHit(i, 6, 4); } else if (i === w) {
        t.vx = -nx * s * 8; t.vz = -nz * s * 8;
        t.energy = Math.min(100, t.energy + 22); t.spin = Math.min(100, t.spin + 3);
      } else {
        const k = 0.75 + 0.25 * Math.min(1, Math.abs(lead) / CLASH_LEAD);
        t.vx = nx * s * 36 * k; t.vz = nz * s * 36 * k; t.stun = 0.4;
        this.ultHit(i, CLASH_SPIN * k, 15 * k);
      }
    });
    this.emit('clashEnd', w, x, z, Math.abs(lead), Math.atan2(nz, nx));
    this.stop(0.12);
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
      clash: this.clash ? [this.clash.t, ...this.clash.n] : null,
      tops: this.tops.map((t) => ({
        kind: t.kind, x: t.x, y: t.y, z: t.z, vx: t.vx, vz: t.vz, spin: t.spin, energy: t.energy, lock: t.lock,
        dashCd: t.dashCd, dashT: t.dashT, special: t.special, stun: t.stun, cast: t.cast, guard: t.guard, guardCd: t.guardCd, open: t.open, beam: t.beam, poison: t.poison, state: t.state, launched: t.launched,
      })),
    };
  }
}

// ---- Ağ için küçük paketler ----
const PH = ['ready', 'launch', 'battle', 'roundEnd', 'matchEnd'];
const ST = ['wait', 'play', 'stop', 'out', 'burst'];
const NUM = ['kind', 'x', 'y', 'z', 'vx', 'vz', 'spin', 'energy', 'lock', 'dashCd', 'dashT', 'special', 'stun', 'cast', 'beam', 'poison', 'guard', 'guardCd', 'open'];
const rd = (v) => Math.round(v * 1000) / 1000;

export const pack = (v) => [PH.indexOf(v.phase), rd(v.t), v.round, v.score, v.winner,
  v.tops.map((t) => [...NUM.map((k) => rd(t[k])), ST.indexOf(t.state), t.launched ? 1 : 0]), v.clash && v.clash.map(rd)];

export const unpack = (p) => ({
  phase: PH[p[0]], t: p[1], round: p[2], score: p[3], winner: p[4], clash: p[6] || null,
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
    for (const k of ['x', 'y', 'z', 'spin', 'energy', 'lock', 'dashCd', 'cast']) t[k] = ta[k] + (tb[k] - ta[k]) * f;
    return t;
  });
  return v;
}
