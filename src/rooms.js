import { HANG } from './wares.js';
// Furnishes houses. Everything is placed clear of doors, stairs, windows (if tall),
// joined rooms and whatever the GM put there by hand.
import { H, thick, hash, strHash, storeys, edges, inside, toLocal, toWorld, clamp, r3, THEMES, faces, innerWalls, inThick, solids } from './world.js';
// half width, half depth, tall enough to block a window. Measured from the models (work/ext.mjs).
export const SIZE = { table: [0.6, 0.56, 0], bed: [0.5, 0.64, 0], shelf: [0.53, 0.16, 1], chest: [0.36, 0.3, 0], rug: [0.79, 0.55, 0], fire: [0.6, 0.24, 1], lamp: [0.18, 0.13, 1], barrels: [0.38, 0.34, 0], crates: [0.49, 0.32, 0], chair: [0.2, 0.2, 0], bench: [0.5, 0.16, 0], desk: [0.44, 0.25, 0], wardrobe: [0.41, 0.21, 1], kitchen: [0.55, 0.23, 1], counter: [0.56, 0.23, 0], bath: [0.47, 0.29, 0], plant: [0.28, 0.27, 0], art: [0.26, 0.05, 1], banner: [0.23, 0.06, 1], throne: [0.36, 0.36, 1], altar: [0.45, 0.25, 0], statue: [0.24, 0.24, 1], weapons: [0.45, 0.17, 1], armour: [0.27, 0.18, 1], dummy: [0.44, 0.33, 1], anvil: [0.47, 0.26, 0], hay: [0.54, 0.5, 0], woodpile: [0.5, 0.23, 0], cage: [0.32, 0.32, 1], loom: [0.42, 0.24, 1], stairs: [0.5, 0.5, 0],
  garden: [0.58, 0.24, 0], well: [0.67, 0.5, 0], stall: [0.76, 0.56, 0], cart: [0.44, 1.17, 0], boat: [0.33, 0.97, 0], rock: [0.94, 0.89, 0], trough: [0.48, 0.19, 0], sign: [0.43, 0.29, 0], tent: [0.75, 0.79, 0], grave: [0.43, 0.65, 0], fountain: [0.81, 0.81, 0], scarecrow: [0.6, 0.25, 0], hive: [0.63, 0.45, 0], laundry: [0.95, 0.14, 0],
  bar: [0.57, 0.18, 1], keg: [0.32, 0.34, 0], stool: [0.13, 0.13, 0], darts: [0.22, 0.06, 1], antlers: [0.3, 0.06, 1], bard: [0.52, 0.4, 0], forge: [0.6, 0.35, 1], grindstone: [0.3, 0.27, 0], tools: [0.42, 0.06, 1], globe: [0.2, 0.19, 0], lectern: [0.33, 0.21, 0], font: [0.25, 0.25, 0], votives: [0.34, 0.14, 0], organ: [0.56, 0.24, 1], sacks: [0.44, 0.33, 0], scales: [0.44, 0.23, 0], brazier: [0.25, 0.25, 0], shields: [0.26, 0.06, 1], bunk: [0.43, 0.64, 1], target: [0.31, 0.24, 1], oven: [0.63, 0.47, 1], breadrack: [0.51, 0.19, 1], dough: [0.5, 0.28, 0], cauldron: [0.36, 0.36, 0], alembic: [0.5, 0.25, 0], potions: [0.49, 0.16, 1], orb: [0.25, 0.25, 0], crystals: [0.29, 0.28, 0], herbs: [0.46, 0.06, 1], clock: [0.18, 0.14, 1], cradle: [0.27, 0.32, 0], armchair: [0.29, 0.29, 0], rubble: [0.36, 0.3, 0], snag: [0.14, 0.14, 0] };
