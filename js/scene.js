import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TOPS } from './tops.js';
import { bowlY, R, CAST } from './sim.js';
import { buildTop, bladeOf, giantSword } from './model.js';
import { buildArena } from './arena.js';
import {
  rand, ADD, floorY, count, Particles, Sparks, Shapes, Bolts, Trail, tornado, groundMesh, shellMat,
  RING, CRACK, SIGIL, FROST, GLOW, TARGET, SWEEP, ImpactShader, moon,
} from './fx.js';

export const PCOL = [0xff4a2b, 0x19d3c5];
const GHOSTS = 5, UP = new THREE.Vector3(0, 1, 0);
// Ultimate kamera planları: [uzaklık, yükseklik oranı, başlangıç açısı, bitiş açısı]
const SHOT = { ejder: [14, 0.42, 0.5, 0.1], kale: [15, 0.75, 0.2, -0.2], anka: [16, 0.6, 1.1, -0.9], kurt: [17, 0.5, -0.3, 0.1], kilic: [15, 0.55, -0.7, 0.3], kanat: [15, 0.38, 0, 0], ayejder: [16, 0.4, 0.45, 0.1] };
const ease = (x) => x * x * (3 - 2 * x);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;
// Işıktan kanat: yelpaze tüyler
function lightWings() {
  const shapes = Array.from({ length: 7 }, (_, k) => {
    const a = 0.12 + k * 0.19, L = 5.4 - Math.abs(k - 2.2) * 0.62, w = 0.36, c = Math.cos(a), s = Math.sin(a), sh = new THREE.Shape();
    [[0.6, -0.08], [L * 0.7, -w], [L, 0.12], [L * 0.72, w * 0.7], [0.6, 0.1]].forEach(([x, y], n) => { const px = x * c - y * s, py = x * s + y * c; n ? sh.lineTo(px, py) : sh.moveTo(px, py); });
    return sh;
  });
  const geo = new THREE.ShapeGeometry(shapes), g = new THREE.Group();
  for (const sx of [1, -1]) {
    const h = new THREE.Group();
    [[0x2f86ff, 1, 0], [0xffdf4a, 0.72, 0.05]].forEach(([c, k, z]) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ ...ADD, color: new THREE.Color(c).multiplyScalar(0.95) })); m.scale.setScalar(k); m.position.z = z; h.add(m); });
    h.scale.x = sx; g.add(h);
  }
  return g;
}

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

