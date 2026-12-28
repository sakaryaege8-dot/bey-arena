// Klavye ve dokunmatik kontroller.
const SOLO = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], dash: ['Space'], special: ['KeyE'], guard: ['KeyQ'] };
const LEFT = { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], dash: ['Space'], special: ['KeyE'], guard: ['KeyQ'] };
const RIGHT = { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], dash: ['KeyK'], special: ['KeyL'], guard: ['KeyJ'] };
export const isTouch = matchMedia('(pointer: coarse)').matches;

export class Input {
  constructor(onAction) {
    this.keys = new Set(); this.onAction = onAction; this.touch = { x: 0, z: 0 }; this.maps = []; this.active = false;
    addEventListener('keydown', (e) => {
      if (!this.active || e.target.tagName === 'INPUT') return;
      for (const [i, m] of this.maps) {
        if (Object.values(m).some((a) => a.includes(e.code))) e.preventDefault();
        if (e.repeat) continue;
        for (const a of ['dash', 'special', 'guard']) if (m[a].includes(e.code)) onAction(i, a);
      }
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.touch.x = this.touch.z = 0; });
    this.bindTouch();
  }

  // maps: solo → [[oyuncu, SOLO]]   yerel → iki ayrı düzen
  setup(local, me = 0) { this.maps = local ? [[0, LEFT], [1, RIGHT]] : [[me, SOLO]]; }

  read(i) {
    const m = this.maps.find((x) => x[0] === i)?.[1];
    if (!m || !this.active) return { x: 0, z: 0 };
    const on = (a) => (m[a].some((c) => this.keys.has(c)) ? 1 : 0);
    let x = on('right') - on('left'), z = on('down') - on('up');
    if (this.maps.length === 1 && !x && !z) ({ x, z } = this.touch);
    const l = Math.hypot(x, z);
    return l > 1 ? { x: x / l, z: z / l } : { x, z };
  }

  bindTouch() {
    const pad = document.getElementById('stick'), nub = pad.firstElementChild;
    const mv = (e) => {
      const r = pad.getBoundingClientRect(), h = r.width / 2;
      let x = (e.clientX - r.left - h) / h, z = (e.clientY - r.top - h) / h;
      const l = Math.hypot(x, z);
      if (l > 1) { x /= l; z /= l; }
      this.touch.x = x; this.touch.z = z;
      nub.style.transform = `translate(${x * h * 0.6}px,${z * h * 0.6}px)`;
    };
    const up = () => { this.touch.x = this.touch.z = 0; nub.style.transform = ''; };
    pad.addEventListener('pointerdown', (e) => { pad.setPointerCapture(e.pointerId); mv(e); });
    pad.addEventListener('pointermove', (e) => { if (pad.hasPointerCapture(e.pointerId)) mv(e); });
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    for (const a of ['dash', 'special', 'guard']) document.getElementById('t-' + a).addEventListener('pointerdown', (e) => {
      e.preventDefault(); if (this.active && this.maps[0]) this.onAction(this.maps[0][0], a);
    });
  }
}
