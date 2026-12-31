import * as THREE from 'three';
import { hash, strHash } from './world.js';
// Materials, read by the detail shader
export const M = { stone: 0, wood: 1, plaster: 2, tile: 3, plain: 4, glow: 5, fire: 6, metal: 4.5, glass: 5.5 }; // metal is plain with a shine
// Append-only indexed mesh writer with a movable local frame. Shapes carry
// smooth normals across their bevels, which is what makes them read as soft.
const cache = new Map();
export function rgb(hex) { let c = cache.get(hex); if (!c) { const k = new THREE.Color(hex); cache.set(hex, c = [k.r, k.g, k.b]); } return c; }
export const tint = (hex, k) => { const c = rgb(hex); return [c[0] * k, c[1] * k, c[2] * k]; };

// Rounded box: each cube corner becomes three vertices, one per face.
const sgn = (c, a) => (c >> a) & 1 ? 1 : -1;
const BOX = (() => {
  const P = [], I = []; for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) P.push([0, 1, 2].map(k => sgn(c, k) * (k === a ? 1 : 0.7)));
  const tri = (a, b, c) => { const [p, q, r] = [P[a], P[b], P[c]], u = q.map((v, i) => v - p[i]), v = r.map((x, i) => x - p[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; n[0] * p[0] + n[1] * p[1] + n[2] * p[2] > 0 ? I.push(a, b, c) : I.push(a, c, b); };
  const id = (c, a) => c * 3 + a;
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, d = (a + 2) % 3; for (const s of [0, 1]) { const q = (i, j) => id((s << a) | (i << b) | (j << d), a); tri(q(0, 0), q(1, 0), q(1, 1)); tri(q(0, 0), q(1, 1), q(0, 1)); } }
  const flat = I.length;
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, d = (a + 2) % 3; for (const i of [0, 1]) for (const j of [0, 1]) { const c0 = (i << b) | (j << d), c1 = c0 | (1 << a); tri(id(c0, b), id(c1, b), id(c1, d)); tri(id(c0, b), id(c1, d), id(c0, d)); } }
  for (let c = 0; c < 8; c++) tri(id(c, 0), id(c, 1), id(c, 2));
  return { I, flat };
})();
const ICO = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1).attributes.position, V = [], I = [], m = new Map();
  for (let i = 0; i < g.count; i++) { const p = [g.getX(i), g.getY(i), g.getZ(i)], k = p.map(v => v.toFixed(3)).join(); if (!m.has(k)) { m.set(k, V.length); V.push(p); } I.push(m.get(k)); }
  return { V, I };
})();
const NONE = {}, J = Array.from({ length: 8 }, () => [0, 0, 0]);

const SGN = new Int8Array(24 * 3); for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) for (let e = 0; e < 3; e++) SGN[(c * 3 + a) * 3 + e] = sgn(c, e);
const BI = Uint8Array.from(BOX.I), SET = -32768;

