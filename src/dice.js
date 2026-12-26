// Dice thrown onto the board. The numbers are drawn fairly before anything moves; the tumble is
// then worked out in one go against the real scene, and each die is turned so that the face it
// happens to land on carries its number. Everyone gets the same numbers and nearly the same tumble.
import * as THREE from 'three';
import { W, H, FY, clamp, inside, storeys, roofRise, toWorld, toLocal, curve, bridgeY, innerWalls, inThick, solids as spans, onLine, fenceH } from './world.js';
import { SIZE } from './rooms.js';

const V = THREE.Vector3, Q = THREE.Quaternion, LO = -4, CELL = 0.25, GN = 161, STEP = 1 / 240, G = 15, WATER = -0.15;
const BULK = { 4: 1.12, 6: 1.06, 8: 1.02, 10: 1.02, 12: 1, 20: 1.06 };
const LOOK = { 4: ['#0b3a20', '#2c9c5c', '#c4f5c8'], 6: ['#4d080f', '#c92d2d', '#ffb692'], 8: ['#0b2054', '#2c70cc', '#c4e4ff'], 10: ['#290d47', '#8a41c8', '#eec9ff'], 12: ['#431a03', '#c4691a', '#ffdf9c'], 20: ['#04303a', '#169490', '#c9fff0'] };
const FLAT = new Set(['rug', 'art', 'banner', 'garden', 'grave']);

// Shape ----------------------------------------------------------------------
// Corners, flat faces and "readings": which way is up for each number.
const solids = {};
export function solid(s) {
  if (solids[s]) return solids[s]; let g;
  if (s === 4) g = new THREE.TetrahedronGeometry(1); else if (s === 6) g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); else if (s === 8) g = new THREE.OctahedronGeometry(1); else if (s === 12) g = new THREE.DodecahedronGeometry(1); else if (s === 20) g = new THREE.IcosahedronGeometry(1);
  else { const c = 0.1056, e = i => new V(Math.cos(i * Math.PI / 5), i % 2 ? c : -c, Math.sin(i * Math.PI / 5)), P = []; for (let i = 0; i < 10; i++) { const y = i % 2 ? -1 : 1, a = new V(0, y, 0), l = e(i - 1), m = e(i), r = e(i + 1); P.push(...(y > 0 ? [a, r, m, a, m, l] : [a, l, m, a, m, r])); } g = new THREE.BufferGeometry().setFromPoints(P); }
  const p = g.attributes.position, verts = [], faces = [], vert = v => { let i = verts.findIndex(o => o.distanceTo(v) < 1e-3); if (i < 0) i = verts.push(v.clone()) - 1; return i; };
  let big = 0; for (let i = 0; i < p.count; i++) big = Math.max(big, new V().fromBufferAttribute(p, i).length()); g.scale(1 / big, 1 / big, 1 / big);
  for (let i = 0; i < p.count; i += 3) { const T = [0, 1, 2].map(k => vert(new V().fromBufferAttribute(p, i + k))), [a, b, c] = T.map(k => verts[k]), n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); let f = faces.find(q => q.n.dot(n) > 0.99); if (!f) faces.push(f = { n, v: [] }); for (const k of T) if (!f.v.includes(k)) f.v.push(k); }
  const frame = (n, up) => { up = up.clone().addScaledVector(n, -up.dot(n)).normalize(); return new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(n), up, n)); };
  for (const f of faces) {
    f.c = f.v.reduce((a, k) => a.add(verts[k]), new V()).multiplyScalar(1 / f.v.length); f.d = f.n.dot(verts[f.v[0]]);
    const far = f.v.slice().sort((a, b) => verts[b].distanceTo(f.c) - verts[a].distanceTo(f.c)), up = verts[far[0]].clone(); if (s === 6) { const o = far.slice(1).sort((a, b) => verts[a].distanceTo(up) - verts[b].distanceTo(up))[0]; up.add(verts[o]).multiplyScalar(0.5); }
    f.q = frame(f.n, up.sub(f.c)); const x = new V(1, 0, 0).applyQuaternion(f.q), y = new V(0, 1, 0).applyQuaternion(f.q), at = k => { const d = verts[k].clone().sub(f.c); return [d.dot(x), d.dot(y)]; };
    f.x = x; f.y = y; f.v.sort((a, b) => { const [p0, p1] = at(a), [q0, q1] = at(b); return Math.atan2(p1, p0) - Math.atan2(q1, q0); });
    f.in = Math.min(...f.v.map((k, i) => { const a = verts[k], b = verts[f.v[(i + 1) % f.v.length]]; return new THREE.Line3(a, b).closestPointToPoint(f.c, true, new V()).distanceTo(f.c); }));
  }
  let reads;
  if (s === 4) reads = verts.map((v, i) => { const n = v.clone().normalize(); return { n, q: frame(n, verts[(i + 1) % 4]) }; }); // a d4 is read at its top corner
  else { // opposite faces add up to one more than the number of faces, as on real dice
    const pairs = [], left = new Set(faces); for (const f of faces) if (left.delete(f)) { const o = [...left].find(q => q.n.dot(f.n) < -0.99); left.delete(o); pairs.push([f, o]); }
    const m = pairs.length, st = m === 3 || m === 6 ? 1 : 3; reads = []; pairs.forEach((_, i) => { const k = i * st % m, [a, b] = i % 2 ? pairs[k] : pairs[k].slice().reverse(); reads[i] = a; reads[s - 1 - i] = b; });
  }
  return solids[s] = { s, verts, faces, reads, inr: Math.min(...faces.map(f => f.d)), pts: verts.flatMap(v => v.toArray()), pls: faces.flatMap(f => [f.n.x, f.n.y, f.n.z, f.d]) };
}

