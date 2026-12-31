// Cues: moments the GM prepared. One tap, and every device gets the title, the sky, the sound and the words, each in its own language.
// They are kept in app.secret, so players cannot read ahead. A ready-made map may bring its own (see maps/yule.js).
//   { i, n: name, k: 'tell' | 'say' | 'note', t: words, h: title of a letter, m: mini that speaks, c: title card, u: line below it, s: sound, mu: music from here on ('-' for silence), e: { h, wx } or md: mood, d: 1 when it was played,
//     z: the step of the notes it belongs to, at: a mini or [x, z] it is pinned to, v: how the GM saw that place { y: yaw, e: tilt, d: distance, p: 1 when held upright, l: storey or -1 } }
//   n, t, h, c and u are { lang: text }.
import './cues.css';
import { W } from '../world.js';
import { clean, following, play, put, uid } from '../table/cues.js';
import { MOODS } from '../moods.js';
import { TRACKS, EFFECTS } from '../tracks.js';
export const SOUNDS = Object.keys(EFFECTS);
export default app => {
  const { w, el, btn, I, lang } = app; I.cues = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M4 8.500 19.500 4l.700 2.400L8 10h12v11H4zm2.400 4v6.100h11.200v-6.100zM10 13.300l4.500 2.300-4.500 2.300z"/></svg>';
  let all = []; const r1 = v => Math.round(Math.min(W, Math.max(0, v)) * 10) / 10;
  app.secret.cues = { pack: () => all.length ? all : null, load(d) { all = (Array.isArray(d) ? d.slice(0, 60) : []).map(clean).filter(Boolean); app.emit('cues'); } };
  const mine = o => app.inMine(o);
  app.cues = { list: () => all, edit: q => edit(q), open: () => open(), next: () => following(all),
    put(q, after) { const n = put(all, q, after); if (n) { app.persist(); app.emit('cues'); } return n; },
    del(i) { all = all.filter(c => c.i !== i); app.persist(); app.emit('cues'); } };
  app.cue = i => { const q = all.find(c => c.i === i); if (!q || !app.isGM) return; app.$('sheet').close(); q.d = 1; app.persist(); app.emit('cues'); play(app, q); };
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
