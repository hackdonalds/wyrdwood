// Shared lighting pieces for the material shaders, all worked out per pixel from a
// handful of colours: no extra textures and no extra passes.
import * as THREE from 'three';

// What a surface sees in a given direction: ground, haze at the horizon, zenith, and a bloom round the sun.
export const SKYFN = `uniform vec3 uEnvG,uEnvH,uEnvZ,uEnvS,uSunD,uCool,uWarm,uBounce,uGradeS,uGradeH;uniform vec2 uSoft;
  vec3 env(vec3 d){vec3 c=mix(uEnvH,uEnvZ,smoothstep(0.,.75,d.y));c=mix(c,uEnvG,smoothstep(.06,-.22,d.y));float s=max(0.,dot(d,uSunD));return c+uEnvS*(s*s*s*s*s*.22+smoothstep(.93,1.,s)*.9);}`;

// Sun shadows, sharp where things touch and softer the further the shadow falls.
// Five looks find how far away the blocker is; only the edges of a shadow need the other eight.
export const SHADOW = THREE.ShaderChunk.shadowmap_pars_fragment.replace('float getShadow(', 'float getShadowPlain(').replace(/#endif\s*$/, `
  float getShadow(sampler2D map,vec2 size,float strength,float bias,float radius,vec4 c){
    c.xyz/=c.w;c.z+=bias;
    // follow the slope of the surface while looking around, or steep faces would shade themselves
    vec3 dx=dFdx(c.xyz),dy=dFdy(c.xyz);float det=dx.x*dy.y-dx.y*dy.x;vec2 g=abs(det)<1e-12?vec2(0.):clamp(vec2(dy.y*dx.z-dx.y*dy.z,dx.x*dy.z-dy.x*dx.z)/det,-1.4,1.4);if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;
    float px=1./size.x,turn=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),far=0.,n=0.,wide=max(2.5*px,uSoft.y*.16);
    vec2 e=vec2(cos(turn),sin(turn));const mat2 T=mat2(-.73736,.67549,-.67549,-.73736); // golden angle: each look is the last one turned
    float R=1.8*px,s=0.;
    if(uSoft.x>.5){for(int i=0;i<5;i++){vec2 o=e*(sqrt((float(i)+.5)/5.)*wide);e=T*e;float z=c.z+dot(o,g),d=unpackRGBAToDepth(texture2D(map,c.xy+o)),h=step(d,z-.0004);far+=(z-d)*h;n+=h;}
      if(n<.5&&texture2DCompare(map,c.xy,c.z-.0002)>.5)return 1.;if(n>4.5)return 1.-strength; // open sun or deep shade: only edges need the rest
      R=clamp(far/max(n,1.)*94.*.05*uSoft.y,1.3*px,wide);}
    for(int i=0;i<8;i++){vec2 o=e*(sqrt((float(i)+.5)/8.)*R);e=T*e;s+=texture2DCompare(map,c.xy+o,c.z+dot(o,g)-R*.06);}
    return mix(1.,smoothstep(.0,1.,s/8.),strength);}
