// Topaçların üç boyutlu modelleri; hepsi kodla üretilir.
import * as THREE from 'three';
import { TOPS } from './tops.js';

const TAU = Math.PI * 2;

function polar(fn, steps = 180, scale = 1) {
  const s = new THREE.Shape();
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU, r = fn(a) * scale;
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0);
  }
  s.closePath();
  return s;
}

function plate(shape, depth, bevel = 0.05) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 });
  g.rotateX(-Math.PI / 2);
  return g;
}

const saw = (a, n) => ((a * n / TAU) % 1 + 1) % 1;
const poly = (pts, k = 1) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x * k, y * k) : s.moveTo(x * k, y * k)));
  s.closePath();
  return s;
};

const cache = new Map();

// ---- Ayrıntılı katmanlı modeller ----
const turn = (pts, a, k = 1) => pts.map(([x, y]) => [(x * Math.cos(a) - y * Math.sin(a)) * k, (x * Math.sin(a) + y * Math.cos(a)) * k]);
const sym = (list, n, off = 0) => { const o = []; for (let i = 0; i < n; i++) for (const p of list) o.push(poly(turn(p, off + i / n * TAU))); return o; };
const mirror = (p) => p.map(([x, y]) => [-x, y]).reverse();
function arc(r0, r1, a0, a1) { const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); s.closePath(); return s; }
const disc = (r, h, y0 = 0, seg = 40) => new THREE.CylinderGeometry(r, r, h, seg).translate(0, h / 2 + y0, 0);
const spots = (r, rad, h, angs, seg = 20) => angs.map((a) => new THREE.CylinderGeometry(rad, rad, h, seg).translate(Math.cos(a) * r, h / 2, -Math.sin(a) * r));
const PI = Math.PI;

