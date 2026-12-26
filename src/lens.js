// The camera. The world is drawn into a picture; a few tiny passes find what glows and where the
// air is lit; one last pass puts the lens in front: focus, bloom, sunlit air, film grade, grain.
import * as THREE from 'three';
const VS = 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}';

// Film response for the material shaders: bright colours lose their colour instead of clipping to neon.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*\}/, `vec3 CustomToneMapping(vec3 c){
  c*=toneMappingExposure;float l=dot(c,vec3(.2126,.7152,.0722)),m=max(c.r,max(c.g,c.b));
  c=mix(c,vec3(l),smoothstep(.5,3.4,m)*.34);                      // bleach towards white with exposure
  return clamp((c*(2.43*c+.06))/(c*(2.36*c+.62)+.115),0.,1.);}`);

const N = 5;
export class Lens {
  constructor(st) {
    this.st = st; const r = this.r = st.r, u = st.u, half = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'), type = half ? THREE.HalfFloatType : THREE.UnsignedByteType; this.size = new THREE.Vector2(); this.w = 0; this.still = false; this.plain = false;
    // Marked like a headset's picture so three.js finishes colours exactly as it does for the screen.
    this.pic = new THREE.WebGLRenderTarget(4, 4, { samples: 4, generateMipmaps: false, resolveDepthBuffer: false }); /* its depth is never read again: phones need not write it to memory */ this.pic.texture.colorSpace = THREE.SRGBColorSpace; this.pic.texture.internalFormat = 'RGBA8'; this.pic.isXRRenderTarget = true;
    const o = { depthBuffer: false, type, generateMipmaps: false }; this.dn = Array.from({ length: N - 1 }, () => new THREE.WebGLRenderTarget(4, 4, o)); this.up = Array.from({ length: N - 2 }, () => new THREE.WebGLRenderTarget(4, 4, o));
    const mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }), v = value => ({ value });
    this.k = { crisp: v(0), src: v(null), low: v(null), px: v(new THREE.Vector2()), map: v(null), sm: v(new THREE.Matrix4()), cw: v(new THREE.Matrix4()), pr: v(new THREE.Vector2()), air: v(0), focus: v(new THREE.Vector4()), bloom: v(1), airC: v(new THREE.Vector3()), look: v(new THREE.Vector4(1, 1, 0, 0)), uAO: u.uAO, uAOk: u.uAOk, uSunD: u.uSunD, uT: u.uT, uDay: u.uDay, uGradeS: u.uGradeS, uGradeH: u.uGradeH, uNoise: u.uNoise };
    // Quarter size: what glows (rgb) and how much sunlit air lies in front of each point (a)
    this.find = mat(this.k, `#include <packing>
      varying vec2 q;uniform sampler2D src,map,uNoise;uniform highp sampler2D uAO;uniform vec2 px,pr;uniform mat4 sm,cw;uniform float air,uT,uAOk;uniform vec3 uSunD;
      void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec4 c=texture2D(src,q+px*vec2(i&1,i>>1)*2.-px);vec3 l=c.rgb*c.rgb;float m=max(l.r,max(l.g,l.b));s+=l*((1.-c.a)*.75+smoothstep(.8,1.,m)*.4);}
        float a=0.;if(air>.004&&uAOk>.5){float z=texelFetch(uAO,ivec2(q*vec2(textureSize(uAO,0))),0).g;vec3 o=cw[3].xyz,d=mat3(cw)*vec3((q*2.-1.)*pr,-1.);
          // only the air near the ground holds dust and mist
          float t0=d.y<-.001?max(.5,(o.y-6.)/-d.y):.5,t1=min(z,t0+34.);if(t1>t0){float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),dt=(t1-t0)/12.;
            for(int i=0;i<12;i++){vec3 p=o+d*(t0+(float(i)+j)*dt);vec4 c=sm*vec4(p,1.);float lit=1.;vec2 e=abs(c.xy-.5);if(max(e.x,e.y)<.495&&c.z<1.)lit=step(c.z-.0006,unpackRGBAToDepth(texture2D(map,c.xy)));a+=lit*exp(-max(0.,p.y)*.42)*(.35+1.3*textureLod(uNoise,p.xz*.045+vec2(uT*.006,p.y*.05),0.).r);}
            float g=dot(normalize(d),uSunD);a*=dt*air*(.35+.65*pow(.5+.5*g,3.)+1.2*pow(max(g,0.),12.));}}
        gl_FragColor=vec4(min(s*.25,vec3(4.)),1.-exp(-a));}`);
    this.down = mat(this.k, 'varying vec2 q;uniform sampler2D src;uniform vec2 px;void main(){gl_FragColor=(texture2D(src,q+px*vec2(-1.,-1.))+texture2D(src,q+px*vec2(1.,-1.))+texture2D(src,q+px*vec2(-1.,1.))+texture2D(src,q+px))*.25;}');
    this.rise = mat(this.k, 'varying vec2 q;uniform sampler2D src,low;uniform vec2 px;void main(){vec4 a=vec4(0.);for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*2.-1.;a+=texture2D(low,q+o*px*1.4)*.25;}vec4 b=(texture2D(src,q+px*vec2(.5,1.2)*.5)+texture2D(src,q+px*vec2(-1.2,.5)*.5)+texture2D(src,q-px*vec2(.5,1.2)*.5)+texture2D(src,q-px*vec2(-1.2,.5)*.5))*.25;gl_FragColor=vec4(b.rgb*.55+a.rgb*.8,mix(b.a,a.a,.45));}');
    this.lens = mat(this.k, `varying vec2 q;uniform sampler2D src,low;uniform highp sampler2D uAO;uniform vec4 focus,look;uniform vec2 px;uniform float bloom,uT,uDay,uAOk;uniform vec3 airC,uGradeS,uGradeH;uniform float crisp;
      float blur(vec2 p){float z=texelFetch(uAO,ivec2(clamp(p,0.,.9999)*vec2(textureSize(uAO,0))),0).g;float f=(z-focus.x)/max(z,.5);return clamp(max(0.,abs(f)-focus.z)*(f<0.?1.5:1.),0.,1.)*focus.y;}
      void main(){vec3 c=texture2D(src,q).rgb;if(crisp>0.)c=clamp(c+(c-(texture2D(src,q+vec2(px.x,0.)).rgb+texture2D(src,q-vec2(px.x,0.)).rgb+texture2D(src,q+vec2(0.,px.y)).rgb+texture2D(src,q-vec2(0.,px.y)).rgb)*.25)*crisp,0.,1.);float R=0.;if(focus.y>.01&&uAOk>.5)R=min(blur(q),focus.w);
        if(R>.6){vec3 s=c*c;float w=1.;for(int i=1;i<13;i++){float a=float(i)*2.399963,k=sqrt(float(i)/12.5)*R;vec2 p=q+vec2(cos(a),sin(a))*k*px;float b=step(k*.6,min(blur(p),focus.w))+.04;vec3 t=texture2D(src,p).rgb;t*=t;b*=1.+1.6*max(t.r,max(t.g,t.b));s+=t*b;w+=b;}c=mix(c,sqrt(s/w),smoothstep(.6,1.4,R));}
        vec4 g=texture2D(low,q);c=sqrt(c*c+g.rgb*bloom);c+=airC*g.a*(1.-c*.75);
        c=min(c,1.);c=max(c-.012,0.)*1.012;float l=dot(c,vec3(.3,.55,.15));c=mix(c,c*c*(3.-2.*c),look.x);c*=mix(uGradeS,uGradeH,smoothstep(.06,.7,l));l=dot(c,vec3(.3,.55,.15));float sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));c=mix(vec3(l),c,look.y*(1.-.22*sat));
        vec2 v=(q-.5)*vec2(1.,.92);c*=1.-look.z*smoothstep(.12,.62,dot(v,v)*1.5);
        float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+fract(uT*7.)*61.,vec2(.06711056,.00583715))))-.5;c+=n*(look.w*(1.-.6*l)+.004);gl_FragColor=vec4(clamp(c,0.,1.),1.);}`);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lens); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
  }
  pass(m, to, src, low) { const k = this.k; k.src.value = src; if (low !== undefined) k.low.value = low; k.px.value.set(1 / src.image.width, 1 / src.image.height); this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc); }
  draw() {
    const { r, st, k, dn, up } = this, cam = st.cam, sky = st.sky; r.getDrawingBufferSize(this.size); const W = this.size.x, H = this.size.y; if (this.pic.width !== W || this.pic.height !== H) { this.pic.setSize(W, H); dn.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 2)), Math.max(2, H >> (i + 2)))); up.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 2)), Math.max(2, H >> (i + 2)))); }
    r.setRenderTarget(this.pic); r.clear(); r.render(st.s, cam);
    const t = Math.tan(cam.fov * Math.PI / 360), o = st.seat || st.orbit, sun = st.sun.shadow, ready = !!sun.map, low = this.plain; k.pr.value.set(t * cam.aspect, t); k.cw.value.copy(cam.matrixWorld); if (ready) { k.map.value = sun.map.texture; k.sm.value.copy(sun.matrix); } k.air.value = ready && !low ? sky.air : 0; k.airC.value.copy(sky.airC);
    const d = cam.position.distanceTo(V.set(o.x, cam.position.y - (cam.position.y - 0.3 - st.view.level * 1.2), o.z)); this.soft ??= 1; const want = st.sharp || low ? 0 : 1; this.soft = st.calm ? want : this.soft + (want - this.soft) * 0.15; if (Math.abs(this.soft - want) < 0.01) this.soft = want;
    k.focus.value.set(d, H / 844 * 6 * this.soft * (st.hk > 0.5 ? 0.18 : 1) * Math.min(1, 20 / o.dist), 0.3 + Math.max(0, o.dist - 10) * 0.012, H / 844 * 3.2); k.bloom.value = sky.bloom; k.look.value.set(sky.contrast, sky.sat, sky.vig, st.calm ? 0.012 : 0.022);
    const sm = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; this.pass(this.find, dn[0], this.pic.texture); for (let i = 1; i < dn.length; i++) this.pass(this.down, dn[i], dn[i - 1].texture);
    for (let i = up.length - 1; i >= 0; i--) this.pass(this.rise, up[i], dn[i].texture, i === up.length - 1 ? dn[i + 1].texture : up[i + 1].texture); this.pass(this.lens, null, this.pic.texture, up[0].texture); r.shadowMap.needsUpdate = sm; r.setRenderTarget(null);
    return this.soft !== want;
  }
}
const V = new THREE.Vector3();
