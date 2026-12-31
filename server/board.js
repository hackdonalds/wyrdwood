// A table as the server knows it: the board, what the game master keeps to themselves, and what happened. It is here so that an agent can go on playing
// when nobody has the game open. The rules are the same as in the game (src/table); the tools (tools.js) use a Board like the game's own `app`.
//   state = { s: the scene as everybody gets it, k: the secrets of the game master, lang, name: of the game master, names: { id: name }, hide: rolls behind the screen, picked, cur: name of the scene }
import { World, cleanEnv, doorKey, edges, hourOf, innerWalls, r3 } from '../src/world.js';
import { cleanFx } from '../src/fx.js';
import { MOODS } from '../src/moods.js';
import { TRACKS } from '../src/tracks.js';
import { route } from '../src/walk.js';
import * as house from '../src/table/house.js';
import * as order from '../src/table/turns.js';
import * as cues from '../src/table/cues.js';
import * as tale from '../src/table/tale.js';
import { voiceOf } from '../src/table/cast.js';
import { carry, fresh } from '../src/table/carry.js';
import { KINDS, cleanMini, clip, fair, hits, int, lookOf, looks, moved, newMini, next, num, tint } from '../src/table/mini.js';
import { MOODS as TONES } from '../src/voice/moods.js';
import { SPEC } from './spec.js';
import { tools } from './tools.js';
import { track, takeBack } from './undo.js';
const ROOM = 60000, MAXFX = 40, LOG = 160, TALES = 80, RUNS = 20, KEPT = 4, MOST = 2.5e6, id = v => typeof v === 'string' && v.length > 0 && v.length <= 12, copy = v => JSON.parse(JSON.stringify(v)), obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};

export class Board {
  /** link: { gm: id, people(): [{ id, n, l, tv }], send(m, to), tell(q): to the game master alone, awake(): is the game open there, screen(what, args): asks that device, kick(id) } */
  constructor(link) {
    this.link = link; this.w = new World(); this.y = {}; this.k = {}; this.rev = crypto.randomUUID(); this.log = []; this.tales = []; this.runs = []; this.kept = []; this.gone = []; this.names = {}; this.lang = 'en'; this.name = 'GM'; this.hide = false; this.pick = this.cur = ''; this.line = Promise.resolve(); this.size = 0;
    const b = this; this.stage = { orbit: { yaw: 0.5 }, view: { cut: false } }; this.notes = { get: i => i ? b.notesOf().get(i) || '' : b.k.notes?.s || '', set(v, i) { const m = b.notesOf(); v = String(v).slice(0, i ? 4000 : 20000); if (i) v.trim() ? m.set(i, v) : m.delete(i); b.k.notes = { s: i ? b.k.notes?.s || '' : v, m: [...m] }; } };
    this.cast = { get: i => b.castOf().get(i) }; this.cues = { list: () => b.k.cues ||= [], next: () => cues.following(b.cues.list()), put: (q, after) => cues.put(b.cues.list(), q, after), del(i) { b.k.cues = b.cues.list().filter(c => c.i !== i); } };
    this.minis = { list: () => (b.y.own?.l || []).map(([id, n]) => ({ id, n })), remove(i) { for (const m of b.w.minis.values()) if (m.k === i) b.w.minis.delete(m.id); b.y.own = { at: next(b.y.own?.at), l: b.y.own.l.filter(q => q[0] !== i) }; b.sceneChanged(); } };
    this.scenes = { start: q => b.start(q) }; this.tune = Object.assign((t, more = {}) => { const S = b.tune.now; b.y.tune = { ...S, ...more, id: t, at: t === S.id ? S.at || Date.now() : next(S.at) }; b.send({ t: 'tune', ...b.y.tune }); }, {}); Object.defineProperty(this.tune, 'now', { get: () => b.y.tune || { id: '', v: 60, w: 'all', at: 0 } });
    this.turns = { get now() { return b.y.turns || order.none(); }, start(l) { l = l.filter(i => b.w.minis.get(i)?.hp > 0).slice(0, 60); if (!l.length) return false; b.y.turns = { ...b.turns.now, l: l.map(i => [i, null]), r: 0, c: '' }; b.order(order.roll(b.y.turns, b.bonus())); const o = order.begin(b.w, b.y.turns); if (o) b.order(o); return true; }, step(d) { const o = order.step(b.w, b.turns.now, d); if (o) b.order(o); }, end: () => b.order({ l: [], r: 0, c: '' }), join(i) { if (!b.turns.now.l.some(q => q[0] === i)) b.order(order.place(b.turns.now, i, fair(20))); } };
  }
  get me() { return this.link.gm; } get myName() { return this.name; }

