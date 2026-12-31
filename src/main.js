import { t as tx, tHtml, lang, setLang, LANGS, mine as inMine, misses } from './i18n/index.js'; // first, so the words are there
import { BASES, baseOf, buildBase } from './bases.js';
import { M } from './geo.js';
import './style.css'; import './mods/access.css'; // access last: it adjusts the others
import { World, starter, W, F, H, FOG, STYLE, STYLES, thick, FY, innerWalls, inThick, faces,  PROPS, building, edges, inside, storeys, toLocal, toWorld, roofRise, curve, ringed, clamp, r2, r3, uid, strHash, nearCurve, fenceH, FENCE_MAX, onLine, cleanEnv, hourOf, WEATHER, SEASONS, FAIR, THEMES } from './world.js';
import { Vector3 } from 'three';
import { slotOf } from './build.js';
import { furnish, refit, layout, roomFor, SIZE } from './rooms.js';
import { Stage, KINDS, isKind, kindName, tallness } from './scene.js';
import { route } from './walk.js';
import { SPELLS, SHAPES, SIZES, cleanFx, within } from './fx.js';
import { Net, DEFAULT_RELAYS, cleanRelay, newKey, pubOf, randomKey, sealTo, openFrom } from './net.js';
import { I, dieSvg } from './icons.js';
import { cleanThrow, solid } from './dice.js';
import { Sound } from './sound.js';
import { MOODS } from './moods.js';
import { app } from './app.js';
import { Jukebox } from './jukebox.js';
const THUMB = Object.fromEntries(Object.entries(import.meta.glob('./thumbs/*.webp', { eager: true, import: 'default' })).map(([k, v]) => [k.slice(9, -5), v]));
const mods = import.meta.glob('./mods/*.js', { eager: true, import: 'default' });
const COLORS = ['#c92c5b', '#2f7fb8', '#e0a030', '#2f8f5b', '#7b4fa3', '#e2703a'];
const thumb = k => Object.hasOwn(THUMB, k) ? THUMB[k] : app.kindThumb?.(k) || THUMB.knight; // the picture of a kind of mini
const $ = id => document.getElementById(id);
const TV = /[#&]tv=1(&|$)/.test(location.hash), OWN = TV ? 'lhtv.' : 'lh.'; // a TV (see mods/tv.js) is somebody else, even in the browser of a player
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(OWN + k)) ?? d; } catch { return d; } }, set(k, v) { if (store.off) return; try { localStorage.setItem(OWN + k, JSON.stringify(v)); } catch { store.bad?.(); store.failed = true; } } };
const SAID = new Set(['textContent', 'placeholder', 'title', 'alt', 'aria-label', 'aria-description']); // props that somebody reads; they are written in English and shown in the language of the device
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k === 'html' ? e.innerHTML = v : k in e ? e[k] = SAID.has(k) ? tx(v) : v : e.setAttribute(k, SAID.has(k) ? tx(v) : v); e.append(...kids.filter(k => k != null).map(k => typeof k === 'string' ? tx(k) : k)); return e; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); // for names that go into markup

// Identity and table --------------------------------------------------------
let sk = store.get('sk'); if (!sk) store.set('sk', sk = newKey());
const me = pubOf(sk); let myName = store.get('name', ''), relays = store.get('relays', DEFAULT_RELAYS);
const w = new World(); let table, isGM, net = null; const people = new Map();
const stage = (() => { try { return new Stage($('view'), w); } catch (e) { let gl = null; try { gl = document.createElement('canvas').getContext('webgl2'); } catch { /* none */ } window.oops?.(gl ? 'start' : 'gl'); throw e; } })(); const sound = new Sound(stage, store.get('quiet') ? 0 : store.get('vol', 0.8), store.get('music', true)); stage.director.on = store.get('action', true); const jukebox = new Jukebox(sound, import.meta.env.BASE_URL + 'sound/music/');
let mode = 'play', tool = 'sel', pi = 0, doors = false, rooms = false, shelf = 0, lays = new Map(), skyOpen = false, pics = null, style = 1, round = 0, picked = null, opt = { path: 0, water: 0, fence: 0, trees: 0, prop: 'table' }, playTool = null, fogHide = false, selected = null, pool = {}, mod = 0, undo = [], jitter = null, aim = false, spell = { k: 'fire', s: 0, once: false, ft: [10, 15, 30, 10] }, fxPick = null, basing = false, more = false, edge = 0, nameless = false;
const gone = new Map(); // areas already cleared, so an old copy cannot bring them back

function readLink() {
  const q = new URLSearchParams(location.hash.slice(1)), r = q.get('r'), g = q.get('g');
  if (!r || !/^[\w-]{43}$/.test(r) || !/^[0-9a-f]{64}$/.test(g || '')) return null;
  return { key: nowAt(r, g), gm: g, relays: (q.get('w') || '').split(',').map(cleanRelay).filter(Boolean).slice(0, 8), live: true };
}
// A table can go on under a new key (see mods/guard.js). An old link to it then leads on to the new one.
function nowAt(key, gm) { const w = store.get('went', {}); for (let i = 0; i < 40; i++) { const n = Object.hasOwn(w, key) && w[key]; if (!n || n.gm !== gm || !/^[\w-]{43}$/.test(n.r)) break; key = n.r; } return key; }
function rekey(key, more) { // same board, same people, new room: everything kept under the old key moves along
  const old = table.key; saveHere(); for (const k of Object.keys(localStorage)) if (k.startsWith(OWN) && k.endsWith('.' + old)) { const n = k.slice(0, -old.length) + key; if (localStorage[n] === undefined) store.set(n.slice(OWN.length), store.get(k.slice(OWN.length))); localStorage.removeItem(k); }
  store.set('went', Object.fromEntries([...Object.entries(store.get('went', {})), [old, { r: key, gm: table.gm }]].slice(-40)));
  net?.stop(); net = null; if (more) relays = more; table = { ...table, key }; if (isGM) { names = store.get('names.' + key) || {}; if (store.get('mine')?.key === old) store.set('mine', { key, gm: me }); } if (/[#&]r=/.test(location.hash)) history.replaceState(null, '', linkOf()); if (!isGM) { store.set('recent', recent().filter(q => q.key !== old)); remember(table); } goLive(); drawTop(); app.emit('rekey', old);
}
function linkOf() { const q = new URLSearchParams({ r: table.key, g: table.gm }); if (relays.join() !== DEFAULT_RELAYS.join()) q.set('w', relays.join(',')); return location.href.split('#')[0] + '#' + q + (TV ? '&tv=1' : ''); }

// Where to look first: at your own minis, or else at the group with the most around it.
function home() {
  const all = [...w.minis.values()].filter(m => isGM || !w.hidden(m, me)), own = isGM ? [] : all.filter(m => m.o === me), by = q => all.filter(m => Math.hypot(m.x - q.x, m.z - q.z) < 6), l = own.length ? own.filter(m => Math.hypot(m.x - own[0].x, m.z - own[0].z) < 6) : all.map(by).sort((a, b) => b.length - a.length)[0]; if (!l?.length) return;
  const o = stage.orbit; o.x = l.reduce((s, q) => s + q.x, 0) / l.length; o.z = l.reduce((s, q) => s + q.z, 0) / l.length; if (own.length) { o.dist = Math.min(o.dist, innerWidth < innerHeight ? 17 : 13); const s = w.surface(l[0].x, l[0].z, l[0].f); if (s.b && !s.deck) setLevel(l[0].f, true); } stage.moveCam();
}
// Tables of others you played at, newest first, so there is a way back without the link.
const recent = () => store.get('recent', []).filter(t => t && /^[\w-]{43}$/.test(t.key) && /^[0-9a-f]{64}$/.test(t.gm) && t.gm !== me);
function remember(t, n) { const l = recent(), was = l.find(q => q.gm === t.gm && q.key === t.key); store.set('recent', [{ key: t.key, gm: t.gm, relays: t.relays, n: n || was?.n || '', at: Date.now() }, ...l.filter(q => q !== was)].slice(0, 8)); }
function rejoin(t) { t = { ...t, key: nowAt(t.key, t.gm), live: true }; openTable(t); history.replaceState(null, '', linkOf()); }
function openTable(t) {
  net?.stop(); net = null; people.clear(); table = t; isGM = t.gm === me; names = isGM && store.get('names.' + t.key) || {}; undo = []; picked = null; selected = stage.selected = null; w.o.clear(); w.stale = true; w.fog.fill(0); w.minis.clear(); w.fx.clear(); w.sw.clear(); gone.clear(); aim = false; fxPick = null; w.v = w.bd = 0; w.env = { ...FAIR }; app.loadShared(null, true); app.loadSecret(isGM ? store.get('s.' + t.key) : null); pi = 0; doors = skyOpen = false;
  if (t.relays?.length && !isGM) relays = t.relays;
  const s = store.get('w.' + t.key); let fresh = false;
  if (s) try { applyScene(s, true); } catch { fresh = true; } else fresh = true;
  if (fresh && isGM) { t.blank ? null : (starter(w), furnishAll(), [['knight', 'Brann', 12.2, 17.6, 20], ['mage', 'Odo', 13.6, 18.7, 14], ['goblin', 'Snik', 23.7, 17.5, 7], ['skeleton', 'Rattle', 26.1, 14.7, 13]].forEach(([k, n, x, z, hp], i) => addMini(k, x, z, 0, n, hp, i))); w.v = 1; }
  relay(); mode = 'play'; playTool = null; stage.me = me; stage.setFogMode(isGM); store.set('last', { key: t.key, gm: t.gm, relays: t.relays, live: t.live });
  Object.assign(stage.orbit, { yaw: 0.5, tilt: 0, dist: innerWidth < innerHeight ? 33 : 22, x: 14.5, z: 15 });
  stage.view = { level: 0, cut: false }; stage.rebuild(true); stage.syncMinis(); stage.spells.sync(); stage.sky.set(w.env, true); stage.moveCam(); if (!isGM) { remember(t); if (w.v) home(); } draw();
  app.emit('open'); if (t.live) goLive(); if (isGM) persist();
}
function goLive() {
  if (net) return; table.live = true; store.set('last', { key: table.key, gm: table.gm, relays: table.relays, live: true });
  net = new Net({ sk, key: table.key, gm: table.gm, onMsg: receive, onStatus: () => { drawTop(); if ($('sheet').open) refreshSheet(); } }); net.mark = () => ({ bd: w.bd }); app.emit('net', net); net.start(relays).then(() => isGM && net?.save(pack, 1));
}
const pack = () => { const y = app.packShared(), p = { ...w.pack(), y }; if ((y.story || y.names) && JSON.stringify(p).length > 57000) { delete y.story; delete y.names; } return p; }; // the whole scene, as everyone gets it; a very full board goes before what was told
function saveHere() { store.set('w.' + table.key, pack()); if (isGM) store.set('s.' + table.key, app.packSecret()); }
const persist = (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => saveHere(), 400); }; })();

// Messages ------------------------------------------------------------------
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
function cleanMini(m) {
  if (!m || typeof m.id !== 'string' || !isKind(m.k) || !num(m.x, 0, W) || !num(m.z, 0, W) || !int(m.f, 0, F) || !int(m.hp, 0, 999) || !int(m.mx, 1, 999)) return null;
  return { id: m.id.slice(0, 12), k: m.k, n: String(m.n ?? '').slice(0, 20), c: /^#[0-9a-f]{6}$/.test(m.c) ? m.c : COLORS[0], x: m.x, z: m.z, f: m.f, a: num(m.a, -50, 50) ? r3(m.a) : undefined, hp: m.hp, mx: m.mx, t: Math.min(+m.t || 0, Date.now() + 5000), ...look(m) };
}
// A mini's base and its owner each carry their own time stamp, apart from its position. Only the GM hands out owners.
const can = m => !!m && (isGM || m.o === me), stamp = v => Math.min(+v || 0, Date.now() + 5000);
const conds = l => { const q = Array.isArray(l) ? [...new Set(l.slice(0, 24).filter(v => int(v, 0, 11)))].sort((a, b) => a - b) : []; return q.length ? q : undefined; }; // conditions, with a stamp of their own too
const look = m => ({ cd: conds(m.cd), ct: stamp(m.ct) || undefined, b: int(m.b, 0, BASES.length - 1) ? m.b : undefined, o: /^[0-9a-f]{64}$/.test(m.o) ? m.o : '', bt: stamp(m.bt), ot: stamp(m.ot) });
function takeEnv(e, force) { e = cleanEnv(e); if (!force && e.at <= w.env.at) return; w.env = e; stage.sky.set(e, force); drawTop(); if (skyOpen) drawStrip(); }
// Every board put on the table carries a number (when it was opened). A higher one replaces everything; anything about a lower one is old news.
function clearBoard() { if (act) cancel(); undo = []; picked = fxPick = null; aim = basing = false; select(null); w.minis.clear(); w.fx.clear(); w.sw.clear(); gone.clear(); stage.syncMinis(); stage.spells.sync(); }
function showBoard(p) { stage.view.level = 0; stage.view.cut = false; stage.rebuild(true); stage.syncMinis(); stage.spells.sync(); stage.sky.set(w.env, true); w.fog.forEach((v, i) => { stage.fogNow[i] = v ? 1 : 0; stage.fogTex.image.data[i] = v ? 255 : 0; }); stage.fogTex.needsUpdate = true; home(); stage.moveCam(); draw(); }
function openBoard(p) { applyScene({ ...p, bd: Math.max(Date.now(), w.bd + 1), v: w.v + 1 }); relay(); showBoard(); saveHere(); net?.send(pack()); net?.save(pack, 1); app.emit('scene'); }
function stray(m) { // is this about another board? Old clients send no number: then only what is newer than this board counts
  if (!['mm', 'look', 'sw', 'fx', 'act', 'cast', 'turns', 'troll', 'tdone', 'ruler'].includes(m.t)) return false; if (Number.isFinite(m.bd)) return m.bd !== w.bd;
  if (w.bd && m.t === 'fx' && Array.isArray(m.l)) m.l = m.l.filter(e => e?.t > w.bd); if (w.bd && m.t === 'sw' && Array.isArray(m.l)) m.l = m.l.filter(q => q?.[2] > w.bd); return false;
}
function applyScene(p, force) {
  const bd = Number.isSafeInteger(p.bd) && p.bd > 0 ? p.bd : 0; if (bd < w.bd && !force) return false; if (bd > w.bd && !force) { new World().load(p); clearBoard(); force = true; } w.bd = bd;
  if (Array.isArray(p.d)) flips(p.d); if (Array.isArray(p.x)) { const next = new Map(); for (const r of p.x.slice(0, MAXFX)) { const e = cleanFx(r); if (e && !gone.has(e.id)) next.set(e.id, e); } for (const [id, e] of w.fx) if (!next.has(id) && Date.now() - e.t < 6000) next.set(id, e); w.fx = next; if (!w.fx.has(fxPick)) fxPick = null; stage.spells?.sync(); }
  if (p.e) takeEnv(p.e, force); app.loadShared(p.y, force);
  if (p.v > w.v || force) {
    w.load(p); if (picked && !w.o.has(picked)) picked = null; const next = new Map(); for (const r of p.m.slice(0, 100)) { const m = cleanMini(r), old = m && w.minis.get(m.id); if (old?.bt > m?.bt) Object.assign(m, { b: old.b, bt: old.bt }); if (m && old?.ct > (m.ct || 0)) Object.assign(m, { cd: old.cd, ct: old.ct }); if (old?.ot > m?.ot) Object.assign(m, { o: old.o, ot: old.ot }); if (m) next.set(m.id, old && old.t > m.t ? { ...m, x: old.x, z: old.z, f: old.f, a: old.a, hp: old.hp, t: old.t } : m); }
    w.minis = next; return true;
  }
  mergeMinis(p.m); if (Array.isArray(p.m)) for (const q of p.m.slice(0, 100)) takeLook(q, table.gm); return false;
}
function mergeMinis(list, from = table.gm) { // players only move what is theirs; the GM's table answers anything else with where the mini really is
  let any = false; const back = []; if (Array.isArray(list)) for (const r of list.slice(0, 100)) { const m = cleanMini(r), o = m && w.minis.get(m.id); if (!o) continue; if (from !== table.gm && o.o !== from) { if (isGM && m.t > o.t) { o.t = m.t + 1; back.push(o); } continue; } if ( m.t > o.t && stage.held !== m.id && !(act?.k === 'face' && act.id === m.id)) { Object.assign(o, { x: m.x, z: m.z, f: m.f, a: m.a, hp: m.hp, t: m.t }); any = true; } } if (back.length) net?.send({ t: 'mm', m: back }); return any;
}
// Doors, lamps, spells and attacks are for everybody, so each has its own small, checked message.
const MAXFX = 40; function flips(l) { let any = false; for (const q of l.slice(0, 400)) if (Array.isArray(q) && typeof q[0] === 'string' && q[0].length < 28 && (q[1] === 0 || q[1] === 1) && Number.isFinite(q[2]) && w.flip(q[0], q[1], Math.min(q[2], Date.now() + 5000))) any = true; if (any) stage.queue(); return any; }
function keep() { persist(); if (isGM) net?.save(pack); }
function toggle(s) { const v = s.k === 'door' ? +!w.open(s.id) : +!w.lit(s.id), t = Math.max(Date.now(), (w.sw.get(s.id)?.[1] || 0) + 1); w.flip(s.id, v, t); net?.send({ t: 'sw', l: [[s.id, v, t]] }); stage.queue(); keep(); }
function takeFx(l, x) { let any = false; if (Array.isArray(l)) for (const r of l.slice(0, MAXFX)) { const e = cleanFx(r), o = e && w.fx.get(e.id); if (!e || gone.has(e.id) || o && o.t >= e.t || !o && w.fx.size >= MAXFX) continue; w.fx.set(e.id, e); any = true; app.emit('cast', e); } if (Array.isArray(x)) for (const id of x.slice(0, MAXFX)) if (typeof id === 'string' && id.length <= 12) { gone.set(id, 1); if (w.fx.delete(id)) any = true; } if (!w.fx.has(fxPick)) fxPick = null; if (any) { stage.spells.sync(); if (playTool === 'spell') drawStrip(); } return any; }
function putFx(e) { if (!w.fx.has(e.id) && w.fx.size >= MAXFX) return toast('Too many spell areas. Clear some first.'); e = cleanFx({ ...e, t: Math.max(Date.now(), (w.fx.get(e.id)?.t || 0) + 1) }); stage.spells.landed = e; w.fx.set(e.id, e); stage.spells.sync(); net?.send({ t: 'fx', l: [e] }); keep(); app.emit('cast', e); }
function delFx(ids) { takeFx(null, ids); net?.send({ t: 'fx', x: ids }); keep(); drawStrip(); }
// The GM may change any base and decides who plays what; a player changes the bases of their own minis.
function setLook(m, p) { Object.assign(m, p); m.bt = Math.max(Date.now(), (m.bt || 0) + 1); net?.send({ t: 'look', id: m.id, ...look(m) }); stage.syncMinis(); keep(); drawStrip(); }
function assign(m, o) { if (!isGM) return; m.o = o === me ? '' : o; m.ot = Math.max(Date.now(), (m.ot || 0) + 1); net?.send({ t: 'look', id: m.id, ...look(m) }); keep(); drawStrip(); seats?.(); }
function takeLook(q, from) {
  const m = typeof q?.id === 'string' && w.minis.get(q.id), l = look(q || {}), gm = from === table.gm; if (!m) return; const was = m.o === me, b = (gm || m.o === from) && l.bt > (m.bt || 0), o = gm && l.ot > (m.ot || 0), c = (gm || m.o === from) && l.ct > (m.ct || 0); if (!b && !o && !c) return; if (c) Object.assign(m, { cd: l.cd, ct: l.ct });
  if (b) Object.assign(m, { b: l.b, bt: l.bt }); if (o) Object.assign(m, { o: l.o, ot: l.ot });
  if (!isGM && was !== (m.o === me)) { if (was) { if (act?.id === m.id) cancel(); if (selected === m.id) aim = basing = false; } if (was) toast(`The GM took ${m.n} back.`); else { app.emit('say', `You play ${m.n} now.`); toast([el('span', { className: 'token', style: `--c:${m.c}`, html: `<img alt="" src="${thumb(m.k)}">` }), el('b', { textContent: `You play ${m.n} now.` })], 5000, 'yours'); } drawTop(); }
  stage.syncMinis(); if (!isGM && !was && m.o === me && free() && !w.hidden(m, me)) lookAt(m); if (!isGM && selected && w.minis.has(selected) && w.hidden(w.minis.get(selected), me)) select(null); drawStrip(); persist(); seats?.();
}
// Names of players who have been here, so their minis still say whose they are while they are away.
const free = () => !pts.size && !act && !film && !$('sheet').open; // nobody is in the middle of something, so the camera may move
let names = {}, seats = null; const nameOf = o => !o || o === table.gm ? 'the GM' : o === me ? 'you' : people.get(o)?.n || names[o] || 'a player who is away';
function ownerSheet(m) {
  const pick = (o, n) => btn(esc(n), () => { assign(m, o); $('sheet').close(); }, 'btn' + ((m.o || '') === o ? ' go' : '')), ids = new Set([...people.keys(), ...(m.o ? [m.o] : [])]); ids.delete(me); for (const k of ids) if (people.get(k)?.tv) ids.delete(k);
  sheet(`Who plays ${m.n}?`, el('p', { textContent: ids.size ? 'Only you and the player you pick can move this mini.' : 'Nobody has joined yet. Invite players first.' }), el('div', { className: 'line' }, pick('', 'Only me'), ...[...ids].map(k => pick(k, people.get(k)?.n || names[k] || 'A player who is away'))));
}
function attack(a, b, o = {}) { stage.strike(a, b, o); net?.send({ t: 'act', a, b, ...(o.miss ? { m: 1 } : {}), ...(o.crit ? { c: 1 } : {}) }); }
function receive(m, from) {
  if (m.t !== 'hi') stage.poke();  if (m.t === 'open') { hello(true); return app.emit('link'); } const gm = from === table.gm; if (stray(m)) return;
  if (Array.isArray(m.o) && m.g && Array.isArray(m.m)) { // whole scene; only the GM's signature counts
    if (from !== table.gm) return; const had = w.v, was = w.bd;
    if (applyScene(m)) { if (had && w.bd !== was) { showBoard(); toast('The GM opened another scene.'); } stage.rebuild(); if (selected && !w.minis.has(selected)) select(null); if (!had) { stage.sky.set(w.env, true); home(); draw(); } }
    stage.syncMinis(); drawStrip(); persist(); app.emit('scene'); return;
  }
  if (m.t === 'title') { if (from === table.gm) opening(m); return; }
  if (m.t === 'env') { if (from === table.gm) { takeEnv(m); persist(); } return; }
  if (m.t === 'hi') {
    const known = people.get(from); people.set(from, { n: String(m.n || 'Player').slice(0, 20), at: Date.now(), l: /^[a-z]{2}$/.test(m.l) ? m.l : 'en', u: m.u === 1, ...(m.tv === 1 ? { tv: true } : {}) }); if (gm && !isGM) remember(table, people.get(from).n); if (known?.l !== people.get(from).l) app.emit('langs'); if ((!known && m.q || known?.u) && m.u !== 1 && from !== me) { toast(`${people.get(from).n} joined`); if (m.tv !== 1) app.emit('joined', from); } if (isGM && from !== me && names[from] !== people.get(from).n) { delete names[from]; names[from] = people.get(from).n; names = Object.fromEntries(Object.entries(names).slice(-60)); store.set('names.' + table.key, names); } drawTop(); seats?.();
    if (m.q) { const wait = isGM ? 100 : 500 + Math.random() * 1200; clearTimeout(jitter); jitter = setTimeout(() => { hello(false); if (!isGM) for (const q of w.minis.values()) if (q.o === me) net?.send({ t: 'look', id: q.id, ...look(q) }); if (isGM) net?.send(pack()); else { const own = [...w.minis.values()].filter(can); if (own.length) net?.send({ t: 'mm', m: own }); if (w.fx.size) net?.send({ t: 'fx', l: [...w.fx.values()] }); if (w.sw.size) net?.send({ t: 'sw', l: w.pack().d }); } }, wait); }
  } else if (m.t === 'bye') { people.delete(from); drawTop(); seats?.(); }
  else if (m.t === 'mm') { if (mergeMinis(m.m, from)) { stage.syncMinis(); drawStrip(); persist(); if (isGM) net?.save(pack); } }
  else if (m.t === 'look') takeLook(m, from);
  else if (m.t === 'sw' && Array.isArray(m.l)) { if (flips(m.l)) keep(); }
  else if (m.t === 'fx') { if (takeFx(m.l, m.x)) keep(); }
  else if (m.t === 'cast') { const e = cleanFx(m.e); if (e && stage.spells.live.size < 60) { stage.spells.burst(e); app.emit('cast', e); } }
  else if (m.t === 'act') { if (typeof m.a === 'string' && typeof m.b === 'string' && (gm || w.minis.get(m.a)?.o === from)) stage.strike(m.a, m.b, { miss: m.m === 1, crit: m.c === 1 }); }
  else if (m.t === 'roll' && Array.isArray(m.d)) { const d = m.d.slice(0, 20).filter(q => q && [4, 6, 8, 10, 12, 20].includes(q.s) && int(q.v, 1, q.s)); if (d.length) showRoll(d, int(m.mod, -99, 99) ? m.mod : 0, String(m.n || 'Player').slice(0, 20), from, cleanThrow(m.h), cleanAim(m.x, d, from)); }
  else if (Object.hasOwn(app.msg, m.t)) app.msg[m.t](m, from, gm);
}
const hello = q => net?.send({ t: 'hi', ...(TV ? { tv: 1 } : {}), n: TV ? 'TV' : myName || (isGM ? 'GM' : 'Player'), q: q ? 1 : 0, l: lang, ...(nameless ? { u: 1 } : {}) });
setInterval(() => { if (!net) return; hello(false); const now = Date.now(); for (const [k, p] of people) if (now - p.at > 110000) people.delete(k); drawTop(); seats?.(); }, 40000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { net?.wake(); hello(true); } else if (table) saveHere(); });
addEventListener('pagehide', () => { net?.send({ t: 'bye' }); if (table) saveHere(); });

