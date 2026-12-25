// Moving shadows by lamplight. The one or two flames nearest to where you look each get a ring
// of four small pictures of what stands round them; they are only taken again when something moves.
import * as THREE from 'three';
const S = 256, FAR = 7, NEAR = 0.12, UP = 1.5, DOWN = 2.6, N = 2;

// p, n in world space. Returns how much of each flame's light is kept from this point.
export const LAMPFN = `uniform sampler2D uLsT;uniform vec4 uLsP[${N}],uLsK[${N}];uniform vec3 uLsC[${N}];
  vec3 lampShade(vec3 p,vec3 n,vec3 gw,inout vec3 lit){for(int i=0;i<${N};i++){float R=uLsK[i].x;vec3 v=p-uLsP[i].xyz;float d=length(v.xz);if(uLsK[i].z<.01||d>=R)continue;
    float f=d/R,own=uLsK[i].y*(f<.25?mix(.8,.55,f*4.):f<.6?mix(.55,.2,(f-.25)/.35):mix(.2,0.,(f-.6)/.4));vec3 L=-normalize(v+vec3(0.,1e-4,0.));
    v+=n*.05-vec3(sin(uT*7.1+f),0.,cos(uT*5.7))*.035*sin(uT*2.3+float(i)*2.);vec2 a=abs(v.xz);float m=max(a.x,a.y);float face=a.x>a.y?(v.x>0.?0.:1.):(v.z>0.?2.:3.);float u=face<.5?v.z:face<1.5?-v.z:face<2.5?-v.x:v.x;vec2 c=vec2(u,v.y)/m;float s=0.;
    if(m>.12&&c.y<${UP.toFixed(2)}&&c.y>-${DOWN.toFixed(2)}){float turn=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));for(int k=0;k<5;k++){float g=turn+float(k)*2.4;vec2 o=vec2(cos(g),sin(g))*sqrt((float(k)+.5)/5.)*(.014+.012*m);vec2 q=c+o;q=vec2(clamp(q.x*.5+.5,.004,.996),clamp((q.y+${DOWN.toFixed(2)})/${(UP + DOWN).toFixed(2)},.004,.996));q=(q+vec2(face,float(i)))/vec2(4.,${N}.);s+=step(dot(textureLod(uLsT,q,0.).rg,vec2(1.,1./255.))*${FAR.toFixed(1)}+.05+.02*m,m);}s*=.2;}
    float k=uLsK[i].z,fl=.92+.08*sin(uT*11.+float(i)*3.)*sin(uT*6.3);gw=max(gw-own*k*s*uLsC[i],vec3(0.));lit+=uLsC[i]*own*k*(1.-s)*max(0.,dot(n,L))*fl;}return gw;}`;

