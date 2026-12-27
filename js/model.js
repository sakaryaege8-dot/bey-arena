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
const lerpPts = (p, pts) => {
  for (let i = 1; i < pts.length; i++) if (p <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + (y1 - y0) * (p - x0) / (x1 - x0);
  }
  return pts.at(-1)[1];
};

const OUTLINE = {
  ejder: (a) => 0.82 + 0.4 * Math.pow(saw(a, 3), 1.5) - (saw(a, 3) > 0.94 ? (saw(a, 3) - 0.94) * 5 : 0),
  kale: (a) => 1.06 + 0.1 * Math.tanh(4 * Math.cos(6 * a)),
  anka: (a) => 0.98 + 0.18 * Math.pow(Math.sin(saw(a, 7) * Math.PI / 2), 3),
  kurt: (a) => lerpPts(saw(a, 4), [[0, 0.86], [0.35, 1.2], [0.42, 1.02], [0.8, 1.2], [1, 0.86]]),
};

const poly = (pts, k = 1) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x * k, y * k) : s.moveTo(x * k, y * k)));
  s.closePath();
  return s;
};

function emblem(id) {
  if (id === 'kurt') return poly([[0.35, 1], [-0.6, -0.1], [-0.05, -0.1], [-0.35, -1], [0.6, 0.2], [0.05, 0.2]], 0.3);
  if (id === 'kale') return polar((a) => 0.17 + 0.13 * Math.abs(Math.cos(3 * a)), 60);
  if (id === 'anka') return polar((a) => 0.1 + 0.2 * saw(a, 3), 90);
  const s = new THREE.Shape(); // alev
  s.moveTo(0, 0.34);
  s.bezierCurveTo(0.05, 0.12, 0.28, 0.08, 0.22, -0.12);
  s.bezierCurveTo(0.18, -0.3, -0.18, -0.3, -0.22, -0.1);
  s.bezierCurveTo(-0.25, 0.04, -0.12, 0.08, -0.1, 0.2);
  s.bezierCurveTo(-0.04, 0.12, -0.02, 0.2, 0, 0.34);
  return s;
}

const cache = new Map();

// Parçalar ayrı mesh: parçalanma anında tek tek savrulurlar.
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

const DETAILED = new Set(['kilic', 'kanat', 'ayejder']);

// Efektlerde kullanılan ana bıçak silueti
export const bladeOf = (part) => part.geometry || part.children[0].geometry;

export function giantSword() {
  const s = plate(poly([[-0.1, -0.4], [0.1, -0.4], [0.1, 0.5], [0.85, 0.62], [0.75, 0.9], [0.32, 0.95], [0.4, 5.4], [0, 7], [-0.4, 5.4], [-0.32, 0.95], [-0.75, 0.9], [-0.85, 0.62], [-0.1, 0.5]]), 0.12, 0.05);
  const core = plate(poly([[-0.1, 1.2], [0.1, 1.2], [0.14, 5.3], [0, 6.2], [-0.14, 5.3]]), 0.2, 0.01);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(s, new THREE.MeshStandardMaterial({ color: 0xffb81e, emissive: 0xff8a10, emissiveIntensity: 0.9, metalness: 0.7, roughness: 0.25, transparent: true })), new THREE.Mesh(core, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.5, 0.3), transparent: true })));
  return g;
}

export function buildTop(kind) {
  if (DETAILED.has(TOPS[kind].id)) {
    if (!cache.has(kind)) cache.set(kind, detailed(TOPS[kind].id));
    const g = new THREE.Group();
    for (const [meshes, y] of cache.get(kind)) {
      const p = new THREE.Group(); p.position.y = y; p.userData.y = y;
      for (const [geo, mat] of meshes) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; p.add(m); }
      g.add(p);
    }
    return g;
  }
  const T = TOPS[kind], id = T.id;
  if (!cache.has(kind)) {
    const metal = new THREE.MeshStandardMaterial({ color: 0xc9d2da, metalness: 1, roughness: 0.24 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x20262d, metalness: 0.7, roughness: 0.4 });
    const main = new THREE.MeshPhysicalMaterial({ color: T.color, metalness: 0.35, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 });
    const accent = new THREE.MeshPhysicalMaterial({ color: T.color2, metalness: 0.45, roughness: 0.28, clearcoat: 0.8 });
    const glow = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: T.color2, emissiveIntensity: 1.5 });
    const f = OUTLINE[id];
    const v2 = (p) => p.map(([x, y]) => new THREE.Vector2(x, y));
    const parts = [
      [new THREE.LatheGeometry(v2([[0, 0], [0.09, 0.01], [0.2, 0.14], [0.22, 0.2], [0.42, 0.26], [0.5, 0.4], [0, 0.42]]), 32), dark, 0],
      [new THREE.LatheGeometry(v2([[0, 0.38], [0.72, 0.38], [0.92, 0.42], [0.96, 0.5], [0.92, 0.56], [0, 0.56]]), 48), metal, 0],
      [plate(polar(f), 0.16, 0.05), main, 0.6],
      [plate(polar((a) => f(a + 0.35) * 0.72, 180), 0.09, 0.035), metal, 0.84],
      [plate(polar((a) => f(a + 0.7) * 0.55, 180), 0.08, 0.03), accent, 0.97],
      [new THREE.CylinderGeometry(0.36, 0.42, 0.12, 6).translate(0, 0.06, 0), dark, 1.07],
      [plate(emblem(id), 0.03, 0.008), glow, 1.19],
    ];
    cache.set(kind, parts);
  }
  const g = new THREE.Group();
  for (const [geo, mat, y] of cache.get(kind)) {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y; m.userData.y = y;
    m.castShadow = true;
    g.add(m);
  }
  return g;
}
