import { R, TR, gauge } from './sim.js';

// Basit ama kenara dikkat eden rakip
export class Bot {
  constructor(i, skill = 0.75) {
    this.i = i; this.skill = skill; this.think = 0; this.plan = 'attack'; this.launchAt = 0; this.round = 0;
  }

  step(sim, dt) {
    const t = sim.tops[this.i], o = sim.tops[1 - this.i], rnd = sim.rng;
    if (sim.phase === 'launch') {
      if (this.round !== sim.round) {
        this.round = sim.round;
        // Tepe noktasına yakın bir an seç
        this.launchAt = 1.15 * (1 + Math.floor(rnd() * 2)) + 0.575 + (rnd() - 0.5) * (1 - this.skill) * 1.2;
      }
      if (!t.launched && sim.t >= this.launchAt) sim.launch(this.i, gauge(sim.t));
      return;
    }
    if (sim.phase !== 'battle') { sim.move(this.i, 0, 0); return; }

    if (sim.clash) {
      // Düelloda saniyede yaklaşık 5-7 basış
      this.mash = (this.mash ?? 0.25) - dt;
      if (this.mash <= 0) { sim.dash(this.i); this.mash = (0.9 + rnd() * 0.9) / (4.4 + this.skill * 4.4); }
      return;
    }
    this.mash = undefined;
    this.think -= dt;
    if (this.think <= 0) {
      this.think = 0.35 + rnd() * 0.6;
      const weak = t.spin < o.spin - 15;
      this.plan = rnd() < (weak ? 0.45 : 0.8) * (0.6 + this.skill * 0.4) ? 'attack' : 'circle';
      this.side = rnd() < 0.5 ? -1 : 1;
    }
    const r = Math.hypot(t.x, t.z);
    const px = o.x + o.vx * 0.14, pz = o.z + o.vz * 0.14;
    let dx = px - t.x, dz = pz - t.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    let mx = dx, mz = dz;
    if (this.plan === 'circle') { mx = -dz * this.side - t.x * 0.09; mz = dx * this.side - t.z * 0.09; }
    if (r > R * (sim.closed ? 0.8 : 0.66)) { mx -= (t.x / r) * 1.3; mz -= (t.z / r) * 1.3; }
    sim.move(this.i, mx, mz);

    // Gelen saldırıyı bazen okur ve çarpmadan hemen önce kalkan açar
    if (o.dashAge < (this.seen ?? 9)) this.read = rnd() < 0.42 * this.skill ? 0.04 + rnd() * 0.36 : 0;
    this.seen = o.dashAge;
    if (this.read && o.dashT > 0) {
      const dd = Math.hypot(o.x - t.x, o.z - t.z) || 1, vc = ((t.x - o.x) * (o.vx - t.vx) + (t.z - o.z) * (o.vz - t.vz)) / dd;
      if (vc > 10 && (dd - TR * 2) / vc < this.read) { sim.guard(this.i); this.read = 0; }
    }
    const wary = o.guard > 0 ? 0.25 : o.open > 0 ? 3 : 1;   // kalkana saldırmaz, açığı cezalandırır

    const outward = (t.x * mx + t.z * mz) / (r || 1);
    if (this.plan === 'attack' && d < 13 && d > 3 && t.dashCd <= 0 && !(!sim.closed && r > R * 0.7 && outward > 0.4) && rnd() < 3.2 * wary * this.skill * dt) sim.dash(this.i);
    if (t.energy >= 100 && d < 10 && rnd() < 1.8 * this.skill * dt) sim.special(this.i);
  }
}
