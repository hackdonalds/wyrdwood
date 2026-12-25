// What a condition does to the look of a mini: its colours, and what hangs on it or floats around it. The numbers are the places in CONDS (mods/conditions.js).
// Shapes, points and their materials are made once and shared, and move on the graphics chip; only the colours of the body are each mini's own.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { UNSEEN } from './world.js';
const [POISON, FROZEN, STUNNED, BOUND, AFRAID, CHARMED, BLIND, , OUT, FOCUS, BLESSED, BURNING] = Array(12).keys();

// The body: a is frozen, poisoned, burning, see-through; b is blessed, charmed, frightened, unconscious.
const SKIN = `
  {vec3 cv=normalize(vViewPosition),cn=texture2D(uNoise,vec2(vW.x+vW.z*.6,vW.y)*.55).rgb;float fz=pow(1.-clamp(abs(dot(normal,cv)),0.,1.),2.),lu=dot(diffuseColor.rgb,vec3(.3,.6,.1)),le=dot(totalEmissiveRadiance,vec3(.3,.6,.1)),k;
  k=cB.w*.6;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(lu)*vec3(.72,.76,.86),k);totalEmissiveRadiance=mix(totalEmissiveRadiance,vec3(le)*.6,k);
  k=cB.z*.75;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(lu*.9+.16)*vec3(.86,.88,1.08),k);
  k=cA.y*.62;diffuseColor.rgb=mix(diffuseColor.rgb,(lu*1.3+.05)*mix(vec3(.42,.95,.2),vec3(.62,.8,.16),cn.r),k);totalEmissiveRadiance=mix(totalEmissiveRadiance,le*vec3(.5,1.3,.25),k)+cA.y*fz*vec3(.12,.34,.02)*(.3+.7*uDay);
  k=cB.y*.38;diffuseColor.rgb=mix(diffuseColor.rgb,(lu*1.1+.08)*vec3(1.3,.55,.85),k);totalEmissiveRadiance+=cB.y*fz*vec3(.75,.16,.4)*(.75+.25*sin(uT*3.));
  if(cA.z>0.){float m=texture2D(uNoise,vec2(vW.x+vW.z,vW.y)*.8+vec2(0.,-uT*.06)).g*.6+cn.r*.4,h=smoothstep(.55,.68,m);diffuseColor.rgb=mix(diffuseColor.rgb*.55,vec3(lu*.4),.4);totalEmissiveRadiance=totalEmissiveRadiance*.6+(mix(vec3(.2,.03,.0),vec3(1.1,.3,.03),h)*(h*.8+.2)+vec3(.8,.22,.02)*fz)*(.85+.15*sin(uT*11.));}
  totalEmissiveRadiance+=cB.x*fz*vec3(1.2,.85,.3)*(.8+.2*sin(uT*2.));
  if(cA.x>0.){float cr=smoothstep(.03,.0,abs(cn.r-.5)),ri=smoothstep(.45,.7,cn.g+max(0.,normal.y)*.2);vec3 ice=mix(vec3(.26,.53,.76),vec3(.84,.96,1.),clamp(ri*.7+cr*.6,0.,1.));diffuseColor.rgb=mix(diffuseColor.rgb,ice*(.5+lu),.86);totalEmissiveRadiance=le*vec3(.35,.8,1.2)+fz*vec3(.25,.55,.75)*(.2+.8*uDay);}
  if(cA.w>0.){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.8,.95),.6);totalEmissiveRadiance+=vec3(.3,.55,.75)*fz*(.25+.75*uDay);diffuseColor.a=.16+.62*fz+.1*smoothstep(.75,1.,sin(vW.y*7.-uT*1.8));}}`;

