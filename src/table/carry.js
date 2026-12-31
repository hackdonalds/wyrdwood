import { World, W, uid } from '../world.js';
/** Minis with a player come along to another board: into its scene s, on a clear and visible spot near the middle. */
export function carry(w, s) {
  const t = new World(); t.load(s); t.derive(); const far = (l, x, z, r) => l.every(p => Math.hypot(p.x - x, p.z - z) >= r); for (const m of w.minis.values()) {
    if (!m.o) continue; const i = s.m.findIndex(q => q.id === m.id); if (i >= 0) { const o = s.m[i]; s.m[i] = { ...m, x: o.x, z: o.z, f: o.f, a: o.a }; continue; } if (s.m.length >= 100) break;
    let best = null; for (let i = 0; i < 900; i++) { const a = i * 2.4, r = Math.sqrt(i) * 0.5, x = Math.round((W / 2 + Math.sin(a) * r) * 100) / 100, z = Math.round((W / 2 + Math.cos(a) * r) * 100) / 100; if (x < 0.5 || z < 0.5 || x > W - 0.5 || z > W - 0.5) continue; const f = t.surface(x, z, 0); if (f.b || t.wet(x, z) && !f.bridge || !far(s.m, x, z, 0.9) || !far(t.of('p'), x, z, 0.8)) continue; best ||= [x, z]; if (!t.fog[t.fogI(x, z)]) { best = [x, z]; break; } } const [x, z] = best || [W / 2, W / 2]; s.m.push({ ...m, x, z, f: 0, a: undefined });
  }
}
/** A scene made fresh for the table: everything in it is as new as now, and minis only belong to players somebody knows. */
export function fresh(s, known) { const t = Date.now(); s.m = s.m.map(m => ({ ...m, o: m.o && known(m.o) ? m.o : '', t, bt: t, ot: t })); s.e = { ...s.e, at: t }; s.x = (s.x || []).map(e => ({ ...e, id: uid(), t })); s.d = (s.d || []).map(d => [d[0], d[1], t]); return s; }
