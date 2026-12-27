// Her temanın çevresi: zemin, gökyüzü, dekor ve hava. İlk kullanımda kurulur.
import * as THREE from 'three';
import { NOISE, ADD } from './fx.js';

const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
const PASS = 'varying vec3 w;varying vec3 o;void main(){o=position;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
const shader = (body, bg, o = {}) => new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, bg: { value: new THREE.Color(bg) } }, vertexShader: PASS, fragmentShader: `varying vec3 w;varying vec3 o;uniform float t;uniform vec3 bg;${NOISE}void main(){${body}}`, ...o });
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();

function scatter(geo, mat, n, fn) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  for (let i = 0; i < n; i++) { const [x, y, z, rx, ry, rz, sx, sy, sz] = fn(i); P.set(x, y, z); E.set(rx, ry, rz); S.set(sx, sy, sz); m.setMatrixAt(i, M.compose(P, Q.setFromEuler(E), S)); }
  m.frustumCulled = false; return m;
}
const ground = (mat, r = 90) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 64).rotateX(-Math.PI / 2), mat); m.position.y = -1.6; return m; };
const sky = (body, bg) => { const m = new THREE.Mesh(new THREE.SphereGeometry(160, 32, 20), shader(`vec3 d=normalize(o);${body}`, bg, { side: THREE.BackSide, depthWrite: false })); m.renderOrder = -10; m.frustumCulled = false; return m; };
// Uzaklaştıkça arka plana karışma
const FADE = 'c=mix(c,bg,smoothstep(38.,85.,length(w.xz)));gl_FragColor=vec4(c,1.);';

function salon(g, T) {
  const line = std(T.line, { roughness: 0.5 });
  const floor = ground(std(0x141b22, { roughness: 0.55, metalness: 0.4 }), 60); floor.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.RingGeometry(22.4, 23, 96).rotateX(-Math.PI / 2), line); ring.position.y = -1.58;
  g.add(floor, ring);
  const N = 800, crowd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.42, 0.7, 3, 8), std(0xffffff, { roughness: 0.9 }), N);
  const seats = [], c = new THREE.Color(), pal = [0x2b3b46, 0x35505c, 0x453a4a, 0x59402f, 0x6b2d22, 0x1f5c5a, 0x8a7325];
  for (let i = 0; i < N; i++) {
    const row = i % 5, a = (Math.floor(i / 5) / (N / 5)) * TAU + row * 0.02 + Math.random() * 0.02, r = 26 + row * 2.1;
    seats.push([Math.cos(a) * r, -0.3 + row * 1.35, Math.sin(a) * r, Math.random() * TAU]);
    crowd.setColorAt(i, c.setHex(pal[Math.floor(Math.random() * pal.length)]));
  }
  crowd.frustumCulled = false;
  for (let k = 0; k < 5; k++) {
    const step = new THREE.Mesh(new THREE.CylinderGeometry(25 + k * 2.1, 25 + k * 2.1, 1.35, 72, 1, true), std(0x10171d, { side: THREE.BackSide }));
    step.position.y = -1.6 + k * 1.35 + 0.3;
    const top = new THREE.Mesh(new THREE.RingGeometry(25 + k * 2.1, 27.1 + k * 2.1, 72).rotateX(-Math.PI / 2), std(0x18222a));
    top.position.y = step.position.y + 0.67; g.add(step, top);
  }
  g.add(crowd);
  return (time, hype) => {
    for (let i = 0; i < N; i++) {
      const [x, y, z, p] = seats[i];
      M.makeTranslation(x, y + Math.abs(Math.sin(time * (2 + hype * 5) + p)) * (0.08 + hype * 0.7), z); crowd.setMatrixAt(i, M);
    }
    crowd.instanceMatrix.needsUpdate = true;
  };
}