// Points: how many, how they mix, whether they belong to the head, where each one is (k runs 0..1 over its life), and what it looks like (p goes -1..1).
const GLOW = 1, PUFF = 'a=smoothstep(1.,.1,length(p));';
const FLOAT = {
  [POISON]: [18, 0, 0, 'float k=fract(uT*(.22+s.z*.2)+s.w),g=s.y*6.283;q=vec3(sin(g+k*2.)*(.26+.16*s.x),k*1.12,cos(g+k*2.)*(.26+.16*s.x));sz=.05+.07*s.z;c=mix(vec3(.42,.8,.12),vec3(.75,1.,.3),s.x)*tone;a0=smoothstep(0.,.12,k)*(1.-smoothstep(.85,1.,k))*.95;', 'float l=length(p);a=smoothstep(1.,.86,l)*(.35+.65*smoothstep(.45,.9,l));a=max(a,smoothstep(.3,.1,length(p-vec2(-.35,.4))));'],
  [FROZEN]: [12, GLOW, 0, 'float k=fract(uT*(.1+s.z*.08)+s.w),g=s.y*6.283+k*1.5;q=vec3(sin(g)*(.4+.2*s.x),1.25*(1.-k),cos(g)*(.4+.2*s.x));sz=.07+.05*s.z;c=vec3(.8,.95,1.)*tone;a0=smoothstep(0.,.15,k)*(1.-smoothstep(.8,1.,k));', 'float l=length(p),g=atan(p.y,p.x),m=abs(sin(g*3.))*l;a=smoothstep(.17,.05,m)*smoothstep(1.,.8,l);a=max(a,smoothstep(.12,.03,abs(l-.5))*.6);'],
  [STUNNED]: [4, 0, 1, 'float g=n*1.5708+uT*2.6;q=vec3(sin(g)*.3,.06+.035*sin(uT*3.+n*2.),cos(g)*.3);sz=.17;c=vec3(1.,.8,.22)*(.55+.45*tone);a0=1.;', 'float g=atan(p.x,p.y),r=length(p),w=abs(mod(g+.6283,1.2566)-.6283),e=.356-r*(cos(w)*.375+sin(w)*.927);a=smoothstep(.0,.05,e);c2=mix(vec3(.4,.19,.02),c2,smoothstep(.06,.12,e));'],
  [AFRAID]: [7, 0, 1, 'float k=fract(uT*(.8+s.z*.3)+s.w),g=s.y*6.283;q=vec3(sin(g)*(.2+.26*k),-.08+.26*k-.42*k*k,cos(g)*(.2+.26*k));sz=.085;c=vec3(.55,.8,1.)*tone;a0=smoothstep(0.,.1,k)*(1.-smoothstep(.75,1.,k));', 'vec2 e=vec2(p.x,p.y+.25);float w=e.y>0.?mix(.55,.02,clamp(e.y/1.15,0.,1.)):sqrt(max(0.,.3025-e.y*e.y));a=smoothstep(w+.06,w-.06,abs(e.x))*step(-.58,e.y);c2=mix(c2,vec3(1.),smoothstep(.2,.05,length(e-vec2(-.16,-.05)))*.8);'],
  [CHARMED]: [7, 0, 0, 'float k=fract(uT*.24+n/7.),g=s.y*6.283;q=vec3(sin(g+uT*.5)*.36+sin(uT*2.+n)*.04,.45+k*.95,cos(g+uT*.5)*.36);sz=mix(.09,.17,k)*(.8+.4*s.z);c=mix(vec3(1.,.2,.42),vec3(1.,.5,.68),s.x)*(.5+.5*tone);a0=smoothstep(0.,.12,k)*(1.-smoothstep(.75,1.,k));', 'vec2 e=vec2(p.x,p.y+.12)*1.28;float f=e.x*e.x+e.y*e.y-1.;f=f*f*f-e.x*e.x*e.y*e.y*e.y;a=smoothstep(.06,-.06,f);c2=mix(c2,vec3(1.),smoothstep(.3,.08,length(e-vec2(-.48,.42)))*.6);'],
  [BLIND]: [20, 0, 1, 'float g=n*.314+uT*(.5+.3*s.z);q=vec3(sin(g)*(.17+.1*s.x),-.24+(s.z-.5)*.17,cos(g)*(.17+.1*s.x));sz=.26+.1*s.y;c=mix(vec3(.03,.02,.06),vec3(.13,.08,.2),s.x);a0=.62;', PUFF],
  [UNSEEN]: [9, GLOW, 0, 'float k=fract(uT*.3+s.w),g=s.y*6.283;q=vec3(sin(g)*.36*s.x,.1+s.z*1.,cos(g)*.36*s.x);sz=.13*sin(k*3.1416);c=vec3(.75,.92,1.);a0=sin(k*3.1416)*.9;', 'a=max(smoothstep(.12,.0,abs(p.x))*(1.-abs(p.y)),smoothstep(.12,.0,abs(p.y))*(1.-abs(p.x)));'],
  [OUT]: [3, 0, 1, 'float k=fract(uT*.28+n/3.);q=vec3(.1+.2*k+sin(uT*1.6+n)*.03,.08+k*.62,0.);sz=mix(.1,.26,k);c=vec3(.88,.92,1.)*(.55+.45*tone);a0=smoothstep(0.,.12,k)*(1.-smoothstep(.7,1.,k));', 'float t=max(abs(p.x)-.62,abs(abs(p.y)-.56)-.13),d=max(abs(p.x-p.y*1.0)*.75-.14,abs(p.y)-.6);t=min(t,d);a=smoothstep(.17,.1,t);c2=mix(vec3(.1,.1,.22),c2,smoothstep(.06,.0,t));'],
  [FOCUS]: [8, 0, 0, 'float g=n*.7854-uT*.9;q=vec3(sin(g)*.56,.52+.16*sin(uT*1.3+n*1.7),cos(g)*.56);sz=.12;c=vec3(.5,.4,1.);a0=1.;', 'float l=length(p);a=smoothstep(1.,.0,l);a=a*a+smoothstep(.35,.15,l);c2=mix(c2,vec3(1.),smoothstep(.35,.1,l));'],
  [BLESSED]: [16, GLOW, 0, 'float k=fract(uT*(.16+s.z*.14)+s.w),g=s.y*6.283+uT*.4;q=vec3(sin(g)*(.28+.2*s.x),k*1.35,cos(g)*(.28+.2*s.x));sz=.05+.05*s.z;c=vec3(1.,.82,.38);a0=smoothstep(0.,.2,k)*(1.-k);', 'a=smoothstep(1.,.0,length(p));a*=1.6;'],
  [BURNING]: [120, GLOW, 0, 'float k=fract(uT*(.8+s.z*.6)+s.w),g=s.y*6.283,r=(.2+sqrt(s.x)*.22)*(1.-k*.5),e=step(.86,s.z);q=vec3(sin(g)*r+sin(uT*3.+s.w*30.)*.05*k,fract(s.w*7.31)*.62+k*(.5+s.z*.35+e*.5),cos(g)*r+cos(uT*2.6+s.z*30.)*.05*k);sz=mix(mix(.3,.06,k),.035,e);c=mix(vec3(1.,.62,.14),vec3(.85,.12,.01),smoothstep(.1,.8,k));a0=smoothstep(0.,.12,k)*(1.-k)*mix(.62,1.,e);', PUFF],
};

