// Ultimate'lere özel büyük nesneler: dev kobra, ejder nefesi, güneş ve serap ikizleri.
import * as THREE from 'three';
import { ADD, NOISE, floorY } from './fx.js';
import { R, bowlY, MIRAGE } from './sim.js';
import { buildTop } from './model.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
const flat = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };

// ---- Dev kobra: gövdesi yere dolanmış, başı kalkık ----
const N = 46;
export class Snake {
  constructor(scene) {
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g);
    const skin = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.15, emissive: 0x0a3a0c, emissiveIntensity: 0.8 });
    this.body = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), skin, N); this.body.frustumCulled = false; this.body.castShadow = true;
    const c = new THREE.Color(); for (let i = 0; i < N; i++) this.body.setColorAt(i, c.setHex(i % 4 < 2 ? 0x2fae35 : 0x5a22a8));
    const h = this.head = new THREE.Group(), green = new THREE.MeshStandardMaterial({ color: 0x35c03c, roughness: 0.35, emissive: 0x0c4a10, side: THREE.DoubleSide }), purple = new THREE.MeshStandardMaterial({ color: 0x6a2bc4, roughness: 0.4, emissive: 0x26085a, side: THREE.DoubleSide });
    const hood = [[0, 1.2], [0.75, 0.95], [1.45, 0.25], [1.6, -0.7], [1.15, -1.8], [0.45, -2.7], [0, -2.9]], full = [...hood, ...hood.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
    const geo = new THREE.ExtrudeGeometry(flat(full), { depth: 0.18, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2 }), in2 = new THREE.ShapeGeometry(flat(full.map(([x, y]) => [x * 0.62, y * 0.72 - 0.3])));
    const hd = new THREE.Mesh(geo, green); hd.position.set(0, 0, -0.45); const mk = new THREE.Mesh(in2, purple); mk.position.z = -0.1;
    const sk = new THREE.Mesh(new THREE.SphereGeometry(0.85, 18, 12), green); sk.scale.set(0.85, 0.62, 1.25); sk.position.set(0, 0.45, 0.55);
    const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 0.2) }), fangM = new THREE.MeshStandardMaterial({ color: 0xfffbe8, emissive: 0x888870 });
    for (const x of [-0.42, 0.42]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), eyeM); e.position.set(x, 0.72, 1.1); const f = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.75, 8).rotateX(Math.PI), fangM); f.position.set(x * 0.7, -0.2, 1.25); h.add(e, f);
    }
    h.add(hd, mk, sk); this.g.add(this.body, h); this.tip = new THREE.Vector3();
  }

  // k: ne kadar yükseldiği, bite: rakibe uzanma 0..1
  update(x, z, k, bite, tx, ty, tz, time) {
    this.g.visible = k > 0.02; if (!this.g.visible) return;
    const g = floorY(x, z), dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    // Baş rakibe bakar; saldırırken ileri fırlar
    const sway = Math.sin(time * 2.6) * 0.9 * (1 - bite), rx = x - ux * 1.2 - uz * sway, rz = z - uz * 1.2 + ux * sway, ry = g + 7.2 * k;
    this.tip.set(rx + (tx - ux * 0.9 - rx) * bite, ry + (ty + 1.6 - ry) * bite, rz + (tz - uz * 0.9 - rz) * bite);
    const coil = 26, a0 = Math.atan2(-uz, -ux);
    for (let i = 0; i < N; i++) {
      let r;
      if (i < coil) { // yerdeki sarmal
        const u = i / coil, a = a0 + (u - 1) * 7.6 + time * 0.25 * (1 - u), d = 3.1 + (1 - u) * 1.1 - u * 0.4; P.set(x + Math.cos(a) * d, 0, z + Math.sin(a) * d); P.y = floorY(P.x, P.z) + 0.35 + u * 0.8; r = 0.2 + 0.5 * Math.min(1, u * 2.4);
        if (i === coil - 1) A.copy(P);
      } else { // boyun
        const u = (i - coil + 1) / (N - coil), v = 1 - u; B.set(x - ux * 4.2, g + 5.6 * k, z - uz * 4.2);
        P.set(v * v * A.x + 2 * u * v * B.x + u * u * this.tip.x, v * v * A.y + 2 * u * v * B.y + u * u * this.tip.y, v * v * A.z + 2 * u * v * B.z + u * u * this.tip.z); r = 0.72 - u * 0.14;
      }
      const grow = Math.min(1, Math.max(0, k * 1.6 - (i / N) * 0.6)); r *= grow; if (i < coil) P.y -= (1 - grow) * 1.2;
      this.body.setMatrixAt(i, M.compose(P, Q.identity(), S.setScalar(Math.max(0.001, r))));
    }
    this.body.instanceMatrix.needsUpdate = true;
    this.head.position.copy(this.tip); this.head.scale.setScalar(Math.max(0.01, k) * 1.05); this.head.lookAt(tx, this.tip.y - 1.2 - bite * 2, tz);
  }
}