  // The whole of it ------------------------------------------------------------
  /** Takes the state from the game master's device. */
  load(q) {
    const s = obj(q?.s); if (!Array.isArray(s.o) || !Array.isArray(s.m)) return false; this.size = JSON.stringify(q).length; if (this.size > MOST) return false; this.y = obj(s.y); this.scene(s); this.k = obj(q.k); this.lang = /^[a-z]{2}$/.test(q.lang) ? q.lang : 'en'; this.name = clip(q.name, 20) || 'GM'; this.hide = !!q.hide; this.pick = clip(q.picked, 200); this.cur = clip(q.cur, 40);
    this.names = Object.fromEntries(Object.entries(obj(q.names)).slice(-60).map(([k, n]) => [k, clip(n, 20)])); for (const e of Array.isArray(this.y.story) ? this.y.story : []) this.told(tale.clean(e)); return true;
  }
  scene(p) {
    const w = this.w, was = new Map([...w.minis].map(([i, m]) => [i, m.hp])), same = w.bd === p.bd; if (!same) this.runs = this.runs.map(r => ({ ...r, did: [] })); /* nothing to take back on another board */ const before = w.o, spells = w.fx, keep = (o, q) => { const p = same && o.get(q.id); return p && JSON.stringify(p) === JSON.stringify(q) ? p : q; }; w.load({ ...p, v: Number.isSafeInteger(p.v) ? p.v : 1 }); w.bd = Number.isSafeInteger(p.bd) && p.bd > 0 ? p.bd : 0; const l = p.m.slice(0, 100).map(m => cleanMini(m, k => this.kind(k))).filter(Boolean), old = w.minis;
    w.minis = new Map(l.map(m => { const o = same && old.get(m.id); return [m.id, o && o.t > m.t ? { ...m, x: o.x, z: o.z, f: o.f, a: o.a, hp: o.hp, t: o.t } : m]; })); w.env = cleanEnv(p.e); w.fx = new Map((Array.isArray(p.x) ? p.x.slice(0, MAXFX) : []).map(cleanFx).filter(e => e && !this.gone.includes(e.id)).map(e => [e.id, e])); if (!same) w.sw.clear(); this.flips(p.d); w.o = new Map([...w.o].map(([i, o]) => [i, keep(before, o)])); w.fx = new Map([...w.fx].map(([i, e]) => [i, keep(spells, e)])); w.stale = true; w.derive(); /* what did not change stays the same thing, so that undo knows it */ if (same) for (const m of w.minis.values()) this.wound(m, was.get(m.id)); else if (was.size) this.note('A new scene began.');
  }
  kind(k) { return typeof k === 'string' && (Object.hasOwn(KINDS, k) || !!this.y.own?.l?.some(q => q[0] === k)); }
  pack() { const { w, y } = this, p = { ...w.pack(), y: { ...y, story: tale.latest(this.tales) } }; if (JSON.stringify(p).length > ROOM - 3000) { delete p.y.story; delete p.y.names; } return p; }
  state() { return { s: this.pack(), k: this.k, rev: this.rev, hide: this.hide, cur: this.cur }; }