class TopView {
  constructor(stage, i) {
    const scene = stage.scene;
    this.stage = stage; this.i = i; this.kind = -1; this.angle = Math.random() * 6; this.wob = Math.random() * 6;
    this.group = new THREE.Group(); this.lean = new THREE.Group(); this.spinner = new THREE.Group();
    this.group.add(this.lean); this.lean.add(this.spinner);

    // Dönüşün hareket bulanıklığı: dönen ışık yayları
    this.blur = new THREE.Mesh(new THREE.RingGeometry(0.55, 1.34, 64, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      ...ADD, uniforms: { c: { value: new THREE.Color() }, k: { value: 0 }, t: { value: 0 } },
      vertexShader: 'varying vec2 u;void main(){u=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float k,t;void main(){float r=length(u),a=atan(u.y,u.x);float s=pow(max(.5+.5*sin(a*3.+t+r*3.),0.),3.)+.6*pow(max(.5+.5*sin(a*5.-t*.7-r*5.),0.),4.);float m=smoothstep(.55,.95,r)*smoothstep(1.34,1.16,r);float v=(s*.55+.12)*m*k;gl_FragColor=vec4(mix(c,vec3(1.),s*.25)*v,v);}',
    }));
    this.blur.position.y = 0.74; this.lean.add(this.blur);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.58, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: PCOL[i], transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.group.add(this.ring);
    this.aura = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.35, 2.6, 48, 1, true).translate(0, 1.3, 0), new THREE.ShaderMaterial({
      ...ADD, uniforms: { c: { value: new THREE.Color() }, k: { value: 0 }, t: { value: 0 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float k,t;void main(){float s=.5+.5*sin(u.x*37.7+t*16.+u.y*5.),z=.5+.5*sin(u.x*62.8-t*11.+sin(u.y*9.-t*12.)*1.5);float a=pow(clamp(1.-u.y,0.,1.),1.6)*(.25+.5*s+.45*z*z)*k;gl_FragColor=vec4(c*1.15*a,a);}',
    }));
    this.group.add(this.aura);

    // Enerji toplama: jiroskop halkaları, zemin mührü, ışık sütunu
    this.gyro = [0, 1, 2].map((k) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(2 + k * 0.4, 0.035 + k * 0.008, 8, 80), new THREE.MeshBasicMaterial({ ...ADD }));
      m.position.y = 0.8; m.visible = false; this.group.add(m); return m;
    });
    this.sigil = groundMesh(SIGIL); this.glow = groundMesh(GLOW); this.mark = groundMesh(TARGET);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), shellMat(0xffffff));
    this.dome.material.uniforms.mode.value = 1;
    this.fire = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), shellMat(0xff6408));
    this.fire.material.uniforms.mode.value = 2;
    this.storm = tornado();
    this.whirl = tornado(0xff4a08, 0xffc04a); this.moonM = moon();
    this.cloud = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: 0x3a3452, emissive: 0x9a86ff, emissiveIntensity: 0.2, roughness: 1 }), 16);
    for (let n = 0; n < 16; n++) { const a = n * 2.4, d = Math.sqrt(n / 16) * 3.6, q = rand(1.2, 2.1); this.cloud.setMatrixAt(n, stage.m4.makeScale(q, q * 0.6, q).setPosition(Math.cos(a) * d, rand(-0.3, 0.6), Math.sin(a) * d)); }
    this.fort = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.5, 1, 6).translate(0, 0.5, 0), new THREE.MeshPhysicalMaterial({ color: 0x9fe2ff, emissive: 0x2a8fe0, emissiveIntensity: 0.5, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.82, flatShading: true }), 16);
    this.cloud.frustumCulled = this.fort.frustumCulled = false;
    this.blades = new THREE.Group(); for (let n = 0; n < 6; n++) this.blades.add(giantSword());
    this.sweep = groundMesh(SWEEP); this.tips = [new Trail(scene, 0.5), new Trail(scene, 0.5)];
    for (const m of [this.whirl, this.moonM, this.cloud, this.fort, this.blades, this.sweep]) { m.visible = false; scene.add(m); }
    this.ice = new THREE.InstancedMesh(new THREE.ConeGeometry(0.34, 1, 5).translate(0, 0.5, 0), new THREE.MeshPhysicalMaterial({ color: 0xa8e6ff, emissive: 0x2f9dff, emissiveIntensity: 0.55, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.88, flatShading: true }), 18);
    this.ice.frustumCulled = false; this.iceT = 0; this.iceAt = new THREE.Vector3();
    this.iceSeed = Array.from({ length: 18 }, (_, k) => [k / 18 * 6.283 + rand(-0.12, 0.12), k % 2 ? rand(1.7, 2.2) : rand(2.5, 3.2), rand(0.9, 2.3), rand(0.2, 0.55), rand(0, 0.25)]);
    this.sword = giantSword(); this.wings = lightWings();
    this.spirits = [0, 1].map(() => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.1, 6).translate(0, 0.3, 0), new THREE.MeshBasicMaterial({ ...ADD, color: new THREE.Color(2.0, 1.1, 2.7) })); m.visible = false; scene.add(m);
      return { m, t: new Trail(scene, 1.05), p: new THREE.Vector3() };
    });
    this.sword.visible = this.wings.visible = false; scene.add(this.sword, this.wings);
    this.light = new THREE.PointLight(0xffffff, 0, 15, 1.7);
    scene.add(this.group, this.sigil, this.glow, this.mark, this.dome, this.fire, this.storm, this.ice, this.light);
    for (const m of [this.sigil, this.glow, this.mark, this.dome, this.fire, this.storm, this.ice]) m.visible = false;

    // Hızlıyken geride kalan enerji siluetleri
    this.ghosts = Array.from({ length: GHOSTS }, () => {
      const m = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ ...ADD, opacity: 0 })); m.visible = false; scene.add(m); return m;
    });
    this.hist = [];
    this.trail = new Trail(scene, 0.95);
    this.debris = null; this.k = { cast: 0, sp: 0, stun: 0 };
    this.tilt = { x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0 };
  }

  setKind(kind) {
    if (kind === this.kind) return;
    this.kind = kind;
    const T = this.T = TOPS[kind];
    this.spinner.clear(); this.spinner.add(buildTop(kind));
    const blade = bladeOf(this.spinner.children[0].children[2]);
    for (const g of this.ghosts) { g.geometry = blade; g.material.color.setHex(T.fx); }
    this.col = new THREE.Color(T.fx);
    this.blur.material.uniforms.c.value.setHex(T.fx); this.aura.material.uniforms.c.value.setHex(T.fx);
    this.sigil.material.uniforms.c.value.setHex(T.fx); this.sigil.material.uniforms.c2.value.setHex(T.fx2);
    this.sigil.material.uniforms.sty.value = ['ejder', 'kale', 'anka', 'kurt', 'kilic', 'kanat', 'ayejder'].indexOf(T.id);
    this.sweep.material.uniforms.c.value.setHex(T.fx); this.sweep.material.uniforms.c2.value.setHex(T.fx2);
    this.glow.material.uniforms.c.value.setHex(T.fx); this.mark.material.uniforms.c.value.setHex(0xff4a12);
    this.dome.material.uniforms.c.value.setHex(T.fx); this.light.color.setHex(T.fx);
    this.gyro.forEach((m, k) => m.material.color.setHex(k === 1 ? T.fx2 : T.fx).multiplyScalar(2.6));
    this.reset();
  }

  reset() {
    this.debris = null; this.stopT = 0; this.hist.length = 0; this.trail.clear(); this.iceT = 0;
    this.k = { cast: 0, sp: 0, stun: 0 }; Object.assign(this.tilt, { x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0 });
    for (const m of this.spinner.children[0].children) { m.position.set(0, m.userData.y, 0); m.rotation.set(0, 0, 0); }
  }

  hideFx() {
    for (const m of [this.sigil, this.glow, this.mark, this.dome, this.fire, this.storm, this.ice, ...this.gyro, ...this.ghosts, this.whirl, this.moonM, this.cloud, this.fort, this.blades, this.sweep, this.sword, this.wings, ...this.spirits.map((q) => q.m)]) m.visible = false;
    for (const q of this.spirits) q.t.clear();
    for (const q of this.tips) q.clear();
    this.light.intensity = 0; this.aura.visible = false; this.trail.m.visible = false;
  }

  // Darbe tepkisi: gövde darbe yönünde yatar, hafifçe sekip yaylanarak toparlar
  jolt(dx, dz, p) { this.tilt.vz -= dx * p * 9; this.tilt.vx += dz * p * 9; this.tilt.vy += p * 3.2; }

  burst() {
    this.debris = this.spinner.children[0].children.map((m) => {
      const a = rand(0, 6.28), s = rand(5, 13);
      return { m, v: new THREE.Vector3(Math.cos(a) * s, rand(8, 17), Math.sin(a) * s), w: new THREE.Vector3(rand(-13, 13), rand(-13, 13), rand(-13, 13)) };
    });
    this.lean.rotation.set(0, 0, 0); this.lean.position.y = 0; this.spinner.rotation.y = 0;
  }

  showcase(x, y, z, scale, dt, time) {
    this.hideFx();
    this.group.visible = true;
    if (this.debris) this.reset();
    this.group.position.set(x, y + Math.sin(time * 1.6 + this.i) * 0.08, z);
    this.group.scale.setScalar(scale);
    this.angle += dt * 1.6;
    this.spinner.rotation.y = this.angle; this.lean.position.y = 0;
    this.lean.rotation.set(0.5, 0, this.i ? 0.12 : -0.12);
    this.blur.visible = false; this.ring.visible = false;
  }

  update(t, dt, time) {
    this.group.scale.setScalar(1);
    this.group.visible = t.state !== 'wait';
    if (!this.group.visible) { this.hideFx(); if (this.debris || this.hist.length || this.stopT || this.trail.pts.length) this.reset(); return; }
    this.group.position.set(t.x, t.y, t.z);
    const { T, k, tilt } = this, S = this.stage, id = T.id;
    const sf = Math.max(0, t.spin / 100), live = t.state === 'play', sp = Math.hypot(t.vx, t.vz);
    const casting = live && t.cast > 0, ult = live && t.special > 0;
    const c = casting ? 1 - t.cast / CAST : 0;
    k.cast = damp(k.cast, casting ? 1 : 0, casting ? 9 : 7, dt); k.sp = damp(k.sp, ult ? 1 : 0, 8, dt); k.stun = damp(k.stun, t.stun > 0 ? 1 : 0, 12, dt);
    const flying = ult && id === 'ejder';

    // Yay-sönümleyici ile darbe sallantısı
    const h = Math.min(dt, 0.033);
    for (const a of ['x', 'z', 'y']) { const v = 'v' + a; tilt[v] += (-tilt[a] * 210 - tilt[v] * 13) * h; tilt[a] += tilt[v] * h; }

    if (this.debris) this.scatter(t, dt); else {
      // Ay Ejderi ters yöne döner
      this.angle -= (T.swirl < 0 ? -1 : 1) * (live ? 9 + sf * 34 + k.cast * 40 * c + k.sp * 18 : sf * 20) * dt;
      this.spinner.rotation.y = this.angle;
      this.wob += dt * (6 + (1 - sf) * 6);
      const w = live ? 0.03 + Math.pow(Math.max(0, 1 - sf * 1.8), 2) * 0.38 + k.stun * 0.2 : 0;
      const slope = 0.021;
      // Hıza ve eğime göre yatış
      let fx = t.vx, fz = t.vz;
      if (S.clash) { const o = S.clash[1 - this.i], dx = o.x - t.x, dz = o.z - t.z, l = Math.hypot(dx, dz) || 1, p = 26 + Math.sin(time * 70 + this.i) * 7; fx = dx / l * p; fz = dz / l * p; }
      const lx = -t.z * slope * 0.8 + fz * 0.0125, lz = t.x * slope * 0.8 - fx * 0.0125;
      this.lx = damp(this.lx || 0, lx, 14, dt); this.lz = damp(this.lz || 0, lz, 14, dt);
      let rx = this.lx + Math.cos(this.wob) * w + THREE.MathUtils.clamp(tilt.x, -0.6, 0.6), rz = this.lz + Math.sin(this.wob) * w + THREE.MathUtils.clamp(tilt.z, -0.6, 0.6);
      let ly = Math.max(0, tilt.y) + ease(Math.min(1, c * 1.6)) * 1.5 * k.cast;
      if (casting) { rx *= 1 - k.cast; rz *= 1 - k.cast; ly += Math.sin(time * 60) * 0.05 * c; }
      if (t.state === 'stop') { this.stopT = Math.min(1, (this.stopT || 0) + dt * 1.6); rx = 0; rz = ease(this.stopT) * 0.95; ly = this.stopT * 0.35; }
      if (t.state === 'out') { rx = time * 7; rz = 0.6; }
      this.lean.rotation.set(rx, 0, rz); this.lean.position.y = ly;
    }

    const g = floorY(t.x, t.z), y0 = t.y + this.lean.position.y;
    this.blur.visible = live;
    this.blur.material.uniforms.k.value = 0.25 + sf * 0.7 + Math.min(0.9, sp / 40) + k.cast + k.sp * 0.6; this.blur.material.uniforms.t.value = this.angle * 1.5;
    this.ring.visible = live && !flying; this.ring.position.y = g - t.y + 0.12;
    this.ring.rotation.set(-t.z * 0.021, 0, t.x * 0.021);
    this.ring.material.color.setHex(t.stun > 0 ? 0x9aa7ad : PCOL[this.i]); this.ring.material.opacity = 1 - k.cast * 0.8;
    const ready = live && t.energy >= 100 && !casting;
    const u = this.aura.material.uniforms; u.t.value = time;
    u.k.value = damp(u.k.value, casting ? 0.3 + c * 0.45 : S.clash ? 1.2 : ult ? 1.1 : t.dashT > 0 ? 0.6 : ready ? 0.42 + Math.sin(time * 7) * 0.12 : 0, 9, dt);
    this.aura.visible = u.k.value > 0.01; this.aura.scale.y = 1 + c * 1.6;
    this.light.position.set(t.x, y0 + 1.4, t.z);
    this.light.intensity = damp(this.light.intensity, live ? sf * 3 + (t.dashT > 0 ? 16 : 0) + k.cast * c * 55 + (ult ? 26 : 0) : 0, 12, dt);

    this.castFx(k.cast, c, casting, dt, time);
    this.ultFx(t, k.sp, ult, dt, time);
    this.motion(t, sp, sf, live, dt, y0, flying);
    if (k.stun > 0.05 && live && Math.random() < dt * 14) {
      const a = rand(0, 6.28); S.bolts.fire(t.x + Math.cos(a) * 1.1, t.y + 0.4, t.z + Math.sin(a) * 1.1, t.x - Math.cos(a) * 1.1, t.y + 1.3, t.z - Math.sin(a) * 1.1, S.stunCol[this.i], { life: 0.12, w: 0.05, j: 0.4 });
    }
  }

  // Hazırlık sahnesi: her ultimate kendi dünyasını kurar
  castFx(q, c, casting, dt, time) {
    const { x, y, z } = this.group.position, S = this.stage, T = this.T, id = T.id, on = q > 0.01, g = floorY(x, z), ly = this.lean.position.y, P = S.parts, e = ease(Math.min(1, c));
    this.sigil.visible = this.glow.visible = on;
    const gyro = { kurt: 1, kanat: 2, ayejder: 3 }[id];
    this.gyro.forEach((m, n) => {
      m.visible = on && !!gyro; if (!m.visible) return;
      const out = casting ? 1 : 1 + (1 - q) * 3; m.material.opacity = q;
      if (gyro === 1) { // elektron yörüngeleri
        const w = time * (7 + n * 3) * (n % 2 ? -1 : 1); m.scale.setScalar((1.5 - e * 0.65) * out); m.position.y = 0.8 + ly; m.rotation.set(w * 0.8 + n, w, n * 1.05);
      } else if (gyro === 2) { // gökten inen haleler
        m.scale.setScalar((0.6 + n * 0.32) * out); m.position.y = 0.6 + ly + (1 - e) * (6 + n * 3) + n * 1.15; m.rotation.set(Math.PI / 2 + Math.sin(time * 2 + n) * 0.06, 0, 0);
      } else { // çapraz ay yörüngeleri
        m.scale.setScalar((1.25 + n * 0.12) * out); m.position.y = 0.9 + ly; m.rotation.set(Math.PI / 2 + (n - 1) * 0.75, (n - 1) * 0.5, time * 2);
      }
    });
    for (const m of [this.whirl, this.cloud, this.fort, this.moonM]) m.visible = false;
    this.blades.visible = id === 'kilic' && casting;
    const sp = this.k.sp;
    if (id === 'ayejder' && (on || sp > 0.02)) { // hilal ultimate boyunca gökte kalır
      const k = Math.max(q * e, sp); this.moonM.visible = true; this.moonM.material.uniforms.k.value = k;
      this.moonM.position.set(x * 0.6, 8 + k * 3, z * 0.6 - 9); this.moonM.scale.setScalar(6.5); this.moonM.quaternion.copy(S.camera.quaternion);
    }
    if (id === 'kurt' && (on || sp > 0.02)) { // fırtına bulutu
      const k = Math.max(q * Math.min(1, c * 1.8), sp); this.cloud.visible = true; this.cloud.position.set(x, g + 10.5, z); this.cloud.scale.setScalar(0.2 + k * 1.05); this.cloud.rotation.y = time * 0.5;
      this.cloud.material.emissiveIntensity = Math.random() < 0.16 ? 1.5 : 0.18;
    }
    if (!on) return;
    this.sigil.position.set(x, 0, z); this.sigil.scale.setScalar(casting ? (id === 'kale' || id === 'anka' ? 6.2 : 4.8) * ease(Math.min(1, c * 2.6)) + 0.01 : 5 + (1 - q) * 3);
    this.sigil.material.uniforms.t.value = time * (1 + c * 0.6); this.sigil.material.uniforms.k.value = q * (0.75 + c * 0.7);
    this.glow.position.set(x, 0, z); this.glow.scale.setScalar(7.5); this.glow.material.uniforms.k.value = q * c * 0.45;

    if (id === 'ejder') { // ateş girdabı
      this.whirl.visible = true; this.whirl.position.set(x, g - 0.2, z); this.whirl.scale.set(0.55 + e * 0.15, (0.15 + e * 0.95) * q, 0.55 + e * 0.15);
      for (const m of this.whirl.children) { m.material.uniforms.t.value = time * 1.5; m.material.uniforms.k.value = q; }
    }
    if (id === 'kale') { // yerden yükselen buz kalesi
      this.fort.visible = true; const M = S.m4, Q = S.q4, V = S.v3, E = S.e4, W = S.v4;
      for (let n = 0; n < 16; n++) {
        const a = n / 16 * 6.283 + 0.1, big = n % 2, up = Math.min(1, Math.max(0, c * 2.2 - (n % 8) * 0.12)), out = casting ? 0 : (1 - q) * 6, r = (big ? 3.1 : 2.5) + out;
        const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, h = (big ? 4.4 : 2.6) * (casting ? 1 - Math.pow(1 - up, 3) : q);
        V.set(px, floorY(px, pz) - 0.1 + (casting ? 0 : (1 - q) * 3), pz); E.set(Math.sin(a) * 0.16, a, -Math.cos(a) * 0.16); W.set(big ? 1.5 : 1.1, Math.max(0.001, h), big ? 1.5 : 1.1);
        this.fort.setMatrixAt(n, M.compose(V, Q.setFromEuler(E), W));
      }
      this.fort.instanceMatrix.needsUpdate = true;
    }
    if (id === 'kilic') this.blades.children.forEach((m, n) => { // etrafta dönen, sonra gövdede birleşen kılıçlar
      const a = n / 6 * 6.283 + time * (2 + c * 7), r = 3.4 * (1 - Math.pow(c, 5)); m.position.set(x + Math.cos(a) * r, g + 4.6 + Math.sin(time * 5 + n) * 0.15 - Math.pow(c, 6) * 2, z + Math.sin(a) * r);
      m.rotation.set(Math.PI / 2, 0, a); m.scale.setScalar(0.52 * ease(Math.min(1, c * 5 - n * 0.35 < 0 ? 0 : c * 5 - n * 0.35)) + 0.001);
    });
    if (id === 'kanat') { // ışıktan kanatlar açılır
      const o = ease(Math.min(1, Math.max(0, c * 1.7 - 0.3)));
      if (casting) { this.wings.visible = o > 0.02; this.wings.position.set(x, y + 0.6 + ly, z); this.wings.rotation.y = 0; this.wings.scale.setScalar(0.35 + o * 0.85); this.wings.children[0].rotation.z = 1.25 * (1 - o); this.wings.children[1].rotation.z = -1.25 * (1 - o); }
    }
    if (!casting) return;

    const ring = (r) => { const a = rand(0, 6.28); return [x + Math.cos(a) * r, z + Math.sin(a) * r, a]; };
    if (id === 'ejder') for (let n = count(90 + c * 260, dt); n--;) { const [a, b, w] = ring(rand(0.8, 3.4)); P.add(a, g + 0.1, b, -Math.sin(w) * 6, rand(5, 14), Math.cos(w) * 6, rand(0.35, 0.8), rand(0.4, 1.1), Math.random() < 0.65 ? 0xff4a08 : 0xffb02e, 1.4, -3, 1.5); }
    if (id === 'kale') for (let n = count(150, dt); n--;) { const [a, b, w] = ring(rand(1, 6)); P.add(a, g + rand(3, 8), b, -Math.sin(w) * 3, -rand(2, 6), Math.cos(w) * 3, 1, rand(0.12, 0.32), 0xe8faff, 1.6, 0, 0.6); }
    if (id === 'anka') for (let n = count(110 + c * 260, dt); n--;) { const h = rand(0, 1), [a, b, w] = ring(1.4 + (1 - c) * 4 + h * 2.4); P.add(a, g + h * 6, b, -Math.sin(w) * 15, rand(3, 8), Math.cos(w) * 15, 0.5, rand(0.2, 0.55), Math.random() < 0.5 ? 0x22e080 : 0xe9ffd2, 1.6, 0, 1.4); }
    if (id === 'kurt' && Math.random() < dt * (7 + c * 26)) {
      const [a, b] = ring(rand(0, 1.4)); S.bolts.fire(a, g + 10, b, x, y + 0.9 + ly, z, Math.random() < 0.5 ? 0xffe22e : 0x8a68ff, { life: 0.16, w: 0.13 + c * 0.1, j: 1.3 });
      const [p, o] = ring(rand(2.5, 5)); S.bolts.fire(x, y + 0.8 + ly, z, p, g + 0.1, o, 0xb59cff, { life: 0.13, w: 0.06, j: 0.8 });
    }
    if (id === 'kilic') for (let n = count(90, dt); n--;) { const [a, b] = ring(rand(0.2, 4.4)); P.add(a, g + 0.1, b, 0, rand(5, 13), 0, 0.6, rand(0.14, 0.34), Math.random() < 0.7 ? 0xffd65a : 0xff2438, 2.2, 0, 0.5); }
    if (id === 'kanat') for (let n = count(130, dt); n--;) { const [a, b] = ring(rand(0.5, 5.5)); P.add(a, g + rand(6, 11), b, rand(-1.5, 1.5), -rand(3, 7), rand(-1.5, 1.5), 1.1, rand(0.2, 0.5), Math.random() < 0.6 ? 0xffffff : 0x6fb0ff, 1.5, 0, 0.8); }
    if (id === 'ayejder') for (let n = count(80 + c * 240, dt); n--;) P.gather(this.group, 6.5, rand(0.4, 0.75), rand(0.18, 0.5), Math.random() < 0.6 ? 0x9a5cff : 0xff8ae6, 2);
  }

  ultFx(t, q, ult, dt, time) {
    const S = this.stage, id = this.T.id, on = q > 0.02;
    const { x, y, z } = t;
    if (id === 'ejder') {
      this.fire.visible = on; this.mark.visible = ult;
      if (on) {
        const v = new THREE.Vector3(t.vx, S.vy[this.i], t.vz), l = v.length() || 1;
        this.fire.position.set(x, y + 0.7, z).addScaledVector(v, -0.02);
        this.fire.quaternion.setFromUnitVectors(UP, v.divideScalar(-l));
        const s = q * 1.9; this.fire.scale.set(s, s * (1.1 + Math.min(1.5, l / 26)), s);
        this.fire.material.uniforms.t.value = time; this.fire.material.uniforms.k.value = q;
      }
      if (ult) {
        this.mark.position.set(x, 0, z); this.mark.scale.setScalar(5.5);
        this.mark.material.uniforms.t.value = time; this.mark.material.uniforms.p.value = Math.min(0.9, Math.max(0.05, (y - floorY(x, z)) / 10));
        for (let n = count(260, dt); n--;) S.parts.add(x + rand(-0.8, 0.8), y + rand(0, 1.4), z + rand(-0.8, 0.8), t.vx * 0.15 + rand(-2, 2), rand(-1, 3), t.vz * 0.15 + rand(-2, 2), rand(0.3, 0.75), rand(0.4, 1.1), Math.random() < 0.6 ? 0xff4a10 : 0xffa020, 1.5, -2, 2);
        for (let n = count(90, dt); n--;) S.sparks.add(x, y + 0.6, z, rand(-6, 6), rand(-2, 6), rand(-6, 6), 0.6, 0xffb040);
      }
    }
    if (id === 'kale') {
      this.dome.visible = on;
      if (on) {
        this.dome.position.set(x, y + 0.65, z); this.dome.scale.setScalar(1.85 * (0.6 + 0.4 * q) + Math.sin(time * 6) * 0.03);
        this.dome.rotation.y = time * 1.4; this.dome.material.uniforms.k.value = q * (t.special < 0.6 ? 0.6 + 0.4 * Math.sin(time * 40) : 1);
        if (ult && count(5, dt)) S.shapes.ground(FROST, x, z, 3.2, 0x8fe4ff, 1.5);
        if (ult) for (let n = count(70, dt); n--;) { const a = rand(0, 6.28); S.parts.add(x + Math.cos(a) * 1.8, y + rand(0, 1.6), z + Math.sin(a) * 1.8, -Math.sin(a) * 5, rand(0, 1.6), Math.cos(a) * 5, 0.6, rand(0.12, 0.3), 0xbfefff, 2, -0.5, 1); }
      }
    }
    if (id === 'anka') {
      this.storm.visible = on;
      if (on) {
        this.storm.position.set(x, y - 0.2, z); this.storm.scale.set(0.35 + q * 0.75, 0.2 + q * 0.8, 0.35 + q * 0.75);
        for (const m of this.storm.children) { m.material.uniforms.t.value = time; m.material.uniforms.k.value = q; }
        if (ult) {
          for (let n = count(190, dt); n--;) {
            const a = rand(0, 6.28), h = rand(0, 1), r = 1.2 + h * h * 4.4, v = 17 + h * 9;
            S.parts.add(x + Math.cos(a) * r, y + h * 8, z + Math.sin(a) * r, -Math.sin(a) * v, rand(2, 7), Math.cos(a) * v, 0.45, rand(0.15, 0.4), Math.random() < 0.5 ? 0x3cff9a : 0xe8ffd0, 1.7, 0, 1);
          }
          // Çekim akıntısı
          for (let n = count(90, dt); n--;) S.parts.gather(this.group, 11, 0.7, 0.2, 0x7dffb8, 1.5);
        }
      }
    }
    if (id === 'kurt' && ult) {
      for (let n = count(120, dt); n--;) S.parts.add(x + rand(-1, 1), y + rand(0, 1.4), z + rand(-1, 1), rand(-3, 3), rand(0, 5), rand(-3, 3), 0.3, rand(0.15, 0.45), Math.random() < 0.6 ? 0xffe14a : 0x8a78ff, 2.4);
      if (Math.random() < dt * 30) { const a = rand(0, 6.28), r = rand(1.5, 3.4); S.bolts.fire(x, y + 0.7, z, x + Math.cos(a) * r, floorY(x, z) + rand(0, 1.6), z + Math.sin(a) * r, 0xffe96a, { life: 0.13, w: 0.08, j: 0.6 }); }
    }
    if (id === 'kilic') {
      this.sword.visible = this.sweep.visible = on;
      if (on) {
        const a = -time * 14.96;
        this.sword.position.set(x, y + 1.1, z); this.sword.rotation.y = a; this.sword.scale.setScalar(0.25 + q * 0.95);
        this.sweep.position.set(x, 0, z); this.sweep.scale.setScalar(8 * q + 0.01); this.sweep.material.uniforms.t.value = -a - Math.PI / 2; this.sweep.material.uniforms.k.value = q * 1.5;
        if (ult) for (let n = count(260, dt); n--;) {
          const b = a - rand(0, 0.5), r = rand(1.5, 7.4), dx = -Math.sin(b), dz = -Math.cos(b);
          S.parts.add(x + dx * r, y + 1.1 + rand(-0.2, 0.3), z + dz * r, dz * 5, rand(-0.5, 1.5), -dx * 5, rand(0.18, 0.4), rand(0.25, 0.7), Math.random() < 0.6 ? 0xffa51e : 0xff2a1a, 1.7, 0, 2);
        }
      }
    }
    if (id === 'kanat') {
      const w = this.wings.rotation.y;
      this.tips.forEach((tr, n) => { const s = (n ? -1 : 1) * 4.6; tr.update(x + Math.cos(w) * s, y + 2.4, z - Math.sin(w) * s, dt, this.col, 2.4, ult, 0.6); });
      if (t.cast <= 0) this.wings.visible = on;
      if (on && t.cast <= 0) {
        const flap = Math.sin(time * 17) * 0.22;
        this.wings.position.set(x, y + 0.7, z); this.wings.rotation.y = Math.atan2(-t.vx, -t.vz); this.wings.scale.setScalar(0.3 + q * 0.75);
        this.wings.children[0].rotation.set(0, 0, flap); this.wings.children[1].rotation.set(0, 0, -flap);
        if (ult) for (let n = count(110, dt); n--;) S.parts.add(x + rand(-2, 2), y + rand(0.4, 3), z + rand(-2, 2), -t.vx * 0.1, rand(-1, 1), -t.vz * 0.1, rand(0.4, 0.8), rand(0.15, 0.45), Math.random() < 0.5 ? 0xffe25a : 0x4f9cff, 2, 1.5, 1);
      }
    }
    if (id === 'ayejder') this.spirits.forEach((g, n) => {
      const f = ult ? (1.9 - 0.75 * n - t.special) / 0.75 : 0, go = f > 0 && f < 1, side = n ? 1 : -1, b = S.tops[1 - this.i].group.position;
      g.m.visible = go;
      if (go) {
        // Kıvrılarak rakibe uçan ejder ruhu
        const e = f * f * (2 - f), dx = b.x - x, dz = b.z - z, l = Math.hypot(dx, dz) || 1, w = Math.sin(f * Math.PI) * 5.5 * side + Math.sin(f * 15) * 0.7;
        const nx = x + dx * e - dz / l * w, nz = z + dz * e + dx / l * w, ny = y + 0.8 + (b.y - y) * e + Math.sin(f * Math.PI) * 3.6;
        const d = S.v3.set(nx, ny, nz).sub(g.p); if (d.lengthSq() > 1e-5) g.m.quaternion.setFromUnitVectors(UP, d.normalize());
        g.p.set(nx, ny, nz); g.m.position.copy(g.p); g.m.scale.setScalar(Math.min(1, f * 5));
        for (let k = count(150, dt); k--;) S.parts.add(nx + rand(-0.4, 0.4), ny + rand(-0.4, 0.4), nz + rand(-0.4, 0.4), rand(-2, 2), rand(-2, 2), rand(-2, 2), rand(0.3, 0.6), rand(0.2, 0.6), Math.random() < 0.5 ? 0x9a5cff : 0xffb0f0, 1.8, 0, 2);
      }
      g.t.update(g.p.x, g.p.y, g.p.z, dt, this.col, 2.2, go, 0.5);
    });
    // Buz kristalleri: donan rakibin etrafında yerden fışkırır
    this.ice.visible = this.iceT > 0;
    if (this.iceT > 0) {
      this.iceT -= dt;
      const M = S.m4, Q = S.q4, P = S.v3, E = S.e4, V = S.v4, age = 1.5 - this.iceT;
      this.iceSeed.forEach(([a, r, h, w, d], n) => {
        const up = Math.min(1, Math.max(0, age - d * 0.5) * 9), out = Math.min(1, this.iceT * 3.2), s = Math.max(0.001, (1 - Math.pow(1 - up, 3)) * out);
        const px = this.iceAt.x + Math.cos(a) * r, pz = this.iceAt.z + Math.sin(a) * r;
        P.set(px, floorY(px, pz) - 0.1, pz); E.set(Math.sin(a) * 0.4, a, -Math.cos(a) * 0.4); Q.setFromEuler(E); V.set(0.6 + w, h * s, 0.6 + w);
        this.ice.setMatrixAt(n, M.compose(P, Q, V));
      });
      this.ice.instanceMatrix.needsUpdate = true;
    }
  }

  // İz, siluet ve hız çizgileri
  motion(t, sp, sf, live, dt, y0, flying) {
    const S = this.stage, T = this.T, hot = t.dashT > 0 || t.special > 0;
    this.pow = damp(this.pow || 0, Math.min(1, sp / 30) * (hot ? 1.25 : 0.42), 10, dt);
    this.trail.update(t.x, y0 + 0.55, t.z, dt, this.col, this.pow, live, hot ? 0.5 : 0.36);
    const H = this.hist;
    if (live) { H.unshift([t.x, y0 + 0.6, t.z, this.angle, S.time]); while (H.length && S.time - H.at(-1)[4] > 0.16) H.pop(); } else H.length = 0;
    const gk = Math.max(0, Math.min(1, (sp - 17) / 18)) * (hot ? 0.4 : 0.16);
    this.ghosts.forEach((m, n) => {
      const at = S.time - (n + 1) * 0.024, q = gk > 0.01 && H.find((e) => e[4] <= at);
      m.visible = !!q; if (!q) return;
      m.position.set(q[0], q[1], q[2]); m.rotation.y = q[3]; m.scale.setScalar(1 - n * 0.05); m.material.opacity = gk * (1 - n / GHOSTS);
    });
    if (!live || t.cast > 0) return;
    const ux = t.vx / (sp || 1), uz = t.vz / (sp || 1);
    if (sp > 17) for (let n = count((sp - 14) * (hot ? 7 : 2.4), dt); n--;) {
      const w = rand(-1.5, 1.5); S.sparks.add(t.x - uz * w, t.y + rand(0.2, 1.5), t.z + ux * w, t.vx * 0.4, 0, t.vz * 0.4, rand(0.12, 0.22), Math.random() < 0.5 ? 0xffffff : T.fx2, hot ? 1.7 : 0.8, 0, 0.13);
    }
    if (flying) return;
    // Uç sürtünmesi
    for (let n = count(hot ? 130 : Math.max(0, sp - 9) * 1.6, dt); n--;) S.sparks.add(t.x, t.y + 0.08, t.z, -t.vx * 0.25 + rand(-4, 4), rand(1, 6), -t.vz * 0.25 + rand(-4, 4), rand(0.15, 0.4), T.fx2, 2.4);
    if (t.dashT > 0 && t.special <= 0) for (let n = count(170, dt); n--;) {
      const fire = T.id === 'ejder', a = rand(-1, 1);
      S.parts.add(t.x - uz * a, t.y + rand(0.1, 1.2), t.z + ux * a, -t.vx * 0.12 + rand(-2, 2), fire ? rand(1, 5) : rand(-0.5, 2), -t.vz * 0.12 + rand(-2, 2), rand(0.25, 0.5), fire ? rand(0.4, 0.9) : rand(0.15, 0.45), Math.random() < 0.6 ? T.fx : T.fx2, fire ? 1.3 : 2, fire ? -3 : 2, 3);
    }
  }

  scatter(t, dt) {
    for (const d of this.debris) {
      d.v.y -= 26 * dt; d.m.position.addScaledVector(d.v, dt);
      const fl = floorY(t.x + d.m.position.x, t.z + d.m.position.z) - t.y + 0.12;
      if (d.m.position.y < fl) { d.m.position.y = fl; d.v.y *= -0.42; d.v.x *= 0.72; d.v.z *= 0.72; d.w.multiplyScalar(0.7); }
      d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt;
    }
  }
}