// ---- Ejder nefesi: kabuk + beyaz çekirdek + dönen sarmal ----
export class Beam {
  constructor(scene) {
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g);
    const geo = new THREE.CylinderGeometry(1, 1, 1, 28, 24, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
    this.mats = [[1.75, 0], [1.05, 1], [0.5, 2]].map(([r, m]) => {
      const mat = new THREE.ShaderMaterial({
        ...ADD, uniforms: { t: { value: 0 }, k: { value: 0 }, L: { value: 1 } }, defines: { LAYER: m },
        vertexShader: `varying vec3 o;varying vec3 n,v;uniform float t,k,L;void main(){vec3 p=position;float X=p.x*L;float open=smoothstep(0.,4.,X)*.75+.25;p.yz*=${r.toFixed(2)}*open*k*(1.+.1*sin(X*1.7-t*30.));o=vec3(X,atan(position.z,position.y),0.);n=normalize(normalMatrix*vec3(0.,position.yz));vec4 m=modelViewMatrix*vec4(p,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
        fragmentShader: `varying vec3 o;varying vec3 n,v;uniform float t,k,L;${NOISE}void main(){float f=abs(dot(normalize(n),normalize(v)));float s=.5+.5*sin(o.y*3.+o.x*1.1-t*26.);float w=ns(vec2(o.x*.9-t*30.,o.y*2.));vec3 c;float a;
        #if LAYER==0
          a=(pow(f,1.5)*.35+s*s*.5*f)*(.6+.7*w);c=mix(vec3(1.,.05,.12),vec3(1.,.45,.35),s);
        #elif LAYER==1
          a=pow(f,1.3)*(.55+.6*w);c=mix(vec3(1.,.4,.35),vec3(1.),w);
        #else
          a=pow(f,.8)*1.5;c=vec3(1.);
        #endif
        a*=smoothstep(L,L-2.5,o.x)*k;gl_FragColor=vec4(c*a,a);}`,
      });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; this.g.add(mesh); return mat;
    });
    this.end = new THREE.Vector3(); this.a = null;
  }

  update(x, y, z, ang, k, dt, time) {
    this.g.visible = k > 0.02; if (!this.g.visible) { this.a = null; return; }
    if (this.a === null) this.a = ang;
    this.a += Math.atan2(Math.sin(ang - this.a), Math.cos(ang - this.a)) * (1 - Math.exp(-22 * dt));
    const c = Math.cos(this.a), s = Math.sin(this.a), b = x * c + z * s, L = Math.max(3, -b + Math.sqrt(Math.max(0, b * b + R * R - x * x - z * z))), h = bowlY(R) + 1 - y;
    this.end.set(x + c * L, y + h, z + s * L);
    this.g.position.set(x, y, z); this.g.rotation.set(0, -this.a, Math.atan2(h, L), 'YZX'); this.g.scale.set(Math.hypot(L, h), 1, 1);
    for (const m of this.mats) { m.uniforms.t.value = time; m.uniforms.k.value = k; m.uniforms.L.value = Math.hypot(L, h); }
  }
}

// ---- Minyatür güneş ----
export function sunMesh() {
  const g = new THREE.Group(), u = { t: { value: 0 }, k: { value: 0 } };
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({
    uniforms: u, vertexShader: 'varying vec3 o,n,v;void main(){o=position;n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader: `varying vec3 o,n,v;uniform float t,k;${NOISE}void main(){vec2 q=vec2(atan(o.z,o.x)*2.5+t*.35,o.y*3.);float a=fbm(q*1.6+fbm(q*2.+t*.5)*1.5);float f=1.-abs(dot(n,v));vec3 c=mix(vec3(1.,.22,.01),vec3(1.3,.95,.3),smoothstep(.25,.7,a));c=mix(c,vec3(1.8,1.5,.8),smoothstep(.62,.8,a));gl_FragColor=vec4(c*(1.+f*.7),1.);}`,
  }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.ShaderMaterial({
    ...ADD, uniforms: u, vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float t,k;${NOISE}void main(){float r=length(u),a=atan(u.y,u.x);float s=ns(vec2(a*4.+t*.6,r*1.2-t*2.))*.6+ns(vec2(a*9.-t*.8,2.))*.4;float v=exp(-(r-1.)*1.5)*step(.9,r)*(.35+s)+pow(abs(cos(a*6.+t*.5)),14.)*smoothstep(3.4,1.,r)*step(.9,r)*.5;gl_FragColor=vec4(mix(vec3(1.,.3,.03),vec3(1.,.8,.3),s)*v*k*1.1*smoothstep(3.5,2.4,r),1.);}`,
  }));
  g.add(core, halo); g.userData = { u, halo }; g.visible = false; return g;
}

// ---- Serap ikizleri: hologram kopyalar ----
export class Mirage {
  constructor(scene) {
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.kind = -1;
    this.mats = [0, 1, 2, 3].map((k) => new THREE.MeshBasicMaterial({ ...ADD, side: THREE.FrontSide, color: new THREE.Color(k % 2 ? 0xffc63a : 0x14e0c8).multiplyScalar(0.42) }));
  }

  setKind(kind) { if (this.kind === kind) return; this.kind = kind; this.g.clear(); for (const m of this.mats) this.g.add(buildTop(kind, m)); }

  // s: ultimate başladığından beri geçen süre; her ikiz sırayla rakibin içinden geçer
  update(k, s, cast, ox, oz, x, y, z, time, each) {
    this.g.visible = k > 0.02; if (!this.g.visible) return;
    this.g.children.forEach((m, n) => {
      const a = MIRAGE(n), hit = 0.45 + n * 0.42, f = (s - hit + 0.16) / 0.32;
      let r, px, pz;
      if (cast >= 0) { r = cast * 4.2; const b = a + time * 2.4; px = x + Math.cos(b) * r; pz = z + Math.sin(b) * r; } else {
        r = f < 0 ? 7.5 : f > 1 ? -7.5 - (f - 1) * 6 : 7.5 - 15 * f; px = ox + Math.cos(a) * r; pz = oz + Math.sin(a) * r;
        const l = Math.hypot(px, pz); if (l > R - 1.3) { px *= (R - 1.3) / l; pz *= (R - 1.3) / l; }
        if (f > 0 && f < 1) each(px, pz, a, n);
      }
      m.visible = f < 1.9; m.position.set(px, floorY(px, pz) + 0.05 + (cast >= 0 ? cast * 1.2 : 0), pz); m.rotation.y = -time * 34 + n;
      m.scale.setScalar(k * (f > 1 ? Math.max(0.01, 1 - (f - 1) * 1.1) : 1)); this.mats[n].opacity = (0.65 + 0.35 * Math.sin(time * 47 + n * 9)) * (Math.random() < 0.06 ? 0.2 : 1);
    });
  }
}