const REACH = { table: [0.64, 0.64], desk: [0.54, 0], wardrobe: [0.5, 0], fire: [0.41, 0], lamp: [0.26, 0], crates: [0.38, 0], dummy: [0.41, 0], keg: [0.5, 0], barrels: [0.39, 0] }; // stools and open doors: may touch other things, never a wall
const HUNG = new Set(['art', 'banner', ...HANG]);
const MID = new Set(['table', 'anvil', 'dummy', 'cauldron', 'dough', 'lectern', 'grindstone']), UP = ['bed', 'wardrobe', 'rug', 'chest', 'desk', 'art', 'bed', 'plant', 'bath', 'lamp', 'chair'];
// [ground floor, upper floors, single storey if different]. "!" faces the door, "*3" is how many.
const PLAN = {
  home: [['fire', 'table', 'kitchen', 'rug', 'clock', 'armchair', 'shelf', 'art', 'loom', 'cradle', 'plant', 'barrels', 'lamp'], UP, ['fire', 'table', 'bed', 'rug', 'kitchen', 'clock', 'armchair', 'chest', 'art', 'wardrobe', 'cradle', 'plant', 'lamp']],
  tavern: [['taproom!', 'fire', 'bard', 'keg', 'table*4', 'antlers', 'darts', 'keg', 'table*2', 'barrels', 'antlers', 'banner', 'lamp'], ['bed', 'chest', 'bed', 'art', 'bed', 'chest', 'bath', 'lamp']],
  smithy: [['forge!', 'anvil', 'tools', 'grindstone', 'weapons', 'barrels', 'armour', 'woodpile', 'tools', 'crates', 'shields', 'lamp'], UP],
  library: [['lectern', 'shelf*3', 'desk', 'rug', 'globe', 'shelf*3', 'armchair', 'clock', 'art', 'plant', 'lamp*2'], ['shelf*2', 'desk', 'rug', 'armchair', 'globe', 'shelf*3', 'statue', 'lamp']],
  chapel: [['altar!', 'rows', 'organ', 'votives*2', 'font', 'banner*2', 'statue*2', 'lamp*2'], ['shelf*2', 'desk', 'bed', 'chest', 'lamp']],
  store: [['scales!', 'shelf', 'crates', 'sacks', 'barrels', 'shelf', 'crates', 'sacks', 'chest', 'shelf', 'crates', 'barrels', 'lamp'], ['sacks*2', 'crates*3', 'hay*2', 'chest', 'lamp']],
  hall: [['throne!', 'rug!', 'banner*2', 'fire', 'long', 'armour*2', 'brazier*2', 'shields*2', 'weapons', 'statue', 'antlers', 'lamp*2'], ['bed', 'wardrobe', 'rug', 'desk', 'chest', 'banner', 'bath', 'art', 'armour', 'lamp']],
  guard: [['bunk', 'weapons', 'table', 'target', 'bunk', 'shields', 'chest', 'armour', 'dummy', 'cage', 'banner', 'shields', 'lamp'], ['bunk*2', 'chest', 'weapons', 'shields', 'table', 'banner', 'lamp']],
  bakery: [['oven!', 'dough', 'breadrack', 'sacks', 'breadrack', 'woodpile', 'table', 'barrels', 'dough', 'shelf', 'plant', 'lamp'], UP],
  alchemist: [['cauldron', 'potions!', 'alembic', 'herbs', 'potions', 'crystals', 'orb', 'shelf', 'herbs', 'lectern', 'desk', 'rug', 'globe', 'lamp'], ['bed', 'shelf*2', 'orb', 'potions', 'rug', 'desk', 'globe', 'crystals', 'chest', 'herbs', 'lamp']],
};
export const roomFor = (w, b) => {
  const k = strHash(b.id), A = b.w * b.d, any = l => l[Math.abs(k) % l.length], joined = w.of('b').some(o => o.id !== b.id && o.i && Math.hypot(o.x - b.x, o.z - b.z) < (o.w + o.d + b.w + b.d) / 4);
  if (b.st === 3) return b.rd || A < 11 ? any(['guard', 'library', 'guard']) : 'hall'; if (joined && A < 9) return any(['store', 'library', 'home']); if (b.rd) return any(['library', 'home', 'alchemist']); if (b.st === 4) return any(A > 13 ? ['tavern', 'home'] : ['home', 'store', 'home']); if (b.st === 5) return any(A > 13 ? ['tavern', 'store', 'home'] : ['bakery', 'store', 'home', 'alchemist']);
  return b.st === 2 ? any(A > 14 ? ['chapel', 'smithy', 'home'] : ['smithy', 'home', 'store']) : any(A > 13 ? ['tavern', 'home', 'tavern', 'bakery'] : ['home', 'bakery', 'home', 'alchemist']);
};
const hits = (p, q, m) => { // two turned rectangles
  const dx = q.x - p.x, dz = q.z - p.z; for (const o of [p, q]) for (const a of [o.a, o.a + Math.PI / 2]) { const c = Math.cos(a), s = -Math.sin(a), R = r => Math.abs(Math.cos(r.a) * c - Math.sin(r.a) * s) * r.u + Math.abs(Math.sin(r.a) * c + Math.cos(r.a) * s) * r.v; if (Math.abs(dx * c + dz * s) > R(p) + R(q) + m) return false; } return true;
};
// Changes whenever the shape of the room does, and not when the house is only moved.
export const layout = (w, b) => JSON.stringify([b.w, b.d, storeys(b), b.st, b.rd, b.rf === 'flat', (w.openings.get(b.id) || []).filter(o => o.k === 'door').map(o => [o.e, o.u.toFixed(1), o.f]), b.iw && innerWalls(b).map(q => [q.f, q.L, q.x - b.x, q.z - b.z, q.a - b.a, ...q.doors.map(o => o.u)].map(v => v.toFixed(2))), edges(b).map(e => w.free(b, e, 0.7).map(s => s.map(v => v.toFixed(1))))]);
const segs = (w, b, e, y) => e.inner || w.free(b, e, y);
const half = b => thick(b.st) / 2 + (b.st === 1 ? 0.035 : b.st === 4 ? 0.04 : 0.03); // wall face, with its beams and rough stones

