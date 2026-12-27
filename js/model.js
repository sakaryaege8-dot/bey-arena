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
export function buildTop(kind) {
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
