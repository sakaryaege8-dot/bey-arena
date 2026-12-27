import { R, gauge } from './sim.js';
import { TOPS } from './tops.js';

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

    this.think -= dt;
    if (this.think <= 0) {
      this.think = 0.35 + rnd() * 0.6;
      const weak = t.spin < o.spin - 15 && TOPS[t.kind].id !== 'ejder';
      this.plan = rnd() < (weak ? 0.45 : 0.8) * (0.6 + this.skill * 0.4) ? 'attack' : 'circle';
      this.side = rnd() < 0.5 ? -1 : 1;
    }
    const r = Math.hypot(t.x, t.z);
    const px = o.x + o.vx * 0.18, pz = o.z + o.vz * 0.18;
    let dx = px - t.x, dz = pz - t.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    let mx = dx, mz = dz;
    if (this.plan === 'circle') { mx = -dz * this.side - t.x * 0.12; mz = dx * this.side - t.z * 0.12; }
    if (r > R * 0.66) { mx -= (t.x / r) * 1.3; mz -= (t.z / r) * 1.3; }
    sim.move(this.i, mx, mz);

    const outward = (t.x * mx + t.z * mz) / (r || 1);
    if (this.plan === 'attack' && d < 6 && d > 2.4 && t.dashCd <= 0 && !(r > 5.5 && outward > 0.3) && rnd() < 2.2 * this.skill * dt) sim.dash(this.i);
    if (t.energy >= 100 && d < 8 && rnd() < 1.5 * this.skill * dt) sim.special(this.i);
  }
}