const bake = (g, m) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m); g.deleteAttribute('uv'); return g; }, M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
const flat = l => { const g = mergeGeometries(l); g.computeVertexNormals(); return g; };
const ICE = () => { // a block that closes round the figure, and spikes that grew out of the ground
  const hull = new THREE.CylinderGeometry(0.27, 0.42, 1.12, 7, 3), p = hull.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.round(Math.atan2(x, z) / 0.8976), n = Math.sin(a * 12.9 + Math.round(y * 9) * 4.1) * 43.7, k = 1 + ((n - Math.floor(n)) - 0.5) * 0.24; if (Math.hypot(x, z) > 0.01) { p.setX(i, x * k); p.setZ(i, z * k); } }
  return flat([bake(hull, M4(0, 0.55, 0)), ...Array.from({ length: 9 }, (_, i) => { const a = i * 0.698 + (i % 2) * 0.2, h = [0.5, 0.26, 0.38][i % 3]; return bake(new THREE.ConeGeometry(0.075 + h * 0.08, h, 5), M4(Math.sin(a) * 0.4, h * 0.42, Math.cos(a) * 0.4, 0.32, a, 0)); })]);
};
const CHAIN = () => { const l = [], ring = new THREE.TorusGeometry(0.036, 0.0125, 5, 10); for (const [y, r, t, s] of [[0.28, 0.31, 0.2, 0], [0.47, 0.3, -0.24, 0.4], [0.62, 0.27, 0.18, 0.9]]) { const n = Math.round(r * 6.283 / 0.075); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + s; l.push(bake(ring.clone(), M4(Math.sin(a) * r, y + Math.sin(a + s) * t * r, Math.cos(a) * r, i % 2 ? 1.45 : 0.1, a, 0, 1.45, 1, 1))); } } return flat(l); };

