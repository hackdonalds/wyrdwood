// Furniture belongs to its house: it comes with a storey, moves along when the house changes, and goes with it. For the game and for the server.
import { layout, furnish, refit } from '../rooms.js';
import { storeys, toLocal } from '../world.js';
/** How far inside a house something stands. */
export const deepIn = (b, p) => { const [u, v] = toLocal(b, p.x, p.z); return b.rd ? b.w / 2 - Math.hypot(u, v) : Math.min(b.w / 2 - Math.abs(u), b.d / 2 - Math.abs(v)); };
/** What stands in a house. Where two houses join, it belongs to the one it stands deeper in. */
export function contents(w, b, list = [...w.of('p'), ...w.of('u')], bs = w.of('b')) {
  return list.filter(p => { if (p.h && bs.some(o => o.id === p.h)) return p.h === b.id; const d = deepIn(b, p); return d > 0 && !bs.some(o => o.id !== b.id && deepIn(o, p) > d); });
}
function furnishNew(w, b) { // storeys that have never been furnished
  const n = storeys(b); if (!b.i || n <= (b.g || 0)) return; const l = furnish(w, b, b.g || 0), q = { ...b, g: n }, fresh = new Set(l.map(p => p.id)); w.put(q); for (const p of l) w.put(p); w.derive();
  if (b.g) for (const p of refit(w, q, q, contents(w, q), fresh)) w.put(p); if (w.stale) w.derive();
}
export function furnishAll(w) { w.derive(); for (const b of [...w.of('b')]) furnishNew(w, b); }
/** How every house is laid out now, to see later whether that changed. */
export const layouts = w => { if (w.stale) w.derive(); return new Map(w.of('b').map(b => [b.id, layout(w, b)])); };
const SHAPE = ['x', 'z', 'a', 'w', 'd', 'h', 'rd', 'st', 'rf'];
/** After every edit, before it is drawn. old: the objects before it; lays: the layouts before it. */
export function tidy(w, old, lays, fitted) {
  if (w.stale) w.derive(); const was = old && [...old.values()], P0 = was && was.filter(o => o.k === 'p'), B0 = was && was.filter(o => o.k === 'b');
  if (old) {
    for (const p of P0) if (p.h) { const q = w.o.get(p.id), b = w.o.get(p.h); if (q && q !== p && b && b === old.get(p.h)) { const n = { ...q }; delete n.h; w.put(n); } } // moved or restyled by hand: a shuffle leaves it alone
    for (const b of [...w.of('b')]) { const a = old.get(b.id); if (a && a !== b && b.id !== fitted && SHAPE.some(k => a[k] !== b[k])) for (const p of refit(w, a, b, contents(w, a, P0, B0).filter(p => w.o.has(p.id)))) w.put(p); if (w.stale) w.derive(); }
  }
  for (const b of [...w.of('b')]) furnishNew(w, b); if (w.stale) w.derive();
  for (const b of [...w.of('b')]) if (lays.has(b.id) && layout(w, b) !== lays.get(b.id)) w.furniture(refit(w, b, b, contents(w, b))); // a new door or a joined house may have taken somebody's place
}
/** Takes a thing off the board, a house with all that is in it. i: which tree of a group. */
export function drop(w, o, i) { if (o.k === 'b') for (const p of contents(w, o)) w.del(p.id); if (o.k !== 't') return w.del(o.id); const p = o.p.slice(); p.splice(i, 4); p.length ? w.put({ ...o, p }) : w.del(o.id); }
