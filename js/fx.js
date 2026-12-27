// Efekt yapı taşları: parçacıklar, zemin efektleri, küreler, şimşekler, iz şeritleri ve ekran darbesi.
import * as THREE from 'three';
import { bowlY, BOWL, R } from './sim.js';

export const rand = (a, b) => a + Math.random() * (b - a);
export const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
export const floorY = (x, z) => { const r = Math.hypot(x, z); return r < R + 0.3 ? bowlY(r) : -1.5; };
// Kare hızından bağımsız üretim: saniyede "rate" tane
export const count = (rate, dt) => Math.floor(rate * dt + Math.random());

export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.15;}`;

// ---------- Yumuşak parlayan parçacıklar ----------
export class Particles {
  constructor(scene, n = 2600) {
    this.n = n; this.i = 0; this.p = [];
    for (let k = 0; k < n; k++) this.p.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, r: 0, g: 0, b: 0, grav: 0, drag: 0, tgt: null, sw: 0 });
    const g = this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.siz = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.siz, 1));
    this.mat = new THREE.ShaderMaterial({
      ...ADD, uniforms: { h: { value: 700 } },
      vertexShader: 'attribute float size;attribute vec3 color;varying vec3 c;uniform float h;void main(){c=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=size>0.?max(1.5,size*h/-m.z):0.;}',
      fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*4.5)-.011;if(a<=0.)discard;gl_FragColor=vec4(c*a,a);}',
    });
    const m = new THREE.Points(g, this.mat); m.frustumCulled = false; scene.add(m);
    this.c = new THREE.Color();
  }

  add(x, y, z, vx, vy, vz, life, size, hex, k = 1, grav = 0, drag = 0) {
    const q = this.p[this.i = (this.i + 1) % this.n];
    this.c.setHex(hex);
    q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.life = q.max = life; q.size = size;
    q.r = this.c.r * k; q.g = this.c.g * k; q.b = this.c.b * k; q.grav = grav; q.drag = drag; q.tgt = null;
    return q;
  }

  // Merkeze sarmal çizerek çekilen enerji
  gather(tgt, rad, life, size, hex, k = 2) {
    const a = rand(0, 6.283), r = rad * rand(0.6, 1);
    const q = this.add(Math.cos(a) * r, rand(0, 3.2), Math.sin(a) * r, 0, 0, 0, life, size, hex, k);
    q.tgt = tgt; q.sw = rand(2.5, 4.5);
  }

  burst(x, y, z, n, speed, hex, { life = 0.6, size = 0.4, k = 2, grav = 6, drag = 3, up = 0.6 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.283), v = speed * Math.sqrt(rand(0.05, 1));
      this.add(x, y, z, Math.cos(a) * v, rand(0, 1) * speed * up, Math.sin(a) * v, life * rand(0.5, 1), size * rand(0.5, 1.3), hex, k * rand(0.6, 1.4), grav, drag);
    }
  }

  update(dt) {
    const { p, pos, col, siz } = this;
    for (let k = 0; k < this.n; k++) {
      const q = p[k];
      if (q.life <= 0) { siz[k] = 0; continue; }
      q.life -= dt;
      const f = Math.max(0, q.life / q.max), o = k * 3;
      if (q.tgt) {
        const e = Math.pow(f, 0.65), a = (1 - f) * q.sw, c = Math.cos(a), s = Math.sin(a), b = q.tgt.position;
        pos[o] = b.x + (q.x * c - q.z * s) * e; pos[o + 1] = b.y + 0.8 + q.y * e; pos[o + 2] = b.z + (q.x * s + q.z * c) * e;
        const g = Math.min(1, (1 - f) * 3);
        col[o] = q.r * g; col[o + 1] = q.g * g; col[o + 2] = q.b * g; siz[k] = q.size * (0.4 + 0.6 * f);
        continue;
      }
      const d = Math.exp(-q.drag * dt);
      q.vx *= d; q.vz *= d; q.vy = q.vy * d - q.grav * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const fl = floorY(q.x, q.z) + 0.06;
      if (q.y < fl) { q.y = fl; q.vy *= -0.35; }
      pos[o] = q.x; pos[o + 1] = q.y; pos[o + 2] = q.z;
      const g = f * (2 - f);
      col[o] = q.r * g; col[o + 1] = q.g * g; col[o + 2] = q.b * g; siz[k] = q.size * (0.5 + 0.5 * f);
    }
    for (const a of ['position', 'color', 'size']) this.geo.attributes[a].needsUpdate = true;
  }
}

// ---------- Metal kıvılcımları: hıza göre uzayan çizgiler ----------
export class Sparks {
  constructor(scene, n = 1500) {
    this.n = n; this.i = 0;
    this.s = Array.from({ length: n }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, g: 0, b: 0, grav: 0, len: 0 }));
    const g = this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 6); this.col = new Float32Array(n * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ ...ADD, vertexColors: true }));
    m.frustumCulled = false; scene.add(m); this.c = new THREE.Color();
  }

  add(x, y, z, vx, vy, vz, life, hex, k = 3, grav = 26, len = 0.03) {
    const s = this.s[this.i = (this.i + 1) % this.n]; this.c.setHex(hex);
    Object.assign(s, { life, max: life, x, y, z, vx, vy, vz, r: this.c.r * k, g: this.c.g * k, b: this.c.b * k, grav, len });
  }

  // ang yönünde "spread" açıklığında püskürme (spread = π tam çember)
  spray(x, y, z, n, speed, hex, { ang = 0, spread = Math.PI, up = 0.6, life = 0.6, k = 3, grav = 26 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = ang + rand(-spread, spread), v = speed * rand(0.25, 1);
      this.add(x, y, z, Math.cos(a) * v, rand(0.05, 1) * speed * up, Math.sin(a) * v, life * rand(0.35, 1), hex, k * rand(0.5, 1.4), grav);
    }
  }

  update(dt) {
    const { pos, col } = this, dr = Math.exp(-1.4 * dt);
    for (let i = 0; i < this.n; i++) {
      const s = this.s[i], o = i * 6;
      if (s.life <= 0) { if (s.max) { col.fill(0, o, o + 6); s.max = 0; } continue; }
      s.life -= dt; s.vy -= s.grav * dt; s.vx *= dr; s.vz *= dr;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      const g = floorY(s.x, s.z);
      if (s.y < g) { s.y = g; s.vy *= -0.5; s.vx *= 0.8; s.vz *= 0.8; }
      const q = Math.max(0, s.life / s.max);
      pos[o] = s.x; pos[o + 1] = s.y; pos[o + 2] = s.z;
      pos[o + 3] = s.x - s.vx * s.len; pos[o + 4] = s.y - s.vy * s.len; pos[o + 5] = s.z - s.vz * s.len;
      col[o] = s.r * q; col[o + 1] = s.g * q; col[o + 2] = s.b * q;
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true;
  }
}

// ---------- Çanağın eğimini takip eden zemin efektleri ----------
export const RING = 0, CRACK = 1, SIGIL = 2, FROST = 3, GLOW = 4, TARGET = 5, SWEEP = 6;
const groundGeo = new THREE.PlaneGeometry(2, 2, 28, 28).rotateX(-Math.PI / 2);
export function groundMat(kind) {
  return new THREE.ShaderMaterial({
    ...ADD, uniforms: { p: { value: 0 }, c: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, t: { value: 0 }, k: { value: 1 }, seed: { value: 0 }, sty: { value: 0 } },
    defines: { KIND: kind },
    vertexShader: `varying vec2 u;void main(){u=position.xz;vec4 w=modelMatrix*vec4(position,1.);float r=length(w.xz);w.y=${BOWL.toFixed(4)}*pow(min(r,${(R + 0.05).toFixed(2)}),2.)+.07;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec2 u;uniform float p,t,k,seed;uniform int sty;uniform vec3 c,c2;${NOISE}
    float ln(float d,float w){return smoothstep(w,0.,abs(d));}
    void main(){float r=length(u),a=atan(u.y,u.x);if(r>1.)discard;float v=0.;vec3 col=c;
    #if KIND==0
      float e=.94-.06*ns(vec2(a*6.+seed,p*4.));float w=mix(.16,.035,p);
      v=smoothstep(e-w,e,r)*smoothstep(e+.05,e,r)*(1.-p)*1.5+smoothstep(.1,.95,r)*step(r,e)*(1.-p)*(1.-p)*.09;col=mix(c,vec3(1.),.25*(1.-p));
    #elif KIND==1
      float s=a*2.2+seed;float j=ns(vec2(s*3.,r*7.+seed))*.9;float n=abs(fract(s*1.75+j)-.5);
      v=smoothstep(.09*(1.-r)+.012,0.,n)*smoothstep(1.,.35,r)*(1.-p)*2.6+exp(-r*r*12.)*(1.-p)*(1.-p)*.7;col=mix(c,c2,exp(-r*3.));
    #elif KIND==2
      // Her topacın mührü farklı: 0 alev, 1 kar tanesi, 2 girdap, 3 şimşek dişlisi, 4 kılıç güneşi, 5 tüy çiçeği, 6 hilal
      float g=0.;
      if(sty==0){float n=fbm(vec2(a*3.,r*5.-t*3.5));g=smoothstep(.16,0.,abs(r-.7-n*.22+.1))*(.5+n)+smoothstep(.45,.8,fbm(vec2(a*2.,r*4.-t*2.)))*smoothstep(1.,.2,r)*.9;col=mix(c2,c,smoothstep(.2,.8,r));}
      else if(sty==1){float s=mod(a+t*.25,1.0472)-.5236;vec2 q=vec2(cos(s),abs(sin(s)))*r;g=ln(q.y,.022)*step(r,.92);for(int i=1;i<5;i++){float x=float(i)*.2;g+=ln(q.y-(q.x-x)*.9,.02)*step(x,q.x)*step(q.x,x+.17);}g+=ln(r-.95,.02)+ln(max(q.x,q.y)-.3,.02);col=mix(c,c2,g*.4);}
      else if(sty==2){float w=sin(a*3.+r*11.-t*9.);g=smoothstep(.55,1.,w)*smoothstep(1.,.7,r)*smoothstep(.05,.3,r)*1.1;col=mix(c,c2,smoothstep(.85,1.,w));}
      else if(sty==3){float z=abs(fract(a*2.5465+t*.6)-.5);g=ln(r-.82-z*.26,.03)+ln(r-.5+z*.22,.03)+step(.93,h21(vec2(floor(a*9.),floor(t*18.))))*step(.2,r)*step(r,.8)*.9;col=mix(c,c2,step(.68,r));}
      else if(sty==4){float b=t*.7;g=ln(r-.93,.02)+ln(r-.86,.012)+ln(r-.4,.015);float s=abs(mod(a+b,.7854)-.3927);g+=smoothstep(.055*(1.-r)+.006,0.,s*r)*step(.4,r)*step(r,.86)*1.3;float s2=abs(mod(a-b*1.6,1.5708)-.7854);g+=step(s2*r,.03)*step(r,.4);col=mix(c,c2,step(.86,r));}
      else if(sty==5){float f=abs(cos(a*4.+t*.8)),f2=abs(cos(a*4.-t*.6+.4));g=ln(r-.35-.58*f,.035)+ln(r-.22-.4*f2,.028)*.8+smoothstep(.35+.58*f,0.,r)*.16;col=mix(c,c2,f*.7);}
      else{float m=smoothstep(.02,0.,length(u)-.62)*smoothstep(-.02,.02,length(u-vec2(cos(t*.5),sin(t*.5))*.24)-.52);g=m*.8+ln(r-.8,.012)+ln(r-.95,.018);for(int i=0;i<8;i++){float b=float(i)*.7854-t*.6;g+=smoothstep(.05,.02,length(u-vec2(cos(b),sin(b))*.875));}col=mix(c,c2,step(.7,r));}
      v=(g*1.2+exp(-r*4.)*.2)*k;
    #elif KIND==3
      float f=fbm(u*7.+seed);float s=abs(sin(a*6.+f*3.));float e=min(1.,p*6.);
      v=(smoothstep(.75,1.,1.-s*.55+f*.3-r*.35)*1.1+f*.45)*smoothstep(e,e-.25,r)*(1.-p*p)*1.2;col=mix(c,vec3(1.),f*.6);
    #elif KIND==4
      v=exp(-r*r*5.)*k-.0067*k;
    #elif KIND==6
      // Kılıcın arkasında kalan ışık yelpazesi (t = kılıç açısı)
      float d=mod(a-t,6.28318)/2.5;float s=smoothstep(1.,0.,d)*step(d,1.);v=s*s*(smoothstep(.12,.3,r)*.5+smoothstep(.8,.97,r)*1.5)*step(r,.985)*k*(.7+.5*ns(vec2(r*18.,1.)));col=mix(c,c2,smoothstep(.0,.8,d));
    #else
      float b=.5+.5*sin(t*18.);v=(smoothstep(.05,0.,abs(r-.9))+smoothstep(.04,0.,abs(r-p))*1.4+step(.9,cos(a*4.+t*3.))*step(.55,r)*step(r,.9)*.8+.12)*(.6+.6*b)*k;
    #endif
    gl_FragColor=vec4(col*max(v,0.),max(v,0.));}`,
  });
}
export function groundMesh(kind) {
  const m = new THREE.Mesh(groundGeo, groundMat(kind));
  m.frustumCulled = false; return m;
}

// ---------- Kameraya bakan parlamalar ve enerji küreleri ----------
const starMat = () => new THREE.ShaderMaterial({
  ...ADD, depthTest: false, uniforms: { p: { value: 0 }, c: { value: new THREE.Color() }, seed: { value: 0 } },
  vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u;uniform float p,seed;uniform vec3 c;${NOISE}
  void main(){float r=length(u),a=atan(u.y,u.x);float s=pow(ns(vec2(a*5.+seed,seed)),3.)*1.6+pow(abs(cos(a*2.+seed)),60.)*.9;
  float e=1.-p;float v=exp(-r*r*60./(e+.15))*2.2*e+s*smoothstep(1.,.05,r/(.35+.65*sqrt(p)))*e*e*1.1;if(r>1.||v<.004)discard;gl_FragColor=vec4(mix(c,vec3(1.),exp(-r*5.))*v,v);}`,
});
export const shellMat = (hex) => {
  const add = { ...ADD, side: THREE.FrontSide };
  return new THREE.ShaderMaterial({
    ...add, uniforms: { p: { value: 0 }, c: { value: new THREE.Color(hex) }, t: { value: 0 }, k: { value: 1 }, mode: { value: 0 } },
    vertexShader: 'varying vec3 n,v,o;void main(){o=position;n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader: `varying vec3 n,v,o;uniform float p,t,k,mode;uniform vec3 c;${NOISE}
    void main(){float f=pow(clamp(1.-abs(dot(normalize(n),normalize(v))),0.,1.),2.6);float w;vec2 q=vec2(atan(o.z,o.x)*2.,o.y*3.);
    if(mode<.5)w=(f*1.15+.025)*(.7+.6*fbm(q*2.+t))*(1.-p)*(1.-p);
    else if(mode<1.5){vec2 g=abs(fract(q*vec2(1.6,1.4)+vec2(floor(q.y*1.4)*.5,0.))-.5);w=(f*1.1+smoothstep(.42,.5,max(g.x,g.y))*.32+.03)*k;}
    else {float b=fbm(vec2(q.x*1.5,o.y*2.5-t*7.));w=(.5+f*.8)*smoothstep(.3,.85,b+.22)*1.5*k;}
    vec3 col=mode>1.5?mix(c,vec3(1.,.85,.4),smoothstep(.8,2.2,w)):mix(c,vec3(1.),f*.35);gl_FragColor=vec4(col*w,w);}`,
  });
};

class Pool {
  constructor(scene, n, make) { this.a = Array.from({ length: n }, () => { const m = make(); m.visible = false; scene.add(m); return m; }); this.i = 0; }
  next() { const m = this.a[this.i = (this.i + 1) % this.a.length]; m.visible = true; return m; }
}

export class Shapes {
  constructor(scene) {
    this.kinds = [RING, CRACK, FROST].map((k) => new Pool(scene, k === RING ? 14 : 5, () => groundMesh(k)));
    this.star = new Pool(scene, 10, () => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), starMat()));
    const sg = new THREE.SphereGeometry(1, 40, 24);
    this.shell = new Pool(scene, 8, () => new THREE.Mesh(sg, shellMat(0xffffff)));
    this.live = new Set();
  }

  play(m, o) { Object.assign(m.userData, { delay: 0, ...o, age: 0 }); m.material.uniforms.p.value = 0; if (m.material.uniforms.seed) m.material.uniforms.seed.value = rand(0, 50); this.live.add(m); return m; }

  ground(kind, x, z, size, hex, dur, { hex2 = hex, from = 0.1, delay = 0 } = {}) {
    const m = this.kinds[[RING, CRACK, FROST].indexOf(kind)].next();
    m.position.set(x, 0, z); m.material.uniforms.c.value.setHex(hex); m.material.uniforms.c2.value.setHex(hex2);
    m.visible = delay <= 0;
    this.play(m, { size, dur, from: kind === RING ? from : 1, delay });
  }

  flash(x, y, z, size, hex, dur = 0.22) {
    const m = this.star.next(); m.position.set(x, y, z); m.material.uniforms.c.value.setHex(hex); m.rotation.z = rand(0, 6);
    this.play(m, { size, dur, from: 0.55 });
  }

  sphere(x, y, z, size, hex, dur = 0.45) {
    const m = this.shell.next(); m.position.set(x, y, z); m.material.uniforms.c.value.setHex(hex);
    this.play(m, { size, dur, from: 0.12 });
  }

  update(dt, time, cam) {
    for (const m of this.live) {
      const u = m.userData;
      if (u.delay > 0) { u.delay -= dt; if (u.delay > 0) continue; m.visible = true; }
      u.age += dt / u.dur;
      if (u.age >= 1) { m.visible = false; this.live.delete(m); continue; }
      m.material.uniforms.p.value = u.age;
      if (m.material.uniforms.t) m.material.uniforms.t.value = time;
      m.scale.setScalar(u.size * (u.from + (1 - u.from) * (1 - Math.pow(1 - u.age, 3))));
      if (m.geometry.type === 'PlaneGeometry' && !m.material.defines?.KIND && m.material.uniforms.c2 === undefined) m.quaternion.copy(cam.quaternion);
    }
  }
}

// ---------- Şimşek ----------
const SEG = 14;
export class Bolts {
  constructor(scene, n = 12) {
    this.a = Array.from({ length: n }, () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 6), 3));
      const idx = []; for (let k = 0; k < SEG; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
      g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...ADD })); m.frustumCulled = false; m.visible = false; scene.add(m);
      return { m, life: 0, max: 1, a: new THREE.Vector3(), b: new THREE.Vector3(), w: 0.1, j: 1, next: 0, c: new THREE.Color() };
    });
    this.i = 0; this.d = new THREE.Vector3(); this.s = new THREE.Vector3(); this.q = new THREE.Vector3(); this.o = new THREE.Vector3(); this.e = new THREE.Vector3();
  }

  fire(ax, ay, az, bx, by, bz, hex, { life = 0.22, w = 0.16, j = 0.9 } = {}) {
    const b = this.a[this.i = (this.i + 1) % this.a.length];
    b.a.set(ax, ay, az); b.b.set(bx, by, bz); b.life = b.max = life; b.w = w; b.j = j; b.next = 0; b.c.setHex(hex); b.m.visible = true;
  }

  update(dt, cam) {
    for (const b of this.a) {
      if (b.life <= 0) { b.m.visible = false; continue; }
      b.life -= dt; b.next -= dt;
      const f = Math.max(0, b.life / b.max);
      b.m.material.color.copy(b.c).multiplyScalar(5 * f);
      if (b.next > 0) continue;
      b.next = 0.045;
      const { d, s, q, o, e } = this, P = b.m.geometry.attributes.position;
      d.subVectors(b.b, b.a); e.copy(cam.position).sub(b.a); s.crossVectors(d, e).normalize(); o.crossVectors(d, s).normalize();
      let w1 = 0, w2 = 0;
      for (let k = 0; k <= SEG; k++) {
        const u = k / SEG, env = Math.sin(u * Math.PI) * b.j;
        w1 = w1 * 0.5 + rand(-1, 1); w2 = w2 * 0.5 + rand(-1, 1);
        q.copy(b.a).addScaledVector(d, u).addScaledVector(s, w1 * env).addScaledVector(o, w2 * env * 0.6);
        const w = b.w * rand(0.5, 1.2) * (0.3 + 0.7 * Math.sin(Math.min(1, u + 0.12) * Math.PI));
        P.setXYZ(k * 2, q.x + s.x * w, q.y + s.y * w, q.z + s.z * w);
        P.setXYZ(k * 2 + 1, q.x - s.x * w, q.y - s.y * w, q.z - s.z * w);
      }
      P.needsUpdate = true;
    }
  }
}

// ---------- Enerji izi: zamanla sönen, kenarları yumuşak şerit ----------
const TN = 40;
export class Trail {
  constructor(scene, width) {
    this.w = width; this.pts = [];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 9), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TN * 9), 3));
    const idx = []; for (let k = 0; k < TN - 1; k++) for (const s of [0, 1]) { const a = k * 3 + s; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    g.setIndex(idx);
    this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...ADD, vertexColors: true })); this.m.frustumCulled = false; scene.add(this.m);
  }

  clear() { this.pts.length = 0; this.m.visible = false; }

  update(x, y, z, dt, col, power, live, dur = 0.42) {
    const p = this.pts;
    for (const q of p) q.a += dt / dur;
    while (p.length && p.at(-1).a > 1) p.pop();
    if (live) {
      // Baş nokta hep topaçta; aralık açılınca yeni düğüm eklenir
      if (p.length < 2 || Math.hypot(p[1].x - x, p[1].z - z, p[1].y - y) > 0.45) p.unshift({ x, y, z, a: 0, k: power });
      else Object.assign(p[0], { x, y, z, a: 0, k: power });
      if (p.length > TN) p.pop();
    }
    this.m.visible = p.length > 1;
    if (!this.m.visible) return;
    const P = this.m.geometry.attributes.position, C = this.m.geometry.attributes.color, L = p.length - 1;
    let nx = 0, nz = 1;
    for (let k = 0; k < TN; k++) {
      const i = Math.min(k, L), a = p[i], b = p[Math.max(0, i - 1)], c = p[Math.min(L, i + 1)];
      const dx = b.x - c.x, dz = b.z - c.z, l = Math.hypot(dx, dz);
      if (l > 0.05) { nx = -dz / l; nz = dx / l; }
      const f = Math.max(0, 1 - a.a), w = this.w * (0.25 + 0.75 * f), v = k > L ? 0 : f * f * a.k, o = k * 3;
      P.setXYZ(o, a.x + nx * w, a.y, a.z + nz * w); P.setXYZ(o + 1, a.x, a.y + 0.06, a.z); P.setXYZ(o + 2, a.x - nx * w, a.y, a.z - nz * w);
      C.setXYZ(o, 0, 0, 0); C.setXYZ(o + 2, 0, 0, 0);
      const h = v * f * 0.5;
      C.setXYZ(o + 1, col.r * v * 1.7 + h, col.g * v * 1.7 + h, col.b * v * 1.7 + h);
    }
    P.needsUpdate = C.needsUpdate = true;
  }
}

// ---------- Hortum ----------
export function tornado(c1 = 0x18e07a, c2 = 0xeaffd8) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const h = 9 - i * 1.2, pts = [];
    for (let k = 0; k <= 16; k++) { const u = k / 16; pts.push(new THREE.Vector2(0.9 - i * 0.2 + Math.pow(u, 1.5) * (4.6 - i * 1.1), u * h)); }
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), new THREE.ShaderMaterial({
      ...ADD, uniforms: { t: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Color(i === 1 ? c2 : c1) } },
      vertexShader: 'varying vec2 u;uniform float t;void main(){u=uv;vec3 p=position;p.x+=sin(t*5.+p.y*.7)*.12*p.y;p.z+=cos(t*4.3+p.y*.6)*.12*p.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: `varying vec2 u;uniform float t,k;uniform vec3 c;${NOISE}
      void main(){float x=u.x*8.;float s=ns(vec2(mod(x+t*${(5 + i * 2).toFixed(1)}+u.y*5.,8.)*2.,u.y*9.-t*2.));float b=smoothstep(.4,.9,s);float v=b*smoothstep(0.,.08,u.y)*pow(clamp(1.-u.y,0.,1.),.55)*1.25*k;gl_FragColor=vec4(c*v,v);}`,
    }));
    m.frustumCulled = false; g.add(m);
  }
  return g;
}

// ---------- Ekran darbesi: radyal bulanıklık, renk ayrışması, hız çizgileri ----------
export const ImpactShader = {
  uniforms: { tDiffuse: { value: null }, ctr: { value: new THREE.Vector2(0.5, 0.5) }, blur: { value: 0 }, lines: { value: 0 }, dark: { value: 0 }, t: { value: 0 }, asp: { value: 1.7 }, tint: { value: new THREE.Color() }, flash: { value: 0 }, grade: { value: 0 }, gcol: { value: new THREE.Color() } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec2 ctr;uniform float blur,lines,dark,t,asp,flash,grade;uniform vec3 tint,gcol;${NOISE}
  void main(){vec2 d=u-ctr;vec3 c;
  if(blur>.002){c=vec3(0.);float j=h21(gl_FragCoord.xy)*.8;for(int i=0;i<8;i++){float s=blur*(float(i)+j)/8.;c.r+=texture2D(tDiffuse,u-d*s*1.12).r;c.g+=texture2D(tDiffuse,u-d*s).g;c.b+=texture2D(tDiffuse,u-d*s*.88).b;}c/=8.;}
  else c=texture2D(tDiffuse,u).rgb;
  vec2 q=vec2(d.x*asp,d.y);float r=length(q);
  if(dark>.002)c*=1.-dark*.72*smoothstep(.12,.75,r);
  // Ultimate sırasında sahne o topacın rengine bürünür
  if(grade>.002){float l=dot(c,vec3(.3,.55,.15));c=mix(c,l*(gcol*1.5+.12),grade*smoothstep(.06,.6,r));}
  if(lines>.002){float a=atan(q.y,q.x)*28.;float n=ns(vec2(a,floor(t*24.)*7.));float m=smoothstep(.72,.95,n)*smoothstep(.3,.95,r);c+=mix(vec3(1.),tint,.6)*m*lines*.5;}
  c+=tint*flash*.4*exp(-r*3.);
  gl_FragColor=vec4(clamp(c,0.,40.),1.);}`,
};

// Ay ve benzeri gökyüzü nesneleri: kameraya bakan hilal
export function moon() {
  return new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    ...ADD, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float k,t;${NOISE}void main(){float r=length(u);float m=smoothstep(.62,.6,r)*smoothstep(.5,.54,length(u-vec2(.2,.1)));float n=fbm(u*5.);vec3 c=mix(vec3(.85,.7,1.),vec3(1.),n)*m*(.75+.5*n)*1.5+vec3(.5,.22,1.)*exp(-abs(r-.58)*7.)*.5*smoothstep(1.,.7,r);gl_FragColor=vec4(c*k,1.);}`,
  }));
}