  // What the people at the table do ------------------------------------------------
  /** A message on its way to the others. Gives back what may go on, or null. */
  hear(m, from) {
    const { w } = this, gm = from === this.link.gm, here = m.bd === w.bd;
    if (Array.isArray(m.o) && m.g && Array.isArray(m.m)) { if (!gm) return null; if (m.bd > w.bd || m.bd === w.bd && m.v >= w.v) { this.y = obj(m.y); this.scene(m); return m; } return null; }
    if (m.t === 'mm') { if (!Array.isArray(m.m)) return null; if (!here) return m; const back = [], l = m.m.slice(0, 100).map(q => cleanMini(q, k => this.kind(k))).filter(q => { const o = q && w.minis.get(q.id); if (!o) return false; if (gm || o.o === from) { const hp = o.hp; if (moved(o, q)) this.wound(o, hp); return true; } if (q.t > o.t) { o.t = q.t + 1; back.push(o); } return false; }); if (back.length) this.send({ t: 'mm', m: back }); return l.length ? { ...m, m: l } : null; } // whoever moves what is not theirs is told where it really is
    if (m.t === 'look') { const o = w.minis.get(m.id); if (!here || !o) return m; if (!gm && o.o !== from) return null; looks(o, m, gm, from); return m; }
    if (m.t === 'sw') { if (here) this.flips(m.l); return m; } if (m.t === 'fx') { if (here) this.spells(m.l, m.x); return m; } if (m.t === 'roll') { this.rolled(m, from); return m; }
    if (m.t === 'env') { if (!gm) return null; w.env = cleanEnv(m); return m; } if (m.t === 'turns') { const S = gm && order.clean(m.s); if (S) this.y.turns = S; return S ? m : null; } if (m.t === 'tune') { if (!gm) return null; const S = { ...m }; delete S.t; delete S.bd; if (S.id === '' || S.id === 'auto' || Object.hasOwn(TRACKS, S.id ?? '')) this.y.tune = S; return m; }
    if (m.t === 'tale') { if (!gm) return null; this.told(tale.clean(m.e)); return m; } if (m.t === 'talk') { this.told(tale.spoken(m, from, this.nameOf(from), w)); return m; } if (m.t === 'checked') this.checked(m, from);
    if (!this.awake() && m.t === 'troll') { const q = this.turns.now.l.find(q => q[0] === m.id), o = w.minis.get(m.id); if (q?.[1] === null && o?.o === from && int(m.v, 1, 20)) this.order(order.place(this.turns.now, m.id, m.v + (this.bonus().get(m.id) || 0))); } if (!this.awake() && m.t === 'tdone') { const S = this.turns.now, o = w.minis.get(S.c); if (o && m.id === S.c && o.o === from && m.r === S.r) this.turns.step(1); }
    return m;
  }
  flips(l) { for (const q of Array.isArray(l) ? l.slice(0, 400) : []) if (Array.isArray(q) && typeof q[0] === 'string' && q[0].length < 28 && (q[1] === 0 || q[1] === 1) && Number.isFinite(q[2])) this.w.flip(q[0], q[1], Math.min(q[2], Date.now() + 5000)); if (this.w.sw.size > 800) for (const k of [...this.w.sw.keys()].slice(0, 400)) this.w.sw.delete(k); }
  spells(l, x) { const { fx } = this.w; for (const r of Array.isArray(l) ? l.slice(0, MAXFX) : []) { const e = cleanFx(r), o = e && fx.get(e.id); if (e && !this.gone.includes(e.id) && !(o && o.t >= e.t) && (o || fx.size < MAXFX)) fx.set(e.id, e); } for (const i of Array.isArray(x) ? x.slice(0, MAXFX) : []) if (id(i)) { this.gone = [...this.gone, i].slice(-200); fx.delete(i); } }
  note(s) { this.log.push(String(s).slice(0, 300)); if (this.log.length > LOG) this.log.splice(0, this.log.length - LOG); }
  wound(m, was) { if (was !== undefined && was !== m.hp) this.note(`${m.n}: ${was} to ${m.hp} hit points${m.hp ? '' : ', down'}`); }
  rolled(m, from) { const d = (Array.isArray(m.d) ? m.d : []).slice(0, 20).filter(q => [4, 6, 8, 10, 12, 20].includes(q?.s) && int(q.v, 1, q.s)), mod = int(m.mod, -99, 99) ? m.mod : 0; if (d.length) this.note(`${from === this.link.gm ? 'GM' : this.nameOf(from)} rolled ${d.reduce((n, q) => n + q.v, 0) + mod} (${d.map(q => 'd' + q.s).join('+')}${mod ? (mod > 0 ? '+' : '') + mod : ''})`); }
  told(e) { if (!e || this.tales.some(q => q.id === e.id)) return; this.tales = [...this.tales, e].slice(-TALES); this.note(`${e.k === 'tell' ? 'Narrator' : e.k === 'note' ? 'Handout' : e.who}: ${(e.t[this.lang] || Object.values(e.t)[0]).slice(0, 240)}`); }

