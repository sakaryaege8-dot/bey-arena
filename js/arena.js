import * as THREE from 'three';
import { R, GAPS, GAP_HALF, bowlY } from './sim.js';
import { NOISE } from './fx.js';
import { ARENAS } from './arenas.js';
import { buildEnv } from './env.js';

const TAU = Math.PI * 2;
const V = (x, y) => new THREE.Vector2(x, y);

const K = R / 15;               // işaretler arena ile birlikte büyür
function band(r0, r1, a0, a1, mat, lift = 0.015) {
  r0 *= K; r1 *= K;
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

  // Çanağın yüzey deseni temaya göre değişir (lav damarı, buz çatlağı, neon ızgara, taş, panel)
  const U = { pk: { value: 0 }, pc: { value: new THREE.Color() }, pt: { value: 0 } };
  plastic.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform int pk;uniform vec3 pc;uniform float pt;${NOISE}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if(pk>0){vec2 q=vP.xz;float r=length(q),a=atan(q.y,q.x);
        if(pk==1){vec2 w=q*.3+fbm(q*.35)*1.3;float m=abs(fbm(w*1.7)-.5);float n=fbm(q*.9);diffuseColor.rgb*=.65+.7*n;totalEmissiveRadiance+=pc*smoothstep(.028,0.,m)*(.75+.35*sin(pt*1.6+n*14.))*smoothstep(2.,9.,r)*.8;}
        else if(pk==2){float n=fbm(q*.45),m=abs(fbm(q*.55+8.)-.5);diffuseColor.rgb*=.7+.8*n;totalEmissiveRadiance+=pc*(smoothstep(.016,0.,m)*.2+smoothstep(.6,.85,n)*.07);}
        else if(pk==3){float g=min(abs(fract(r*.5)-.5),abs(fract(a*5.7296)-.5)*max(r,.1)*.35);float p=smoothstep(1.4,0.,abs(r-mod(pt*6.,24.)));totalEmissiveRadiance+=pc*smoothstep(.035,.0,g)*(.28+p*1.1)*smoothstep(.8,2.,r);}
        else if(pk==4){float k=floor(r/1.9),c=max(1.,floor(k*6.2832+.5));float u=fract(a/6.28318*c+k*.37),v=fract(r/1.9);float e=max(abs(u-.5),abs(v-.5));diffuseColor.rgb*=(.72+.5*h21(vec2(floor(a/6.28318*c+k*.37),k))+.3*(fbm(q*2.)-.5))*(1.-.5*smoothstep(.45,.495,e));}
        else {float k=floor(r/2.6);vec2 u=vec2(fract(a/6.28318*(6.+k*6.)),fract(r/2.6));float e=max(abs(u.x-.5),abs(u.y-.5));diffuseColor.rgb*=(.85+.3*h21(vec2(floor(a/6.28318*(6.+k*6.)),k)))*(1.-.45*smoothstep(.475,.497,e));totalEmissiveRadiance+=pc*step(.93,h21(vec2(floor(a/6.28318*(6.+k*6.)),k+9.)))*smoothstep(.12,.05,length(u-.5))*(.6+.6*sin(pt*3.+k));}}`);
  };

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
  const arc = (r0, r1, s0, s1) => {
    const s = new THREE.Shape(); s.absarc(0, 0, r1, s0, s1, false); s.absarc(0, 0, r0, s1, s0, true); s.closePath(); return s;
  };
  const wallGeo = (r0, r1, s0, s1) => new THREE.ExtrudeGeometry(arc(r0, r1, s0, s1), { depth: 7, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 48 });
  // Açık ve kapalı arenada değişen parçalar
  const open = new THREE.Group(), shut = new THREE.Group();
  g.add(open, shut);
  for (let i = 0; i < 3; i++) {
    const a = GAPS[i];
    // Çıkış ağızları: uyarı şeritleri
    for (let k = 0; k < 3; k++) {
      const w = GAP_HALF * (0.55 + k * 0.2);
      open.add(band(11.7 + k * 1.05, 12.12 + k * 1.05, a - w, a + w, k === 2 ? hot : line));
    }
    const b = a + Math.PI / 3;
    g.add(band(4.6, 9.3, b - 0.022, b + 0.022, pale));

    // Ağızların arasındaki duvar
    const s0 = a + GAP_HALF + 0.03, s1 = a + TAU / 3 - GAP_HALF - 0.03;
    const wall = new THREE.Mesh(wallGeo(R + 0.08, R + 1.1, s0, s1), wallMat);
    wall.rotation.x = Math.PI / 2; wall.position.y = bowlY(R) + 1.4;
    wall.castShadow = wall.receiveShadow = true;
    const trim = new THREE.Mesh(new THREE.ExtrudeGeometry(arc(R + 0.45, R + 0.7, s0, s1), { depth: 0.05, bevelEnabled: false, curveSegments: 48 }), line);
    trim.rotation.x = Math.PI / 2; trim.position.y = bowlY(R) + 1.53;
    g.add(wall, trim);
    // Kapalı mod: ağızları kapatan sürgülü kapılar
    const gate = new THREE.Mesh(wallGeo(R + 0.02, R + 1.0, a - GAP_HALF - 0.035, a + GAP_HALF + 0.035), wallMat); gate.rotation.x = Math.PI / 2; gate.position.y = bowlY(R) + 1.25; gate.castShadow = gate.receiveShadow = true;
    for (const w of [-0.075, 0, 0.075]) shut.add(new THREE.Mesh(new THREE.ExtrudeGeometry(arc(R - 0.06, R + 0.05, a + w - 0.014, a + w + 0.014), { depth: 1.5, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, bowlY(R) + 1.1, 0), hot));
    const cap = new THREE.Mesh(new THREE.ExtrudeGeometry(arc(R + 0.4, R + 0.65, a - GAP_HALF - 0.03, a + GAP_HALF + 0.03), { depth: 0.05, bevelEnabled: false, curveSegments: 12 }).rotateX(Math.PI / 2).translate(0, bowlY(R) + 1.39, 0), hot);
    shut.add(gate, cap);
  }

  scene.add(g);

  const glow = new THREE.Color(), base = new THREE.Color(), envs = new Map();
  let env = null, T = null;
  return {
    group: g,
    setClosed(c) { open.visible = !c; shut.visible = c; },
    set(k) {
      if (T === ARENAS[k]) return T;
      T = ARENAS[k];
      if (!envs.has(k)) { const e = buildEnv(T); scene.add(e.group); envs.set(k, e); }
      for (const e of envs.values()) e.group.visible = false;
      env = envs.get(k); env.group.visible = true;
      plastic.color.setHex(T.bowl); plastic.roughness = T.rough; plastic.clearcoat = T.coat; wallMat.color.setHex(T.wall); wallMat.clearcoat = T.coat; wallMat.roughness = Math.max(0.2, T.rough);
      line.color.setHex(T.line); pale.color.setHex(T.pale); hot.emissive.setHex(T.hot);
      U.pk.value = T.pat; U.pc.value.setHex(T.patC);
      return T;
    },
    update(time, hype, energy = 0, hex = 0xffd21f, px = 700) {
      env.update(time, hype, px); U.pt.value = time;
      // Ultimate sırasında arena çizgileri topacın rengiyle yanar
      glow.setHex(hex); const lit = T.lit || 0;
      line.emissive.setHex(T.line).multiplyScalar(lit * (1 - energy)).add(base.copy(glow).multiplyScalar(energy * 0.8));
      pale.emissive.setHex(T.pale).multiplyScalar(lit * 0.8 * (1 - energy)).add(base.copy(glow).multiplyScalar(energy * (0.6 + 0.3 * Math.sin(time * 22))));
      line.emissiveIntensity = pale.emissiveIntensity = 1;
      hot.emissiveIntensity = 1.3 + Math.sin(time * 4) * 0.5;
    },
  };
}
