// Small lives that are only for show: a cat or two, and boats that ride the water. Every player sees their own; nothing here is sent, picked up or saved.
import * as THREE from 'three';
import { Geo, M, tint } from './geo.js';
import { route } from './walk.js';
import { SIZE } from './rooms.js';
import { clamp, edges, inside, storeys, roofRise } from './world.js';
const FUR = [[0xc9803c, 0xf0dcc0], [0x3b3a3f, 0xd9d5cc], [0x9a938a, 0xe8e2d6], [0xefe6d8, 0xd08a4a]];

function cat(g, i) { // body with head, four legs, tail
  const [a, b] = FUR[i % FUR.length], P = [], done = () => { const m = new THREE.Mesh(); g.to(m); P.push(m.geometry); g.reset(); }; g.reset(); g.mat = M.plain;
  g.rock(0, 0.125, 0.045, 0.043, 0.047, 0.07, a, 0.85, 0.06); g.rock(0, 0.127, -0.045, 0.046, 0.048, 0.066, a, 0.85, 0.06); g.rock(0, 0.106, 0.02, 0.034, 0.034, 0.085, b, 0.9, 0.05); g.rock(0, 0.178, 0.118, 0.041, 0.036, 0.036, a, 1, 0.03); g.rock(0, 0.167, 0.147, 0.018, 0.013, 0.013, b, 1, 0); g.rock(0, 0.174, 0.159, 0.005, 0.004, 0.004, 0xc47a72, 1, 0);
  for (const q of [-1, 1]) { g.lathe(q * 0.024, 0.202, 0.112, [[0.015, 0], [0.012, 0.016], [0, 0.034]], a, 5); g.rock(q * 0.017, 0.184, 0.148, 0.006, 0.007, 0.004, 0x9fb04a, 1, 0); } done();
  for (let k = 0; k < 4; k++) { g.mat = M.plain; g.box(0, -0.1, 0, 0.022, 0.105, 0.026, a, { b: 0.008, soft: 0.4 }); g.rock(0, -0.092, 0.006, 0.014, 0.01, 0.018, b, 1, 0); done(); } g.mat = M.plain; for (let k = 0; k < 7; k++) g.rock(0, k * 0.022, -0.012 - 0.03 * Math.sin(k * 0.42), 0.012, 0.018, 0.012, k > 5 ? b : a, 1, 0); done();
  return { P, hip: [[0, 0, 0], [-0.025, 0.1, 0.07], [0.025, 0.1, 0.07], [-0.027, 0.1, -0.07], [0.027, 0.1, -0.07], [0, 0.14, -0.1]] };
}

