// Finds a way from here to there: through doors and gates, over bridges, around furniture.
// Everyone works out the same route, so only the destination is ever sent.
import { W, H, edges, subtract, curve, innerWalls, solids, onLine } from './world.js';
import { SIZE } from './rooms.js';
const C = 0.2, N = Math.ceil((W + 4) / C), at = v => Math.floor((v + 2) / C), mid = i => i * C - 2 + C / 2, WALL = 255, SLOW = 9, grids = new WeakMap(), FLAT = new Set(['rug', 'art', 'banner', 'chair', 'stairs', 'garden', 'darts', 'antlers', 'tools', 'shields', 'herbs', 'rubble']);
function grid(w, f) {
  let m = grids.get(w.k); if (!m) grids.set(w.k, m = []); const key = f + (w.k.p.length << 3); if (m[key]) return m[key]; const g = new Uint8Array(N * N);
  const stamp = (x, z, r, v, test) => { for (let j = Math.max(0, at(z - r)); j <= Math.min(N - 1, at(z + r)); j++) for (let i = Math.max(0, at(x - r)); i <= Math.min(N - 1, at(x + r)); i++) if (g[j * N + i] < v && (test ? test(mid(i), mid(j)) : Math.hypot(mid(i) - x, mid(j) - z) < r)) g[j * N + i] = v; };
  const run = (x0, z0, x1, z1, r, v) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(l / 0.1)); for (let i = 0; i <= n; i++) stamp(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, r, v); };
  if (!f) {
    for (const q of w.of('water')) for (const [x, z] of curve(q)) stamp(x, z, q.w / 2, SLOW);
    for (const [x, z, r] of w.ice) for (let j = Math.max(0, at(z - r)); j <= Math.min(N - 1, at(z + r)); j++) for (let i = Math.max(0, at(x - r)); i <= Math.min(N - 1, at(x + r)); i++) if (Math.hypot(mid(i) - x, mid(j) - z) < r) g[j * N + i] = 0;
    for (const b of w.bridges) for (const [x, z] of b.p) { const r = b.w / 2; for (let j = at(z - r); j <= at(z + r); j++) for (let i = at(x - r); i <= at(x + r); i++) if (i >= 0 && j >= 0 && i < N && j < N && Math.hypot(mid(i) - x, mid(j) - z) < r - 0.08) g[j * N + i] = 0; }
    for (const t of w.of('t')) for (let i = 0; i < t.p.length; i += 4) stamp(t.p[i], t.p[i + 1], 0.3, SLOW);
    for (const q of w.fences.values()) for (const [a, b] of q.runs) { const n = Math.ceil((b - a) / 0.1); for (let i = 0; i <= n; i++) { const [x, z] = onLine(q, a + (b - a) * i / n); stamp(x, z, 0.18, WALL); } }
  }
  for (const p of w.of('p')) if ((p.f || 0) === f && !FLAT.has(p.t)) { const s = SIZE[p.t], c = Math.cos(p.a), n = Math.sin(p.a); stamp(p.x, p.z, Math.hypot(s[0], s[1]), SLOW, (x, z) => { const X = x - p.x, Z = z - p.z; return Math.abs(X * c - Z * n) < s[0] && Math.abs(X * n + Z * c) < s[1]; }); }
  for (const b of w.of('b')) if (b.h > f * H + 0.6) for (const e of edges(b)) { let l = w.free(b, e, f * H + 0.6); for (const o of w.openings.get(b.id) || []) if (o.k === 'door' && o.e === e.i && o.f === f) l = subtract(l, o.u - 0.32, o.u + 0.32); for (const [s, t] of l) { const c = Math.cos(e.a), n = Math.sin(e.a); run(e.x + c * s, e.z - n * s, e.x + c * t, e.z - n * t, 0.15, WALL); } }
  for (const b of w.of('b')) for (const q of innerWalls(b)) if (q.f === f) for (const [s, t] of solids(q)) { const c = Math.cos(q.a), n = Math.sin(q.a); run(q.x + c * s, q.z - n * s, q.x + c * t, q.z - n * t, 0.13, WALL); }
  return m[key] = g;
}
export function route(w, a, b) {
  const direct = [[a.x, a.z], [b.x, b.z]]; if (w.stale) w.derive(); const f = w.surface(a.x, a.z, a.f), t = w.surface(b.x, b.z, b.f); if (f.f !== t.f || f.deck || t.deck) return direct;
  const g = grid(w, f.f), clear = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(l / 0.08)); for (let i = 1; i < n; i++) { const x = at(x0 + (x1 - x0) * i / n), z = at(z0 + (z1 - z0) * i / n); if (g[z * N + x] && Math.min(i, n - i) * 0.08 > 0.3) return false; } return true; };
  if (clear(a.x, a.z, b.x, b.z)) return direct;
  const S = at(a.z) * N + at(a.x), T = at(b.z) * N + at(b.x), tx = T % N, tz = T / N | 0, cost = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), heap = [], push = (k, i) => { let c = heap.length; heap.push([k, i]); while (c) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let c = 0; for (;;) { let m = c; for (const q of [2 * c + 1, 2 * c + 2]) if (q < heap.length && heap[q][0] < heap[m][0]) m = q; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return r; };
  cost[S] = 0; push(0, S); let found = false; const near = i => Math.hypot(i % N - S % N, (i / N | 0) - (S / N | 0)) < 1.6 || Math.hypot(i % N - tx, (i / N | 0) - tz) < 1.6;
  while (heap.length) { const [, i] = pop(); if (i === T) { found = true; break; } if (cost[i] < 0) continue; const c0 = cost[i], x = i % N, z = i / N | 0; cost[i] = -1 - c0;
    for (let q = 0; q < 8; q++) { const dx = [1, -1, 0, 0, 1, 1, -1, -1][q], dz = [0, 0, 1, -1, 1, -1, 1, -1][q], X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const j = Z * N + X; if (cost[j] < 0 || g[j] === WALL && !near(j) || q > 3 && (g[z * N + X] === WALL || g[Z * N + x] === WALL)) continue; const k = c0 + (q > 3 ? 1.414 : 1) * (1 + (g[j] === WALL ? 40 : g[j])); if (k < cost[j]) { cost[j] = k; from[j] = i; push(k + Math.hypot(X - tx, Z - tz), j); } } }
  if (!found) return direct; const l = [[b.x, b.z]]; for (let i = from[T]; i !== S && i >= 0; i = from[i]) l.push([mid(i % N), mid(i / N | 0)]); l.push([a.x, a.z]); l.reverse();
  const out = [l[0]]; for (let i = 0; i < l.length - 1;) { let j = l.length - 1; while (j > i + 1 && !clear(...l[i], ...l[j])) j--; out.push(l[j]); i = j; } return out;
}
