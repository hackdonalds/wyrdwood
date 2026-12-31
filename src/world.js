// A scene is a list of free-form objects. Nothing snaps to a grid; everything
// that depends on neighbours (doors, bridges, gates, merged walls) is derived.
//   b building {x,z,a,w,d,h,st,rf,rd,p,ox,oz,o[]}   path/water/fence {p:[x,z,..],w,st}
//   t trees {p:[x,z,size,kind,..]}                  p prop {x,z,a,f,t}
// Objects are immutable: an edit replaces the object, so caches can key on it.
export const CONDITIONS = ['Poisoned', 'Frozen', 'Stunned', 'Restrained', 'Frightened', 'Charmed', 'Blinded', 'Invisible', 'Unconscious', 'Concentrating', 'Blessed', 'Burning'], UNSEEN = 7; // the order is what is stored, so only ever add at the end; UNSEEN is the place of Invisible
export const W = 32, F = 4, H = 1.5, FY = 0.05, FOG = 64;
export const hash = (a, b = 0, c = 0, d = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647 + d * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const strHash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return h; };
export const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const uid = () => Math.random().toString(36).slice(2, 9);
export const storeys = b => clamp(Math.round(b.h / H), 1, F);

// Local frame of a building: u = (cos,-sin), w = (sin,cos)
export const toLocal = (b, x, z) => { const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dz = z - b.z; return [dx * c - dz * s, dx * s + dz * c]; };
export const toWorld = (b, u, w) => { const c = Math.cos(b.a), s = Math.sin(b.a); return [b.x + u * c + w * s, b.z - u * s + w * c]; };
export const inside = (b, x, z, grow = 0) => { const [u, w] = toLocal(b, x, z); return b.rd ? Math.hypot(u, w) < b.w / 2 + grow : Math.abs(u) < b.w / 2 + grow && Math.abs(w) < b.d / 2 + grow; };
const RSEG = 16;
export function edges(b) { // outline as walls: midpoint, outward angle, length
  if (b.rd) { const R = b.w / 2 * Math.cos(Math.PI / RSEG), L = b.w * Math.sin(Math.PI / RSEG); return Array.from({ length: RSEG }, (_, i) => { const a = b.a + i / RSEG * Math.PI * 2; return { i, x: b.x + Math.sin(a) * R, z: b.z + Math.cos(a) * R, a, L, ph: 0 }; }); }
  return [[0, b.d / 2, 0, b.w, b.ox], [b.w / 2, 0, 1, b.d, -b.oz], [0, -b.d / 2, 2, b.w, -b.ox], [-b.w / 2, 0, 3, b.d, b.oz]].map(([u, w, i, L, ph]) => { const [x, z] = toWorld(b, u, w); return { i, x, z, a: b.a + i * Math.PI / 2, L, ph }; });
}
// Walls inside a house. Their ends are kept relative to the house's stones (ox, oz), so pulling
// an outer wall leaves them where they are; an end marked with a side stays joined to that wall.
export const inThick = st => [0, 0.1, 0.15, 0.2, 0.13, 0.09][st];
const inner = new WeakMap();
export function innerWalls(b) {
  let l = inner.get(b); if (l) return l; l = []; const hw = b.w / 2, hd = b.d / 2, R = hw * Math.cos(Math.PI / RSEG), n = storeys(b);
  const at = ([U, V, s]) => { let u = U - b.ox, v = V - b.oz; if (b.rd) { const r = Math.hypot(u, v); if (r > 1e-3 && (s >= 0 || r > R)) { u *= R / r; v *= R / r; } return [u, v]; } if (s === 0) v = hd; if (s === 2) v = -hd; if (s === 1) u = hw; if (s === 3) u = -hw; return [clamp(u, -hw, hw), clamp(v, -hd, hd)]; };
  (b.iw || []).forEach((q, i) => {
    if (q.f >= n) return; const A = at(q.a), B = at(q.b), du = B[0] - A[0], dv = B[1] - A[1], L = Math.hypot(du, dv); if (L < 0.35 || !b.rd && [[0, hw], [1, hd]].some(([k, m]) => Math.abs(A[k] + B[k]) > 2 * m - 0.4 && A[k] * B[k] > 0 && Math.abs(A[k] - B[k]) < 0.3)) return;
    const [x, z] = toWorld(b, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
    l.push({ i, f: q.f, x, z, a: b.a + Math.atan2(-dv, du), L, A, B, free: [q.a[2] < 0, q.b[2] < 0], key: q.a.slice(0, 2).join(), doors: L < 0.9 ? [] : q.d.map(([U, V, k], j) => ({ j, k, u: clamp(((U - b.ox - A[0]) * du + (V - b.oz - A[1]) * dv) / L - L / 2, 0.4 - L / 2, L / 2 - 0.4), id: `${b.id}:n${q.f}.${Math.round(U * 10)}.${Math.round(V * 10)}` })) });
  }); inner.set(b, l); return l;
}
export const solids = (q, r = 0.32) => q.doors.reduce((l, o) => subtract(l, o.u - r, o.u + r), [[-q.L / 2, q.L / 2]]);
/** Both faces of every wall inside storey f, as outer edges whose room begins t away from them. */
export const faces = (b, f, t) => innerWalls(b).filter(q => q.f === f).flatMap(q => [0, 1].map(k => { const a = q.a + k * Math.PI, m = t - inThick(b.st) / 2; return { i: 100 + q.i * 2 + k, x: q.x + Math.sin(a) * m, z: q.z + Math.cos(a) * m, a, L: q.L, ph: 0, m, inner: solids(q).map(([s, e]) => k ? [-e, -s] : [s, e]) }; }));
export const roofRise = b => b.rf === 'flat' ? 0.4 : (b.rd ? b.w / 2 * 1.25 : Math.min(b.w, b.d) / 2) * b.p;
/** The stretch of edge e that runs inside building o. */
export function clipEdge(e, o, eps = 0.04) {
  const [u, w] = toLocal(o, e.x, e.z), c = Math.cos(e.a - o.a), s = Math.sin(e.a - o.a), t = [c, -s]; let lo = -e.L / 2, hi = e.L / 2;
  if (o.rd) { const R = o.w / 2 - eps, B = u * t[0] + w * t[1], D = B * B - (u * u + w * w - R * R); if (D <= 0) return null; lo = Math.max(lo, -B - Math.sqrt(D)); hi = Math.min(hi, -B + Math.sqrt(D)); }
  else for (const [p, d, half] of [[u, t[0], o.w / 2 - eps], [w, t[1], o.d / 2 - eps]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p) > half) return null; continue; } const a = (-half - p) / d, b = (half - p) / d; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); }
  return hi - lo > 1e-3 ? [lo, hi] : null;
}
export function subtract(list, a, b) { const out = []; for (const [x, y] of list) { if (b <= x || a >= y) out.push([x, y]); else { if (a > x) out.push([x, a]); if (b < y) out.push([b, y]); } } return out; }