const QUAD = new THREE.BufferGeometry(); QUAD.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); QUAD.setIndex([0, 1, 2, 0, 2, 3]);
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Matrix4(), B = new THREE.Matrix4();
export class Folk {
  constructor(st) { this.st = st; this.list = []; this.boats = []; this.on = true; this.shade = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { sun: st.u.uSunD, k: { value: 0 }, at: { value: new THREE.Vector4() } },
      // one soft shape lying along the ground, away from the sun
      vertexShader: 'uniform vec3 sun;uniform vec4 at;varying vec2 p;varying float len;void main(){vec2 d=-normalize(sun.xz+1e-4);len=at.w*min(2.6,length(sun.xz)/max(.2,sun.y));p=vec2(position.x*at.w*.42,mix(-.22*at.w,len+.1,position.y));vec2 w=at.xz+d*p.y+vec2(-d.y,d.x)*p.x;gl_Position=projectionMatrix*viewMatrix*vec4(w.x,at.y+.012,w.y,1.);}',
      fragmentShader: 'uniform float k;uniform vec4 at;varying vec2 p;varying float len;void main(){float t=clamp(p.y/len,0.,1.),h=at.w,r=t<.62?mix(.175,.10,t/.62):t<.8?mix(.135,.05,smoothstep(.70,.8,t)):.088*sqrt(max(0.,1.-pow((t-.89)/.11,2.)));float s=.012+.05*t*len;float e=t<=0.||t>=1.?length(vec2(p.x,p.y-clamp(p.y,0.,len)))-r*h:abs(p.x)-r*h;float f=smoothstep(s,-s,e)*(1.-.35*t);float c=exp(-dot(p,p)/(h*h*.035))*.55;f=max(f,c);gl_FragColor=vec4(mix(vec3(1.),vec3(.42,.47,.58),k*f),1.);}' }); }
  born(i) {
    const st = this.st; let s = 12 + i * 31; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let k = 0; k < 5; k++) R(); const { P, hip } = cat(st.geo, i), root = new THREE.Group(), body = new THREE.Group(), shade = this.shade.clone(); shade.uniforms.sun = st.u.uSunD; shade.uniforms.k = { value: 0 }; root.add(body); const parts = [];
    P.forEach((geo, n) => { const m = new THREE.Mesh(geo, st.mats.base); m.position.set(...hip[n]); m.receiveShadow = true; m.layers.enable(2); m.customDepthMaterial = st.mats.solidD; body.add(m); parts.push(m); }); const f = new THREE.Mesh(QUAD, shade); f.renderOrder = 3; f.frustumCulled = false; root.add(f); root.visible = false; st.s.add(root);
    return { i, root, body, parts, shade, x: 0, z: 0, a: R() * 6, out: false, rest: R() * 3, path: null, s: 0, step: 0, sit: 0, gait: 0, R };
  }
  each(f, by) { for (const e of this.list) if (e.root.visible && by(e.x, e.z)) for (const m of e.parts) f(m); }
  // Places worth a visit: doorsteps, stalls, the well
  plan() {
    const st = this.st, w = st.w, D = [], G = []; for (const e of st.doors) if (!e.d.in && e.d.y < 0.3) D.push({ x: e.d.cx + Math.sin(e.d.a) * 0.75, z: e.d.cz + Math.cos(e.d.a) * 0.75, a: e.d.a, id: e.d.id });
    for (const p of w.of('p')) if (!p.h && !p.f && ['stall', 'well', 'fountain', 'sign', 'garden', 'laundry', 'cart', 'hay', 'trough', 'crates', 'barrels', 'statue', 'grave', 'bench'].includes(p.t)) { const r = SIZE[p.t][1] + 0.42, front = !['well', 'fountain', 'hay', 'statue'].includes(p.t); for (const q of front ? [Math.PI] : [0, 1.57, 3.14, 4.71]) { const a = p.a + q, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; G.push({ x, z, a: a + Math.PI }); } }
    const ok = q => q.x > 0.5 && q.z > 0.5 && q.x < 31.5 && q.z < 31.5 && !w.wet(q.x, q.z) && !w.of('b').some(b => inside(b, q.x, q.z, 0.15)); this.doors = D.filter(ok); this.spots = this.doors.concat(G.filter(ok));
    this.boats = []; for (const [k, e] of st.ents) if (k[0] === 'p' && e.at) { const p = w.o.get(k.slice(1)); if (p?.t === 'boat' && e.at.y < 0 && !p.h) this.boats.push({ e, x: p.x, z: p.z, a: p.a, n: this.boats.length }); else if (e.rock) { e.rock = 0; for (const m of [e.a, e.b]) { m.matrixAutoUpdate = true; m.updateMatrixWorld(true); } } }
    const bo = st.u.uBoat.value; for (let i = 0; i < 3; i++) { const q = this.boats[i]; bo[i].set(q?.x || 0, q?.z || 0, q?.a || 0, q ? 1 : 0); }
    this.max = this.spots.length > 2 ? Math.min(2, 1 + (this.doors.length > 3)) : 0; while (this.list.length < this.max) this.list.push(this.born(this.list.length));
  }
  busy(x, z, me) { for (const e of this.list) if (e !== me && e.out && (Math.hypot(e.x - x, e.z - z) < 0.7 || e.path && Math.hypot(e.path.t.x - x, e.path.t.z - z) < 0.6)) return true; for (const m of this.st.w.minis.values()) if (Math.hypot(m.x - x, m.z - z) < 0.75) return true; return false; }
  go(e, t) { if (!t) return; const r = route(this.st.w, { x: e.x, z: e.z, f: 0 }, { x: t.x, z: t.z, f: 0 }), l = [0]; for (let i = 1; i < r.length; i++) l.push(l[i - 1] + Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1])); e.path = { r, l, len: l.at(-1), t }; e.s = 0; }
  update(dt) {
    const st = this.st, u = st.u, w = st.w, env = st.sky.env; if (this.key !== st.builtAt && !st.live) { this.key = st.builtAt; this.plan(); } if (!this.spots) return;
    const [cloud, rain, , , wind] = st.sky.k, day = clamp((u.uDay.value - 0.22) / 0.78, 0, 1), calm = st.calm; this.shade.uniforms.k.value = clamp(st.sun.intensity / 3, 0, 1) * (1 - cloud * 0.9) * (day > 0.1 ? 1 : 0.55);
    const show = this.on && !env?.q && env?.m !== 3;
    let paths = 1; for (const e of this.list) {
      const want = e.i < this.max && show && rain < 0.4;
      if (!e.out) { if (!want || (e.rest -= dt) > 0) { e.root.visible = false; continue; } const d = this.spots[Math.floor(e.R() * this.spots.length)]; if (this.busy(d.x, d.z, e)) continue; e.out = true; e.x = d.x; e.z = d.z; e.y = undefined; e.a = d.a + e.R() - 0.5; e.path = null; e.rest = 1 + e.R() * 5; }
      const q = e.path, v = 1.25; let go = 0;
      if (q) {
        e.s = Math.min(q.len, e.s + dt * v); let i = 1; while (i < q.l.length - 1 && q.l[i] < e.s) i++; const a = q.r[i - 1], b = q.r[i], t = clamp((e.s - q.l[i - 1]) / (q.l[i] - q.l[i - 1] || 1), 0, 1); e.x = a[0] + (b[0] - a[0]) * t; e.z = a[1] + (b[1] - a[1]) * t; const dir = Math.atan2(b[0] - a[0], b[1] - a[1]), d = Math.atan2(Math.sin(dir - e.a), Math.cos(dir - e.a)); e.a += d * Math.min(1, dt * 7); go = 1; e.step += dt * v;
        if (e.s >= q.len) { e.path = null; e.to = q.t.a; e.rest = 6 + e.R() * 16; }
      } else { if (e.to !== undefined) { const d = Math.atan2(Math.sin(e.to - e.a), Math.cos(e.to - e.a)); e.a += d * Math.min(1, dt * 4); } if (!want) { e.out = false; e.rest = 3; continue; } if (!calm && (e.rest -= dt) < 0 && paths-- > 0) { const far = this.spots.filter(s => { const d = Math.hypot(s.x - e.x, s.z - e.z); return d > 1.2 && d < 7 && !this.busy(s.x, s.z, e); }), t = far[Math.floor(e.R() * far.length)]; if (t) this.go(e, t); e.rest = 4; } }
      // step round any mini in the way
      let X = e.x, Z = e.z; for (const m of st.minis.values()) { const p = m.root.position, dx = X - p.x, dz = Z - p.z, d = Math.hypot(dx, dz); if (d < 0.6 && d > 0.001) { X += dx / d * (0.6 - d); Z += dz / d * (0.6 - d); } } for (const q of this.list) if (q !== e && q.root.visible) { const dx = X - q.x, dz = Z - q.z, d = Math.hypot(dx, dz), g = 0.22; if (d < g && d > 0.001) { X += dx / d * (g - d) * 0.6; Z += dz / d * (g - d) * 0.6; } }
      const sf = w.surface(X, Z, 0), hid = !st.gm && w.fog[w.fogI(X, Z)] || sf.b && !(st.view.cut && st.view.level < storeys(sf.b)); e.y = e.y === undefined ? sf.y : e.y + (sf.y - e.y) * Math.min(1, dt * 12); e.root.visible = !hid; if (hid) continue;
      const ph = e.step / 0.11 * Math.PI / 2, T = u.uT.value + e.i * 7; e.root.position.set(X, e.y, Z); e.root.rotation.y = e.a; e.gait = (e.gait || 0) + (go - (e.gait || 0)) * Math.min(1, dt * 8); const k = e.gait; { const d = u.uSunD.value, h = Math.hypot(d.x, d.z) || 1; let sun = 1; for (let q = 0.5; q < 9 && sun; q += 0.5) if (w.of('b').some(b => q * d.y / h + e.y < b.h + roofRise(b) * 0.6 && inside(b, X + d.x / h * q, Z + d.z / h * q))) sun = 0; const c = e.shade.uniforms.k; c.value += (this.shade.uniforms.k.value * (0.25 + 0.75 * sun) - c.value) * (e.sunny ? Math.min(1, dt * 6) : 1); e.sunny = true; } e.shade.uniforms.at.value.set(X, e.y, Z, 0.26);
      const rest = !go; e.sit += ((rest ? 1 : 0) - e.sit) * Math.min(1, dt * 3); const s = e.sit; e.body.rotation.x = -0.62 * s; e.body.position.set(0, -0.02 * s + Math.abs(Math.sin(ph)) * 0.008 * k, 0.02 * s); for (let n = 1; n < 5; n++) e.parts[n].rotation.x = Math.sin(ph + (n === 1 || n === 4 ? 0 : Math.PI)) * 0.6 * k + (n < 3 ? 0.62 : -0.9) * s; e.parts[5].rotation.set(-0.7 + 1.1 * s, 0, Math.sin(T * 1.3) * 0.35);
    }
    if (calm) return; const t = u.uT.value;
    for (const b of this.boats) { const f = b.e, ice = u.uSnow.value > 0.6 ? 0 : 1, k = ice * (0.6 + 0.4 * Math.min(2, wind)); f.rock = 1; E.set(Math.sin(t * 0.9 + b.n * 2) * 0.03 * k, 0, Math.sin(t * 1.25 + b.n) * 0.045 * k); for (const m of [f.a, f.b]) { if (st.live) { m.matrixAutoUpdate = true; continue; } m.matrixAutoUpdate = false; B.compose(m.position, m.quaternion, m.scale); Q.setFromAxisAngle(V.set(0, 1, 0), b.a).multiply(new THREE.Quaternion().setFromEuler(E)).multiply(new THREE.Quaternion().setFromAxisAngle(V.set(0, 1, 0), -b.a)); A.makeRotationFromQuaternion(Q); A.setPosition(b.x, Math.sin(t * 1.1 + b.n * 3) * 0.014 * k - 0.1, b.z); m.matrix.copy(A).multiply(A.clone().makeTranslation(-b.x, 0.1, -b.z)).multiply(B); m.matrixWorldNeedsUpdate = true; } }
  }
  shy(p) { for (const e of this.list) if (e.out && e.root.visible && !(e.fled > this.st.u.uT.value) && Math.hypot(e.x - p.x, e.z - p.z) < 1.3) { const far = this.spots.filter(s => Math.hypot(s.x - p.x, s.z - p.z) > 3 && Math.hypot(s.x - e.x, s.z - e.z) < 9).sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z))[0]; if (far) { this.go(e, far); e.fled = this.st.u.uT.value + 6; } } } // a cat makes room for somebody striding along
  touch(px, py) { // a cat under the finger answers
    for (const e of this.list) if (e.root.visible) { const q = this.st.project({ x: e.x, y: e.y + 0.12, z: e.z }); if (Math.hypot(q.x - px, q.y - py) < 24) { e.path = null; e.rest = 5; e.to = this.st.orbit.yaw; this.st.snd('cat', { x: e.x, z: e.z, v: 0.6 }); this.pet = (this.pet || 0) + 1; return true; } } return false;
  }
}