function detailed(id) {
  const metal = (c, rough = 0.24) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.95, roughness: rough });
  const gloss = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.25, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, ...o });
  const clear = (c, op = 0.78, em = 0.16) => gloss(c, { transparent: true, opacity: op, emissive: c, emissiveIntensity: em, metalness: 0.05, roughness: 0.1 });
  const glow = (c, k = 1.4) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: k });
  const v2 = (p) => p.map(([x, y]) => new THREE.Vector2(x, y));
  const driver = (m) => [[[new THREE.LatheGeometry(v2([[0, 0], [0.09, 0.01], [0.2, 0.14], [0.22, 0.2], [0.42, 0.26], [0.5, 0.4], [0, 0.42]]), 32), m]], 0];
  const forge = (m) => [[[new THREE.LatheGeometry(v2([[0, 0.38], [0.72, 0.38], [0.94, 0.42], [0.98, 0.5], [0.92, 0.56], [0, 0.56]]), 48), m]], 0];
  const dark = metal(0x23272f, 0.42);

  const ringOf = (fo, fi, n = 220) => { const s = polar(fo, n), h = new THREE.Path(); for (let i = 0; i < n; i++) { const a = i / n * TAU, r = fi(a); i ? h.lineTo(Math.cos(a) * r, Math.sin(a) * r) : h.moveTo(r, 0); } h.closePath(); s.holes.push(h); return s; };
  const hex = (r, h) => new THREE.CylinderGeometry(r, r, h, 6).translate(0, h / 2, 0);

  if (id === 'kobra') {
    const steel = metal(0x66757a, 0.36), purple = clear(0x6a2be0, 0.84, 0.2), violet = clear(0x9a5cff, 0.8, 0.22), red = gloss(0xc8102e), white = gloss(0xf3efe6), green = glow(0x22c832, 0.75), black = gloss(0x0c100d);
    const strand = (ph, amp = 0.085, w = 0.075) => ringOf((a) => 0.79 + amp * Math.sin(9 * a + ph) + w, (a) => 0.79 + amp * Math.sin(9 * a + ph) - w);
    const vane = (k) => { const s = new THREE.Shape(), a0 = k * TAU / 3, n = 26; for (let i = 0; i <= n; i++) { const u = i / n, a = a0 + u * 1.85, r = 1.1 + 0.14 * u; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } for (let i = n; i >= 0; i--) { const u = i / n, a = a0 + u * 1.85; s.lineTo(Math.cos(a) * 0.95, Math.sin(a) * 0.95); } s.closePath(); return s; };
    const snake = [[0.66, -0.12], [0.86, -0.17], [1.02, -0.07], [1.05, 0.03], [0.98, 0.12], [0.82, 0.14], [0.66, 0.1]];
    const hood = [[0, 0.25], [0.07, 0.24], [0.11, 0.17], [0.2, 0.09], [0.21, -0.02], [0.13, -0.12], [0.06, -0.15], [0.09, -0.21], [0.2, -0.2], [0.21, -0.12], [0.26, -0.16], [0.21, -0.27], [0, -0.28]];
    return [driver(dark), [[[plate([0, 1, 2].map(vane), 0.24, 0.035), steel], [plate([0, 1, 2].map((k) => arc(1.02, 1.07, k * TAU / 3 + 0.25, k * TAU / 3 + 1.2)), 0.28, 0.008), dark]], 0.44],
      [[[plate(ringOf(() => 0.97, () => 0.3, 90), 0.12, 0.03), purple]], 0.58],
      [[[plate(strand(0), 0.1, 0.035), violet]], 0.76], [[[plate(strand(Math.PI), 0.1, 0.035), purple]], 0.82],
      [[[plate(strand(Math.PI / 2, 0.1, 0.045), 0.08, 0.025), clear(0xb98aff, 0.75, 0.2)]], 0.92],
      [[[plate(sym([snake], 3, 0.45), 0.13, 0.035), violet], [plate(sym([[[0.88, 0.05], [0.94, 0.08], [0.95, 0.03]], [[0.88, -0.07], [0.94, -0.05], [0.95, -0.1]]], 3, 0.45), 0.16, 0.006), glow(0x5dff3a, 1.8)]], 0.94],
      [[[hex(0.42, 0.12), white], [hex(0.37, 0.14), red]], 0.98],
      [[[plate(poly([...hood, ...mirror(hood).slice(1)]), 0.02, 0.008), green], [plate([[0.045, 0.15], [-0.045, 0.15]].map(([x, y]) => poly([[x - 0.022, y], [x, y + 0.02], [x + 0.022, y], [x, y - 0.016]])), 0.035, 0.003), glow(0xffe23a, 1.6)], [plate([poly([[-0.03, 0.05], [0.03, 0.05], [0.012, -0.08], [-0.012, -0.08]]), poly([[0.1, 0.05], [0.15, 0.02], [0.1, -0.05]]), poly([[-0.1, 0.05], [-0.1, -0.05], [-0.15, 0.02]])], 0.032, 0.003), black]], 1.13],
    ];
  }

  if (id === 'drago') {
    const pearl = gloss(0xe4e8f2, { metalness: 0.4 }), red = gloss(0xc0102a), gold = metal(0xd98a1e, 0.32), black = gloss(0x101218), blue = clear(0x1440e8, 0.92, 0.3), steel = metal(0x59606b, 0.4);
    const R3 = (l, off = 0) => sym(l.map((p) => mirror(p)), 3, off);   // ters dönüş yönü
    const crest = [[0.36, -0.62], [0.72, -0.62], [1.0, -0.34], [1.12, 0.04], [1.08, 0.42], [0.9, 0.74], [0.62, 0.98], [0.28, 1.12], [0.44, 0.92], [0.5, 0.74], [0.66, 0.62], [0.62, 0.46], [0.8, 0.36], [0.76, 0.12], [0.84, -0.04], [0.68, -0.26], [0.5, -0.38]];
    const panel = [[0.86, -0.1], [1.0, 0.08], [0.98, 0.4], [0.82, 0.68], [0.62, 0.84], [0.72, 0.66], [0.84, 0.42], [0.87, 0.16]];
    const claw = [[0.82, 0.62], [0.96, 0.56], [1.04, 0.64], [1.13, 0.58], [1.18, 0.7], [1.1, 0.78], [1.12, 0.9], [1.0, 0.92], [0.98, 1.03], [0.86, 1.0], [0.78, 1.08], [0.7, 0.96], [0.76, 0.8]];
    const tribal = [[0.42, 0.12], [0.6, 0.2], [0.72, 0.1], [0.66, 0.28], [0.76, 0.34], [0.58, 0.36], [0.56, 0.5], [0.48, 0.34], [0.34, 0.36]];
    const eye = [[0.9, 0.18], [0.97, 0.3], [0.93, 0.36], [0.88, 0.28]];
    const drake = [[-0.2, -0.2], [-0.06, -0.12], [0.03, -0.17], [0.1, -0.08], [0.04, 0], [-0.08, 0.02], [-0.12, 0.12], [-0.03, 0.2], [0.02, 0.15], [0.1, 0.24], [0.12, 0.15], [0.23, 0.13], [0.15, 0.08], [0.21, 0.02], [0.08, 0.06], [0, 0.09], [-0.03, 0.06], [0.1, 0.02], [0.18, -0.08], [0.12, -0.22], [0, -0.25], [-0.1, -0.21]];
    return [driver(dark), forge(steel),
      [[[plate(R3([claw]), 0.2, 0.035), gold], [plate(polar((a) => 0.93 + 0.03 * Math.cos(6 * a), 120), 0.12, 0.03), red]], 0.56],
      [[[plate(R3([[[0.8, -0.44], [1.06, -0.2], [1.16, 0.12], [1.13, 0.46], [0.96, 0.76], [0.86, 0.6], [0.9, 0.2], [0.8, -0.1]]]), 0.14, 0.03), red]], 0.66],
      [[[plate(R3([crest]), 0.14, 0.045), pearl]], 0.78],
      [[[plate(R3([panel]), 0.03, 0.012), red], [plate(R3([eye]), 0.05, 0.005), glow(0xffb02a, 1.7)]], 0.96],
      [[[plate(polar((a) => 0.5 + 0.03 * Math.cos(3 * a), 90), 0.12, 0.03), pearl], [plate(R3([tribal], 0.5), 0.05, 0.006), black]], 0.92],
      [[[hex(0.36, 0.14), metal(0x9fb2e8, 0.2)], [hex(0.33, 0.17), blue]], 1.03],
      [[[plate(poly(turn(drake, 0, 1.05)), 0.02, 0.006), glow(0xf4f8ff, 1.05)]], 1.21],
    ];
  }

  if (id === 'gunes') {
    const copper = metal(0xc23a12, 0.26), ember = metal(0xe8641c, 0.28), amber = clear(0xffa21c, 0.72, 0.3), honey = clear(0xffc850, 0.68, 0.28), red = clear(0xc4141a, 0.94, 0.25), sun = glow(0xffd23a, 1.25);
    const petal = [[0.74, -0.2], [0.98, -0.16], [1.13, 0.0], [1.17, 0.2], [1.08, 0.44], [1.02, 0.28], [0.92, 0.12], [0.76, 0.04]];
    const wave = Array.from({ length: 2 }, (_, k) => turn([[0.5, -0.2], [0.72, -0.26], [0.92, -0.1], [0.94, 0.16], [0.8, 0.36], [0.84, 0.16], [0.72, 0.06], [0.66, 0.22], [0.52, 0.3], [0.56, 0.08]], k * 0.78));
    const plume = [0, 1, 2, 3, 4].map((k) => turn([[0.46, -0.04], [0.8 - k * 0.02, -0.07], [0.9 - k * 0.02, 0], [0.8 - k * 0.02, 0.05], [0.46, 0.04]], -0.3 + k * 0.15));
    const rays = polar((a) => { const p = saw(a + 0.18 * Math.sin(a * 8), 8); return 0.13 + 0.13 * Math.pow(1 - Math.abs(p - 0.5) * 2, 1.4); }, 200);
    const swirl = Array.from({ length: 6 }, (_, k) => poly(turn([[0.02, 0], [0.07, -0.025], [0.105, 0.02], [0.08, 0.05], [0.075, 0.02], [0.04, 0.018]], k / 6 * TAU)));
    rays.holes.push(new THREE.Path().absarc(0, 0, 0.118, 0, TAU, true));
    return [driver(metal(0x5a2415, 0.4)), forge(metal(0x9a4a24)),
      [[[plate(sym([petal], 10), 0.13, 0.04), copper]], 0.6], [[[plate(sym([petal.map(([x, y]) => [x * 0.97, y])], 10, 0.31), 0.1, 0.035), ember]], 0.7],
      [[[plate(polar((a) => 0.82 + 0.05 * Math.sin(4 * a), 160), 0.1, 0.03), amber]], 0.76],
      [[[plate(sym(wave, 2, 0.35), 0.09, 0.03), honey], ...spots(0.76, 0.045, 0.16, [0.2, 0.95, 1.9, 3.34, 4.09, 5.04], 10).map((g) => [g, metal(0xf2c890, 0.2)])], 0.88],
      [[[plate(sym(plume, 2, 2.1), 0.07, 0.018), ember]], 0.92],
      [[[hex(0.4, 0.12), metal(0xe07a30, 0.25)], [hex(0.36, 0.15), red]], 0.96],
      [[[plate(rays, 0.02, 0.006), sun], [plate(swirl, 0.02, 0.004), sun]], 1.12],
    ];
  }

  if (id === 'serap') {
    const navy = gloss(0x2a3274, { metalness: 0.3 }), gold = metal(0xe3ab2c, 0.28), pale = metal(0xf2d583, 0.26), amber = clear(0xff9a14, 0.82, 0.25), glass = clear(0xe8d8c4, 0.45, 0.05), silver = metal(0xc9d0da, 0.2), teal = clear(0x0b8f92, 0.95, 0.5), red = glow(0xff2a1a, 0.9);
    const edge = (a) => 1.03 + 0.11 * Math.pow(saw(a, 3), 2.2) + 0.055 * saw(a, 24) - (saw(a, 3) > 0.95 ? (saw(a, 3) - 0.95) * 2 : 0);
    const flame = (a) => 0.94 + 0.075 * Math.pow(saw(a, 15), 1.5) + 0.05 * saw(a, 3);
    const head = [[0.14, 0.3], [0.3, 0.34], [0.36, 0.5], [0.46, 0.42], [0.62, 0.44], [0.54, 0.36], [0.72, 0.3], [0.58, 0.26], [0.7, 0.14], [0.52, 0.16], [0.6, 0], [0.42, 0.1], [0.3, 0.18]];
    const tail = [[-0.2, 0.06], [-0.46, 0.16], [-0.66, 0.06], [-0.7, -0.16], [-0.56, -0.36], [-0.32, -0.46], [0, -0.5], [0.2, -0.42], [0.02, -0.4], [-0.26, -0.34], [-0.44, -0.24], [-0.52, -0.1], [-0.44, 0.02], [-0.3, -0.02]];
    const mane = Array.from({ length: 7 }, (_, k) => turn([[0.24, -0.05], [0.44, -0.05], [0.54 - k * 0.012, 0.05], [0.38, 0.05], [0.24, 0.05]], 1.75 + k * 0.17));
    return [driver(clear(0x0e8a90, 0.95, 0.35)), [[[plate(polar((a) => 1.0 + 0.03 * Math.cos(6 * a), 120), 0.14, 0.04), amber]], 0.42],
      [[[plate(polar(edge, 360), 0.17, 0.035), navy]], 0.62],
      [[[plate(ringOf(flame, () => 0.72, 300), 0.06, 0.02), gold], [plate(sym([[[0.88, -0.05], [0.95, -0.03], [0.93, 0.06], [0.86, 0.04]]], 3, 0.6), 0.09, 0.005), red]], 0.83],
      [[[plate(polar(() => 0.74, 80), 0.08, 0.02), amber]], 0.76],
      [[[plate([0.55, 1.75, 3.69, 4.89].map((a) => arc(0.7, 0.8, a - 0.26, a + 0.26)), 0.09, 0.02), silver]], 0.85],
      [[[plate(polar((a) => 0.62 + 0.05 * Math.cos(2 * a - 1), 90), 0.05, 0.02), glass]], 0.87],
      [[[plate(sym(mane, 2), 0.05, 0.015), silver], [plate(sym([[[0.46, -0.08], [0.62, -0.08], [0.62, 0.08], [0.46, 0.08]]], 2, 1.45), 0.07, 0.015), teal]], 0.95],
      [[[plate([poly(head), poly(tail)], 0.08, 0.028), pale], [plate(poly([[0.36, 0.31], [0.46, 0.35], [0.44, 0.29]]), 0.12, 0.004), red]], 0.99],
      [[[disc(0.24, 0.13, 0, 30), silver], [disc(0.2, 0.15, 0, 30), teal], [plate(poly([[-0.05, 0.13], [0.05, 0.13], [0.05, 0.05], [0.13, 0.05], [0.13, -0.05], [0.05, -0.05], [0.05, -0.13], [-0.05, -0.13], [-0.05, -0.05], [-0.13, -0.05], [-0.13, 0.05], [-0.05, 0.05]]), 0.02, 0.006).translate(0, 0.15, 0), glow(0x18e6e0, 1.1)]], 1.0],
    ];
  }

  if (id === 'kilic') {
    const gold = metal(0xffcb3d, 0.26), red = gloss(0xd80f1a), deep = gloss(0x8e0a14), blue = clear(0x29b6ff, 0.8, 0.25), black = gloss(0x12141a), yellow = gloss(0xffd43a);
    const claw = [[0.2, 0.86], [0.34, 1.12], [0.72, 1.24], [1.02, 0.98], [0.84, 0.92], [0.92, 0.7], [0.72, 0.62], [0.5, 0.74]];
    const spike = [[0.76, 0.5], [1.12, 0.74], [1.06, 0.46], [1.3, 0.4], [1.08, 0.2], [1.28, 0.02], [1.04, -0.06], [1.2, -0.34], [0.98, -0.34], [0.8, -0.1]];
    const fang = [[0.5, -0.8], [0.9, -0.72], [1.08, -0.5], [0.98, -0.9], [0.74, -1.12], [0.42, -1.26], [0.52, -1.02]];
    const flame = [[0.46, 0.94], [0.72, 1.1], [0.66, 0.96], [0.86, 0.9], [0.62, 0.84]], flame2 = [[0.66, -0.78], [0.9, -0.84], [0.74, -0.96], [0.6, -1.1], [0.64, -0.94]];
    const arm = [[0.05, 0.12], [0.2, 0.36], [0.4, 0.44], [0.46, 0.62], [0.72, 0.7], [0.78, 0.5], [0.64, 0.42], [0.62, 0.26], [0.36, 0.2], [0.16, 0]];
    const crown = [[0.12, 0.56], [0.2, 0.9], [0.34, 0.8], [0.4, 1.14], [0.54, 0.78], [0.5, 0.56], [0.3, 0.48]];
    const all = (l) => l.flatMap((p) => [poly(p), poly(mirror(p))]);
    return [driver(dark), forge(metal(0x6d747f)),
      [[[plate(polar((a) => 0.98 + 0.05 * Math.cos(8 * a), 120), 0.15, 0.04), deep]], 0.58],
      [[[plate(all([spike]), 0.13, 0.03), blue]], 0.62],
      [[[plate(all([claw, fang]), 0.16, 0.035), red], [plate([arc(0.66, 0.86, -0.75, 0.62), arc(0.66, 0.86, PI - 0.62, PI + 0.75)], 0.2, 0.03), red]], 0.68],
      [[[plate(all([flame, flame2]), 0.03, 0.01), yellow], ...spots(0.93, 0.085, 0.09, [0.08, PI - 0.08]).map((g) => [g, metal(0xdfe6ee, 0.12)])], 0.9],
      [[[plate([...all([arm]), ...all([arm.map(([x, y]) => [x, -y]).reverse()])], 0.1, 0.03), gold], [plate(all([crown]), 0.07, 0.02), gold]], 0.9],
      // Boydan boya kılıç
      [[[plate(poly([[-0.09, 1.2], [0, 1.3], [0.09, 1.2], [0.08, 0.98], [0.2, 0.92], [0.2, 0.36], [0.19, -0.7], [0.36, -0.62], [0.3, -0.94], [0, -1.36], [-0.3, -0.94], [-0.36, -0.62], [-0.19, -0.7], [-0.2, 0.36], [-0.2, 0.92], [-0.08, 0.98]]), 0.09, 0.03), gold]], 1.02],
      [[[plate([poly([[-0.12, 0.84], [0.12, 0.84], [0.12, 0.3], [-0.12, 0.3]]), poly([[-0.12, -0.3], [0.12, -0.3], [0.12, -0.72], [0, -0.86], [-0.12, -0.72]])], 0.02, 0.008), black], [plate([poly([[0, 1.16], [0.045, 1.06], [0, 0.96], [-0.045, 1.06]]), poly([[0, -0.94], [0.05, -1.04], [0, -1.2], [-0.05, -1.04]])], 0.03, 0.008), glow(0xff2418)]], 1.15],
      [[[disc(0.27, 0.05, 0, 8), black], [plate(arc(0.17, 0.21, 0, TAU - 0.001), 0.02, 0.006).translate(0, 0.05, 0), glow(0x2aa8ff, 1.8)], [plate(polar((a) => 0.05 + 0.13 * Math.pow(Math.abs(Math.cos(2 * a + PI / 2)), 4), 80), 0.02, 0.005).translate(0, 0.05, 0), metal(0xb9c4d0)]], 1.15],
    ];
  }

  if (id === 'kanat') {
    const blue = gloss(0x0f56ea), ice = clear(0x8fc4ff, 0.62, 0.14), ice2 = clear(0xb9dcff, 0.7, 0.1), gold = gloss(0xffd927, { metalness: 0.5 }), red = gloss(0xe8222c), white = gloss(0xf2f8ff), black = gloss(0x171b22);
    const blade = [[0.62, -0.5], [0.94, -0.36], [1.1, -0.06], [1.14, 0.3], [1.02, 0.66], [0.8, 0.98], [0.52, 1.22], [0.16, 1.32], [0.42, 1.08], [0.6, 0.82], [0.72, 0.5], [0.78, 0.14], [0.74, -0.16]];
    const edge = [[1.02, -0.02], [1.08, 0.3], [0.97, 0.63], [0.77, 0.94], [0.5, 1.17], [0.56, 1.06], [0.76, 0.86], [0.92, 0.58], [1.01, 0.28]];
    const bolt = [[0.86, 0], [0.96, 0.24], [0.88, 0.26], [0.88, 0.52], [0.78, 0.3], [0.86, 0.28]];
    // Kademeli tüy yelpazesi
    const feathers = [0, 1, 2, 3, 4].map((k) => turn([[0.5, -0.045], [0.96 + k * 0.045, -0.085], [1.06 + k * 0.045, 0], [0.93 + k * 0.045, 0.05], [0.5, 0.045]], -1.02 + k * 0.135));
    return [driver(dark), forge(metal(0x9fb0c4)),
      [[[plate(sym([blade], 3), 0.2, 0.04), blue]], 0.6],
      [[[plate(polar((a) => 0.92 + 0.03 * Math.cos(9 * a), 120), 0.14, 0.03), ice]], 0.62],
      [[[plate(sym([edge], 3), 0.03, 0.01), red], [plate(sym([bolt], 3), 0.05, 0.008), white]], 0.84],
      [[[plate(sym(feathers, 3), 0.06, 0.018), gold]], 0.84],
      [[[plate([0, 1, 2].map((k) => arc(0.62, 0.71, k * TAU / 3 + 0.25, k * TAU / 3 + 1.0)), 0.07, 0.015), black], ...spots(0.8, 0.075, 0.13, [0.28, 0.28 + TAU / 3, 0.28 + 2 * TAU / 3], 6).map((g) => [g, metal(0xd5dde8, 0.15)])], 0.82],
      [[[plate(arc(0.38, 0.56, 0, TAU - 0.001), 0.12, 0.03), ice2], [plate(sym([[[0.4, -0.05], [0.68, -0.1], [0.74, 0.02], [0.4, 0.07]]], 6, 0.2), 0.05, 0.015), ice2]], 0.86],
      [[[disc(0.31, 0.1, 0, 36), clear(0x2f7cff, 0.9, 0.3)], [plate(poly([[-0.17, 0.15], [-0.08, 0.15], [0, -0.05], [0.08, 0.15], [0.17, 0.15], [0, -0.19]]), 0.02, 0.006).translate(0, 0.11, 0), glow(0xe9f5ff, 1.1)]], 0.98],
      [[[plate(poly([[-0.17, 0.62], [-0.08, 0.62], [0, 0.5], [0.08, 0.62], [0.17, 0.62], [0, 0.4]]), 0.03, 0.01), red]], 1.02],
    ];
  }

  // ayejder
  const white = clear(0xb4bfd6, 0.88, 0.02), silver = metal(0xb4bdcb, 0.42), steel = metal(0x7f8a9b, 0.42), blue = metal(0x1f7dff, 0.2), navy = gloss(0x14205c), gold = gloss(0xffcf3a), red = gloss(0xd4131f), black = gloss(0x111319);
  const f = (a) => { const p = 1 - saw(a, 8); return 0.95 + 0.29 * Math.pow(p, 1.7) - (p > 0.93 ? (p - 0.93) * 4 : 0); };
  // Ejder: yelpaze gibi açılan yele + sivri baş (2 kat simetrik)
  const quills = (r0, r1, n, a0, a1, w) => Array.from({ length: n }, (_, k) => { const u = k / (n - 1), a = a0 + (a1 - a0) * u, L = r1 - Math.abs(u - 0.42) * 0.26; return turn([[r0, -w], [L * 0.72, -w * 1.05], [L, 0.02], [L * 0.7, w * 1.05], [r0, w]], a); });
  const head = turn([[0, -0.36], [0.1, -0.16], [0.21, -0.1], [0.18, 0.1], [0.24, 0.3], [0.1, 0.2], [0, 0.32], [-0.1, 0.2], [-0.24, 0.3], [-0.18, 0.1], [-0.21, -0.1], [-0.1, -0.16]], 0.5).map(([x, y]) => [x - 0.44, y + 0.16]);
  const eyes = [[-0.5, 0.17, 0.5], [-0.33, 0.26, 0.5]].map(([x, y, a]) => turn([[-0.045, 0.02], [0.05, 0.035], [0.02, -0.03]], a).map(([p, q]) => [p + x, q + y]));
  const jag = [[0.98, -0.1], [1.08, 0.02], [1.02, 0.05], [1.12, 0.17], [1.0, 0.08], [1.05, 0.03]];
  return [driver(dark), forge(metal(0x77808d)),
    [[[plate(polar(f, 320), 0.16, 0.035), white]], 0.6],
    [[[plate([0.42, 0.42 + PI, 2.35, 2.35 + PI].map((a) => arc(0.8, 1.04, a - 0.2, a + 0.2)), 0.03, 0.01), navy], [plate(sym([jag, turn(jag, 0.16)], 2, 0.34), 0.05, 0.004), gold], [plate(sym([jag, turn(jag, 0.16)], 2, 2.27), 0.05, 0.004), gold]], 0.79],
    [[[plate([arc(0.6, 0.79, -0.5, 1.15), arc(0.6, 0.79, PI - 0.5, PI + 1.15)], 0.17, 0.035), blue], [plate([arc(0.67, 0.72, -0.35, 0.85), arc(0.67, 0.72, PI - 0.35, PI + 0.85)], 0.2, 0.008), black]], 0.74],
    [[...spots(0.93, 0.15, 0.09, [1.38, 1.38 + PI]).map((g) => [g, red]), ...spots(0.93, 0.095, 0.14, [1.38, 1.38 + PI], 8).map((g) => [g, metal(0xeaf6ff, 0.08)])], 0.8],
    [[[plate(sym(quills(0.42, 1.2, 9, 1.62, 3.0, 0.06), 2), 0.07, 0.02), steel]], 0.86],
    [[[plate(sym(quills(0.34, 0.98, 8, 1.7, 2.92, 0.065), 2), 0.07, 0.022), silver]], 0.96],
    [[[plate(sym([head], 2), 0.13, 0.035), silver], [plate(sym(eyes, 2), 0.03, 0.006).translate(0, 0.16, 0), glow(0xff1a22, 2)]], 1.02],
    [[[disc(0.25, 0.12, 0, 32), metal(0x8f98a6, 0.28)], [plate(arc(0.25, 0.31, 0, TAU - 0.001), 0.13, 0.015), white], [plate(polar((a) => 0.07 + 0.11 * saw(-a, 2), 90), 0.02, 0.005).translate(0, 0.12, 0), glow(0x9fd0ff, 0.9)]], 0.94],
  ];
}

