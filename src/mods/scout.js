// Fog that opens by itself: what a player's mini can see from where it walks is shown. The GM's device works it out and sends only the cells that opened.
import { W, FOG, inside, innerWalls, toLocal } from '../world.js';
export const REACH = 6; // 30 feet
/** Cells of the fog that a mini standing at (x, z) on storey f sees. Outdoors a house stops the view just behind its wall; indoors the walls do, but for their doors. */
export function sights(w, x, z, f, R = REACH) {
  if (w.stale) w.derive(); const s = w.surface(x, z, f), home = s.b && !s.deck ? s.b : null, bs = w.of('b').filter(b => b !== home && Math.hypot(b.x - x, b.z - z) < R + (b.w + b.d) / 2), q = W / FOG, out = [];
  const [au, av] = home ? toLocal(home, x, z) : [0, 0], walls = home ? innerWalls(home).filter(q => q.f === f) : [], stops = (bu, bv) => walls.some(q => { const [px, py] = q.A, dx = q.B[0] - px, dy = q.B[1] - py, ex = bu - au, ey = bv - av, D = ex * dy - ey * dx; if (Math.abs(D) < 1e-9) return false; const t = ((px - au) * dy - (py - av) * dx) / D, k = ((px - au) * ey - (py - av) * ex) / D; if (t < 0 || t > 1 || k < 0 || k > 1) return false; const u = (k - 0.5) * q.L; return !q.doors.some(o => Math.abs(o.u - u) < 0.42); });
  for (let j = Math.max(0, Math.floor((z - R) / q)); j <= Math.min(FOG - 1, (z + R) / q); j++) for (let i = Math.max(0, Math.floor((x - R) / q)); i <= Math.min(FOG - 1, (x + R) / q); i++) {
    const X = (i + 0.5) * q, Z = (j + 0.5) * q, d = Math.hypot(X - x, Z - z); if (d > R) continue; let ok = true; if (home) ok = d < 0.6 || inside(home, X, Z, 0.35) && !stops(...toLocal(home, X, Z)); else { const n = Math.ceil(d / 0.25); for (let k = 1; k <= n && ok; k++) { const a = x + (X - x) * k / n, b = z + (Z - z) * k / n; if (bs.some(o => inside(o, a, b, -0.45))) ok = false; } } if (ok) out.push(j * FOG + i);
  } return out;
}
export default app => {
  const { w, stage, btn, store } = app, key = () => 'scout.' + app.table.key; let on = false, at = new Map(), late = 0, last = 0;
  app.on('open', () => { on = app.isGM && !!store.get(key(), false); at.clear(); clearTimeout(late); }); app.on('rekey', () => { if (app.isGM) store.set(key(), on); });
  app.scoutSwitch = () => btn('Heroes open it as they walk', () => { on = !on; store.set(key(), on); at.clear(); app.drawStrip(); if (on) { look(); app.toast('What a player\'s mini can see is revealed. Hide the board first.', 5000); } }, on ? 'on' : 'off');
  function look() {
    if (!on || !app.isGM || app.act || stage.held) return; const open = []; for (const m of w.minis.values()) { if (!m.o || m.hp <= 0) continue; const e = stage.minis.get(m.id); if (!e) continue; const p = e.root.position, f = e.walk?.f ?? m.f, k = `${Math.round(p.x * 2)},${Math.round(p.z * 2)},${f}`; if (at.get(m.id) === k) continue; at.set(m.id, k); for (const i of sights(w, p.x, p.z, f)) if (w.fog[i]) { w.fog[i] = 0; open.push(i); } }
    if (!open.length) return; stage.syncMinis(); app.persist(); app.send({ t: 'seen', c: open }); clearTimeout(late); const room = app.table.key; late = setTimeout(() => { if (app.table.key === room) app.sceneChanged(); }, 3000); // then once as part of the whole scene, for those who were not listening
  }
  app.on('frame', () => { const t = performance.now(); if (on && t - last > 250) { last = t; look(); } });
  app.msg.seen = (m, from, gm) => { if (!gm || app.isGM || m.bd !== w.bd || !Array.isArray(m.c)) return; let any = false; const hid = new Set([...w.minis.values()].filter(q => w.hidden(q, app.me)).map(q => q.id)); for (const i of m.c.slice(0, FOG * FOG)) if (app.int(i, 0, FOG * FOG - 1) && w.fog[i]) { w.fog[i] = 0; any = true; } if (!any) return; stage.syncMinis(); app.persist(); app.stage.snd('magic', { v: 0.08, rate: 1.5, gap: 5 }); for (const id of hid) { const q = w.minis.get(id); if (q && !w.hidden(q, app.me) && q.hp > 0) { app.toast(`You see ${q.n}.`, 3500); app.stage.snd('horn', { v: 0.12, rate: 0.8, gap: 4 }); } } };
};
