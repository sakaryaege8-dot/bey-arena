import * as THREE from 'three';
import { R, GAPS, GAP_HALF, bowlY } from './sim.js';

const TAU = Math.PI * 2;
const V = (x, y) => new THREE.Vector2(x, y);

function band(r0, r1, a0, a1, mat, lift = 0.015) {
  const pts = [];
  for (let i = 0; i <= 6; i++) { const r = r0 + (r1 - r0) * i / 6; pts.push(V(r, bowlY(r) + lift)); }
  const len = a1 - a0;
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, Math.max(6, Math.ceil(len * 24)), Math.PI / 2 - a1, len), mat);
  m.receiveShadow = true;
  return m;
}

export function buildArena(scene) {
  const g = new THREE.Group();
  const DS = { side: THREE.DoubleSide };
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0x125a72, roughness: 0.3, metalness: 0.1, clearcoat: 0.7, clearcoatRoughness: 0.25, ...DS });
  const wallMat = new THREE.MeshPhysicalMaterial({ color: 0x0e3a47, roughness: 0.3, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.2 });
  const line = new THREE.MeshStandardMaterial({ color: 0xffd21f, emissive: 0xffd21f, emissiveIntensity: 0, roughness: 0.5, ...DS });
  const pale = new THREE.MeshStandardMaterial({ color: 0x4fa3ad, emissive: 0x4fa3ad, emissiveIntensity: 0, roughness: 0.5, ...DS });
  const hot = new THREE.MeshStandardMaterial({ color: 0x220800, emissive: 0xff5a1f, emissiveIntensity: 1.6, ...DS });

  const prof = [];
  for (let i = 0; i <= 60; i++) { const r = (R + 0.1) * i / 60; prof.push(V(r, bowlY(r))); }
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(prof, 128), plastic);
  bowl.receiveShadow = true;
  g.add(bowl);

  g.add(band(0, 0.7, 0, TAU, line), band(4.2, 4.32, 0, TAU, pale), band(9.6, 9.86, 0, TAU, line));
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * TAU;
    g.add(band(10.05, i % 3 ? 10.35 : 10.8, a - 0.01, a + 0.01, pale));
  }
  for (let i = 0; i < 3; i++) {
    const a = GAPS[i];
    // Çıkış ağızları: uyarı şeritleri
    for (let k = 0; k < 3; k++) {
      const w = GAP_HALF * (0.55 + k * 0.2);
      g.add(band(11.7 + k * 1.05, 12.12 + k * 1.05, a - w, a + w, k === 2 ? hot : line));
    }
    const b = a + Math.PI / 3;
    g.add(band(4.6, 9.3, b - 0.022, b + 0.022, pale));

    // Ağızların arasındaki duvar
    const s0 = a + GAP_HALF + 0.03, s1 = a + TAU / 3 - GAP_HALF - 0.03;
    const arc = (r0, r1) => {
      const s = new THREE.Shape();
      s.absarc(0, 0, r1, s0, s1, false);
      s.absarc(0, 0, r0, s1, s0, true);
      s.closePath();
      return s;
    };
    const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(arc(R + 0.08, R + 1.1), { depth: 6.2, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 48 }), wallMat);
    wall.rotation.x = Math.PI / 2; wall.position.y = 4.65;
    wall.castShadow = wall.receiveShadow = true;
    const trim = new THREE.Mesh(new THREE.ExtrudeGeometry(arc(R + 0.45, R + 0.7), { depth: 0.05, bevelEnabled: false, curveSegments: 48 }), line);
    trim.rotation.x = Math.PI / 2; trim.position.y = 4.78;
    g.add(wall, trim);
  }

  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x141b22, roughness: 0.55, metalness: 0.4 }));
  floor.position.y = -1.6; floor.receiveShadow = true;
  g.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(19, 19.6, 96).rotateX(-Math.PI / 2), line);
  ring.position.y = -1.58; g.add(ring);

  // Tribün: basit seyirciler
  const N = 800, crowd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.42, 0.7, 3, 8), new THREE.MeshStandardMaterial({ roughness: 0.9 }), N);
  const seats = [], c = new THREE.Color(), pal = [0x2b3b46, 0x35505c, 0x453a4a, 0x59402f, 0x6b2d22, 0x1f5c5a, 0x8a7325];
  for (let i = 0; i < N; i++) {
    const row = i % 5, a = (Math.floor(i / 5) / (N / 5)) * TAU + row * 0.02 + Math.random() * 0.02, r = 26 + row * 2.1;
    seats.push([Math.cos(a) * r, -0.3 + row * 1.35, Math.sin(a) * r, Math.random() * TAU]);
    crowd.setColorAt(i, c.setHex(pal[Math.floor(Math.random() * pal.length)]));
  }
  for (let k = 0; k < 5; k++) {
    const step = new THREE.Mesh(new THREE.CylinderGeometry(25 + k * 2.1, 25 + k * 2.1, 1.35, 72, 1, true), new THREE.MeshStandardMaterial({ color: 0x10171d, roughness: 0.8, side: THREE.BackSide }));
    step.position.y = -1.6 + k * 1.35 + 0.3;
    const top = new THREE.Mesh(new THREE.RingGeometry(25 + k * 2.1, 27.1 + k * 2.1, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x18222a, roughness: 0.8 }));
    top.position.y = step.position.y + 0.67;
    g.add(step, top);
  }
  g.add(crowd);
  scene.add(g);

  const M = new THREE.Matrix4(), glow = new THREE.Color();
  return {
    group: g,
    update(time, hype, energy = 0, hex = 0xffd21f) {
      for (let i = 0; i < N; i++) {
        const [x, y, z, p] = seats[i];
        M.makeTranslation(x, y + Math.abs(Math.sin(time * (2 + hype * 5) + p)) * (0.08 + hype * 0.7), z);
        crowd.setMatrixAt(i, M);
      }
      crowd.instanceMatrix.needsUpdate = true;
      // Ultimate sırasında arena çizgileri topacın rengiyle yanar
      glow.setHex(hex); line.emissive.copy(glow); pale.emissive.copy(glow);
      line.emissiveIntensity = energy * 0.8; pale.emissiveIntensity = energy * (0.6 + 0.3 * Math.sin(time * 22));
      hot.emissiveIntensity = 1.3 + Math.sin(time * 4) * 0.5;
    },
  };
}
