// The ruler: drag across the board to measure, touch the end again to go round a corner. Everyone at the table sees it for a moment.
// It also marks how far a dragged mini may go. One world unit is 5 ft, and one step on the ruler.
import * as THREE from 'three';
import { W, F } from '../world.js';
import { route } from '../walk.js';
import './measure.css';
const MAX = 12, EVERY = 300, STAY = 5000;
const flat = (a, b) => Math.max(Math.hypot(b.x - a.x, b.z - a.z), Math.abs(b.f - a.f) * 2); // the same rule as a dragged mini: a storey counts 10 ft
export function legs(w, P, walk) { // the line as it lies on the board, and its length in world units
  const line = [], ends = []; let len = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (!a) { line.push({ ...b, d: 0 }); ends.push(0); continue; } const r = walk ? route(w, a, b) : [[a.x, a.z], [b.x, b.z]]; let sum = 0; for (let j = 1; j < r.length; j++) sum += Math.hypot(r[j][0] - r[j - 1][0], r[j][1] - r[j - 1][1]); const full = Math.max(sum, Math.abs(b.f - a.f) * 2), k = sum ? full / sum : 0; let at = len; for (let j = 1; j < r.length; j++) { at += Math.hypot(r[j][0] - r[j - 1][0], r[j][1] - r[j - 1][1]) * k; line.push({ x: r[j][0], z: r[j][1], f: Math.max(a.f, b.f), d: at }); } len += full; ends.push(len); }
  return { line, ends, len };
}
export default function measure(app) {
  const { w, stage, el, btn, store } = app;
  app.I.ruler = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M16.500 1.500 22.500 7.500 7.500 22.500 1.500 16.500zM16.500 4.600 4.600 16.500l2.900 2.900L19.400 7.500l-.900-.900-1.700 1.700-1.200-1.200 1.700-1.700zM13.700 8.200l2.400 2.400-1.200 1.200-2.400-2.400zM10.800 11.100l1.700 1.700-1.200 1.200-1.700-1.700zM8 13.900l2.400 2.400-1.200 1.200-2.400-2.400z"/></svg>';
  let P = [], walk = !!store.get('ruler.walk'), share = store.get('ruler.share', true), ring = store.get('ruler.ring', true), speed = store.get('ruler.speed', 30), total = null, sent = 0, timer = 0;
  if (!app.int(speed, 5, 120)) speed = 30;
  const hidden = (x, z) => !app.isGM && !!w.fog[w.fogI(x, z)];
  // A band of paint on the ground, drawn over everything so grass and snow never hide it.
  class Band {
    constructor(label) { this.m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.renderOrder = 6; stage.s.add(this.m); if (label) { this.tag = el('div', { className: 'feet' }); document.getElementById('labels').append(this.tag); } }
    draw(line, color, veil, ticks = true, thin = 1) {
      Object.assign(this, { line, color, veil, ticks, thin }); const pos = [], col = [], S = clampW(stage.orbit.dist) * thin, y = q => w.surface(q.x, q.z, q.f).y + 0.06, ink = new THREE.Color('#241208'), C = new THREE.Color(color), pts = []; this.dist = stage.orbit.dist;
      for (let i = 0; i < line.length; i++) { const a = line[i - 1], b = line[i]; if (!a) { pts.push({ ...b, y: y(b) }); continue; } const n = Math.max(1, Math.min(160, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25))); for (let k = 1; k <= n; k++) { const q = { x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n, f: b.f, d: a.d + (b.d - a.d) * k / n }; q.y = y(q); pts.push(q); } }
      const quad = (a, b, r, c) => { const l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1e-5 || veil && (hidden(a.x, a.z) || hidden(b.x, b.z))) return; const nx = (b.z - a.z) / l * r, nz = -(b.x - a.x) / l * r; pos.push(a.x + nx, a.y, a.z + nz, a.x - nx, a.y, a.z - nz, b.x + nx, b.y, b.z + nz, b.x + nx, b.y, b.z + nz, a.x - nx, a.y, a.z - nz, b.x - nx, b.y, b.z - nz); for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b); };
      const marks = []; if (ticks) for (let i = 1, n = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; for (; n <= b.d + 1e-6 && n < 400; n++) { const k = (n - a.d) / (b.d - a.d || 1), x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, r = S * (n % 2 ? 3 : 4.500), ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, Y = a.y + (b.y - a.y) * k; marks.push([{ x: x + uz * r, z: z - ux * r, y: Y }, { x: x - uz * r, z: z + ux * r, y: Y }]); } }
      for (const [r, c] of [[S * 1.900, ink], [S, C]]) { for (let i = 1; i < pts.length; i++) quad(pts[i - 1], pts[i], r, c); for (const [a, b] of marks) quad(a, b, r * 0.8, c); }
      this.count = marks.length; const g = this.m.geometry; g.dispose(); const n = this.m.geometry = new THREE.BufferGeometry(); n.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); n.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); this.end = pts.at(-1); this.m.visible = pos.length > 0; stage.dirty = true;
    }
    say(text, who) { this.tag.style.setProperty('--c', this.color); this.tag.replaceChildren(text, ...(who ? [el('small', { textContent: who })] : [])); this.place(); }
    place() { if (this.dist !== stage.orbit.dist) this.draw(this.line, this.color, this.veil, this.ticks, this.thin); if (!this.tag || !this.end) return; const p = stage.project(this.end), out = p.z > 1 || this.veil && hidden(this.end.x, this.end.z); this.tag.hidden = out; if (!out) this.tag.style.transform = `translate(${Math.min(innerWidth - 60, Math.max(60, p.x))}px,${Math.min(innerHeight - 90, Math.max(66, p.y - 46))}px) translate(-50%,-50%)`; }
    gone() { stage.s.remove(this.m); this.m.geometry.dispose(); this.m.material.dispose(); this.tag?.remove(); stage.dirty = true; }
  }
  const clampW = d => Math.min(0.16, Math.max(0.022, d * 0.0030)), feet = n => `${Math.round(n * 5)} ft`;
  let own = null, reach = null, step = null, reachKey = ''; const others = new Map(); app.rulers = { get own() { return own; }, others, get P() { return P; }, get reach() { return reach; } };
  function show() {
    if (P.length < 2) { own?.gone(); own = null; total = null; } else { own ||= new Band(true); const l = legs(w, P, walk); total = l.len; own.draw(l.line, app.tint(app.me), false); const last = l.len - l.ends.at(-2); own.say(feet(l.len) + (P.length > 2 ? ` (+${Math.round(last * 5)})` : '')); }
    const s = document.querySelector('#strip .measure .sum'); if (s) s.textContent = app.t(sum());
  }
  const sum = () => total === null ? 'Drag to measure' : feet(total);
  // At most one message every 300 ms, and always the last one.
  const send = () => { clearTimeout(timer); timer = 0; if (app.isGM && !share || !app.net) return; const wait = sent + EVERY - Date.now(); if (wait > 0) { timer = setTimeout(send, wait); return; } sent = Date.now(); app.send({ t: 'ruler', p: P.length > 1 ? P.flatMap(q => [q.x, q.z, q.f]) : [], w: walk ? 1 : 0 }); };
  function clear(tell) { const had = P.length > 1; P = []; show(); if (had && tell) send(); }
  function spot(e) { // the middle of a mini, or the ground under the finger
    const id = stage.pickMini(e.clientX, e.clientY), m = w.minis.get(id); if (m && !hidden(m.x, m.z)) return { x: m.x, z: m.z, f: w.surface(m.x, m.z, m.f).f }; const s = app.standAt(e.clientX, e.clientY); return s && { x: s.x, z: s.z, f: s.f };
  }
  app.tools.push({
    id: 'measure', icon: 'ruler', name: 'Measure', about: 'Drag across the board to see how far it is, in a straight line or on foot.',
    strip: () => { const flip = (name, on, f, label) => { const b = btn(name, () => { f(); app.drawStrip(); }, on ? 'on' : '', label); b.setAttribute('aria-pressed', on); return b; };
      return app.row('measure', el('span', { className: 'sum', role: 'status', textContent: sum() }), flip('Walk', walk, () => { walk = !walk; store.set('ruler.walk', walk); show(); if (P.length > 1) send(); }, 'Measure around walls'), app.isGM ? flip(app.I.eye, share, () => { if (share && P.length > 1) { app.send({ t: 'ruler', p: [], w: 0 }); clearTimeout(timer); } share = !share; store.set('ruler.share', share); app.toast(share ? 'Players see your ruler.' : 'Only you see your ruler.'); }, 'Players see my ruler') : null, el('hr'), flip('Move limit', ring, () => { ring = !ring; store.set('ruler.ring', ring); limit(); }, 'Show how far a dragged mini may go'), ...(ring ? [btn(`${speed} ft`, () => { const l = [20, 25, 30, 35, 40, 50, 60]; speed = l[(l.indexOf(speed) + 1) % l.length]; store.set('ruler.speed', speed); limit(); app.drawStrip(); }, '', `Speed ${speed} feet. Tap to change.`)] : [])); },
    down(e, a) { const s = spot(e); if (!s) return false; a.was = P.slice(); const end = P.length > 1 && stage.project({ ...P.at(-1), y: w.surface(P.at(-1).x, P.at(-1).z, P.at(-1).f).y }); if (end && Math.hypot(end.x - e.clientX, end.y - e.clientY) < 40) { if (P.length > MAX) { app.toast('That is all the corners a ruler can have.'); a.full = true; } a.from = P.slice(); } else a.from = [s]; },
    move(e, a) { if (!a.moved || a.full) return; const s = spot(e), q = P.at(-1); if (!s) return; a.drew = true; if (P.length === a.from.length + 1 && q.x === s.x && q.z === s.z && q.f === s.f) return; P = [...a.from, s]; show(); send(); },
    up(e, a) { if (!a.drew && !a.full && a.from.length === 1) clear(true); else if (a.drew && P.length > 1 && flat(P.at(-2), P.at(-1)) < 0.1) { P.pop(); if (P.length < 2) P = []; show(); send(); } },
    cancel(a) { P = a.was; show(); if (a.drew) send(); }, off() { clear(true); },
  });
  // Rulers of the others. Players see none of a ruler where the fog hides the ground, nor its length if it ends there.
  const drop = k => { const o = others.get(k); if (!o) return; clearTimeout(o.t); o.b.gone(); others.delete(k); };
  app.msg.ruler = (m, from) => {
    if (from === app.me || !Array.isArray(m.p) || m.p.length % 3 || m.p.length > (MAX + 1) * 3) return; const L = []; for (let i = 0; i < m.p.length; i += 3) { const [x, z, f] = m.p.slice(i, i + 3); if (!app.num(x, 0, W) || !app.num(z, 0, W) || !app.int(f, 0, F)) return; L.push({ x, z, f }); }
    if (L.length < 2) return drop(from); let o = others.get(from); const now = Date.now(); if (!o) { if (others.size >= 12) return; others.set(from, o = { b: new Band(true), at: 0 }); } o.L = L; o.walk = m.w === 1; clearTimeout(o.t); o.t = setTimeout(() => drop(from), STAY); if (o.next) return; // a flood is drawn no faster than the fair rate
    const go = () => { o.next = 0; if (others.get(from) !== o) return; o.at = Date.now(); const l = legs(w, o.L, o.walk); o.b.draw(l.line, app.tint(from), true); o.b.say(feet(l.len), app.people.get(from)?.n || (from === app.table.gm ? 'GM' : 'Player')); }; const wait = o.at + EVERY - 100 - now; if (wait > 0) o.next = setTimeout(go, wait); else go();
  };
  // How far a dragged mini has come, and the edge of its speed.
  const limit = () => { app.speed = ring ? speed : 0; }; limit();
  function drag() {
    const a = app.act, m = a?.k === 'mini' && a.from && app.mode === 'play' && w.minis.get(a.id); if (!m) { if (step) { step.gone(); step = null; reach?.gone(); reach = null; reachKey = ''; } return; }
    const far = flat(a.from, m) * 5 > speed + 0.5 && ring, key = [m.x, m.z, m.f, far, ring].join(); if (key === reachKey) return; reachKey = key; step ||= new Band(); step.draw([{ ...a.from, d: 0 }, { x: m.x, z: m.z, f: Math.max(m.f, a.from.f), d: Math.hypot(m.x - a.from.x, m.z - a.from.z) }], far ? '#e0503c' : '#ffe08a', false);
    if (ring && (!reach || reach.far !== far)) { reach ||= new Band(); reach.far = far; const n = 72, R = speed / 5; reach.draw(Array.from({ length: n + 1 }, (_, i) => ({ x: a.from.x + Math.sin(i / n * 2 * Math.PI) * R, z: a.from.z + Math.cos(i / n * 2 * Math.PI) * R, f: a.from.f, d: 0 })), far ? '#e0503c' : '#ffe08a', false, false, 0.8); }
  }
  app.on('frame', () => { drag(); for (const b of [own, step, reach, ...[...others.values()].map(o => o.b)]) if (b?.line) b.place(); });
  const redo = () => { if (own) show(); for (const o of others.values()) if (o.L && o.b.line) o.b.draw(o.b.line, o.b.color, true); }; app.on('scene', redo);
  app.on('open', () => { P = []; show(); clearTimeout(timer); for (const k of [...others.keys()]) drop(k); });
}
