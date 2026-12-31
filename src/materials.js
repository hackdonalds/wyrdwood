// The surfaces of the world, painted once by the graphics chip when the game loads.
// Every layer tiles. matA: colour multiplier (half of it, so 0.5 leaves the vertex colour alone) and height.
// matB: normal, roughness, cavity.
import * as THREE from 'three';
// Layers of the texture: stone: 0, wood: 1, plaster: 2, tile: 3, soil: 4, grass: 5, metal: 6.
const N = 512, NL = 7, VS = 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}';
const LIB = `varying vec2 q;uniform float layer;
uint H(uvec2 v){v=v*uvec2(1597334673u,3812015801u);uint n=(v.x^v.y)*1597334673u;n^=n>>15;return n*2246822519u;}
float h1(vec2 i,float s){return float(H(uvec2(ivec2(i))+uvec2(uint(s)*131u,uint(s)*977u))>>8)/16777215.;}
vec2 h2(vec2 i,float s){return vec2(h1(i,s),h1(i,s+57.));}
float vn(vec2 p,vec2 r,float s){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,r),b=mod(i+1.,r);return mix(mix(h1(a,s),h1(vec2(b.x,a.y),s),f.x),mix(h1(vec2(a.x,b.y),s),h1(b,s),f.x),f.y);}
float fb(vec2 u,vec2 r,float s,int n){float a=.5,t=0.,w=0.;for(int i=0;i<n;i++){t+=a*vn(u*r,r,s+float(i));w+=a;a*=.5;r*=2.;}return t/w;}
// nearest and second nearest scattered point, and the nearest one's own number
vec4 wo(vec2 u,vec2 r,float s,float j){vec2 p=u*r,i=floor(p),f=p-i,id=vec2(0.);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,r),o=g+.5+(h2(c,s)-.5)*j-f;float d=dot(o,o);if(d<a){b=a;a=d;id=c;}else if(d<b)b=d;}return vec4(sqrt(a),sqrt(b),h1(id,s+9.),h1(id,s+19.));}
// flat facets, as if struck with a chisel: each scattered point owns a tilted plane
float facet(vec2 u,vec2 r,float s){vec2 p=u*r,i=floor(p),f=p-i;float m=-9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,r),o=g+.5+(h2(c,s)-.5)*.9-f,t=h2(c,s+31.)-.5;m=max(m,.42*h1(c,s+77.)-dot(o,o)*.34+dot(o,t)*.55);}return m;}`;
const PAINT = `${LIB}
vec4 stone(vec2 u){vec2 w=u+.02*(vec2(fb(u,vec2(5.),1.,3),fb(u,vec2(5.),7.,3))-.5);
  float f=facet(w,vec2(7.),3.),f2=facet(w,vec2(17.),5.),big=fb(u,vec2(3.),11.,4),gr=vn(u*128.,vec2(128.),13.)*.5+vn(u*70.,vec2(70.),14.)*.5;
  vec4 p=wo(w,vec2(26.),17.,.9);float pit=step(.8,p.z)*smoothstep(.34,.08,p.x)*(.4+.6*p.w);vec4 e=wo(w,vec2(5.),19.,.8);float crack=smoothstep(.045,.0,e.y-e.x)*smoothstep(.55,.7,fb(u,vec2(4.),23.,3))*.8;
  float h=.5+f*.72+f2*.2+(gr-.5)*.07+(big-.5)*.25-pit*.2-crack*.22;
  float v=.70+.34*smoothstep(.15,.95,h)+.22*(big-.5)+.16*(gr-.5)-.3*pit-.34*crack+.07;float lich=smoothstep(.6,.72,fb(u,vec2(6.),29.,4));
  vec3 c=v*mix(vec3(1.03,1.,.95),vec3(.96,1.,1.05),smoothstep(.35,.65,fb(u,vec2(4.),31.,3)));c=mix(c,v*vec3(1.08,1.12,.86),lich*.45);return vec4(c*1.04,h);}
vec4 wood(vec2 u){ // grain runs along x; knots push it aside
  float y=u.y+.018*sin(6.2832*(u.x+fb(u,vec2(2.,3.),1.,2)))+.03*(fb(u,vec2(3.,5.),3.,3)-.5);vec2 k=u*vec2(3.,5.),i=floor(k),f=k-i;float kn=0.,kd=9.;
  for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 g=vec2(a,b),c=mod(i+g,vec2(3.,5.));if(h1(c,5.)<.62)continue;vec2 o=(g+.25+.5*h2(c,7.)-f)*vec2(1.5,1.);float d=length(o);kd=min(kd,d);y+=.045*o.y*exp(-d*d*16.);}
  kn=smoothstep(.13,.07,kd);float ring=fb(vec2(u.x,y),vec2(2.,26.),9.,2),rg=.5+.5*sin(6.2832*(y*22.+ring*1.6)),fib=vn(vec2(u.x*10.,y*150.),vec2(10.,150.),11.)*.6+vn(vec2(u.x*22.,y*256.),vec2(22.,256.),12.)*.4;
  float line=smoothstep(.55,1.,rg)*(.5+.5*ring),ck=smoothstep(.72,.8,vn(vec2(u.x*5.,y*44.),vec2(5.,44.),15.))*smoothstep(.45,.6,fib);if(kd<.2){float kr=.5+.5*sin(kd*150.);line=mix(line,kr*.8,smoothstep(.2,.1,kd));}
  float big=fb(u,vec2(2.,6.),21.,3);float h=.62-line*.3+(fib-.5)*.28-ck*.45-kn*.12;float v=1.15-.34*line+.3*(fib-.5)+.36*(big-.5)-.5*ck-.34*kn;vec3 c=v*mix(vec3(1.05,1.,.92),vec3(.96,1.,1.06),big);c*=mix(vec3(1.),vec3(1.,.84,.72),max(kn,ck*.5));return vec4(c,h);}
vec4 plaster(vec2 u){float w=fb(u,vec2(3.),1.,3),r=fb(u+.12*(w-.5),vec2(5.),4.,4),sw=0.;vec2 p=u*4.,i=floor(p),f=p-i; // overlapping trowel sweeps
  for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 g=vec2(a,b),c=mod(i+g,vec2(4.)),o=g+h2(c,9.)-f;float t=h1(c,13.)*6.28;vec2 d=vec2(cos(t),sin(t));float x=dot(o,d),z=dot(o,vec2(-d.y,d.x))+x*x*.35;sw=max(sw,(.6+.4*h1(c,15.))*smoothstep(.95,.3,abs(x))*smoothstep(.44,.26,abs(z))*(.75+.6*z));}
  vec2 wq=u+.03*(vec2(fb(u,vec2(9.),17.,3),fb(u,vec2(9.),19.,3))-.5);vec4 e=wo(wq,vec2(3.),23.,.85);float cr=smoothstep(.018,.002,e.y-e.x)*smoothstep(.56,.68,fb(u,vec2(3.),29.,2))*.75;float gr=vn(u*150.,vec2(150.),31.),bl=smoothstep(.7,.78,fb(u,vec2(7.),37.,3));
  float h=.45+.17*sw+.35*(r-.5)+.018*(gr-.5)-.3*cr-.16*bl;float v=.93+.10*sw+.26*(r-.5)+.05*(gr-.5)-.36*cr-.1*bl;vec3 c=v*mix(vec3(1.),vec3(1.03,.96,.84),smoothstep(.45,.7,w));return vec4(c*1.02,h);}
vec4 tile(vec2 u){ // split slate and fired clay: thin broken layers, flecks
  float n=fb(u,vec2(4.,3.),1.,4)+.12*fb(u,vec2(14.),5.,2),l=n*7.,s=floor(l),t=smoothstep(.0,.16,l-s),h=(s+t)/8.,gr=vn(u*120.,vec2(120.),7.),st=vn(vec2(u.x*40.,u.y*7.),vec2(40.,7.),9.);vec4 p=wo(u,vec2(22.),11.,.9);float fl=step(.84,p.z)*smoothstep(.3,.1,p.x),big=fb(u,vec2(3.),15.,3);
  h=h*.75+.09*gr+.08*st-.1*fl+.05;float ed=(1.-t)*.5+.5*(1.-smoothstep(0.,.3,l-s));float v=.92+.55*(n-.55)+.14*(gr-.5)+.12*(st-.5)-.16*ed-.22*fl+.2*(big-.5);return vec4(v*mix(vec3(1.05,.99,.93),vec3(.95,1.01,1.07),big)*1.08,h);}
vec4 soil(vec2 u){vec2 w=u+.025*(vec2(fb(u,vec2(8.),1.,3),fb(u,vec2(8.),3.,3))-.5);float a=wo(w,vec2(11.),5.,.9).x,b=wo(w,vec2(27.),7.,.9).x,big=fb(u,vec2(3.),9.,4),gr=vn(u*130.,vec2(130.),11.);vec4 p=wo(u,vec2(17.),13.,.8),p2=wo(u,vec2(38.),15.,.9);
  float r=.18+.24*p.w,peb=step(.74,p.z)*smoothstep(r,r*.7,p.x),r2=.16+.2*p2.w,pb2=step(.78,p2.z)*smoothstep(r2,r2*.6,p2.x);float h=.32+.3*(1.-smoothstep(0.,.75,a))+.2*(1.-smoothstep(0.,.7,b))+.1*(gr-.5)+.22*(big-.5);
  float v=.62+.7*h+.16*(gr-.5)+.1*(big-.5);vec3 c=v*mix(vec3(1.08,.98,.86),vec3(.94,1.,1.06),big);h=mix(h,.62+.25*sqrt(max(0.,1.-p.x*p.x/(r*r))),peb);c=mix(c,vec3(1.22,1.28,1.36)*(.8+.35*p.w)*(.72+.4*(1.-p.x/r)),peb);h=mix(h,h+.14,pb2);c=mix(c,vec3(1.2,1.24,1.3)*(.7+.5*p2.w),pb2*.8);return vec4(c,h);}
vec4 grass(vec2 u){float big=fb(u,vec2(3.),1.,3),h=.12+.14*fb(u,vec2(24.),3.,2);vec3 c=vec3(.52,.56,.5)*(.8+.4*big);
  for(int L=0;L<4;L++){float s=20.+float(L)*40.;vec2 r=vec2(15.+float(L)*2.),p=u*r,i=floor(p),f=p-i;for(int y=-2;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),k=mod(i+g,r),o=f-g-h2(k,s);float n=h1(k,s+3.),len=1.1+.65*h1(k,s+5.),t=o.y/len;if(t<0.||t>1.)continue;
    float bend=(n-.5)*1.5*t+(h1(k,s+7.)-.5)*1.1*t*t,wd=.105*(1.-t*t)*(.7+.6*h1(k,s+9.)),d=abs(o.x-bend);if(d>wd)continue;float hh=.22+.17*float(L)*.8+.3*t+.1*n-.14*d/wd;if(hh>h){h=hh;float z=h1(k,s+11.);vec3 b=z<.16?vec3(1.32,1.16,1.):z<.4?vec3(.84,.92,.9):vec3(1.02,1.06,.94);c=b*(.66+.52*t+.22*(n-.5))*(1.-.2*d/wd)*(.84+.32*big);}}}
  return vec4(c*1.12,h);}
vec4 metal(vec2 u){float d=0.;for(int i=0;i<2;i++){vec4 w=wo(u+float(i)*.37,vec2(9.+float(i)*4.),3.+float(i)*8.,.8);d+=smoothstep(.75,.05,w.x)*.5;}float sc=smoothstep(.8,.9,vn(vec2(u.x*6.,u.y*180.),vec2(6.,180.),21.)),ru=smoothstep(.6,.78,fb(u,vec2(5.),25.,4)),gr=vn(u*120.,vec2(120.),27.);
  float h=.7-.38*d-.05*sc+.05*(gr-.5)*ru;vec3 c=vec3(1.06-.16*d+.12*sc);c=mix(c,vec3(1.05,.78,.58)*(.75+.3*gr),ru*.45);return vec4(c,h);}
void main(){vec4 o=layer<.5?stone(q):layer<1.5?wood(q):layer<2.5?plaster(q):layer<3.5?tile(q):layer<4.5?soil(q):layer<5.5?grass(q):metal(q);gl_FragColor=vec4(clamp(o.rgb*.5,0.,1.),clamp(o.a,0.,1.));}`;
const NORMAL = `varying vec2 q;uniform sampler2D src;uniform vec4 k;float at(ivec2 p,int x,int y){return texelFetch(src,(p+ivec2(x,y)+${N})%${N},0).a;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);float h=at(p,0,0),l=at(p,-1,0),r=at(p,1,0),d=at(p,0,-1),t=at(p,0,1);vec3 n=normalize(vec3((l-r)*k.x,(d-t)*k.x,1.));
  float m=0.;for(int i=0;i<8;i++){float a=float(i)*.7854;m+=at(p,int(round(cos(a)*7.)),int(round(sin(a)*7.)))+at(p,int(round(cos(a)*3.)),int(round(sin(a)*3.)));}
  float cv=clamp(1.+(h-m/16.)*k.w,0.,1.);gl_FragColor=vec4(n.xy*.5+.5,clamp(k.y+(.5-h)*k.z,0.,1.),cv);}`;
