// What the elements leave on the board: flames on whatever burns, and the marks that stay. One cloud of points for every fire together, and
// one flat picture per mark. What burns and when is worked out in mods/elements.js; here it is only shown.
import * as THREE from 'three';
const PER = 40, MOST = 44, MARKS = 90;
export const SCORCH = 0, ICE = 1;
export class Blaze {
  constructor(st) {
    this.st = st; this.list = []; this.marks = []; this.px = { value: 1 }; const n = PER * MOST, g = new THREE.BufferGeometry(); this.at = new THREE.BufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('at', this.at); g.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, () => Math.random()), 4)); this.tall = new THREE.BufferAttribute(new Float32Array(n), 1); g.setAttribute('tall', this.tall); g.setDrawRange(0, 0);
    this.p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: st.u.uT, px: this.px }, vertexShader: `attribute vec4 at,seed;attribute float tall;uniform float uT,px;varying vec3 c;varying float a;void main(){float k=fract(uT*(.7+seed.z*.5)+seed.w),g=seed.y*6.2832,r=sqrt(seed.x)*at.w*(1.-k*.45);vec3 p=at.xyz+vec3(sin(g)*r+sin(uT*3.+seed.w*30.)*.1*k,seed.z*tall*.55+k*(.35+tall*.6),cos(g)*r+cos(uT*2.6+seed.z*30.)*.1*k);
      float sz=mix(.62,.1,k)*(.6+seed.x*.6)*(.4+at.w*.95);c=mix(vec3(1.,.6,.14),vec3(.85,.12,.01),smoothstep(.1,.75,k));a=smoothstep(0.,.1,k)*(1.-k)*.78;vec4 v=viewMatrix*vec4(p,1.);gl_PointSize=min(sz*px/-v.z,300.);gl_Position=projectionMatrix*v;}`, fragmentShader: 'varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c,a*smoothstep(1.,.1,d));}' })); this.p.frustumCulled = false; this.p.renderOrder = 4; this.p.visible = false; st.s.add(this.p);
    const q = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); q.setAttribute('position', quad.attributes.position); q.setIndex(quad.index); this.m = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4); q.setAttribute('mark', this.m); q.instanceCount = 0;
    this.d = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, uniforms: { uNoise: st.u.uNoise, uSplat: st.u.uSplat, uDay: st.u.uDay, uFogT: st.u.uFogT, uFogA: st.u.uFogA }, vertexShader: 'attribute vec4 mark;varying vec3 w;varying vec2 l;varying float k;void main(){l=position.xz;k=mark.w;w=vec3(mark.x+l.x*mark.z*1.25,k>.5?-.128:.022,mark.y+l.y*mark.z*1.25);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `uniform sampler2D uNoise,uSplat,uFogT;uniform float uDay,uFogA;varying vec3 w;varying vec2 l;varying float k;void main(){vec3 n=texture2D(uNoise,w.xz*.21).rgb,f=texture2D(uNoise,w.xz*.8+.3).rgb;float e=length(l)*1.25+(n.r-.5)*.55+(f.g-.5)*.25;float hid=smoothstep(.54,.74,texture2D(uFogT,w.xz/32.).r)*uFogA;
      if(k>.5){float wt=smoothstep(.36,.5,texture2D(uSplat,(w.xz+4.)/40.).g+(f.r-.5)*.12),a=smoothstep(1.,.86,e)*wt;if(a<.01)discard;float cr=smoothstep(.03,.0,abs(n.g-.5))*.6+smoothstep(.02,.0,abs(f.r-.5))*.35;gl_FragColor=vec4(mix(mix(vec3(.50,.68,.76),vec3(.80,.89,.94),f.g),vec3(.94,.99,1.),cr)*(.24+.76*uDay),a*.93*(1.-hid));return;}
      float a=smoothstep(1.,.35,e);if(a<.01)discard;gl_FragColor=vec4(mix(vec3(.035,.03,.028),vec3(.17,.15,.14),smoothstep(.55,.8,f.g))*(.3+.7*uDay),a*(.62+.3*n.g)*(1.-hid));}` })); this.d.frustumCulled = false; this.d.renderOrder = 2.8; this.d.visible = false; st.s.add(this.d);
  }
  /** l: [[x, y, z, radius, height], …] */
  burn(l) {
    this.list = l.slice(0, MOST); this.list.forEach(([x, y, z, r, h], i) => { for (let k = 0; k < PER; k++) { this.at.setXYZW(i * PER + k, x, y, z, r); this.tall.setX(i * PER + k, h); } }); this.at.needsUpdate = this.tall.needsUpdate = true; this.p.geometry.setDrawRange(0, this.list.length * PER); this.p.visible = this.list.length > 0; this.st.needBuild = true; this.st.dirty = true;
  }
  /** l: [[kind, x, z, radius], …] */
  scar(l) { this.marks = l.slice(-MARKS); this.marks.forEach(([k, x, z, r], i) => this.m.setXYZW(i, x, z, r, k)); this.m.needsUpdate = true; this.d.geometry.instanceCount = this.marks.length; this.d.visible = this.marks.length > 0; this.st.strewn = null; this.st.needBuild = true; this.st.dirty = true; }
  bare(x, z) { return this.marks.some(([k, a, b, r]) => k === SCORCH && Math.hypot(a - x, b - z) < r * 0.72); } // nothing grows on scorched ground
  get hot() { return this.list.filter((_, i) => i % 3 === 0).map(([x, y, z, , h]) => [x, y + h * 0.5, z, 0]); }
  get lights() { return this.list.filter((_, i) => i % 2 === 0).map(([x, , z, r]) => [x, z, r + 2.6, 1.2, 0, 0, 0, [127, 62, 20]]); }
  frame(dt) {
    if (!this.list.length) return; const st = this.st; this.px.value = st.r.domElement.height / (2 * Math.tan(st.cam.fov * Math.PI / 360)); if (st.calm) return; this.t = (this.t || 0) + dt; if (this.t < 0.2) return; this.t = 0;
    const [x, y, z, r, h] = this.list[Math.random() * this.list.length | 0]; if (!st.gm && st.w.fog[st.w.fogI(x, z)]) return; st.air.add({ x: x + (Math.random() - 0.5) * r, y: y + h * 0.8, z: z + (Math.random() - 0.5) * r, vx: 0.2, vz: 0.08, vy: 0.75, life: 2.8, s: 0.35 + r * 0.3, g: 0.5, c: [0.2, 0.19, 0.18], a: 0.42 });
  }
}
