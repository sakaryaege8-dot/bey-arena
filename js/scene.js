import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TOPS } from './tops.js';
import { bowlY, R } from './sim.js';
import { buildTop } from './model.js';
import { buildArena } from './arena.js';

export const PCOL = [0xff4a2b, 0x19d3c5];
const TRAIL = 26, SPARKS = 700;
const rand = (a, b) => a + Math.random() * (b - a);
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

class TopView {
  constructor(scene, i) {
    this.i = i; this.kind = -1; this.angle = Math.random() * 6; this.wob = Math.random() * 6;
    this.group = new THREE.Group(); this.lean = new THREE.Group(); this.spinner = new THREE.Group();
    this.group.add(this.lean); this.lean.add(this.spinner);

    // Hareket bulanıklığı diski
    this.blur = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.2, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...add }));
    this.blur.position.y = 0.72; this.lean.add(this.blur);
    // Oyuncu halkası
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.56, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: PCOL[i], transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.group.add(this.ring);
    this.aura = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.35, 1.7, 40, 1, true).translate(0, 0.85, 0), new THREE.ShaderMaterial({
      ...add,
      uniforms: { c: { value: new THREE.Color() }, k: { value: 0 }, t: { value: 0 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float k,t;void main(){float s=.5+.5*sin(u.x*37.7+t*14.+u.y*5.);float a=pow(clamp(1.-u.y,0.,1.),1.6)*(.35+.65*s)*k;gl_FragColor=vec4(c*2.2*a,a);}',
    }));
    this.group.add(this.aura);
    scene.add(this.group);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    const idx = [];
    for (let k = 0; k < TRAIL - 1; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    g.setIndex(idx);
    this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...add, vertexColors: true }));
    this.trail.frustumCulled = false;
    scene.add(this.trail);
    this.pts = [];
    this.debris = null;
  }

  setKind(kind) {
    if (kind === this.kind) return;
    this.kind = kind;
    this.spinner.clear();
    this.spinner.add(buildTop(kind));
    const T = TOPS[kind];
    this.col = new THREE.Color(T.color);
    this.blur.material.color.setHex(T.color);
    this.aura.material.uniforms.c.value.setHex(T.color);
    this.reset();
  }

  reset() {
    this.debris = null; this.pts.length = 0; this.stopT = 0;
    for (const m of this.spinner.children[0].children) { m.position.set(0, m.userData.y, 0); m.rotation.set(0, 0, 0); }
  }

  burst() {
    this.debris = this.spinner.children[0].children.map((m) => {
      const a = rand(0, 6.28), s = rand(3, 8);
      return { m, v: new THREE.Vector3(Math.cos(a) * s, rand(6, 12), Math.sin(a) * s), w: new THREE.Vector3(rand(-9, 9), rand(-9, 9), rand(-9, 9)) };
    });
    this.lean.rotation.set(0, 0, 0); this.spinner.rotation.y = 0;
  }

  // Seçim ekranı vitrini
  showcase(x, y, z, scale, dt, time) {
    this.group.visible = true; this.trail.visible = false;
    if (this.debris) this.reset();
    this.group.position.set(x, y + Math.sin(time * 1.6 + this.i) * 0.08, z);
    this.group.scale.setScalar(scale);
    this.angle += dt * 1.6;
    this.spinner.rotation.y = this.angle;
    this.lean.rotation.set(0.5, 0, this.i ? 0.12 : -0.12);
    this.blur.visible = false; this.aura.visible = false; this.ring.visible = false;
  }

  update(t, dt, time) {
    this.group.scale.setScalar(1);
    this.group.visible = t.state !== 'wait';
    this.trail.visible = this.group.visible;
    if (!this.group.visible) { if (this.debris || this.pts.length || this.stopT) this.reset(); return; }
    this.group.position.set(t.x, t.y, t.z);
    const sf = Math.max(0, t.spin / 100), live = t.state === 'play';

    if (this.debris) {
      for (const d of this.debris) {
        d.v.y -= 24 * dt;
        d.m.position.addScaledVector(d.v, dt);
        const wx = t.x + d.m.position.x, wz = t.z + d.m.position.z, r = Math.hypot(wx, wz);
        const fl = (r < R ? bowlY(r) : -1.5) - t.y + 0.12;
        if (d.m.position.y < fl) { d.m.position.y = fl; d.v.y *= -0.4; d.v.x *= 0.7; d.v.z *= 0.7; d.w.multiplyScalar(0.7); }
        d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt;
      }
    } else {
      // Hızlı dönüş + dönüş azaldıkça yalpalama
      this.angle -= (live ? 7 + sf * 30 : sf * 20) * dt;
      this.spinner.rotation.y = this.angle;
      this.wob += dt * (5 + (1 - sf) * 5);
      const w = live ? 0.03 + Math.pow(Math.max(0, 1 - sf * 1.8), 2) * 0.38 + (t.stun > 0 ? 0.15 : 0) : 0;
      const sl = 0.056 * 0.7;
      let lx = t.z * -sl + Math.cos(this.wob) * w + t.vz * 0.012, lz = t.x * sl + Math.sin(this.wob) * w - t.vx * 0.012;
      if (t.state === 'stop') {
        this.stopT = Math.min(1, (this.stopT || 0) + dt * 1.6);
        lx = 0; lz = this.stopT * 0.95;
      }
      if (t.state === 'out') { lx = time * 5; lz = 0.6; }
      this.lean.rotation.set(lx, 0, lz);
      this.lean.position.y = this.stopT * 0.35;
    }
    if (!this.stopT) this.lean.position.y = 0;

    this.blur.visible = live; this.blur.material.opacity = sf * 0.3;
    this.ring.visible = live;
    this.ring.position.y = bowlY(Math.hypot(t.x, t.z)) - t.y + 0.12;
    this.ring.rotation.set(-t.z * 0.05, 0, t.x * 0.05);
    this.ring.material.color.setHex(t.stun > 0 ? 0x888888 : PCOL[this.i]);
    const u = this.aura.material.uniforms, goal = t.special > 0 ? 1 : t.energy >= 100 && live ? 0.28 : 0;
    u.k.value += (goal - u.k.value) * Math.min(1, dt * 8); u.t.value = time;
    this.aura.visible = live && u.k.value > 0.01;

    this.drawTrail(t, live);
  }

  drawTrail(t, live) {
    const p = this.pts;
    if (live) p.unshift([t.x, t.y + 0.35, t.z]); else p.pop();
    if (p.length > TRAIL) p.pop();
    const pos = this.trail.geometry.attributes.position, col = this.trail.geometry.attributes.color;
    const sp = Math.hypot(t.vx, t.vz), k0 = Math.min(1, sp / 16) * (t.dashT > 0 || t.special > 0 ? 1.5 : 0.55);
    for (let k = 0; k < TRAIL; k++) {
      const a = p[Math.min(k, p.length - 1)] || [t.x, t.y, t.z], b = p[Math.min(k + 1, p.length - 1)] || a;
      let dx = a[0] - b[0], dz = a[2] - b[2];
      const l = Math.hypot(dx, dz) || 1, f = 1 - k / (TRAIL - 1), w = 0.75 * f;
      dx /= l; dz /= l;
      pos.setXYZ(k * 2, a[0] - dz * w, a[1], a[2] + dx * w);
      pos.setXYZ(k * 2 + 1, a[0] + dz * w, a[1], a[2] - dx * w);
      const c = f * f * k0;
      col.setXYZ(k * 2, this.col.r * c, this.col.g * c, this.col.b * c);
      col.setXYZ(k * 2 + 1, this.col.r * c, this.col.g * c, this.col.b * c);
    }
    pos.needsUpdate = col.needsUpdate = true;
  }
}