// bump, roughness, how much roughness follows the hollows, cavity
const LOOK = [[15, 0.84, 0.25, 2.6], [9, 0.72, 0.4, 1.8], [12, 0.92, 0.1, 2.2], [13, 0.7, 0.5, 2.4], [11, 0.97, 0, 2.2], [6, 0.9, 0.1, 1.6], [9, 0.34, 0.3, 1]];

export function paintMaterials(r) {
  const o = { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 };
  const A = new THREE.WebGLArrayRenderTarget(N, N, NL, o), B = new THREE.WebGLArrayRenderTarget(N, N, NL, { ...o, anisotropy: 2 }), half = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float');
  const T = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
  const src = { value: T.texture }, layer = { value: 0 }, k = { value: new THREE.Vector4() }, P = mat({ layer }, PAINT), C = mat({ src }, 'uniform sampler2D src;void main(){gl_FragColor=texelFetch(src,ivec2(gl_FragCoord.xy),0);}'), D = mat({ src, k }, NORMAL);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), P), s = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; s.add(quad);
  const draw = () => {
    const q = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; const go = (m, t, i = 0) => { quad.material = m; r.setRenderTarget(t, i); r.render(s, cam); };
    for (let i = 0; i < NL; i++) { layer.value = i; k.value.set(...LOOK[i]); A.texture.generateMipmaps = B.texture.generateMipmaps = i === NL - 1; go(P, T); go(C, A, i); go(D, B, i); }
    r.setRenderTarget(null); r.shadowMap.needsUpdate = q; T.dispose(); for (const m of [P, C, D]) m.dispose();
  };
  draw(); r.domElement.addEventListener('webglcontextrestored', draw); return { uMatA: { value: A.texture }, uMatB: { value: B.texture } };
}