export class LampShadows {
  constructor(st) {
    this.st = st; const u = st.u, v4 = () => Array.from({ length: N }, () => new THREE.Vector4()); this.on = true; this.now = Array.from({ length: N }, () => ({ l: null, k: 0 }));
    this.rt = new THREE.WebGLRenderTarget(4 * S, N * S, { generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); u.uLsT = { value: this.rt.texture }; u.uLsP = { value: v4() }; u.uLsK = { value: v4() }; u.uLsC = { value: Array.from({ length: N }, () => new THREE.Vector3(1, 0.63, 0.29)) };
    this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, blending: THREE.NoBlending, vertexShader: 'varying float z;void main(){vec4 p=modelViewMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: `varying float z;void main(){float d=clamp(z/${FAR.toFixed(1)},0.,.9999)*255.;gl_FragColor=vec4(floor(d)/255.,fract(d),0.,1.);}` });
    this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(3); this.cam.projectionMatrix.makePerspective(-NEAR, NEAR, NEAR * UP, -NEAR * DOWN, NEAR, FAR); this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert(); for (const l of [st.fill, st.sun]) l.layers.enable(3);
  }
  // lamps: [x, z, radius, strength, y, prop id, key, colour or nothing, whether it is a fire]. Called every frame; true while a flame is fading in or out.
  tick(dt, lamps) {
    const st = this.st, u = st.u, o = st.orbit, off = !this.on || st.lens.plain || u.uLamp.value < 0.05 || o.dist > 26; let busy = false; for (const q of this.now) if (q.l) { const l = lamps.find(l => l[6] === q.l[6]); if (l && l !== q.l) { if (l.some((v, i) => v !== q.l[i])) q.stale = true; q.l = l; } } // the same flame, after a rebuild
    const best = off ? [] : lamps.filter(l => l[6]).map(l => [Math.hypot(l[0] - o.x, l[1] - o.z) / (0.5 + l[2] * l[3]) - (this.now.some(q => q.l === l) ? 0.35 : 0), l]).filter(q => q[0] < 2.6).sort((a, b) => a[0] - b[0]).slice(0, N).map(q => q[1]);
    this.now.forEach((q, i) => { const keep = q.l && best.includes(q.l); if (!keep && q.k <= 0) { const l = best.find(l => !this.now.some(p => p.l === l)); q.l = l || null; if (l) q.stale = true; }
      const want = q.l && best.includes(q.l) ? 1 : 0; if (q.k !== want) { q.k = want > q.k ? Math.min(1, q.k + dt * 2.5) : Math.max(0, q.k - dt * 4); busy = true; } const l = q.l; u.uLsK.value[i].set(l ? l[2] : 0, l ? l[3] : 0, q.k, 0); if (l) u.uLsP.value[i].set(l[0], l[4], l[1], 0); if (l) u.uLsC.value[i].set(...(l[7] ? l[7].map(v => v / 127) : [1, 0.63, 0.29])); }); return busy;
  }
  draw(moved) {
    const st = this.st, todo = this.now.map((q, i) => [q, i]).filter(([q]) => q.l && (moved || q.stale)); if (!todo.length) return; const r = st.r, need = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; const was = r.getClearColor(C), al = r.getClearAlpha(); r.setClearColor(0xffffff, 1); st.s.overrideMaterial = this.mat; const av = this.rt.viewport, sc = this.rt.scissor; this.rt.scissorTest = true;
    for (const [q, i] of todo) { q.stale = false; const l = q.l, near = [], take = o => { if (o.visible) { o.layers.enable(3); near.push(o); } }, by = (x, z) => Math.hypot(x - l[0], z - l[1]) < l[2] + 0.5;
      for (const e of st.minis.values()) if (e.root.visible && by(e.root.position.x, e.root.position.z)) e.tip.traverse(o => o.isMesh && o !== e.ring && take(o)); for (const [k, e] of st.ents) if (k[0] === 'p' && k !== 'p' + l[5] && e.a.visible && e.at && by(e.at.x, e.at.z)) { take(e.a); if (e.b.geometry.index?.count) take(e.b); }
      for (const o of st.dice.throws.values()) for (const d of o.list) if (by(d.m.position.x, d.m.position.z)) take(d.m); st.folk?.each(m => take(m), by);
      for (let f = 0; f < 4; f++) { av.set(f * S, i * S, S, S); sc.copy(av); const d = [[1, 0], [-1, 0], [0, 1], [0, -1]][f]; this.cam.position.set(l[0], l[4], l[1]); this.cam.up.set(0, 1, 0); this.cam.lookAt(l[0] + d[0], l[4], l[1] + d[1]); this.cam.updateMatrixWorld(); r.setRenderTarget(this.rt); r.clear(); if (near.length) r.render(st.s, this.cam); }
      for (const o of near) o.layers.disable(3); }
    st.s.overrideMaterial = null; r.setClearColor(was, al); r.setRenderTarget(null); r.shadowMap.needsUpdate = need; this.draws = (this.draws || 0) + todo.length;
  }
}
const C = new THREE.Color();
