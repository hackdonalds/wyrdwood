// Birds that fly rather than follow a track: each steers with its flock, banks
// into turns, beats its wings when it has to work for height and glides when it can.
import * as THREE from 'three';
const KINDS = [ // size, wingbeats a second, cruising speed, colours: back, belly, wing, wing tip, beak
  { n: 9, s: 0.5, hz: 3.6, v: 2.7, glide: 0.35, c: [[.50, .53, .60], [.80, .80, .82], [.66, .69, .74], [.24, .26, .31], [.80, .52, .36]] },
  { n: 7, s: 0.42, hz: 4.6, v: 3.3, glide: 0.5, c: [[.10, .13, .22], [.88, .83, .74], [.13, .16, .26], [.06, .07, .11], [.12, .11, .12]] },
  { n: 1, s: 1.05, hz: 1.7, v: 2.1, glide: 0.9, c: [[.36, .25, .16], [.74, .62, .46], [.45, .32, .20], [.15, .11, .09], [.80, .62, .22]] },
];
export const BIRDS = KINDS.reduce((s, k) => s + k.n, 0);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// One bird, a wingspan wide, nose along +z. part.x is the place along the wing (negative on the left), part.y the tail.
function model([back, belly, wing, tip, beak]) {
  const P = [], C = [], A = [], I = [], v = (x, y, z, c, s = 0, t = 0) => { P.push(x, y, z); C.push(...c); A.push(s, t); return P.length / 3 - 1; };
  const body = [[-.2, .008, .012], [-.14, .026, .008], [-.06, .05, 0], [.02, .061, -.004], [.09, .052, 0], [.135, .036, .012], [.165, .037, .024], [.195, .034, .029], [.22, .018, .027]], R = 9; // z, radius, height: tapering tail, deep breast, neck, head
  body.forEach(([z, r, y]) => { for (let i = 0; i <= R; i++) { const a = i / R * 6.2832, k = Math.cos(a); v(Math.sin(a) * r * .92, y + k * r, z, mix(belly, back, clamp(k * 1.6 + .65, 0, 1))); } });
  for (let j = 0; j < body.length - 1; j++) for (let i = 0; i < R; i++) { const a = j * (R + 1) + i, b = a + R + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  { const q = [[-.012, .03], [.012, .03], [0, .014]].map(([x, y]) => v(x, y, .213, beak)), t = v(0, .019, .262, beak); I.push(q[0], q[1], t, q[1], q[2], t, q[2], q[0], t); }
  for (const x of [-.026, .026]) { const e = [[0, .008], [.008, 0], [0, -.008], [-.008, 0]].map(([a, b]) => v(x * 1.25, .036 + b, .19 + a, [.03, .03, .03])); I.push(e[0], e[1], e[2], e[0], e[2], e[3]); }
  for (let i = 0; i < 7; i++) { const u = (i - 3) / 3, a = u * .3, w = .021, c = mix(wing, tip, .25 + .3 * Math.abs(u)), L = .175 - .02 * (1 - Math.abs(u)); // tail feathers, overlapping, slightly forked
    const p = (k, d, q) => v(Math.sin(a) * d + Math.cos(a) * w * k, .012 + .003 * (i & 1), -.13 - Math.cos(a) * d + Math.sin(a) * w * k, q, 0, u * d); const o = [p(-.6, 0, back), p(.6, 0, back), p(1, L * .8, c), p(-1, L * .8, c), p(.1, L, tip)]; I.push(o[0], o[1], o[2], o[0], o[2], o[3], o[3], o[2], o[4]); }
  const N = 9, lead = s => .085 + .06 * Math.sin(Math.min(1, s / .44) * 1.57) - .15 * Math.max(0, s - .44) ** 1.35 * 1.9, trail = s => -.085 - .02 * Math.sin(s * 5) + .035 * s;
  for (const d of [-1, 1]) {
    const f = P.length / 3; for (let i = 0; i <= N; i++) { const s = i / N * .72, a = lead(s), b = trail(s); for (let j = 0; j <= 3; j++) { const k = j / 3; v(0, .02 * Math.sin(Math.PI * Math.min(1, k * 1.25)) * (1 - s * .6) + .02, lerp(a, b, k), mix(mix(back, wing, .3 + .7 * k), tip, k > .9 ? .65 : k > .6 ? .15 : 0), d * Math.max(s, .001)); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { const a = f + i * 4 + j, b = a + 4; I.push(a, b, a + 1, a + 1, b, b + 1); }
    for (let i = 0; i < 7; i++) { // the hand: separate flight feathers that open like fingers
      const t = i / 6, s0 = lerp(.70, .5, t), z0 = lerp(lead(.7), trail(.62), t), s1 = lerp(1, .74, t ** 1.3), z1 = lerp(-.045, -.155, t ** .8), w = .02, y = .02 + i * .0012, q = mix(wing, tip, .35), m = d * s0, e = d * s1; const o = [v(0, y, z0 + w, q, m), v(0, y, z0 - w, q, m), v(0, y, lerp(z0, z1, .75) - w, tip, d * lerp(s0, s1, .8)), v(0, y, lerp(z0, z1, .75) + w, tip, d * lerp(s0, s1, .85)), v(0, y, z1, tip, e)]; I.push(o[0], o[1], o[2], o[0], o[2], o[3], o[3], o[2], o[4]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); return g;
}
const VS = `attribute vec3 tint;attribute vec2 part;attribute vec4 beat;varying vec3 vC,vP;varying float vA;
void main(){vec3 p=position;float s=abs(part.x),d=sign(part.x),ph=beat.x,am=beat.y;
  if(s>0.){ // shoulder leads, wrist follows, tips trail behind; the wing tucks in on the way up and spreads on the way down
    float up=max(0.,cos(ph))*am,A=.1+.62*am*sin(ph)+.08*(1.-am),B=-.1+.62*am*sin(ph-1.15)-.5*up,W=.2,L=.5,a=min(s,W/L)*L,b=max(0.,s*L-W),tuck=up*.55+beat.z;
    float fl=B-A*.25+s*s*.35*am*sin(ph-1.9)+(1.-am)*.32*s*s;
    float z=p.z-tuck*b*.75+a*tuck*.12;z*=1.-.12*up;
    p=vec3(d*(.025+a*cos(A)+b*cos(A+fl)*(1.-.22*tuck)),p.y+a*sin(A)+b*sin(A+fl)-p.z*(.42*am*cos(ph))*-s*.9,z);
  } else if(part.y!=0.){p.x+=part.y*beat.w;p.y+=abs(part.y)*-.05*beat.w;}
  p.y-=.022*am*sin(ph-.35);
  vec4 w=instanceMatrix*vec4(p,1.);vP=w.xyz;vC=tint;vA=smoothstep(2.,4.,distance(cameraPosition,w.xyz));gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS = `uniform vec3 uTone,uSunV;varying vec3 vC,vP;varying float vA;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));n*=sign(dot(n,cameraPosition-vP));float l=.62+.24*n.y+.42*max(0.,dot(n,uSunV))+.16*max(0.,-dot(n,uSunV));if(vA<.02)discard;gl_FragColor=vec4(pow(vC,vec3(.85))*l*uTone,vA);}`;

export class Birds {
  constructor(scene, uTone) {
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); this.sun = new THREE.Vector3(0, 1, 0); this.t = 0;
    this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { uTone, uSunV: { value: this.sun } }, vertexShader: VS, fragmentShader: FS });
    this.flocks = KINDS.map((K, f) => {
      const g = model(K.c), m = new THREE.InstancedMesh(g, this.mat, K.n), beat = new THREE.InstancedBufferAttribute(new Float32Array(K.n * 4), 4); g.setAttribute('beat', beat); m.frustumCulled = false; m.renderOrder = 4; this.group.add(m);
      const c = [16 + Math.sin(f * 2.1) * 9, 6.5 + f, 16 + Math.cos(f * 2.1) * 9], birds = Array.from({ length: K.n }, () => { const a = f * 2.1 + 1.6; return { p: c.map((v, i) => v + (Math.random() - .5) * (i === 1 ? .8 : 2.4)), v: [Math.sin(a) * K.v, 0, Math.cos(a) * K.v], ph: Math.random() * 6.28, hz: K.hz * (.88 + Math.random() * .24), am: 1, want: 1, till: Math.random() * 2, bank: 0, pit: 0, fold: 0, s: K.s * (.9 + Math.random() * .2), w: Math.random() * 60, tail: 0 }; });
      return { K, m, beat, birds, goal: c.slice(), next: 0, turn: Math.random() < .5 ? 1 : -1 };
    });
  }
  update(dt) {
    dt = Math.min(dt, .06); if (dt <= 0) return; this.t += dt; for (const F of this.flocks) this.fly(F, dt);
  }
  scare(x, z) { for (const F of this.flocks) { const c = F.birds[0].p; if (Math.hypot(c[0] - x, c[2] - z) > 14) continue; const a = Math.atan2(c[0] - x, c[2] - z); F.goal[0] = clamp(c[0] + Math.sin(a) * 12, -2, 34); F.goal[2] = clamp(c[2] + Math.cos(a) * 12, -2, 34); F.goal[1] = 9.5; F.next = this.t + 6; for (const b of F.birds) { b.v[0] += Math.sin(a + Math.random() - 0.5) * 3; b.v[2] += Math.cos(a + Math.random() - 0.5) * 3; b.v[1] += 1.2; b.want = 1; b.till = this.t + 2.5; } } } // a bang or a blaze sends them off
  fly(F, dt) {
    const { K, birds, goal } = F, t = this.t, solo = K.n === 1, near = solo ? 9 : 4, B0 = birds[0];
    if (solo) { const a = Math.atan2(B0.p[0] - 16, B0.p[2] - 16) + F.turn * .7, r = 7.5 + 2 * Math.sin(t * .05); goal[0] = 16 + Math.sin(a) * r; goal[2] = 16 + Math.cos(a) * r; goal[1] = 8.6 + Math.sin(t * .11); } // rides the warm air in wide circles
    else if (t > F.next || Math.hypot(B0.p[0] - goal[0], B0.p[2] - goal[2]) < 2.5) { const a = Math.random() * 6.28, r = 4 + Math.random() * 9; goal[0] = 16 + Math.sin(a) * r; goal[2] = 16 + Math.cos(a) * r; goal[1] = 5.9 + Math.random() * 2.4; F.next = t + 5 + Math.random() * 6; }
    birds.forEach((b, i) => {
      const p = b.p, v = b.v, sp = Math.hypot(...v) || 1, a = [0, 0, 0], to = [goal[0] - p[0], goal[1] - p[1], goal[2] - p[2]], l = Math.hypot(...to) || 1; for (let k = 0; k < 3; k++) a[k] += (to[k] / l * K.v - v[k]) * (solo ? .75 : .5);
      let n = 0; const mid = [0, 0, 0], al = [0, 0, 0]; for (const o of birds) if (o !== b) { const dx = p[0] - o.p[0], dy = p[1] - o.p[1], dz = p[2] - o.p[2], q = Math.hypot(dx, dy, dz) || .01; if (q < near) { n++; for (let k = 0; k < 3; k++) { mid[k] += o.p[k]; al[k] += o.v[k]; } } if (q < .85) { const f = (.85 - q) * 5 / q; a[0] += dx * f; a[1] += dy * f * .7; a[2] += dz * f; } }
      if (n) for (let k = 0; k < 3; k++) a[k] += (mid[k] / n - p[k]) * .42 + (al[k] / n - v[k]) * .75;
      const w = b.w; a[0] += (Math.sin(t * .9 + w) + .6 * Math.sin(t * 2.3 + w * 3)) * .42; a[2] += (Math.cos(t * .8 + w * 2) + .6 * Math.cos(t * 1.9 + w)) * .42; a[1] += Math.sin(t * 1.1 + w * 1.7) * .28;
      if (p[1] < 5.4) a[1] += (5.4 - p[1]) * 3;
      // wingbeats come in bursts: more when climbing, slowing or falling behind
      const work = clamp((goal[1] - p[1]) * .5 + v[1] * .5 + (K.v - sp) * .7, -1, 1); if (t > b.till) { const beatNow = b.want ? Math.random() > K.glide + .25 - work * .4 : Math.random() < .75 + work * .3 || work > .3; b.want = beatNow ? 1 : 0; b.till = t + (beatNow ? .7 + Math.random() * 1.5 : (.5 + Math.random() * 1.2) * (solo ? 4 : 1)); }
      const want = b.want * clamp(.72 + work * .4, .5, 1.05); b.am += (want - b.am) * Math.min(1, dt * 4.5); b.ph = (b.ph + dt * 6.2832 * b.hz * (.62 + .45 * b.am)) % 6.28318; a[1] += b.am * .5 - .32 - (1 - b.am) * (solo ? 0 : .25);
      const al2 = Math.hypot(...a), cap = solo ? 1.5 : 3.4; if (al2 > cap) for (let k = 0; k < 3; k++) a[k] *= cap / al2; for (let k = 0; k < 3; k++) v[k] += a[k] * dt; v[1] = clamp(v[1], -K.v * .38, K.v * .34); const s2 = Math.hypot(...v), lim = clamp(s2, K.v * .72, K.v * 1.4) / s2; for (let k = 0; k < 3; k++) { v[k] *= lim; p[k] += v[k] * dt; }
      const h = Math.hypot(v[0], v[2]) || .01, side = (a[0] * v[2] - a[2] * v[0]) / h, bank = clamp(Math.atan(side * (solo ? .5 : .42)), -1.05, 1.05); b.bank += (bank - b.bank) * Math.min(1, dt * 3.6); b.pit += (Math.atan2(v[1], h) * .8 + b.am * .07 - b.pit) * Math.min(1, dt * 5); b.fold += (clamp(-v[1] * .22 + (1 - b.am) * (solo ? 0 : .16), 0, .6) - b.fold) * Math.min(1, dt * 3); b.tail += (clamp(Math.abs(b.bank) * .7 + (K.v - s2) * .4 + (solo ? .5 : .1), 0, 1) - b.tail) * Math.min(1, dt * 3);
      E.set(-b.pit, Math.atan2(v[0], v[2]), -b.bank, 'YXZ'); F.m.setMatrixAt(i, M.compose(V.set(...p), Q.setFromEuler(E), S.setScalar(b.s))); F.beat.setXYZW(i, b.ph, b.am, b.fold, b.tail);
    });
    F.m.instanceMatrix.needsUpdate = F.beat.needsUpdate = true;
  }
}
const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