export class Stage {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color(0x070c11);
    s.fog = new THREE.Fog(0x070c11, 34, 70);
    const pm = new THREE.PMREMGenerator(r);
    s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    s.environmentIntensity = 0.32;

    const key = new THREE.SpotLight(0xfff0dc, 820, 60, 0.62, 0.5, 1.8);
    key.position.set(-7, 24, 9); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
    key.shadow.camera.near = 8; key.shadow.camera.far = 45;
    const rim = new THREE.SpotLight(0x58d6ff, 380, 60, 0.7, 0.8, 1.8);
    rim.position.set(12, 14, -16);
    s.add(key, key.target, rim, rim.target);

    this.arena = buildArena(s);
    this.tops = [0, 1].map((i) => new TopView(s, i));
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
    this.camPos = new THREE.Vector3(0, 30, 30); this.look = new THREE.Vector3();
    this.shake = 0; this.hype = 0; this.time = 0; this.mode = 'battle';

    // Kıvılcımlar
    const g = new THREE.BufferGeometry();
    this.sp = new Float32Array(SPARKS * 6); this.sc = new Float32Array(SPARKS * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.sp, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.sc, 3));
    this.sparkLines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ ...add, vertexColors: true }));
    this.sparkLines.frustumCulled = false;
    s.add(this.sparkLines);
    this.sparks = Array.from({ length: SPARKS }, () => ({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color() }));
    this.si = 0;

    this.waves = Array.from({ length: 8 }, () => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...add }));
      m.visible = false; m.userData.t = 1; s.add(m); return m;
    });
    this.wi = 0;
    this.flash = new THREE.PointLight(0xffc36b, 0, 16, 1.6); s.add(this.flash);

    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(s, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.35, 1.15);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.ratio = Math.min(devicePixelRatio || 1, 1.75);
    this.slow = 0;
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = innerWidth || 1, h = innerHeight || 1;
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.ratio); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  // Zayıf bilgisayarda çözünürlüğü kendiliğinden düşür
  adapt(dt) {
    if (dt > 0.2) return;
    this.slow = this.slow * 0.98 + dt * 0.02;
    this.frames = (this.frames || 0) + 1;
    if (this.frames < 150 || this.slow < 1 / 42) return;
    this.frames = 0;
    if (this.ratio > 0.8) { this.ratio = Math.max(0.75, this.ratio * 0.78); this.resize(); } else this.bloom.enabled = false;
  }

  spark(x, y, z, n, speed, color, up = 1) {
    for (let k = 0; k < n; k++) {
      const s = this.sparks[this.si = (this.si + 1) % SPARKS], a = rand(0, 6.28), v = speed * rand(0.3, 1);
      s.p.set(x, y, z); s.v.set(Math.cos(a) * v, rand(0.1, 0.9) * speed * 0.7 * up, Math.sin(a) * v);
      s.max = s.life = rand(0.2, 0.65);
      s.c.setHex(color).multiplyScalar(rand(1.5, 4));
    }
  }

  wave(x, y, z, size, color, dur = 0.45) {
    const m = this.waves[this.wi = (this.wi + 1) % 8];
    m.position.set(x, y + 0.25, z); m.material.color.setHex(color);
    Object.assign(m.userData, { t: 0, size, dur }); m.visible = true;
  }

  event(e, view) {
    const y = bowlY(Math.min(R, Math.hypot(e.x, e.z)));
    const T = e.i >= 0 ? TOPS[view.tops[e.i].kind] : null;
    switch (e.e) {
      case 'hit': {
        const k = Math.min(1.6, e.v / 14);
        this.spark(e.x, y + 0.7, e.z, 10 + k * 70, 7 + k * 11, 0xffb347);
        this.flash.position.set(e.x, y + 1.6, e.z); this.flash.intensity = 15 + k * 60;
        if (e.v > 8) this.wave(e.x, y, e.z, 2 + k * 3, 0xffe1a8, 0.35);
        this.shake = Math.max(this.shake, k * 0.45); this.hype = Math.min(1, this.hype + k * 0.4);
        break;
      }
      case 'wall': this.spark(e.x, y + 0.6, e.z, 8 + e.v, 7, 0x9fe8ff); this.shake = Math.max(this.shake, e.v * 0.012); break;
      case 'land': this.wave(e.x, y, e.z, 3, T.color); this.spark(e.x, y + 0.2, e.z, 24, 8, T.color2, 0.5); this.shake = Math.max(this.shake, 0.2); break;
      case 'dash': this.wave(e.x, y, e.z, 2, T.color, 0.3); this.spark(e.x, y + 0.2, e.z, 12, 6, T.color2, 0.4); break;
      case 'special':
        this.wave(e.x, y, e.z, 6, T.color, 0.7); this.wave(e.x, y, e.z, 3.5, T.color2, 0.45);
        this.spark(e.x, y + 0.6, e.z, 90, 13, T.color); this.hype = 1; this.shake = Math.max(this.shake, 0.35);
        if (T.id === 'kurt') {
          const o = view.tops[1 - e.i];
          this.spark(o.x, o.y + 0.6, o.z, 90, 12, 0xfff27a, 1.6); this.wave(o.x, o.y, o.z, 3, 0xfff27a);
        }
        break;
      case 'burst':
        this.tops[e.i].burst(); this.spark(e.x, y + 0.7, e.z, 200, 18, T.color2, 1.4);
        this.wave(e.x, y, e.z, 8, 0xffffff, 0.7); this.flash.position.set(e.x, y + 2, e.z); this.flash.intensity = 200;
        this.shake = 1; this.hype = 1; break;
      case 'out': this.spark(e.x, y + 0.5, e.z, 70, 13, 0xff7a3a); this.shake = 0.6; this.hype = 1; break;
      case 'point': this.hype = 1; break;
    }
  }

  render(view, dt, picks) {
    this.time += dt;
    const time = this.time, cam = this.camera, asp = cam.aspect;
    const goal = new THREE.Vector3(), look = new THREE.Vector3();
    const narrow = Math.max(1, 1.45 / asp);

    if (this.mode === 'select') {
      const x = asp < 0.9 ? 1.2 : Math.min(4.2, 2.4 * asp), s = asp < 0.9 ? 0.68 : 1.35;
      picks.forEach((k, i) => { this.tops[i].setKind(k); this.tops[i].showcase(i ? x : -x, 7.6, 0, s, dt, time); });
      goal.set(0, 11.2, 11); look.set(0, asp < 0.9 ? 6.6 : 6.7, 0);
    } else {
      view.tops.forEach((t, i) => { this.tops[i].setKind(t.kind); this.tops[i].update(t, dt, time); });
      const [a, b] = view.tops;
      if (this.mode === 'menu') {
        goal.set(Math.sin(time * 0.12) * 20, 13, Math.cos(time * 0.12) * 20); look.set(0, 1, 0);
      } else if (view.phase === 'battle' || view.phase === 'roundEnd' || view.phase === 'matchEnd') {
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, d = Math.hypot(a.x - b.x, a.z - b.z);
        const z = (0.8 + Math.min(1, d / 14) * 0.24) * narrow;
        goal.set(mx * 0.3, 20 * z, 17 * z + mz * 0.25); look.set(mx * 0.35, 0.6, mz * 0.35 + 0.6);
      } else { goal.set(0, 21 * narrow, 18 * narrow); look.set(0, 0.6, 0.6); }
    }
    this.scene.fog.near = 34 * narrow; this.scene.fog.far = 70 * narrow;
    const f = 1 - Math.exp(-dt * 3.2);
    this.camPos.lerp(goal, f); this.look.lerp(look, f);
    cam.position.copy(this.camPos);
    this.shake *= Math.exp(-dt * 7);
    cam.position.x += rand(-1, 1) * this.shake * 0.45; cam.position.y += rand(-1, 1) * this.shake * 0.45;
    cam.lookAt(this.look);

    // Alçak dönüşte yerden kıvılcım
    if (this.mode !== 'select') for (const t of view.tops) {
      if (t.state === 'play' && t.dashT > 0 && Math.random() < 0.7) this.spark(t.x, t.y + 0.1, t.z, 2, 5, TOPS[t.kind].color2, 0.5);
    }
    for (let k = 0; k < SPARKS; k++) {
      const s = this.sparks[k], o = k * 6;
      if (s.life <= 0) { this.sc.fill(0, o, o + 6); continue; }
      s.life -= dt; s.v.y -= 22 * dt; s.p.addScaledVector(s.v, dt);
      const r = Math.hypot(s.p.x, s.p.z), g = r < R ? bowlY(r) : -1.5;
      if (s.p.y < g) { s.p.y = g; s.v.y *= -0.5; }
      const q = Math.max(0, s.life / s.max);
      this.sp[o] = s.p.x; this.sp[o + 1] = s.p.y; this.sp[o + 2] = s.p.z;
      this.sp[o + 3] = s.p.x - s.v.x * 0.035; this.sp[o + 4] = s.p.y - s.v.y * 0.035; this.sp[o + 5] = s.p.z - s.v.z * 0.035;
      this.sc[o] = s.c.r * q; this.sc[o + 1] = s.c.g * q; this.sc[o + 2] = s.c.b * q;
      this.sc[o + 3] = this.sc[o + 4] = this.sc[o + 5] = 0;
    }
    this.sparkLines.geometry.attributes.position.needsUpdate = this.sparkLines.geometry.attributes.color.needsUpdate = true;
    for (const m of this.waves) if (m.visible) {
      const u = m.userData; u.t += dt / u.dur;
      if (u.t >= 1) { m.visible = false; continue; }
      m.scale.setScalar(0.5 + (1 - (1 - u.t) ** 3) * u.size); m.material.opacity = (1 - u.t) ** 1.5;
    }
    this.flash.intensity *= Math.exp(-dt * 14);
    this.hype *= Math.exp(-dt * 0.8);
    this.arena.update(time, this.hype);
    this.composer.render(dt);
    this.adapt(dt);
  }
}