const tip = (g, tall) => { const a = 1.57 + Math.atan(0.28 / tall), r = 0.42; g.rotation.z = a; g.position.set(r * Math.cos(a) + tall * 0.5, r * Math.sin(a), 0); }; // as in scene.js, lie()

export class Afflictions {
  constructor(st) { this.st = st; this.made = new Map(); this.px = { value: 1 }; this.tone = { value: 1 }; this.on = new Set(); }
  share(k, f) { let v = this.made.get(k); if (!v) this.made.set(k, v = f()); return v; }
  floats(i) {
    const [n, glow, , where, look] = FLOAT[i], [g, m] = this.share('f' + i, () => {
      const g = new THREE.BufferGeometry(), r = k => { const v = Math.sin(k * 78.233 + i * 3.7) * 43758.5453; return v - Math.floor(v); }; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('s', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, (_, k) => r(k + 1)), 4)); g.setAttribute('n', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, k) => k), 1));
      return [g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uT: this.st.u.uT, px: this.px, tone: this.tone }, vertexShader: `attribute vec4 s;attribute float n;uniform float uT,px,tone;varying vec3 vC;varying float vA;void main(){vec3 q,c;float sz,a0;${where}vec4 v=modelViewMatrix*vec4(q,1.);gl_PointSize=min(sz*px/-v.z,300.);gl_Position=projectionMatrix*v;vC=c;vA=a0;}`, fragmentShader: `varying vec3 vC;varying float vA;void main(){vec2 p=vec2(gl_PointCoord.x*2.-1.,1.-gl_PointCoord.y*2.);vec3 c2=vC;float a=0.;${look}a*=vA;if(a<.01)discard;gl_FragColor=vec4(c2,min(a,1.));}` })];
    }), o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
  }
  thing(k) {
    const st = this.st, [g, m] = this.share(k, () => k === 'ice' ? [ICE(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tone: this.tone }, vertexShader: 'varying vec3 vN,vP,vL;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vP=p.xyz;vL=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float tone;varying vec3 vN,vP,vL;void main(){vec3 n=normalize(vN),v=normalize(-vP);float d=abs(dot(n,v)),f=pow(1.-d,2.2),g=pow(max(0.,dot(normalize(vL),normalize(vec3(.4,.75,.5)))),3.),h=.5+.5*sin(vL.x*9.+vL.z*7.+vL.y*5.);vec3 c=mix(vec3(.42,.74,.92),vec3(.93,.99,1.),clamp(f*.8+g*.7,0.,1.))*tone;gl_FragColor=vec4(c,clamp(.13+.16*h+.6*f+.35*g,0.,.85));}' })]
      : k === 'chain' ? [CHAIN(), st.patch(new THREE.MeshPhongMaterial({ color: 0x5d626c, specular: 0x8a94a4, shininess: 40, emissive: 0x14161a }), { mini: 1 })]
      : k === 'halo' ? [new THREE.TorusGeometry(0.19, 0.02, 8, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd766 })]
      : [new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { uT: st.u.uT }, vertexShader: 'varying vec2 v;void main(){v=position.xz/.85;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uT;varying vec2 v;void main(){float l=length(v),g=atan(v.x,v.y)+uT*.35,a=smoothstep(.025,.0,abs(l-.95))+smoothstep(.02,.0,abs(l-.7));float s=g*12./6.2832,i=floor(s),f=fract(s)-.5,h=fract(sin(i*12.98)*437.5),y=(l-.825)/.125;if(abs(y)<.72){float w=.05,gl=smoothstep(w,.0,abs(f-(h-.5)*.3)*.55)+smoothstep(w*3.,.0,abs(y-(h*2.-1.)*.5+f*2.*(h>.5?1.:-1.)))*step(abs(f),.24);a+=clamp(gl,0.,1.)*.9;}
          float t=atan(v.x,v.y)-uT*.5,q=l*cos(mod(t,2.0944)-1.0472);float u=l*cos(mod(t+1.0472,2.0944)-1.0472);a+=(smoothstep(.018,.0,abs(q-.35))+smoothstep(.018,.0,abs(u-.35)))*step(l,.7)*.7;a+=.1*smoothstep(1.,.3,l);if(a<.01)discard;gl_FragColor=vec4(mix(vec3(.36,.24,.95),vec3(.8,.75,1.),smoothstep(.5,1.,a)),min(a,1.)*(.8+.2*sin(uT*2.)));}` })]), o = new THREE.Mesh(g, m); o.renderOrder = k === 'ice' ? 4 : 3; if (k === 'chain') o.castShadow = o.receiveShadow = true; return o;
  }
  /** Brings a mini in line with its conditions. Called for every change; does nothing when there is none. */
  put(e, m, [tall, wide]) {
    const has = i => !!m?.cd?.includes(i), down = !!m && (m.hp <= 0 || has(OUT)), key = m?.cd?.length && e.body ? m.cd.join() + down + e.body.uuid : ''; if ((e.ill || '') === key) return; e.ill = key;
    for (const [o, own, shade] of e.skins || []) { o.material.dispose(); o.material = own; o.castShadow = shade; o.layers.enable(2); } e.skins = null; if (e.aura) { e.tip.remove(e.aura); e.aura = e.halo = null; } if (e.body) e.body.position.x = 0; this.on.delete(e); this.st.shadow(); if (!key) return; this.on.add(e); e.shy = has(AFRAID) && !has(FROZEN) && !down;
    const U = { cA: { value: new THREE.Vector4(has(FROZEN), has(POISON), has(BURNING), has(UNSEEN)) }, cB: { value: new THREE.Vector4(has(BLESSED), has(CHARMED), has(AFRAID), has(OUT)) } };
    if (m.cd.some(i => ![STUNNED, BOUND, BLIND, FOCUS].includes(i))) { e.skins = []; e.body.traverse(o => { if (!o.isMesh || Array.isArray(o.material)) return; e.skins.push([o, o.material, o.castShadow]); o.material = this.skin(o.material, U, has(UNSEEN)); if (has(UNSEEN)) { o.castShadow = false; o.layers.disable(2); } }); }
    const A = e.aura = new THREE.Group(), body = new THREE.Group(), air = new THREE.Group(), head = new THREE.Group(); A.add(body, air, head); e.tip.add(A); body.position.y = air.position.y = 0.07; body.scale.set(wide, tall, wide); if (down) { const p = new THREE.Group(); p.add(body); A.add(p); tip(p, tall); } air.scale.set(wide, tall * (down ? 0.5 : 1), wide); if (down) air.scale.x *= 1.5; down ? head.position.set(-tall * 0.5, 0.4, 0) : head.position.set(0, tall + 0.09, 0); head.scale.setScalar(Math.max(1, wide));
    for (const i of m.cd) if (FLOAT[i]) (FLOAT[i][2] ? head : air).add(this.floats(i)); if (has(FROZEN)) body.add(this.thing('ice')); if (has(BOUND)) body.add(this.thing('chain')); if (has(BLESSED)) { head.add(e.halo = this.thing('halo')); e.halo.position.y = 0; } if (has(FOCUS)) { const r = this.thing('rune'); r.position.y = 0.05; A.add(r); }
  }
  skin(own, U, glass) {
    const m = this.st.patch(own.clone(), { mini: 1, ill: 1 }, 0, own.userData.sat || 1), was = m.onBeforeCompile; if (glass) { m.transparent = true; m.depthWrite = true; }
    m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); Object.assign(sh.uniforms, U); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 cA,cB;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + SKIN); }; return m;
  }
  frame() {
    if (!this.on.size) return; const st = this.st, t = st.u.uT.value; this.px.value = st.r.domElement.height / (2 * Math.tan(st.cam.fov * Math.PI / 360)); this.tone.value = 0.35 + 0.65 * st.u.uDay.value; if (st.calm) return;
    for (const e of this.on) { if (e.halo) e.halo.position.y = Math.sin(t * 1.8) * 0.02; if (e.shy && e.body) e.body.position.x = Math.sin(t * 46) * 0.011 * (0.6 + 0.4 * Math.sin(t * 3)); }
  }
}