// Model: flat faces with rounded edges, and an atlas holding the engraved numbers.
function model(s) {
  const S = solid(s), P = [], N = [], U = [], B = [], cols = Math.ceil(Math.sqrt(S.faces.length)), rows = Math.ceil(S.faces.length / cols), px = 1024 / cols | 0, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1024; c.height = 1024; x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const write = (t, size) => { x.font = `800 ${size}px "Alegreya Sans", sans-serif`; x.fontVariantNumeric = 'lining-nums'; const m = x.measureText(t), h = m.actualBoundingBoxAscent - m.actualBoundingBoxDescent; x.fillText(t, 0, h / 2); x.lineWidth = size * 0.035; x.strokeStyle = '#fff'; x.strokeText(t, 0, h / 2); if (s > 6 && (t === '6' || t === '9')) x.fillRect(-size * 0.2, h / 2 + size * 0.1, size * 0.4, size * 0.075); };
  const put = (v, n, uv, b) => { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); U.push(...uv); B.push(b); }, tri = (a, b, d) => { const e = b[0].clone().sub(a[0]).cross(d[0].clone().sub(a[0])), l = e.dot(a[1].clone().add(b[1]).add(d[1])) > 0 ? [a, b, d] : [a, d, b]; for (const q of l) put(q[0], q[1], q[2] || [0, 0], q[2] ? 0 : 1); };
  S.faces.forEach((f, i) => {
    const e = Math.max(...f.v.map(k => S.verts[k].distanceTo(f.c))) * 1.02, ox = (i % cols + 0.5) * px, oy = ((i / cols | 0) + 0.5) * px, k = 1 - 0.062 / f.in, uv = v => { const d = v.clone().sub(f.c); return [(ox + d.dot(f.x) / e * px / 2) / 1024, 1 - (oy - d.dot(f.y) / e * px / 2) / 1024]; };
    f.at = new Map(f.v.map(j => [j, S.verts[j].clone().sub(f.c).multiplyScalar(k).add(f.c)])); const ring = f.v.map(j => { const v = f.at.get(j); return [v, f.n, uv(v)]; }); for (let j = 1; j < ring.length - 1; j++) tri(ring[0], ring[j], ring[j + 1]);
    const em = px / 2 / e * f.in; x.save(); x.translate(ox, oy);
    if (s === 4) for (const j of f.v) { const d = S.verts[j].clone().sub(f.c), a = Math.atan2(d.dot(f.x), d.dot(f.y)); x.save(); x.rotate(a); x.translate(0, -em * 0.98); write(String(j + 1), em * 0.92); x.restore(); }
    else { const t = String(S.reads.indexOf(f) + 1); if (s === 10) x.translate(0, em * 0.12); write(t, em * (s === 6 ? 1.75 : t.length > 1 ? 1.3 : 1.55)); }
    x.restore();
  });
  for (let a = 0; a < S.faces.length; a++) for (let b = a + 1; b < S.faces.length; b++) { const f = S.faces[a], h = S.faces[b], e = f.v.filter(k => h.v.includes(k)); if (e.length < 2) continue; const q = [[f, e[0]], [f, e[1]], [h, e[1]], [h, e[0]]].map(([o, k]) => [o.at.get(k), o.n]); tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); }
  S.verts.forEach((v, k) => { const l = S.faces.filter(f => f.v.includes(k)), n = v.clone().normalize(), t = l[0].n.clone().cross(n).normalize(), w = n.clone().cross(t), ang = f => Math.atan2(f.n.dot(w), f.n.dot(t)); l.sort((a, b) => ang(a) - ang(b)); for (let i = 1; i < l.length - 1; i++) tri(...[l[0], l[i], l[i + 1]].map(f => [f.at.get(k), f.n])); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('bev', new THREE.Float32BufferAttribute(B, 1));
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.NoColorSpace; map.anisotropy = 4; return { g, map };
}

// Polished resin: colour swirled through the body, seen at two depths, with numbers cut in and filled with gold.
export const DIE = {
  vs: 'attribute float bev;varying vec4 vO;varying vec3 vE;varying vec2 vN;', vm: 'vO=vec4(position,bev);vN=uv;vE=position-(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;',
  fs: `varying vec4 vO;varying vec3 vE;varying vec2 vN;uniform vec3 uDa,uDb,uDc;uniform float uDs;uniform sampler2D uNum;float inkK=0.;
    float n3(vec3 p){vec3 a=vec3(texture2D(uNoise,p.xy+p.z*.31).r,texture2D(uNoise,p.yz+p.x*.27+.37).r,texture2D(uNoise,p.zx+p.y*.33+.71).r);return dot(a,vec3(.3334));}`,
  color: `vec3 op=vO.xyz+uDs,dv=normalize(vE);float w0=n3(op*.11),m1=n3(op*.17+w0*.55),m2=n3((op+dv*.42)*.21+w0*.4+.5);
    vec3 dc=mix(uDa,uDb,smoothstep(.40,.60,m1));dc=mix(dc,mix(uDa*.6,uDb*1.25,smoothstep(.42,.6,m2)),.42);float vn=1.-smoothstep(0.,.022,abs(m1-.505));dc=mix(dc,uDc,vn*.55);vn=1.-smoothstep(0.,.016,abs(m2-.53));dc=mix(dc,uDc*.8,vn*.3);
    float fl=smoothstep(.80,.86,texture2D(uNoise,op.xy*1.7+op.z*1.3).g);dc+=uDc*fl*.22;
    inkK=smoothstep(.35,.65,texture2D(uNum,vN).r)*(1.-step(.5,vO.w));float halo=texture2D(uNum,vN,3.2).r*(1.-step(.5,vO.w));dc*=1.-.5*halo;dc=mix(dc,dc*1.35+uDc*.05,vO.w);diffuseColor.rgb=mix(dc,vec3(1.,.80,.42),inkK);`,
  normal: `{vec2 px=vec2(1.6/1024.,0.);vec2 gr=vec2(texture2D(uNum,vN+px,1.).r-texture2D(uNum,vN-px,1.).r,texture2D(uNum,vN+px.yx,1.).r-texture2D(uNum,vN-px.yx,1.).r)*(1.-step(.5,vO.w));vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),x=cross(b,normal),y=cross(normal,a);vec2 s=dFdx(vN),t=dFdy(vN);vec3 T=x*s.x+y*t.x,Bt=x*s.y+y*t.y;float m=max(dot(T,T),dot(Bt,Bt));if(m>0.)normal=normalize(normal+(T*gr.x+Bt*gr.y)*inversesqrt(m)*.9);roughnessFactor=mix(.17,.32,inkK);}`,
  glow: `{vec3 vd=normalize(vViewPosition),r=inverseTransformDirection(reflect(-vd,normal),viewMatrix);float fz=pow(1.-clamp(dot(normal,vd),0.,1.),4.);vec3 e=env(r);totalEmissiveRadiance+=e*(.045+.5*fz)*(1.-inkK)+inkK*vec3(1.,.8,.42)*(e*.28+.16+.22*(1.-uDay))+diffuseColor.rgb*(uEnvH*.10+.05*(1.-uDay))*(1.-inkK);}`,
};

// Physics --------------------------------------------------------------------
const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const turn = (q, x, y, z, o) => { const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; return o; };

// What the dice can hit. Solids are sets of planes (inside when n.p < d); a room is the same turned inside out.
function obstacles(st, T) {
  const w = st.w, out = [], [px, , pz] = T.p, fence = [], prism = (planes, x, z, r, y1) => out.push({ planes, x, z, r, y1 }), side = (x, z, a, d) => { const nx = Math.sin(a), nz = Math.cos(a); return [nx, 0, nz, nx * x + nz * z + d]; };
  const near = (x, z, r = 0) => Math.hypot(x - px, z - pz) < 15 + r, box = (x, z, a, u, v, y1) => near(x, z) && prism([side(x, z, a, v), side(x, z, a + Math.PI / 2, u), side(x, z, a + Math.PI, v), side(x, z, a - Math.PI / 2, u), [0, 1, 0, y1]], x, z, Math.hypot(u, v), y1);
  const at = w.surface(px, pz, T.l < 0 ? 9 : T.l), house = at.b && (at.deck || T.l >= 0 && T.l < storeys(at.b) || at.b.rf === 'flat') ? at.b : null, floor = house ? at.y : null;
  const walls = (b, d) => b.rd ? Array.from({ length: 14 }, (_, i) => side(b.x, b.z, b.a + i * Math.PI / 7, b.w / 2 + d)) : [side(b.x, b.z, b.a, b.d / 2 + d), side(b.x, b.z, b.a + Math.PI / 2, b.w / 2 + d), side(b.x, b.z, b.a + Math.PI, b.d / 2 + d), side(b.x, b.z, b.a - Math.PI / 2, b.w / 2 + d)];
  if (house) { fence.push(...walls(house, -0.13)); if (!at.deck) for (const q of innerWalls(house)) if (q.f === at.f) for (const [s, e] of spans(q, 0.27)) box(q.x + Math.cos(q.a) * (s + e) / 2, q.z - Math.sin(q.a) * (s + e) / 2, q.a, (e - s) / 2, inThick(house.st) / 2 + 0.02, floor + H); } else {
    fence.push([-1, 0, 0, 0.5], [1, 0, 0, W + 0.5], [0, 0, -1, 0.5], [0, 0, 1, W + 0.5]);
    for (const b of w.of('b')) { const R = Math.hypot(b.w, b.d) / 2; if (!near(b.x, b.z, R)) continue; const l = walls(b, 0.06), cut = T.l >= 0 && T.l < storeys(b);
      if (b.rf === 'flat' || cut) l.push([0, 1, 0, cut ? (T.l + 1) * H : b.h + FY]);
      else { const S = b.rd ? b.w / 2 : Math.min(b.w, b.d) / 2, P = b.p * (b.rd ? 1.25 : 1), k = Math.hypot(P, 1), al = b.w >= b.d; for (const [i, n] of walls(b, 0).entries()) { const cross = b.rd || (al ? i % 2 === 0 : i % 2 === 1); if (!cross && b.rf !== 'hip') continue; const half = b.rd || cross ? S : Math.max(b.w, b.d) / 2, c0 = n[3] - half; l.push([n[0] * P / k, 1 / k, n[2] * P / k, (b.h + 0.16 + half * P + c0 * P) / k]); } }
      prism(l, b.x, b.z, R, b.h + (cut ? 0 : roofRise(b)) + 0.2); }
    for (const t of w.of('t')) for (let i = 0; i < t.p.length; i += 4) if (near(t.p[i], t.p[i + 1])) out.push({ cyl: 1, x: t.p[i], z: t.p[i + 1], r: 0.13 * t.p[i + 2] + 0.03, y1: 1.3 });
    for (const f of w.of('fence')) { const q = w.fences.get(f.id); for (const [s, t] of q.runs) { const n = Math.max(1, Math.round((t - s) / 0.8)), l = (t - s) / n; for (let i = 0; i < n; i++) { const [a, b] = onLine(q, s + i * l), [d, e] = onLine(q, s + (i + 1) * l), x = (a + d) / 2, z = (b + e) / 2; if (near(x, z)) box(x, z, Math.atan2(-(e - b), d - a), Math.hypot(d - a, e - b) / 2, f.st === 1 ? 0.07 : 0.15, fenceH(f)); } } }
  }
  for (const p of w.of('p')) { if (FLAT.has(p.t) || !near(p.x, p.z)) continue; const s = w.surface(p.x, p.z, p.f); if (house ? s.b !== house || Math.abs(s.y - floor) > 0.2 && p.t !== 'stairs' : s.b) continue; const m = st.ents.get('p' + p.id)?.a, bb = m?.geometry.boundingBox || (m?.geometry.computeBoundingBox(), m?.geometry.boundingBox), [u, v] = SIZE[p.t] || [0.4, 0.4], y1 = bb && Number.isFinite(bb.max.y) ? bb.max.y + m.position.y : s.y + 0.6; if (p.t === 'lamp' && !house) out.push({ cyl: 1, x: p.x, z: p.z, r: 0.08, y1 }); else box(p.x, p.z, p.a, u, v, y1); }
  for (const m of w.minis.values()) { const s = w.surface(m.x, m.z, m.f); if (near(m.x, m.z) && (house ? s.b === house && Math.abs(s.y - floor) < 0.2 : !s.b)) out.push({ cyl: 1, x: m.x, z: m.z, r: 0.42, y1: s.y + 0.95, id: m.id }); }
  const po = st.ground.geometry.attributes.position.array, n = st.ax.length, c0 = st.ax.indexOf(LO), hy = (i, j) => po[((clamp(j, 0, GN - 1) + c0) * n + clamp(i, 0, GN - 1) + c0) * 3 + 1];
  const land = (x, z) => { const a = (x - LO) / CELL, b = (z - LO) / CELL, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j; return (hy(i, j) * (1 - u) + hy(i + 1, j) * u) * (1 - v) + (hy(i, j + 1) * (1 - u) + hy(i + 1, j + 1) * u) * v; };
  const decks = house ? [] : w.bridges.filter(b => near(...b.p[b.p.length >> 1], 4)), deck = (x, z) => { for (const g of decks) for (let i = 0; i < g.p.length; i++) if (Math.hypot(g.p[i][0] - x, g.p[i][1] - z) < g.w / 2) return bridgeY(g, i) + 0.05; return -9; };
  return { out, fence, floor, land, deck, wet: (x, z) => !house && land(x, z) < -0.24 };
}

function simulate(st, sides, T) {
  const O = obstacles(st, T), rnd = rng(T.s), B = [], hits = [], [vx, vy, vz] = T.v, n = sides.length, tmp = [0, 0, 0], sp = Math.hypot(vx, vz) || 1;
  sides.forEach((s, i) => {
    const S = solid(s), r = T.r * BULK[s], k = n > 1 ? T.r * 1.15 * Math.sqrt(i + 0.6) : 0, a = i * 2.4, q = new Q(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), j = 0.82 + rnd() * 0.36;
    let p = [T.p[0] + Math.cos(a) * k, T.p[1] + (i % 3) * T.r * 1.9, T.p[2] + Math.sin(a) * k]; for (const f of O.fence) { const d = f[0] * p[0] + f[2] * p[2] - f[3] + r; if (d > 0) { p[0] -= f[0] * d; p[2] -= f[2] * d; } }
    // spin mostly forwards, the way a hand lets go
    B.push({ S, r, p, q: q.toArray(), v: [vx * j + (rnd() - 0.5) * 1.1, vy + (rnd() - 0.5) * 0.8, vz * j + (rnd() - 0.5) * 1.1], w: [vz / sp * (6 + sp * 1.5) + (rnd() - 0.5) * 9, (rnd() - 0.5) * 9, -vx / sp * (6 + sp * 1.5) + (rnd() - 0.5) * 9], iI: 1 / (0.36 * r * r * S.inr), rest: 0, sleep: false, rec: [], pts: new Float64Array(S.verts.length * 3), pl: new Float64Array(S.faces.length * 4), tries: 0, last: -1 });
  });
  const place = b => { const L = b.S.pts, P = b.S.pls; for (let i = 0; i < L.length; i += 3) { turn(b.q, L[i] * b.r, L[i + 1] * b.r, L[i + 2] * b.r, tmp); b.pts[i] = tmp[0]; b.pts[i + 1] = tmp[1]; b.pts[i + 2] = tmp[2]; } for (let i = 0; i < P.length; i += 4) { turn(b.q, P[i], P[i + 1], P[i + 2], tmp); b.pl[i] = tmp[0]; b.pl[i + 1] = tmp[1]; b.pl[i + 2] = tmp[2]; b.pl[i + 3] = P[i + 3] * b.r; } };
  const C = []; const touch = (b, x, y, z, nx, ny, nz, pen, o, mu, src) => C.push({ b, o, r: [x - b.p[0], y - b.p[1], z - b.p[2]], s: o && [x - o.p[0], y - o.p[1], z - o.p[2]], n: [nx, ny, nz], pen, j: 0, fx: 0, fy: 0, fz: 0, mu, src });
  const vel = (c, o) => { const { b } = c, [x, y, z] = c.r; o[0] = b.v[0] + b.w[1] * z - b.w[2] * y; o[1] = b.v[1] + b.w[2] * x - b.w[0] * z; o[2] = b.v[2] + b.w[0] * y - b.w[1] * x; if (c.o) { const a = c.o, [X, Y, Z] = c.s; o[0] -= a.v[0] + a.w[1] * Z - a.w[2] * Y; o[1] -= a.v[1] + a.w[2] * X - a.w[0] * Z; o[2] -= a.v[2] + a.w[0] * Y - a.w[1] * X; } return o; };
  const push = (b, r, x, y, z, k) => { b.v[0] += x * k; b.v[1] += y * k; b.v[2] += z * k; const i = b.iI * k; b.w[0] += (r[1] * z - r[2] * y) * i; b.w[1] += (r[2] * x - r[0] * z) * i; b.w[2] += (r[0] * y - r[1] * x) * i; };
  const ease = (b, r, x, y, z) => { const a = r[1] * z - r[2] * y, c = r[2] * x - r[0] * z, d = r[0] * y - r[1] * x; return 1 + b.iI * (a * a + c * c + d * d); };
  const u = [0, 0, 0]; let t = 0, live = true, step = 0;
  for (; live && t < 4.2; t += STEP, step++) {
    C.length = 0; live = false;
    for (const b of B) {
      if (b.sleep) continue; live = true; b.v[1] -= G * STEP; const dl = 1 - 0.12 * STEP, da = 1 - 0.5 * STEP; for (let i = 0; i < 3; i++) { b.v[i] *= dl; b.w[i] *= da; }
      place(b); const [x, y, z] = b.p, L = b.pts, wet = O.wet(x, z), lap = WATER - b.r * 0.35; b.wet = wet && y < WATER + b.r * 0.7; if (b.wet && !b.dunk) { b.dunk = true; hits.push([t, 1, 'splash', x, z]); }
      const h0 = O.floor ?? Math.max(O.land(x, z), wet ? lap : -9), dk = O.floor === null ? O.deck(x, z) : -9;
      if (y < h0 + b.r * 1.7 || y < dk + b.r * 1.7) for (let i = 0; i < L.length; i += 3) { const X = x + L[i], Y = y + L[i + 1], Z = z + L[i + 2]; let h = O.floor ?? Math.max(O.land(X, Z), wet ? lap : -9); if (dk > -9 && y > dk) h = Math.max(h, O.deck(X, Z)); if (Y < h) { let nx = 0, nz = 0; if (O.floor === null && h < dk - 0.02 || h < -0.03 && !wet) { nx = -(O.land(X + 0.1, Z) - O.land(X - 0.1, Z)) / 0.2; nz = -(O.land(X, Z + 0.1) - O.land(X, Z - 0.1)) / 0.2; } const k = 1 / Math.hypot(nx, 1, nz); touch(b, X, Y, Z, nx * k, k, nz * k, (h - Y) * k, null, 0.55, h === dk || O.floor !== null ? 'wood' : 'soil'); } }
      for (const f of O.fence) { if (f[0] * x + f[2] * z - f[3] + b.r < 0) continue; for (let i = 0; i < L.length; i += 3) { const d = f[0] * (x + L[i]) + f[2] * (z + L[i + 2]) - f[3]; if (d > 0) touch(b, x + L[i], y + L[i + 1], z + L[i + 2], -f[0], 0, -f[2], d, null, 0.3, 'wood'); } }
      for (const o of O.out) {
        if (y - b.r > o.y1 || Math.hypot(x - o.x, z - o.z) > o.r + b.r) continue; let any = false; const R = b.S.inr * b.r;
        if (o.cyl) { const one = (X, Y, Z, pad) => { const dx = X - o.x, dz = Z - o.z, d = Math.hypot(dx, dz) || 1e-6, e = o.r + pad - d, f = o.y1 + pad - Y; if (e <= 0 || f <= 0) return; any = true; if (f < e) touch(b, X, Y - pad, Z, 0, 1, 0, f, null, 0.4, 'hard'); else touch(b, X - dx / d * pad, Y, Z - dz / d * pad, dx / d, 0, dz / d, e, null, 0.3, 'hard'); }; for (let i = 0; i < L.length; i += 3) one(x + L[i], y + L[i + 1], z + L[i + 2], 0); if (!any) one(x, y, z, R); }
        else { const one = (X, Y, Z, pad) => { let m = -1e9, k = null; for (const f of o.planes) { const d = f[0] * X + f[1] * Y + f[2] * Z - f[3] - pad; if (d > m) { m = d; k = f; if (d > 0) return; } } any = true; touch(b, X - k[0] * pad, Y - k[1] * pad, Z - k[2] * pad, k[0], k[1], k[2], Math.min(-m, 0.3), null, 0.4, 'hard'); }; for (let i = 0; i < L.length; i += 3) one(x + L[i], y + L[i + 1], z + L[i + 2], 0); if (!any) one(x, y, z, R); }
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { // corners of one inside the other
      const a = B[i], b = B[j]; if (i === j || a.sleep && b.sleep) continue; const dx = a.p[0] - b.p[0], dy = a.p[1] - b.p[1], dz = a.p[2] - b.p[2], D = Math.hypot(dx, dy, dz); if (D > a.r + b.r) continue; let any = false;
      for (let q = 0; q < a.pts.length; q += 3) { const X = dx + a.pts[q], Y = dy + a.pts[q + 1], Z = dz + a.pts[q + 2]; if (X * X + Y * Y + Z * Z > b.r * b.r) continue; let m = -1e9, k = 0; for (let f = 0; f < b.pl.length; f += 4) { const d = b.pl[f] * X + b.pl[f + 1] * Y + b.pl[f + 2] * Z - b.pl[f + 3]; if (d > m) { m = d; k = f; if (d > 0) break; } } if (m < 0) { any = true; touch(a, X + b.p[0], Y + b.p[1], Z + b.p[2], b.pl[k], b.pl[k + 1], b.pl[k + 2], -m, b, 0.25, 'dice'); } }
      const e = (a.S.inr * a.r + b.S.inr * b.r) * 1.04 - D; if (!any && i < j && e > 0) { const k = 1 / (D || 1); touch(a, a.p[0] - dx * k * a.S.inr * a.r, a.p[1] - dy * k * a.S.inr * a.r, a.p[2] - dz * k * a.S.inr * a.r, dx * k, dy * k, dz * k, e, b, 0.2, 'dice'); }
    }
    for (const c of C) {
      const [x, y, z] = c.n, vn = (vel(c, u), u[0] * x + u[1] * y + u[2] * z); c.m = 1 / (ease(c.b, c.r, x, y, z) + (c.o ? ease(c.o, c.s, x, y, z) : 0)); c.to = (vn < -0.7 ? -vn * (c.src === 'soil' ? (c.b.wet ? 0.05 : 0.34) : 0.46) : 0) + Math.min(1.6, Math.max(0, c.pen - 0.004) * 28);
      if (c.o && (c.o.sleep || c.b.sleep) && vn < -0.25) { c.o.sleep = c.b.sleep = false; c.o.rest = c.b.rest = 0; } if (vn < -0.9 && t - c.b.last > 0.05) { c.b.last = t; hits.push([t, Math.min(1, -vn / 7), c.src, c.b.p[0], c.b.p[2]]); }
    }
    for (let it = 0; it < 6; it++) for (const c of C) {
      const { b, o, r, s } = c, [x, y, z] = c.n, bm = b.sleep ? 0 : 1, om = o && !o.sleep ? 1 : 0; vel(c, u); const vn = u[0] * x + u[1] * y + u[2] * z, j0 = c.j; c.j = Math.max(0, j0 + (c.to - vn) * c.m); const dj = c.j - j0; if (bm) push(b, r, x, y, z, dj); if (om) push(o, s, x, y, z, -dj);
      vel(c, u); const v2 = u[0] * x + u[1] * y + u[2] * z; let tx = u[0] - x * v2, ty = u[1] - y * v2, tz = u[2] - z * v2; const l = Math.hypot(tx, ty, tz); if (l < 1e-5) continue; tx /= l; ty /= l; tz /= l; const lim = c.mu * c.j, k = l / (ease(b, r, tx, ty, tz) + (o ? ease(o, s, tx, ty, tz) : 0)); let fx = c.fx - tx * k, fy = c.fy - ty * k, fz = c.fz - tz * k; const m = Math.hypot(fx, fy, fz); if (m > lim) { fx *= lim / m; fy *= lim / m; fz *= lim / m; } const ax = fx - c.fx, ay = fy - c.fy, az = fz - c.fz; c.fx = fx; c.fy = fy; c.fz = fz; if (bm) push(b, r, ax, ay, az, 1); if (om) push(o, s, ax, ay, az, -1);
    }
    for (const c of C) { c.b.on = true; if (c.o) c.o.on = true; }
    for (const b of B) {
      if (!b.sleep) {
        if (b.on) { const k = 1 - ((b.wet ? 5 : 1.6) + Math.max(0, t - 1.6) * 2.5) * STEP; if (t > 2) { b.v[0] *= k; b.v[2] *= k; } for (let i = 0; i < 3; i++) b.w[i] *= k; if (b.wet) { b.v[0] *= k; b.v[2] *= k; } }
        for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * STEP; const [x, y, z, w] = b.q, [a, c, d] = b.w, h = STEP / 2; const q = [x + h * (a * w + c * z - d * y), y + h * (c * w + d * x - a * z), z + h * (d * w + a * y - c * x), w - h * (a * x + c * y + d * z)], l = Math.hypot(...q); b.q = q.map(v => v / l);
        const slow = Math.hypot(...b.v) < 0.09 && Math.hypot(...b.w) < 0.35; b.rest = b.on && slow ? b.rest + STEP : 0;
        if (b.rest > 0.16) { const f = up(b); if (f.k > 0.985 || b.tries >= 3 || t > 3) b.sleep = true; else { b.tries++; b.rest = 0; b.v = [(rnd() - 0.5) * 2.6, 2.6 + rnd(), (rnd() - 0.5) * 2.6]; b.w = [(rnd() - 0.5) * 16, (rnd() - 0.5) * 8, (rnd() - 0.5) * 16]; } } // cocked against something: a little knock
        if (b.sleep) { b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
      }
      b.on = false; if (step % 4 === 0) b.rec.push(...b.p, ...b.q);
    }
  }
  for (const b of B) b.rec.push(...b.p, ...b.q); return { B, hits, end: t };
}
const up = b => { let k = -2, i = 0; b.S.reads.forEach((f, j) => { const d = turn(b.q, f.n.x, f.n.y, f.n.z, [0, 0, 0])[1]; if (d > k) { k = d; i = j; } }); return { k, i }; };

export const cleanThrow = o => { if (!o || typeof o !== 'object') return null; const f = (v, a, b) => typeof v === 'number' && v >= a && v <= b, l = (a, x, y) => Array.isArray(a) && a.length === 3 && a.every(v => f(v, x, y)); return l(o.p, -6, 40) && l(o.v, -16, 16) && f(o.r, 0.2, 0.7) && Number.isInteger(o.s) && [-1, 0, 1, 2, 3].includes(o.l) ? { p: o.p, v: o.v, r: o.r, s: o.s | 0, l: o.l } : null; };

// On the board -----------------------------------------------------------------
export class Dice {
  constructor(st) { this.st = st; this.throws = new Map(); this.held = null; this.kit = {}; document.fonts?.load('800 40px "Alegreya Sans"').catch(() => {}); }
  die(s) {
    let k = this.kit[s]; if (!k) { const { g, map } = model(s), L = LOOK[s].map(c => ({ value: new THREE.Color(c) })); const m = this.st.patch(new THREE.MeshStandardMaterial({ roughness: 0.2 }), { mini: 1, die: { uDa: L[0], uDb: L[1], uDc: L[2], uDs: { value: s * 0.37 }, uNum: { value: map } } }); k = this.kit[s] = { g, m }; }
    const o = new THREE.Mesh(k.g, k.m); o.userData.live = true; o.castShadow = o.receiveShadow = true; o.layers.enable(2); o.userData.dm = this.st.mats.miniD; o.customDepthMaterial = undefined; return o;
  }
  get size() { return +clamp(this.st.orbit.dist * 0.021, 0.27, 0.6).toFixed(2); }
  get level() { const { cut, level } = this.st.view; return cut ? level : -1; }
  // A throw for people who tap Roll: from the near side of the screen onto open ground in the middle.
  aim() {
    const st = this.st, w = st.w, O = st.orbit, o = st.hero ? { ...O, x: O.x - Math.sin(O.yaw) * 2.4, z: O.z - Math.cos(O.yaw) * 2.4, dist: 9 } : O, r = this.size, l = this.level, c = Math.sin(o.yaw), s = Math.cos(o.yaw), pick = (x, z) => w.surface(x, z, l < 0 ? 9 : l), solidAt = (x, z, y) => w.of('b').some(b => !(l >= 0 && l < storeys(b)) && inside(b, x, z, r + 0.1) && y < b.h + roofRise(b) + 0.2);
    let best = null, home = l >= 0 ? pick(o.x, o.z).b : null; if (home && l >= storeys(home)) home = null;
    for (let i = 0; i < 90; i++) { const a = i * 2.4, d = Math.sqrt(i) * o.dist * 0.026, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; if (x < 1 || z < 1 || x > W - 1 || z > W - 1) continue; const f = pick(x, z); if (home ? f.b !== home || !inside(home, x, z, -r - 0.2) : w.of('b').some(b => inside(b, x, z, r + 0.25))) continue; const q = st.project({ x, y: f.y + r, z }), u = q.x / innerWidth, v = q.y / innerHeight; if (u < 0.14 || u > 0.8 || v < 0.16 || v > 0.72) continue;
      let k = d + (w.wet(x, z) && !f.bridge ? 6 : 0) + (st.gm ? 0 : w.fog[w.fogI(x, z)] ? 8 : 0); if (best && k >= best.k) continue; if (!home) { const b = st.pickBuilding(q.x, q.y); if (b && st.cam.position.distanceTo(b) < st.cam.position.distanceTo({ x, y: f.y, z }) - 0.5) k += 5; } if (!best || k < best.k) best = { x, z, y: f.y, k }; }
    best ||= { x: clamp(o.x, 1, W - 1), z: clamp(o.z, 1, W - 1), y: pick(o.x, o.z).y }; const run = 2.2 + r * 2.4;
    for (const t of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { const cx = c * Math.cos(t) + s * Math.sin(t), cz = s * Math.cos(t) - c * Math.sin(t); let k = run; if (home) while (k > 0.2 && !inside(home, best.x + cx * k, best.z + cz * k, -r - 0.15)) k -= 0.15; const x = best.x + cx * k, z = best.z + cz * k; if (!home && [1, 0.66, 0.33].some(q => solidAt(best.x + cx * k * q, best.z + cz * k * q, best.y + 1.9))) continue; const e = home ? Math.max(1, k * 1.7) : run * 1.35; return this.pack([x, best.y + (home ? 1 : 1.5) + r, z], [-cx * e, 0.6, -cz * e], r, l); }
    return this.pack([best.x, best.y + 2.4, best.z], [0, 0, 0], r, l);
  }
  pack(p, v, r, l) { const n = a => a.map(q => Math.round(q * 100) / 100); return { p: n(p), v: n(v), r, l, s: Math.random() * 2 ** 31 | 0 }; }
  throw(dice, T, from) { // returns how long until the last one lies still, in ms
    this.clear(from); const { B, hits, end } = simulate(this.st, dice.map(d => d.s), T), still = this.st.calm, fix = new Q();
    const list = dice.map((d, i) => { const b = B[i], m = this.die(d.s), R = b.S.reads; fix.copy(R[up(b).i].q).multiply(R[d.v - 1].q.clone().invert()); this.st.s.add(m); return { m, r: b.r, rec: new Float32Array(b.rec), fix: fix.clone(), d }; });
    const o = { list, hits: hits.sort((a, b) => a[0] - b[0]), end, t: still ? end : 0, h: 0 }; this.throws.set(from, o); this.pose(o); this.st.shade(); const d20 = dice.filter(d => d.s === 20), extra = still ? 0 : this.st.director.roll(o, d20.length === 1 && d20[0].v === 20); return still ? 150 : (end + extra) * 1000 + 80;
  }
  pose(o) { const n = o.t * 60, q = POSE; for (const d of o.list) { const last = d.rec.length / 7 - 1, i = Math.min(last, Math.floor(n)), j = Math.min(last, i + 1), k = i === last ? 0 : n - i, R = d.rec, a = i * 7, b = j * 7, away = clamp((o.t - o.end - 7) / 0.35, 0, 1); d.m.position.set(R[a] + (R[b] - R[a]) * k, R[a + 1] + (R[b + 1] - R[a + 1]) * k, R[a + 2] + (R[b + 2] - R[a + 2]) * k); q[0].fromArray(R, a + 3); q[1].fromArray(R, b + 3); d.m.quaternion.slerpQuaternions(q[0], q[1], k).multiply(d.fix); d.m.scale.setScalar(d.r * Math.max(0.001, 1 - away * away)); } }
  // In the hand: the picked dice hang above the board and jostle until they are let go.
  hold(sides) { this.drop(); this.clear('hand'); const r = this.size; this.held = { r, trail: [], at: new V(), t: 0, shake: 1, list: sides.map((s, i) => { const m = this.die(s), k = sides.length > 1 ? r * 1.15 * Math.sqrt(i + 0.6) : 0; m.scale.setScalar(r * BULK[s]); m.visible = false; this.st.s.add(m); return { m, x: Math.cos(i * 2.4) * k, y: (i % 3) * r * 1.9, z: Math.sin(i * 2.4) * k, ax: new V(Math.sin(i * 3 + 1), Math.cos(i * 5), Math.sin(i * 7 + 2)).normalize() }; }) }; }
  carry(px, py, now) { const h = this.held; if (!h) return; const l = Math.max(0, this.level), y = l * H + 1.5 + h.r, p = this.st.hit(px, py, y); if (!p) return; const x = clamp(p.x, -2, W + 2), z = clamp(p.z, -2, W + 2); if (h.trail.length) h.shake = Math.min(3, h.shake + Math.hypot(x - h.at.x, z - h.at.z) * 1.5); h.at.set(x, y, z); h.trail.push([now, x, z]); while (h.trail.length > 2 && now - h.trail[0][0] > 90) h.trail.shift(); for (const d of h.list) d.m.visible = true; this.st.dirty = true; }
  letGo(now) { const h = this.held; if (!h?.trail.length) { this.drop(); return null; } const a = h.trail[0], b = h.trail.at(-1), dt = Math.max(0.03, (now - a[0]) / 1000), k = now - b[0] > 90 ? 0 : 1; let vx = (b[1] - a[1]) / dt * k, vz = (b[2] - a[2]) / dt * k; const l = Math.hypot(vx, vz), m = l > 9 ? 9 / l : 1; const T = this.pack([h.at.x, h.at.y, h.at.z], [vx * m, 0.4, vz * m], h.r, this.level); this.drop(); return T; }
  drop() { if (this.held) { for (const d of this.held.list) this.st.s.remove(d.m); this.held = null; this.st.shade(); } }
  clear(from) { const o = this.throws.get(from); if (o) { for (const d of o.list) this.st.s.remove(d.m); this.throws.delete(from); this.st.shade(); } }
  update(dt) {
    let live = false; const h = this.held; if (h) { h.t += dt * (2 + h.shake * 3); h.shake *= Math.exp(-dt * 3); for (const d of h.list) { const j = 0.04 + 0.05 * h.shake; d.m.position.set(h.at.x + d.x + Math.sin(h.t * 2.1 + d.x * 9) * j, h.at.y + d.y + Math.sin(h.t * 2.9 + d.z * 9) * j, h.at.z + d.z + Math.cos(h.t * 2.3 + d.y * 9) * j); d.m.quaternion.setFromAxisAngle(d.ax, h.t); } live = true; }
    for (const [k, o] of this.throws) { const was = o.t; o.t += dt; if (o.t > o.end + 7.4) { this.clear(k); continue; } if (was < o.end || o.t > o.end + 7) { this.pose(o); live = true; } while (o.h < o.hits.length && o.hits[o.h][0] <= o.t) { const [, f, kind, x, z] = o.hits[o.h++]; if (kind === 'splash') this.st.snd('place', { x, z, v: 0.25 + 0.3 * f, rate: 0.55 }); else this.st.snd('dice', { x, z, v: Math.min(1, 0.06 + f * f), rate: RATE[kind], gap: 0.025 }); if (this.st.calm) continue; if (kind === 'splash') for (let i = 0; i < 7; i++) this.st.air.add({ x, y: -0.1, z, vx: Math.cos(i) * 0.7, vz: Math.sin(i) * 0.7, vy: 1.1, life: 0.45, s: 0.07, g: 0.12, c: [0.85, 0.92, 0.95], a: 0.7 }); else if (kind === 'soil' && f > 0.55 && !this.st.air.damp) for (let i = 0; i < 3; i++) this.st.air.add({ x, y: 0.05, z, vx: Math.cos(i * 2.1) * 0.4, vz: Math.sin(i * 2.1) * 0.4, vy: 0.25, life: 0.5, s: 0.16, g: 0.5, c: [0.78, 0.7, 0.55], a: 0.28 }); } }
    return live;
  }
}
const RATE = { soil: 0.72, wood: 1, hard: 1.12, dice: 1.35 }; // the same knock, duller on grass and brighter on another die
const POSE = [new Q(), new Q()];
