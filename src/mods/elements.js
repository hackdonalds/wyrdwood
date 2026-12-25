// Fire, ice and lightning act on the board. Fire jumps from tree to hedge to house and leaves ashes, ice makes a river walkable, lightning runs
// through water. The GM's device works it out; everybody else gets the flames, the marks and the changed board. One undo brings it all back.
import { W, clamp, curve, edges, inside, r2, roofRise, toLocal, toWorld, uid } from '../world.js';
import { within } from '../fx.js';
import { SIZE } from '../rooms.js';
import { SCORCH, ICE } from '../blaze.js';
const SAFE = new Set(['well', 'fountain', 'rock', 'grave', 'anvil', 'statue', 'font', 'altar', 'brazier', 'forge', 'oven', 'fire', 'cauldron', 'alembic', 'orb', 'crystals', 'cage', 'armour', 'bath', 'snag', 'lamp', 'stairs', 'grindstone']), LAST = { t: 9, f: 6, p: 7, b: 22 }, MOST = 44;
/** Everything that would burn, with where it is. A house is one thing, a fence or hedge many. */
export function fuel(w) {
  const l = []; for (const t of w.of('t')) for (let i = 0; i < t.p.length; i += 4) l.push({ k: `t${t.p[i]},${t.p[i + 1]}`, kind: 't', x: t.p[i], z: t.p[i + 1], r: 0.42 * t.p[i + 2], h: 1.5 * t.p[i + 2] });
  for (const f of w.of('fence')) if (f.st) { let far = 1; const c = curve(f); c.forEach(([x, z], i) => { if (i) far += Math.hypot(x - c[i - 1][0], z - c[i - 1][1]); if (far < 0.9) return; far = 0; l.push({ k: `f${r2(x)},${r2(z)}`, kind: 'f', x, z, r: 0.34, h: 0.55 }); }); }
  for (const p of w.of('p')) if (!SAFE.has(p.t) && !w.surface(p.x, p.z, p.f).b) l.push({ k: 'p' + p.id, kind: 'p', id: p.id, x: p.x, z: p.z, r: Math.min(0.6, Math.max(...(SIZE[p.t] || [0.3]).slice(0, 2)) * 0.8), h: 0.6 });
  for (const b of w.of('b')) if (!b.ru && !(b.st === 3 && b.rf === 'flat')) l.push({ k: 'b' + b.id, kind: 'b', id: b.id, b, x: b.x, z: b.z, r: 0, h: b.h }); return l;
}
const gap = (a, b) => { // between two things, edge to edge
  const box = (q, x, z) => { const [u, v] = toLocal(q, x, z); return Math.hypot(Math.max(0, Math.abs(u) - q.w / 2), Math.max(0, Math.abs(v) - q.d / 2)); };
  if (a.b && b.b) return Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]].map(([s, t]) => box(b.b, ...toWorld(a.b, s * a.b.w / 2, t * a.b.d / 2)))); if (a.b) return box(a.b, b.x, b.z) - b.r; if (b.b) return box(b.b, a.x, a.z) - a.r; return Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;
};
export default app => {
  const { w, stage, el, btn } = app, fires = new Map(); let marks = [], shown = [], before = null, burnt = null, clock = 0, count = 0;
  // Marks ---------------------------------------------------------------------
  const clean = l => (Array.isArray(l) ? l.slice(-90) : []).filter(q => Array.isArray(q) && (q[0] === SCORCH || q[0] === ICE) && app.num(q[1], -6, W + 6) && app.num(q[2], -6, W + 6) && app.num(q[3], 0.1, 12)).map(q => q.slice(0, 4));
  const icy = () => JSON.stringify(marks.filter(m => m[0] === ICE)); let ice = '[]';
  function show() { stage.blaze.scar(marks); const n = icy(); if (n !== ice) { ice = n; w.ice = marks.filter(m => m[0] === ICE).map(m => m.slice(1)); w.stale = true; stage.syncMinis(); } }
  function mark(k, x, z, r) { const near = marks.find(m => m[0] === k && Math.hypot(m[1] - x, m[2] - z) < (k === ICE ? 0.3 : 0.5) && m[3] >= r); if (!near) marks = [...marks, [k, r2(x), r2(z), r2(r)]].slice(-90); }
  const tellMarks = () => { show(); app.send({ t: 'marks', l: marks }); app.keep(); };
  app.shared.marks = { pack: () => marks.length ? marks : null, load(d) { marks = clean(d); show(); } };
  app.msg.marks = (m, from, gm) => { if (gm && m.bd === w.bd) { marks = clean(m.l); show(); app.persist(); } };
  app.rubOut = (x, z, r) => { const n = marks.filter(m => Math.hypot(m[1] - x, m[2] - z) > r + m[3] * 0.6); if (n.length === marks.length) return false; marks = n; show(); return true; }; // the eraser takes them away as well

  // Flames --------------------------------------------------------------------
  const flame = f => { if (f.kind !== 'b') { const k = f.kind === 't' ? 1.9 : 1; return [[r2(f.x), 0.05, r2(f.z), r2(f.r * k), r2(f.h * (k > 1 ? 1.25 : 1))]]; } const b = f.b, l = [], top = b.h + roofRise(b) * 0.6; for (const q of edges(b).filter((_, i) => !b.rd || i % 4 === 0)) for (const u of q.L > 3 ? [-0.28, 0.28] : [0]) l.push([r2(q.x + Math.cos(q.a) * u * q.L + Math.sin(q.a) * 0.12), r2(b.h * 0.35), r2(q.z - Math.sin(q.a) * u * q.L + Math.cos(q.a) * 0.12), 0.8, 1.5]); for (const u of [-0.32, 0, 0.32]) { const [x, z] = toWorld(b, b.w >= b.d ? u * b.w : 0, b.w >= b.d ? 0 : u * b.d); l.push([r2(x), r2(top), r2(z), 1.2, 2]); } return l; }; // out of the windows and through the roof
  const cleanFire = l => (Array.isArray(l) ? l.slice(0, MOST) : []).filter(q => Array.isArray(q) && q.length === 5 && app.num(q[0], -6, W + 6) && app.num(q[1], 0, 12) && app.num(q[2], -6, W + 6) && app.num(q[3], 0, 3) && app.num(q[4], 0, 8));
  const light = () => stage.blaze.burn(app.isGM ? shown : shown.filter(q => !w.fog[w.fogI(q[0], q[2])]));
  const tellFire = () => { shown = [...fires.values()].flatMap(flame).slice(0, MOST); light(); app.send({ t: 'burn', l: shown }); };
  app.shared.burn = { pack: () => shown.length ? shown : null, load(d, force) { if (app.isGM) { if (force) stop(); return; } shown = cleanFire(d); light(); } };
  app.msg.burn = (m, from, gm) => { if (!gm || m.bd !== w.bd) return; const was = shown.length; shown = cleanFire(m.l); light(); if (shown.length > was) { stage.spooked = [shown.at(-1)[0], shown.at(-1)[2]]; } };
  function stop() { fires.clear(); clearInterval(clock); clock = 0; before = burnt = null; shown = []; light(); }

  // Burning, on the GM's device -------------------------------------------------
  function ignite(t, gen) {
    if (fires.has(t.k) || fires.size >= 60) return; if (!clock) { const was = { board: app.shot(), marks }; before = { back() { stop(); app.restore(was.board); marks = was.marks; show(); app.relayNow(); stage.rebuild(); stage.syncMinis(); app.send({ t: 'burn', l: [] }); app.sceneChanged(); app.drawStrip(); } }; app.addUndo(before); burnt = { b: 0, t: 0, f: 0, p: 0 }; count = 0; clock = setInterval(tick, 1000); const q = app.toast([el('span', { textContent: 'Something is burning.' }), btn('Put it out', () => { q.remove(); quench(() => true); }, 'go')], 9000, 'ask'); }
    fires.set(t.k, { ...t, gen, left: LAST[t.kind] * (0.85 + Math.random() * 0.3) }); stage.spooked = [t.x, t.z];
  }
  function quench(f) { let any = false; for (const [k, q] of fires) if (f(q)) { fires.delete(k); any = true; } if (any) { tellFire(); if (!fires.size) end(); } }
  function tick() {
    count++; const wet = ['rain', 'storm'].includes(w.env.wx), cold = w.env.wx === 'snow', done = []; for (const [k, f] of fires) { f.left--; if (wet && Math.random() < 0.3) { fires.delete(k); continue; } if (f.left <= 0) { done.push(f); fires.delete(k); } }
    if (!wet && count % 2 === 0) { const all = fuel(w).filter(t => !fires.has(t.k) && !done.some(d => d.k === t.k)); for (const f of [...fires.values()]) { const p = 0.42 * 0.84 ** f.gen * (cold ? 0.4 : 1); for (const t of all) { const d = gap(f, t); if (d < 0.75 && Math.random() < p * (1 - d / 1.1) * (t.kind === 'b' ? 0.5 : 1)) ignite(t, f.gen + 1); } } }
    if (done.length) ash(done); tellFire(); if (!fires.size) end();
  }
  function ash(l) { // what burned is gone, or what is left of it
    for (const f of l) { burnt[f.kind]++;
      if (f.kind === 'p') { w.del(f.id); mark(SCORCH, f.x, f.z, f.r + 0.35); }
      if (f.kind === 't') { for (const t of w.of('t')) { const i = t.p.findIndex((v, i) => i % 4 === 0 && v === f.x && t.p[i + 1] === f.z); if (i < 0) continue; const o = w.o.get(t.id), j = o ? o.p.findIndex((v, i) => i % 4 === 0 && v === f.x && o.p[i + 1] === f.z) : -1; if (j < 0) continue; const p = o.p.slice(); p.splice(j, 4); p.length ? w.put({ ...o, p }) : w.del(o.id); } if (Math.random() < 0.45) w.put({ id: uid(), k: 'p', t: 'snag', x: f.x, z: f.z, a: r2(Math.random() * 6), f: 0, s: 1 + Math.random() * 900 | 0 }); mark(SCORCH, f.x, f.z, 0.85); }
      if (f.kind === 'f') { for (const o of [...w.o.values()]) if (o.k === 'fence' && o.st) app.cutLine(o, (x, z) => Math.hypot(x - f.x, z - f.z) < 0.62); mark(SCORCH, f.x, f.z, 0.55); }
      if (f.kind === 'b') { const b = w.o.get(f.id); if (!b) continue; w.derive(); for (const p of app.contents(b)) w.del(p.id); const n = { ...b, ru: 1, h: Math.min(b.h, 1.5), rf: 'flat', iw: [] }; for (const k of ['i', 'g', 'r']) delete n[k]; w.put(n); mark(SCORCH, b.x, b.z, Math.min(5, Math.max(b.w, b.d) * 0.62)); for (const m of w.minis.values()) if (m.f && inside(b, m.x, m.z)) m.f = 0; stage.air.dust(b); stage.snd('thunder', { x: b.x, z: b.z, v: 0.35, rate: 0.6 }); }
    }
    w.derive(); show(); app.relayNow(); stage.rebuild(); stage.syncMinis(); app.sceneChanged();
  }
  function end() {
    clearInterval(clock); clock = 0; const u = before, n = burnt; before = burnt = null; if (!n || !(n.b + n.t + n.f + n.p)) return; const said = [[n.b, 'house', 'houses'], [n.t, 'tree', 'trees'], [n.f + n.p, 'thing', 'things']].filter(q => q[0]).map(([k, a, b]) => `${k} ${k === 1 ? a : b}`).join(', ');
    const t = app.toast([el('span', { textContent: 'The fire is out. Burned:' }), el('b', { textContent: said }), btn('Undo', () => { t.remove(); if (app.takeUndo(u)) u.back(); }, 'go')], 15000, 'ask');
  }

  // Spells ----------------------------------------------------------------------
  const spots = e => { const l = []; for (const q of w.of('water')) for (const [x, z] of curve(q)) if (within(e, x, z, q.w / 2)) l.push([x, z, q]); return l; };
  const was = new Map();
  app.on('cast', e => { // on every device; only the GM's changes anything
    const at = was.get(e.id); if (at && Math.hypot(at[0] - e.x, at[1] - e.z) < 0.4 && at[2] === e.k) return; was.set(e.id, [e.x, e.z, e.k]); if (was.size > 80) was.delete(was.keys().next().value); if (!['fire', 'ice', 'storm'].includes(e.k) || e.f) return;
    const mid = e.s % 3 ? [e.x + Math.sin(e.a) * e.r / 2, e.z + Math.cos(e.a) * e.r / 2] : [e.x, e.z], river = spots(e); if (e.k === 'storm') { stage.spooked = mid; if (river.length) zap(river); } if (!app.isGM) return; const size = e.s % 3 ? e.r / 2 : e.r;
    if (e.k === 'fire') { const n = marks.length; marks = marks.filter(m => m[0] !== ICE || !within(e, m[1], m[2], m[3])); const melted = n !== marks.length; if (!w.river(...mid) && !w.surface(...mid, 0).b) mark(SCORCH, ...mid, clamp(size * 0.8, 0.5, 4)); if (melted || marks.length !== n) tellMarks(); let any = false; for (const t of fuel(w)) if (t.b ? within(e, t.x, t.z, Math.min(t.b.w, t.b.d) / 2) : within(e, t.x, t.z, t.r)) { ignite(t, 0); any = true; } if (any) tellFire(); }
    if (e.k === 'ice') { quench(f => within(e, f.x, f.z, 0.6)); if (river.length) { if (e.s === 0 || e.s === 3) mark(ICE, e.x, e.z, e.s ? e.r * 0.6 : e.r); else for (const [x, z] of river.filter((_, i) => i % 3 === 0)) mark(ICE, x, z, Math.max(0.8, size * 0.35)); tellMarks(); stage.syncMinis(); } }
    if (e.k === 'storm') { const t = fuel(w).filter(t => within(e, t.x, t.z, 0.3) && t.kind !== 'f').sort((a, b) => b.h - a.h)[0]; if (!river.length) { mark(SCORCH, ...mid, 0.7); tellMarks(); } if (t) { ignite(t, 1); tellFire(); }
      if (river.length) { const l = [...w.minis.values()].filter(m => m.hp > 0 && w.wet(m.x, m.z) && !w.surface(m.x, m.z, 0).bridge && river.some(([x, z]) => Math.hypot(x - m.x, z - m.z) < 7)); if (l.length) { const q = app.toast([el('span', { textContent: 'The water carries the lightning:' }), el('b', { textContent: l.map(m => m.n).join(', ') }), btn('Damage', () => { q.remove(); app.hpSheet(l.filter(m => w.minis.has(m.id))); }, 'go')], 12000, 'ask'); } } }
  });
  function zap(river) { const done = []; for (const [x0, z0, q] of river) for (const [x, z] of curve(q)) { if (Math.hypot(x - x0, z - z0) > 7 || done.length > 9 || w.frozen(x, z) || done.some(([a, b]) => Math.hypot(a - x, b - z) < 1.5)) continue; done.push([x, z]); stage.spells.burst({ id: '~z', k: 'storm', s: 0, x, z, f: 0, r: Math.min(1.1, q.w / 2 + 0.1), a: 0, c: '#ffffff', t: 0 }, true); } }
  app.on('open', () => { was.clear(); if (app.isGM) stop(); });
  app.burning = () => fires.size; app.elements = { fuel: () => fuel(w), out: () => quench(() => true), ignite: k => { const t = fuel(w).find(t => t.k === k); if (t) { ignite(t, 0); tellFire(); } }, tick, get marks() { return marks; } };
};
