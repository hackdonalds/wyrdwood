// Taking back what an agent did, and only that: what people did since stays.
const still = app => { const { w } = app; return ({ o: new Map(w.o), m: new Map([...w.minis].map(([k, m]) => [k, { ...m }])), g: w.fog.slice(), e: { ...w.env }, x: new Map(w.fx), s: new Map([...w.sw].map(([k, v]) => [k, v[0]])), c: app.castOf(), n: new Map([...w.minis.keys()].map(k => [k, app.notes.get(k)]).filter(q => q[1])) }); };
/** Does f, and notes in r0.did what changed. */
export async function track(app, f, r0) {
  const { w } = app, a = still(app), bd = w.bd; let r, bad = null; try { r = await f(); } catch (e) { bad = e; } const b = still(app), d = { bd, o: [], m: [], x: [], s: [], g: null, e: null }; for (const [k, v] of b.s) if (a.s.get(k) !== v) d.s.push([k, v]);
  for (const k of new Set([...a.o.keys(), ...b.o.keys()])) if (a.o.get(k) !== b.o.get(k)) d.o.push([k, a.o.get(k), b.o.get(k)]); const same = (p, q) => p && q && ['n', 'c', 'x', 'z', 'f', 'hp', 'mx', 'k', 'b', 'o', 'a'].every(k => p[k] === q[k]) && String(p.cd || '') === String(q.cd || ''); for (const k of new Set([...a.m.keys(), ...b.m.keys()])) if (!same(a.m.get(k), b.m.get(k))) d.m.push([k, a.m.get(k), b.m.get(k), a.c.get(k), a.n.get(k)]);
  for (const k of new Set([...a.x.keys(), ...b.x.keys()])) if (a.x.get(k) !== b.x.get(k)) d.x.push([k, a.x.get(k), b.x.get(k)]); if (a.g.some((v, i) => v !== b.g[i])) d.g = [a.g, b.g]; if (['h', 'wx', 's', 'm', 'run'].some(k => a.e[k] !== b.e[k])) d.e = a.e;
  if (d.o.length || d.m.length || d.x.length || d.s.length || d.g || d.e) r0.did.push(d); if (bad) throw bad; return r;
}
export function takeBack(app, r) {
  const { w } = app;
  let any = false; for (const d of r.did.splice(0).reverse()) { if (d.bd !== w.bd) continue; any = true; for (const [k, a, b] of d.o) if (w.o.get(k) === b) a ? w.o.set(k, a) : w.o.delete(k); if (d.o.length) w.stale = true; if (d.g) d.g[1].forEach((v, i) => { if (d.g[0][i] !== v && w.fog[i] === v) w.fog[i] = d.g[0][i]; });
    const now = Date.now(); for (const [k, a, b, c, n] of d.m) { const m = w.minis.get(k); if (!a) { w.minis.delete(k); continue; } if (!m) { if (b) continue; w.minis.set(k, { ...a, t: now }); if (c) app.setCast(k, c); if (n) app.notes.set(n, k); continue; } for (const f of ['n', 'c', 'x', 'z', 'f', 'hp', 'mx', 'b', 'o', 'a', 'cd']) if (b && String(a[f] ?? '') !== String(b[f] ?? '') && String(m[f] ?? '') === String(b[f] ?? '')) m[f] = a[f]; m.t = Math.max(now, m.t + 1); m.bt = Math.max(now, (m.bt || 0) + 1); m.ot = Math.max(now, (m.ot || 0) + 1); m.ct = Math.max(now, (m.ct || 0) + 1); }
    if (d.x.length) { app.delFx(d.x.filter(([k, a, b]) => !a && w.fx.get(k) === b).map(q => q[0])); for (const [k, a] of d.x) if (a) app.putFx({ ...a, id: k + 'u' }); } for (const [k, v] of d.s) if (w.sw.get(k)?.[0] === v) app.toggle({ id: k, k: k.includes(':') ? 'door' : 'light' }); if (d.e) app.setSky({ h: d.e.h, wx: d.e.wx, s: d.e.s, m: d.e.m, run: d.e.run }); }
  if (any) app.sceneChanged(); return any;
}