export class Stage {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.12;
    r.shadowMap.enabled = true;
    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color(0x060a12); s.fog = new THREE.Fog(0x060a12, 60, 120);
    const pm = new THREE.PMREMGenerator(r);
    s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.36;

    const key = this.key = new THREE.SpotLight(0xfff0dc, 1750, 90, 0.66, 0.5, 1.8);
    key.position.set(-9, 34, 12); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.04;
    key.shadow.camera.near = 14; key.shadow.camera.far = 62;
    const rim = this.rim = new THREE.SpotLight(0x4fc8ff, 900, 130, 0.5, 0.8, 1.8); rim.position.set(34, 34, -40);
    const warm = this.warm = new THREE.SpotLight(0xff7a3c, 110, 130, 0.55, 0.9, 1.8); warm.position.set(-40, 26, -26);
    s.add(key, key.target, rim, rim.target, warm, warm.target);

    this.arena = buildArena(s); this.setArena(0);
    this.parts = new Particles(s); this.sparks = new Sparks(s); this.shapes = new Shapes(s); this.bolts = new Bolts(s);
    this.m4 = new THREE.Matrix4(); this.q4 = new THREE.Quaternion(); this.e4 = new THREE.Euler(); this.v3 = new THREE.Vector3(); this.v4 = new THREE.Vector3();
    this.vy = [0, 0]; this.py = [0, 0]; this.stunCol = [0xffe96a, 0xffe96a]; this.time = 0;
    this.tops = [0, 1].map((i) => new TopView(this, i));
    this.flashes = [0].map(() => { const l = new THREE.PointLight(0xffc36b, 0, 24, 1.6); s.add(l); return l; }); 

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 220);
    this.camPos = new THREE.Vector3(0, 40, 40); this.look = new THREE.Vector3(); this.goal = new THREE.Vector3(); this.lk = new THREE.Vector3();
    this.trauma = 0; this.hype = 0; this.clash = null; this.mode = 'battle'; this.fov = 42; this.kick = 0; this.energy = 0; this.eHex = 0xffd21f;
    this.fx = { blur: 0, lines: 0, dark: 0, flash: 0 }; this.focus = new THREE.Vector3();

    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
    this.composer.addPass(new RenderPass(s, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.4, 1.1);
    this.composer.addPass(this.bloom);
    this.impact = new ShaderPass(ImpactShader); this.composer.addPass(this.impact);
    this.composer.addPass(new OutputPass()); this.composer.addPass(new FXAAPass());
    this.ratio = Math.min(devicePixelRatio || 1, 1.75); this.slow = 0;
    // Efekt shader'larını baştan derle: ilk ultimate'te takılma olmasın
    this.tops.forEach((t, i) => t.setKind(i));
    r.compileAsync(s, this.camera).catch(() => {});
    this.resize(); addEventListener('resize', () => this.resize());
  }

  setArena(k) {
    const T = this.theme = this.arena.set(k), s = this.scene;
    s.background.setHex(T.bg); s.fog.color.setHex(T.bg); s.environmentIntensity = T.env;
    this.key.color.setHex(T.key[0]); this.rim.color.setHex(T.rim[0]); this.warm.color.setHex(T.fill[0]); this.warm.intensity = T.fill[1] * 2;
  }

  resize() {
    const w = innerWidth || 1, h = innerHeight || 1;
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.ratio); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.parts.mat.uniforms.h.value = h * this.ratio * 1.3; this.impact.uniforms.asp.value = w / h;
  }

  // Zayıf bilgisayarda çözünürlüğü kendiliğinden düşür
  adapt(dt) {
    if (dt >= 0.1) return;
    this.slow = this.slow * 0.98 + dt * 0.02;
    this.frames = (this.frames || 0) + 1;
    if (this.frames < 150 || this.slow < 1 / 42) return;
    this.frames = 0;
    if (this.ratio > 0.8) { this.ratio = Math.max(0.75, this.ratio * 0.78); this.resize(); } else this.bloom.enabled = false;
  }

  shake(v) { this.trauma = Math.min(1, Math.max(this.trauma, v)); }

  boom(x, y, z, hex, k) { const l = this.flashes[0]; l.color.setHex(hex); l.position.set(x, y, z); l.intensity = Math.max(l.intensity, k * 0.17); }

  // Ekranın darbe noktasından dışa bulanması
  punch(x, y, z, { blur = 0, lines = 0, flash = 0, hex = 0xffffff, kick = 0 }) {
    this.focus.set(x, y, z); const f = this.fx;
    f.blur = Math.max(f.blur, blur * calm); f.lines = Math.max(f.lines, lines); f.flash = Math.max(f.flash, flash * calm);
    this.kick = Math.max(this.kick, kick * calm); this.impact.uniforms.tint.value.setHex(hex);
  }

  event(e, view) {
    const { x, z } = e, y = floorY(x, z), T = e.i >= 0 && e.i < 2 ? TOPS[view.tops[e.i].kind] : null;
    const P = this.parts, K = this.sparks, G = this.shapes;
    switch (e.e) {
      case 'hit': this.hit(e, view, y); break;
      case 'wall': {
        const k = Math.min(1, e.v / 34);
        K.spray(x, y + 0.7, z, 10 + k * 45, 8 + k * 16, 0x9fe8ff, { ang: e.n + Math.PI, spread: 1.2, life: 0.5 });
        if (k > 0.35) { G.flash(x, y + 0.8, z, 1.5 + k * 2, 0x8fdcff, 0.16); this.tops[e.i].jolt(-Math.cos(e.n), -Math.sin(e.n), k * 0.6); }
        this.shake(k * 0.32); break;
      }
      case 'land':
        G.ground(RING, x, z, 5, T.fx, 0.5); G.ground(CRACK, x, z, 3, T.fx, 0.7, { hex2: T.fx2 });
        K.spray(x, y + 0.2, z, 40, 13, T.fx2, { up: 0.4 }); P.burst(x, y + 0.2, z, 26, 9, T.fx, { up: 0.3 });
        this.tops[e.i].jolt(rand(-1, 1), rand(-1, 1), 0.5); this.shake(0.4); break;
      case 'dash': {
        const back = e.n + Math.PI;
        G.ground(RING, x, z, 3.2, T.fx, 0.35); G.flash(x, y + 0.7, z, 2.2, T.fx, 0.2);
        K.spray(x, y + 0.3, z, 34, 17, T.fx2, { ang: back, spread: 0.65, up: 0.45, life: 0.45 });
        P.burst(x, y + 0.4, z, 16, 7, T.fx, { life: 0.4 });
        if (T.id === 'kale') G.ground(FROST, x, z, 2.8, T.fx2, 0.8);
        if (T.id === 'anka') for (let n = 0; n < 26; n++) { const a = n / 26 * 6.28; P.add(x + Math.cos(a), y + 0.5, z + Math.sin(a), -Math.sin(a) * 10, 1.5, Math.cos(a) * 10, 0.4, 0.3, 0x9dffc8, 2, 0, 3); }
        if (T.id === 'kurt') for (let n = 0; n < 2; n++) this.bolts.fire(x, y + 0.6, z, x + Math.cos(e.n) * 6 + rand(-1, 1), y + 0.6, z + Math.sin(e.n) * 6 + rand(-1, 1), 0xffe96a, { life: 0.18, w: 0.09 });
        this.shake(0.12); break;
      }
      case 'cast':
        G.ground(RING, x, z, 6, T.fx, 0.55, { from: 1.6 }); G.flash(x, y + 1, z, 3, T.fx2, 0.3);
        this.punch(x, y + 1, z, { blur: 0.05, lines: 0.25, hex: T.fx }); this.shake(0.22); this.hype = 1; this.eHex = T.fx; break;
      case 'special': this.release(e, view, T, y); break;
      case 'strike': {
        const o = view.tops[1 - e.i];
        this.bolts.fire(x, y + 0.8, z, o.x, o.y + 0.7, o.z, 0xfff07a, { life: 0.26, w: 0.24, j: 1.2 });
        this.bolts.fire(o.x + rand(-4, 4), 24, o.z + rand(-4, 4), o.x, floorY(o.x, o.z), o.z, 0xb0a0ff, { life: 0.24, w: 0.3, j: 2 });
        G.ground(CRACK, o.x, o.z, 3.4, 0x7a66ff, 0.5, { hex2: 0xffe96a }); G.flash(x, y + 0.8, z, 3.4, 0xffe14a, 0.18);
        this.boom(o.x, o.y + 3, o.z, 0xb9acff, 420); this.punch(o.x, o.y, o.z, { blur: 0.045, lines: 0.5, flash: 0.1, hex: 0xcfc4ff, kick: 1.5 }); this.shake(0.35); break;
      }
      case 'frozen': { const v = this.tops[1 - e.i]; v.iceT = 1.5; v.iceAt.set(x, y, z); P.burst(x, y + 0.6, z, 60, 9, 0xbff0ff, { life: 0.8, size: 0.3 }); this.stunCol[e.i] = 0xa8e6ff; break; }
      case 'boom':
        G.sphere(x, y + 0.4, z, 8.5, 0xff5a14, 0.55); G.sphere(x, y + 0.4, z, 5.5, 0xffd070, 0.35); G.flash(x, y + 1.6, z, 13, 0xffa040, 0.34);
        G.ground(RING, x, z, 10, 0xff6a1c, 0.6); G.ground(RING, x, z, 14, 0xffb050, 0.95, { delay: 0.08 }); G.ground(CRACK, x, z, 8, 0xff3a08, 2.6, { hex2: 0xffd060 });
        P.burst(x, y + 0.5, z, 210, 21, 0xff5512, { life: 1.1, size: 1.2, k: 1.6, grav: -1, drag: 3.4, up: 1.1 }); P.burst(x, y + 0.5, z, 120, 30, 0xffc04a, { life: 1.3, size: 0.35, k: 3, up: 0.9 });
        K.spray(x, y + 0.5, z, 280, 38, 0xffa53a, { up: 0.9, life: 1.1 });
        this.boom(x, y + 3, z, 0xff8a3a, 1700); this.punch(x, y, z, { blur: 0.17, lines: 1, flash: 0.45, hex: 0xffb060, kick: 7 }); this.shake(1); this.hype = 1; break;
      case 'clash':
        G.sphere(x, y + 0.8, z, 6, 0xffe1a8, 0.45); G.flash(x, y + 0.9, z, 10, 0xffffff, 0.3); G.ground(RING, x, z, 9, 0xffe1a8, 0.55); G.ground(CRACK, x, z, 5, 0xffa040, 2.4, { hex2: 0xffffff });
        K.spray(x, y + 0.7, z, 170, 30, 0xffcf6a, { up: 0.8, life: 0.9 }); this.boom(x, y + 2, z, 0xffffff, 900);
        this.punch(x, y + 0.8, z, { blur: 0.12, lines: 0.9, flash: 0.25, hex: 0xffe6b0, kick: 5 }); this.shake(0.75); break;
      case 'mash': {
        const s = e.i ? 0 : Math.PI, c = PCOL[e.i];
        K.spray(x, y + 0.75, z, 16, 24, c, { ang: e.n + s + Math.PI, spread: 0.5, up: 0.5, life: 0.4, k: 4 });
        P.burst(x, y + 0.75, z, 7, 9, c, { life: 0.35, size: 0.5 }); G.flash(x, y + 0.8, z, 2.2, c, 0.12); this.tops[e.i].jolt(Math.cos(e.n + s + Math.PI), Math.sin(e.n + s + Math.PI), 0.22); break;
      }
      case 'clashEnd': {
        const c = e.i < 0 ? 0xffffff : PCOL[e.i], a = e.n + (e.i === 1 ? Math.PI : 0);
        G.sphere(x, y + 0.7, z, 8, c, 0.5); G.flash(x, y + 1, z, 11, 0xffffff, 0.3); G.ground(RING, x, z, 12, c, 0.7); G.ground(RING, x, z, 7, 0xffffff, 0.45, { delay: 0.05 }); G.ground(CRACK, x, z, 6, c, 1.6, { hex2: 0xffffff });
        K.spray(x, y + 0.7, z, 240, 38, 0xffd27a, { ang: a, spread: e.i < 0 ? Math.PI : 0.9, up: 0.7, life: 1 }); P.burst(x, y + 0.7, z, 130, 22, c, { life: 0.9, size: 0.7 });
        this.boom(x, y + 3, z, c, 1500); this.punch(x, y, z, { blur: 0.16, lines: 1, flash: 0.35, hex: c, kick: 7 }); this.shake(1); break;
      }
      case 'slash': {
        const o = view.tops[1 - e.i];
        this.shake(0.22);
        if (!e.v) break;
        G.flash(o.x, o.y + 0.9, o.z, 5, 0xffc040, 0.2); G.ground(CRACK, o.x, o.z, 3.8, 0xff3018, 0.8, { hex2: 0xffd060 }); G.ground(RING, x, z, 7.5, 0xffb02a, 0.32);
        K.spray(o.x, o.y + 0.8, o.z, 90, 30, 0xffcf5a, { ang: e.n + 0.45, spread: 0.6, life: 0.7 });
        this.boom(o.x, o.y + 2, o.z, 0xffa030, 480); this.punch(o.x, o.y, o.z, { blur: 0.06, lines: 0.5, flash: 0.12, hex: 0xffc860, kick: 2.5 }); this.shake(0.5); break;
      }
      case 'feather': {
        const o = view.tops[1 - e.i];
        // Altın tüyler rakibe saplanır
        for (let n = 0; n < 7; n++) { const a = rand(-0.12, 0.12) + e.n, v = Math.max(20, e.v / 0.16); K.add(x + rand(-1, 1), y + rand(0.8, 2.6), z + rand(-1, 1), Math.cos(a) * v, rand(-6, -2), Math.sin(a) * v, 0.24, n % 2 ? 0xffe04a : 0x7ab4ff, 4.5, 0, 0.045); }
        G.flash(o.x, o.y + 0.8, o.z, 2.6, 0xffe25a, 0.18); K.spray(o.x, o.y + 0.7, o.z, 16, 14, 0xffe88a); this.shake(0.14); break;
      }
      case 'ram':
        G.sphere(x, y + 0.8, z, 4.5, 0x2f86ff, 0.35); G.flash(x, y + 0.8, z, 6, 0xffe25a, 0.25); G.ground(RING, x, z, 7, 0x4f9cff, 0.45);
        K.spray(x, y + 0.6, z, 90, 26, 0xffe25a, { ang: e.n + Math.PI, spread: 0.5 }); this.boom(x, y + 2, z, 0x5a9cff, 520);
        this.punch(x, y, z, { blur: 0.09, lines: 0.9, flash: 0.15, hex: 0x8fc0ff, kick: 4 }); this.shake(0.4); break;
      case 'bite':
        G.sphere(x, y + 0.7, z, 4.6, 0x9a5cff, 0.42); G.flash(x, y + 0.9, z, 7, 0xe6f1ff, 0.26); G.ground(RING, x, z, 6.5, 0xc79aff, 0.45); G.ground(CRACK, x, z, 4.4, 0x7a3cff, 0.9, { hex2: 0xffffff });
        K.spray(x, y + 0.7, z, 100, 27, 0xdcebff, { up: 0.8, life: 0.8 }); P.burst(x, y + 0.7, z, 60, 15, 0x9a5cff, { size: 0.6 });
        this.boom(x, y + 2, z, 0xc49aff, 620); this.punch(x, y, z, { blur: 0.08, lines: 0.65, flash: 0.16, hex: 0xd9b8ff, kick: 3.5 }); this.shake(0.55); break;
      case 'gust':
        G.sphere(x, y + 0.6, z, 9, 0x3affa0, 0.5); G.flash(x, y + 1.4, z, 9, 0xc8ffd8, 0.3);
        for (let n = 0; n < 3; n++) G.ground(RING, x, z, 7 + n * 3, n % 2 ? 0xe4ffd8 : 0x2aff96, 0.6, { delay: n * 0.07 });
        for (let n = 0; n < 170; n++) { const a = rand(0, 6.28), v = rand(14, 30), h = rand(0.2, 5); P.add(x + Math.cos(a) * 2, y + h, z + Math.sin(a) * 2, Math.cos(a) * v - Math.sin(a) * v * 0.7, rand(0, 4), Math.sin(a) * v + Math.cos(a) * v * 0.7, rand(0.4, 0.8), rand(0.2, 0.6), Math.random() < 0.5 ? 0x34ff9c : 0xeaffda, 2, 0, 2); }
        K.spray(x, y + 0.6, z, 110, 28, 0xb8ffd4, { up: 0.6 });
        this.boom(x, y + 3, z, 0x5dffb0, 1000); this.punch(x, y, z, { blur: 0.12, lines: 0.9, flash: 0.22, hex: 0x9dffcb, kick: 5 }); this.shake(0.75); break;
      case 'burst':
        this.tops[e.i].burst(); K.spray(x, y + 0.7, z, 320, 32, T.fx2, { up: 1, life: 1.2 }); P.burst(x, y + 0.7, z, 170, 22, T.fx, { life: 1, size: 0.8 });
        G.sphere(x, y + 0.6, z, 6.5, T.fx, 0.5); G.flash(x, y + 1, z, 10, 0xffffff, 0.35); G.ground(RING, x, z, 11, 0xffffff, 0.75); G.ground(CRACK, x, z, 6, T.fx, 1.8, { hex2: T.fx2 });
        this.boom(x, y + 2.5, z, 0xffffff, 1100); this.punch(x, y, z, { blur: 0.14, lines: 0.9, flash: 0.3, kick: 6 }); this.shake(1); this.hype = 1; break;
      case 'out': K.spray(x, y + 0.5, z, 120, 24, 0xff7a3a, { ang: Math.atan2(z, x), spread: 1 }); G.flash(x, y + 0.8, z, 6, 0xff7a3a, 0.3); this.punch(x, y, z, { blur: 0.07, lines: 0.6, hex: 0xff9a5a }); this.shake(0.7); this.hype = 1; break;
      case 'point': this.hype = 1; break;
    }
  }

  // Topaç çarpışması: şiddete göre kesintisiz büyüyen darbe
  hit(e, view, y0) {
    const k = Math.min(1.5, e.v / 40), P = this.parts, K = this.sparks, G = this.shapes, nx = Math.cos(e.n), nz = Math.sin(e.n);
    const y = Math.max(y0, (view.tops[0].y + view.tops[1].y) / 2) + 0.75, { x, z } = e, tang = e.n + Math.PI / 2;
    // Metal kıvılcımı dönen kenarların teğetine savrulur
    for (const a of [tang, tang + Math.PI]) K.spray(x, y, z, 6 + k * 62, 9 + k * 25, 0xffb347, { ang: a, spread: 0.75, up: 0.55, life: 0.35 + k * 0.45, k: 3.6 });
    K.spray(x, y, z, k * 34, 8 + k * 16, 0xfff2c8, { up: 0.8, life: 0.5 });
    this.tops[0].jolt(-nx, -nz, 0.15 + k * 0.75); this.tops[1].jolt(nx, nz, 0.15 + k * 0.75);
    this.boom(x, y + 1, z, 0xffc36b, 30 + k * 330);
    if (e.v < 10) return;
    G.flash(x, y, z, 1.4 + k * 3.4, 0xffd9a0, 0.14 + k * 0.08); G.ground(RING, x, z, 2 + k * 4.5, 0xffe1a8, 0.32 + k * 0.14);
    P.burst(x, y, z, 8 + k * 26, 6 + k * 11, 0xffa040, { life: 0.5, size: 0.34 });
    this.shake(k * 0.5); this.hype = Math.min(1, this.hype + k * 0.3);
    // Saldıranın rengiyle enerji patlaması, savurma yönüne doğru
    for (let i = 0; i < 2; i++) if (e.k & (1 << i)) {
      const T = TOPS[view.tops[i].kind], a = e.n + (i ? Math.PI : 0);
      G.sphere(x, y, z, 1.8 + k * 2.6, T.fx, 0.34); G.flash(x, y, z, 2.6 + k * 3.6, T.fx, 0.24);
      K.spray(x, y, z, 30 + k * 55, 18 + k * 22, T.fx2, { ang: a, spread: 0.6, up: 0.5, life: 0.6 });
      P.burst(x, y, z, 26 + k * 34, 10 + k * 10, T.fx, { life: 0.55, size: 0.6 });
      if (T.id === 'ejder') G.ground(CRACK, x, z, 3.4, 0xff4a12, 1.1, { hex2: 0xffc050 });
      if (T.id === 'kale') { G.ground(FROST, x, z, 4.2, 0x9fe4ff, 1.1); P.burst(x, y, z, 34, 13, 0xd6f6ff, { life: 0.8, size: 0.26, grav: 14 }); }
      if (T.id === 'anka') G.ground(RING, x, z, 6, 0x4dffa8, 0.5, { delay: 0.05 });
      if (T.id === 'kilic') { G.ground(CRACK, x, z, 3, 0xff2a1a, 0.8, { hex2: 0xffc22e }); K.spray(x, y, z, 45, 40, 0xffc22e, { ang: a, spread: 0.16, up: 0.25, life: 0.45 }); }
      if (T.id === 'kanat') for (const w of [0.75, -0.75]) K.spray(x, y, z, 26, 30, 0xffe25a, { ang: a + w, spread: 0.14, up: 0.4, life: 0.45 });
      if (T.id === 'ayejder') { G.ground(CRACK, x, z, 3.2, 0x5aa2ff, 0.8, { hex2: 0xffffff }); P.burst(x, y, z, 26, 10, 0xeaf3ff, { size: 0.35 }); }
      if (T.id === 'kurt') for (let n = 0; n < 3; n++) { const b = a + rand(-1.2, 1.2); this.bolts.fire(x, y, z, x + Math.cos(b) * 4, y + rand(-0.5, 1.6), z + Math.sin(b) * 4, 0xffe96a, { life: 0.2, w: 0.1 }); }
      this.punch(x, y, z, { blur: 0.03 + k * 0.045, lines: 0.2 + k * 0.4, flash: 0.05 + k * 0.07, hex: T.fx2, kick: k * 2.4 }); this.shake(0.28 + k * 0.4);
    }
  }

  // Düello sürerken temas noktasından kesintisiz kıvılcım ve enerji
  clashFx(view, dt) {
    const [a, b] = view.tops, x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, y = (a.y + b.y) / 2 + 0.75, n = Math.atan2(b.z - a.z, b.x - a.x), q = 1 - view.clash[0] / 2.4;
    this.focus.set(x, y, z);
    for (const s of [1, -1]) this.sparks.spray(x, y, z, count(150 + q * 200, dt), 17 + q * 14, 0xffc45a, { ang: n + s * Math.PI / 2, spread: 0.55, up: 0.6, life: 0.5, k: 3.6 });
    view.tops.forEach((t, i) => { for (let k = count(70 + q * 110, dt); k--;) this.parts.gather(this.tops[i].group, 3.6, rand(0.25, 0.45), rand(0.15, 0.35), i ? 0x19d3c5 : 0xff4a2b, 2); });
    if (count(9, dt)) this.shapes.flash(x, y, z, 1.6 + q * 1.8, 0xfff0c8, 0.13);
    if (count(3.5, dt)) this.shapes.ground(RING, x, z, 3.5 + q * 3, 0xffe1a8, 0.4);
    this.boom(x, y + 1, z, 0xffd28a, 150 + q * 220); this.shake(0.26 + q * 0.2); this.hype = 1;
  }

  // Ultimate ateşlenme anı
  release(e, view, T, y) {
    const { x, z } = e, P = this.parts, K = this.sparks, G = this.shapes, id = T.id, tv = this.tops[e.i];
    this.boom(x, y + 3, z, T.fx, 900); this.punch(x, y + 1, z, { blur: 0.1, lines: 0.7, flash: 0.22, hex: T.fx, kick: 4.5 }); this.shake(0.6); this.hype = 1;
    if (id === 'ejder') { // roket gibi kalkış: ateş sütunu
      G.ground(CRACK, x, z, 6, 0xff4a08, 2, { hex2: 0xffd060 }); G.flash(x, y + 1, z, 8, 0xffa030, 0.3);
      for (let n = 0; n < 150; n++) { const a = rand(0, 6.28), r = rand(0, 1.2); P.add(x + Math.cos(a) * r, y + 0.3, z + Math.sin(a) * r, Math.cos(a) * 3, rand(6, 40), Math.sin(a) * 3, rand(0.4, 1.1), rand(0.6, 1.6), Math.random() < 0.6 ? 0xff4a08 : 0xffb03a, 1.3, -2, 1.6); }
      P.burst(x, y + 0.3, z, 70, 22, 0x8a3018, { life: 1, size: 1.4, k: 0.8, up: 0.15, grav: -1 });
    }
    if (id === 'kale') { // buz patlaması: parçalar yere yayılır
      G.ground(FROST, x, z, 11.5, 0x8fe4ff, 2.4); G.sphere(x, y, z, 10.5, 0xbff2ff, 0.7); G.ground(RING, x, z, 11, 0xffffff, 0.7);
      for (let n = 0; n < 210; n++) { const a = rand(0, 6.28), v = rand(12, 34); K.add(x, y + rand(0.3, 2.5), z, Math.cos(a) * v, rand(1, 12), Math.sin(a) * v, rand(0.6, 1.2), n % 3 ? 0xbff0ff : 0xffffff, 2.6, 30, 0.018); }
    }
    if (id === 'anka') for (let n = 0; n < 4; n++) { // dışa açılan rüzgâr halkaları
      G.ground(RING, x, z, 5 + n * 3, n % 2 ? 0xe4ffd8 : 0x1ee080, 0.55 + n * 0.08, { delay: n * 0.09 });
      for (let k = 0; k < 40; k++) { const a = rand(0, 6.28), v = 20; P.add(x + Math.cos(a) * 2, y + n * 1.5, z + Math.sin(a) * 2, -Math.sin(a) * v + Math.cos(a) * 8, 2, Math.cos(a) * v + Math.sin(a) * 8, 0.7, 0.4, 0x7dffb8, 1.8, 0, 1.5); }
    }
    if (id === 'kurt') { // buluttan tek dev yıldırım
      this.stunCol[1 - e.i] = 0xffe96a;
      for (let n = 0; n < 5; n++) this.bolts.fire(x + rand(-1, 1), 30, z + rand(-1, 1), x, y, z, n % 2 ? 0xffe22e : 0xffffff, { life: 0.42, w: 0.5, j: 1.4 });
      for (let n = 0; n < 6; n++) { const a = n * 1.047; this.bolts.fire(x, y + 0.4, z, x + Math.cos(a) * 9, y + 0.5, z + Math.sin(a) * 9, 0x9c7cff, { life: 0.35, w: 0.16, j: 1.6 }); }
      G.ground(CRACK, x, z, 7, 0x6a48ff, 1, { hex2: 0xffffff }); G.flash(x, y + 1, z, 14, 0xffffff, 0.2); this.fx.flash = Math.max(this.fx.flash, 0.5 * calm);
    }
    if (id === 'kilic') { // haç biçimli ışık
      G.flash(x, y + 1.5, z, 12, 0xffd65a, 0.4); G.ground(RING, x, z, 8.5, 0xff1c34, 0.5);
      for (let q = 0; q < 4; q++) for (let n = 0; n < 34; n++) { const a = q * 1.5708 + 0.785, v = rand(14, 44); K.add(x, y + 1, z, Math.cos(a) * v, rand(0, 5), Math.sin(a) * v, rand(0.3, 0.7), n % 4 ? 0xffce4a : 0xff2a3c, 4, 6, 0.05); }
    }
    if (id === 'kanat') { // gökyüzüne ışık sütunu ve savrulan tüyler
      G.sphere(x, y + 1.4, z, 6, 0x9fccff, 0.6); G.ground(RING, x, z, 9, 0xffffff, 0.6);
      for (let n = 0; n < 160; n++) { const a = rand(0, 6.28), v = rand(3, 17); P.add(x, y + rand(0.5, 3), z, Math.cos(a) * v, rand(4, 15), Math.sin(a) * v, rand(0.9, 1.7), rand(0.25, 0.6), n % 3 ? 0xffffff : 0x5aa0ff, 1.5, 7, 2.2); }
    }
    if (id === 'ayejder') { // içe çöken gece, sonra mor dalga
      for (let n = 0; n < 120; n++) P.gather(tv.group, 12, rand(0.3, 0.6), rand(0.3, 0.7), n % 2 ? 0x9a5cff : 0xff7ae0, 2);
      G.sphere(x, y + 0.8, z, 7.5, 0x7a3cff, 0.7); G.ground(RING, x, z, 13, 0x9a5cff, 0.9, { delay: 0.12 }); G.ground(RING, x, z, 8, 0xff8ae6, 0.6);
    }
  }

  render(view, dt, picks) {
    this.time += dt;
    const time = this.time, cam = this.camera, asp = cam.aspect, { goal, lk } = this;
    const narrow = Math.max(1, 1.45 / asp);
    let caster = -1, follow = 3.4;

    if (this.mode === 'select') {
      this.clash = null;
      const x = asp < 0.9 ? 1.2 : Math.min(4.2, 2.4 * asp), s = asp < 0.9 ? 0.68 : 1.35;
      picks.forEach((k, i) => { this.tops[i].setKind(k); this.tops[i].showcase(i ? x : -x, 7.6, 0, s, dt, time); });
      goal.set(0, 11.2, 11); lk.set(0, asp < 0.9 ? 6.6 : 6.7, 0);
    } else {
      this.clash = view.clash && view.phase === 'battle' ? view.tops : null;
      view.tops.forEach((t, i) => {
        if (dt > 0.0005) { this.vy[i] = damp(this.vy[i], (t.y - this.py[i]) / dt, 14, dt); this.py[i] = t.y; }
        this.tops[i].setKind(t.kind); this.tops[i].update(t, dt, time);
        if (t.cast > 0 && t.state === 'play') caster = i;
      });
      const [a, b] = view.tops;
      if (this.mode === 'menu') { goal.set(Math.sin(time * 0.12) * 35, 23, Math.cos(time * 0.12) * 35); lk.set(0, 1, 0); caster = -1; } else if (view.phase === 'ready' || view.phase === 'launch') { goal.set(0, 37 * narrow, 32 * narrow); lk.set(0, 0.6, 1); } else {
        // İki topacı da kadrajda tutan, yakınlaştıkça içeri giren kamera
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, d = Math.hypot((a.x - b.x) / Math.min(1.5, asp), (a.z - b.z) * 1.15);
        const q = (16 + Math.min(1, d / 32) * 21) * Math.max(1, narrow * 0.82);
        goal.set(mx * 0.75, q * 1.02, q * 0.88 + mz * 0.7); lk.set(mx * 0.82, 0.9, mz * 0.8 + 0.5);
        const hi = Math.max(a.y, b.y); if (hi > 4) { lk.y += (hi - 4) * 0.5; goal.y += (hi - 4) * 0.7; goal.z += (hi - 4) * 1.5; follow = 5; }
        if (this.clash) {
          // Düelloda yakın plan, iki topacın yanından
          const l = d || 1, zz = 11.5 * Math.max(1, narrow * 0.8), px = -(b.z - a.z), pz = b.x - a.x, s = pz < 0 ? -1 : 1, pl = Math.hypot(px, pz) || l, w = Math.sin(time * 1.3) * 0.25;
          goal.set(mx + (px * s / pl + w) * zz, a.y + zz * 0.55, mz + pz * s / pl * zz); lk.set(mx, a.y + 0.6, mz); follow = 5;
        }
        if (caster >= 0) {
          const t = view.tops[caster], c = 1 - t.cast / CAST, [zk, el, a0, a1] = SHOT[TOPS[t.kind].id], zz = zk * (1.08 - ease(Math.max(0, c)) * 0.22) * Math.max(1, narrow * 0.8), an = (caster ? -1 : 1) * (a0 + (a1 - a0) * c);
          goal.set(t.x + Math.sin(an) * zz, t.y + zz * el, t.z + Math.cos(an) * zz); lk.set(t.x, t.y + (el < 0.5 ? 3 : 1.5), t.z); follow = 6;
          if (Math.hypot(goal.x, goal.z) > R - 1.5) goal.y = Math.max(goal.y, bowlY(R) + 3.6);   // duvarın arkasında kalma
        }
      }
    }
    this.scene.fog.near = 72 * narrow; this.scene.fog.far = 140 * narrow;
    const f = 1 - Math.exp(-dt * follow);
    this.camPos.lerp(goal, f); this.look.lerp(lk, f); cam.position.copy(this.camPos);

    // Travma tabanlı yumuşak sarsıntı
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const sh = this.trauma * this.trauma * calm, n = (a, b) => Math.sin(time * a + b) * 0.6 + Math.sin(time * a * 1.73 + b * 2.1) * 0.4;
    cam.position.x += n(47, 1) * sh * 1.1; cam.position.y += n(53, 4) * sh * 1.1;
    cam.lookAt(this.look); cam.rotateZ(n(41, 7) * sh * 0.035);
    this.kick *= Math.exp(-dt * 7);
    const fv = 42 - this.kick - (caster >= 0 ? 3 : 0); this.fov = damp(this.fov, fv, 18, dt);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();

    if (this.clash) this.clashFx(view, dt);
    this.parts.update(dt); this.sparks.update(dt); this.shapes.update(dt, time, cam); this.bolts.update(dt, cam);
    for (const l of this.flashes) l.intensity *= Math.exp(-dt * 11);
    this.hype *= Math.exp(-dt * 0.8);

    // Ultimate boyunca salon kararır, arena çizgileri topacın rengiyle yanar
    let en = 0;
    if (this.mode === 'battle') for (const t of view.tops) if (t.state === 'play' && (t.cast > 0 || t.special > 0)) { en = 1; this.eHex = TOPS[t.kind].fx; }
    this.energy = damp(this.energy, en, 5, dt);
    this.key.intensity = this.theme.key[1] * (1 - this.energy * 0.62); this.rim.intensity = this.theme.rim[1] * 1.7 * (1 - this.energy * 0.35);
    this.arena.update(time, this.hype, this.energy, this.eHex, this.parts.mat.uniforms.h.value);

    const X = this.fx, U = this.impact.uniforms;
    X.dark = damp(X.dark, caster >= 0 ? 1 : this.clash ? 0.8 : 0, 6, dt);
    if (caster >= 0) this.focus.copy(this.tops[caster].group.position).add(this.v3.set(0, 1.5, 0));
    this.v3.copy(this.focus).project(cam);
    U.ctr.value.set(this.v3.x * 0.5 + 0.5, this.v3.y * 0.5 + 0.5);
    U.blur.value = X.blur; U.lines.value = Math.min(1, X.lines + (caster >= 0 || this.clash ? 0.22 * X.dark : 0)); U.dark.value = X.dark; U.flash.value = X.flash; U.t.value = time;
    X.grade = damp(X.grade || 0, caster >= 0 ? 0.62 : en ? 0.26 : 0, 5, dt); U.grade.value = X.grade; if (en) U.gcol.value.setHex(this.eHex);
    if (caster >= 0) U.tint.value.setHex(TOPS[view.tops[caster].kind].fx);
    this.impact.enabled = X.blur > 0.002 || X.lines > 0.01 || X.dark > 0.01 || X.grade > 0.01 || X.flash > 0.005;
    X.blur *= Math.exp(-dt * 7); X.lines *= Math.exp(-dt * 5); X.flash *= Math.exp(-dt * 9);

    this.composer.render(dt);
    this.adapt(dt);
  }
}