// One storey of a house: what is taken, and whether something fits.
function room(w, b, f) {
  const th = half(b), es = [...edges(b), ...faces(b, f, th)], ops = w.openings.get(b.id) || [], others = w.of('b').filter(o => o.id !== b.id), near = others.filter(o => o.h > f * H + 0.6), busy = [], R = b.w / 2 * Math.cos(Math.PI / 16) - th;
  for (const o of ops) if (o.k === 'door' && o.f === f) { const e = es[o.e]; busy.push({ door: 1, x: e.x + Math.cos(e.a) * o.u - Math.sin(e.a) * 0.45, z: e.z - Math.sin(e.a) * o.u - Math.cos(e.a) * 0.45, a: e.a, u: 0.36, v: 0.5 }); }
  for (const q of innerWalls(b)) if (q.f === f) { const at = u => ({ x: q.x + Math.cos(q.a) * u, z: q.z - Math.sin(q.a) * u, a: q.a }); for (const [s, t] of solids(q)) busy.push({ wall: 1, ...at((s + t) / 2), u: (t - s) / 2, v: inThick(b.st) / 2 }); for (const o of q.doors) busy.push({ door: 1, ...at(o.u), u: 0.34, v: inThick(b.st) / 2 + 0.4 }); }
  const within = (x, z) => { if (!b.rd) return inside(b, x, z, 0.004 - th); const [u, v] = toLocal(b, x, z); return Math.hypot(u, v) < R + 0.004; };
  // join: may straddle the opening into a joined house
  const fits = (r, join) => { if (b.rd && r.t === 'stairs') { const [u, v] = toLocal(b, r.x, r.z); if (Math.hypot(u, v) + 0.49 < R + 0.01) return true; } let astray = false; const c = Math.cos(r.a), s = Math.sin(r.a), [fr, bk] = REACH[r.t] || [0, 0]; for (const u of [-r.u, r.u]) for (const v of [-Math.max(r.v, fr), Math.max(r.v, bk)]) { const x = r.x + c * u + s * v, z = r.z - s * u + c * v; if (within(x, z)) { if (!join && near.some(o => inside(o, x, z, 0.08))) return false; } else if (!join) return false; else astray = true; }
    if (astray) { const v0 = -Math.max(r.v, fr), v1 = Math.max(r.v, bk), n = 6; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = (i / n * 2 - 1) * r.u, v = v0 + (v1 - v0) * j / n, x = r.x + c * u + s * v, z = r.z - s * u + c * v; if (!within(x, z) && !near.some(o => { const h = 0.004 - half(o); if (!o.rd) return inside(o, x, z, h); const [p, q] = toLocal(o, x, z); return Math.hypot(p, q) < o.w / 2 * 0.98 + h; })) return false; } } return true; };
  const covers = (e, u, hw) => ops.some(o => o.e === e.i && o.f === f && o.k === 'window' && Math.abs(o.u - u) < hw + 0.2);
  const against = (t, e, u, d, turn) => { const [hw, hd] = SIZE[t]; return { t, x: e.x + Math.cos(e.a) * u - Math.sin(e.a) * d, z: e.z - Math.sin(e.a) * u - Math.cos(e.a) * d, a: e.a + (turn ? Math.PI / 2 : 0), u: hw, v: hd, e: e.i, at: u, d }; };
  return { th, es, ops, others, near, busy, fits, covers, against };
}

