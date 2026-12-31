// Moments that the game master prepared, for the game and for the server. What the fields mean is in mods/cues.js.
import { WEATHER, W, r2 } from '../world.js';
import { MOODS } from '../moods.js';
import { TRACKS, EFFECTS } from '../tracks.js';
import { int, num } from './mini.js';
const LANG = /^[a-z]{2}$/, KINDS = ['tell', 'say', 'note'], id = v => typeof v === 'string' && v.length > 0 && v.length <= 12;
export const uid = () => Math.random().toString(36).slice(2, 9);
const texts = (o, n) => { const l = Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 12).filter(([k, v]) => LANG.test(k) && typeof v === 'string' && v.trim()).map(([k, v]) => [k, v.trim().slice(0, n)]); return l.length ? Object.fromEntries(l) : null; };
export function clean(q) { // a scene may come from somebody else's file
  if (!q || typeof q !== 'object') return null; const n = texts(q.n, 40), t = texts(q.t, 1200), h = texts(q.h, 80), c = texts(q.c, 40), u = texts(q.u, 60), e = q.e && typeof q.e === 'object' ? q.e : null; if (!n || q.g) return null; // cues of 2.11 that opened another scene are left out
  return { i: id(q.i) ? q.i : uid(), n, k: KINDS.includes(q.k) ? q.k : 'tell', ...(t ? { t } : {}), ...(h ? { h } : {}), ...(id(q.m) ? { m: q.m } : {}), ...(c ? { c } : {}), ...(u ? { u } : {}), ...(Object.hasOwn(EFFECTS, q.s ?? '') ? { s: q.s } : {}), ...(q.mu === '-' || q.mu === 'auto' || Object.hasOwn(TRACKS, q.mu ?? '') ? { mu: q.mu } : {}), ...(int(q.md, 1, MOODS.length - 1) ? { md: q.md } : {}), ...(e && num(e.h, 0, 24) && WEATHER.includes(e.wx) ? { e: { h: e.h, wx: e.wx } } : {}), ...(int(q.z, 1, 99) ? { z: q.z } : {}), ...(id(q.at) || Array.isArray(q.at) && q.at.length === 2 && q.at.every(v => num(v, 0, W)) ? { at: q.at } : {}), ...(Array.isArray(q.at) && q.v && num(q.v.y, -1e4, 1e4) && num(q.v.e, -2, 2) && num(q.v.d, 1, 90) ? { v: { y: q.v.y, e: q.v.e, d: q.v.d, p: q.v.p === 1 ? 1 : 0, l: int(q.v.l, 0, 3) ? q.v.l : -1 } } : {}), ...(q.d ? { d: 1 } : {}) };
}
/** The one that comes next: after the last one played, or else the first that was not. */
export const following = all => all.find((q, i) => !q.d && i > all.findLastIndex(c => c.d)) || all.find(q => !q.d);
/** Adds a cue, or puts it in the place of the one with the same i. after: the i of the cue it follows. Gives it back as it was kept, or null. */
export function put(all, q, after) { const n = clean(q); if (!n) return null; const at = all.findIndex(c => c.i === n.i), k = all.findIndex(c => c.i === after); if (at < 0 && all.length >= 60) return null; if (at >= 0) all[at] = n; else all.splice(k < 0 ? all.length : k + 1, 0, n); return n; }
/** Plays a cue for everybody. app: the game, or what stands in for it on the server. */
export function play(app, q) {
  if (q.md && app.w.env.m !== q.md) app.setMood(q.md); else if (q.e) app.setSky({ h: q.e.h, wx: q.e.wx, m: 0, run: 0 });
  const v = aim(app, q), o = app.stage.orbit, view = app.stage.view;
  if (q.c) { const T = { t: 'title', n: app.inMine(q.c), s: q.u ? app.inMine(q.u) : '', nt: q.c, st: q.u || {}, x: r2(v?.x ?? o.x), z: r2(v?.z ?? o.z), a: r2(v?.y ?? o.yaw), l: v ? v.l ?? -1 : view.cut ? view.level : -1 }; app.send(T); app.opening(T); } // the title flies there by itself
  else if (v?.mini) { const G = { t: 'gaze', m: v.mini }; app.send(G); app.gaze(G); } else if (v) { app.send({ t: 'view', ...v }); app.goView(v); }
  if (q.s) app.effect(q.s); if (q.mu) app.tune(q.mu === '-' ? '' : q.mu);
  if (q.t) { const m = q.k === 'say' && app.w.minis.get(q.m); if (m) app.utter(m, q.t); else app.tell({ k: q.k === 'note' ? 'note' : 'tell', t: q.t, ...(q.h ? { h: q.h } : {}) }); }
}
/** What the cameras come to: the mini a cue belongs to, or its place, seen as the GM saw it when the pin was set. */
function aim(app, q) {
  const p = q.at ?? q.m; if (Array.isArray(p)) { const s = app.w.surface(p[0], p[1], 0); return { x: p[0], z: p[1], ...(q.v || { y: r2(app.stage.orbit.yaw), e: 0, d: 13, p: 0, l: s.b && !s.deck ? 0 : -1 }) }; }
  const m = p && app.w.minis.get(p); return m ? { x: m.x, z: m.z, l: (b => b.b && !b.deck ? m.f : -1)(app.w.surface(m.x, m.z, m.f)), mini: m.id } : null;
}
