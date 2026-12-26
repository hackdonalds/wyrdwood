// Contact shading. A half-size depth picture of the scene tells each pixel how
// enclosed it is; the materials then darken their creases with it. It is redrawn
// only when the view or the scene changes.
import * as THREE from 'three';
const VS = 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}';
const LIN = 'uniform highp sampler2D dep;uniform vec2 nf;float lin(ivec2 p){float d=texelFetch(dep,clamp(p,ivec2(0),textureSize(dep,0)-1),0).r;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}';

export class AO {
  constructor(r, u) {
    this.r = r; this.u = u; this.on = this.can = !!(r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float')); this.scale = 0.5; this.key = ''; this.size = new THREE.Vector2(); this.prev = new THREE.Matrix4();
    const o = { depthBuffer: false, format: THREE.RGFormat, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false };
    this.d = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); this.d.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.a = new THREE.WebGLRenderTarget(4, 4, o); this.b = new THREE.WebGLRenderTarget(4, 4, o);
    const mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
    this.shade = mat({ dep: { value: this.d.depthTexture }, nf: { value: new THREE.Vector2() }, pr: { value: new THREE.Vector3() } }, `${LIN}varying vec2 q;uniform vec3 pr;
      vec3 at(ivec2 p,vec2 s){float z=lin(p);return vec3(((vec2(p)+.5)/s*2.-1.)*pr.xy*z,-z);}
      void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec2 s=vec2(textureSize(dep,0));vec3 c=at(p,s);float z=-c.z;if(z>150.){gl_FragColor=vec4(1.,z,0.,1.);return;}
        vec3 l=c-at(p-ivec2(1,0),s),r=at(p+ivec2(1,0),s)-c,d=c-at(p-ivec2(0,1),s),t=at(p+ivec2(0,1),s)-c;vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(t.z)?d:t));
        float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,near=0.,wide=0.;
        for(int i=0;i<10;i++){float k=(float(i)+.5)/10.;bool w=i%2==1;float R=w?1.25:.34,px=min(R*pr.z/z,w?90.:46.)*mix(.12,1.,k);float an=ph+float(i)*2.399963;vec2 o=vec2(cos(an),sin(an))*px;ivec2 e=p+ivec2(o+sign(o)*.5);if(e.x<0||e.y<0||e.x>=int(s.x)||e.y>=int(s.y))continue;
          vec3 v=at(e,s)-c;float vv=dot(v,v),vn=dot(v,n)-.004*z*.12-.006,f=max(0.,1.-vv/(R*R));float h=f*max(0.,vn/(sqrt(vv)+.015));if(w)wide+=h;else near+=h;}
        float ao=clamp(1.-near/5.*1.75,0.,1.)*clamp(1.-wide/5.*1.45,0.,1.);gl_FragColor=vec4(ao,z,0.,1.);}`);
    this.blur = mat({ src: { value: null }, dir: { value: new THREE.Vector2() } }, `uniform sampler2D src;uniform vec2 dir;void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(src,0)-1;vec2 c=texelFetch(src,p,0).rg;float a=c.r*.3,w=.3;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 t=texelFetch(src,clamp(p+ivec2(dir)*i,ivec2(0),m),0).rg;float k=(.26-.05*abs(float(i)))*max(0.,1.-abs(t.g-c.g)/(.05+.012*c.g));a+=t.r*k;w+=k;}gl_FragColor=vec4(a/w,c.g,0.,1.);}`);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.shade); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
  }
  pass(m, t) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.qs, this.qc); }
  // swap(true) dresses the scene in its depth materials, swap(false) puts it back
  draw(scene, cam, swap, stale) {
    const u = this.u; u.uAOk.value = this.on ? 1 : 0; if (!this.on) return; const r = this.r; r.getDrawingBufferSize(this.size); const w = Math.max(4, this.size.x * this.scale | 0), h = Math.max(4, this.size.y * this.scale | 0), fit = this.d.width === w && this.d.height === h;
    if (!stale && fit && this.prev.equals(cam.matrixWorld)) return; this.prev.copy(cam.matrixWorld); if (!fit) for (const t of [this.d, this.a, this.b]) t.setSize(w, h);
    const sm = r.shadowMap.needsUpdate, L = cam.layers.mask; r.shadowMap.needsUpdate = false; cam.layers.set(2); swap(true); r.setRenderTarget(this.d); { const f = r.properties.get(this.d).__webglFramebuffer; if (f && f !== this.bare) { this.bare = f; const g = r.getContext(); g.drawBuffers([g.NONE]); } } /* only the depth is used, so no colour is written */ r.setClearColor(0, 1); r.clear(); r.render(scene, cam); swap(false); cam.layers.mask = L;
    const t = Math.tan(cam.fov * Math.PI / 360); this.shade.uniforms.nf.value.set(cam.near, cam.far); this.shade.uniforms.pr.value.set(t * cam.aspect, t, h / (2 * t)); this.pass(this.shade, this.a);
    const B = this.blur.uniforms; B.src.value = this.a.texture; B.dir.value.set(1, 0); this.pass(this.blur, this.b); B.src.value = this.b.texture; B.dir.value.set(0, 1); this.pass(this.blur, this.a); r.setRenderTarget(null); r.shadowMap.needsUpdate = sm; u.uAO.value = this.a.texture; u.uAOs.value.set(w / this.size.x, h / this.size.y);
  }
}