  // What tools.js uses, as the game has it ---------------------------------------------
  send(m, to) { this.link.send({ bd: this.w.bd, ...m }, to); }
  awake() { return this.link.awake(); }
  screen(what, args) { if (!this.awake()) throw new Error('This needs the game open on the device of the game master, as it is drawn or kept there. Everything else works without it.'); return this.link.screen(what, args); }
  get people() { return new Map(this.link.people().map(p => [p.id, p])); }
  guests() { const n = new Map(); return this.link.people().filter(p => p.id !== this.me && !p.tv).map(p => { const c = (n.get(p.n) || 0) + 1; n.set(p.n, c); return { id: p.id, n: c > 1 ? `${p.n} ${c}` : p.n }; }); }
  everybody() { const l = this.guests(); return [...l, ...Object.entries(this.names).filter(([k, n]) => k !== this.me && !l.some(q => q.id === k || q.n === n)).map(([id, n]) => ({ id, n }))]; }
  nameOf(o) { return this.people.get(o)?.n || this.names[o] || 'a player'; }
  tableName() { return this.y.title || `${this.name}'s table`; }
  t(s) { return s; } inMine(o, l = 'en') { return o?.[this.lang] || o?.[l] || o?.en || Object.values(o || {})[0] || ''; }
  picked() { return this.awake() && this.pick ? '\n' + this.pick : ''; } history() { return this.log.join('\n').slice(-9000) || 'Nothing yet.'; }
  fair(s) { return fair(s); } tint(i) { return tint(i); } inArea(e) { return hits(this.w, e); } relayNow() { this.w.derive(); } goView() { /* nothing to look at here */ } gaze() { /* the same */ } opening() { /* the same */ }
  sceneChanged() { this.w.v++; if (this.w.stale) this.w.derive(); this.send(this.pack()); }
  change(f) { const { w } = this, lays = house.layouts(w); this.before = [new Map(w.o), w.fog.slice()]; f(); house.tidy(w, this.before[0], lays); this.sceneChanged(); }
  doUndo() { const u = this.before; if (!u) return; this.before = null; this.w.o = u[0]; this.w.fog.set(u[1]); this.w.stale = true; this.sceneChanged(); }
  drop(o, i) { house.drop(this.w, o, i); } contents(b) { return house.contents(this.w, b); }
  doorsOf(b) { const { w } = this, es = edges(b); return [...(w.openings.get(b.id) || []).filter(o => o.k === 'door').map(o => doorKey(b, es.find(e => e.i === o.e), o)), ...innerWalls(b).flatMap(q => q.doors.filter(o => !o.k).map(o => o.id))]; }
  toggle(s) { const { w } = this, v = s.k === 'door' ? +!w.open(s.id) : +!w.lit(s.id), t = next(w.sw.get(s.id)?.[1]); w.flip(s.id, v, t); this.send({ t: 'sw', l: [[s.id, v, t]] }); }
  addMini(k, x, z, f, n, hp) { return newMini(this.w, { k, n, x, z, f, hp, name: KINDS[k] || 'Mini' }); }
  miniChanged(m) { m.t = next(m.t); this.send({ t: 'mm', m: [m] }); }
  walk(m, c) { const l = route(this.w, m, c), [p, q] = l.slice(-2), far = Math.hypot(c.x - m.x, c.z - m.z) > 0.35; Object.assign(m, { x: c.x, z: c.z, f: c.f, ...(far ? { a: r3(Math.atan2(q[0] - p[0], q[1] - p[1])) } : {}) }); this.miniChanged(m); }
  setLook(m, p) { Object.assign(m, p); m.bt = next(m.bt); this.looked(m); } assign(m, o) { m.o = o; m.ot = next(m.ot); this.looked(m); } setConds(m, l) { m.cd = l.length ? [...new Set(l)].sort((a, b) => a - b) : undefined; m.ct = next(m.ct); this.looked(m); } looked(m) { this.send({ t: 'look', id: m.id, ...lookOf(m) }); }
  setSky(o) { const { w } = this; w.env = { ...w.env, h: hourOf(w.env), at: next(w.env.at), ...o }; this.send({ t: 'env', ...w.env }); }
  setMood(i) { const e = this.w.env; if (e.m === i) { this.setSky({ m: 0, ...(this.sky || {}) }); this.sky = null; } else { if (!e.m) this.sky = { h: hourOf(e), wx: e.wx, run: e.run }; this.setSky({ m: i, run: 0, ...MOODS[i].set }); } }
  putFx(e) { if (!this.w.fx.has(e.id) && this.w.fx.size >= MAXFX) throw new Error('There are too many spell areas. Take some away first.'); e = cleanFx({ ...e, t: next(this.w.fx.get(e.id)?.t) }); this.w.fx.set(e.id, e); this.send({ t: 'fx', l: [e] }); } delFx(l) { this.spells(null, l); this.send({ t: 'fx', x: l }); } burst(e) { this.send({ t: 'cast', e: cleanFx({ ...e, t: Date.now() }) }); }
  attack(a, b, o) { this.send({ t: 'act', a, b, ...(o.miss ? { m: 1 } : {}), ...(o.crit ? { c: 1 } : {}) }); }
  order(o) { this.y.turns = { ...this.turns.now, ...o, at: next(this.turns.now.at) }; this.send({ t: 'turns', s: this.y.turns }); } bonus() { return new Map(Array.isArray(this.k.turns) ? this.k.turns : []); }
  tell(o) { const e = tale.clean({ ...o, id: tale.newId(), at: Date.now(), l: o.t[this.lang] ? this.lang : undefined }); if (!e) return; this.told(e); if (e.to) for (const p of [...e.to, this.me]) this.send({ t: 'tale', e }, p); else this.send({ t: 'tale', e }); }
  utter(m, t, mood) { this.tell({ k: 'say', t, m: m.id, who: m.n, v: { ...voiceOf(m, this.cast.get(m.id)?.v), ...(TONES[mood] ? { m: mood } : {}) } }); }
  taleLog() { return this.tales; } nameIn(n) { return this.y.names?.[n]; } nameWords(o) { this.y.names = { ...this.y.names, ...o }; for (const n of Object.keys(this.y.names)) if (![...this.w.minis.values()].some(m => m.n === n)) delete this.y.names[n]; }
  notesOf() { return new Map(Array.isArray(this.k.notes?.m) ? this.k.notes.m : []); } castOf() { return new Map(Array.isArray(this.k.cast) ? this.k.cast : []); } setCast(i, c) { const m = this.castOf(); m.set(i, { ...m.get(i), ...c }); this.k.cast = [...m].filter(([i]) => this.w.minis.has(i)); }
  effect(n) { const { w } = this.tune.now; this.send({ t: 'snd', n, ...(w !== 'all' ? { w } : {}) }); } quiet() { this.send({ t: 'hush' }); } cue(i) { const q = this.cues.list().find(c => c.i === i); q.d = 1; cues.play(this, q); }
  setHidden(v) { this.hide = v; this.link.tell({ hide: v }); } sendAway(k) { for (const m of this.w.minis.values()) if (m.o === k) this.assign(m, ''); delete this.names[k]; this.link.kick(k); }
  async tvSet(o) { if (!this.link.people().some(p => p.tv)) throw new Error('No TV is connected. The GM can connect one under Tools, TV.'); if (this.awake()) return this.screen('tv', o); this.send({ t: 'cam', m: o.way || (num(o.x, 0, 99) ? 'stay' : 'wander'), b: o.dark ? 1 : 0, x: o.x ?? 16, z: o.z ?? 16, y: 0.5, e: 0, d: num(o.x, 0, 99) ? 10 : 30, p: 0, l: -1 }); }