/** A line whose two ends were merged runs round in a ring. */
export const ringed = p => p.length >= 8 && p[0] === p[p.length - 2] && p[1] === p[p.length - 1];
const smoothed = new WeakMap();
export function curve(o) { // corner-cut, then evenly spaced points
  let s = smoothed.get(o); if (s) return s; let q = []; for (let i = 0; i < o.p.length; i += 2) q.push([o.p[i], o.p[i + 1]]);
  const ring = ringed(o.p); if (ring) { const a = q[0], b = q[1], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; q = [m, ...q.slice(1), m]; } // start halfway along a side, so the seam is smooth
  for (let k = 0; k < 3 && q.length > 2; k++) { const n = [q[0]]; for (let i = 0; i < q.length - 1; i++) { const [a, b] = [q[i], q[i + 1]]; n.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } n.push(q[q.length - 1]); q = n; }
  let gap = 0.2; if (ring) { let L = 0; for (let i = 1; i < q.length; i++) L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); gap = L / Math.max(4, Math.round(L / 0.2)); }
  s = [q[0]]; let left = gap; for (let i = 0; i < q.length - 1; i++) { let [x, z] = q[i]; const [X, Z] = q[i + 1]; let l = Math.hypot(X - x, Z - z); while (l > left) { x += (X - x) * left / l; z += (Z - z) * left / l; s.push([x, z]); l -= left; left = gap; } left -= l; }
  if (ring) { if (Math.hypot(s.at(-1)[0] - s[0][0], s.at(-1)[1] - s[0][1]) < gap / 2) s.pop(); s.push([...s[0]]); s.ring = true; }
  if (s.length < 2) s.push([s[0][0] + 0.01, s[0][1]]); smoothed.set(o, s); return s;
}
export const nearCurve = (o, x, z) => { let d = 1e9; for (const [a, b] of curve(o)) { const e = (a - x) ** 2 + (b - z) ** 2; if (e < d) d = e; } return Math.sqrt(d); };
function cross(a, b, c, d) { const x = b[0] - a[0], y = b[1] - a[1], u = d[0] - c[0], v = d[1] - c[1], k = x * v - y * u; if (Math.abs(k) < 1e-9) return -1; const t = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / k, s = ((c[0] - a[0]) * y - (c[1] - a[1]) * x) / k; return t >= 0 && t <= 1 && s >= 0 && s <= 1 ? s : -1; }