function sceneChanged() { if (mode === 'build') stage.snd(tool === 'room' || tool === 'wall' || w.o.get(picked)?.k === 'b' ? 'build' : 'place', { v: 0.5, gap: 0.2 }); w.v++; persist(); if (net) { if (JSON.stringify(pack()).length > 60000) return toast('This scene is too detailed to send. Erase some paths or trees.', 6000); net.send(pack()); net.save(pack); } }
function miniChanged(m) { stage.snd('place', { x: m.x, z: m.z, v: 0.3, rate: 1.25, gap: 0.2 }); m.t = Math.max(Date.now(), (m.t || 0) + 1); persist(); net?.send({ t: 'mm', m: [m] }); if (isGM) net?.save(pack); stage.syncMinis(); }
function addMini(k, x, z, f, n, hp = 10, i = w.minis.size) { const id = randomKey().slice(0, 8), same = [...w.minis.values()].filter(m => m.k === k).length; w.minis.set(id, { id, k, n: n || kindName(k).slice(0, 16) + (same ? ' ' + (same + 1) : ''), c: COLORS[i % COLORS.length], x, z, f, hp, mx: hp, t: Date.now() }); return id; }

// Dice ----------------------------------------------------------------------
function rollPool(aimed) { // aimed: a throw from the hand; otherwise the dice find their own open spot
  const d = Object.entries(pool).flatMap(([s, n]) => Array.from({ length: n }, () => ({ s: +s, v: fair(+s) }))); if (!d.length) return; const x = edge && d.length === 1 && d[0].s === 20 ? { v: edge } : null; if (x) d.push({ s: 20, v: fair(20) }); edge = 0; const h = aimed?.p ? aimed : stage.dice.aim();
  if (isGM && app.hideRoll) { net?.send({ t: 'hroll' }); return showRoll(d, mod, 'Hidden roll', me, h, x); } // no dice, no throw: nothing to read
  net?.send({ t: 'roll', d, mod, h, n: myName || (isGM ? 'GM' : 'Player'), ...(x ? { x } : {}) }); showRoll(d, mod, 'You', me, h, x); if (x) drawStrip();
}
function fair(s) { const a = new Uint32Array(1), lim = 4294967296 - 4294967296 % s; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % s + 1; }
// More about a throw. v: 1 or -1, the better or the worse of the first two d20 counts. a, b: an attack of mini a on mini b, where h goes on
// the d20 and m on the other dice, which are the damage.
const cleanAim = (x, d, from) => { if (!x || typeof x !== 'object' || d[0]?.s !== 20) return null; const v = (x.v === 1 || x.v === -1) && d[1]?.s === 20 ? x.v : 0; if (typeof x.a !== 'string' || typeof x.b !== 'string') return v && d.length === 2 ? { v } : null; const a = w.minis.get(x.a), b = w.minis.get(x.b); return a && b && a !== b && (from === table.gm || a.o === from) && int(x.h, -99, 99) && int(x.m, -99, 99) ? { v, a: x.a, b: x.b, h: x.h, m: x.m } : null; };
function tally(d, m, x) {
  const sum = l => l.reduce((a, q) => a + q.v, 0), said = (l, m) => { const by = {}; for (const q of l) (by[q.s] ||= []).push(q.v); return Object.entries(by).map(([s, v]) => `${v.length > 1 ? v.length : ''}d${s}: ${v.join(', ')}`).join('; ') + (m ? ` ${m > 0 ? '+' : '−'}${Math.abs(m)}` : ''); }, luck = v => v === 20 ? 1 : v === 1 ? -1 : 0;
  if (!x) { const q = d.filter(q => q.s === 20); return { tot: sum(d) + m, how: said(d, m), luck: q.length === 1 ? luck(q[0].v) : 0 }; }
  const two = x.v ? d.slice(0, 2) : d.slice(0, 1), n = Math[x.v < 0 ? 'min' : 'max'](...two.map(q => q.v)); if (!x.a) return { tot: n + m, how: said(two, m), luck: luck(n), v: x.v };
  const rest = d.slice(two.length), dmg = Math.max(0, sum(rest) + x.m); return { tot: n + x.h, how: said(two, x.h), luck: luck(n), v: x.v, a: x.a, b: x.b, n, dmg, crit: Math.max(0, sum(rest) * 2 + x.m), hurts: said(rest, x.m) };
}
function showRoll(d, m, who, from, h, x) {
  const R = tally(d, m, x), A = R.a && w.minis.get(R.a), B = R.b && w.minis.get(R.b), known = q => q && (isGM || !w.hidden(q, me) ? q.n : tx('Someone')), an = known(A), bn = known(B), side = R.v ? R.v > 0 ? 'Advantage' : 'Disadvantage' : '';
  app.emit('rolled', who, R.tot, d.map(q => 'd' + q.s).join('+') + (m ? (m > 0 ? '+' : '') + m : ''), from);
  const wait = stage.dice.throw(d, h || stage.dice.aim(), from), one = d.length === 1 || !!x, luck = R.luck;
  setTimeout(() => {
    app.emit('landed', { who, from, at: Date.now(), ...R, an, bn, side });
    app.emit('say', A && B ? `${an} attacks ${bn}: ${R.tot} to hit, ${R.dmg} damage.` : `${who === 'Hidden roll' ? 'Hidden roll:' : who + ' rolled'} ${R.tot}${!one || m ? ` with ${d.length} ${d.length > 1 ? 'dice' : 'die'}${m ? ` and ${m}` : ''}` : ` on a d${d[0].s}`}.${luck ? luck > 0 ? ' Critical hit!' : ' Critical miss.' : ''}`, 'roll' + from);
    if (luck) { if (luck > 0) { stage.snd('crit', { v: 0.8 }); stage.snd('cheer', { v: 0.16, wait: 0.35 }); } else stage.snd('hit', { v: 0.5, rate: 0.6 }); stage.director.kick(luck > 0 ? 0.13 : 0.05); }
    toast([el('div', { className: 'seal', html: dieSvg(A ? 20 : Math.max(...d.map(q => q.s))) }, el('b', { className: 'tot', textContent: R.tot })), el('b', { className: 'by', textContent: A && B ? `${an} attacks ${bn}` : who + ' ' }), el('span', { className: 'how', textContent: R.how }), ...(side ? [el('span', { className: 'how', textContent: side })] : []), ...(A && B ? [el('span', { className: 'how hurts', textContent: `Damage ${R.dmg}` })] : []), ...(luck ? [el('em', { textContent: luck > 0 ? 'Critical hit!' : 'Critical miss' })] : [])], 6000, 'roll' + (luck > 0 ? ' crit' : luck ? ' miss' : ''));
  }, wait);
}
function toast(c, ms = 3000, cls = '') { if (typeof c === 'string') app.emit('say', c); const t = el('div', { className: cls }); t.append(...[].concat(c).map(q => typeof q === 'string' ? tx(q) : q)); $('toast').append(t); while ($('toast').children.length > 3) $('toast').firstChild.remove(); setTimeout(() => t.remove(), ms); return t; }

