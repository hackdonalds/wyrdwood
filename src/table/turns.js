// The order of a fight: S = { at: time stamp, r: round, c: id of who is up, l: [[id, number or null], …] }. Nothing here changes S; every step gives what is new about it.
import { fair, int } from './mini.js';
const id = v => typeof v === 'string' && v.length > 0 && v.length <= 12;
export const none = () => ({ at: 0, r: 0, c: '', l: [] });
export function clean(d) { if (!d || typeof d !== 'object' || !Number.isFinite(d.at) || d.at <= 0 || d.at > 9e15 || !Array.isArray(d.l)) return null; const seen = new Set(), l = []; for (const q of d.l.slice(0, 60)) if (Array.isArray(q) && id(q[0]) && !seen.has(q[0])) { seen.add(q[0]); l.push([q[0], int(q[1], -99, 199) ? q[1] : null]); } return { at: d.at, r: l.length && int(d.r, 0, 9999) ? d.r : 0, c: seen.has(d.c) ? d.c : '', l }; }
const alive = (w, q) => w.minis.get(q[0])?.hp > 0;
export function step(w, S, d) { const n = S.l.length, at = S.l.findIndex(q => q[0] === S.c); let r = S.r, i = at; for (let k = 0; k < n; k++) { i += d; if (i >= n) { i = 0; r++; } if (i < 0) { i = n - 1; r--; } if (r < 1) return null; if (alive(w, S.l[i])) return { c: S.l[i][0], r }; } return null; }
/** Puts somebody into the order, after the ones it ties with. */
export function place(S, i, v) { const l = S.l.filter(q => q[0] !== i), at = v === null ? -1 : l.findIndex(q => q[1] === null || q[1] < v); l.splice(at < 0 ? l.length : at, 0, [i, v]); return { l }; }
/** Takes minis out. If one of them was up, the next one is. */
export function without(w, S, ids) { let { c, r } = S; if (ids.includes(c)) { const at = S.l.findIndex(q => q[0] === c), on = [...S.l.slice(at + 1), ...S.l.slice(0, at)].filter(q => !ids.includes(q[0])), k = on.find(q => alive(w, q)) || on[0]; if (k && S.l.indexOf(k) < at) r++; c = k?.[0] || ''; } const l = S.l.filter(q => !ids.includes(q[0])); return { l, c, r: l.length ? r : 0 }; }
/** Rolls for whoever has no number yet, or for everybody when all have one. bonus: id → number */
export function roll(S, bonus) { const rest = S.l.some(q => q[1] === null); return { l: S.l.map(([i, v]) => [i, rest && v !== null ? v : fair(20) + (bonus.get(i) || 0)]).sort((a, b) => b[1] - a[1]) }; }
export function begin(w, S) { const l = [...S.l.filter(q => q[1] !== null), ...S.l.filter(q => q[1] === null)], f = l.find(q => alive(w, q)); return f ? { l, r: 1, c: f[0] } : null; }