// Fences, walls and hedges ------------------------------------------------------
// Everything about one of these is measured along its length: where the gates stand, and the unbroken runs between them. What is
// built, what minis walk around and what dice bounce off all use the same runs, so nothing can leave a gap the others do not see.
const FENCE_H = [0.675, 0.72, 0.68]; export const FENCE_MAX = [3, 1.6, 2.4], fenceH = f => f.h ?? FENCE_H[f.st] ?? 0.7;
export function onLine(q, s) { // point and heading at a distance along; carries on straight past the ends
  const { P, S, L } = q; if (q.ring) s = ((s % L) + L) % L; let i = 0, j = P.length - 2; while (i < j) { const m = (i + j + 1) >> 1; if (S[m] <= s) i = m; else j = m - 1; }
  const [x, z] = P[i], [X, Z] = P[i + 1], l = S[i + 1] - S[i], t = (s - S[i]) / l; return [x + (X - x) * t, z + (Z - z) * t, Math.atan2(X - x, Z - z)];
}
const nearSeg = (x, z, a, b) => { const X = b[0] - a[0], Z = b[1] - a[1], t = clamp(((x - a[0]) * X + (z - a[1]) * Z) / (X * X + Z * Z || 1), 0, 1), p = [a[0] + X * t, a[1] + Z * t]; return [Math.hypot(p[0] - x, p[1] - z), p]; };
const lined = new WeakMap(); const whole = f => { // its full course, and the box around it
  let q = lined.get(f); if (q) return q; const c = curve(f), P = c.map(p => [p[0], p[1]]); if (!c.ring) { const e = [f.p[f.p.length - 2], f.p[f.p.length - 1]], l = P[P.length - 1]; if (Math.hypot(e[0] - l[0], e[1] - l[1]) > 0.02) P.push(e); } q = { P, ring: !!c.ring, X0: 1e9, Z0: 1e9, X1: -1e9, Z1: -1e9 }; for (const [x, z] of P) { q.X0 = Math.min(q.X0, x); q.X1 = Math.max(q.X1, x); q.Z0 = Math.min(q.Z0, z); q.Z1 = Math.max(q.Z1, z); } lined.set(f, q); return q; };
