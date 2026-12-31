// Minis as they travel: what is checked before one is believed, and who may change what. For the game and for the server.
import { F, W, r3 } from '../world.js';
import { BASES } from '../bases.js';
import { within } from '../fx.js';
const COLORS = ['#c92c5b', '#2f7fb8', '#e0a030', '#2f8f5b', '#7b4fa3', '#e2703a'];
export const ID = /^[0-9a-f]{64}$/;
export const KINDS = { knight: 'Knight', mage: 'Wizard', sorceress: 'Sorceress', ranger: 'Ranger', rogue: 'Rogue', dwarf: 'Dwarf', priest: 'Priest', bard: 'Bard', farmer: 'Farmer', villager: 'Villager', innkeeper: 'Innkeeper', merchant: 'Merchant', guard: 'Guard', queen: 'Queen', goblin: 'Goblin', orc: 'Orc', skeleton: 'Skeleton', ghost: 'Ghost', wolf: 'Wolf', spider: 'Giant spider', bear: 'Bear', troll: 'Troll', golem: 'Snow golem', dragon: 'Dragon', santa: 'Santa Claus', rudolph: 'Rudolph' };
export const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b, clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
/** Later than what was there, also when a clock is wrong. */
export const next = t => Math.max(Date.now(), (t || 0) + 1);
const stamp = v => Math.min(+v || 0, Date.now() + 5000), conds = l => { const q = Array.isArray(l) ? [...new Set(l.slice(0, 24).filter(v => int(v, 0, 11)))].sort((a, b) => a - b) : []; return q.length ? q : undefined; };
/** Conditions, base and owner: each with a time stamp of its own, apart from the place. */
export const lookOf = m => ({ cd: conds(m.cd), ct: stamp(m.ct) || undefined, b: int(m.b, 0, BASES.length - 1) ? m.b : undefined, o: ID.test(m.o) ? m.o : '', bt: stamp(m.bt), ot: stamp(m.ot) });
/** known(kind): whether there is such a kind here. */
export function cleanMini(m, known) {
  if (!m || typeof m.id !== 'string' || !known(m.k) || !num(m.x, 0, W) || !num(m.z, 0, W) || !int(m.f, 0, F) || !int(m.hp, 0, 999) || !int(m.mx, 1, 999)) return null;
  return { id: m.id.slice(0, 12), k: m.k, n: String(m.n ?? '').slice(0, 20), c: /^#[0-9a-f]{6}$/.test(m.c) ? m.c : COLORS[0], x: m.x, z: m.z, f: m.f, a: num(m.a, -50, 50) ? r3(m.a) : undefined, hp: m.hp, mx: m.mx, t: stamp(m.t), ...lookOf(m) };
}
export function newMini(w, { k, n, x, z, f, hp = 10, i = w.minis.size, name }) {
  const id = crypto.randomUUID().replace(/-/g, '').slice(0, 8), same = [...w.minis.values()].filter(m => m.k === k).length; w.minis.set(id, { id, k, n: n || name.slice(0, 16) + (same ? ' ' + (same + 1) : ''), c: COLORS[i % COLORS.length], x, z, f, hp, mx: hp, t: Date.now() }); return id;
}
/** Takes over a place, turn or wound if it is news. */
export function moved(o, m) { if (m.t <= o.t) return false; Object.assign(o, { x: m.x, z: m.z, f: m.f, a: m.a, hp: m.hp, t: m.t }); return true; }
/** Takes over base, owner and conditions as far as they are news and the sender may change them. Says whether anything was new. */
export function looks(m, q, gm, from) {
  const l = lookOf(q), may = gm || m.o === from, b = may && l.bt > (m.bt || 0), c = may && l.ct > (m.ct || 0), o = gm && l.ot > (m.ot || 0); if (c) Object.assign(m, { cd: l.cd, ct: l.ct }); if (b) Object.assign(m, { b: l.b, bt: l.bt }); if (o) Object.assign(m, { o: l.o, ot: l.ot }); return b || c || o;
}
export const tint = id => COLORS[parseInt(id.slice(0, 6), 16) % COLORS.length];
/** Who stands in a spell area. */
export const hits = (w, e) => [...w.minis.values()].filter(m => w.surface(m.x, m.z, m.f).f === e.f && within(e, m.x, m.z));
/** A fair number from 1 to s. */
export function fair(s) { const a = new Uint32Array(1), lim = 4294967296 - 4294967296 % s; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % s + 1; }