// Efektlerde kullanılan ana bıçak silueti
export const bladeOf = (part) => part.children[0].geometry;

export function giantSword() {
  const s = plate(poly([[-0.1, -0.4], [0.1, -0.4], [0.1, 0.5], [0.85, 0.62], [0.75, 0.9], [0.32, 0.95], [0.4, 5.4], [0, 7], [-0.4, 5.4], [-0.32, 0.95], [-0.75, 0.9], [-0.85, 0.62], [-0.1, 0.5]]), 0.12, 0.05);
  const core = plate(poly([[-0.1, 1.2], [0.1, 1.2], [0.14, 5.3], [0, 6.2], [-0.14, 5.3]]), 0.2, 0.01);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(s, new THREE.MeshStandardMaterial({ color: 0xffb81e, emissive: 0xff8a10, emissiveIntensity: 0.9, metalness: 0.7, roughness: 0.25, transparent: true })), new THREE.Mesh(core, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.5, 0.3), transparent: true })));
  return g;
}

// Parçalar ayrı grup: parçalanma anında tek tek savrulurlar. ghost verilirse hologram kopya üretir.
export function buildTop(kind, ghost = null) {
  if (!cache.has(kind)) cache.set(kind, detailed(TOPS[kind].id));
  const g = new THREE.Group();
  for (const [meshes, y] of cache.get(kind)) {
    const p = new THREE.Group(); p.position.y = y; p.userData.y = y;
    for (const [geo, mat] of meshes) { const m = new THREE.Mesh(geo, ghost || mat); m.castShadow = !ghost; p.add(m); }
    g.add(p);
  }
  return g;
}