function volkan(g, T) {
  // Akan lav gölü: koyu kabuklar arasında parlayan damarlar
  g.add(ground(shader(`vec2 p=w.xz*.13;vec2 q=p+vec2(t*.05,-t*.03)+fbm(p*1.6+t*.06)*1.1;float n=fbm(q*2.2),m=abs(fbm(q*3.1+5.)-.5);
    float crust=smoothstep(.44,.6,n);float vein=smoothstep(.09,0.,m);vec3 c=mix(vec3(1.5,.3,.02),vec3(.09,.03,.025),crust);c+=vec3(1.9,.75,.12)*vein*(1.-crust*.55)*(.8+.2*sin(t*2.+n*20.));
    float r=length(w.xz);c*=mix(.8,.4,smoothstep(26.,16.,r));${FADE}`, T.bg)));
  const rock = std(0x2a2023, { flatShading: true, roughness: 0.95 });
  g.add(scatter(new THREE.DodecahedronGeometry(1, 0), rock, 90, (i) => { const a = i / 90 * TAU + rnd(-0.05, 0.05), r = rnd(25, 54), s = rnd(0.7, 2.6); return [Math.cos(a) * r, -1.6, Math.sin(a) * r, rnd(0, 6), rnd(0, 6), 0, s, s * rnd(0.6, 1.2), s]; }));
  g.add(scatter(new THREE.CylinderGeometry(0.75, 1, 1, 6).translate(0, 0.5, 0), rock, 70, (i) => { const a = (i % 7) / 7 * TAU + Math.floor(i / 7) * 0.035 + rnd(-0.05, 0.05), r = rnd(29, 36); return [Math.cos(a) * r, -2, Math.sin(a) * r, 0, rnd(0, 6), 0, 1.3, rnd(2, 9), 1.3]; }));
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(9, 44, 34, 9, 4, true), shader(`float h=(o.y+17.)/34.;float a=atan(o.z,o.x);float n=fbm(vec2(a*5.,h*4.));vec3 c=mix(vec3(.05,.02,.02),vec3(.15,.05,.035),n);
    float f=smoothstep(.1,0.,abs(sin(a*2.5+n*2.4)))*smoothstep(.15,1.,h);c+=vec3(1.9,.45,.05)*f*(.7+.3*sin(t*1.7-h*14.));c+=vec3(1.4,.35,.04)*smoothstep(.86,1.,h);gl_FragColor=vec4(mix(bg,c,.35+.65*h),1.);`, T.bg, { side: THREE.DoubleSide }));
  cone.position.set(-24, 10, -92); g.add(cone);
  g.add(sky('float n=fbm(vec2(atan(d.z,d.x)*2.5,d.y*5.-t*.03));vec3 c=mix(vec3(.55,.1,.02),bg*.7,smoothstep(-.05,.5,d.y));c+=vec3(.5,.1,.02)*smoothstep(.5,.85,n)*smoothstep(.75,.0,d.y);gl_FragColor=vec4(c,1.);', T.bg));
}

function buzul(g, T) {
  g.add(ground(shader(`vec2 p=w.xz*.16;float n=fbm(p*1.3),k=abs(fbm(p*2.2+3.)-.5);vec3 c=mix(vec3(.03,.13,.25),vec3(.17,.4,.56),smoothstep(.3,.75,n));c+=vec3(.45,.8,1.)*smoothstep(.025,0.,k)*.55;c+=vec3(.6,.75,.85)*smoothstep(.6,.8,fbm(p*3.+9.))*.25;${FADE}`, T.bg)));
  const ice = new THREE.MeshPhysicalMaterial({ color: 0x8fd4f5, emissive: 0x1c6fb8, emissiveIntensity: 0.4, roughness: 0.12, clearcoat: 1, flatShading: true });
  const crystal = new THREE.CylinderGeometry(0.02, 0.6, 1, 5).translate(0, 0.5, 0);
  g.add(scatter(crystal, ice, 150, (i) => { const c = Math.floor(i / 6), a = c / 25 * TAU + rnd(-0.07, 0.07), r = 27 + (c % 3) * 5 + rnd(-1.6, 1.6), t = rnd(0.1, 0.5), b = rnd(0, 6); return [Math.cos(a) * r, -1.9, Math.sin(a) * r, Math.sin(b) * t, b, Math.cos(b) * t, rnd(1.4, 3), rnd(3, 11), rnd(1.4, 3)]; }));
  const snow = std(0xc4e2f2, { roughness: 1 });
  g.add(scatter(new THREE.IcosahedronGeometry(1, 2), snow, 46, () => { const a = rnd(0, TAU), r = rnd(22, 48), s = rnd(1.4, 4); return [Math.cos(a) * r, -1.9, Math.sin(a) * r, 0, 0, 0, s, s * 0.35, s]; }));
  // Kutup ışıkları
  g.add(sky(`float a=atan(d.z,d.x);float w1=fbm(vec2(a*2.+t*.05,t*.04));float y=d.y-.16-w1*.28;float b=exp(-max(y,0.)*7.)*smoothstep(-.03,.02,y);float s=.55+.45*ns(vec2(a*26.+w1*9.,t*.5));
    vec3 c=mix(vec3(.05,.16,.3),vec3(.01,.03,.08),smoothstep(-.05,.6,d.y));c+=mix(vec3(.1,1.,.6),vec3(.5,.25,1.),clamp(y*3.5,0.,1.))*b*s*.85;c+=step(.9975,h21(floor(vec2(a*110.,d.y*150.))))*smoothstep(.1,.4,d.y);gl_FragColor=vec4(c,1.);`, T.bg));
}