const ONCE = { taproom: 'bar', bard: 'bard', darts: 'darts', forge: 'forge', oven: 'oven', cauldron: 'cauldron', altar: 'altar', organ: 'organ', throne: 'throne', scales: 'scales' }; // houses that join share one of these
export function furnish(w, b, from = 0) {
  if (!THEMES.includes(b.i) || !PLAN[b.i]) return []; if (w.stale) w.derive();
  const out = [], n = storeys(b), th = half(b), es = edges(b), ops = w.openings.get(b.id) || [], sd = strHash(b.id) ^ ((b.r || 0) * 7919) ^ (from * 104729), A = b.w * b.d; let q = 0, id = 0; const rnd = () => hash(sd, q++, 5);
  const kept = w.of('p').filter(p => inside(b, p.x, p.z)), add = (t, x, z, a, f) => { let k; do k = b.id.slice(0, 7) + '-' + id++; while (w.o.has(k)); out.push({ id: k, k: 'p', t, x: r3(x), z: r3(z), a: r3(a), f, h: b.id, s: (rnd() * 9998 | 0) + 1 }); };
  const others = w.of('b').filter(o => o.id !== b.id), front = ops.find(o => o.k === 'door'); let stair = kept.find(p => p.t === 'stairs');
  if (n > 1 && !stair) { const c = []; for (const u of [-1, 1]) for (const v of [-1, 1]) { const R = b.rd ? 0.5 : 1, U = u * (b.w / 2 - th - 0.51 - (b.rd ? 0.03 : 0)) * (b.rd ? 0.7 : 1), V = v * (b.d / 2 - th - 0.51 - (b.rd ? 0.03 : 0)) * (b.rd ? 0.7 : 1), [x, z] = toWorld(b, U, V); let s = rnd() * 0.5 + (others.some(o => inside(o, x, z, 0.45)) ? -9 : 0) - kept.filter(p => !p.f && Math.hypot(p.x - x, p.z - z) < 0.9).length * 0.8; for (const o of ops) if (o.k === 'door') { const e = es[o.e]; s += Math.min(1.6, Math.hypot(e.x + Math.cos(e.a) * o.u - x, e.z - Math.sin(e.a) * o.u - z)); } c.push([s * R, x, z]); } c.sort((a, b) => b[0] - a[0]); add('stairs', c[0][1], c[0][2], b.a, 0); stair = out[0]; }
  for (let f = from; f < n; f++) {
    const high = f === n - 1 ? b.h - f * H : H, used = { v: 0 }; if (high < 0.9) continue; const S = room(w, b, f), { busy, fits, near } = S, ok = (r, m) => fits(r) && !busy.some(o => hits(r, o, m));
    if (stair) busy.push({ x: stair.x, z: stair.z, a: b.rd ? Math.atan2(stair.x - b.x, stair.z - b.z) : b.a, u: 0.5, v: 0.5 }); for (const p of kept) if (p.f === f && p.t !== 'stairs' && p.t !== 'rug') { const s = SIZE[p.t]; busy.push({ x: p.x, z: p.z, a: p.a, u: s[0], v: s[1] }); }
    const facing = front ? (b.rd ? (front.e + es.length / 2) % es.length : (front.e + 2) % 4) : 0;
    const joined = f ? [] : others.filter(o => o.i === b.i && Math.hypot(o.x - b.x, o.z - b.z) < (Math.hypot(o.w, o.d) + Math.hypot(b.w, b.d)) / 2 && es.some(e => [-0.4, 0, 0.4].some(k => inside(o, e.x + Math.cos(e.a) * e.L * k, e.z - Math.sin(e.a) * e.L * k)))), next = joined.length ? new Set(w.of('p').filter(p => !p.f && joined.some(o => inside(o, p.x, p.z))).map(p => p.t)) : null;
    let cover = false, turn = 0; const wall = (t, e, u, m = 0.05) => { const [hw, hd, tall] = turn ? [SIZE[t][1], SIZE[t][0], 0] : SIZE[t]; if (tall && !cover && S.covers(e, u, hw)) return null; for (let d = th + hd + 0.01, k = 0; k < (b.rd ? 7 : 1); k++, d += 0.06) { const r = S.against(t, e, u, d, turn); if (ok(r, m)) return r; } return null; };
    const put = (t, r) => { add(t, r.x, r.z, r.a, f); if (t !== 'rug') { busy.push(r); if (SIZE[t][1] > 0.07) used.v += r.u * r.v * 4; } return r; }; let core = null;
    const along = (t, e, tries) => { const hw = SIZE[t][turn]; for (const [s, k] of b.rd ? [[0, 0]] : w.free(b, e, f * H + 0.7).sort((a, c) => c[1] - c[0] - a[1] + a[0])) { if (!b.rd && k - s < hw * 2) continue; for (let i = 0; i < tries; i++) { const v = b.rd ? 0 : s + hw + th + 0.01 + (k - s - 2 * hw - 2 * th - 0.02) * (i === 0 ? rnd() > 0.5 ? 0 : 1 : rnd()), r = wall(t, e, v); if (r) return r; } } return null; };
    for (const item of n === 1 && PLAN[b.i][2] ? PLAN[b.i][2] : PLAN[b.i][f ? 1 : 0]) {
      const [name, times] = item.split('*'), t = name.replace('!', ''), face = es[facing];
      for (let c = 0; c < (+times || 1); c++) {
        if (next && ONCE[t] && next.has(ONCE[t]) || used.v > A * 0.36 && !HUNG.has(t) && !['lamp', 'rug'].includes(t)) break; let r = null;
        if (t === 'taproom') { // bottles on the wall, a counter in front with room to stand between, and stools
          const had = out.length; for (const face of b.rd ? [es[facing]] : [0, 1, 3, 2].map(k => es[(facing + k) % 4])) { if (out.length > had) break; const D = b.rd ? b.w : face.i % 2 ? b.w : b.d, at = (t, u, d) => { const q = S.against(t, face, u, d, 0); q.a = face.a; return q; }, m = !b.rd && face.L > 3.4 ? 2 : 1; for (const [s, k] of b.rd ? [[-0.6, 0.6]] : w.free(b, face, f * H + 0.7).sort((p, q) => q[1] - q[0] - p[1] + p[0]).slice(0, 1)) { let mid = clamp(0, s + m * 0.56 + th, k - m * 0.56 - th); if (stair) for (const v of [mid, s + m * 0.56 + th + 0.02, k - m * 0.56 - th - 0.02]) if (ok(at('bar', v, th + 0.2), 0.02)) { mid = v; break; } for (let i = 0; i < m; i++) { const u = mid + (i - (m - 1) / 2) * 1.1; let q = null; for (let d = th + 0.19; d < th + (b.rd ? 0.8 : 0.2) && !q; d += 0.06) { const c = at('bar', u, d); if (ok(c, -0.06)) q = c; } if (!q) continue; put('bar', q); if (D < 3) continue; const c = at('counter', u, q.d + 0.9); if (!ok(c, -0.06)) continue; put('counter', c); for (const v of [-0.27, 0.27]) { const s = at('stool', u + v, q.d + 1.3); if (ok(s, 0)) put('stool', s); } } } } continue; }
        if (t === 'rows') { const sg = { x: Math.sin(face.a), z: Math.cos(face.a) }, L = b.rd ? b.w : facing % 2 ? b.w : b.d, wide = (b.rd ? b.w * 0.7 : face.L) > 2.9; for (let d = 1.35; d < L - 0.75; d += 0.52) for (const u of wide ? [-0.68, 0.68] : [0]) { const q = { x: face.x + Math.cos(face.a) * u - sg.x * d, z: face.z - Math.sin(face.a) * u - sg.z * d, a: face.a + Math.PI, u: 0.5, v: 0.16, t: 'bench' }; if (ok(q, 0.02)) put('bench', q); } continue; }
        if (t === 'long') { const a = b.w > b.d ? b.a : b.a + Math.PI / 2, m = Math.min(3, Math.floor((Math.max(b.w, b.d) - 1.8) / 1.1)); for (let i = 0; i < m; i++) { const u = (i - (m - 1) / 2) * 1.1, q = { x: b.x + Math.cos(a) * u, z: b.z - Math.sin(a) * u, a, u: 0.55, v: 0.52, t: 'table' }; if (ok(q, -0.02)) put('table', q); } continue; }
        if (t === 'rug') { const c = core || { x: b.x, z: b.z, a: b.a }, k = name.includes('!') && front ? { x: (b.x + face.x) / 2, z: (b.z + face.z) / 2, a: face.a + Math.PI / 2 } : c; for (const a of [k.a, k.a + Math.PI / 2]) { const q = { t: 'rug', x: k.x, z: k.z, a, u: SIZE.rug[0], v: SIZE.rug[1] }; if (fits(q) && (!stair || !hits(q, busy.find(o => o.x === stair.x && o.z === stair.z), 0))) { put('rug', q); break; } } continue; }
        if (MID.has(t)) { let bs = -1e9; for (let i = 0; i < 160 && (i < 30 || !r); i++) { const R = i ? 0.42 : 0, U = (rnd() - 0.5) * 2 * R * b.w, V = (rnd() - 0.5) * 2 * R * b.d, q = { x: b.x + U * Math.cos(b.a) + V * Math.sin(b.a), z: b.z - U * Math.sin(b.a) + V * Math.cos(b.a), a: b.a + (rnd() > 0.6 ? Math.PI / 2 : 0), u: SIZE[t][0], v: SIZE[t][1], t }; if (!ok(q, i < 30 ? 0.12 : 0)) continue; const s = -Math.hypot(U, V) * (c ? 0 : 1) - i * 0.01; if (s > bs) { bs = s; r = q; } } if (r) core ||= r; }
        else { if (name.includes('!')) r = wall(t, face, 0) || along(t, face, 6); const o = es.map(e => [rnd(), e]).sort((a, b) => a[0] - b[0]); for (cover of SIZE[t][2] && !HUNG.has(t) && t !== 'lamp' ? [false, true] : [false]) for (const [, e] of o) { if (r) break; r = along(t, e, 7); } cover = false; if (!r && t === 'bed') { turn = 1; for (const [, e] of o) if (!r) r = along(t, e, 7); turn = 0; } }
        if (r) put(t, r); else break;
      }
    }
  }
  return out;
}