  // Rolls that players were asked for
  askRoll(l, what, dice, target) { this.endCheck(); const o = this.open = { id: tale.newId(), what, dice: dice.slice(0, 6), target: Number.isFinite(target) ? Math.round(target) : null, left: new Map(l.map(m => [m.id, m.o])), got: [] }; o.late = setTimeout(() => this.endCheck(), 180000); this.send({ t: 'check', id: o.id, w: what, d: o.dice, m: [...o.left.keys()] }); }
  checked(m, from) { const o = this.open; if (!o || m.id !== o.id || o.left.get(m.m) !== from) return; const v = Array.isArray(m.v) ? m.v.slice(0, 6) : []; if (v.length !== o.dice.length || v.some((n, i) => !int(n, 1, o.dice[i]))) return; o.left.delete(m.m); o.got.push([this.w.minis.get(m.m)?.n || '?', v.reduce((a, n) => a + n, 0) + (int(m.b, -20, 20) ? m.b : 0), v.length === 1 && o.dice[0] === 20 ? v[0] : 0]); if (!o.left.size) this.endCheck(); }
  endCheck() { const o = this.open; if (!o) return; this.open = null; clearTimeout(o.late); if (o.left.size) this.send({ t: 'check', id: o.id, end: 1 }); this.note(`Check, ${this.inMine(o.what)}: ${[...o.got.map(([n, v, d]) => `${n}: ${v}${d === 20 ? ' (20!)' : d === 1 ? ' (1!)' : ''}${o.target === null ? '' : v >= o.target ? ' ✓' : ' ✗'}`), ...[...o.left.keys()].map(i => `${this.w.minis.get(i)?.n || '?'}: –`)].join(', ')}`); }

