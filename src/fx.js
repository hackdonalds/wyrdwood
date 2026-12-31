// Spell areas and footprints. Each area is one flat decal plus one cloud of points, both
// animated entirely by the graphics chip.
import * as THREE from 'three';
import { W, clamp } from './world.js';
const CONE = Math.atan(0.5);
export const SPELLS = { fire: 'Fire', ice: 'Ice', storm: 'Lightning', poison: 'Poison', smoke: 'Fog cloud', light: 'Holy light', mark: 'Marker' }, SHAPES = ['Circle', 'Cone', 'Line', 'Cube'], SIZES = [[5, 10, 15, 20, 30, 40], [15, 30, 60], [30, 60, 100], [5, 10, 15, 20]];
const num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
export const cleanFx = e => e && typeof e.id === 'string' && SPELLS[e.k] && num(e.x, -4, W + 4) && num(e.z, -4, W + 4) && num(e.r, 0.2, 20) ? { id: e.id.slice(0, 12), k: e.k, s: [0, 1, 2, 3].includes(e.s) ? e.s : 0, x: e.x, z: e.z, f: num(e.f, 0, 4) ? e.f | 0 : 0, r: e.r, a: num(e.a, -50, 50) ? e.a : 0, c: /^#[0-9a-f]{6}$/.test(e.c) ? e.c : '#c92c5b', t: Math.min(+e.t || 0, Date.now() + 5000) } : null;
export function within(e, x, z, grow = 0) { const dx = x - e.x, dz = z - e.z, c = Math.cos(e.a), s = Math.sin(e.a), u = dx * c - dz * s, v = dx * s + dz * c; if (!e.s) return Math.hypot(dx, dz) < e.r + grow; if (e.s === 3) return Math.max(Math.abs(u), Math.abs(v)) < e.r / 2 + grow; if (e.s === 1) return Math.hypot(dx, dz) < e.r + grow && Math.abs(u) * Math.cos(CONE) - v * Math.sin(CONE) < grow; return Math.abs(u) < 0.5 + grow && v > -grow && v < e.r + grow; }

const NOISE = 'uniform sampler2D uNoise;vec3 no(vec2 p){return texture2D(uNoise,p).rgb;}';
const PAINT = {
  fire: 'float n=no(p*.16+vec2(0.,-uT*.03)).r,m=no(p*.5+uT*.05).g;float em=smoothstep(.42,.62,n*.6+m*.4);c=mix(vec3(.07,.02,.01),mix(vec3(1.,.2,.02),vec3(1.,.72,.2),smoothstep(.5,.75,m)),em);a=.55+.35*em;rc=vec3(1.,.5,.1);',
  ice: 'float n=no(p*.12).r,m=no(p*.33+.4).g;float cr=smoothstep(.035,.0,abs(n-.5))+smoothstep(.03,.0,abs(m-.5))*.6;c=mix(vec3(.5,.74,.88),vec3(.95,1.,1.),cr)*tone;a=.62;rc=vec3(.85,.97,1.)*tone;',
  storm: 'float f=floor(uT*11.);vec2 j=vec2(fract(f*.37),fract(f*.71));float n=no(p*.11+j).r,m=no(p*.2-j).r;float arc=smoothstep(.022,.0,abs(n-.5))+smoothstep(.016,.0,abs(m-.52));c=mix(vec3(.12,.12,.34),vec3(.86,.88,1.),clamp(arc,0.,1.));a=.32+.68*clamp(arc,0.,1.);rc=vec3(.62,.6,1.);',
  poison: 'float n=no(p*.14+vec2(uT*.012,0.)).r,m=no(p*.4-vec2(0.,uT*.02)).g;c=mix(vec3(.12,.3,.05),vec3(.5,.8,.16),smoothstep(.4,.65,n*.55+m*.45))*tone;a=.55;rc=vec3(.6,.9,.25)*tone;',
  smoke: 'float n=no(p*.1+uT*.01).r;c=vec3(.42,.43,.47)*tone;a=.2+.25*n;rc=vec3(.7,.71,.75)*tone;',
  light: 'float l=length(p),g=atan(p.x,p.y);float ring=smoothstep(.05,.0,abs(l-uR*.62))+smoothstep(.04,.0,abs(l-uR*.3));float ray=smoothstep(.75,1.,cos(g*8.+uT*.4))*smoothstep(.3,.62,l/uR)*.6;c=vec3(1.,.84,.44);a=.16+.5*clamp(ring+ray,0.,1.)+.2*(1.-l/uR);rc=vec3(1.,.93,.65);',
  mark: 'c=uCol;a=.2;rc=uCol;',
};
const FLY = { // y, size, colour, alpha for each point; k runs 0..1 over its life
  fire: [70, 340, 'float k=fract(uT*(.75+seed.z*.5)+seed.w);p.xz+=vec2(sin(uT*3.+seed.w*30.),cos(uT*2.6+seed.z*30.))*.09*k;p.y=k*(.55+seed.z*.75);sz=mix(.36,.07,k)*(.6+seed.x*.6);vC=mix(vec3(1.,.62,.14),vec3(.8,.1,.01),smoothstep(.1,.75,k));vA=smoothstep(0.,.12,k)*(1.-k)*.6;', 1],
  ice: [34, 200, 'float k=fract(uT*.16+seed.w);p.xz+=vec2(sin(uT*.7+seed.w*30.),cos(uT*.6+seed.z*30.))*.12;p.y=1.3*(1.-k);sz=.035+.05*seed.x;vC=vec3(.8,.95,1.);vA=(.35+.65*step(.6,sin(uT*5.+seed.w*60.)))*smoothstep(0.,.15,k);', 1],
  storm: [30, 200, 'float n=floor(uT*8.+seed.w*8.);p=place(fract(seed.xy+vec2(n*.618,n*.382)));p.y=seed.z*seed.z*1.;sz=.03+.06*fract(seed.w*n);vC=mix(vec3(.5,.5,1.),vec3(1.),seed.z);vA=step(.45,fract(seed.z*7.+n*.33));', 1],
  poison: [40, 240, 'float k=fract(uT*(.2+seed.z*.2)+seed.w);float big=step(.72,seed.z);p.xz+=vec2(sin(uT+seed.w*30.),cos(uT*.8+seed.z*30.))*.1;p.y=k*(big>.5?.7:.9);sz=mix(mix(.03,.12,k),.75,big);vC=mix(vec3(.55,.85,.2),vec3(.3,.5,.12),big)*tone;vA=smoothstep(0.,.15,k)*(1.-k)*mix(.85,.3,big);', 0],
  smoke: [26, 170, 'float t=uT*.12+seed.w*6.28;p.xz+=vec2(sin(t),cos(t*1.3))*.35;p.y=.15+seed.z*.95+sin(t*2.)*.08;sz=.95+seed.x*.75;vC=vec3(.6,.61,.65)*(.75+.35*seed.z)*tone;vA=.34;', 0],
  light: [30, 180, 'float k=fract(uT*(.22+seed.z*.2)+seed.w);p.y=k*1.7;p.xz+=vec2(sin(uT*1.3+seed.w*30.),cos(uT*1.1+seed.z*30.))*.06;sz=.05+.06*seed.x;vC=vec3(1.,.85,.45);vA=smoothstep(0.,.2,k)*(1.-k);', 1],
};
const GLOW = { fire: [1.3, [127, 68, 24]], light: [0.85, [127, 104, 58]], storm: [0.8, [78, 80, 127]], ice: [0.6, [56, 96, 127]], poison: [0.6, [62, 118, 34]] }; // how strong and in which colour an area lights the ground
const PLACE = ['float g=q.y*6.2832,l=sqrt(q.x)*uR;return vec3(sin(g)*l,0.,cos(g)*l);', 'float g=(q.y-.5)*2.*' + CONE.toFixed(4) + ',l=sqrt(q.x)*uR;return vec3(sin(g)*l,0.,cos(g)*l);', 'return vec3(q.x-.5,0.,q.y*uR);', 'return vec3((q.x-.5)*uR,0.,(q.y-.5)*uR);'];
const SDF = ['length(p)-uR', `max(length(p)-uR,abs(p.x)*${Math.cos(CONE).toFixed(4)}-p.y*${Math.sin(CONE).toFixed(4)})`, 'max(abs(p.x)-.5,max(-p.y,p.y-uR))', 'max(abs(p.x),abs(p.y))-uR*.5'];

export class Spells {
  constructor(st) { this.st = st; this.live = new Map(); this.list = new Map(); this.px = { value: 1 }; this.tone = { value: 1 }; this.seeds = new THREE.BufferAttribute(Float32Array.from({ length: 1600 }, () => Math.random()), 4); }
  make(e) {
    const u = this.st.u, U = { uT: u.uT, uNoise: u.uNoise, uR: { value: 0.01 }, uFade: { value: 1 }, uCol: { value: new THREE.Color(e.c) }, tone: this.tone, px: this.px, uPick: { value: 0 } }, g = new THREE.Group(), glow = THREE.AdditiveBlending;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: U, vertexShader: `uniform float uR;varying vec2 vL;void main(){vec3 q=position;q.xz*=uR+.2;${e.s === 2 ? 'q.x=position.x*.7;q.z=position.z*(uR*.5+.2)+uR*.5;' : ''}vL=q.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`, fragmentShader: `${NOISE}uniform float uT,uR,uFade,tone,uPick;uniform vec3 uCol;varying vec2 vL;void main(){vec2 p=vL;float d=${SDF[e.s]};vec3 c,rc;float a;${PAINT[e.k]}float wob=(no(p*.35+uT*.02).g-.5)*${e.k === 'mark' ? '0.' : '.16'};float in_=smoothstep(.03,-.06,d+wob*.6);float rim=smoothstep(.07,.02,abs(d+.05));c=mix(c,rc,rim);a=max(a*in_,rim*(.85+uPick*.15*sin(uT*7.)));if(a<.01)discard;gl_FragColor=vec4(c,a*uFade);}` }));
    m.renderOrder = 3; m.frustumCulled = false; g.add(m); let pts = null; const F = FLY[e.k];
    if (F) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(400 * 3), 3)); G.setAttribute('seed', this.seeds); pts = new THREE.Points(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: F[3] ? glow : THREE.NormalBlending, uniforms: U, vertexShader: `attribute vec4 seed;uniform float uT,uR,px,tone;varying vec3 vC;varying float vA;vec3 place(vec2 q){${PLACE[e.s]}}void main(){vec3 p=place(seed.xy);float sz;${F[2]}vec4 v=modelViewMatrix*vec4(p,1.);gl_PointSize=min(sz*px/-v.z,340.);gl_Position=projectionMatrix*v;}`, fragmentShader: 'varying vec3 vC;varying float vA;uniform float uFade;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC,vA*uFade*smoothstep(1.,.1,d));}' })); pts.frustumCulled = false; pts.renderOrder = 4; g.add(pts); }
    this.st.s.add(g); return { e, g, m, pts, U, t0: this.st.u.uT.value, F };
  }
  drop(q) { this.st.s.remove(q.g); q.m.geometry.dispose(); q.m.material.dispose(); q.pts?.material.dispose(); }
  sync() { // bring the drawn areas in line with the table's list
    const want = new Map(this.st.w.fx); if (this.draft) want.set('~', this.draft); for (const [id, q] of this.live) { const e = want.get(id); if (!e && !q.once) { q.out ??= this.st.u.uT.value; } else if (e && e !== q.e) { if (e.k !== q.e.k || e.s !== q.e.s) { this.drop(q); this.live.delete(id); } else { q.e = e; q.out = undefined; q.U.uCol.value.set(e.c); } } }
    for (const [id, e] of want) if (!this.live.has(id)) { const q = this.make(e); this.live.set(id, q); if (id !== '~' && this.landed === e) q.t0 -= 5; if (id !== '~' && this.synced) this.st.snd('magic', { x: e.x, z: e.z, v: 0.6 }); }
    this.synced = true; const k = JSON.stringify(this.lights); if (k !== this.lk) { this.lk = k; this.st.needBuild = true; } this.st.dirty = true;
  }
  burst(e, quiet) { const id = '!' + Math.random(), q = this.make(e); q.once = true; q.out = q.t0 + 1.9; this.live.set(id, q); if (e.k !== 'storm') this.st.snd('magic', { x: e.x, z: e.z, v: 0.75 }); if (e.k === 'storm' && !quiet) this.st.sky.strike(e.s % 3 ? e.x + Math.sin(e.a) * e.r * 0.8 : e.x, e.s % 3 ? e.z + Math.cos(e.a) * e.r * 0.8 : e.z); this.st.dirty = true; }
  get lights() { const l = []; for (const e of this.st.w.fx.values()) if (GLOW[e.k]) l.push([e.x + (e.s % 3 ? Math.sin(e.a) * e.r / 2 : 0), e.z + (e.s % 3 ? Math.cos(e.a) * e.r / 2 : 0), (e.s ? e.r / 2 : e.r) + 1.8, GLOW[e.k][0], 0, 0, 0, GLOW[e.k][1]]); return l; }
  frame() {
    if (!this.live.size) return; const st = this.st, t = st.u.uT.value, w = st.w, snow = st.u.uSnow.value * 0.06; this.px.value = st.r.domElement.height / (2 * Math.tan(st.cam.fov * Math.PI / 360)); this.tone.value = 0.3 + 0.7 * st.u.uDay.value + st.u.uFlash.value * 0.4;
    for (const [id, q] of this.live) { const e = q.e, age = t - q.t0, k = id === '~' || st.calm ? 1 : clamp(age / 0.45, 0.02, 1), sf = w.surface(e.x, e.z, e.f), gone = q.out === undefined ? 1 : 1 - clamp((t - q.out) / 0.6, 0, 1); if (!gone) { this.drop(q); this.live.delete(id); continue; }
      const R = e.r * (1 - (1 - k) ** 3); q.U.uR.value = R; q.U.uFade.value = gone * (id === '~' ? 0.8 : 1); q.U.uPick.value = this.picked === id ? 1 : 0; q.g.position.set(e.x, Math.max(sf.y, -0.1) + 0.035 + (sf.b || sf.bridge ? 0 : snow), e.z); q.g.rotation.y = e.a;
      const area = e.s === 0 ? 3.14 * e.r * e.r : e.s === 1 ? e.r * e.r / 2 : e.s === 3 ? e.r * e.r : e.r; if (q.pts) q.pts.geometry.setDrawRange(0, clamp(area * q.F[0], 24, q.F[1]) * (q.once ? 1 : st.lite) | 0); if (age < 0.6 || q.out !== undefined || id === '~') st.dirty = true; q.g.visible = !(!st.gm && w.fog[w.fogI(e.x, e.z)]) && !(st.view.cut ? sf.f > st.view.level : sf.b && !sf.deck); }
  }
}