// After the house changed from a to b, find every piece a place in the new room. Pieces on a
// wall stay on that wall and the rest keep their relative spot; whatever no longer fits is put
// away (u: 1) until there is room again, and roof things (u: 2) until there is a flat roof.
const MIDLESS = new Set([...MID, 'rug', 'stool', 'globe', 'orb', 'font', 'brazier', 'armchair']);
export function refit(w, a, b, own, fresh) {
  if (w.stale) w.derive(); const n0 = storeys(a), n1 = storeys(b), t0 = half(a), t1 = half(b), rooms = new Map(), done = new Map(), turn = b.a - a.a, still = a === b, ea = edges(a);
  const roomAt = f => { let r = rooms.get(f); if (!r) rooms.set(f, r = room(w, b, f)); return r; }, inUp = () => Array.from({ length: n1 - 1 }, (_, i) => roomAt(i + 1).busy.filter(o => o.wall)).flat(), rect = (p, x = p.x, z = p.z, an = p.a) => { const s = SIZE[p.t]; return { t: p.t, p, x, z, a: an, u: s[0], v: s[1] }; };
  const settle = (p, r, f, u) => { const q = { ...p, x: r3(r.x), z: r3(r.z), a: Math.abs(r.a - p.a) < 1e-4 ? p.a : r3(r.a), f }; delete q.u; if (u) q.u = u; done.set(p.id, q.x === p.x && q.z === p.z && q.a === p.a && q.f === p.f && q.u === p.u ? p : q); };
  // Where the same spot is in the new room
  const axis = (v, hv, A, B) => { const lo = v - hv + A / 2 - t0, hi = A / 2 - t0 - v - hv, L = B / 2 - t1; if (lo < 0.2 && lo <= hi) return -L + Math.max(0.005, lo) + hv; if (hi < 0.2) return L - Math.max(0.005, hi) - hv; return -L + hv + (2 * L - 2 * hv) * lo / (lo + hi); };
  const spot = p => { if (still) return rect(p); const [u, v] = toLocal(a, p.x, p.z), s = SIZE[p.t], an = p.a + turn; let U, V;
    if (a.rd || b.rd) { if (a.rd && b.rd) { const q = Math.hypot(u, v) || 1e-6, gap = a.w / 2 - q, Q = gap < s[1] + t0 + 0.3 ? Math.max(0, b.w / 2 - gap + t0 - t1) : q * b.w / a.w; U = u / q * Q; V = v / q * Q; } else { const k = b.rd ? 0.7 : 1; U = u / a.w * b.w * k; V = v / a.d * b.d * k; } }
    else { const c = Math.abs(Math.cos(p.a - a.a)), n = Math.abs(Math.sin(p.a - a.a)); U = axis(u, c * s[0] + n * s[1], a.w, b.w); V = axis(v, n * s[0] + c * s[1], a.d, b.d); }
    const [x, z] = toWorld(b, U, V); return rect(p, x, z, an); };
  const wallOf = p => { const s = SIZE[p.t]; for (const e of p.f < n0 ? [...ea, ...faces(a, p.f, t0)] : ea) { const q = Math.cos(p.a - e.a); for (const t of [0, 1]) if ((t ? Math.abs(q) < 0.03 : q > 0.99)) { const dx = p.x - e.x, dz = p.z - e.z, d = -(dx * Math.sin(e.a) + dz * Math.cos(e.a)), u = dx * Math.cos(e.a) - dz * Math.sin(e.a); if (!(e.inner && d < e.m) && Math.abs(u) < e.L / 2 + (a.rd ? 0.05 : 0) && d - s[t ? 0 : 1] < t0 + (a.rd ? 0.45 : 0.14)) return { i: e.i, t }; } } return null; };
  const rank = p => p.t === 'stairs' ? 0 : p.h ? 2 : 1, list = own.map((p, i) => [rank(p), i, p]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(q => q[2]);
  for (const p of list) {
    const stairs = p.t === 'stairs', deck = p.u === 2 || !p.u && !stairs && a.rf === 'flat' && p.f >= n0, r = spot(p); let f = stairs ? 0 : p.f;
    if (deck) { if (b.rf !== 'flat') { settle(p, r, n1, 2); continue; } f = n1; } else if (f >= n1 || stairs && n1 === 1 && b.rf !== 'flat' && (p.u || n0 > 1)) { settle(p, r, f, 1); continue; }
    const R0 = roomAt(f), S = stairs ? { ...R0, busy: [...R0.busy, ...inUp()] } : R0, soft = p.t === 'rug', met = q => q.p && !p.u && !q.p.u && !fresh?.has(p.id) && !fresh?.has(q.p.id) && hits(rect(p), rect(q.p), -0.03); // was already touching before
    const free = (q, m = -0.03) => S.fits(q, true) && (soft || !S.busy.some(o => hits(q, o, m) && !met(o)));
    const on = p.u ? null : wallOf(p), hung = HUNG.has(p.t) || p.t === 'lamp' && on, tall = SIZE[p.t][2], backed = q => S.es.some(e => { const dx = q.x - e.x, dz = q.z - e.z, u = dx * Math.cos(e.a) - dz * Math.sin(e.a); return Math.cos(q.a - e.a) > 0.99 && Math.abs(dx * Math.sin(e.a) + dz * Math.cos(e.a)) < 0.7 && Math.abs(u) < e.L / 2 + 0.05 && (b.rd && !e.inner || segs(w, b, e, f * H + 0.7).some(([s, t]) => u > s + 0.1 && u < t - 0.1)) && !(S.covers(e, u, SIZE[p.t][0] - 0.12)); });
    const slide = cover => { // along its own wall first, then the neighbours
      const cand = [], [hw, hd] = SIZE[p.t]; for (const e of S.es) for (const t of p.t === 'bed' ? [on?.t || 0, on?.t ? 0 : 1] : [on?.t || 0]) { const w1 = t ? hd : hw, d1 = t ? hw : hd; const ring = b.rd && !e.inner; for (const [s, k] of ring ? [[0, 0]] : segs(w, b, e, f * H + 0.7)) { const lo = ring ? 0 : s + w1 + 0.01, hi = ring ? 0 : k - w1 - 0.01; if (hi < lo) continue; const m = Math.max(1, Math.ceil((hi - lo) / 0.14)); for (let i = 0; i <= (ring ? 0 : m); i++) { const u = ring ? 0 : lo + (hi - lo) * i / m; if (tall && !t && !cover && S.covers(e, u, w1)) continue; for (let d = t1 + d1 + 0.01, j = 0; j < (ring ? 9 : 1); j++, d += 0.07) { const q = S.against(p.t, e, u, d, t); cand.push([Math.hypot(q.x - r.x, q.z - r.z) + (on && e.i !== on.i ? 0.8 : 0) + j * 0.01 + (t !== (on?.t || 0) ? 0.5 : 0), q]); } } } }
      cand.sort((x, y) => x[0] - y[0]); for (const [, q] of cand) if (free(q) && (!hung || backed(q))) return q; return null; };
    const drift = () => { if (hung) return null; const R = Math.max(b.w, b.d); for (let d = 0; d < R; d += 0.14) for (let i = 0; i < (d ? 14 : 1); i++) for (const t of [0, Math.PI / 2]) { const q = { ...r, x: r.x + Math.sin(i * 0.449) * d, z: r.z + Math.cos(i * 0.449) * d, a: r.a + t }; if (free(q)) return q; } return null; };
    let q = deck ? (inside(b, r.x, r.z, -0.35) ? r : null) || drift() : free(r) && (!hung || backed(r)) ? r : null;
    if (!q && !deck) { if (stairs) { for (const u of [-1, 1]) for (const v of [-1, 1]) if (!q) { const k = b.rd ? 0.68 : 1, [x, z] = toWorld(b, u * (b.w / 2 - t1 - 0.51) * k, v * (b.d / 2 - t1 - 0.51) * k); const c = { ...r, x, z, a: b.a }; if (S.fits(c, true) && !S.busy.some(o => (o.door || o.wall) && hits(c, o, -0.1))) q = c; } q ||= drift(); } else q = on || !MIDLESS.has(p.t) ? slide(false) || (tall && !hung ? slide(true) : null) || (on ? null : drift()) : drift(); if (!q && on && !hung) q = drift(); }
    if (q) { settle(p, q, f, 0); if (!soft) { const e = { ...q, p }; if (stairs) for (let i = 0; i < n1; i++) roomAt(i).busy.push(e); else S.busy.push(e); } } else settle(p, r, f, 1);
  }
  return own.map(p => done.get(p.id));
}