const apart = (a, b, r) => a.X0 > b.X1 + r || b.X0 > a.X1 + r || a.Z0 > b.Z1 + r || b.Z0 > a.Z1 + r;
function fenceLine(w, f) {
  const me = whole(f), ring = me.ring, P = me.P.slice(), homes = w.k.b.filter(b => { const r = (b.w + b.d) / 2 + 1; return !(b.x + r < me.X0 || b.x - r > me.X1 || b.z + r < me.Z0 || b.z - r > me.Z1); }), REACH = 0.6, corner = [false, false];
  if (!ring) for (const e of [0, 1]) { // an end that stops just short of a house or another fence reaches it
    const E = e ? P[P.length - 1] : P[0]; let bd = REACH, Q = null, met = false; if (homes.some(b => inside(b, E[0], E[1], -0.05))) continue;
    for (const b of homes) if (Math.hypot(b.x - E[0], b.z - E[1]) < (b.w + b.d) / 2 + 1) for (const g of edges(b)) { const c = Math.cos(g.a) * g.L / 2, n = Math.sin(g.a) * g.L / 2, [d, p] = nearSeg(E[0], E[1], [g.x - c, g.z + n], [g.x + c, g.z - n]); if (d < bd) { bd = d; Q = [p[0] - Math.sin(g.a) * 0.1, p[1] - Math.cos(g.a) * 0.1]; } }
    for (const o of w.k.fence) { if (o === f) { const F = [f.p[e ? 0 : f.p.length - 2], f.p[e ? 1 : f.p.length - 1]], d = Math.hypot(F[0] - E[0], F[1] - E[1]); if (P.length > 9 && d < bd) { bd = d; Q = [(F[0] + E[0]) / 2, (F[1] + E[1]) / 2]; met = true; } continue; }
      const it = whole(o), O = it.P; if (E[0] < it.X0 - 1 || E[0] > it.X1 + 1 || E[1] < it.Z0 - 1 || E[1] > it.Z1 + 1) continue; if (!it.ring) for (const F of [O[0], O[O.length - 1]]) { const d = Math.hypot(F[0] - E[0], F[1] - E[1]); if (d < bd) { bd = d - 0.12; Q = [(F[0] + E[0]) / 2, (F[1] + E[1]) / 2]; met = true; } } // two ends meet halfway
      for (let i = 0; i < O.length - 1; i++) { const [d, p] = nearSeg(E[0], E[1], O[i], O[i + 1]); if (d < bd) { bd = d; Q = p; met = false; } } }
    corner[e] = met; if (Q && Math.hypot(Q[0] - E[0], Q[1] - E[1]) > 0.02) e ? P.push(Q) : P.unshift(Q);
  }
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + (Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) || 1e-5)); const L = S[S.length - 1], q = { P, S, L, ring, corner, gates: [], runs: [] };
  let G = []; for (const p of w.k.path) { const it = whole(p); if (apart(it, me, 1)) continue; const c = it.P; for (let i = 0; i < P.length - 1; i++) { if (P[i][0] < it.X0 - 1.3 || P[i][0] > it.X1 + 1.3 || P[i][1] < it.Z0 - 1.3 || P[i][1] > it.Z1 + 1.3) continue; for (let j = 0; j < c.length - 1; j++) { if (Math.abs(P[i][0] - c[j][0]) + Math.abs(P[i][1] - c[j][1]) > 1.2) continue; const t = cross(c[j], c[j + 1], P[i], P[i + 1]); if (t < 0) continue;
    const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], ex = c[j + 1][0] - c[j][0], ez = c[j + 1][1] - c[j][1], sin = Math.abs(dx * ez - dz * ex) / (Math.hypot(dx, dz) * Math.hypot(ex, ez) || 1), s = S[i] + t * (S[i + 1] - S[i]), [x, z] = onLine(q, s); if (!homes.some(b => inside(b, x, z))) { const h = (p.w * Math.min(1.6, 1 / Math.max(0.1, sin)) + 0.15) / 2 + 0.08; G.push([s - h, s + h]); } } } }
  G.sort((a, b) => a[0] - b[0]); G = G.reduce((l, g) => { const o = l[l.length - 1]; if (o && g[0] < o[1] + 0.2) o[1] = Math.max(o[1], g[1]); else l.push(g); return l; }, []); q.gates = G; // from post to post
  let R = [[0, L]]; for (const [a, b] of G) for (const k of ring ? [-L, 0, L] : [0]) R = subtract(R, a + k, b + k);
  const n = Math.ceil(L / 0.05); let from = -1; if (homes.length) for (let i = 0; i <= n + 1; i++) { const [x, z] = onLine(q, Math.min(L - 1e-4, i * L / n)), on = i <= n && homes.some(b => inside(b, x, z, -0.08)); if (on && from < 0) from = i; else if (!on && from >= 0) { R = subtract(R, from * L / n, (i - 1) * L / n); from = -1; } }
  R = R.filter(([a, b]) => b - a > 0.05); if (ring && R.length > 1 && R[0][0] < 0.01 && R[R.length - 1][1] > L - 0.01) { const [a] = R.pop(); R[0] = [a, L + R[0][1]]; } q.runs = R; return q;
}