#endif
`);

// Runs after three.js has added up its own lights.
export function ambience(f) {
  const std = f.detail || f.ground || f.water;
  return `{vec3 V=normalize(vViewPosition);
    // shade takes its colour from the side of the sky it faces
    float side=dot(wN.xz,normalize(uSunD.xz+1e-4))*.5+.5;reflectedLight.indirectDiffuse*=mix(mix(uCool,uWarm,side),vec3(1.),max(0.,wN.y)*.6);
    ${f.water || f.ground || f.tuft ? '' : `// light thrown back up by grass, earth, snow or floorboards
    if(wN.y<.9&&vW.y<3.){vec3 sp=texture2D(uSplat,(vW.xz-(-4.))/40.).rgb;float in1=smoothstep(.9,.98,sp.b);vec3 gc=mix(mix(vec3(.17,.23,.055),vec3(.30,.22,.13),max(sp.r,sp.b*.6*(1.-in1))),vec3(.27,.15,.075),in1);gc=mix(gc,vec3(.62,.68,.78),uSnow*(1.-in1));float up=clamp(.55-.55*wN.y,0.,1.)*exp(-max(0.,vW.y)*1.15);reflectedLight.indirectDiffuse+=diffuseColor.rgb*gc*uBounce*up*mix(1.,.55,in1);}`}
    ${f.leaf ? `#if NUM_DIR_LIGHTS>0
    // sun through the leaves
    {vec3 L=directLight.direction;float through=max(0.,-dot(normal,L))*.55+.9*pow(max(0.,dot(-V,normalize(L+normal*.35))),2.);reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.25,1.3,.42)*through*.3*(1.-snK);}
    #endif` : ''}
    // under the lifted roof of an opened house moon and sky stay out, and the walls hand the lamplight on
    if(inK>.001){float nt=1.-uDay;reflectedLight.directDiffuse*=1.-inK*mix(.12,.86,nt);float lm=dot(reflectedLight.indirectDiffuse,vec3(.3,.5,.2));reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,lm*mix(vec3(1.),vec3(1.34,.94,.60),min(1.,nt*1.3)),inK*.9);}
    ${f.mini ? `// a rim of sky so minis stand out from the ground at any hour
    {float rim=pow(1.-clamp(dot(normal,V),0.,1.),2.5)*(.35+.65*max(0.,wN.y+.3));totalEmissiveRadiance+=(diffuseColor.rgb+.1)*(uEnvH*.95+uEnvS*.5+vec3(.18,.25,.42)*(1.-uDay))*rim*2.;
    float nv=clamp(dot(normal,V),0.,1.);totalEmissiveRadiance+=(diffuseColor.rgb*vec3(.5,.56,.7)+vec3(.012,.016,.028))*nv*(1.-uDay)*(1.-snK*.6)*${f.ring ? '1.1' : '.62'};}` : ''}
    ${std && !f.water ? `#if NUM_DIR_LIGHTS>0
    // hollows in the surface go dark before the surface itself turns away from the sun
    {float nd=clamp(dot(normal,directLight.direction),0.,1.);reflectedLight.directDiffuse*=mix(1.,clamp(nd+micro*micro*2.-1.,0.,1.),.75)*smoothstep(.02,.16,dot(nonPerturbedNormal,directLight.direction));}
    #endif` : ''}
    ${std && !f.water ? `// a little of the sky in every surface, more at a glance and on anything smooth
    {float nv=clamp(dot(normal,V),0.,1.),gz=1.-nv;gz*=gz;gz*=gz;float sm=1.-roughnessFactor;if(gz>.03||sm>.3){vec3 r=inverseTransformDirection(reflect(-V,normalize(mix(nonPerturbedNormal,normal,.35+.6*sm))),viewMatrix);totalEmissiveRadiance+=env(r)*(.012+.55*gz)*(.10+sm*sm*1.5)*(1.-snK*.6);}}` : ''}
  }`;
}
// Soft halos round flames, lanterns and lit windows: one small sprite each.
export class Halos {
  constructor(st) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.max = 260; this.a = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.k = new THREE.InstancedBufferAttribute(new Float32Array(this.max), 1); g.setAttribute('at', this.a); g.setAttribute('kind', this.k); this.dim = new THREE.InstancedBufferAttribute(new Float32Array(this.max), 1); g.setAttribute('dim', this.dim); g.instanceCount = 0;
    const u = st.u; this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uT: u.uT, uLamp: u.uLamp, uFogT: u.uFogT, uFogA: u.uFogA, uMist: u.uMist }, vertexShader: `attribute vec4 at;attribute float kind,dim;uniform float uT,uLamp,uFogA,uMist;uniform sampler2D uFogT;varying vec2 p;varying vec3 c;
      void main(){p=position.xy;vec3 w=at.xyz,V=normalize(cameraPosition-w);float hid=smoothstep(.5,.7,texture2D(uFogT,w.xz/32.).r)*uFogA;float fl=kind>1.5?.88+.12*sin(uT*9.+w.x*3.)*sin(uT*5.3+w.z):1.;w+=V*(kind>.5?.12:.3);vec4 q=viewMatrix*vec4(w,1.);q.xy+=p*at.w*(1.+uMist*.7)*(1.+smoothstep(16.,34.,-q.z)*.7);gl_Position=projectionMatrix*q;
      c=(kind>1.5?vec3(1.,.46,.13)*.42:kind>1.25?vec3(.3,.6,1.)*.42:kind>1.15?vec3(.8,.32,1.)*.42:kind>1.05?vec3(.3,1.,.45)*.36:kind>.5?vec3(1.,.62,.27)*.42:vec3(1.,.66,.32)*.17)*fl*(1.-hid)*uLamp*dim*(.62+uMist*.5);}`, fragmentShader: 'varying vec2 p;varying vec3 c;void main(){float d=max(0.,1.-length(p));gl_FragColor=vec4(c*d*d*(.35+.65*d)*.62,0.);}' })); this.m.frustumCulled = false; this.m.renderOrder = 4; this.u = u; st.s.add(this.m);
  }
  set(list) { const n = Math.min(this.max, list.length); for (let i = 0; i < n; i++) { const [x, y, z, r, k] = list[i]; let m = 0; for (let j = 0; j < n; j++) { const q = list[j]; if (j !== i && q[4] && k) m += Math.max(0, 1 - Math.hypot(q[0] - x, q[1] - y, q[2] - z) / 0.9); } const s = 1 / (1 + 1.5 * m); this.a.setXYZW(i, x, y, z, r * (0.55 + 0.45 * s)); this.k.setX(i, k); this.dim.setX(i, s); } this.g.instanceCount = n; this.a.needsUpdate = this.k.needsUpdate = this.dim.needsUpdate = true; }
  tick() { this.m.visible = this.u.uLamp.value > 0.02 && this.g.instanceCount > 0; }
}
// Finds the glowing parts of a finished model: [x, y, z, halo size, 0 window | 1 lamp | 2 fire].
export function glowsOf(g) {
  const out = [], P = g.p, D = g.dt, C = g.c; let q = null;
  for (let i = 0; i < g.n; i++) { const m = D[i * 4 + 2]; if (m !== 5) { q = null; continue; } const w = D[i * 4 + 3] > 0 && D[i * 4 + 3] & 1 ? 0 : 1, r = C[i * 4], G = C[i * 4 + 1], b = C[i * 4 + 2], hue = !w ? 0 : b > r && b > G ? 1.3 : r > G * 1.5 && b > G * 1.3 ? 1.2 : G > r * 1.2 ? 1.1 : 1; if (!w && C[i * 4] <= C[i * 4 + 2]) { q = null; continue; } const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (!q || q.k !== hue || Math.hypot(x - q.x, y - q.y, z - q.z) > 0.5) out.push(q = { k: hue, x, y, z, a: [x, y, z], b: [x, y, z] }); for (let j = 0; j < 3; j++) { const v = P[i * 3 + j]; if (v < q.a[j]) q.a[j] = v; if (v > q.b[j]) q.b[j] = v; } }
  return out.map(q => { const r = Math.hypot(...q.a.map((v, i) => q.b[i] - v)); return [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2, (q.a[2] + q.b[2]) / 2, q.k ? Math.min(0.75, 0.22 + r * 1.9) : 0.32 + r * 0.75, q.k]; });
}