// Vertices are packed to 36 bytes: bytes for normals and (square-rooted) colour,
// 1/256ths in shorts for the pop-in pivot and the surface-detail coordinates.
export class Geo {
  constructor(uv = false) { this.cap = 20000; this.icap = 60000; this.uvs = uv; this.grow(); this.ix = new Uint32Array(this.icap); this.reset(); }
  grow() { for (const [k, T, s] of [['p', Float32Array, 3], ['nn', Int8Array, 4], ['c', Uint8Array, 4], ['pv', Int16Array, 4], this.uvs ? ['uv', Float32Array, 2] : ['dt', Int16Array, 4]]) { const a = new T(this.cap * s); if (this[k]) a.set(this[k]); this[k] = a; } }
  // Pieces: every shape remembers when it first appeared, under a key that stays
  // the same between rebuilds. Only shapes with a new key pop into place.
  start(old, now, lead = 0) { this.reset(); this.old = old; this.now = now; this.lead = lead; this.born = new Map(); this.grp('_'); }
  grp(k) { this.gk = typeof k === 'string' ? strHash(k) : k; this.gi = 1e6; return this; }
  piece(u, y, w, id) {
    if (this.born) { const k = (Math.imul(this.gk, 0x9E3779B1) + Math.imul(id === undefined ? this.gi++ : typeof id === 'string' ? strHash(id) : id, 0x85EBCA6B)) | 0; let b = this.old?.get(k); if (b === undefined) { b = this.now < 0 ? -9 : this.now + this.lead * (this.oy + y) + this.rnd() * 0.12; if (this.now >= 0) this.pops = true; } this.born.set(k, b); this.pb = b < 0 ? SET : (b % 60) * 256; }
    this.px = (this.ox + u * this.ca + w * this.sa) * 256; this.py = (this.oy + y) * 256; this.pz = (this.oz - u * this.sa + w * this.ca) * 256; this.du = this.rnd() * 7; this.dv = this.rnd() * 7;
  }
  reset() { this.old = this.born = null; this.pops = this.airy = false; this.hang = 0; this.dry = 0; this.mat = 0; this.px = this.py = this.pz = 0; this.pb = SET; this.du = this.dv = 0; this.n = 0; this.m = 0; this.seed = 1; this.frame(0, 0, 0, 0); }
  frame(x, y, z, a = 0) { this.dry = 0; this.ox = x; this.oy = y; this.oz = z; this.an = a; this.ca = Math.cos(a); this.sa = Math.sin(a); this.seed = ((x * 131 + z * 977 + y * 37 + a * 11) * 8) | 0; return this; }
  rnd() { return hash(this.seed++, 17, 3); }
  need(k, i) {
    if (this.n + k > this.cap) { while (this.n + k > this.cap) this.cap *= 2; this.grow(); }
    if (this.m + i > this.icap) { while (this.m + i > this.icap) this.icap *= 2; const b = new Uint32Array(this.icap); b.set(this.ix); this.ix = b; }
  }
  put(x, y, z, a, b, c, col, k, s, t) { // world space, unit normal
    const n = this.n++, o = n * 3, q = n * 4, C = this.c, P = this.pv; this.p[o] = x; this.p[o + 1] = y; this.p[o + 2] = z; this.nn[q] = a * 127; this.nn[q + 1] = b * 127; this.nn[q + 2] = c * 127; k /= 2.6;
    let v = Math.sqrt(col[0] * k) * 255; C[q] = v > 255 ? 255 : v; v = Math.sqrt(col[1] * k) * 255; C[q + 1] = v > 255 ? 255 : v; v = Math.sqrt(col[2] * k) * 255; C[q + 2] = v > 255 ? 255 : v; C[q + 3] = 255;
    P[q] = this.px; P[q + 1] = this.py; P[q + 2] = this.pz; P[q + 3] = this.pb; if (this.dt) { this.dt[q] = (s + this.du) * 256; this.dt[q + 1] = (t + this.dv) * 256; this.dt[q + 2] = Math.trunc(this.mat) + 16 * this.dry; this.dt[q + 3] = this.airy ? -1 : (this.mat === 4.5 || this.mat === 5.5 ? 1 : 0) + (this.hang ? 2 * Math.max(0, Math.round((this.hang.length ? Math.hypot(x - this.hang[0], z - this.hang[1]) : this.hang - y) * 128)) : 0); } return n;
  }
  // One vertex in the local frame; normals need not be unit length.
  v(u, y, w, a, b, c, col, k = 1, s = u, t = y + w) { const l = 1 / (Math.sqrt(a * a + b * b + c * c) || 1), S = this.sa, A = this.ca; return this.put(this.ox + u * A + w * S, this.oy + y, this.oz - u * S + w * A, (a * A + c * S) * l, b * l, (c * A - a * S) * l, col, k, s, t); }
  local(u, y, w, out = [0, 0, 0]) { out[0] = this.ox + u * this.ca + w * this.sa; out[1] = this.oy + y; out[2] = this.oz - u * this.sa + w * this.ca; return out; }
  i(a, b, c) { this.ix[this.m++] = a; this.ix[this.m++] = b; this.ix[this.m++] = c; }
  tri(a, b, c, col) { // flat triangle in world space
    this.need(3, 3); const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], n0 = uy * vz - uz * vy, n1 = uz * vx - ux * vz, n2 = ux * vy - uy * vx, l = 1 / (Math.hypot(n0, n1, n2) || 1);
    for (const P of [a, b, c]) this.ix[this.m++] = this.put(P[0], P[1], P[2], n0 * l, n1 * l, n2 * l, col, 1, P[0], P[1] + P[2]);
  }
  // Box centred at (u,w), bottom at y. o: b bevel, j jitter, rx/ry/rz turns, ao bottom shade, taper, soft extra roundness
  box(u, y, w, su, sy, sw, col, o = NONE) {
    if (typeof col === 'number') col = rgb(col);
    const { j = 0, rz = 0, ry = 0, rx = 0, ao = 1, taper = 1, soft = 0 } = o, least = Math.min(su, sy, sw); if (least <= 0) return;
    const b = o.b ?? Math.min(0.04, least * 0.3), S = [su / 2, sy / 2, sw / 2], A = ry + this.an, cy = Math.cos(A), s2 = Math.sin(A);
    let a0 = cy, a1 = 0, a2 = s2, b0 = 0, b1 = 1, b2 = 0, c0 = -s2, c1 = 0, c2 = cy;
    if (rz || rx) { const cz = Math.cos(rz), sz = Math.sin(rz), cx = Math.cos(rx), sx = Math.sin(rx); a0 = cz * cy + sz * sx * s2; a1 = cz * sx * s2 - sz * cy; a2 = cx * s2; b0 = sz * cx; b1 = cz * cx; b2 = -sx; c0 = sz * sx * cy - cz * s2; c1 = sz * s2 + cz * sx * cy; c2 = cx * cy; }
    if (j) for (let c = 0; c < 8; c++) for (let k = 0; k < 3; k++) J[c][k] = (this.rnd() - 0.5) * j;
    this.piece(u, y + sy / 2, w, o.id); if (o.flow) this.du = this.dv = 0; const lg = su >= sy && su >= sw ? 0 : sy >= sw ? 1 : 2, l1 = (lg + 1) % 3, l2 = (lg + 2) % 3;
    const cnt = b < 0.007 ? BOX.flat : BI.length; this.need(24, cnt); const s = this.n, X = this.ox + u * this.ca + w * this.sa, Y = this.oy + y + sy / 2, Z = this.oz - u * this.sa + w * this.ca, nl = 1 / Math.sqrt((1 + soft) ** 2 + 2 * soft * soft), hi = (1 + soft) * nl, lo = soft * nl;
    for (let c = 0; c < 8; c++) { const up = (c >> 1) & 1, t = up ? taper : 1, k = up ? 1 : ao, jj = J[c];
      for (let a = 0; a < 3; a++) {
        const g = (c * 3 + a) * 3, g0 = SGN[g], g1 = SGN[g + 1], g2 = SGN[g + 2]; let q0 = g0 * (S[0] * t - (a === 0 ? 0 : b)), q1 = g1 * (S[1] - (a === 1 ? 0 : b)), q2 = g2 * (S[2] * t - (a === 2 ? 0 : b)); if (j) { q0 += jj[0]; q1 += jj[1]; q2 += jj[2]; }
        const n0 = g0 * (a === 0 ? hi : lo), n1 = g1 * (a === 1 ? hi : lo), n2 = g2 * (a === 2 ? hi : lo); let ds, dt; if (o.flow) { ds = u + (a === 0 ? q2 : q0) + o.flow; dt = Y + (a === 1 ? q2 : q1); } else { const q = lg === 0 ? q0 : lg === 1 ? q1 : q2; if (a === lg) { ds = l1 === 0 ? q0 : l1 === 1 ? q1 : q2; dt = l2 === 0 ? q0 : l2 === 1 ? q1 : q2; } else { ds = q; dt = q0 + q1 + q2 - q; } }
        this.put(X + q0 * a0 + q1 * a1 + q2 * a2, Y + q0 * b0 + q1 * b1 + q2 * b2, Z + q0 * c0 + q1 * c1 + q2 * c2, n0 * a0 + n1 * a1 + n2 * a2, n0 * b0 + n1 * b1 + n2 * b2, n0 * c0 + n1 * c1 + n2 * c2, col, k, ds, dt);
      } }
    const ix = this.ix; let m = this.m; for (let i = 0; i < cnt; i++) ix[m++] = s + BI[i]; this.m = m;
  }
  // Smooth lumpy ball
  rock(u, y, w, a, b, c, col, low = 0.7, bump = 0.24) {
    if (typeof col === 'number') col = rgb(col); this.piece(u, y, w); this.need(42, 240); const s = this.n, sd = this.seed; this.seed += 2;
    for (const [x, h, z] of ICO.V) { const k = 1 - bump / 2 + bump * hash((x * 50) | 0, (h * 50) | 0, (z * 50) | 0, sd); this.v(u + x * a * k, y + h * b * k, w + z * c * k, x / a, h / b, z / c, col, low + (1 - low) * (h * 0.5 + 0.5) * 1.15); }
    for (const i of ICO.I) this.ix[this.m++] = s + i;
  }
  // Turned shape from a [radius, height] outline. A repeated point makes a crisp ring.
  lathe(u, y, w, prof, col, sides = 10, o = {}) {
    if (typeof col === 'number') col = rgb(col); const { ph = 0, low = 1, sx = 1, sz = 1 } = o; this.piece(u, y, w); if (this.mat === M.fire) this.du = this.dv = 0; const R = prof.length; this.need(R * (sides + 1), R * sides * 6); const s = this.n, H0 = prof[R - 1][1] || 1;
    prof.forEach(([r, h], k) => { const a = prof[Math.max(0, k - 1)], b = prof[Math.min(R - 1, k + 1)]; let dr = b[0] - a[0], dh = b[1] - a[1]; if (k && prof[k - 1][0] === r && prof[k - 1][1] === h) { dr = b[0] - r; dh = b[1] - h; } else if (k < R - 1 && prof[k + 1][0] === r && prof[k + 1][1] === h) { dr = r - a[0]; dh = h - a[1]; }
      for (let i = 0; i <= sides; i++) { const t = ph + i / sides * Math.PI * 2, S = Math.sin(t), C = Math.cos(t); this.v(u + S * r * sx, y + h, w + C * r * sz, S * dh, -dr, C * dh, col, low + (1 - low) * h / H0, h, t * Math.max(r, 0.05)); } });
    for (let k = 0; k < R - 1; k++) for (let i = 0; i < sides; i++) { const a = s + k * (sides + 1) + i, b = a + sides + 1; this.i(a, a + 1, b + 1); this.i(a, b + 1, b); }
  }
  // Cloth: a grid bent into shape by f(i, j) -> [u, y, w] with i and j from 0 to 1, seen from both sides.
  sheet(f, nu, nv, col) {
    const c = typeof col === 'function' ? col : () => col, m = f(0.5, 0.5), N = (nu + 1) * (nv + 1), e = 0.01; this.piece(m[0], m[1], m[2]); this.need(N * 2, nu * nv * 12); const s = this.n;
    for (const q of [1, -1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu, b = j / nv, p = f(a, b), x = f(a + e, b), X = f(a - e, b), y = f(a, b + e), Y = f(a, b - e), A = [0, 1, 2].map(k => x[k] - X[k]), B = [0, 1, 2].map(k => y[k] - Y[k]); let h = c(a, b); if (typeof h === 'number') h = rgb(h); this.v(p[0], p[1], p[2], q * (A[1] * B[2] - A[2] * B[1]), q * (A[2] * B[0] - A[0] * B[2]), q * (A[0] * B[1] - A[1] * B[0]), h, q > 0 ? 1 : 0.8); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = s + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, h = d + 1; this.i(a, b, h); this.i(a, h, d); this.i(a + N, h + N, b + N); this.i(a + N, d + N, h + N); }
  }
  // A modelled surface, seen from outside only. f(a, b) -> [u, y, w]; it faces outwards when a goes round as (sin, cos) and b goes up.
  // dry: 0 lets snow settle, 12 keeps it clear; a number or a function of (a, b), as col.
  skin(f, nu, nv, col, dry = 0) {
    const c = typeof col === 'function' ? col : () => col, d = typeof dry === 'function' ? dry : () => dry, m = f(0.5, 0.5), e = 0.004, was = this.dry; this.piece(m[0], m[1], m[2]); this.need((nu + 1) * (nv + 1), nu * nv * 6); const s = this.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu, b = j / nv, p = f(a, b), x = f(a + e, b), X = f(a - e, b), y = f(a, Math.min(1, b + e)), Y = f(a, Math.max(0, b - e)), A = [x[0] - X[0], x[1] - X[1], x[2] - X[2]], B = [y[0] - Y[0], y[1] - Y[1], y[2] - Y[2]]; let h = c(a, b); if (typeof h === 'number') h = rgb(h); this.dry = Math.max(0, Math.min(12, Math.round(d(a, b)))); this.v(p[0], p[1], p[2], A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0], h); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = s + j * (nu + 1) + i, b = a + nu + 1; this.i(a, a + 1, b + 1); this.i(a, b + 1, b); } this.dry = was;
  }
  // Leaf card: a textured square whose shading normal comes from the plant, not the card.
  card(u, y, w, size, face, nrm, col, tile, k = 1, spin = 0) {
    if (typeof col === 'number') col = rgb(col); this.need(4, 6); const s = this.n, [a, b, c] = face, l = Math.hypot(a, b, c) || 1, F = [a / l, b / l, c / l];
    let R = Math.abs(F[1]) > 0.98 ? [1, 0, 0] : [F[2], 0, -F[0]]; const rl = Math.hypot(...R); R = R.map(v => v / rl); const U = [F[1] * R[2] - F[2] * R[1], F[2] * R[0] - F[0] * R[2], F[0] * R[1] - F[1] * R[0]], cs = Math.cos(spin) * size / 2, sn = Math.sin(spin) * size / 2;
    for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = p * cs - q * sn, h = p * sn + q * cs, o = this.v(u + R[0] * x + U[0] * h, y + R[1] * x + U[1] * h, w + R[2] * x + U[2] * h, nrm[0], nrm[1], nrm[2], col, k * (q > 0 ? 1.06 : tile === 1 ? 0.68 : 0.9)); this.uv[o * 2] = ((tile & 1) + 0.02 + (p + 1) * 0.48) / 2; this.uv[o * 2 + 1] = ((tile >> 1) + 0.02 + (1 - q) * 0.48) / 2; }
    this.i(s, s + 1, s + 2); this.i(s, s + 2, s + 3);
  }
  puff(u, y, w, r, col, n = 24, squash = 0.85) { // fluffy ball of leaves
    if (typeof col === 'number') col = rgb(col); this.piece(u, y, w); const ph = this.rnd() * 6;
    for (let i = 0; i < n; i++) { const h = 1 - (i + 0.5) / n * 1.75, q = Math.sqrt(Math.max(0, 1 - h * h)), t = ph + i * 2.4, a = Math.sin(t) * q, c = Math.cos(t) * q, k = r * (0.68 + this.rnd() * 0.2); this.card(u + a * k, y + h * k * squash, w + c * k, r * (0.85 + this.rnd() * 0.3), [a + this.rnd() * 0.8 - 0.4, h * 0.8 + 0.25, c + this.rnd() * 0.8 - 0.4], [a, h + 0.35, c], col, 0, 0.74 + 0.36 * (h * 0.5 + 0.5) + this.rnd() * 0.12, this.rnd() * 6); }
  }
  to(mesh) {
    const n = this.n, P = this.p, g = new THREE.BufferGeometry(), at = (k, a, s, norm) => g.setAttribute(k, new THREE.BufferAttribute(a.slice(0, n * s), s, norm)); mesh.geometry.dispose();
    at('position', P, 3); at('normal', this.nn, 4, true); at('color', this.c, 4, true); at('piv', this.pv, 4); if (this.uvs) at('uv', this.uv, 2); else at('det', this.dt, 4); g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.ix.subarray(0, this.m)) : this.ix.slice(0, this.m), 1));
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < n * 3; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    g.boundingSphere = n ? new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 0.3) : new THREE.Sphere(); mesh.geometry = g; mesh.visible = n > 0;
  }
}
// Once everything has popped in, mark the pieces as settled.
export function settle(mesh) { const a = mesh.geometry.attributes.piv; if (!a) return; for (let i = 3; i < a.array.length; i += 4) a.array[i] = SET; a.needsUpdate = true; }
