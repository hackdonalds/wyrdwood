// The game master's sounds: a track for the mood, effects at a tap, and which devices play them. Tracks blend (see jukebox.js), effects pile up.
//   S = { id: track, 'auto' to follow the game, or '' ; v: loudness 0-100; w: 'all' | 'tv' | 'gm', the devices that play; at: when the track was started }
import './sounds.css';
import { inside } from '../world.js';
import { TRACKS, EFFECTS, fitting } from '../tracks.js';
const WHERE = { all: 'All devices', tv: 'Only the TV', gm: 'Only this device' }, NAMES = Object.keys(TRACKS);
export default app => {
  const { w, el, btn, I, stage, sound, jukebox: J } = app; let S = { id: '', v: 60, w: 'all', at: 0 }, auto = '', since = 0;
  I.sounds = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M8 4.500 20 2v13.500a3.200 3.200 0 1 1-2.400-3.100V7.300L10.400 8.800v9.700A3.200 3.200 0 1 1 8 15.400z"/></svg>';
  const clean = d => d && typeof d === 'object' && Number.isFinite(d.at) && (d.id === '' || d.id === 'auto' || NAMES.includes(d.id)) ? { id: d.id, v: app.int(d.v, 0, 100) ? d.v : 60, w: Object.hasOwn(WHERE, d.w) ? d.w : 'all', at: Math.min(d.at, Date.now() + 5000) } : null;
  const mine = v => v === 'all' || (v === 'tv' ? !!app.tv : app.isGM), off = () => app.store.get('score', true) === false; // everybody may do without the soundtrack on their own device
  function fit() { // the track that goes with what is happening; it stays a while, so that it does not flicker
    const e = w.env, o = stage.orbit, inn = stage.view.cut && w.of('b').some(b => b.i === 'tavern' && inside(b, o.x, o.z)), t = fitting(e, app.fighting?.(), stage.u.uDay.value, app.isGM && inn), now = Date.now(); if (t !== auto && (now - since > 8000 || !auto || t === 'battle')) { auto = t; since = now; } return auto;
  }
  const set = () => { J.volume(S.v / 100); J.play(!S.id || !mine(S.w) || off() ? '' : S.id === 'auto' ? fit() : S.id, S.at); sound.score = !!J.id; };
  setInterval(() => { if (S.id === 'auto') set(); }, 1000);
  app.shared.tune = { pack: () => S.at ? S : null, load(d, force) { const n = clean(d); if (n && (force || n.at >= S.at)) S = n; else if (force) S = { id: '', v: S.v, w: S.w, at: 0 }; set(); } };
  app.msg.tune = (m, from, gm) => { const n = gm && clean(m); if (n) { S = n; set(); app.persist(); } };
  const tell = () => { set(); app.send({ t: 'tune', ...S }); app.persist(); if (app.playTool === 'sounds') app.drawStrip(); };
  app.tune = (id, more = {}) => { if (!app.isGM || !(id === '' || id === 'auto' || NAMES.includes(id))) return; S = { ...S, ...more, id, at: id === S.id && !more.w ? S.at : Math.max(Date.now(), S.at + 1) }; sound.wake(); tell(); }; app.tune.set = set; Object.defineProperty(app.tune, 'now', { get: () => S }); // read afresh every time: S is replaced, not changed
  // One effect for the table. Nothing is stopped for it: whatever sounds already goes on underneath.
  app.effect = n => { if (!app.isGM) return; app.send({ t: 'snd', n, ...(S.w !== 'all' ? { w: S.w } : {}) }); if (S.w !== 'tv') app.noise(n); };
  app.msg.snd = (m, from, gm) => { if (gm && Object.hasOwn(EFFECTS, m.n) && mine(Object.hasOwn(WHERE, m.w) ? m.w : 'all')) app.noise(m.n); };

  let at = [0, 0]; const chips = (c, k, ...l) => { const r = app.row('scroll ' + c, ...l); r.addEventListener('scroll', () => { at[k] = r.scrollLeft; }, { passive: true }); queueMicrotask(() => { r.scrollLeft = at[k]; }); return r; };
  function strip() {
    const vol = el('input', { type: 'range', min: 0, max: 100, value: S.v, 'aria-label': 'Loudness of the music', oninput: () => { S.v = +vol.value; J.volume(S.v / 100); }, onchange: () => { S.v = +vol.value; tell(); } }), name = el('b', { textContent: S.id ? S.id === 'auto' ? 'Follows the game' : TRACKS[S.id] : 'No music' });
    const where = btn(S.w === 'tv' ? I.tv : S.w === 'gm' ? I.mini : I.people, () => { const l = Object.keys(WHERE), n = l[(l.indexOf(S.w) + 1) % l.length]; app.tune(S.id, { w: n }); app.toast(n === 'all' ? 'Music and effects play on all devices.' : n === 'tv' ? app.tvs?.() ? 'Music and effects play only on the TV.' : 'Music and effects play only on the TV. None is connected yet.' : 'Music and effects play only on this device.', 3000); }, '', `Plays on: ${WHERE[S.w]}`);
    return el('div', { className: 'col jb' }, app.row('now', name, vol, where, btn(I.halt, () => app.tune(''), '', 'Fade the music out')),
      chips('tunes', 0, ...[['auto', 'Follow the game'], ...Object.entries(TRACKS)].map(([k, n]) => { const b = btn(n, () => app.tune(S.id === k ? '' : k), S.id === k ? 'on' : 'off'); b.setAttribute('aria-pressed', S.id === k); return b; })),
      chips('fx', 1, ...Object.entries(EFFECTS).map(([k, n]) => { const b = btn(n, () => { app.effect(k); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }); return b; })));
  }
  app.tools.push({ id: 'sounds', icon: 'sounds', name: 'Sounds', gm: true, about: 'Music for the mood, and sound effects, for everybody.', strip });
};