// A trail in the snow that slowly fills in again.
export class Prints {
  constructor(st) {
    const n = this.n = 420; this.st = st; this.i = 0; this.last = -1e3; const g = new THREE.PlaneGeometry(0.15, 0.27).rotateX(-Math.PI / 2); this.born = new THREE.InstancedBufferAttribute(new Float32Array(n).fill(-1e3), 1); g.setAttribute('born', this.born); this.mud = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('mud', this.mud);
    const m = this.m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uT: st.u.uT, uSnow: st.u.uSnow, uDay: st.u.uDay }, vertexShader: 'attribute float born,mud;uniform float uT;varying vec2 v;varying float a,m;void main(){v=uv;m=mud;a=1.-smoothstep(45.,100.,(uT-born)*(1.+mud));gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uSnow,uDay;varying vec2 v;varying float a,m;void main(){vec2 p=(v-.5)*2.;float toe=length((p-vec2(0.,-.4))*vec2(1.25,1.75)),heel=length((p-vec2(0.,.55))*vec2(1.6,2.4));float d=min(toe,heel*1.02);float k=smoothstep(1.,.72,d)*a*mix(smoothstep(.12,.4,uSnow),.5,m);if(k<.01)discard;float lip=smoothstep(.62,.95,d);gl_FragColor=vec4(mix(mix(vec3(.3,.38,.52),vec3(.6,.68,.8),lip),vec3(.13,.09,.06),m)*(.25+.75*uDay),k*.8);}' }), n);
    m.count = 0; m.frustumCulled = false; m.renderOrder = 3; st.s.add(m); this.M = new THREE.Matrix4();
  }
  add(x, z, a, y, mud = 0) { const i = this.i++ % this.n, m = this.m; this.M.makeRotationY(a).setPosition(x, y, z); m.setMatrixAt(i, this.M); m.instanceMatrix.needsUpdate = true; this.born.array[i] = this.st.u.uT.value; this.born.needsUpdate = true; this.mud.array[i] = mud; this.mud.needsUpdate = true; m.count = Math.min(this.n, this.i); }
}