// Interface -----------------------------------------------------------------
const BUILD = [['sel', 'Select'], ['room', 'House'], ['wall', 'Walls'], ['path', 'Path'], ['water', 'Water'], ['fence', 'Fence'], ['trees', 'Trees'], ['prop', 'Props'], ['mini', 'Minis'], ['erase', 'Erase']];
const OPTS = { path: ['Stone', 'Dirt'], water: ['Stream', 'River'], fence: ['Wall', 'Fence', 'Hedge'], trees: ['Mixed', 'Leafy', 'Pine'] }, WIDTH = { path: [1, 0.85], water: [1.5, 2.8], fence: [0.34, 0.1, 0.4] }, WIDE = { path: [0.4, 3, 0.2], water: [0.7, 7, 0.4] };
const GROUPS = [['Home', ['table', 'chair', 'armchair', 'bench', 'stool', 'bed', 'cradle', 'wardrobe', 'clock', 'chest', 'shelf', 'desk', 'kitchen', 'fire', 'bath', 'loom', 'rug', 'plant', 'art', 'lamp', 'stairs']], ['Tavern', ['bar', 'counter', 'keg', 'stool', 'bard', 'darts', 'antlers', 'barrels']], ['Halls', ['throne', 'brazier', 'shields', 'banner', 'statue', 'altar', 'organ', 'votives', 'font', 'weapons', 'armour', 'bunk', 'target', 'cage']], ['Magic', ['cauldron', 'alembic', 'potions', 'orb', 'crystals', 'herbs', 'globe', 'lectern']], ['Work', ['forge', 'anvil', 'grindstone', 'tools', 'oven', 'dough', 'breadrack', 'scales', 'sacks', 'crates', 'woodpile', 'laundry', 'hay', 'trough', 'cart', 'stall', 'dummy']], ['Outside', ['garden', 'well', 'fountain', 'sign', 'tent', 'boat', 'scarecrow', 'hive', 'grave', 'rock', 'yuletree', 'gifts', 'snowman', 'sleigh', 'wreath']]];
const HINT = { wall: 'Drag indoors or out. Tap an inner wall for a door.', sel: 'Tap anything to change it.', erase: 'Tap or rub out anything.', open: 'Tap a wall: window, door, plain.' }, NAME = { bar: 'Back bar', keg: 'Cask', darts: 'Dartboard', bard: 'Stage', tools: 'Tool rack', votives: 'Candles', scales: 'Shop desk', breadrack: 'Bread rack', dough: 'Baking table', orb: 'Crystal ball', herbs: 'Dried herbs', fire: 'Hearth', lamp: 'Lamp', laundry: 'Washing line', yuletree: 'Christmas tree', gifts: 'Presents' }, SKY = { clear: 'Clear', cloud: 'Cloudy', rain: 'Rain', storm: 'Storm', snow: 'Snow', fog: 'Fog' };
// A class that starts with on or off is a state that can be switched, so it is also said aloud; ' on' only looks that way.
const btn = (html, onclick, cls = '', label) => el('button', { html: tHtml(html), onclick, className: cls.trim(), type: 'button', ...(/^(on|off)\b/.test(cls) ? { 'aria-pressed': cls.startsWith('on') } : {}), ...(label ? { 'aria-label': label, title: label } : {}) });
function draw() { drawTop(); drawFloors(); drawDock(); drawStrip(); }
// Things only move when they are new: redrawing the same row must not replay its entrance.
const arrive = (box, key) => { if (box.dataset.k !== key) { box.dataset.k = key; box.classList.remove('fresh'); void box.offsetWidth; box.classList.add('fresh'); } };
const dark = h => h < 6 || h > 19.3, clock = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 4) * 15).padStart(2, '0')}`;
function setSky(o, done = true) { w.env = { ...w.env, h: hourOf(w.env), at: Math.max(Date.now(), w.env.at + 1), ...o }; stage.sky.set(w.env); if (done) { persist(); net?.send({ t: 'env', ...w.env }); net?.save(pack); } drawTop(); }
function skyPanel() {
  const t = el('b', { className: 'time', textContent: clock(hourOf(w.env)) }); let last = 0;
  const s = el('input', { type: 'range', min: 0, max: 23.75, step: 0.25, value: hourOf(w.env), className: 'day', 'aria-label': 'Time of day', oninput: () => { const go = Date.now() - last > 250; if (go) last = Date.now(); t.textContent = tx(clock(+s.value)); setSky({ h: +s.value, m: 0 }, go); }, onchange: () => { setSky({ h: +s.value, m: 0 }); drawStrip(); } });
  return el('div', { className: 'row sky' }, el('div', {}, t, s, btn(I.clock, () => { setSky({ run: w.env.run ? 0 : 1, m: 0 }); drawStrip(); }, w.env.run ? ' on' : '', w.env.run ? 'Stop the clock' : 'Let time pass')), el('div', {}, ...WEATHER.map(k => btn(I[k] + SKY[k], () => { setSky({ wx: k, m: 0 }); drawStrip(); }, w.env.wx === k && !w.env.m ? 'on' : 'off'))), el('div', { className: 'seasons' }, ...SEASONS.map((n, i) => btn(I['s' + i] + n, () => { setSky({ s: i }); drawStrip(); }, w.env.s === i ? 'on' : 'off'))), el('div', { className: 'moods' }, ...MOODS.slice(1).map((q, i) => btn(I[['dusk', 'moon', 'ghost', 'z_storm', 'yule'][i]] + q.n, () => setMood(i + 1), w.env.m === i + 1 ? 'on' : 'off')), btn(I.story + 'Story', () => app.storyBook(), 'title')));
}
// A mood is one tap: hour, weather, light, colour and mist. A second tap puts the sky back as it was.
let before = null;
function setMood(i) { if (w.env.m === i) { setSky({ m: 0, ...(before || {}) }); before = null; } else { if (!w.env.m) before = { h: hourOf(w.env), wx: w.env.wx, run: w.env.run }; setSky({ m: i, run: 0, ...MOODS[i].set }); } drawStrip(); }
setInterval(() => { if (w.env.run && table) { drawTop(); const s = document.querySelector('#strip .day'); if (s && s !== document.activeElement) { s.value = hourOf(w.env); document.querySelector('#strip .time').textContent = tx(clock(+s.value)); } } }, 5000);
function drawTop() {
  const st = net ? (net.up ? 'up' : 'down') : '', n = people.size + (people.has(me) ? 0 : 1);
  const h = hourOf(w.env), left = el('div', { className: 'pod plank rivets' }, btn(I.menu, () => openMenu(), '', 'Menu'), isGM ? btn(`<span class="sky24" style="transform:rotate(${-h * 15}deg)"></span><span class="face${dark(h) ? " n" : ""}">${I[w.env.wx === 'clear' ? (dark(h) ? 'moon' : 'clear') : w.env.wx]}</span>`, () => { skyOpen = !skyOpen; if (skyOpen) { choose(null); playTool = null; pool = {}; mod = 0; selected = stage.selected = null; stage.syncMinis(); drawDock(); } drawTop(); drawStrip(); }, 'dial' + (skyOpen ? ' on' : ''), 'Time and weather') : null, btn(net ? `<span class="dot ${st}"></span>${I.people}${n}` : `${I.people}Invite`, () => openPlayers(), '', net ? 'Players and invite link' : 'Invite players'));
  left.querySelector('.dial')?.setAttribute('aria-expanded', skyOpen); left.lastChild.setAttribute('aria-description', tx(net ? `${n} here, ${net.up ? 'connected' : 'not connected'}` : 'Not shared yet')); const T = $('top'); let seg = T.querySelector('.seg'); T.querySelector('.pod:not(.seg)')?.remove(); T.prepend(left); T.querySelector('.me')?.remove(); if (!isGM) { const m = [...w.minis.values()].find(q => q.o === me); if (m) T.append(el('div', { className: 'me' }, btn(`<span class="token" style="--c:${m.c}"><img alt="" draggable="false" src="${thumb(m.k)}"></span>`, () => { select(m.id); lookAt(m); }, '', `Find ${m.n}`))); return seg?.remove(); } // the switch stays, so its plate can slide
  if (!seg) T.append(seg = el('div', { className: 'pod seg plank' }, ...['play', 'build'].map(m => btn(m === 'play' ? 'Play' : 'Build', () => setMode(m)))));
  seg.classList.toggle('b', mode === 'build'); [...seg.children].forEach((b, i) => { const on = (i ? 'build' : 'play') === mode; b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', on); }); app.emit('top', seg);
}
function setMode(m) { if (m !== 'play') heroOff(); mode = m; edge = 0; stage.sharp = m === 'build'; fxPick = null; aim = false; skyOpen = false; choose(null); select(null); playTool = seen = null; stage.dirty = true; app.emit('mode', m); draw(); }
function drawFloors() {
  const { level, cut } = stage.view, go = d => setLevel(level + d);
  const u = btn(I.up, () => go(1), '', 'Storey up'), d = btn(I.down, () => go(-1), '', 'Storey down'); u.disabled = level >= F - 1; d.disabled = level <= 0;
  const c = btn(I.cut, () => { stage.setView({ cut: !cut }); drawFloors(); }, 'cut' + (cut ? ' on' : ''), cut ? 'Show roofs' : 'Look inside'); $('floors').replaceChildren(u, el('b', { textContent: level + 1 }), d, c);
}
function setLevel(l, cut = stage.view.cut || (mode === 'play')) { stage.setView({ level: Math.min(F - 1, Math.max(0, l)), cut }); drawFloors(); }
// Drag dice off the tray to pick them up; they hang under the finger until flicked or dropped.
let hand = null;
function lift(e, s) { if (e.button || hand) return; hand = { id: e.pointerId, x: e.clientX, y: e.clientY, s, up: false }; }
const onTray = e => { const r = document.querySelector('#dock .tray')?.getBoundingClientRect(); return r && e.clientX > r.left - 14 && e.clientX < r.right + 14 && e.clientY > r.top - 14 && e.clientY < r.bottom + 14; };
const eatClick = () => { const f = e => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', f, { capture: true, once: true }); setTimeout(() => removeEventListener('click', f, true), 60); };
addEventListener('pointermove', e => {
  if (e.pointerId !== hand?.id) return; if (!hand.up) { if (Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < 12 || onTray(e)) return; hand.up = true; if (!pool[hand.s]) { if (!Object.keys(pool).length) hand.solo = true; pool[hand.s] = 1; } document.body.classList.add('holding'); stage.dice.hold(Object.entries(pool).flatMap(([s, n]) => Array(edge && n === 1 && +s === 20 && Object.keys(pool).length === 1 ? 2 : n).fill(+s))); }
  stage.dice.carry(e.clientX, e.clientY - (e.pointerType === 'mouse' ? 0 : 34), e.timeStamp);
});
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (e.pointerId !== hand?.id) return; const h = hand; hand = null; if (!h.up) return; document.body.classList.remove('holding'); eatClick(); const T = k === 'pointercancel' || onTray(e) ? stage.dice.drop() : stage.dice.letGo(e.timeStamp); if (T) rollPool(T); if (h.solo) pool = {}; skyOpen = false; playTool = null; if (selected) { const p = pool; select(null); pool = p; } drawTop(); drawDock(); drawStrip(); });
// Everything in Play that is not dice, minis or spells sits behind one Tools button.
app.tools.push({ id: 'fog', icon: 'fog', name: 'Fog', gm: true, about: 'Hide parts of the board and reveal them as the party explores.', strip: () => el('div', { className: 'col' }, row('', app.scoutSwitch()), row('', btn('Reveal', () => { fogHide = false; drawStrip(); }, fogHide ? 'off' : 'on'), btn('Hide', () => { fogHide = true; drawStrip(); }, fogHide ? 'on' : 'off'), el('hr'), btn('Hide all', () => fogAll(1)), btn('Show all', () => fogAll(0)))) });
app.tools.push({ id: 'title', icon: 'scroll', name: 'Title', gm: true, about: 'Everyone sees the title while the camera sweeps down to where you are looking now.', open: () => titleSheet() });
app.inTools = t => isGM ? !t.sky : !t.gm; // the game master finds the story beside the weather and moods
const FIRST = ['scenes', 'title', 'story', 'notes', 'measure', 'rolls', 'ask', 'sounds', 'fog', 'turns']; // the last of these comes first
const toolNow = () => app.tools.find(t => t.id === playTool);
let toolWas; function pickTool(id) { skyOpen = false; playTool = id; fxPick = stage.spells.picked = null; pool = {}; mod = 0; select(null); drawDock(); drawStrip(); }
const row = (c, ...k) => el('div', { className: 'row ' + c }, ...k);
// Words are longer in some languages than the button was made for: those are set a little smaller.
function fitWords(box) { for (const b of box.querySelectorAll(':scope>button')) { const r = document.createRange(); r.selectNodeContents(b.lastChild); const have = b.clientWidth - 1, need = r.getBoundingClientRect().width; if (need > have) { b.style.fontSize = Math.max(9.5, 13 * have / need - 0.1).toFixed(1) + 'px'; b.style.letterSpacing = '-.02em'; } } }
function drawDock() {
  const die = s => { const n = pool[s] || 0, add = () => { if (Object.values(pool).reduce((a, q) => a + q, 0) < 20) pool[s] = Math.min(9, (pool[s] || 0) + 1); skyOpen = false; if (playTool || selected) { const p = pool; playTool = null; select(null); pool = p; } drawDock(); drawStrip(); }; const e = btn(`${dieSvg(s)}<b>${s}</b>${n ? `<i>${n}</i>` : ''}`, add, 'die' + (n ? ' has' : ''), `Add a d${s}`); if (n) e.setAttribute('aria-description', tx(n + ' picked')); e.addEventListener('pointerdown', q => lift(q, s)); return e; }, dice = [4, 6, 8, 10, 12, 20].map(die);
  const tray = el('div', { className: 'tray' }, ...dice), pt = (id, name, x = '') => btn(I[id] + name, () => { skyOpen = false; playTool = playTool === id ? null : id; fxPick = stage.spells.picked = null; pool = {}; mod = 0; select(null); drawDock(); drawStrip(); }, (playTool === id ? 'on' : 'off') + x);
  const cur = toolNow(), more = btn(I[cur?.icon || 'tools'] + (cur?.name || 'Tools'), () => pickTool(playTool === 'tools' || cur ? null : 'tools'), playTool === 'tools' || cur ? 'on' : 'off', cur ? `Tools: ${cur.name}` : 'Tools');
  const items = app.dock?.() || (mode === 'build' ? BUILD.map(([id, name]) => btn(I[id] + name, () => { tool = id; skyOpen = false; choose(null); if (selected) select(null); if (id === 'wall' && !stage.view.cut) setLevel(0, true); drawDock(); drawStrip(); }, tool === id ? 'on' : 'off')) : [pt('mini', 'Minis', ' solo'), tray, pt('spell', 'Spells'), more]);
  $('dock').replaceChildren(...items); if (lang !== 'en') fitWords($('dock')); arrive($('dock'), mode + (mode === 'build' ? tool : playTool || ''));
}
function drawStrip() {
  const S = $('strip'); let out = []; if (toolWas !== toolNow()) { toolWas?.off?.(); toolWas = toolNow(); }
  if (S.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
  if (skyOpen) out.push(skyPanel());
  else if (mode === 'build' && tool === 'mini' && !w.minis.has(selected)) out.push(row('mini scroll', ...(app.miniStrip?.() || []), ...Object.keys(KINDS).map(k => btn(`<img alt="" draggable="false" src="${thumb(k)}">`, () => dropMini(k), '', 'Add ' + KINDS[k]))));
  else if (mode === 'build' && tool !== 'mini') {
    const o = w.o.get(picked), end = []; if (o) { const l = editRow(o); out.push(l.acts ? el('div', { className: 'col fill' }, row('acts2', ...l.acts), row('scroll', ...l)) : row('scroll', ...l)); end.push(btn(I.trash, remove, '', 'Delete')); }
    else if (tool === 'room') out.push(row('scroll', ...STYLES.map((n, i) => btn(n, () => { style = i + 1; drawStrip(); }, style === i + 1 ? 'on' : 'off')), el('hr'), btn(round ? I.round : I.square, () => { round = round ? 0 : 1; drawStrip(); }, '', round ? 'Make it square' : 'Make it round')));
    else if (OPTS[tool]) out.push(row('scroll', ...OPTS[tool].map((n, i) => btn(n, () => { opt[tool] = i; drawStrip(); }, opt[tool] === i ? 'on' : 'off'))));
    else if (tool === 'prop') { pics ||= {}; { const need = GROUPS[shelf][1].filter(k => !pics[k]); if (need.length) Object.assign(pics, stage.thumbs(need)); } const g = GROUPS[shelf][1], l = row('scroll pics', ...g.map(k => btn(`<img alt="" draggable="false" src="${pics[k]}">${NAME[k] || k[0].toUpperCase() + k.slice(1)}`, () => { opt.prop = k; const x = l.scrollLeft; drawStrip(); document.querySelector('#strip .pics').scrollLeft = x; }, opt.prop === k ? 'on' : 'off'))); out.push(el('div', { className: 'col' }, row('scroll tabs', ...GROUPS.map(([n], i) => btn(n, () => { shelf = i; opt.prop = GROUPS[i][1][0]; drawStrip(); }, shelf === i ? 'on' : 'off'))), l)); }
    else out.push(row('', el('span', { className: 'hint', textContent: HINT[tool] })));
    const u = btn(I.undo, doUndo, '', 'Undo'); u.disabled = !undo.length; u.style.opacity = undo.length ? 1 : 0.3; out.push(row('push', ...end, u));
  } else if (app.holding && out.push(app.holdStrip() || '')) { /* one thing in hand: where does it go? */ }
  else if (app.duel && w.minis.has(app.duel.a) && w.minis.has(app.duel.b)) out.push(app.duelStrip());
  else if (selected && w.minis.has(selected) && aim) out.push(row('wide', el('span', { className: 'sum', textContent: 'Tap a target, or a thing to break' }), btn(I.x, () => { aim = false; drawStrip(); }, '', 'Stop attacking')));
  else if (selected && basing && w.minis.has(selected) && can(w.minis.get(selected))) {
    const m = w.minis.get(selected), own = isGM && (!m.o || m.o === me) ? 'only me' : nameOf(m.o); pics ||= {}; if (!pics.base0) Object.assign(pics, stage.thumbs(BASES.map((_, i) => 'base' + i), (t, g, l) => { buildBase(+t.slice(4), g, l); g.mat = M.plain; g.lathe(0, 0.02, 0, [[0.426, 0], [0.394, 0.032]], 0xd9cbb0, 28); }));
    const l = row('scroll pics', ...BASES.map((n, i) => btn(`<img alt="" draggable="false" src="${pics['base' + i]}">${n}`, () => { const x = l.scrollLeft; setLook(m, { b: i }); const s = document.querySelector('#strip .pics'); if (s) s.scrollLeft = x; }, baseOf(m) === i ? 'on' : 'off')));
    out.push(el('div', { className: 'col' }, row('', el('span', { className: 'sum', textContent: isGM ? 'Played by' : 'Base' }), isGM ? btn(esc(own), () => ownerSheet(m), ' on', `Played by ${own}. Change player`) : null, btn(I.x, () => { basing = false; drawStrip(); }, '', 'Close bases')), l));
  } else if (selected && w.minis.has(selected) && !can(w.minis.get(selected))) { // somebody else's: look, but don't touch
    const m = w.minis.get(selected), k = m.hp / m.mx, max = el('span', { className: 'hp', textContent: `${m.hp}/${m.mx}` }); max.style.setProperty('--k', k); max.style.setProperty('--k2', k > 0.5 ? '#3f9a4e' : k > 0.25 ? '#e0962a' : '#cf3b34');
    out.push(el('div', { className: 'hero plank rivets' }, el('span', { className: 'token' + (m.hp ? '' : ' dead'), style: `--c:${m.c}`, html: `<img alt="" draggable="false" src="${thumb(m.k)}">` }), el('div', { className: 'who' }, el('span', { className: 'sum', textContent: m.n }), el('span', { className: 'by', textContent: 'Played by ' + nameOf(m.o) })), ...app.hero.map(f => f(m, false)), el('div', { className: 'life' }, max)));
  } else if (selected && w.minis.has(selected)) {
    const m = w.minis.get(selected), hp = d => () => { m.hp = Math.min(m.mx, Math.max(0, m.hp + d)); miniChanged(m); drawStrip(); }, hold = (b, d) => { // held down, it keeps counting; the others hear the total once
      b.addEventListener('pointerdown', e => { if (e.button) return; let held = false, t; const go = () => { held = true; m.hp = Math.min(m.mx, Math.max(0, m.hp + d)); stage.syncMinis(); drawStrip(); t = setTimeout(go, 90); }, up = () => { clearTimeout(t); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (held) { eatClick(); miniChanged(m); } }; t = setTimeout(go, 420); addEventListener('pointerup', up); addEventListener('pointercancel', up); }); return b; };
    const name = isGM ? el('input', { value: m.n, maxLength: 20, 'aria-label': 'Name', onchange: e => { m.n = e.target.value.trim() || kindName(m.k); sceneChanged(); stage.syncMinis(); }, onkeydown: e => { if (e.key === 'Enter') e.target.blur(); } }) : el('span', { className: 'sum', textContent: m.n });
    const max = btn(`${m.hp}/${m.mx}`, () => app.hpSheet([m]), 'hp', `${m.hp}/${m.mx} hit points. Damage or heal`);
    const k = m.hp / m.mx, life = el('div', { className: 'life' }, hold(btn(I.minus, hp(-1), '', 'Lose 1 hit point'), -1), max, hold(btn(I.plus, hp(1), '', 'Gain 1 hit point'), 1)); max.style.setProperty('--k', k); max.style.setProperty('--k2', k > 0.5 ? '#3f9a4e' : k > 0.25 ? '#e0962a' : '#cf3b34');
    const own = app.hero.map(f => f(m, true)).flatMap(n => n instanceof DocumentFragment ? [...n.childNodes] : n ? [n] : []), tags2 = own.filter(n => n.tagName !== 'BUTTON'), rest = own.filter(n => n.tagName === 'BUTTON'), main = [btn(I.sword + '<span>Attack</span>', () => { aim = true; drawStrip(); }, '', 'Attack'), ...rest.filter(n => !n.dataset.more)];
    const side = [btn(I.base + `<span>${isGM ? 'Player, base' : 'Base'}</span>`, () => { basing = true; more = false; drawStrip(); }, '', isGM ? 'Player and base' : 'Change base'), ...rest.filter(n => n.dataset.more), isGM ? btn(I.trash + '<span>Remove</span>', () => dropOff(m), '', 'Remove mini') : null].filter(Boolean);
    out.push(el('div', { className: 'hero plank rivets' }, ...[el('span', { className: 'token' + (m.hp ? '' : ' dead'), style: `--c:${m.c}`, html: `<img alt="" draggable="false" src="${thumb(m.k)}">` }), app.bagRow(m), el('div', { className: 'who' }, name, ...tags2), life, el('div', { className: 'acts' }, ...(more ? side : main), btn(I.more, () => { more = !more; drawStrip(); }, 'more ' + (more ? 'on' : 'off'), more ? 'Fewer buttons' : 'More buttons'))].filter(Boolean)));
  } else if (playTool === 'mini') {
    const all = [...w.minis.values()].filter(m => isGM || !w.hidden(m, me)).sort((a, b) => (b.o === me) - (a.o === me)), l = row('scroll cast', ...all.map(m => { const k = m.hp / m.mx; const b = btn(`<span class="token${m.hp ? '' : ' dead'}" style="--c:${m.c}"><img alt="" draggable="false" src="${thumb(m.k)}"></span><b></b><u><s style="width:${k * 100}%;background:${k > 0.5 ? '#4cc27c' : k > 0.25 ? '#f0b23c' : '#ef5350'}"></s></u>`, () => { const x = l.scrollLeft; seen = m.id; lookAt(m); drawStrip(); const q = document.querySelector('#strip .cast'); if (q) q.scrollLeft = x; }, seen === m.id ? 'on' : 'off', `Look at ${m.n}, ${m.hp} of ${m.mx} hit points`); b.querySelector('b').textContent = tx(m.n); return b; }));
    const none = !isGM && all.length && !all.some(m => m.o === me) && row('', el('span', { className: 'hint', textContent: 'The GM has not given you a mini yet.' }));
    out.push(all.length ? none ? el('div', { className: 'col' }, none, l) : l : row('', el('span', { className: 'hint', textContent: isGM ? 'No minis yet. Add some in Build.' : 'No minis on the board yet.' })));
  }
  else if (playTool === 'spell') {
    const p = w.fx.get(fxPick), cur = p || spell, set = o => { Object.assign(spell, o); if (p) putFx({ ...p, ...o }); drawStrip(); }, l = row('kinds', ...Object.entries(SPELLS).map(([k, n]) => btn(I['z_' + k] + n, () => set({ k }), cur.k === k ? 'on' : 'off'))), end = p ? btn(I.trash, () => delFx([fxPick]), '', 'Clear this area') : w.fx.size ? btn('Clear all', () => delFx([...w.fx.keys()])) : null;
    const turn = d => () => { putFx({ ...w.fx.get(fxPick), a: r2(deg(w.fx.get(fxPick).a + d * Math.PI / 12)) }); drawStrip(); }, ft = p ? r2(p.r * 5) : spell.ft[spell.s];
    out.push(el('div', { className: 'col spells' }, l, row('scroll sizes', ...SHAPES.map((n, i) => btn([I.round, I.cone, I.beam, I.square][i], () => p ? (Object.assign(spell, { s: i }), putFx({ ...p, s: i, r: spell.ft[i] / 5 }), drawStrip()) : set({ s: i }), cur.s === i ? 'on' : 'off', n)), el('hr'), ...SIZES[cur.s].map(n => btn(n, () => { spell.ft[cur.s] = n; if (p) putFx({ ...w.fx.get(fxPick), r: n / 5 }); drawStrip(); }, ft === n ? 'on' : 'off', `${SHAPES[cur.s]} ${n} feet`)), el('span', { className: 'hint', textContent: SIZES[cur.s].includes(ft) ? 'ft' : `ft (${Math.round(ft)} now)` })), row('acts', el('span', { className: 'hint hits', role: 'status', hidden: true }), ...(p ? [] : [btn('Stays', () => set({ once: false }), spell.once ? 'off' : 'on'), btn('Once', () => set({ once: true }), spell.once ? 'on' : 'off')]), ...(p?.s ? [btn(I.undo, turn(1), '', 'Turn left'), btn(I.undo, turn(-1), 'flip', 'Turn right')] : []), isGM && p && hitBy(p).length ? btn('Damage', () => app.hpSheet(hitBy(w.fx.get(fxPick) || p)), 'go', 'Damage everyone in it') : null, end))); queueMicrotask(showHits);
  }
  else if (playTool === 'tools') out.push(row('toolbox', ...app.tools.filter(app.inTools).sort((a, b) => FIRST.indexOf(b.id) - FIRST.indexOf(a.id)).map(t => btn(I[t.icon] + t.name, () => t.open ? t.open() : pickTool(t.id)))));
  else if (toolNow()) out.push(...[].concat(toolNow().strip?.() || []));
  else if (Object.keys(pool).length) { const sum = Object.entries(pool).map(([s, n]) => (n > 1 ? n : '') + 'd' + s).join(' + ') + (mod ? ` ${mod > 0 ? '+' : '−'} ${Math.abs(mod)}` : ''), md = d => () => { mod = Math.min(99, Math.max(-99, mod + d)); drawStrip(); }; out.push(row('wide', btn(I.x, () => { pool = {}; mod = 0; drawDock(); drawStrip(); }, '', 'Clear dice'), el('span', { className: 'sum', textContent: sum }), btn(I.minus, md(-1), '', 'Modifier down'), btn(I.plus, md(1), '', 'Modifier up'), isGM ? app.rollSide?.() : null, btn('Roll', () => rollPool(), 'go'))); if (pool[20] === 1 && Object.keys(pool).length === 1) out = [el('div', { className: 'col fill' }, row('edge', ...[['Advantage', 1], ['Disadvantage', -1]].map(([n, v]) => btn(n, () => { edge = edge === v ? 0 : v; drawStrip(); }, edge === v ? 'on' : 'off'))), ...out)]; else edge = 0; }
  const tabs = S.querySelector('.tabs')?.scrollLeft; S.replaceChildren(...out); { const t = S.querySelector('.tabs'), on = t?.querySelector('.on'); if (on) { t.scrollLeft = tabs || 0; const a = on.offsetLeft - t.offsetLeft; if (a < t.scrollLeft + 24) t.scrollLeft = a - 40; else if (a + on.offsetWidth > t.scrollLeft + t.clientWidth - 24) t.scrollLeft = a + on.offsetWidth + 40 - t.clientWidth; } } for (const e of S.querySelectorAll('.scroll')) { const f = () => { const n = e.scrollWidth - e.clientWidth; e.classList.toggle('to-l', e.scrollLeft > 6); e.classList.toggle('to-r', e.scrollLeft < n - 6); }; e.addEventListener('scroll', f, { passive: true }); f(); queueMicrotask(f); } arrive(S, [mode, skyOpen, mode === 'build' ? tool + (picked || '') + doors + rooms : [playTool, selected, aim, basing, !!app.duel, !!Object.keys(pool).length]].join()); app.emit('strip');
}
// What can be done to the picked thing. Every kind gets copy, delete and undo in the same places.
// Every storey is furnished once, when it is first built. From then on the pieces belong to the
// GM: changing the house moves them so they still fit, and never adds or replaces any.
const ROOM = { home: 'Home', tavern: 'Tavern', smithy: 'Smithy', library: 'Library', chapel: 'Chapel', store: 'Store', hall: 'Great hall', guard: 'Barracks', bakery: 'Bakery', alchemist: 'Alchemist' };
const relay = () => { if (w.stale) w.derive(); lays = new Map(w.of('b').map(b => [b.id, layout(w, b)])); };
const props = () => [...w.of('p'), ...w.of('u')], deepIn = (b, p) => { const [u, v] = toLocal(b, p.x, p.z); return b.rd ? b.w / 2 - Math.hypot(u, v) : Math.min(b.w / 2 - Math.abs(u), b.d / 2 - Math.abs(v)); };
function contents(b, list = props(), bs = w.of('b')) { // furniture goes where its house goes; where two houses join, it belongs to the one it stands deeper in
  return list.filter(p => { if (p.h && bs.some(o => o.id === p.h)) return p.h === b.id; const d = deepIn(b, p); return d > 0 && !bs.some(o => o.id !== b.id && deepIn(o, p) > d); });
}
function furnishNew(b) { // storeys that have never been furnished
  const n = storeys(b); if (!b.i || n <= (b.g || 0)) return; const l = furnish(w, b, b.g || 0), q = { ...b, g: n }, fresh = new Set(l.map(p => p.id)); w.put(q); for (const p of l) w.put(p); w.derive();
  if (b.g) for (const p of refit(w, q, q, contents(q), fresh)) w.put(p); if (w.stale) w.derive();
}
function furnishAll() { w.derive(); for (const b of [...w.of('b')]) furnishNew(b); }
const SHAPE = ['x', 'z', 'a', 'w', 'd', 'h', 'rd', 'st', 'rf'];
function tidy(old, fitted) { // after every edit, before it is drawn
  if (w.stale) w.derive(); const was = old && [...old.values()], P0 = was && was.filter(o => o.k === 'p'), B0 = was && was.filter(o => o.k === 'b');
  if (old) {
    for (const p of P0) if (p.h) { const q = w.o.get(p.id), b = w.o.get(p.h); if (q && q !== p && b && b === old.get(p.h)) { const n = { ...q }; delete n.h; w.put(n); } } // moved or restyled by hand: a shuffle leaves it alone
    for (const b of [...w.of('b')]) { const a = old.get(b.id); if (a && a !== b && b.id !== fitted && SHAPE.some(k => a[k] !== b[k])) for (const p of refit(w, a, b, contents(a, P0, B0).filter(p => w.o.has(p.id)))) w.put(p); if (w.stale) w.derive(); }
  }
  for (const b of [...w.of('b')]) furnishNew(b); if (w.stale) w.derive();
  for (const b of [...w.of('b')]) if (lays.has(b.id) && layout(w, b) !== lays.get(b.id)) w.furniture(refit(w, b, b, contents(b))); // a new door or a joined house may have taken somebody's place
  relay();
}
function setRoom(b, i) {
  const same = b.i === i; change(() => { for (const p of contents(b)) if (!i || p.h) w.del(p.id); const q = { ...b, i, g: 0, r: same ? ((b.r || 0) + 1) % 999 : 0 }; if (!i) for (const k of ['i', 'g', 'r']) delete q[k]; w.put(q); });
}
const treeAt = o => o.p.slice(pi, pi + 4);
function editRow(o) {
  const set = n => { const q = { ...w.o.get(o.id), ...n }; if (n.st || n.rf) delete q.ru; edit(q); drawStrip(); }, copy = btn(I.copy, duplicate, '', 'Copy'), pick = (names, at, go) => names.map((n, i) => btn(n, () => go(i), at === i ? 'on' : 'off'));
  if (o.k === 'b') { if (rooms) return [btn(I.bed, () => { rooms = false; drawStrip(); }, ' on', 'Done with rooms'), ...THEMES.map(k => btn(ROOM[k] + (o.i === k ? I.look : ''), () => setRoom(w.o.get(o.id), k), o.i === k ? 'on' : 'off', o.i === k ? 'Shuffle ' + ROOM[k] : ROOM[k])), btn('Empty', () => setRoom(w.o.get(o.id), ''), o.i ? 'off' : 'on')]; if (doors) return [btn(I.open, () => { doors = false; drawStrip(); }, ' on', 'Done with doors'), el('span', { className: 'hint', textContent: HINT.open })];
    const l = pick(STYLES, o.st - 1, i => { style = i + 1; set({ st: style, ...STYLE[style] }); }); l.acts = [btn(I[o.rf] + 'Roof', () => { const l = o.rd ? ['hip', 'flat'] : ['gable', 'hip', 'flat']; set({ rf: l[(l.indexOf(o.rf) + 1) % l.length] }); }, '', 'Change roof shape'), btn(I.open + 'Doors', () => { doors = true; drawStrip(); }, '', 'Doors and windows'), btn(I.bed + 'Rooms', () => { rooms = true; if (!stage.view.cut) setLevel(0, true); drawStrip(); }, '', 'Rooms and furniture'), btn((o.rd ? I.round : I.square) + 'Shape', () => { round = o.rd ? 0 : 1; const q = Math.min(o.w, o.d); set(round ? { rd: 1, w: q, d: q, o: [] } : { rd: 0, o: [] }); }, '', o.rd ? 'Make it square' : 'Make it round'), btn(I.copy + 'Copy', duplicate, '', 'Copy')]; return l; }
  if (o.k === 'p') return [el('span', { className: 'hint', textContent: NAME[o.t] || o.t[0].toUpperCase() + o.t.slice(1) }), btn(I.turn, () => set({ a: r3(o.a + Math.PI / 4) }), '', 'Turn 45 degrees'), btn(I.look + 'Vary', () => set({ s: ((o.s || 0) + 1) % 9999 }), '', 'New look'), btn(I.stash, () => app.secretSheet(o.id), app.hides(o.id) ? ' on' : '', app.hides(o.id) ? 'Something is hidden in it' : 'Hide something in it'), copy];
  if (o.k === 't') { const [, , z, k] = treeAt(o), put = (j, v) => { const p = o.p.slice(); p[pi + j] = v; set({ p }); }; return [...pick(['Leafy', 'Pine'], k & 1, i => put(3, i)), el('hr'), btn(I.minus, () => put(2, r2(Math.max(0.4, z - 0.15))), '', 'Smaller'), btn(I.plus, () => put(2, r2(Math.min(1.8, z + 0.15))), '', 'Bigger'), copy]; }
  const wd = WIDE[o.k], step = d => () => set({ w: r2(clamp(o.w + d * wd[2], wd[0], wd[1])) }); return [...(o.k === 'water' ? [el('span', { className: 'hint', textContent: 'Width' })] : pick(OPTS[o.k], o.st, i => set({ st: i, ...(o.k === 'fence' ? { w: WIDTH.fence[i], ...(o.h ? { h: Math.min(o.h, FENCE_MAX[i]) } : {}) } : {}) }))), ...(wd ? [el('hr'), btn(I.minus, step(-1), '', 'Narrower'), btn(I.plus, step(1), '', 'Wider')] : []), copy];
}
function choose(id, i = 0) { const o = w.o.get(id); if (id !== picked) rooms = false; picked = o ? id : null; pi = i; doors = false; if (o?.k === 'b') { style = o.st; round = o.rd; } stage.dirty = true; }
function dropTree(o, i) { const p = o.p.slice(); p.splice(i, 4); p.length ? w.put({ ...o, p }) : w.del(o.id); }
function drop(o, i) { if (o.k === 'b') { stage.air.dust(o); for (const p of contents(o)) w.del(p.id); } if (o.k === 't') dropTree(o, i); else w.del(o.id); }
function change(f) { snap(); f(); tidy(undo[undo.length - 1][0]); stage.rebuild(); stage.syncMinis(); sceneChanged(); drawStrip(); }
function remove() { const o = w.o.get(picked); if (o) { const i = pi; choose(null); change(() => drop(o, i)); } }
function duplicate() {
  const o = w.o.get(picked); if (!o) return; const id = uid(), c = Math.cos(stage.orbit.yaw), s = -Math.sin(stage.orbit.yaw), far = o.k === 'b' ? o.w + 0.8 : o.k === 't' ? 1 : o.k === 'p' ? slotOf(o.t) || 0.9 : o.w + 0.7, dx = r2(c * far), dz = r2(s * far);
  change(() => { if (o.k === 'b') { const [x, z] = toWorld(o, far, 0), mx = x - o.x, mz = z - o.z; w.put({ ...o, id, x: r3(x), z: r3(z) }); for (const p of contents(o)) w.put({ ...p, id: uid(), ...(p.h ? { h: id } : {}), x: r3(p.x + mx), z: r3(p.z + mz) }); } else if (o.k === 'p') { const [x, z] = toWorld(o, far, 0); const q = { ...o, id, x: r2(x), z: r2(z) }; delete q.h; w.put(q); } else if (o.k === 't') { const t = treeAt(o); w.put({ ...o, id, p: [r2(t[0] + dx), r2(t[1] + dz), t[2], t[3]] }); } else w.put({ ...o, id, p: o.p.map((v, i) => r2(v + (i % 2 ? dz : dx))) }); }); choose(id); drawStrip();
}
// Taking a mini off the board can be taken back, like everything else.
function dropOff(m) {
  const u = { m, note: app.notes?.get(m.id) }; undo.push(u); w.minis.delete(m.id); select(null); sceneChanged(); stage.syncMinis();
  const t = toast([el('span', { textContent: `${m.n} is off the board.` }), btn('Undo', () => { t.remove(); const i = undo.indexOf(u); if (i >= 0) { undo.splice(i, 1); putBack(u); } }, 'go')], 7000, 'ask');
}
function putBack({ m, note }) { w.minis.set(m.id, { ...m, t: Math.max(Date.now(), (m.t || 0) + 1) }); if (note) app.notes?.set(note, m.id); sceneChanged(); stage.syncMinis(); drawStrip(); }
function select(id) { app.duel = app.holding = null; if (stage.hero && id !== stage.hero) heroOff(); if (id !== selected) more = false; basing = false; aim = false; if (document.activeElement?.tagName === 'INPUT' && $('strip').contains(document.activeElement)) document.activeElement.blur(); selected = stage.selected = id; if (id) { skyOpen = false; playTool = null; pool = {}; mod = 0; drawDock(); } stage.syncMinis(); drawStrip(); }
// Flies the camera round to face a mini, from the side nothing stands in the way of.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let flight = 0, seen = null; const land = () => { stage.glide = null; stage.zoomTo = 0; cancelAnimationFrame(flight); flight = 0; stage.director.cancel(); };
function lookAt(m) {
  if (stage.hero === m.id) return; heroOff(); land(); const o = stage.orbit, s = w.surface(m.x, m.z, m.f), home = s.b && !s.deck ? s.b : null, D = 7, lv = home || s.deck ? m.f : 0; if (stage.view.level !== lv || stage.view.cut !== !!home) setLevel(lv, !!home);
  const face = stage.minis.get(m.id)?.tip.rotation.y ?? o.yaw, bs = w.of('b'), ts = w.of('t'), ps = w.of('p').filter(p => (p.f || 0) === m.f && (SIZE[p.t]?.[2] || ['statue', 'stairs', 'bunk', 'organ', 'armour', 'stall'].includes(p.t)) && Math.hypot(p.x - m.x, p.z - m.z) < 3), base = s.y - (home || s.deck ? m.f * H : 0);
  const blocked = a => { let n = 0; for (const side of [0, -1, 1]) for (let i = 1; i <= 24; i++) { const d = D * 0.92 * i / 24, q = side * (0.35 + d * 0.05), x = m.x + Math.sin(a) * d + Math.cos(a) * q, z = m.z + Math.cos(a) * d - Math.sin(a) * q, y = s.y + 0.55 + d * 0.4, k = side ? 0.4 : 1; if (bs.some(b => b !== home && y - base < b.h + roofRise(b) + 0.1 && inside(b, x, z, 0.4))) n += k; for (const t of ts) for (let j = 0; j < t.p.length; j += 4) { const r = t.p[j + 2]; if (y < r * 2.4 && Math.hypot(t.p[j] - x, t.p[j + 1] - z) < r * 0.75) n += k * 0.5; } if (y - s.y < 1.45) for (const p of ps) { const [hw, hd] = SIZE[p.t], c = Math.cos(p.a), v = Math.sin(p.a), X = x - p.x, Z = z - p.z; if (Math.abs(X * c - Z * v) < hw + 0.08 && Math.abs(X * v + Z * c) < hd + 0.08) n += k; } } return n; };
  let yaw = face, low = 1e9; for (const d of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, 3.14]) { const n = blocked(face + d) + Math.abs(d) * 0.5; if (n < low) { low = n; yaw = face + d; } }
  const a = { ...o }, turn = Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw)), far = Math.hypot(m.x - a.x, m.z - a.z), T = clamp(500 + far * 28, 600, 1100), t0 = performance.now(), hop = Math.min(9, far * 0.35);
  const step = () => { const t = calm.matches ? 1 : Math.min(1, (performance.now() - t0) / T), k = t * t * (3 - 2 * t); Object.assign(o, { x: a.x + (m.x - a.x) * k, z: a.z + (m.z - a.z) * k, yaw: a.yaw + turn * k, tilt: a.tilt * (1 - k), dist: a.dist + (D - a.dist) * k + Math.sin(Math.PI * k) * hop }); stage.moveCam(); flight = t < 1 ? requestAnimationFrame(step) : 0; }; step();
}
/** Glides to exactly this view: { x, z, yaw, tilt, dist }. Any touch takes over, as with lookAt. */
function flyTo(v) {
  heroOff(); land(); const o = stage.orbit, a = { ...o }, turn = Math.atan2(Math.sin(v.yaw - a.yaw), Math.cos(v.yaw - a.yaw)), T = clamp(600 + Math.hypot(v.x - a.x, v.z - a.z) * 28, 700, 1300), t0 = performance.now();
  const step = () => { const t = calm.matches ? 1 : Math.min(1, (performance.now() - t0) / T), k = t * t * (3 - 2 * t); for (const q of ['x', 'z', 'tilt', 'dist']) o[q] = a[q] + (v[q] - a[q]) * k; o.yaw = a.yaw + turn * k; stage.moveCam(); flight = t < 1 ? requestAnimationFrame(step) : 0; }; step();
}
function dropMini(k) { // nearest free spot to the middle of the view
  const c = stage.hit(innerWidth / 2, innerHeight / 2, stage.view.level * H) || { x: 16, z: 16 }, lv = stage.view.cut ? stage.view.level : 0; let x = 16, z = 16;
  for (let i = 0; i < 400; i++) { const a = i * 2.4, q = Math.sqrt(i) * 0.45; x = r2(clamp(c.x + Math.sin(a) * q, 0.5, W - 0.5)); z = r2(clamp(c.z + Math.cos(a) * q, 0.5, W - 0.5)); const s = w.surface(x, z, lv); if ((s.bridge || !w.wet(x, z)) && (stage.view.cut || !s.b) && ![...w.minis.values()].some(m => Math.hypot(m.x - x, m.z - z) < 0.85)) break; }
  addMini(k, x, z, w.surface(x, z, lv).f); sceneChanged(); stage.syncMinis();
}
const shot = () => [new Map(w.o), w.fog.slice()];
function snap() { undo.push(shot()); if (undo.length > 80) undo.shift(); }
function restore(u) { w.o = new Map(u[0]); w.stale = true; w.fog.set(u[1]); if (picked && !w.o.has(picked) || (w.o.get(picked)?.k === 't' && pi >= w.o.get(picked).p.length)) choose(null); stage.queue(); }
function doUndo() { const u = undo.pop(); if (!u) return; if (u.m) return putBack(u); if (u.back) return u.back(); restore(u); relay(); stage.rebuild(); stage.syncMinis(); sceneChanged(); drawStrip(); }
function edit(o, del) { snap(); if (del) w.del(del); if (o) w.put(o); tidy(undo[undo.length - 1][0]); stage.rebuild(); stage.syncMinis(); sceneChanged(); }
function fogAll(v) { snap(); w.fog.fill(v); stage.syncMinis(); sceneChanged(); }

// Sheets --------------------------------------------------------------------
let refreshSheet = () => {}; for (const e of ['online', 'offline']) addEventListener(e, () => { if ($('sheet').open) refreshSheet(); });
function sheet(title, ...kids) { const d = $('sheet'); refreshSheet = () => {}; seats = null; d.replaceChildren(btn(I.x, () => d.close(), 'x', 'Close'), el('h2', { id: 'sheetname', tabIndex: -1, textContent: title }), ...kids.filter(Boolean)); d.setAttribute('aria-labelledby', 'sheetname'); app.emit('sheet'); if (!d.open) d.showModal(); d.scrollTop = 0; d.children[1].focus({ preventScroll: true }); }
const typeIn = i => { if (matchMedia('(pointer: fine)').matches) { i.focus(); i.select(); } }; // on a phone that would throw the keyboard over the sheet
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').close(); });
function nameField() { return el('input', { id: 'nm', maxLength: 20, value: myName, placeholder: isGM ? 'GM' : 'Player', autocomplete: 'off', onchange: e => { myName = e.target.value.trim(); store.set('name', myName); hello(false); } }); }
const langField = () => { const l = el('select', { id: 'lang', onchange: () => { if (table) saveHere(); setLang(l.value); } }, ...Object.entries(LANGS).map(([k, v]) => el('option', { value: k, textContent: v.n, selected: k === lang }))); return [el('label', { htmlFor: 'lang', textContent: 'Language' }), l]; };
function relayBox() {
  const box = el('div'), msg = el('div', { className: 'msg', role: 'status' }), add = el('input', { id: 'rl', 'aria-label': 'Relay address', placeholder: 'wss://relay.example.com', autocapitalize: 'off', autocomplete: 'off', spellcheck: false, inputMode: 'url', className: 'fill' });
  const save = l => { relays = l; store.set('relays', l); if (!isGM) table.relays = l; net?.setRelays(l); list(); };
  const addIt = () => { const u = cleanRelay(add.value); msg.textContent = tx(!u ? 'That is not a relay address. It should look like wss://relay.example.com' : relays.includes(u) ? 'That relay is already in the list.' : ''); if (u && !msg.textContent) { save([...relays, u]); add.value = ''; } };
  const list = () => box.replaceChildren(...relays.map(u => { const l = net?.links.get(u); return el('div', { className: 'line relay' }, el('span', { className: 'dot ' + (l ? (l.state === 'up' ? 'up' : 'down') : ''), role: 'img', 'aria-label': l?.state === 'up' ? 'Connected' : 'Not connected' }), el('div', { className: 'fill' }, u.replace('wss://', ''), l?.note ? el('small', { textContent: l.note }) : null), relays.length > 1 ? btn(I.x, () => save(relays.filter(r => r !== u)), '', 'Remove ' + u) : null); }));
  add.onkeydown = e => { if (e.key === 'Enter') addIt(); }; list();
  return [[el('h3', { textContent: 'Nostr relays' }), el('p', { textContent: 'Tables sync through these. Everyone needs at least one in common; invite links carry your list.' }), box, el('div', { className: 'line', style: 'margin-top:10px' }, add, btn('Add', addIt, 'btn')), msg, btn('Restore defaults', () => save([...DEFAULT_RELAYS]), 'btn')], list];
}
// Cinema view: controls away, black bars, and a slow camera that wanders between shots until you touch the screen.
let film = 0, endFilm = null;
function cinema() {
  if (film) return; heroOff(); stage.hk = 0; land(); if (mode !== 'play') setMode('play'); select(null); skyOpen = false; draw(); const o = stage.orbit, back = { ...o }, view = { ...stage.view }, fov = stage.cam.fov; document.body.classList.add('film');
  const veil = el('div', { id: 'veil' }); document.body.append(veil); let from = 0, len = 0, a, b, n = 0, last = null;
  const spots = () => { const l = [...w.minis.values()].filter(m => isGM || !w.hidden(m, me)).filter(m => { const s = w.surface(m.x, m.z, m.f); return !s.b || s.deck; }).map(m => ({ x: m.x, z: m.z, d: 7.5, a: stage.minis.get(m.id)?.tip.rotation.y })); for (const q of w.of('b')) l.push({ x: q.x + Math.sin(q.a) * q.d / 2, z: q.z + Math.cos(q.a) * q.d / 2, d: 13, a: q.a }); for (const q of w.of('water')) l.push({ x: q.p[2 * (q.p.length >> 2)], z: q.p[2 * (q.p.length >> 2) + 1], d: 14 }); l.push({ x: 16, z: 16, d: 27 }); return l; };
  const hides = (s, a) => { let c = 0; if (s.d > 20) return 0; const el = 0.16 + (s.d - 5) / 68; for (let i = 3; i <= 14; i++) { const d = s.d * i / 14, x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d, y = 0.3 + d * el; if (w.of('b').some(b => y < b.h + roofRise(b) && inside(b, x, z, 0.7))) c += 2; for (const t of w.of('t')) for (let j = 0; j < t.p.length; j += 4) if (y < t.p[j + 2] * 2.5 && Math.hypot(t.p[j] - x, t.p[j + 1] - z) < t.p[j + 2] * 0.95) c++; } return c; };
  const cut = t => { const l = spots().filter(s => l1(s)), s = l[(Math.random() * l.length) | 0] || { x: 16, z: 16, d: 25 }; last = s; let yaw = 0, low = 1e9; for (let i = 0; i < 12; i++) { const q = (s.a ?? Math.random() * 6.28) + (Math.random() - 0.5) * (s.a === undefined ? 0 : 1.6), c = [0, 0.18, -0.18, 0.36, -0.36].reduce((v, d) => v + hides(s, q + d), 0); if (c < low) { low = c; yaw = q; } } const dir = n++ % 2 ? 1 : -1, wide = s.d > 20; a = { x: s.x, z: s.z, yaw, tilt: wide ? -0.35 : -0.3, dist: s.d }; b = { x: s.x, z: s.z, yaw: yaw + dir * (wide ? 0.42 : 0.3), tilt: a.tilt + (wide ? 0.05 : 0.09), dist: s.d * (Math.random() < 0.5 ? 0.86 : 1.12) }; from = t; len = wide ? 11000 : 8500; }, l1 = s => !last || Math.hypot(s.x - last.x, s.z - last.z) > 2;
  stage.setView({ level: 0, cut: false }); drawFloors();
  const step = t => { if (!film) return; if (!from || t - from > len) cut(t); const k = calm.matches ? 0.5 : (t - from) / len; for (const q in a) o[q] = a[q] + (b[q] - a[q]) * k; veil.style.opacity = clamp(1 - Math.min(t - from, from + len - t) / 550, 0, 1); stage.moveCam(); film = requestAnimationFrame(step); }; film = requestAnimationFrame(step);
  const stop = e => { e?.stopPropagation(); e?.preventDefault?.(); cancelAnimationFrame(film); film = 0; veil.remove(); document.body.classList.remove('film'); removeEventListener('keydown', stop, true); Object.assign(o, back); stage.setView(view); stage.moveCam(); drawFloors(); }; veil.addEventListener('click', stop); addEventListener('keydown', stop, true); endFilm = stop;
}
// A scene opens: black, then a long sweep down to where the GM is looking while the title hangs in the air.
const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
function opening(q) {
  const n = clip(q.nt && typeof q.nt === 'object' ? inMine(q.nt) : tx(q.n), 40), s = clip(q.st && typeof q.st === 'object' && Object.keys(q.st).length ? inMine(q.st) : tx(q.s), 60); if (!n) return; if (film) endFilm(); heroOff(); stage.hk = 0; land(); $('sheet').close(); if (mode !== 'play') setMode('play'); select(null); skyOpen = false; draw();
  const o = stage.orbit, end = { x: num(q.x, 0, W) ? q.x : o.x, z: num(q.z, 0, W) ? q.z : o.z, yaw: Number.isFinite(q.a) ? q.a % 6.2832 : o.yaw, tilt: 0, dist: clamp(o.dist, 9, innerWidth < innerHeight ? 26 : 20) }, lv = int(q.l, 0, F - 1) ? q.l : -1; stage.setView({ level: 0, cut: false }); drawFloors(); document.body.classList.add('film');
  const veil = el('div', { id: 'veil' }), card = el('div', { id: 'card', role: 'status' }, el('b', { textContent: n }), el('hr'), s ? el('i', { textContent: s }) : null); document.body.append(veil, card); stage.snd('horn', { v: 0.7, wait: 0.5 });
  const T = calm.matches ? 4200 : 8200, a = { x: end.x + (16 - end.x) * 0.35, z: end.z + (16 - end.z) * 0.35, yaw: end.yaw - 0.95, tilt: -0.34, dist: Math.max(30, end.dist * 1.5) }; let t0 = 0, was = 0; Object.assign(o, calm.matches ? end : a); stage.moveCam();
  const step = t => { if (!film) return; t0 ||= t; if (was) t0 += Math.max(0, t - was - 700); was = t; const p = (t - t0) / T; if (p >= 1) return stop(); if (!calm.matches) { const k = p * p * (3 - 2 * p); for (const i in a) o[i] = a[i] + (end[i] - a[i]) * k; stage.moveCam(); } for (const g of card.getAnimations()) { g.pause(); g.currentTime = t - t0; } veil.style.opacity = clamp(1 - (t - t0) / 1300, 0, 1); film = requestAnimationFrame(step); }; film = requestAnimationFrame(step);
  const stop = e => { e?.stopPropagation?.(); e?.preventDefault?.(); if (!film) return; cancelAnimationFrame(film); film = 0; veil.remove(); card.classList.add('off'); setTimeout(() => card.remove(), 700); document.body.classList.remove('film'); removeEventListener('keydown', stop, true); Object.assign(o, end); stage.moveCam(); if (lv >= 0) setLevel(lv, true); else drawFloors(); }; veil.addEventListener('click', stop); addEventListener('keydown', stop, true); endFilm = stop;
}
const SIGNS = { tavern: ['The Rusty Flagon', 'The Laughing Boar', 'The Copper Kettle', 'The Sleeping Giant'], smithy: ['The Old Forge', 'Hammer and Tongs'], library: ['The Quiet Shelves', 'The Lost Archive'], chapel: ['The Chapel of Dawn', 'The Silent Bell'], store: ['The Trading Post', 'The Full Larder'], hall: ['The Great Hall', 'The Hall of Oaths'], guard: ['The Watchtower', 'The North Gate'], bakery: ['The Warm Oven', 'The Golden Crust'], alchemist: ['The Green Flask', 'The Crooked Cauldron'], home: ['A Quiet Cottage', 'The House by the Lane'] };
function hourName() { const h = hourOf(w.env), t = h < 4.5 || h >= 21 ? 'Night' : h < 6 ? 'Before dawn' : h < 8 ? 'Dawn' : h < 11.5 ? 'Morning' : h < 13.5 ? 'Midday' : h < 17.5 ? 'Afternoon' : h < 21 ? 'Dusk' : 'Night', x = { rain: ', in the rain', storm: ', under a storm', snow: ', in the snow', fog: ', in thick fog' }[w.env.wx] || ''; return t + x; }
function titleSheet() {
  const o = stage.orbit, b = w.of('b').map(b => [Math.hypot(b.x - o.x, b.z - o.z), b]).sort((p, q) => p[0] - q[0])[0], l = b && b[0] < 7 && SIGNS[b[1].i], n = el('input', { id: 'tn', maxLength: 40, value: l ? l[strHash(b[1].id) % l.length >>> 0] : 'A New Chapter', autocomplete: 'off' }), s = el('input', { id: 'ts', maxLength: 60, value: hourName(), autocomplete: 'off' });
  sheet('Open a scene', el('p', { textContent: 'Everyone sees the title while the camera sweeps down to where you are looking now.' }), el('label', { htmlFor: 'tn', textContent: 'Title' }), n, el('label', { htmlFor: 'ts', textContent: 'Below it' }), s, el('p'), btn('Show everyone', () => { if (!clip(n.value, 40)) return n.focus(); const q = { t: 'title', n: clip(n.value, 40), s: clip(s.value, 60), x: r2(o.x), z: r2(o.z), a: r2(o.yaw), l: stage.view.cut ? stage.view.level : -1 }; net?.send(q); opening(q); }, 'btn go')); typeIn(n);
}
function openMenu() {
  const kids = [el('img', { className: 'logo', src: './logo.svg', alt: 'Wyrdwood' }), el('label', { htmlFor: 'nm', textContent: 'Your name' }), nameField(), ...langField()];
  const back = recent().filter(t => t.key !== table.key), loose = app.menu.flatMap(f => f() || []);
  if (!isGM || back.length) kids.push(el('div', { className: 'line back' }, isGM ? null : btn('Leave for my own table', () => { leave(); $('sheet').close(); }, 'btn'), ...back.slice(0, 3).map(t => btn(t.n ? `Back to the table of ${t.n}` : 'Back to the last table', () => { rejoin(t); $('sheet').close(); }, 'btn'))));
  const tick = (id, text, on, f) => { const i = el('input', { type: 'checkbox', id, checked: on, onchange: () => f(i.checked) }); return el('label', { htmlFor: id, className: 'check' }, i, text); };
  const vol = el('input', { type: 'range', id: 'vol', className: 'vol', min: 0, max: 100, value: Math.round(sound.vol * 100), 'aria-label': 'Volume', oninput: () => { sound.volume(vol.value / 100); store.set('vol', sound.vol || 0.8); store.set('quiet', !sound.vol); }, onchange: () => sound.play('dice', { v: 0.7 }) }), by = el('details', {}, el('summary', { textContent: 'Who recorded the sounds' }), el('div'));
  by.ontoggle = async () => { if (!by.open || by.lastChild.childNodes.length) return; try { const l = await (await fetch(import.meta.env.BASE_URL + 'sound/credits.json')).json(); by.lastChild.append(...l.map(c => el('p', { textContent: `${c.title}, ${c.author} (${c.licence})` }))); } catch { by.lastChild.textContent = tx('The list could not be loaded.'); } };
  const [nodes, refresh] = relayBox(), quick = el('div', { className: 'line quick' }, btn('Cinema view', () => { $('sheet').close(); cinema(); }, 'btn'), isGM ? btn('Title card', titleSheet, 'btn') : null), parts = new Map([['', []]]); let at = '';
  // Everything in sections that open one at a time: a heading starts one, and what comes before any heading stays on top.
  const all = [...loose, el('h3', { textContent: 'Sound and camera' }), el('label', { htmlFor: 'vol', textContent: 'Volume' }), vol, tick('music', 'Lute in the tavern', sound.music, v => { sound.music = v; store.set('music', v); }), tick('score', 'Music of the game master', store.get('score', true), v => { store.set('score', v); if (v) sound.wake(); app.tune.set(); }), ...loose.filter(n => n?.htmlFor === 'turnSound'), tick('action', 'Camera moves in on dice and attacks', stage.director.on, v => { stage.director.on = v; store.set('action', v); }), isGM ? tick('folk', 'Cats', !w.env.q, v => setSky({ q: v ? 0 : 1 })) : null, by, ...nodes].filter(Boolean);
  for (const n of all) { if (n.tagName === 'H3') { at = n.textContent; parts.set(at, []); } else if (n.htmlFor === 'turnSound' && at !== tx('Sound and camera')) continue; else if (n.matches?.('.keys,.install,.top')) parts.get('').push(n); else parts.get(at).push(n); }
  const top = parts.get(''); for (const n of top.filter(n => n.matches('.btn:not(.install)'))) quick.append(n); parts.delete(''); const ORDER = ['New scene', 'Scenes', 'Sound and camera', 'Picture quality', 'AI helper', 'Voices'].map(tx), rank = n => { const i = ORDER.indexOf(n); return i < 0 ? 99 : i; };
  const secs = [...parts].sort((a, b) => rank(a[0]) - rank(b[0])).map(([n, l]) => { const d = el('details', { className: 'sec', open: openSec === n, ontoggle: () => { if (d.open) { openSec = n; for (const o of d.parentElement?.querySelectorAll('.sec[open]') || []) if (o !== d) o.open = false; } else if (openSec === n) openSec = ''; } }, el('summary', {}, document.createTextNode(n)), ...l); return d; });
  kids.push(quick, ...top.filter(n => !quick.contains(n) && !n.matches('.keys')), ...secs, ...top.filter(n => n.matches('.keys'))); sheet('Settings', ...kids); refreshSheet = refresh;
}
let openSec = '';
function leave() { history.replaceState(null, '', location.pathname + location.search); relays = store.get('relays', DEFAULT_RELAYS); openTable(store.get('mine') || newTable()); }
function openPlayers() {
  if (!net) goLive(); const link = linkOf(), qr = el('div', { className: 'qr' }); import('qrcode-generator').then(({ default: code }) => { const q = code(0, 'M'); q.addData(link); q.make(); qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }, () => qr.remove());
  const st = el('p'), who = el('div', { className: 'seats' }), out = el('input', { readOnly: true, value: link, 'aria-label': 'Invite link', className: 'fill', onfocus: e => e.target.select() }), cp = btn('Copy', async () => { try { await navigator.clipboard.writeText(link); cp.textContent = tx('Copied'); } catch { out.focus(); out.select(); } }, 'btn go');
  sheet('Players', who, el('h3', { textContent: 'Invite' }), st, qr, el('div', { className: 'line' }, out, cp), navigator.share ? btn('Share link', () => navigator.share({ title: 'Wyrdwood', url: link }).catch(() => {}), 'btn') : null, ...app.invite.flatMap(f => f() || []));
  refreshSheet = () => { st.textContent = tx(!navigator.onLine ? 'You are offline. Inviting players needs an internet connection. You can keep building without one.' : net.up ? 'Scan or send the link. Anyone who has it can join, roll dice and cast spells.' + (isGM ? ' They only move the minis you give them.' : '') : 'No relay connected yet. If this stays, check the relay list in Settings. Embedded previews block relays, so players can only join from the hosted game.'); }; refreshSheet();
  // One row per player with every mini on the board: tap to hand it over, tap again to take it back.
  let was = ''; seats = () => {
    const minis = [...w.minis.values()], ids = [...new Set([...people.keys(), ...minis.map(m => m.o).filter(Boolean)])].filter(k => k !== me && k !== table.gm && !people.get(k)?.tv), sig = JSON.stringify([ids.map(k => [k, nameOf(k), people.has(k)]), minis.map(m => [m.id, m.n, m.k, m.c, m.o]), myName]); if (sig === was) return; was = sig;
    const at = Object.fromEntries([...who.querySelectorAll('.give')].map(e => [e.dataset.k, e.scrollLeft])), foc = document.activeElement?.dataset?.g;
    if (!isGM) { const plays = k => minis.filter(m => m.o === k).map(m => m.n).join(', ') || 'No mini yet', line = (n, t) => el('div', { className: 'seat' }, el('b', { textContent: n }), el('small', { textContent: t })); return who.replaceChildren(line((myName || 'Player') + ' (you)', plays(me)), line(people.get(table.gm)?.n || 'GM', 'Game master'), ...ids.map(k => line(nameOf(k), plays(k)))); }
    who.replaceChildren(...(ids.length ? [el('p', { textContent: minis.length ? 'Tap a mini to let that player control it. Tap again to take it back. The rest are yours alone.' : 'Add minis in Build, then hand them out here.' })] : [el('p', { textContent: 'Nobody has joined yet. Once they do, choose here which minis they control.' })]), ...ids.flatMap(k => {
      const n = nameOf(k), row = el('div', { className: 'give' }, ...minis.map(m => { const on = m.o === k, b = btn(`<span class="token" style="--c:${m.c}"><img alt="" draggable="false" src="${thumb(m.k)}"></span><b></b><small></small>`, () => assign(m, on ? '' : k), on ? 'on' : '', `${m.n} for ${n}`); b.setAttribute('aria-pressed', on); b.dataset.g = k + m.id; b.querySelector('b').textContent = tx(m.n); b.querySelector('small').textContent = tx(on ? '' : m.o && m.o !== me ? nameOf(m.o).replace('a player who is ', '') : ''); return b; })); row.dataset.k = k;
      return [el('div', { className: 'seat' }, el('b', { textContent: people.has(k) ? n : names[k] || 'A player' }), people.has(k) ? null : el('small', { textContent: 'Away' }), ...app.seat.map(f => f(k, n))), row];
    })); for (const e of who.querySelectorAll('.give')) e.scrollLeft = at[e.dataset.k] || 0; if (foc) [...who.querySelectorAll('button')].find(b => b.dataset.g === foc)?.focus({ preventScroll: true });
  }; seats();
}

// Touch ---------------------------------------------------------------------
const pts = new Map(); let act = null, pinch = null, cv = $('view');
const badge = (t, x, y) => { const b = $('badge'); b.hidden = !t; if (t) { b.textContent = tx(t); b.style.transform = `translate(${Math.min(innerWidth - 80, Math.max(4, x - 28))}px,${Math.max(4, y - 78)}px)`; } };
function standAt(px, py) { // whatever surface is visible under the finger
  const top = stage.view.cut ? stage.view.level : F; return stage.march(px, py, (x, y, z) => { if (x < 0.3 || z < 0.3 || x > W - 0.3 || z > W - 0.3) return null; const s = w.surface(x, z, top); return y <= s.y + 0.02 ? { x: r2(x), z: r2(z), f: s.f, b: s.b, deck: s.deck } : null; });
}
const groundAt = e => { const h = stage.hit(e.clientX, e.clientY, 0); return h && h.x > -4 && h.z > -4 && h.x < 36 && h.z < 36 ? h : null; };
cv.addEventListener('pointerdown', e => down(e));
function down(e, handle) {
  land();
  if (document.activeElement?.tagName === 'INPUT') document.activeElement.blur();
  cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pts.size === 2) { cancel(); startPinch(); return; } if (pts.size > 2) return;
  const base = { x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, touch: e.pointerType !== 'mouse' };
  if (e.button === 2 || e.button === 1) { act = { ...base, k: e.button === 2 ? 'orbit' : 'pan' }; return; }
  if (handle === 'face') { const m = w.minis.get(selected); act = m ? { ...base, k: 'face', id: m.id, was: m.a, fine: true } : null; return; }
  if (handle) { act = { ...base, k: 'pull', h: handle, b: w.o.get(picked), fine: true, off: 0 }; return; }
  if (mode === 'build') { act = { ...base, ...startBuild(e) }; return; }
  if (playTool === 'fog') { act = { ...base, k: 'fog' }; return; }
  if (app.holding) { act = { ...base, k: 'hold' }; return; }
  if (toolNow()?.down) { act = { ...base, k: 'tool', tool: toolNow() }; if (act.tool.down(e, act) === false) act = { ...base, k: 'pan' }; return; }
  if (playTool === 'spell') { const s = standAt(e.clientX, e.clientY); if (!s) { act = { ...base, k: 'pan' }; return; } const hit = [...w.fx.values()].filter(q => q.f === s.f && within(q, s.x, s.z, 0.1)).sort((a, b) => a.r - b.r)[0]; act = { ...base, k: 'cast', s, hit, old: hit && (hit.id === fxPick || Math.hypot(hit.x - s.x, hit.z - s.z) < 0.45) ? hit : null }; return; }
  const id = stage.pickMini(e.clientX, e.clientY); act = id ? { ...base, k: 'mini', id } : { ...base, k: 'pan', tap: true };
}
cv.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') cv.style.cursor = aim ? 'crosshair' : mode === 'play' && playTool ? playTool === 'mini' ? 'grab' : 'crosshair' : mode === 'build' && tool !== 'sel' ? 'crosshair' : stage.pickMini(e.clientX, e.clientY) ? 'pointer' : 'grab'; return; } pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch) return movePinch(); if (!act) return;
  const far = Math.hypot(e.clientX - act.x0, e.clientY - act.y0) > (act.fine ? 2 : 7); if (far) { act.moved = true; if (act.touch === false && act.k === 'pan') cv.style.cursor = 'grabbing'; document.body.classList.toggle('pulling', act.k === 'pull'); }
  if (act.k === 'mini' && act.moved && !aim && !can(w.minis.get(act.id))) act.k = 'pan'; // a drag across somebody else's mini moves the board
  if (act.k === 'orbit') { stage.orbit.yaw -= (e.clientX - act.lx) * 0.006; stage.orbit.tilt = Math.min(0.6, Math.max(-0.5, stage.orbit.tilt + (e.clientY - act.ly) * 0.004)); stage.moveCam(); }
  if (act.k === 'pan' && act.moved) { const o = stage.orbit, was = [o.x, o.z, o.yaw], T = e.timeStamp; panBy(act.lx, act.ly, e.clientX, e.clientY); const dt = Math.max(4, T - (act.t ?? T - 16)) / 1000, k = Math.min(1, dt / 0.05), v = act.v ||= [0, 0, 0]; act.t = T; [o.x - was[0], o.z - was[1], o.yaw - was[2]].forEach((d, i) => { v[i] += (d / dt - v[i]) * k; }); }
  if (WORK[act.k] && act.moved) work(e);
  if (act.k === 'tool') act.tool.move?.(e, act);
  if (act.k === 'face' && act.moved) faceMini(e); if (act.k === 'mini' && act.moved && !aim) dragMini(e); if (act.k === 'cast' && act.moved) castDrag(e);
  act.lx = e.clientX; act.ly = e.clientY;
});
const up = e => {
  if (!pts.delete(e.pointerId)) return; document.body.classList.remove('pulling'); if (pinch) { pinch = null; act = null; return; } if (!act) return; const a = act;
  if (e.type === 'pointercancel') { cancel(); return; }
  stage.live = null; if (WORK[a.k]) { if (a.moved || a.k === 'fog' || (a.k === 'trees' && !a.hit) || a.k === 'erase') { work(e); stage.live = null; } else tapBuild(a, e); if (a.start) { finish(a); if (a.changed && !a.none) { if (a.k !== 'fog') { if (a.fit) refitLive(a, true); tidy(a.start[0], a.fit || a.own ? a.b.id : null); } stage.rebuild(); stage.syncMinis(); sceneChanged(); } else undo.pop(); } drawStrip(); }
  if (a.k === 'pan' && a.v && !calm.matches && e.timeStamp - a.t < 60) { const [x, z, yaw] = a.v, top = 1.6 * stage.orbit.dist, k = Math.min(1, top / (Math.hypot(x, z) || 1)); if (Math.hypot(x, z) > 1.2 || Math.abs(yaw) > 0.5) stage.glide = { x: x * k, z: z * k, yaw: clamp(yaw, -3, 3) }; }
  if (a.k === 'tool') a.tool.up?.(e, a);
  if (a.k === 'face') { const m = w.minis.get(a.id); if (m) { if (!a.moved) m.a = r3(deg(facing(m) + Math.PI / 4)); miniChanged(m); } }
  if (a.k === 'hold') { if (!a.moved) app.placeAt(e.clientX, e.clientY); }
  if (a.k === 'cast') castEnd(a); if (a.k === 'mini') a.from ? dropHeld() : a.moved ? 0 : aim && a.id !== selected ? app.aimAt(selected, a.id) : select(a.id === selected ? null : a.id); if (a.k === 'pan' && !a.moved) { if (mode === 'build' && a.build) { tapBuild(a, e); drawStrip(); } else if (a.tap) tapPlay(e); }
  act = null; if (a.k !== 'pan' || a.moved) badge(); stage.cursor.visible = false; stage.dirty = true;
};
function tapPlay(e) { // the world answers a tap: doors swing, lamps go out, the picked mini walks over
  if (aim) { aim = false; app.smash(selected, e.clientX, e.clientY); return drawStrip(); } if (skyOpen) { skyOpen = false; drawTop(); drawStrip(); return; }
  if (stage.folk.touch(e.clientX, e.clientY)) return; const s = stage.pickSwitch(e.clientX, e.clientY); if (s) return toggle(s); const m = w.minis.get(selected); if (!m) return; if (!can(m)) return select(null); if (app.touchThing(m, e.clientX, e.clientY)) return; let c = standAt(e.clientX, e.clientY); if (c?.b && !c.deck && !stage.view.cut) { setLevel(m.f, true); c = standAt(e.clientX, e.clientY); } if (!c) return;
  badge(`${Math.round(5 * Math.hypot(c.x - m.x, c.z - m.z))} ft`, e.clientX, e.clientY); clearTimeout(tapT); tapT = setTimeout(() => act || badge(), 1100); walk(m, c);
}
function walk(m, c) { const go = route(w, m, c), [p, q] = go.slice(-2), far = Math.hypot(c.x - m.x, c.z - m.z) > 0.35; Object.assign(m, { x: c.x, z: c.z, f: c.f, ...(far ? { a: r3(Math.atan2(q[0] - p[0], q[1] - p[1])) } : {}) }); miniChanged(m); }
function back() { // Escape: closes or lets go of one thing at a time
  if (skyOpen) { skyOpen = false; drawTop(); } else if (stage.hero) return heroOff(), true; else if (app.holding) app.holding = null; else if (app.duel) app.duel = null; else if (aim || basing) aim = basing = false; else if (mode === 'build' && picked) { if (doors || rooms) doors = rooms = false; else choose(null); } else if (selected) select(null); else if (Object.keys(pool).length) { pool = {}; mod = 0; drawDock(); } else if (fxPick) { fxPick = stage.spells.picked = null; stage.spells.sync(); } else if (playTool) { pickTool(null); return true; } else return false;
  drawStrip(); return true;
}
let tapT;
// Spell areas: tap for the usual size, or drag out from the centre; drag a picked one to move it.
const tint = k => COLORS[parseInt(k.slice(0, 6), 16) % COLORS.length], mine = () => tint(me);
// Who stands in the picked or drafted area. Players are not told about minis the fog hides.
const hitBy = e => [...w.minis.values()].filter(m => w.surface(m.x, m.z, m.f).f === e.f && within(e, m.x, m.z) && (isGM || !w.hidden(m, me)));
function showHits() { const e = stage.spells.draft || (act?.old && act.draft) || w.fx.get(fxPick), q = document.querySelector('#strip .hits'), l = e && playTool === 'spell' ? hitBy(e) : []; app.hit = new Set(l.map(m => m.id)); if (playTool === 'spell') for (const [id, r] of stage.minis) r.ring.visible = app.hit.has(id); if (!q) return; q.hidden = !e; const s = l.length ? `Hits ${l.length}: ${l.slice(0, 8).map(m => m.n).join(', ')}${l.length > 8 ? ' and more' : ''}` : 'Hits nobody'; if (q.textContent !== s) q.textContent = tx(s); }
function castDrag(e) {
  const a = act, s = standAt(e.clientX, e.clientY); if (!s) return; if (a.old) { a.draft = { ...a.old, x: r2(a.old.x + s.x - a.s.x), z: r2(a.old.z + s.z - a.s.z), f: s.f }; w.fx.set(a.old.id, a.draft); stage.spells.sync(); showHits(); return; }
  const r = clamp(Math.round(Math.hypot(s.x - a.s.x, s.z - a.s.z) * (spell.s === 3 ? 2 : 1)), 1, spell.s === 2 ? 20 : 12); a.draft = { id: '~', k: spell.k, s: spell.s, x: a.s.x, z: a.s.z, f: a.s.f, r: r2(r), a: r2(Math.atan2(s.x - a.s.x, s.z - a.s.z)), c: mine(), t: 0 }; stage.spells.draft = a.draft; stage.spells.sync(); stage.syncMinis(); badge(`${r * 5} ft`, e.clientX, e.clientY); showHits();
}
function castEnd(a) {
  stage.spells.draft = null; if (a.old && a.draft) { w.fx.set(a.old.id, a.old); putFx(a.draft); }
  else if (!a.moved && a.hit) fxPick = a.hit.id === fxPick ? null : a.hit.id; else if (!a.moved && fxPick) fxPick = null;
  else { const e = { ...(a.draft || { k: spell.k, s: spell.s, x: a.s.x, z: a.s.z, f: a.s.f, r: spell.ft[spell.s] / 5, a: r2(stage.orbit.yaw + Math.PI), c: mine() }), id: uid() }; if (spell.once) app.burst(e); else putFx(e); }
  stage.spells.picked = fxPick; stage.spells.sync(); stage.syncMinis(); drawStrip();
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); const k = Math.exp(clamp(e.deltaY, -240, 240) * 0.0012), to = (stage.zoomTo || stage.orbit.dist) * k; land(); if (calm.matches || stage.hero || to < 4.6) zoomBy(k); else { stage.zoomTo = Math.min(58, to); stage.dirty = true; } }, { passive: false });
addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName) || $('sheet').open) return; if ((e.ctrlKey || e.metaKey) && e.key === 'z' && isGM) { e.preventDefault(); doUndo(); } if (e.ctrlKey || e.metaKey || e.altKey) return; const R = e.key === 'r' && store.get('keys', true); if (R && can(w.minis.get(selected)) && !act) { const m = w.minis.get(selected); m.a = r3(deg(facing(m) + Math.PI / 4)); return miniChanged(m); } if (mode === 'build' && picked) { if (e.key === 'Delete' || e.key === 'Backspace') return remove(); const o = w.o.get(picked); if (R && (o.k === 'p' || o.k === 'b')) return edit({ ...o, a: r3(o.a + Math.PI / (o.k === 'p' ? 4 : 12)) }); } });
function cancel() { // a second finger means "move the camera", so take back what the first one did
  stage.live = null; if (!act) return; if (act.start) { restore(act.start); undo.pop(); if (act.k === 'new' || act.k === 'line' || act.k === 'trees') choose(null); stage.rebuild(); }
  if (act.k === 'tool') act.tool.cancel?.(act);
  if (act.k === 'cast') { if (act.old && act.draft) w.fx.set(act.old.id, act.old); stage.spells.draft = null; stage.spells.sync(); stage.syncMinis(); }
  if (act.k === 'face') { const m = w.minis.get(act.id); if (m) { m.a = act.was; stage.syncMinis(); } }
  if (act.k === 'mini' && act.from) { const m = w.minis.get(act.id); if (m) Object.assign(m, act.from); stage.held = null; stage.syncMinis(); } act = null; badge(); stage.cursor.visible = false;
}
// Hero view: zoom in as far as it goes on your own mini and you stand behind it; zoom out and you are back above the board.
const heroPick = () => { const o = stage.orbit, s = w.minis.get(selected), ok = m => m && stage.minis.get(m.id)?.root.visible && Math.hypot(m.x - o.x, m.z - o.z) < 3; if (mode !== 'play' || film || playTool || app.duel) return null; if (ok(s) && can(s)) return s; return isGM ? null : [...w.minis.values()].filter(m => m.o === me && ok(m)).sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z))[0]; };
function heroOn(m = heroPick()) { if (!m || stage.hero) return false; land(); if (selected !== m.id) select(m.id); const s = w.surface(m.x, m.z, m.f); setLevel(s.b && !s.deck ? m.f : 0, !!s.b && !s.deck); stage.orbit.tilt = 0; stage.orbit.dist = 5; stage.behold(m.id); document.body.classList.add('behind'); if (!store.get('tipHero')) { store.set('tipHero', 1); toast('You are behind your mini. Drag to look around, tap to walk, zoom out to leave.', 6000); } return true; }
function heroOff() { if (!stage.hero) return; stage.behold(null); stage.orbit.dist = 8; stage.orbit.tilt = 0; document.body.classList.remove('behind'); stage.moveCam(); }
stage.onHero = () => { document.body.classList.remove('behind'); };
function zoomBy(k) { // k below 1 goes closer; true when that changed the view
  const o = stage.orbit; if (stage.hero) { zoomBy.sum = (zoomBy.sum || 1) * k; if (zoomBy.sum > 1.22) { zoomBy.sum = 1; heroOff(); return true; } if (zoomBy.sum < 0.9) zoomBy.sum = 0.9; return true; }
  zoomBy.sum = 1; const want = o.dist * k; o.dist = want; if (k < 1 && want < 4.3 && heroOn()) return true; stage.moveCam(); return false;
}
app.on('frame', () => { const m = stage.hero && w.minis.get(stage.hero); if (!m) return; if (mode !== 'play' || selected !== m.id) return heroOff(); const e = stage.minis.get(m.id), p = e?.root.position; if (!p) return; const f = e.walk?.f ?? m.f, s = w.surface(p.x, p.z, f), inn = !!s.b && !s.deck, lv = inn ? s.f : 0; if (stage.view.cut !== inn || stage.view.level !== lv) setLevel(lv, inn); });
function panBy(x0, y0, x1, y1) { if (stage.hero) { stage.orbit.yaw -= (x1 - x0) * 0.0065; stage.orbit.tilt = clamp(stage.orbit.tilt + (y1 - y0) * 0.004, -0.32, 0.5); return stage.moveCam(); } const y = stage.view.level * H * 0.8, a = stage.hit(x0, y0, y), b = stage.hit(x1, y1, y); if (a && b) { const d = Math.hypot(a.x - b.x, a.z - b.z), k = d > 6 ? 6 / d : 1; stage.orbit.x += (a.x - b.x) * k; stage.orbit.z += (a.z - b.z) * k; stage.moveCam(); } }
function pinchNow() { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; }
const ys = () => [...pts.values()].map(p => p.y); function startPinch() { pinch = pinchNow(); pinch.ys = ys(); }
function movePinch() { // two fingers sliding up or down side by side tilt the camera; anything else zooms, turns and moves
  if (pts.size < 2) return; const n = pinchNow(); if (!pinch.how) { const [a, b] = ys().map((y, i) => y - pinch.ys[i]), spread = Math.abs(n.d - pinch.d), dx = Math.abs(n.x - pinch.x), turn = Math.abs(Math.sin(n.a - pinch.a)) * pinch.d; if (Math.max(Math.abs(a), Math.abs(b), spread, dx, turn) < 10) return; if (a * b > 0 && Math.min(Math.abs(a), Math.abs(b)) < 6 && Math.max(spread, dx, turn) < 10) return; pinch.how = a * b > 0 && Math.min(Math.abs(a), Math.abs(b)) >= 6 && Math.max(spread, dx, turn) < Math.abs(a + b) * 0.3 ? 'tilt' : 'free'; }
  if (pinch.how === 'tilt') { stage.orbit.tilt = clamp(stage.orbit.tilt + (n.y - pinch.y) * 0.004, -0.5, 0.6); stage.moveCam(); pinch = { ...n, how: 'tilt' }; return; } let da = n.a - pinch.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; if (zoomBy(pinch.d / Math.max(20, n.d))) { pinch = { ...n, how: 'free' }; return; } stage.orbit.yaw += da; stage.moveCam(); panBy(pinch.x, pinch.y, n.x, n.y); pinch = { ...n, how: 'free' }; }

// Free-form building ----------------------------------------------------------
// A tap picks whatever is there. A drag moves the thing already picked, or draws with
// the current tool, or (with Select) moves the camera.
function startBuild(e) {
  const x = e.clientX, y = e.clientY; if (tool === 'mini') { const id = stage.pickMini(x, y); return id ? { k: 'mini', id } : { k: 'pan', tap: true }; } const g = groundAt(e); if (tool === 'wall' && !(doors && picked)) { const s = indoors(x, y); if (s) return { k: 'wall', ...s }; const h = stage.pick(x, y), o = h?.o; return !g ? { k: 'pan', build: true, hit: h } : o?.k === 'fence' && o.id === picked ? bendAt(o, h, g, e) : { k: 'line', p: [], hit: h }; } if (doors && picked) return { k: 'open', hit: stage.pickBuilding(x, y), build: true };
  const hit = stage.pick(x, y, tool === 'prop' ? (picked ? null : ['p', 'b']) : null), o = hit?.o; if (tool === 'erase') return g ? { k: 'erase', hit } : { k: 'pan' };
  if (o && o.id === picked && (o.k !== 't' || hit.i === pi)) { if (o.k === 'b') return { k: 'move', b: o, hit, g: stage.hit(x, y, hit.hit.y), y: hit.hit.y, own: contents(o) }; if (o.k === 'p') return { k: 'prop', p: o, hit, off: grab(o, e) }; if (o.k === 't') return { k: 'tree', b: o, hit, g }; return bendAt(o, hit, g, e); }
  if (o?.k === 'p' && (tool === 'sel' || tool === 'prop')) return { k: 'prop', p: o, hit, off: grab(o, e) };
  const pan = { k: 'pan', hit, build: true, g }; if (tool === 'sel' || !g) return pan; if (tool === 'prop') return { k: 'prop', p: null, hit };
  return tool === 'room' ? { k: 'new', g, hit } : tool === 'trees' ? { k: 'trees', hit } : { k: 'line', p: [], hit };
}
const bendAt = (o, hit, g, e) => { const q = o.k === 'fence' && stage.onFence(o, e.clientX, e.clientY); return { k: 'bend', b: o, hit, g: q || g, y: q ? q.y : 0 }; };
const grab = (p, e) => { const q = stage.project({ x: p.x, y: w.surface(p.x, p.z, p.f).y, z: p.z }); return [q.x - e.clientX, q.y - e.clientY]; };
const deg = a => Math.atan2(Math.sin(a), Math.cos(a));
// Buildings turn freely, but settle when almost in line with a neighbour.
const settle = (b, a) => { for (const o of w.of('b')) if (o.id !== b.id && !o.rd && Math.hypot(o.x - b.x, o.z - b.z) < 9) { const q = Math.PI / 2, d = (((a - o.a) % q) + q * 1.5) % q - q / 2; if (Math.abs(d) < 0.07) return a - d; } return a; };
function resize(b0, side, delta) { // the opposite wall stays put, and so do its stones
  const wide = side % 2 === 1, size = wide ? b0.w : b0.d, n = clamp(size + delta, 1.3, 14), dd = n - size, a = b0.a + side * Math.PI / 2, sg = side < 2 ? 1 : -1;
  return { ...b0, [wide ? 'w' : 'd']: r3(n), x: r3(b0.x + Math.sin(a) * dd / 2), z: r3(b0.z + Math.cos(a) * dd / 2), [wide ? 'ox' : 'oz']: r3(b0[wide ? 'ox' : 'oz'] + sg * dd / 2) };
}
const WORK = {
  new(a, e) {
    const g = stage.hit(e.clientX, e.clientY, 0); if (!g) return; a.id ||= uid(); if (a.a === undefined) { a.a = r3(deg(stage.orbit.yaw)); a.a = r3(settle({ id: a.id, x: a.g.x, z: a.g.z }, a.a)); }
    const [u, v] = toLocal({ x: a.g.x, z: a.g.z, a: a.a }, g.x, g.z), W1 = round ? Math.max(1.6, Math.hypot(u, v)) : clamp(Math.abs(u), 1.3, 14), D1 = round ? W1 : clamp(Math.abs(v), 1.3, 14), [x, z] = toWorld({ x: a.g.x, z: a.g.z, a: a.a }, (u < 0 ? -1 : 1) * W1 / 2, (v < 0 ? -1 : 1) * D1 / 2);
    w.put({ ...building(x, z, a.a, Math.min(W1, 14), Math.min(D1, 14), style === 3 ? 1.8 : 1.6, style, { rd: round, ...(round && style < 3 ? { rf: 'hip' } : {}) }), id: a.id, ox: r3((u < 0 ? -1 : 1) * W1 / 2), oz: r3((v < 0 ? -1 : 1) * D1 / 2) }); picked = a.id; size(w.o.get(a.id), e); return true;
  },
  move(a, e) { const g = stage.hit(e.clientX, e.clientY, a.y); if (!g) return; picked = a.b.id; const c = v => clamp(r3(v), -2, W + 2); const n = { ...a.b, x: c(a.b.x + g.x - a.g.x), z: c(a.b.z + g.z - a.g.z) }; w.put(n); carry(a, n); return true; },
  tree(a, e) { const g = stage.hit(e.clientX, e.clientY, 0); if (!g) return; const p = a.b.p.slice(); p[pi] = r2(clamp(p[pi] + g.x - a.g.x, 0, W)); p[pi + 1] = r2(clamp(p[pi + 1] + g.z - a.g.z, 0, W)); w.put({ ...a.b, p }); return true; },
  bend(a, e) { // grabbing a line anywhere adds a point there and pulls it along
    const g = stage.hit(e.clientX, e.clientY, a.y || 0); if (!g) return; if (a.j === undefined) { const p = a.b.p.slice(); let bd = 0.45, j = -1; for (let i = 0; i < p.length; i += 2) { const d = Math.hypot(p[i] - a.g.x, p[i + 1] - a.g.z); if (d < bd) { bd = d; j = i; } } if (j < 0) { bd = 1e9; for (let i = 0; i < p.length - 2; i += 2) { const vx = p[i + 2] - p[i], vz = p[i + 3] - p[i + 1], t = clamp(((a.g.x - p[i]) * vx + (a.g.z - p[i + 1]) * vz) / (vx * vx + vz * vz || 1), 0, 1), d = Math.hypot(p[i] + vx * t - a.g.x, p[i + 1] + vz * t - a.g.z); if (d < bd) { bd = d; j = i + 2; } } p.splice(j, 0, r2(a.g.x), r2(a.g.z)); a.b = { ...a.b, p: p.slice() }; } a.j = j; }
    return moveNode(a, a.b.p[a.j] + g.x - a.g.x, a.b.p[a.j + 1] + g.z - a.g.z, e);
  },
  pull(a, e) {
    const b = a.b, h = a.h; if (h[0] === 'p') { const g = stage.hit(e.clientX, e.clientY, 0), j = +h.slice(1) * 2; if (!g) return; a.j = j; return moveNode(a, g.x, g.z, e); }
    if (h === 'all') { a.g ||= stage.hit(a.x0, a.y0, 0); const g = stage.hit(e.clientX, e.clientY, 0); if (!g || !a.g) return; w.put({ ...b, p: b.p.map((v, i) => r2(v + (i % 2 ? g.z - a.g.z : g.x - a.g.x))) }); return true; }
    if (b.k === 'fence') { const [x, z] = gripSpot(b), y0 = fenceH(b), q = stage.project({ x, y: y0, z }), t = stage.project({ x, y: y0 + 1, z }), n = r2(clamp(y0 + (a.y0 - e.clientY) / Math.max(12, q.y - t.y), 0.35, FENCE_MAX[b.st])); w.put({ ...b, h: n }); badge(`${Math.round(n * 5 * 2) / 2} ft`, e.clientX, e.clientY); return true; }
    if (b.k === 't') { const p = b.p.slice(), q = stage.project({ x: p[pi], y: 0, z: p[pi + 1] }), t = stage.project({ x: p[pi], y: 1, z: p[pi + 1] }); p[pi + 2] = r2(clamp(p[pi + 2] + (a.y0 - e.clientY) / Math.max(12, q.y - t.y) / 1.9, 0.4, 1.8)); w.put({ ...b, p }); return true; }
    if (b.k === 'p') { const y = w.surface(b.x, b.z, b.f).y; a.g ||= stage.hit(a.x0, a.y0, y); const g = stage.hit(e.clientX, e.clientY, y); if (!g || !a.g) return; let n = b.a + deg(Math.atan2(g.x - b.x, g.z - b.z) - Math.atan2(a.g.x - b.x, a.g.z - b.z)); const q = w.surface(b.x, b.z, b.f).b, k = q ? Math.round((n - q.a) / (Math.PI / 4)) * Math.PI / 4 + q.a : n; if (Math.abs(k - n) < 0.1) n = k; w.put({ ...b, a: r3(n) }); return true; }
    if (h === 'up' || h === 'roof') { const y0 = b.h, p = stage.project({ x: b.x, y: y0, z: b.z }), q = stage.project({ x: b.x, y: y0 + 1, z: b.z }), d = (a.y0 - e.clientY) / Math.max(8, p.y - q.y); if (h === 'up') { w.put({ ...b, h: r3(clamp(b.h + d, 1.15, F * H + 0.4)) }); a.fit = true; } else w.put({ ...b, p: r3(clamp((roofRise(b) + d) / (roofRise(b) / b.p), 0.45, 2.2)) }); const n = w.o.get(b.id); badge(h === 'up' ? `${Math.round(n.h / H * 10)} ft` : `${Math.round(Math.atan(n.p) * 57.3)}°`, e.clientX, e.clientY); return true; }
    const y = GROUND; a.g ||= stage.hit(a.x0, a.y0, y); const g = stage.hit(e.clientX, e.clientY, y); if (!g || !a.g) return;
    if (h === 'turn') { const n = b.a + deg(Math.atan2(g.x - b.x, g.z - b.z) - Math.atan2(a.g.x - b.x, a.g.z - b.z)); a.own ||= contents(b); { const q = { ...b, a: r3(settle(b, n)) }; w.put(q); carry(a, q); } badge(`${Math.round(((w.o.get(b.id).a * 57.3) % 360 + 360) % 360)}°`, e.clientX, e.clientY); return true; }
    const s = +h, A = b.a + s * Math.PI / 2, d = (g.x - a.g.x) * Math.sin(A) + (g.z - a.g.z) * Math.cos(A); if (b.rd) { const n = r3(clamp(b.w + 2 * d, 1.5, 9)); w.put({ ...b, w: n, d: n }); } else w.put(resize(b, s, d)); a.fit = true; size(w.o.get(b.id), e); return true;
  },
  line(a, e) { // the Walls tool draws garden walls out here
    const wl = tool === 'wall', T = wl ? 'fence' : tool, T0 = wl ? 0 : opt[T], g = groundAt(e); if (!g) return; const p = a.p, x = r2(g.x), z = r2(g.z), n = p.length; if (!n) { const f = stage.hit(a.x0, a.y0, 0); a.w = WIDTH[T][T0]; a.st = T === 'water' ? 0 : T0; for (const o of w.of(T)) { if (ringed(o.p) || wl && o.st) continue; const l = o.p.length, ends = [Math.hypot(o.p[0] - f.x, o.p[1] - f.z), Math.hypot(o.p[l - 2] - f.x, o.p[l - 1] - f.z)]; if (Math.min(...ends) < Math.max(0.55, o.w * 0.6)) { const q = []; for (let i = 0; i < l; i += 2) q.push([o.p[i], o.p[i + 1]]); if (ends[0] < ends[1]) q.reverse(); p.push(...q.flat()); Object.assign(a, { id: o.id, w: o.w, st: o.st, h: o.h, ext: true }); break; } } if (!a.id) { p.push(r2(f.x), r2(f.z)); a.id = uid(); } } if (Math.hypot(p[p.length - 2] - x, p[p.length - 1] - z) < 0.3) { if (n) return; if (tool !== 'water') return; p.push(x + 0.3, z); } else p.push(x, z);
    w.put({ id: a.id, k: T, p: p.slice(), w: a.w, st: a.st, ...(a.h ? { h: a.h } : {}) }); return true;
  },
  trees(a, e) { const g = groundAt(e); if (!g) return; a.id ||= uid(); a.p ||= []; let any = false; for (let i = 0; i < 5; i++) { const q = Math.random() * 6.28, d = Math.sqrt(Math.random()) * 1.1, x = r2(g.x + Math.sin(q) * d), z = r2(g.z + Math.cos(q) * d); let ok = true; for (const t of [a, ...w.of('t')]) for (let j = 0; j < t.p.length && ok; j += 4) if (Math.hypot(t.p[j] - x, t.p[j + 1] - z) < 0.85) ok = false; if (ok) { a.p.push(x, z, r2(0.7 + Math.random() * 0.65), opt.trees ? opt.trees - 1 : +(Math.sin(x * 0.3 + z * 0.2) > 0.15)); any = true; } } ring(g, 1.1); if (any) w.put({ id: a.id, k: 't', p: a.p.slice() }); return any; },
  prop(a, e) {
    const o = a.off || [0, a.touch && a.moved ? -30 : 0], s = standAt(e.clientX + o[0], e.clientY + o[1]); if (!s || (s.b && !stage.view.cut && !s.deck)) return; a.p ||= { id: uid(), k: 'p', a: r3(stage.orbit.yaw), t: opt.prop };
    w.put({ ...a.p, ...snug(a.p, s) }); choose(a.p.id); return true;
  },
  erase(a, e) {
    const g = groundAt(e); if (!g) return; ring(g, 0.55); let any = false; const near = (x, z, q = 0.55) => Math.hypot(x - g.x, z - g.z) < q;
    if (stage.view.cut) { const r = wallAt(e.clientX, e.clientY, true); if (r?.q) { w.put({ ...r.b, iw: r.b.iw.filter((_, i) => i !== r.q.i) }); a.wall = true; return true; } if (a.wall) return any; }
    if (!a.moved && a.hit && !WIDE[a.hit.o.k] && a.hit.o.k !== 'fence') { drop(a.hit.o, a.hit.i); return true; }
    const p = stage.pick(e.clientX, e.clientY, ['p']); if (p) { w.del(p.id); return true; }
    for (const o of [...w.o.values()]) {
      if (o.k === 't') { const l = []; for (let i = 0; i < o.p.length; i += 4) if (!near(o.p[i], o.p[i + 1])) l.push(...o.p.slice(i, i + 4)); if (l.length !== o.p.length) { any = true; l.length ? w.put({ ...o, p: l }) : w.del(o.id); } }
      else if (o.k === 'path' || o.k === 'water' || o.k === 'fence') { const q = o.w / 2 + 0.3; if (cutLine(o, (x, z) => near(x, z, q))) any = true; }
    } if (app.rubOut(g.x, g.z, 0.3)) any = true; return any;
  },
  fog(a, e) {
    const s = standAt(e.clientX, e.clientY); if (!s) return; ring(s, 1.2); let any = false; const v = +fogHide, b = s.b, put = i => { if (i >= 0 && w.fog[i] !== v) { w.fog[i] = v; any = true; } }, R = b ? (b.w + b.d) / 2 + 1 : 1.2, q = W / FOG, c = b || s;
    for (let z = c.z - R; z <= c.z + R; z += q) for (let x = c.x - R; x <= c.x + R; x += q) if (b ? inside(b, x, z, 0.55) : Math.hypot(x - c.x, z - c.z) < R) put(w.fogI(x, z)); if (any) stage.syncMinis(); return any;
  },
  wall(a, e) {
    const y = a.f * H + FY, g = stage.hit(e.clientX, e.clientY, y); if (!g) return;
    if (!a.f && !inside(a.b, a.g.x, a.g.z, -0.35) && !inside(a.b, g.x, g.z, 0.35)) { w.put(a.b); Object.assign(a, { k: 'line', p: [], hit: null, id: null, b: null, none: false }); return WORK.line(a, e); } // pulled away from the house: a garden wall
    const old = (a.b.iw || []).length, P = p => [r3(p[0] + a.b.ox), r3(p[1] + a.b.oz), p[2]]; a.A ||= wallEnd(a.b, a.f, toLocal(a.b, a.g.x, a.g.z)); const B = wallEnd(a.b, a.f, toLocal(a.b, g.x, g.z), a.A), n = { ...a.b, iw: [...(a.b.iw || []), { f: a.f, a: P(a.A), b: P(B), d: [] }] };
    a.id = a.b.id; const q = old < 40 && innerWalls(n).find(q => q.i === old); a.none = !q; if (old >= 40) toast('This house has all the walls it can hold.'); if (!q && w.o.get(a.id) === a.b) return; w.put(q ? n : a.b); if (q) badge(`${Math.round(q.L * 5)} ft`, e.clientX, e.clientY); else badge(); return true;
  },
  open() {},
};
// While a wall is pulled the furniture is refitted from where it stood at the start, so pulling
// back puts everything back. It runs once per drawn frame, and only if the inside is showing.
function refitLive(a, last) { if (!last && !stage.view.cut) return; const n = w.o.get(a.b.id); if (!n || n === a.fitAt && !last) return; a.fitAt = n; if (w.stale) w.derive(); const s = a.start[0], P = [...s.values()]; a.own ||= contents(a.b, P.filter(o => o.k === 'p'), P.filter(o => o.k === 'b')); w.furniture(refit(w, a.b, n, a.own)); }
stage.before = () => { if (act?.fit) refitLive(act); };
function carry(a, n) { const b = a.b, t = n.a - b.a, c = Math.cos(t), s = Math.sin(t); for (const p of a.own || []) { const x = p.x - b.x, z = p.z - b.z; w.put({ ...p, x: r3(n.x + x * c + z * s), z: r3(n.z - x * s + z * c), a: r3(p.a + t) }); } }
// Furniture lines up with its own kind, or stands flat against the nearest wall.
const DEEP = { ...Object.fromEntries(Object.entries(SIZE).filter(([k]) => !['table', 'rug', 'anvil', 'dummy'].includes(k)).map(([k, v]) => [k, v[1] + 0.01])), stall: 0.56, garden: 0.2, trough: 0.22 }, OUT = ['lamp', 'barrels', 'crates', 'garden', 'stall', 'chest', 'bench', 'woodpile', 'trough', 'hay', 'plant', 'banner', 'statue', 'weapons', 'armour', 'art', 'keg', 'sacks', 'shields', 'tools', 'forge', 'oven', 'target', 'grindstone', 'stool', 'herbs', 'antlers', 'darts', 'brazier'];
function snug(p, s) {
  const L = slotOf(p.t); if (L) for (const q of w.of('p')) if (q.t === p.t && q.id !== p.id && w.surface(q.x, q.z, q.f).f === s.f) for (const d of [-L, L]) { const [x, z] = toWorld(q, d, 0); if (Math.hypot(x - s.x, z - s.z) < 0.34) return { x: r3(x), z: r3(z), f: s.f, a: q.a }; }
  let best = null, bd = 1; const deep = DEEP[p.t]; for (const b of s.b ? [s.b] : OUT.includes(p.t) ? w.of('b') : []) { const th = thick(b.st) / 2; for (const e of s.b && !s.deck ? [...edges(b), ...faces(b, s.f, th)] : edges(b)) { const nx = Math.sin(e.a), nz = Math.cos(e.a), u = (s.x - e.x) * nz - (s.z - e.z) * nx, d = ((s.x - e.x) * nx + (s.z - e.z) * nz) * (s.b ? -1 : 1); if (Math.abs(u) > e.L / 2 || d < (e.inner ? e.m : -0.3) || d > bd) continue; bd = d; best = { nx, nz, d, th, a: s.b ? e.a : e.a + Math.PI, k: s.b ? 1 : -1 }; } }
  if (!best) return { x: s.x, z: s.z, f: s.f, a: s.b && !s.b.rd && !w.o.has(p.id) ? s.b.a : p.a }; const go = deep && best.d < deep + best.th + 0.4 ? (best.d - deep - best.th) * best.k : 0; if (!deep || !go && s.b === undefined) return { x: s.x, z: s.z, f: s.f, a: deep || !w.o.has(p.id) ? r3(best.a) : p.a };
  return { x: r3(s.x + best.nx * go), z: r3(s.z + best.nz * go), f: s.f, a: r3(best.a) };
}
function work(e) { const a = act; if (!a.start) { a.start = shot(); snap(); } if (WORK[a.k](a, e)) { a.changed = true; if (a.k !== 'fog') { stage.live = a.id || a.b?.id || (a.k === 'prop' && a.p?.id) || null; stage.queue(); } } }
function furnished(b) { w.derive(); const q = { ...b, i: roomFor(w, b), r: 0, g: 0 }; w.put(q); if (!store.get('tipRoom')) { store.set('tipRoom', 1); toast('Your house is furnished. Look inside with the button below the storeys.', 6000); } return q; }
// Points of paths, rivers, walls, fences and hedges ---------------------------
// A dragged point is caught by any other point of the same kind of line it comes near, and letting
// go merges the two. The ends of one line close it into a ring; the ends of two lines make one line.
const LINES = ['path', 'water', 'fence'], CATCH = 26;
const spot = (x, z) => stage.project({ x, y: 0.1, z });
function moveNode(a, x, z, e) {
  const b = a.b, j = a.j, last = b.p.length - 2; if (!a.group) { // merged points move as one
    a.group = []; a.near = []; const s = spot(b.p[j], b.p[j + 1]), end = i => i === 0 || i === last; for (const o of [b, ...w.of(b.k).filter(o => o.id !== b.id)]) for (let i = 0; i < o.p.length; i += 2) {
      if (Math.hypot(o.p[i] - b.p[j], o.p[i + 1] - b.p[j + 1]) < 0.006) { a.group.push({ o, i }); continue; } if (o === b && (last < 4 || last < 6 && end(i) && end(j) || !e && (i || last < 6))) continue;
      const q = spot(o.p[i], o.p[i + 1]); a.near.push({ o, i, x: o.p[i], z: o.p[i + 1], q, r: e ? Math.min(CATCH, Math.hypot(q.x - s.x, q.y - s.y) * 0.6) : CATCH });
    }
  }
  x = r2(x); z = r2(z); const s = spot(x, z); let bd = 1; a.snap = null; for (const c of a.near) { const d = Math.hypot(c.q.x - s.x, c.q.y - s.y) / c.r; if (d < bd && Math.hypot(c.x - x, c.z - z) < 1.2) { bd = d; a.snap = c; } } if (a.snap) ({ x, z } = a.snap);
  if (a.snap || e) { const all = new Map(); for (const { o, i } of a.group) { const p = all.get(o) || o.p.slice(); p[i] = x; p[i + 1] = z; all.set(o, p); } for (const [o, p] of all) w.put({ ...o, p }); } if (e) badge(a.snap && 'Merge', e.clientX, e.clientY); return true;
}
function joinNodes(a) {
  const c = a.snap, o = w.o.get(a.b.id); if (!c || !o) return; const pairs = p => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]), P = pairs(o.p), j = a.j / 2, i = c.i / 2;
  if (c.o.id === o.id) { const ring = ringed(a.b.p), m = P.length - ring, I = i % m, J = j % m; if (Math.abs(I - J) === 1 || ring && Math.abs(I - J) === m - 1) { const U = P.slice(0, m); U.splice(J, 1); if (ring && U.length > 2) U.push(U[0]); w.put({ ...o, p: U.flat() }); } return; }
  const q = w.o.get(c.o.id), Q = q && pairs(q.p); if (!q || q.st !== o.st || Math.abs(q.w - o.w) > 0.01 || ringed(o.p) || ringed(q.p) || j && j !== P.length - 1 || i && i !== Q.length - 1) return; // they meet here, but stay two lines
  if (!j) P.reverse(); if (i) Q.reverse(); w.del(q.id); w.put({ ...o, p: P.concat(Q.slice(1)).flat() });
}
function addNode(o, px, py) { // a tap on the picked line puts a point there
  const g = o.k === 'fence' && stage.onFence(o, px, py) || stage.hit(px, py, 0); if (!g) return; const at = (l, x, z) => { let b = null, bd = 1e9; for (let i = 0; i < l.length - 1; i++) { const [A, B] = [l[i], l[i + 1]], vx = B[0] - A[0], vz = B[1] - A[1], t = clamp(((x - A[0]) * vx + (z - A[1]) * vz) / (vx * vx + vz * vz || 1), 0, 1), X = A[0] + vx * t, Z = A[1] + vz * t, d = Math.hypot(X - x, Z - z); if (d < bd) { bd = d; b = { i, x: X, z: Z }; } } return b; };
  const c = at(curve(o), g.x, g.z), s = spot(c.x, c.z), P = []; for (let i = 0; i < o.p.length; i += 2) P.push([o.p[i], o.p[i + 1]]); if (P.some(([x, z]) => { const q = spot(x, z); return Math.hypot(q.x - s.x, q.y - s.y) < 14; })) return; if (P.length >= DOTS) return toast('This line has all the points it can hold.');
  P.splice(at(P, c.x, c.z).i + 1, 0, [r2(c.x), r2(c.z)]); edit({ ...o, p: P.flat() });
}
function finish(a) {
  if (a.k === 'new' && w.o.has(a.id)) furnished(w.o.get(a.id));
  if (a.k === 'bend' || (a.k === 'pull' && a.h[0] === 'p')) joinNodes(a);
  if (a.k === 'wall') return;
  // tidy what the finger drew
  const o = w.o.get(a.id || a.b?.id); if (a.k === 'line' && o) { const p = []; for (let i = 0; i < o.p.length; i += 2) p.push([o.p[i], o.p[i + 1]]); const q = thin(p, 0.12); if (q.length < 4) w.del(o.id); else w.put({ ...o, p: q }); if (!w.o.has(o.id)) a.none = !a.ext; else { const b = w.o.get(o.id), n = { b, j: q.length - 2 }; if (!ringed(q)) { moveNode(n, q[n.j], q[n.j + 1], null); joinNodes(n); } choose(o.id); } }
  if (o?.k === 'b' && a.changed && (a.k !== 'pull' || a.h !== 'roof')) stage.air.dust(o);
}
function cutLine(o, gone) { const c = curve(o); if (!c.some(([x, z]) => gone(x, z))) return false; w.del(o.id); let run = []; for (let i = 0; i <= c.length; i++) { if (i < c.length && !gone(c[i][0], c[i][1])) run.push(c[i]); else { if (run.length > 4) w.put({ ...o, id: uid(), p: thin(run) }); run = []; } } return true; } // takes a piece out of a line
function thin(p, tol = 0.07) { // drop points that a straight line already covers
  const keep = new Set([0, p.length - 1]), go = (i, j) => { let k = -1, m = tol; const [a, b] = [p[i], p[j]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; for (let q = i + 1; q < j; q++) { const d = l < 1e-5 ? Math.hypot(p[q][0] - a[0], p[q][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[q][1]) - (a[0] - p[q][0]) * (b[1] - a[1])) / l; if (d > m) { m = d; k = q; } } if (k > 0) { keep.add(k); go(i, k); go(k, j); } }; go(0, p.length - 1); return [...keep].sort((a, b) => a - b).flatMap(i => [r2(p[i][0]), r2(p[i][1])]);
}
function tapBuild(a, e) {
  if (a.k === 'pull') return; const h = a.hit, o = h?.o; if (a.k === 'wall' || a.k === 'open' && stage.view.cut) return tapInside(a); if (a.k === 'open') { if (h) tapWall(h); return; } if (tool === 'wall' && o?.k !== 'fence') { if (picked) return choose(null); if (o?.k === 'b' && !stage.view.cut) return setLevel(0, true); return toast('Drag to draw a wall, indoors or out.'); }
  if (o && !(tool === 'prop' && o.k !== 'p')) { const same = o.id === picked && (o.k !== 't' || h.i === pi), line = LINES.includes(o.k); if (same && line) return addNode(o, a.x0, a.y0); if (line && !store.get('tipLine')) { store.set('tipLine', 1); toast('Tap it again to add a point. Drag one point onto another to merge them.', 6000); } choose(same ? null : o.id, h.i || 0); return; }
  if (tool === 'prop' && o?.k === 'b' && !stage.view.cut) { choose(null); setLevel(0, true); return; }
  if (picked) { choose(null); return; }
  if (a.k === 'new') { const b = building(a.g.x, a.g.z, settle({ id: '', x: a.g.x, z: a.g.z }, deg(stage.orbit.yaw)), round ? 2.6 : 3.2, 2.6, 1.6, style, round ? { rd: 1, ...(style < 3 ? { rf: 'hip' } : {}) } : {}); w.o.set(b.id, b); w.stale = true; const q = furnished(b); w.o.delete(b.id); w.stale = true; edit(q); choose(b.id); stage.air.dust(b); }
  else if (a.k === 'prop') { const n = act; act = a; work(e); act = n; }
}
function tapWall({ b, x, y, z }) {
  if (y > b.h) return toast('Tap the wall, not the roof.'); let e = null, bd = 9; const c = stage.cam.position; for (const q of edges(b)) { const nx = Math.sin(q.a), nz = Math.cos(q.a); if (nx * (c.x - q.x) + nz * (c.z - q.z) < 0) continue; const u = (x - q.x) * nz - (z - q.z) * nx, d = Math.abs((x - q.x) * nx + (z - q.z) * nz) + Math.max(0, Math.abs(u) - q.L / 2); if (d < bd) { bd = d; e = { ...q, u }; } } if (!e) return;
  cycle(b, e, clamp(Math.floor(y / H), 0, storeys(b) - 1));
}
function cycle(b, e, f) { // window, door, plain
  const t = u => r3(clamp(u / e.L + 0.5, 0, 1)), old = (w.openings.get(b.id) || []).find(o => o.e === e.i && o.f === f && (b.rd || Math.abs(o.u - e.u) < 0.45)), next = !old || old.k === 'none' ? 'window' : old.k === 'window' && !f ? 'door' : 'none', at = old ? old.u : e.u;
  edit({ ...b, o: [...b.o.filter(o => !(o.e === e.i && o.f === f && (b.rd || Math.abs((o.t - 0.5) * e.L - at) < 0.45))), { e: e.i, t: b.rd ? 0.5 : t(at), f, k: next }] });
}
// Walls inside a house, drawn on the floor you are looking at.
function indoors(x, y) { // which house, and where on its floor
  const f = stage.view.level, g = stage.view.cut && stage.hit(x, y, f * H + FY); if (!g) return null; const l = w.of('b').filter(b => storeys(b) > f && inside(b, g.x, g.z, 0.2)).sort((a, b) => deepIn(b, g) - deepIn(a, g)); if (l[0]) return { b: l[0], f, g };
  const r = wallAt(x, y); return r?.e ? { b: r.b, f, g: { x: r.e.x + Math.cos(r.e.a) * r.u, z: r.e.z - Math.sin(r.e.a) * r.u } } : null;
}
function wallEnd(b, f, [u, v], A) { // runs straight, and joins whatever wall is near
  const hw = b.w / 2, hd = b.d / 2, R = hw * Math.cos(Math.PI / 16); let s = -1, lock = -1; if (A) { const du = Math.abs(u - A[0]), dv = Math.abs(v - A[1]); if (dv < du * 0.2) { v = A[1]; lock = 1; } else if (du < dv * 0.2) { u = A[0]; lock = 0; } }
  if (b.rd) { const r = Math.hypot(u, v); if (r > R - 0.35) { s = Math.abs(u) > Math.abs(v) ? u > 0 ? 1 : 3 : v > 0 ? 0 : 2; if (lock === 1 && Math.abs(v) < R) u = Math.sign(u) * Math.sqrt(R * R - v * v); else if (lock === 0 && Math.abs(u) < R) v = Math.sign(v) * Math.sqrt(R * R - u * u); else { u *= R / r; v *= R / r; } return [u, v, s]; } }
  else { let bd = 0.35; [hd - v, hw - u, v + hd, u + hw].forEach((d, i) => { if (d < bd && !(lock === 1 && i % 2 === 0) && !(lock === 0 && i % 2)) { bd = d; s = i; } }); if (s === 0) v = hd; if (s === 2) v = -hd; if (s === 1) u = hw; if (s === 3) u = -hw; u = clamp(u, -hw, hw); v = clamp(v, -hd, hd); if (s >= 0) return [u, v, s]; }
  let best = null, bd = 0.28; for (const q of innerWalls(b)) if (q.f === f) { for (const p of [q.A, q.B]) { const d = Math.hypot(p[0] - u, p[1] - v); if (d < bd) { bd = d; best = p; } } if (!best) { const x = q.B[0] - q.A[0], y = q.B[1] - q.A[1], t = clamp(((u - q.A[0]) * x + (v - q.A[1]) * y) / (q.L * q.L), 0, 1), p = [q.A[0] + x * t, q.A[1] + y * t], d = Math.hypot(p[0] - u, p[1] - v); if (d < 0.22) { bd = d; best = p; } } } return [...(best || [u, v]), -1];
}
function wallAt(px, py, only) { // the wall under the finger: inner ones carry q, outer ones e
  const f = stage.view.level, v = stage.ray(px, py), c = stage.cam.position, S = [Math.sin(stage.orbit.yaw), Math.cos(stage.orbit.yaw)]; let best = null, bt = 1e9;
  for (const b of w.of('b')) { if (storeys(b) <= f) continue; const tall = Math.min(H, b.h - f * H); for (const o of [...innerWalls(b).filter(q => q.f === f), ...edges(b)]) { const q = !!o.key, nx = Math.sin(o.a), nz = Math.cos(o.a), k = v.x * nx + v.z * nz, d = nx * S[0] + nz * S[1], low = q ? Math.abs(d) > 0.6 : d > 0.2; if (Math.abs(k) < 1e-4) continue; const t = ((o.x - c.x) * nx + (o.z - c.z) * nz) / k; if (t <= 0 || t > bt) continue; const y = c.y + v.y * t - f * H, u = (c.x + v.x * t - o.x) * nz - (c.z + v.z * t - o.z) * nx; if (y < -0.05 || y > (low ? q ? 0.45 : 0.32 : tall + 0.04) || Math.abs(u) > o.L / 2 + 0.05 || !q && !w.free(b, o, f * H + 0.7).some(([s, e]) => u > s && u < e)) continue; bt = t; best = { b, u, [q ? 'q' : 'e']: o }; } }
  if (best?.q || only && best) return best; const g = stage.hit(px, py, f * H + FY); if (g && !(best && best.e)) for (const b of w.of('b')) for (const q of innerWalls(b)) { if (q.f !== f) continue; const nx = Math.sin(q.a), nz = Math.cos(q.a), u = (g.x - q.x) * nz - (g.z - q.z) * nx; if (Math.abs((g.x - q.x) * nx + (g.z - q.z) * nz) < 0.25 && Math.abs(u) < q.L / 2) return { b, q, u }; } return best;
}
function tapInside(a) {
  const r = wallAt(a.x0, a.y0); if (!r || a.k === 'open' && r.b.id !== picked) return toast(a.k === 'open' ? HINT.open : 'Drag across the floor to draw a wall. Tap one for a door.'); if (r.e) return cycle(r.b, { ...r.e, u: r.u }, stage.view.level);
  const { b, q, u } = r; if (q.L < 0.9) return toast('This wall is too short for a door.'); const near = q.doors.find(o => Math.abs(o.u - u) < 0.42), l = b.iw[q.i], t = (clamp(u, 0.4 - q.L / 2, q.L / 2 - 0.4) + q.L / 2) / q.L, at = k => r3(q.A[k] + (q.B[k] - q.A[k]) * t + (k ? b.oz : b.ox));
  if (!near && q.doors.some(o => Math.abs(o.u - u) < 0.78)) return toast('There is no room for another door here.'); const d = near ? near.k ? l.d.filter((_, i) => i !== near.j) : l.d.map((p, i) => i === near.j ? [p[0], p[1], 1] : p) : [...l.d.slice(0, 7), [at(0), at(1), 0]]; edit({ ...b, iw: b.iw.map((p, i) => i === q.i ? { ...l, d } : p) });
}
const size = (b, e) => badge(b.rd ? `${Math.round(b.w * 5)} ft` : `${Math.round(b.w * 5)} × ${Math.round(b.d * 5)} ft`, e.clientX, e.clientY);
const ring = (p, r) => { const c = stage.cursor; c.visible = true; c.scale.setScalar(r); c.position.set(p.x, w.surface(p.x, p.z, stage.view.cut ? stage.view.level : F).y + 0.05, p.z); stage.dirty = true; };

const DOTS = 60;
// Handles float around the picked building: four walls, height, roof pitch, turn.
const grips = {}; for (const [k, i, t] of [['0', 'pull', 'Pull wall'], ['1', 'pull', 'Pull wall'], ['2', 'pull', 'Pull wall'], ['3', 'pull', 'Pull wall'], ['up', 'tall', 'Height'], ['roof', 'pitch', 'Roof pitch'], ['turn', 'turn', 'Turn'], ['all', 'move', 'Move'], ['face', 'turn', 'Turn this mini'], ...Array.from({ length: DOTS }, (_, i) => ['p' + i, 'dot', 'Bend'])]) { const g = grips[k] = btn(I[i], null, 'grip' + (i === 'dot' ? ' dot2' : ''), t); g.hidden = true; g.tabIndex = -1; $('grips').append(g); g.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); down(e, k); }); }
let gripI = 0, gripO = ''; function gripSpot(b) { // the middle of a line, or the nearest part of it that is on screen
  const c = curve(b); if (!act || gripO !== b.id) { const on = ([x, z]) => { const q = stage.project({ x, y: 0.1, z }); return q.x > 30 && q.x < innerWidth - 80 && q.y > 130 && q.y < innerHeight - 190; }; let d = 1e9; const m = c.length >> 1; gripI = m; gripO = b.id; for (let i = 0; i < c.length; i += 2) if (Math.abs(i - m) < d && on(c[i])) { d = Math.abs(i - m); gripI = i; } }
  return c[Math.min(gripI, c.length - 1)];
}
// The handles of a house. Its base is drawn on the ground; the four arrows lie there too, each straight out from the middle of its wall, and Turn at the nearest corner.
// Height stands at the top of the wall that faces us and Roof pitch on the ridge, both upright. Behind the house an arrow lies as far out as it takes to be seen.
let slid = {}; const frame = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); frame.id = 'frame'; frame.setAttribute('aria-hidden', 'true'); frame.innerHTML = '<path/><path/><path/>'; $('grips').prepend(frame);
const GROUND = 0.05, COIN = 42;
function placeHouse(b) {
  const cam = stage.cam.position, cut = stage.view.cut && stage.view.level < storeys(b), px = (x, y, z) => stage.project({ x, y, z }), rise = cut ? 0 : roofRise(b), top = cut ? stage.view.level * H + 0.9 : b.h, unit = 2 * Math.hypot(cam.x - b.x, cam.y - top / 2, cam.z - b.z) * Math.tan(stage.cam.fov * Math.PI / 360) / innerHeight; // unit: how much world one pixel is here
  /* the floors and the helper's button stand on the right */ const edge = y => innerWidth - (y < 325 ? 80 : 22), ok = p => { const q = px(p.x, p.y, p.z); return q.y > 90 && q.y < innerHeight - 150 && q.x > 22 && q.x < edge(q.y); }, V = (x, y, z) => new Vector3(x, y, z), UP = V(0, 1, 0), eye = V(cam.x, cam.y, cam.z);
  const sides = (b.rd ? [0, 1, 2, 3].map(i => ({ i, a: b.a + i * Math.PI / 2, x: b.x + Math.sin(b.a + i * Math.PI / 2) * b.w / 2, z: b.z + Math.cos(b.a + i * Math.PI / 2) * b.w / 2 })) : edges(b)).map(e => { const way = V(Math.sin(e.a), 0, Math.cos(e.a)), d = Math.hypot(cam.x - e.x, cam.z - e.z); return { ...e, way, L: b.rd ? 0 : e.i % 2 ? b.d : b.w, faces: (way.x * (cam.x - e.x) + way.z * (cam.z - e.z)) / d }; });
  const along = (e, t, y) => V(e.x + e.way.z * e.L * t, y, e.z - e.way.x * e.L * t), seen = (e, y, out) => [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3, 0.4, -0.4].find(t => ok(along(e, t, y).addScaledVector(e.way, out))) ?? 0; // the middle of a wall, or the nearest part of it in sight
  const behind = p => { for (let i = 1; i < 60; i++) { const q = p.clone().lerp(eye, i / 90); if (q.y > top + rise) return false; const [u, v] = toLocal(b, q.x, q.z), k = b.rd ? Math.hypot(u, v) / (b.w / 2) : Math.max(Math.abs(u) / (b.w / 2), Math.abs(v) / (b.d / 2)), l = b.rd ? k : Math.abs(b.w < b.d ? u : v) / (Math.min(b.w, b.d) / 2); if (k < 1 && q.y < top + rise * (1 - l)) return true; } return false; };
  const fresh = !act || slid.id !== b.id; if (fresh) slid = { id: b.id }; const spots = [], touch = q => spots.some(o => Math.hypot(o.x - q.x, o.y - q.y) < COIN); let near = '', back = ''; const path = l => l.map((q, i) => (i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1)).join('');
  // at: where it belongs, way: the direction it slides if another one is there, gap: how far out it starts, flat: where the right of its picture points if it lies on the ground
  const put = (k, at, way, gap, flat, far) => {
    const g = grips[k]; if (g.hidden) return; let r = slid[k] ?? gap; const spot = () => at.clone().addScaledVector(way, r * unit); if (slid[k] === undefined) { if (far) while (r * unit < 7 && behind(spot())) r += 6; for (let i = 0; i < 24; i++) { const p = spot(); if (!touch(px(p.x, p.y, p.z))) break; r += 5; } slid[k] = r; }
    const p = spot(), c = px(p.x, p.y, p.z), y = clamp(c.y, 86, innerHeight - 140), x = clamp(c.x, 22, edge(y)); spots.push({ x, y }); if (r > 0) { const s = path([px(at.x, at.y, at.z), { x, y }]); if (far) back += s; else near += s; }
    g.style.transform = `translate(${x - 22}px,${y - 22}px)`; if (!flat) return void (g.firstChild.style.transform = '');
    const see = eye.clone().sub(p).normalize(), n = UP.clone(); for (let i = 0; i < 8 && n.dot(see) < 0.65; i++) n.addScaledVector(see, 0.15).normalize(); // never so flat that it cannot be seen or hit
    const e = 0.25, right = flat.clone().addScaledVector(n, -flat.dot(n)).normalize(), down = right.clone().cross(n), a = px(p.x + right.x * e, p.y + right.y * e, p.z + right.z * e), d = px(p.x + down.x * e, p.y + down.y * e, p.z + down.z * e), k1 = unit / e;
    g.firstChild.style.transform = `matrix(${[(a.x - c.x) * k1, (a.y - c.y) * k1, (d.x - c.x) * k1, (d.y - c.y) * k1].map(v => v.toFixed(3)).join()},0,0)`;
  };
  if (b.rd) for (let i = 0; i < 40; i++) { const P = q => { const a = q * Math.PI / 20; return px(b.x + Math.sin(a) * b.w / 2, GROUND, b.z + Math.cos(a) * b.w / 2); }, a = (i + 0.5) * Math.PI / 20, s = path([P(i), P(i + 1)]); if (Math.sin(a) * (cam.x - b.x) + Math.cos(a) * (cam.z - b.z) < b.w / 2) back += s; else near += s; }
  else for (const e of sides) { const s = path([-0.5, 0.5].map(t => { const p = along(e, t, GROUND); return px(p.x, p.y, p.z); })); if (e.faces < 0) back += s; else near += s; }
  if (b.rf === 'flat' || cut) grips.roof.hidden = true; if (b.rd) grips.turn.hidden = true;
  if (fresh) slid.front = sides.reduce((a, e) => e.faces > a.faces ? e : a).i; const f = sides.find(e => e.i === slid.front), c = V(cam.x - b.x, 0, cam.z - b.z).normalize();
  if (fresh) { slid.low = 0; if (!b.rd) slid.up0 = seen(f, top, 0); } const wall = () => b.rd ? V(b.x + c.x * b.w / 2, top - slid.low, b.z + c.z * b.w / 2) : along(f, slid.up0 || 0, top - slid.low); if (fresh) while (slid.low < top - 0.5 && !ok(wall())) slid.low += 0.3; // too high to be in sight: further down the wall
  put('up', wall(), UP, 0); put('roof', V(b.x, b.h + rise, b.z), UP, 0);
  for (const e of sides) { const k = 'w' + e.i; if (fresh) slid[k] = seen(e, GROUND, 28 * unit); put(e.i, along(e, slid[k] || 0, GROUND), e.way, 28, e.way, e.faces < 0); }
  let n = null; for (const u of [-1, 1]) for (const v of [-1, 1]) { const [x, z] = toWorld(b, u * b.w / 2, v * b.d / 2), d = Math.hypot(cam.x - x, cam.z - z); if (!n || d < n.d) n = { x, z, d }; } put('turn', V(n.x, GROUND, n.z), V(n.x - b.x, 0, n.z - b.z).normalize(), 24, UP.clone().cross(c));
  frame.style.display = spots.length ? 'block' : 'none'; [near, near, back].forEach((d, i) => frame.children[i].setAttribute('d', d));
}
const HOUSE = { up: ['high', 'tall'], turn: ['spin', 'turn'] }; // the same handle on a house and on other things
function placeGrips() {
  placeFace(); frame.style.display = 'none';
  const b = mode === 'build' && !doors && w.o.get(picked), K = b && b.k; for (const [k, g] of Object.entries(grips)) { if (k === 'face') continue; g.hidden = !b || !(K === 'b' ? k[0] !== 'p' && k !== 'all' : K === 'p' ? k === 'turn' : K === 't' ? k === 'up' : k === 'all' || k === 'up' && K === 'fence' || (k[0] === 'p' && +k.slice(1) * 2 < b.p.length - (ringed(b.p) ? 2 : 0))) || (act && !(act.k === 'pull' && act.h === k) && !(k[0] === 'p' && act.moved && (act.k === 'bend' || act.k === 'pull' && act.h[0] === 'p'))) || !!pinch; } if (!b) return;
  for (const k in HOUSE) { const i = HOUSE[k][K === 'b' ? 0 : 1], g = grips[k]; if ((g.dataset.i || HOUSE[k][1]) !== i) { g.dataset.i = i; g.firstChild.outerHTML = I[i]; } } $('grips').classList.toggle('house', K === 'b');
  const spots = [], put = (k, x, y, a) => { const g = grips[k]; if (!g.hidden) { x = clamp(x, 22, innerWidth - 22); y = clamp(y, 86, innerHeight - 140); const way = x > innerWidth / 2 ? -39 : 39; for (let i = 0; i < 6; i++) { const o = spots.find(o => Math.hypot(o[0] - x, o[1] - y) < 38); if (!o) break; if (y > 116) y = o[1] - 39; else x = o[0] + way; } spots.push([x, y]); g.style.transform = `translate(${x - 22}px,${y - 22}px)`; g.firstChild.style.transform = a === undefined ? '' : `rotate(${a}rad)`; } };
  if (K === 'p') { const c = stage.project({ x: b.x, y: w.surface(b.x, b.z, b.f).y, z: b.z }); return put('turn', c.x, c.y + 24 + 560 / stage.orbit.dist); }
  if (K === 't') { const t = treeAt(b), p = stage.project({ x: t[0], y: 1.95 * t[2], z: t[1] }); return put('up', p.x, p.y - 24); }
  if (K !== 'b') { for (let i = 0; i < b.p.length / 2 && i < DOTS; i++) { const p = stage.project({ x: b.p[i * 2], y: 0.1, z: b.p[i * 2 + 1] }), g = grips['p' + i]; if (g.hidden) continue; g.hidden = p.x < 0 || p.y < 0 || p.x > innerWidth || p.y > innerHeight - 130; g.style.transform = `translate(${p.x - 22}px,${p.y - 22}px)`; } const m = gripSpot(b), q = stage.project({ x: m[0], y: 0.1, z: m[1] }); if (K !== 'fence') return put('all', q.x, q.y - 46); const t = stage.project({ x: m[0], y: fenceH(b), z: m[1] }); put('up', t.x, t.y - 34); return put('all', q.x, q.y + 34); }
  placeHouse(b);
}

function placeFace() { // stands out in front of the mini, on the side it is looking to
  const g = grips.face, m = w.minis.get(selected), r = m && stage.minis.get(m.id); g.hidden = !r || !!stage.hero || !can(m) || !r.root.visible || aim || skyOpen || !!playTool && playTool !== 'mini' || !!pinch || !!r.walk || (act && act.k !== 'face'); if (g.hidden) return;
  const p = r.root.position, a = r.tip.rotation.y, c = stage.project(p, 0.05), q = stage.project({ x: p.x + Math.sin(a) * 0.5, y: p.y, z: p.z + Math.cos(a) * 0.5 }, 0.05), dx = q.x - c.x, dy = q.y - c.y, l = Math.hypot(dx, dy) || 1, k = Math.max(l + 24, 54);
  g.style.transform = `translate(${clamp(c.x + dx / l * k, 24, innerWidth - 24) - 22}px,${clamp(c.y + dy / l * k, 90, innerHeight - 30) - 22}px)`;
}

function dragMini(e) {
  const m = w.minis.get(act.id); if (!m) { act = null; return; } if (!act.from) { act.from = { x: m.x, z: m.z, f: m.f }; stage.held = m.id; }
  const lift = act.touch ? 44 : 0; let c = standAt(e.clientX, e.clientY - lift); if (!c) return;
  if (!stage.view.cut && c.b && !c.deck) { setLevel(act.from.f, true); c = standAt(e.clientX, e.clientY - lift) || c; } // walking indoors opens the roof
  Object.assign(m, { x: c.x, z: c.z, f: c.f }); stage.syncMinis(); const s = w.surface(m.x, m.z, m.f), r = stage.minis.get(m.id); r.root.position.set(m.x, s.y + 0.35, m.z);
  ring(m, 0.45); badge(`${Math.round(5 * Math.max(Math.hypot(m.x - act.from.x, m.z - act.from.z), Math.abs(m.f - act.from.f) * 2))}${app.speed && mode === 'play' ? ` of ${app.speed}` : ''} ft`, e.clientX, e.clientY - lift);
}
// The handle beside a picked mini: it looks wherever the handle is dragged.
const facing = m => m.a ?? stage.minis.get(m.id)?.tip.rotation.y ?? 0;
function faceMini(e) {
  const m = w.minis.get(act.id), r = stage.minis.get(act.id); if (!m || !r) return; const p = r.root.position, g = stage.hit(e.clientX, e.clientY, p.y); if (!g || Math.hypot(g.x - p.x, g.z - p.z) < 0.12) return;
  let a = Math.atan2(g.x - p.x, g.z - p.z), bd = 0.13; for (const o of w.minis.values()) if (o !== m && o.f === m.f && Math.hypot(o.x - m.x, o.z - m.z) < 8 && (isGM || !w.hidden(o, me))) { const t = Math.atan2(o.x - m.x, o.z - m.z), d = Math.abs(deg(t - a)); if (d < bd) { bd = d; a = t; } } // settles on a mini it is nearly facing
  m.a = r.a = r3(a); r.tip.rotation.y = a; stage.shade();
}
function dropHeld() { const m = w.minis.get(act.id); stage.held = null; if (m && act.from) { if (!can(m)) return; miniChanged(m); drawStrip(); } }

// Labels follow minis; drawn as text so they stay sharp at any zoom.
const tags = new Map();
let lit = false; stage.onFrame = () => {
  const o = mode === 'build' ? w.o.get(picked) : null; stage.highlight(o); if (!act) { const t = o?.k === 't'; if (t) { const [x, z, s] = treeAt(o), c = stage.cursor; if (!c.visible || c.position.x !== x || c.position.z !== z || c.scale.x !== s * 0.6) { c.scale.setScalar(0.6 * s); ring({ x, z }, 0.6 * s); } } else if (lit) { stage.cursor.visible = false; stage.dirty = true; } lit = t; }
  placeGrips(); app.emit('frame');
  for (const [id, t] of tags) if (!w.minis.has(id)) { t.e.remove(); tags.delete(id); }
  for (const m of w.minis.values()) {
    const r = stage.minis.get(m.id); if (!r) continue; let t = tags.get(m.id); if (!t) { const s = el('s'), n = el('span'), e = el('div', { className: 'tag' }, n, el('u', {}, s)); $('labels').append(e); e.style.setProperty('--c', m.c); tags.set(m.id, t = { e, n, s }); }
    t.e.hidden = !r.root.visible || stage.hero === m.id; t.e.classList.toggle('hit', playTool === 'spell' && !!app.hit?.has(m.id)); if (!r.root.visible) continue;
    const key = m.n + m.hp + '/' + m.mx; if (t.key !== key) { t.key = key; t.n.textContent = tx(m.n); const k = m.hp / m.mx; t.s.style.width = k * 100 + '%'; t.s.style.background = k > 0.5 ? '#4cc27c' : k > 0.25 ? '#f0b23c' : '#ef5350'; }
    t.e.classList.toggle('down', !!r.down); const p = stage.project({ x: r.root.position.x + r.tip.position.x, y: r.root.position.y + r.tip.position.y, z: r.root.position.z + r.tip.position.z }, r.down ? 0.75 : tallness(m.k) + 0.05); const at = `translate(${p.x.toFixed(1)}px,${(p.y - 24).toFixed(1)}px)`; if (t.at !== at) t.e.style.transform = t.at = at;
  }
};

// Feature modules --------------------------------------------------------------
Object.assign(app, { flyTo, tv: TV, jukebox, home, free, eatClick, recent, rejoin, typeIn, hitBy, tally, calm, addUndo: u => undo.push(u), takeUndo: u => { const i = undo.indexOf(u); if (i >= 0) undo.splice(i, 1); return i >= 0; }, shot, cutLine, propName: t => NAME[t] || t[0].toUpperCase() + t.slice(1), heroOn, heroOff, pickedHouse: () => { const o = w.o.get(picked); return mode === 'build' && o?.k === 'b' ? o : null; }, picked() { const m = w.minis.get(selected), o = w.o.get(picked); return m ? `\nThe game master has picked the mini "${m.n}" (${m.id}).` : o ? `\nThe game master has picked ${o.k === 'b' ? 'the house' : o.k === 'p' ? 'the ' + o.t : 'the line or trees'} ${o.id}.` : ''; }, tallness, deck() { const d = $('dock').getBoundingClientRect(); return Math.min(innerHeight - 6, ...[...$('strip').children].map(c => c.getBoundingClientRect().top).filter(Boolean), d.height > d.width ? innerHeight : d.top); }, /* where the tools at the bottom begin; held sideways the dock is on the right */ drop, inArea: e => hitBy(e), burst(e) { e = cleanFx(e); if (!e) return; stage.spells.burst(e); net?.send({ t: 'cast', e }); app.emit('cast', e); }, relabel() { for (const t of tags.values()) t.key = ''; drawStrip(); stage.dirty = true; }, restore, relayNow: relay, seal: (pub, s) => sealTo(sk, pub, s), unseal: (pub, s) => openFrom(sk, pub, s), t: tx, tHtml, lang, setLang, LANGS, inMine, esc, setSky, setMood, miniChanged, addMini, attack, toggle, putFx, delFx, assign, opening, cinema, walk, titleSheet, change, snap, snug, lookAt, doUndo, setRoom, setLook, nameOf, contents, drop, linkOf, drawFloors, openMenu, cleanMini, openBoard, rekey, openPlayers, hourName, tint, kindName, dropMini, saveHere, w, stage, sound, store, el, btn, row, $, I, sheet, toast, badge, thumb, me, people, nameOf, can, int, num, clip, standAt, groundAt, sceneChanged, miniChanged, persist, keep, pack, applyScene, openTable, newTable, goLive, leave, linkOf, snap, select, choose, lookAt, setMode, setLevel, draw, drawTop, drawDock, drawStrip, pickTool, showRoll, fair, relay, tags, look, walk, back, rollPool, dicePicked: () => Object.keys(pool).length > 0, send: m => net?.send(m) });
Object.defineProperties(app, { isGM: { get: () => isGM }, table: { get: () => table }, net: { get: () => net }, names: { get: () => names }, sk: { get: () => sk }, mode: { get: () => mode }, film: { get: () => film }, selected: { get: () => selected }, playTool: { get: () => playTool }, relays: { get: () => relays }, myName: { get: () => myName || (isGM ? 'GM' : 'Player') }, act: { get: () => act } });
for (const f of Object.values(mods)) f(app);

// Start ---------------------------------------------------------------------
function newTable() { const t = { key: randomKey(), gm: me }; store.set('mine', t); return t; }
function boot() {
  const link = readLink(), last = store.get('last');
  if (link) { openTable(link.gm === me && last?.key === link.key ? { ...last, live: true } : link); if (!isGM && !myName && !TV) { const i = nameField(); nameless = true; $('sheet').addEventListener('close', () => { nameless = false; hello(false); }, { once: true }); sheet('Join the table', el('label', { htmlFor: 'nm', textContent: 'Your name' }), i, ...langField(), el('p'), btn('Join', () => $('sheet').close(), 'btn go')); typeIn(i); } }
  else {
    const mine = store.get('mine') || newTable(), was = last && last.gm !== me && recent().find(t => t.gm === last.gm); openTable({ ...mine, live: !!(last?.live && last.key === mine.key) });
    if (was) { store.set('last', last); const stay = () => { if (table.key === mine.key) store.set('last', { key: table.key, gm: table.gm, relays: table.relays, live: table.live }); }; $('sheet').addEventListener('close', stay, { once: true }); sheet('Welcome back', el('p', { textContent: 'You last played at another table. Your mini is still there.' }), el('div', { className: 'line' }, btn(was.n ? `Back to the table of ${was.n}` : 'Back to the last table', () => { rejoin(was); $('sheet').close(); }, 'btn go'), btn('My own table', () => { stay(); $('sheet').close(); }, 'btn'))); }
  }
}
addEventListener('hashchange', () => { if (/[#&]tv=1(&|$)/.test(location.hash) !== TV) return location.reload(); const l = readLink(); if (l && l.key !== table.key) boot(); });
boot(); window.booted = true;
{ const s = $('splash'), t0 = performance.now(), go = () => stage.ready || performance.now() - t0 > 9000 ? (s.classList.add('off'), setTimeout(() => s.remove(), 750)) : setTimeout(go, 60); go(); }
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) { window.__solid = solid; window.__lh = { app, misses, tx, lang, onLine, fenceH, assign, select, cinema, opening, setMood, sound, rollPool, showRoll, me, lookAt, get flying() { return !!flight; }, SIZE, THEMES, wallAt, innerWalls, faces, inThick, World, edges, setLook, w, stage, route,  get net() { return net; }, setLevel, setMode, people, get picked() { return picked; }, set picked(v) { choose(v); drawStrip(); }, setSky, toggle, attack, putFx, delFx, furnish, refit, contents, setRoom, get isGM() { return isGM; } }; }