export class World {
  constructor() { this.o = new Map(); this.fog = new Uint8Array(FOG * FOG); this.minis = new Map(); this.fx = new Map(); this.sw = new Map(); this.env = { ...FAIR }; this.v = 0; this.bd = 0; this.ice = []; this.derive(); }
  // Switches: doors (shut unless told otherwise), lamps and whole houses (lit unless told otherwise). Last one to touch it wins.
  open(k) { return this.sw.get(k)?.[0] === 1; }
  lit(k) { return this.sw.get(k)?.[0] !== 0; }
  flip(k, v, t) { const o = this.sw.get(k); if (o && o[1] >= t) return false; this.sw.set(k, [v, t]); return true; }
  put(o) { this.o.set(o.id, o); this.stale = true; }
  del(id) { this.o.delete(id); this.stale = true; }
  of(k) { return this.k?.[k] || []; }
  /** Is this mini out of sight for a player: in the fog, or invisible and not their own? The GM sees everything. */
  hidden(m, me) { return !!this.fog[this.fogI(m.x, m.z)] || !!m.cd?.includes(UNSEEN) && m.o !== me; }
  fogI(x, z) { const a = Math.floor(x / W * FOG), b = Math.floor(z / W * FOG); return a < 0 || b < 0 || a >= FOG || b >= FOG ? -1 : b * FOG + a; }
  derive() {
    this.stale = false; const k = this.k = { b: [], path: [], water: [], fence: [], t: [], p: [], u: [] }; for (const o of this.o.values()) k[o.u ? 'u' : o.k]?.push(o); // u: furniture put away for lack of room
    // Bridges: every stretch of path that runs over water
    this.bridges = []; for (const p of k.path) { const c = curve(p); let run = null; const wet = c.map(([x, z]) => k.water.some(q => nearCurve(q, x, z) < q.w / 2 + 0.12)); for (let i = 0; i <= c.length; i++) { if (wet[i]) { if (run === null) run = i; } else if (run !== null) { const a = Math.max(0, run - 2), b = Math.min(c.length - 1, i + 1); if (b - a > 1) this.bridges.push({ id: p.id + '~' + this.bridges.length, p: c.slice(a, b + 1), w: Math.max(0.8, p.w * 0.95) }); run = null; } } }
    this.fences = new Map(); for (const f of k.fence) this.fences.set(f.id, fenceLine(this, f));
    this.openings = new Map(); const group = new Map(k.b.map(b => [b.id, b.id])), root = i => { while (group.get(i) !== i) i = group.get(i); return i; };
    for (const a of k.b) for (const b of k.b) if (a.id < b.id && edges(a).some(e => clipEdge(e, b))) group.set(root(a.id), root(b.id));
    const doors = new Set();
    for (const b of k.b) { const l = this.findOpenings(b); this.openings.set(b.id, l); if (l.some(o => o.k === 'door')) doors.add(root(b.id)); }
    for (const b of k.b) if (!doors.has(root(b.id))) { // every group of joined buildings gets a front door
      const l = this.openings.get(b.id); let best = null; for (const e of edges(b)) for (const [s, t] of this.free(b, e, 0.6)) { const c = (s + t) / 2, sc = Math.min(t - s, 3) - e.i * 0.2; if (t - s > (b.rd ? 0.3 : 0.9) && !this.blocked(b, e, c, 0.6) && sc > (best?.sc ?? 0)) best = { sc, e: e.i, u: c }; }
      if (best) { doors.add(root(b.id)); this.openings.set(b.id, [...l.filter(o => o.f || o.e !== best.e || Math.abs(o.u - best.u) > 0.75), { e: best.e, u: best.u, f: 0, k: 'door' }]); }
    }
  }
  furniture(l) { for (const p of l) this.o.set(p.id, p); this.k = { ...this.k, p: [], u: [] }; for (const o of this.o.values()) if (o.k === 'p') (o.u ? this.k.u : this.k.p).push(o); } // moves props without working everything else out again
  free(b, e, y) { let l = [[-e.L / 2, e.L / 2]]; for (const o of this.of('b')) if (o !== b && o.h > y) { const c = clipEdge(e, o); if (c) l = subtract(l, c[0], c[1]); } return l; }
  blocked(b, e, u, y) { const x = e.x + Math.cos(e.a) * u + Math.sin(e.a) * 0.3, z = e.z - Math.sin(e.a) * u + Math.cos(e.a) * 0.3; const X = e.x + Math.cos(e.a) * u, Z = e.z - Math.sin(e.a) * u, big = o => o.w * o.d - b.w * b.d || (o.id > b.id ? 1 : -1); return this.of('b').some(o => o !== b && (y < o.h + roofRise(o) * 0.6 && inside(o, x, z, 0.2) || y < o.h && inside(o, X, Z, big(o) > 0 ? 0.04 : 0))); } // the second case: two walls in one plane, where only the larger house gets the window
  findOpenings(b) {
    const out = [], es = edges(b), n = storeys(b), gap = b.rd ? 0.3 : 0.72, clash = (e, u, f) => out.some(o => o.e === e && o.f === f && Math.abs(o.u - u) < gap);
    for (const o of b.o || []) { const e = es[o.e]; if (e && o.f < n) { const u = clamp((o.t - 0.5) * e.L, -e.L / 2 + 0.36, e.L / 2 - 0.36); if (this.free(b, e, o.f * H + 0.7).some(([s, t]) => u > s + 0.25 && u < t - 0.25) || b.rd) out.push({ e: o.e, u: b.rd ? 0 : u, f: o.f, k: o.k, own: true }); } }
    for (const p of this.of('path')) { const c = curve(p); for (const e of es) { const A = [e.x - Math.cos(e.a) * e.L / 2, e.z + Math.sin(e.a) * e.L / 2], B = [e.x + Math.cos(e.a) * e.L / 2, e.z - Math.sin(e.a) * e.L / 2];
      const add = u => { if (!b.rd) u = clamp(u, -e.L / 2 + 0.42, e.L / 2 - 0.42); else u = 0; if (!clash(e.i, u, 0) && this.free(b, e, 0.6).some(([s, t]) => u >= s + 0.2 && u <= t - 0.2 || b.rd)) out.push({ e: e.i, u, f: 0, k: 'door' }); };
      for (let i = 0; i < c.length - 1; i++) { const s = cross(c[i], c[i + 1], A, B); if (s >= 0) add((s - 0.5) * e.L); }
      for (const q of [c[0], c[c.length - 1]]) { const dx = q[0] - e.x, dz = q[1] - e.z, off = dx * Math.sin(e.a) + dz * Math.cos(e.a), u = dx * Math.cos(e.a) - dz * Math.sin(e.a); if (off > 0 && off < 0.55 && Math.abs(u) < e.L / 2) add(u); } } }
    for (let f = 0; f < n; f++) { if ((f === n - 1 ? b.h - f * H : H) < 1.2) continue; for (const e of es) {
      if (b.rd) { if ((e.i + f * 2) % 4 === 2 && !clash(e.i, 0, f) && this.free(b, e, f * H + 0.7).some(([s, t]) => t - s > e.L * 0.9) && !this.blocked(b, e, 0, f * H + 0.7)) out.push({ e: e.i, u: 0, f, k: 'window' }); continue; }
      for (const [s, t] of this.free(b, e, f * H + 0.7)) { const m = Math.floor((t - s - 0.35) / 1.25); for (let i = 0; i < m; i++) { const u = s + (t - s) * (i + 0.5) / m; if (!clash(e.i, u, f) && !this.blocked(b, e, u, f * H + 0.7)) out.push({ e: e.i, u, f, k: 'window' }); } } } }
    return out;
  }
  // Highest thing a mini can stand on at or below storey `max`.
  surface(x, z, max = F) {
    let best = { f: 0, y: this.wet(x, z) ? -0.22 : this.frozen(x, z) ? -0.12 : 0.01 };
    for (const g of this.bridges) for (let i = 0; i < g.p.length; i++) if (Math.hypot(g.p[i][0] - x, g.p[i][1] - z) < g.w / 2) { best = { f: 0, y: bridgeY(g, i) + 0.05, bridge: true }; break; }
    for (const b of this.of('b')) if (inside(b, x, z)) { if (b.ru) { best.y = Math.max(best.y, FY); continue; } const n = storeys(b), f = Math.min(max, b.rf === 'flat' && max >= n ? n : n - 1); const y = f === n ? b.h + FY : f * H + FY; if (y > best.y) best = { f, y, b, deck: f === n }; }
    return best;
  }
  river(x, z) { return this.of('water').some(q => nearCurve(q, x, z) < q.w / 2); }
  frozen(x, z) { return this.ice.some(([a, b, r]) => Math.hypot(a - x, b - z) < r) && this.river(x, z); } // ice made by a spell carries a mini
  wet(x, z) { return this.river(x, z) && !this.ice.some(([a, b, r]) => Math.hypot(a - x, b - z) < r); }
  pack() { return { v: this.v, bd: this.bd, s: 2, o: [...this.o.values()], g: rle(this.fog), m: [...this.minis.values()], e: this.env, x: [...this.fx.values()], d: [...this.sw].filter(([k]) => this.o.has(k.split(':')[0])).map(([k, v]) => [k, ...v]) }; }
  load(p) { const o = p.o.slice(0, 1500).map(cleanObj).filter(Boolean), g = new Uint8Array(FOG * FOG); unrle(p.g, g); this.o = new Map(o.map(q => [q.id, q])); this.fog.set(g); this.v = p.v; this.stale = true; }
}
export const doorKey = (b, e, o) => `${b.id}:${e.i}.${o.f}.${b.rd ? 0 : Math.round((o.u + e.ph) * 1.5)}`;
export const bridgeY = (g, i) => 0.05 + Math.sin(i / (g.p.length - 1) * Math.PI) * Math.min(0.34, g.p.length * 0.02);
export const PROPS = ['laundry', 'table', 'bed', 'shelf', 'chest', 'rug', 'fire', 'lamp', 'stairs', 'barrels', 'crates', 'garden', 'well', 'stall', 'cart', 'boat', 'rock', 'chair', 'bench', 'desk', 'wardrobe', 'kitchen', 'counter', 'bath', 'plant', 'loom', 'art', 'banner', 'throne', 'altar', 'statue', 'weapons', 'armour', 'dummy', 'cage', 'anvil', 'hay', 'woodpile', 'trough', 'sign', 'tent', 'grave', 'fountain', 'scarecrow', 'hive', 'bar', 'keg', 'stool', 'darts', 'antlers', 'bard', 'forge', 'grindstone', 'tools', 'globe', 'lectern', 'font', 'votives', 'organ', 'sacks', 'scales', 'brazier', 'shields', 'bunk', 'target', 'oven', 'breadrack', 'dough', 'cauldron', 'alembic', 'potions', 'orb', 'crystals', 'herbs', 'clock', 'cradle', 'armchair', 'rubble', 'snag', 'yuletree', 'gifts', 'snowman', 'sleigh', 'wreath'];
export const THEMES = ['home', 'tavern', 'smithy', 'library', 'chapel', 'store', 'hall', 'guard', 'bakery', 'alchemist'];
export function cleanObj(o) { // scenes come over the network
  if (!o || typeof o.id !== 'string') return null; const n = (v, a, b, d = 0) => Number.isFinite(v) ? clamp(v, a, b) : d, id = o.id.slice(0, 12), xy = { x: n(o.x, -4, 36, 16), z: n(o.z, -4, 36, 16) }, pts = m => Array.isArray(o.p) && o.p.length >= m && o.p.length < 3000 ? o.p.map(v => n(v, -8, 40)) : null;
  if (o.k === 'b') return { id, k: 'b', ...xy, a: n(o.a, -50, 50), w: n(o.w, 1, 20, 3), d: n(o.d, 1, 20, 3), h: n(o.h, 1.1, F * H + 0.4, H), st: [1, 2, 3, 4, 5].includes(o.st) ? o.st : 1, rf: ['gable', 'hip', 'flat'].includes(o.rf) ? o.rf : 'gable', rd: o.rd ? 1 : 0, p: n(o.p, 0.4, 2.2, 1), ox: n(o.ox, -50, 50), oz: n(o.oz, -50, 50), o: (Array.isArray(o.o) ? o.o : []).slice(0, 60).map(q => ({ e: n(q?.e, 0, 15) | 0, t: n(q?.t, 0, 1, 0.5), f: n(q?.f, 0, 3) | 0, k: ['door', 'window', 'none'].includes(q?.k) ? q.k : 'window' })), ...(Array.isArray(o.iw) && o.iw.length ? { iw: o.iw.slice(0, 40).map(q => { const e = p => [n(p?.[0], -70, 70), n(p?.[1], -70, 70), n(p?.[2], -1, 3, -1) | 0]; return { f: n(q?.f, 0, F - 1) | 0, a: e(q?.a), b: e(q?.b), d: (Array.isArray(q?.d) ? q.d : []).slice(0, 8).map(p => [n(p?.[0], -70, 70), n(p?.[1], -70, 70), p?.[2] ? 1 : 0]) }; }) } : {}), ...(THEMES.includes(o.i) ? { i: o.i, r: n(o.r, 0, 999) | 0, g: n(o.g, 0, F, storeys(o)) | 0 } : {}), ...(o.ru ? { ru: 1 } : {}) };
  if (o.k === 'p') return { id, k: 'p', ...xy, a: n(o.a, -50, 50), f: n(o.f, 0, F) | 0, t: PROPS.includes(o.t) ? o.t : 'barrels', ...(n(o.s, 0, 9999) | 0 ? { s: o.s | 0 } : {}), ...(typeof o.h === 'string' ? { h: o.h.slice(0, 12) } : {}), ...(o.u === 1 || o.u === 2 ? { u: o.u } : {}) };
  if (o.k === 't') { const p = pts(4); return p && { id, k: 't', p: p.slice(0, p.length - p.length % 4) }; }
  if (['path', 'water', 'fence'].includes(o.k)) { const p = pts(2); return p && { id, k: o.k, p: p.slice(0, p.length - p.length % 2), w: n(o.w, 0.05, 6, 0.9), st: n(o.st, 0, 2) | 0, ...(o.k === 'fence' && Number.isFinite(o.h) ? { h: clamp(o.h, 0.3, 3) } : {}) }; }
  return null;
}
// Sky and weather, set by the GM. h: hour, wx: weather, run: clock running since `at`.
const DAY = 10 * 60000;
export const WEATHER = ['clear', 'cloud', 'rain', 'storm', 'snow', 'fog'], SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'], FAIR = { h: 15, wx: 'clear', run: 0, at: 0, s: 1, m: 0, q: 0 };
export const cleanEnv = e => e && typeof e === 'object' ? { h: Number.isFinite(e.h) ? ((e.h % 24) + 24) % 24 : 15, wx: WEATHER.includes(e.wx) ? e.wx : 'clear', run: e.run ? 1 : 0, at: Number.isFinite(e.at) ? Math.min(e.at, Date.now() + 5000) : 0, s: [0, 1, 2, 3].includes(e.s) ? e.s : 1, m: [1, 2, 3, 4, 5].includes(e.m) ? e.m : 0, q: e.q ? 1 : 0 } : { ...FAIR };
export const hourOf = e => (e.h + (e.run ? (Date.now() - e.at) / DAY * 24 : 0)) % 24;
export function rle(a) { const o = []; for (let i = 0; i < a.length;) { let j = i; while (j < a.length && a[j] === a[i]) j++; o.push(a[i].toString(36) + (j - i > 1 ? '*' + (j - i).toString(36) : '')); i = j; } return o.join(','); }
function unrle(s, out) { if (typeof s !== 'string') throw new Error('bad scene'); let i = 0; for (const t of s.split(',')) { const [v, n] = t.split('*'); let k = n ? parseInt(n, 36) : 1; const x = parseInt(v, 36); if (!(k > 0) || !(x >= 0) || i + k > out.length) throw new Error('bad scene'); while (k--) out[i++] = x; } if (i !== out.length) throw new Error('bad scene'); }