  // Another board on the table; the one that was there is kept for the shelf of the game master
  shelve(n) { this.kept = [...this.kept, { n: clip(n || this.cur, 40), at: Date.now(), s: copy(this.pack()), k: copy(this.k) }].slice(-KEPT); this.link.tell({ kept: this.kept }); }
  start(q) {
    const s = copy(q.s), known = o => !!this.people.has(o) || Object.hasOwn(this.names, o), own = this.y.own?.l || [], { bd, v } = this.w; carry(this.w, s); fresh(s, known); const l = s.y?.own?.l || []; s.y = { ...obj(s.y), title: this.y.title, tune: this.y.tune, own: { at: next(this.y.own?.at), l: [...l, ...own.filter(r => s.m.some(m => m.k === r[0]) && !l.some(o => o[0] === r[0]))] } }; if (JSON.stringify(s).length > ROOM) throw new Error('This scene is too detailed to send to players.');
    this.shelve(); this.cur = clip(q.n, 40); this.endCheck(); this.y = s.y; this.k = copy(obj(q.k)); this.tales = this.tales.slice(-10); this.scene({ ...s, bd: next(bd), v: v + 1 }); this.send(this.pack()); return true;
  }

  // An agent at work, one call after the other ----------------------------------------
  run(name, args) { const p = this.line.then(() => this.act(name, args)); this.line = p.then(() => {}, () => {}); return p; }
  async act(name, args) {
    const spec = SPEC[name], r = { say: spec.say(args), at: Date.now(), ok: true, did: [] }; this.link.tell({ now: r.say }); await this.link.flush(); const f = tools(this)[name]; let content;
    try { const out = await (spec.reads || ['new_map', 'scenes', 'undo'].includes(name) ? f(args) : track(this, () => f(args), r)); content = out?.image ? { type: 'image', data: out.image, mimeType: 'image/jpeg' } : { type: 'text', text: out }; } catch (e) { if (!(e instanceof Error) || e.constructor !== Error) console.error('tool', name, e); r.ok = false; content = { type: 'text', text: 'That did not work: ' + e.message }; }
    if (!spec.reads) this.rev = crypto.randomUUID(); this.runs = [...this.runs, r].slice(-RUNS); this.link.tell({ done: this.did(r), ...(spec.reads ? {} : { rev: this.rev, k: this.k, cur: this.cur }) }); return { content: [content], isError: !r.ok };
  }
  did(r) { return { say: r.say, at: r.at, ok: r.ok, back: !!r.back, can: r.did.length > 0 }; }
  agentUndo() { const r = this.runs.findLast(r => r.did.length); if (!r || !takeBack(this, r)) return false; r.back = true; return true; }
  end() { clearTimeout(this.open?.late); this.open = null; this.runs = []; }
}
