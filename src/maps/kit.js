// What the ready-made maps are drawn with. Everything comes out the same each time: no dates and no dice.
import { World, W, FOG, building, storeys, hash, r2, r3, toLocal, inside, nearCurve, edges } from '../world.js';
import { furnish, SIZE } from '../rooms.js';
export const N = Math.PI, S = 0, E = Math.PI / 2, WEST = -Math.PI / 2, COL = { red: '#c8452e', blue: '#3b6fb5', green: '#5a8f3c', gold: '#d9a520', violet: '#7a4fa3', grey: '#8a8f98' };
export function kit(tag) {
  const w = new World(); let n = 0; const id = () => tag + (n++).toString(36), put = o => { w.put(o); return o; };
  const k = { w, minis: [], fog: new Uint8Array(FOG * FOG), env: {},
    house: (x, z, wd, d, h, st, more = {}) => put({ ...building(x, z, more.a || 0, wd, d, h, st, more), id: id(), ...(more.i ? { r: more.r || 0, g: 0 } : {}) }),
    line: (kind, p, wd, st = 0, h) => put({ id: id(), k: kind, p: p.map(r2), w: wd, st, ...(h ? { h } : {}) }),
    path: (p, wd = 1, st = 0) => k.line('path', p, wd, st), water: (p, wd) => k.line('water', p, wd, 0), wall: (p, h, wd = 0.34) => k.line('fence', p, wd, 0, h), fence: p => k.line('fence', p, 0.1, 1), hedge: (p, h) => k.line('fence', p, 0.4, 2, h),
    p: (t, x, z, a = 0, f = 0) => put({ id: id(), k: 'p', t, x: r2(x), z: r2(z), a: r3(a), f }),
    /** With its back to a wall: x, z is a point on that wall, side is the way the wall lies (N, E, S or WEST). */
    back: (t, side, x, z, f = 0) => { const d = SIZE[t][1] + 0.21; return k.p(t, x - Math.sin(side) * d, z - Math.cos(side) * d, side, f); },
    /** A wall indoors, in board coordinates, with doors at the given places; an open archway is [x, z, 1]. */
    inner: (b, x0, z0, x1, z1, ...doors) => { const end = (x, z) => { const [u, v] = toLocal(b, x, z), s = v > b.d / 2 - 0.1 ? 0 : u > b.w / 2 - 0.1 ? 1 : v < 0.1 - b.d / 2 ? 2 : u < 0.1 - b.w / 2 ? 3 : -1; return [r2(u), r2(v), s]; }, o = w.o.get(b.id); return put({ ...o, iw: [...(o.iw || []), { f: 0, a: end(x0, z0), b: end(x1, z1), d: doors.map(([x, z, a]) => { const [u, v] = toLocal(b, x, z); return [r2(u), r2(v), a ? 1 : 0]; }) }] }); },
    /** No windows, only the doors given as [edge, distance from its middle]. */
    blind: (b, ...doors) => { const o = doors.map(([e, u]) => ({ e, t: r3(0.5 + u / (e % 2 ? b.d : b.w)), f: 0, k: 'door' })); for (const e of edges(b)) for (let m = Math.round(e.L / 1.2), i = 0; i < m; i++) { const u = ((i + 0.5) / m - 0.5) * e.L; if (!doors.some(q => q[0] === e.i && Math.abs(q[1] - u) < 0.75)) o.push({ e: e.i, t: r3(0.5 + u / e.L), f: 0, k: 'none' }); } return put({ ...w.o.get(b.id), o }); },
    /** Trees wherever `here` says so, clear of all that is built. Call it last. */
    trees: (here, { gap = 1.2, max = 150, pine = () => 0.5, big = 1 } = {}) => {
      w.derive(); const t = [], near = (l, r) => (x, z) => l.some(o => nearCurve(o, x, z) < o.w / 2 + r), road = near(w.of('path'), 0.75), wet = near(w.of('water'), 0.55), wall = near(w.of('fence'), 0.55);
      for (let i = 0; i < 4000 && t.length < max * 4; i++) { const x = -3 + hash(i, 1, tag.length) * 38, z = -3 + hash(i, 2, tag.charCodeAt(0)) * 38; if (!here(x, z)) continue; let ok = true; for (let j = 0; j < t.length && ok; j += 4) ok = Math.hypot(t[j] - x, t[j + 1] - z) > gap; if (!ok || w.of('b').some(b => inside(b, x, z, 1)) || w.of('p').some(p => Math.hypot(p.x - x, p.z - z) < 1.05 + SIZE[p.t][1] * 0.5) || k.minis.some(m => Math.hypot(m.x - x, m.z - z) < 1) || road(x, z) || wet(x, z) || wall(x, z)) continue; t.push(r2(x), r2(z), r2((0.7 + hash(i, 3) * 0.65) * big), hash(i, 4) < pine(x, z) ? 1 : 0); }
      if (t.length) put({ id: id(), k: 't', p: t });
    },
    mini: (kind, name, x, z, hp, c, a, f = 0) => k.minis.push({ id: tag + 'm' + k.minis.length, k: kind, n: name, c: COL[c], x, z, f, a, hp, mx: hp, t: 0, o: '', bt: 0, ot: 0 }),
    hide: (test, v = 1) => { for (let j = 0; j < FOG; j++) for (let i = 0; i < FOG; i++) if (test((i + 0.5) * W / FOG, (j + 0.5) * W / FOG)) k.fog[j * FOG + i] = v; },
    furnish: () => { w.derive(); for (const b of [...w.of('b')]) if (b.i) { for (const p of furnish(w, b)) w.put(p); w.put({ ...b, g: storeys(b) }); w.derive(); } },
    done: () => { w.fog.set(k.fog); return JSON.parse(JSON.stringify({ ...w.pack(), m: k.minis, e: { h: 15, wx: 'clear', run: 0, at: 0, s: 1, m: 0, q: 0, ...k.env } })); } };
  return k;
}
export const box = (x0, z0, x1, z1) => (x, z) => x > x0 && x < x1 && z > z0 && z < z1;