export const STYLE = { 1: { rf: 'gable', p: 1.05 }, 2: { rf: 'gable', p: 0.9 }, 3: { rf: 'flat', p: 1 }, 4: { rf: 'gable', p: 0.85 }, 5: { rf: 'gable', p: 1.3 } }, STYLES = ['Cottage', 'Stone', 'Castle', 'Log cabin', 'Plank house'], thick = st => [0, 0.16, 0.24, 0.3, 0.2, 0.15][st]; // wall thickness
export const building = (x, z, a, w, d, h, st, more = {}) => ({ id: uid(), k: 'b', x: r3(x), z: r3(z), a: r3(a), w: r3(w), d: r3(d), h, st, rf: STYLE[st].rf, rd: 0, p: STYLE[st].p, ox: 0, oz: 0, o: [], ...more });
export function starter(w) {
  w.o.clear(); const add = o => { const q = { id: uid(), ...o }; w.put(q); return q; }, line = (k, p, wd, st = 0) => add({ k, p, w: wd, st });
  line('water', [23.5, -8, 22.4, 1, 20.6, 6, 21.6, 11, 20.8, 16, 19.4, 21, 20.6, 27, 19.6, 40], 2.5);
  w.put(building(11.6, 11.4, 0.18, 5.2, 3.3, 2.9, 1, { i: 'tavern', r: 0, g: 0 })); w.put(building(13.2, 13, 0.18, 2.7, 3.4, 1.7, 1, { i: 'tavern', r: 0, g: 0 })); w.put(building(8.7, 12.4, 0.18, 2.5, 2.5, 1.5, 2, { rf: 'hip', i: 'store', r: 0, g: 0 }));
  w.put(building(27, 10.6, -0.3, 4.4, 4, 1.8, 3, { i: 'hall', r: 0, g: 0 })); w.put(building(25.2, 8.6, 0, 2.7, 2.7, 4.6, 2, { rd: 1, p: 1.15, i: 'guard', r: 0, g: 0 }));
  w.put(building(14.2, 22.6, -0.35, 3.6, 2.6, 1.6, 2, { i: 'smithy', r: 0, g: 0 }));
  line('path', [-6, 19.6, 3, 18.4, 9, 18.3, 14, 18, 18, 17.6, 23, 17.4, 26, 16, 27.4, 12.9], 1); line('path', [13.6, 14.9, 13.2, 16.4, 11.8, 18.1], 0.8); line('path', [14, 18.2, 13.7, 19.6, 13.8, 21.2], 0.75);
  line('fence', [5.4, 8, 5, 12, 5.2, 16, 6, 20.6, 8.8, 23.4], 0.24, 0); line('fence', [7.6, 7, 11, 6.6, 15.4, 7.2, 17.4, 9.4, 17.6, 13], 0.1, 1);
  const p = (t, x, z, a = 0, f = 0) => add({ k: 'p', t, x, z, a, f });
  p('fire', 16.9, 13.4); p('barrels', 9.2, 14.4, 0.18); p('lamp', 15.2, 16.9); p('crates', 16.9, 21.3, 1.2); p('garden', 9.6, 8.9, 0.18); p('well', 17.7, 19.6, 0.4); p('cart', 10.8, 22.3, 1); p('stall', 16.4, 16.1, 3.1); p('boat', 20.2, 21.6, 0.3); p('rock', 17.6, 24); p('sign', 9.6, 17.3, 0.4); p('hay', 12.2, 24.9, 0.5); p('trough', 13.6, 25.1, -0.35); p('hive', 8.2, 20.8, 0.3); p('dummy', 27.8, 14.6, 0.4); p('laundry', 6.5, 15.4, 1.45);
  const t = []; for (let i = 0; i < 1500 && t.length < 4 * 150; i++) { const x = -2 + hash(i, 1) * 36, z = -2 + hash(i, 2) * 36, d = Math.hypot(x - 15, z - 15); if (Math.sin(x * 0.42 + 1) + Math.cos(z * 0.37) * 0.9 + d / 9 < 1.75 || d < 8) continue; let ok = true; for (let j = 0; j < t.length; j += 4) if (Math.hypot(t[j] - x, t[j + 1] - z) < 1.15) { ok = false; break; } if (ok) t.push(r2(x), r2(z), r2(0.75 + hash(i, 3) * 0.6), Math.sin(x * 0.3 + z * 0.2) > 0.15 ? 1 : 0); }
  add({ k: 't', p: t }); w.derive();
}
