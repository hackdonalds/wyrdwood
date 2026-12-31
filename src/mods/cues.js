// Cues: moments the GM prepared. One tap, and every device gets the title, the sky, the sound and the words, each in its own language.
// They are kept in app.secret, so players cannot read ahead. A ready-made map may bring its own (see maps/yule.js).
//   { i, n: name, k: 'tell' | 'say' | 'note', t: words, h: title of a letter, m: mini that speaks, c: title card, u: line below it, s: sound, mu: music from here on ('-' for silence), e: { h, wx } or md: mood, d: 1 when it was played,
//     z: the step of the notes it belongs to, at: a mini or [x, z] it is pinned to, v: how the GM saw that place { y: yaw, e: tilt, d: distance, p: 1 when held upright, l: storey or -1 } }
//   n, t, h, c and u are { lang: text }.
import './cues.css';
import { WEATHER, W } from '../world.js';
import { MOODS } from '../moods.js';
import { TRACKS, EFFECTS } from '../tracks.js';
export const SOUNDS = Object.keys(EFFECTS);
const LANG = /^[a-z]{2}$/, KINDS = ['tell', 'say', 'note'];
export default app => {
  const { w, el, btn, I, stage, lang } = app; I.cues = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M4 8.500 19.500 4l.700 2.400L8 10h12v11H4zm2.400 4v6.100h11.200v-6.100zM10 13.300l4.500 2.300-4.500 2.300z"/></svg>';
  let all = []; const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(Math.min(W, Math.max(0, v)) * 10) / 10, uid = () => Math.random().toString(36).slice(2, 9), id = v => typeof v === 'string' && v.length > 0 && v.length <= 12;
  const texts = (o, n) => { const l = Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 12).filter(([k, v]) => LANG.test(k) && typeof v === 'string' && v.trim()).map(([k, v]) => [k, v.trim().slice(0, n)]); return l.length ? Object.fromEntries(l) : null; };
  function clean(q) { // a scene may come from somebody else's file
    if (!q || typeof q !== 'object') return null; const n = texts(q.n, 40), t = texts(q.t, 1200), h = texts(q.h, 80), c = texts(q.c, 40), u = texts(q.u, 60), e = q.e && typeof q.e === 'object' ? q.e : null; if (!n || q.g) return null; // cues of 2.11 that opened another scene are left out
    return { i: id(q.i) ? q.i : uid(), n, k: KINDS.includes(q.k) ? q.k : 'tell', ...(t ? { t } : {}), ...(h ? { h } : {}), ...(id(q.m) ? { m: q.m } : {}), ...(c ? { c } : {}), ...(u ? { u } : {}), ...(SOUNDS.includes(q.s) ? { s: q.s } : {}), ...(q.mu === '-' || q.mu === 'auto' || Object.hasOwn(TRACKS, q.mu ?? '') ? { mu: q.mu } : {}), ...(app.int(q.md, 1, MOODS.length - 1) ? { md: q.md } : {}), ...(e && app.num(e.h, 0, 24) && WEATHER.includes(e.wx) ? { e: { h: e.h, wx: e.wx } } : {}), ...(app.int(q.z, 1, 99) ? { z: q.z } : {}), ...(id(q.at) || Array.isArray(q.at) && q.at.length === 2 && q.at.every(v => app.num(v, 0, W)) ? { at: q.at } : {}), ...(Array.isArray(q.at) && q.v && app.cleanView({ x: 0, z: 0, ...q.v }) ? { v: { y: q.v.y, e: q.v.e, d: q.v.d, p: q.v.p === 1 ? 1 : 0, l: app.int(q.v.l, 0, 3) ? q.v.l : -1 } } : {}), ...(q.d ? { d: 1 } : {}) };
  }
  app.secret.cues = { pack: () => all.length ? all : null, load(d) { all = (Array.isArray(d) ? d.slice(0, 60) : []).map(clean).filter(Boolean); app.emit('cues'); } };
  const mine = o => app.inMine(o);
  app.cues = { list: () => all, edit: q => edit(q), open: () => open(), next: () => all.find((q, i) => !q.d && i > all.findLastIndex(c => c.d)) || all.find(q => !q.d),
    /** Adds a cue, or puts it in the place of the one with the same i. after: the i of the cue it follows. */
    put(q, after) { const n = clean(q); if (!n) return null; const at = all.findIndex(c => c.i === n.i), k = all.findIndex(c => c.i === after); if (at < 0 && all.length >= 60) return null; if (at >= 0) all[at] = n; else all.splice(k < 0 ? all.length : k + 1, 0, n); app.persist(); app.emit('cues'); return n; },
    del(i) { all = all.filter(c => c.i !== i); app.persist(); app.emit('cues'); } };
  app.cue = i => {
    const q = all.find(c => c.i === i); if (!q || !app.isGM) return; app.$('sheet').close(); q.d = 1; app.persist(); app.emit('cues');
    if (q.md && w.env.m !== q.md) app.setMood(q.md); else if (q.e) app.setSky({ h: q.e.h, wx: q.e.wx, m: 0, run: 0 });
    const v = look(q), o = stage.orbit;
    if (q.c) { const T = { t: 'title', n: mine(q.c), s: q.u ? mine(q.u) : '', nt: q.c, st: q.u || {}, x: r2(v?.x ?? o.x), z: r2(v?.z ?? o.z), a: r2(v?.y ?? o.yaw), l: v ? v.l ?? -1 : stage.view.cut ? stage.view.level : -1 }; app.send(T); app.opening(T); } // the title flies there by itself
    else if (v?.mini) { const G = { t: 'gaze', m: v.mini }; app.send(G); app.gaze(G); } else if (v) { app.send({ t: 'view', ...v }); app.goView(v); }
    if (q.s) app.effect(q.s); if (q.mu) app.tune(q.mu === '-' ? '' : q.mu);
    if (q.t) { const m = q.k === 'say' && w.minis.get(q.m); if (m) app.utter(m, q.t); else app.tell({ k: q.k === 'note' ? 'note' : 'tell', t: q.t, ...(q.h ? { h: q.h } : {}) }); }
  };
  /** What the cameras come to: the mini a cue belongs to, or its place, seen as the GM saw it when the pin was set. */
  function look(q) {
    const p = q.at ?? q.m; if (Array.isArray(p)) { const s = w.surface(p[0], p[1], 0); return { x: p[0], z: p[1], ...(q.v || { y: r2(stage.orbit.yaw), e: 0, d: 13, p: 0, l: s.b && !s.deck ? 0 : -1 }) }; }
    const m = p && w.minis.get(p); return m ? { x: m.x, z: m.z, l: (b => b.b && !b.deck ? m.f : -1)(w.surface(m.x, m.z, m.f)), mini: m.id } : null;
  }
  const seen = () => { const { x, z, ...v } = app.myView(); return { at: [r1(x), r1(z)], v }; };
  /** q: a cue, or the beginnings of one. Unfinished ones come back here after a place was picked on the board. */
  function edit(q) {
    const known = q && all.some(c => c.i === q.i), c = q || { i: uid(), k: 'tell', ...seen() }, n = el('input', { id: 'cn', maxLength: 40, autocomplete: 'off', value: c.n ? mine(c.n) : '', placeholder: 'The door opens' }), t = el('textarea', { id: 'ct', className: 'note', maxLength: 1200, value: c.t ? mine(c.t) : '', placeholder: 'What everybody hears and reads' }), pick = (i, l, v) => { const s = el('select', { id: i }, ...l.map(([k, name]) => el('option', { value: k, textContent: name }))); s.value = v ?? ''; return s; };
    const card = el('input', { id: 'cc', maxLength: 40, autocomplete: 'off', value: c.c ? mine(c.c) : '', placeholder: 'Leave empty for no title' }), under = el('input', { id: 'cb', maxLength: 60, autocomplete: 'off', value: c.u ? mine(c.u) : '' });
    const snd = pick('cs', [['', 'No sound'], ...SOUNDS.map(k => [k, EFFECTS[k]])], c.s), mus = pick('cu', [['', 'As it is'], ['-', 'Silence'], ['auto', 'Follow the game'], ...Object.entries(TRACKS)], c.mu), sky = pick('cm', [['', 'As it is'], ...MOODS.slice(1).map((m, i) => [String(i + 1), m.n])], c.md && String(c.md)), set = Array.isArray(c.at), pin = pick('cp', [['', 'Nowhere'], ...(set ? [['kept', known ? 'Where it is now' : 'The chosen place']] : []), ['here', 'Where I am looking now'], ...[...w.minis.values()].filter(m => !m.o).map(m => [m.id, m.n])], set ? 'kept' : c.at || c.m);
    const same = (o, v) => !o || mine(o) !== v ? (v ? { [lang]: v } : null) : o; // words that were changed lose their translations, which would say something else
    const draft = () => { const rest = { ...c }, s = pin.value; delete rest.at; delete rest.v; return { ...rest, n: same(c.n, n.value.trim()), t: same(c.t, t.value.trim()), c: same(c.c, card.value.trim()), u: card.value.trim() ? same(c.u, under.value.trim()) : null, s: snd.value, mu: mus.value, md: +sky.value || 0, ...(s === 'here' ? seen() : s === 'kept' ? { at: c.at, v: c.v } : s ? { at: s } : {}), d: 0 }; };
    app.sheet(known ? 'Change this cue' : 'New cue', el('label', { htmlFor: 'cn', textContent: 'Name, only for you' }), n, el('label', { htmlFor: 'cc', textContent: 'Title card' }), card, el('p', { textContent: 'With a title, the cue opens like a film: it hangs in the air while the camera sweeps in.' }), el('label', { htmlFor: 'cb', textContent: 'Below it' }), under, el('label', { htmlFor: 'ct', textContent: 'Words' }), t, el('label', { htmlFor: 'cp', textContent: 'Pinned to' }), pin, el('p', { textContent: 'Everybody\'s camera goes there when the cue plays. Only you see the pin.' }), el('div', { className: 'line' }, btn('Pick on the board', () => { const q = draft(); app.$('sheet').close(); app.pinAt(p => edit({ ...q, ...p })); }, 'btn')), el('label', { htmlFor: 'cs', textContent: 'Sound' }), snd, el('label', { htmlFor: 'cu', textContent: 'Music' }), mus, el('label', { htmlFor: 'cm', textContent: 'Mood' }), sky, el('p'), el('div', { className: 'line' }, btn('Save', () => {
      if (!n.value.trim()) return n.focus(); if (!app.cues.put(draft())) return app.toast('There are too many cues. Delete some first.'); if (app.directing) app.$('sheet').close(); else open(); }, 'btn go'), known ? btn('Delete', () => { app.cues.del(c.i); if (app.directing) app.$('sheet').close(); else open(); }, 'btn') : null));
  }
  function open() {
    app.sheet('Cues', el('p', { textContent: 'One tap plays a moment for everyone: words, sound and sky. Players cannot see this list.' }), all.length ? el('div', { className: 'cues' }, ...all.map(q => {
      const b = btn('<b></b><span></span>', () => app.cue(q.i), 'go1'); b.firstChild.textContent = mine(q.n); b.lastChild.textContent = q.t ? mine(q.t).replace(/\[[a-z]+\]\s*/g, '') : q.c ? mine(q.c) : ''; return el('div', { className: 'cue' + (q.d ? ' done' : '') }, b, btn('⋯', () => edit(q), 'more', 'Change this cue'));
    })) : el('p', { textContent: 'None yet. The Christmas maps bring their own.' }), el('div', { className: 'line' }, btn('New cue', () => edit(), 'btn go')));
  }
  app.tools.push({ id: 'cues', icon: 'cues', name: 'Cues', gm: true, about: 'Moments you prepared: words, sound and sky in one tap.', open });
};
