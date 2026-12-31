// Cues: moments the GM prepared. One tap, and every device gets the title, the sky, the sound and the words, each in its own language.
// They are kept in app.secret, so players cannot read ahead. A ready-made map may bring its own (see maps/yule.js).
//   { i, n: name, k: 'tell' | 'say' | 'note', t: words, h: title of a letter, m: mini that speaks, c: title card, u: line below it, s: sound, e: { h, wx } or md: mood, d: 1 when it was played }
//   n, t, h, c and u are { lang: text }.
import './cues.css';
import { WEATHER } from '../world.js';
import { MOODS } from '../moods.js';
export const SOUNDS = ['bell', 'sleigh', 'horn', 'thunder', 'magic', 'cheer', 'owl', 'door'];
const SAID = { bell: 'Chapel bell', sleigh: 'Sleigh bells', horn: 'Horn', thunder: 'Thunder', magic: 'Magic', cheer: 'Cheering', owl: 'Owl', door: 'Door' }, LANG = /^[a-z]{2}$/, KINDS = ['tell', 'say', 'note'];
export default app => {
  const { w, el, btn, I, stage, lang } = app; I.cues = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M4 8.500 19.500 4l.700 2.400L8 10h12v11H4zm2.400 4v6.100h11.200v-6.100zM10 13.300l4.500 2.300-4.500 2.300z"/></svg>';
  let all = []; const uid = () => Math.random().toString(36).slice(2, 9), id = v => typeof v === 'string' && v.length > 0 && v.length <= 12;
  const texts = (o, n) => { const l = Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 12).filter(([k, v]) => LANG.test(k) && typeof v === 'string' && v.trim()).map(([k, v]) => [k, v.trim().slice(0, n)]); return l.length ? Object.fromEntries(l) : null; };
  function clean(q) { // a scene may come from somebody else's file
    if (!q || typeof q !== 'object') return null; const n = texts(q.n, 40), t = texts(q.t, 1200), h = texts(q.h, 80), c = texts(q.c, 40), u = texts(q.u, 60), e = q.e && typeof q.e === 'object' ? q.e : null; if (!n) return null;
    return { i: id(q.i) ? q.i : uid(), n, k: KINDS.includes(q.k) ? q.k : 'tell', ...(t ? { t } : {}), ...(h ? { h } : {}), ...(id(q.m) ? { m: q.m } : {}), ...(c ? { c } : {}), ...(u ? { u } : {}), ...(SOUNDS.includes(q.s) ? { s: q.s } : {}), ...(app.int(q.md, 1, MOODS.length - 1) ? { md: q.md } : {}), ...(e && app.num(e.h, 0, 24) && WEATHER.includes(e.wx) ? { e: { h: e.h, wx: e.wx } } : {}), ...(q.d ? { d: 1 } : {}) };
  }
  app.secret.cues = { pack: () => all.length ? all : null, load(d) { all = (Array.isArray(d) ? d.slice(0, 60) : []).map(clean).filter(Boolean); } };
  const mine = o => app.inMine(o);
  app.cue = i => {
    const q = all.find(c => c.i === i); if (!q || !app.isGM) return; app.$('sheet').close(); q.d = 1; app.keep();
    if (q.md && w.env.m !== q.md) app.setMood(q.md); else if (q.e) app.setSky({ h: q.e.h, wx: q.e.wx, m: 0, run: 0 });
    if (q.c) { const o = stage.orbit, T = { t: 'title', n: mine(q.c), s: q.u ? mine(q.u) : '', nt: q.c, st: q.u || {}, x: Math.round(o.x * 100) / 100, z: Math.round(o.z * 100) / 100, a: Math.round(o.yaw * 100) / 100, l: stage.view.cut ? stage.view.level : -1 }; app.send(T); app.opening(T); }
    if (q.s) { app.send({ t: 'snd', n: q.s }); app.noise(q.s); }
    if (!q.t) return; const m = q.k === 'say' && w.minis.get(q.m); if (m) app.utter(m, q.t); else app.tell({ k: q.k === 'note' ? 'note' : 'tell', t: q.t, ...(q.h ? { h: q.h } : {}) });
  };
  function edit(q) {
    const c = q || { i: uid(), k: 'tell' }, n = el('input', { id: 'cn', maxLength: 40, autocomplete: 'off', value: c.n ? mine(c.n) : '', placeholder: 'The door opens' }), t = el('textarea', { id: 'ct', className: 'note', maxLength: 1200, value: c.t ? mine(c.t) : '', placeholder: 'What everybody hears and reads' }), pick = (i, l, v) => { const s = el('select', { id: i }, ...l.map(([k, name]) => el('option', { value: k, textContent: name }))); s.value = v ?? ''; return s; };
    const snd = pick('cs', [['', 'No sound'], ...SOUNDS.map(k => [k, SAID[k]])], c.s), sky = pick('cm', [['', 'As it is'], ...MOODS.slice(1).map((m, i) => [String(i + 1), m.n])], c.md && String(c.md));
    const same = (o, v) => !o || mine(o) !== v ? (v ? { [lang]: v } : null) : o; // words that were changed lose their translations, which would say something else
    app.sheet(q ? 'Change this cue' : 'New cue', el('label', { htmlFor: 'cn', textContent: 'Name, only for you' }), n, el('label', { htmlFor: 'ct', textContent: 'Words' }), t, el('label', { htmlFor: 'cs', textContent: 'Sound' }), snd, el('label', { htmlFor: 'cm', textContent: 'Mood' }), sky, el('p'), el('div', { className: 'line' }, btn('Save', () => {
      if (!n.value.trim()) return n.focus(); const o = clean({ ...c, n: same(c.n, n.value.trim()), t: same(c.t, t.value.trim()), s: snd.value, md: +sky.value || 0, d: 0 }); const at = all.findIndex(x => x.i === c.i); if (at < 0) all.push(o); else all[at] = o; app.keep(); open(); }, 'btn go'), q ? btn('Delete', () => { all = all.filter(x => x !== q); app.keep(); open(); }, 'btn') : null));
  }
  function open() {
    app.sheet('Cues', el('p', { textContent: 'One tap plays a moment for everyone: words, sound and sky. Players cannot see this list.' }), all.length ? el('div', { className: 'cues' }, ...all.map(q => {
      const b = btn('<b></b><span></span>', () => app.cue(q.i), 'go1'); b.firstChild.textContent = mine(q.n); b.lastChild.textContent = q.t ? mine(q.t).replace(/\[[a-z]+\]\s*/g, '') : q.c ? mine(q.c) : ''; return el('div', { className: 'cue' + (q.d ? ' done' : '') }, b, btn('⋯', () => edit(q), 'more', 'Change this cue'));
    })) : el('p', { textContent: 'None yet. The Christmas maps bring their own.' }), el('div', { className: 'line' }, btn('New cue', () => edit(), 'btn go')));
  }
  app.tools.push({ id: 'cues', icon: 'cues', name: 'Cues', gm: true, about: 'Moments you prepared: words, sound and sky in one tap.', open });
};