function neon(g, T) {
  // Islak çatı ve aşağıdaki şehir
  g.add(ground(shader(`float r=length(w.xz);vec3 c;vec2 q=w.xz;if(r<27.){float n=fbm(q*.35);vec2 e=abs(fract(q/4.5)-.5);c=mix(vec3(.018,.016,.035),vec3(.045,.04,.075),n);c*=1.-.5*smoothstep(.485,.5,max(e.x,e.y));
    float p=smoothstep(.52,.62,n);float a=atan(q.y,q.x);c+=p*(vec3(1.,.1,.6)*pow(.5+.5*sin(a*2.+n*3.),3.)+vec3(.05,.6,1.)*pow(.5+.5*cos(a*2.-n*3.),3.))*.3;
    float rp=sin(length(fract(q*.45)-.5)*36.-t*9.)*.5+.5;c+=p*rp*.03;c+=vec3(1.,.15,.65)*smoothstep(.22,.05,abs(r-26.3))*1.7;}
    else{vec2 s=abs(fract(q/9.)-.5);float road=smoothstep(.42,.46,max(s.x,s.y));float car=step(.8,h21(floor(vec2(q.x*.5+t*5.,q.y/9.))));c=vec3(.012,.01,.03)+road*(vec3(.07,.05,.14)+car*vec3(1.,.55,.2)*.8);}${FADE}`, T.bg)));
  const tower = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, bg: { value: new THREE.Color(T.bg) } },
    vertexShader: 'varying vec3 n,w;varying float s;void main(){n=normal;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);w=p.xyz;s=fract(instanceMatrix[3].x*.731+instanceMatrix[3].z*.317);gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 n,w;varying float s;uniform float t;uniform vec3 bg;${NOISE}void main(){vec3 c=vec3(.02,.018,.045);if(abs(n.y)<.5){vec2 q=vec2(abs(n.x)>.5?w.z:w.x,w.y)*vec2(1.1,.85);vec2 i=floor(q),f=fract(q);float on=step(.56,h21(i+floor(s*90.)));float win=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.75);
      vec3 col=s<.35?vec3(1.,.72,.35):s<.65?vec3(.2,.8,1.):vec3(1.,.25,.7);c+=col*on*win*(.35+.65*h21(i+3.))*1.05;}else c+=vec3(.03);float d=length(w.xz);gl_FragColor=vec4(mix(c,bg,smoothstep(45.,110.,d)*.75),1.);}`,
  });
  const b = scatter(tower, mat, 120, (i) => { const a = i / 120 * TAU + rnd(-0.03, 0.03), r = 35 + (i % 4) * 11 + rnd(-2, 2); return [Math.cos(a) * r, -30, Math.sin(a) * r, 0, 0, 0, rnd(4, 8), 30 + rnd(-4, 9) + (i % 4) * 5, rnd(4, 8)]; });
  g.add(b);
  // Parlayan tabelalar
  [[0xff2fb0, -28, 5, -24], [0x18d8ff, 27, 6, -26], [0xffe03a, 0, 7, -34], [0x7a5cff, -36, 6, 4], [0xff5a3a, 36, 5, 2]].forEach(([c, x, y, z], k) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), shader(`vec2 u=o.xy/vec2(4.5,2.);float e=smoothstep(.9,.94,max(abs(u.x),abs(u.y)))*step(max(abs(u.x),abs(u.y)),.99);float r=length(u*vec2(2.2,1.)-vec2(-1.1,0.));float ic=smoothstep(.08,.02,abs(r-.55))+smoothstep(.2,.1,r);float ba=step(-.05,u.x)*step(u.x,.8)*(step(abs(u.y-.35),.12)+step(abs(u.y+.1),.08)*step(u.x,.55)+step(abs(u.y+.45),.08)*step(u.x,.68));
      float fl=.85+.15*step(.08,fract(t*.7+${k}.*.37));vec3 c=vec3(${new THREE.Color(c).toArray().map((v) => v.toFixed(3)).join(',')});gl_FragColor=vec4(c*(e+ic+ba)*1.7*fl+c*.07,1.);`, T.bg, { side: THREE.DoubleSide }));
    s.position.set(x, y, z); s.lookAt(0, y, 0); g.add(s);
  });
  g.add(sky('float a=atan(d.z,d.x);float n=fbm(vec2(a*2.+t*.02,d.y*4.));vec3 c=mix(vec3(.3,.05,.32),vec3(.02,.012,.07),smoothstep(-.05,.45,d.y));c+=vec3(.16,.04,.2)*n*smoothstep(.6,.1,d.y);gl_FragColor=vec4(c,1.);', T.bg));
}

function tapinak(g, T) {
  // Taş avlu, dışı çimen
  g.add(ground(shader(`float r=length(w.xz);vec2 q=w.xz;float n=fbm(q*.4);vec3 c;if(r<24.){float k=floor((r-15.)/2.2),a=atan(q.y,q.x)/6.2832*(26.+k*4.)+k*.5;vec2 e=abs(vec2(fract(a),fract((r-15.)/2.2))-.5);float h=h21(vec2(floor(a),k));c=mix(vec3(.24,.22,.22),vec3(.42,.37,.34),h*.6+n*.4);c*=1.-.55*smoothstep(.44,.49,max(e.x,e.y));}
    else{c=mix(vec3(.1,.2,.08),vec3(.27,.34,.13),n);c+=vec3(.75,.38,.48)*smoothstep(.6,.72,fbm(q*1.1+4.))*.55;}c*=vec3(1.05,.88,.84);c+=smoothstep(.985,1.,h21(floor(q*5.)))*vec3(.8,.4,.52)*.7;${FADE}`, T.bg)));
  const red = std(0xc22d1c, { roughness: 0.5 }), dark = std(0x241a1c), wood = std(0x4a3026);
  for (let k = 0; k < 3; k++) {
    const t = new THREE.Group(), a = [-Math.PI / 2, 0.62, Math.PI - 0.62][k];
    for (const x of [-3.6, 3.6]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 9, 12), red); p.position.set(x, 3, 0); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.9, 12), dark); f.position.set(x, -1.1, 0); t.add(p, f); }
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(9, 0.55, 0.6), red); b1.position.y = 5.4;
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.7, 0.95), red); b2.position.y = 7.5;
    const b3 = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.4, 1.25), dark); b3.position.y = 8.05;
    const b4 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.5, 0.4), dark); b4.position.y = 6.45;
    t.add(b1, b2, b3, b4); t.position.set(Math.cos(a) * 28, 0, Math.sin(a) * 28); t.rotation.y = Math.PI / 2 - a; g.add(t);
  }
  const trees = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * TAU + 0.12, r = i % 2 ? rnd(29, 33) : rnd(37, 46); return [Math.cos(a) * r, Math.sin(a) * r, rnd(0.85, 1.35)]; });
  g.add(scatter(new THREE.CylinderGeometry(0.3, 0.6, 5, 7).translate(0, 2.5, 0), wood, 22, (i) => [trees[i][0], -1.7, trees[i][1], rnd(-0.1, 0.1), rnd(0, 6), rnd(-0.1, 0.1), trees[i][2], trees[i][2], trees[i][2]]));
  for (const [col, off] of [[0xf38fb2, 0], [0xffc0d6, 1]]) g.add(scatter(new THREE.IcosahedronGeometry(1, 1), std(col, { flatShading: true, emissive: col, emissiveIntensity: 0.1 }), 77, (i) => { const [x, z, s] = trees[i % 22], a = rnd(0, TAU), r = rnd(0.3, 2.2) * s, k = rnd(1.1, 2) * s; return [x + Math.cos(a) * r, 3.4 * s + rnd(-0.6, 1.5) + off * 0.6, z + Math.sin(a) * r, rnd(0, 6), rnd(0, 6), 0, k, k * 0.75, k]; }));
  // Taş fenerler
  const post = std(0x77746e, { flatShading: true }), lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb050).multiplyScalar(1.8) });
  const at = (y, sx, sy) => (i) => { const a = i / 12 * TAU + 0.26; return [Math.cos(a) * 23.6, y, Math.sin(a) * 23.6, 0, -a, 0, sx, sy, sx]; };
  g.add(scatter(new THREE.CylinderGeometry(0.3, 0.45, 1, 6), post, 12, at(-0.9, 1, 1.5)), scatter(new THREE.BoxGeometry(0.7, 0.7, 0.7), lamp, 12, at(0.2, 1, 1)), scatter(new THREE.ConeGeometry(0.95, 0.6, 4), post, 12, at(0.85, 1, 1)));
  g.add(sky(`vec3 c=mix(vec3(1.,.55,.36),vec3(.42,.3,.55),smoothstep(-.02,.35,d.y));c=mix(c,vec3(.16,.16,.38),smoothstep(.3,.9,d.y));float s=distance(d,normalize(vec3(-.35,.13,-1.)));c+=vec3(1.4,.8,.4)*smoothstep(.1,.085,s)+vec3(.8,.35,.15)*exp(-s*5.)*.6;
    float cl=fbm(vec2(atan(d.z,d.x)*3.+t*.01,d.y*13.));c=mix(c,vec3(1.,.68,.6),smoothstep(.52,.8,cl)*.5*smoothstep(.7,.05,d.y));float m=.07+.09*ns(vec2(atan(d.z,d.x)*4.,1.))+.03*ns(vec2(atan(d.z,d.x)*13.,2.));c=mix(vec3(.35,.24,.36),c,smoothstep(m-.004,m+.004,d.y));gl_FragColor=vec4(c*.8,1.);`, T.bg));
}

function uzay(g, T) {
  // Saydam enerji güvertesi: altından gezegen ve yıldızlar görünür
  const deck = ground(shader(`float r=length(w.xz);vec2 q=w.xz/2.4;q.x+=step(1.,mod(floor(q.y/.866),2.))*.5;vec2 f=abs(vec2(fract(q.x),fract(q.y/.866))-.5);float l=smoothstep(.45,.5,max(f.x,f.y));float p=smoothstep(1.6,0.,abs(r-16.-mod(t*7.,16.)));
    vec3 c=vec3(.35,.25,.9)*(l*.35+l*p*1.3)+vec3(.5,.4,1.)*(smoothstep(.2,.05,abs(r-27.))*1.6+smoothstep(.1,.02,abs(r-20.)))+vec3(.02,.02,.06);gl_FragColor=vec4(c,step(r,27.2)*(.42+l*.3));`, T.bg, { transparent: true, depthWrite: false }), 28);
  g.add(deck);
  const metal = std(0x8f97b0, { metalness: 0.7, roughness: 0.4 }), dark = std(0x2b3048, { metalness: 0.6, roughness: 0.5 }), lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8a6bff).multiplyScalar(2.2) });
  const at = (r, y, s) => (i) => { const a = i / 6 * TAU + Math.PI / 6; return [Math.cos(a) * r, y, Math.sin(a) * r, 0, -a, 0, ...s]; };
  g.add(scatter(new THREE.BoxGeometry(1, 1, 1), metal, 6, at(23.5, -1.4, [10, 0.7, 1.5])), scatter(new THREE.BoxGeometry(1, 1, 1), dark, 6, at(27.5, 1, [2.4, 5.4, 4.2])), scatter(new THREE.BoxGeometry(1, 1, 1), lamp, 6, at(26.2, 1.4, [0.15, 3.4, 0.5])), scatter(new THREE.BoxGeometry(1, 1, 1), std(0x27408f, { metalness: 0.5, roughness: 0.3, emissive: 0x14277a, emissiveIntensity: 0.6 }), 6, at(37, 1, [15, 0.15, 5])));
  const torus = new THREE.Mesh(new THREE.TorusGeometry(27.5, 0.55, 10, 96).rotateX(Math.PI / 2), metal); torus.position.y = -1.6; g.add(torus);
  const planet = new THREE.Mesh(new THREE.SphereGeometry(34, 48, 32), shader(`vec3 n=normalize(o);float b=fbm(vec2(n.y*7.+fbm(vec2(atan(n.z,n.x)*3.+t*.02,n.y*5.))*1.6,2.));vec3 c=mix(vec3(.45,.16,.4),vec3(1.,.62,.42),b);c=mix(c,vec3(.25,.2,.62),smoothstep(.55,.8,fbm(vec2(n.y*11.,7.))));float l=clamp(dot(n,normalize(vec3(-.6,.7,.45))),0.,1.);gl_FragColor=vec4(c*(.05+l*1.05),1.);`, T.bg));
  planet.position.set(46, -14, -92); planet.rotation.z = 0.35; g.add(planet);
  const halo = new THREE.Mesh(new THREE.RingGeometry(42, 64, 96), shader('float r=length(o.xy);float b=ns(vec2(r*1.3,1.))*.7+ns(vec2(r*4.,3.))*.3;float v=smoothstep(42.,45.,r)*smoothstep(64.,58.,r)*b;gl_FragColor=vec4(vec3(.85,.65,.75)*v,v*.85);', T.bg, { side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  halo.position.copy(planet.position); halo.rotation.set(-1.25, 0.3, 0); g.add(halo);
  const rocks = scatter(new THREE.DodecahedronGeometry(1, 1), std(0x5b5566, { flatShading: true }), 80, () => { const a = rnd(0, TAU), r = rnd(46, 90), s = rnd(0.4, 2.6); return [Math.cos(a) * r, rnd(-26, 12), Math.sin(a) * r, rnd(0, 6), rnd(0, 6), 0, s, s * rnd(0.6, 1), s * rnd(0.6, 1.2)]; });
  g.add(rocks);
  g.add(sky(`float a=atan(d.z,d.x);vec2 q=vec2(a*70.,d.y*120.);vec2 i=floor(q);float h=h21(i);float s=step(.965,h)*smoothstep(.35,.0,length(fract(q)-.5))*(.6+.4*sin(t*3.+h*900.));float n=fbm(vec2(a*1.6,d.y*2.5)+3.),m=fbm(vec2(a*2.4+5.,d.y*4.));
    vec3 c=vec3(.008,.008,.028)+vec3(.32,.08,.5)*smoothstep(.45,.85,n)*.75+vec3(.03,.28,.5)*smoothstep(.5,.85,m)*.6+vec3(1.)*s*1.4;gl_FragColor=vec4(c,1.);`, T.bg));
  return (time) => { rocks.rotation.y = time * 0.008; };
}

const BUILD = { salon, volkan, buzul, neon, tapinak, uzay };

// Hava durumu tamamen ekran kartında canlanır: kor, kar, yağmur, taçyaprağı, toz
function weather(A) {
  const g = new THREE.BufferGeometry(), n = A.n, pos = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos.set([rnd(-34, 34), rnd(0, A.h), rnd(-34, 34)], i * 3); s[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    ...ADD, uniforms: { t: { value: 0 }, h: { value: 700 }, c: { value: new THREE.Color(A.c) }, c2: { value: new THREE.Color(A.c2) } },
    vertexShader: `attribute float s;varying float v;varying float f;uniform float t,h;void main(){v=s;vec3 p=position;p.y=mod(p.y+t*${A.vy.toFixed(2)}*(.6+.8*s),${A.h.toFixed(1)});f=smoothstep(0.,1.5,p.y)*smoothstep(${A.h.toFixed(1)},${(A.h * 0.7).toFixed(1)},p.y);p.y-=1.4;float a=t*(.5+s)+s*40.;p.x+=sin(a)*${A.sway.toFixed(2)};p.z+=cos(a*.8)*${A.sway.toFixed(2)};vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=max(1.5,${A.size.toFixed(2)}*(.6+.9*s)*h*${A.streak ? '5.' : '1.'}/-m.z);}`,
    fragmentShader: `varying float v,f;uniform vec3 c,c2;void main(){vec2 q=gl_PointCoord-.5;${A.streak ? 'float a=smoothstep(.05,0.,abs(q.x))*smoothstep(.5,.1,abs(q.y))*.6;' : 'float d=length(q)*2.;float a=smoothstep(1.,.25,d);'}a*=f;if(a<.01)discard;gl_FragColor=vec4(mix(c,c2,step(.6,v))*a*${A.k.toFixed(2)},a);}`,
  }));
  m.frustumCulled = false; return m;
}

export function buildEnv(T) {
  const group = new THREE.Group(), tick = BUILD[T.id](group, T);
  const air = T.air && weather(T.air); if (air) group.add(air);
  const timed = []; group.traverse((o) => { if (o.material?.uniforms?.t) timed.push(o.material.uniforms.t); });
  return { group, update(time, hype, px) { for (const u of timed) u.value = time; if (air) air.material.uniforms.h.value = px; if (tick) tick(time, hype); } };
}
