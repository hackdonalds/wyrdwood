// Who speaks how. With a key of ElevenLabs or Fish Audio the game master's device makes the sound of everything characters and the narrator say, once for each language at the table,
// and sends it to the players, locked like everything else. Without one, or when it does not come in time, every device speaks for itself (see ai/voice.js).
import './voices.css';
import { STUDIOS, script } from '../voice/studios.js';
import { play, stop, arm } from '../voice/play.js';
import { speak, hush } from '../ai/voice.js';
import { tongues } from '../ai/tools.js';
import { LANGS } from '../i18n/index.js';
const PIECE = 30000, SAY = { el_key: 'This key was not accepted.', el_empty: 'Your credit for voices is used up. Until there is more, each device uses its own voice.', el_offline: 'The voices cannot be reached. Check your connection.', el_busy: 'The voices are busy right now.', el_rights: 'This key may not do that. Where you made it, allow it to read voices and use text to speech.', el_none: 'There are no voices in this account.', el_voice: 'This voice is not available any more.', el_other: 'This could not be said.' };
const b64 = u => { let s = ''; const a = new Uint8Array(u); for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
export default app => {
  const { el, btn, store, w, I, t } = app; let share = 0, rest = 0, told = 0, E = STUDIOS[0]; const kept = new Map(), made = new Map(), boxes = new Set();
  // Which one speaks: 'eleven', 'fish', or 'device' for none.
  const from = () => store.get('voicefrom', '') || (STUDIOS[0].has() && store.get('eleven', true) ? 'eleven' : 'device'), pick = v => { E = STUDIOS.find(q => q.id === v) || E; }, on = () => app.isGM && from() === E.id && !!E.has() && Date.now() > rest; app.elOn = on; app.elHere = () => app.isGM ? on() : !!share; app.voiceSlot = () => E.slot;
  try { for (const k of ['lh.mouth', 'lh.mouthsaid', 'lh.mouthnew']) delete localStorage[k]; globalThis.caches?.delete('wyrd-voice:1')?.catch?.(() => {}); } catch { /* the voices of before leave nothing behind */ }
  app.shared.el = { pack: () => app.isGM ? on() ? E.slow() ? 2 : 1 : null : share || null, load(d) { share = d === 2 ? 2 : d ? 1 : 0; if (share) arm(); } };
  const changed = () => { if (app.isGM && app.table) { app.keep(); app.net && app.send(app.pack()); } for (const b of boxes) b.isConnected ? fill(b) : boxes.delete(b); };
  const oops = e => { const c = SAY[e?.code] ? e.code : 'el_other'; if (c === 'el_key' || c === 'el_empty') { rest = Date.now() + 900000; changed(); } if (Date.now() - told > 30000) { told = Date.now(); app.toast(SAY[c], 7000); } };

  // A mini keeps its voice for good: the one that was picked, or the first that fitted.
  const num = s => { let h = 7; for (const c of String(s)) h = h * 31 + c.charCodeAt(0) >>> 0; return h; }, there = id => E.voices().some(v => v.id === id);
  app.elVoice = (m, not) => { const v = app.cast.get(m.id)?.v || {}; const s = E.slot; if (v[s] && !not && there(v[s])) return v[s]; const id = E.choose(m.k, app.voiceOf(m).g, num(m.id), not, app.lang); if (id) app.setCast(m.id, { v: { ...v, [s]: id } }); return id; };
  const teller = () => { const v = E.has()?.teller; if (v && there(v)) return v; const id = E.choose('teller', '', 0, '', app.lang); if (id) E.change({ teller: id }); return id; };

  // Making. Every line once for each language; the same words with the same voice are not paid for twice.
  const key = (id, l) => id + ' ' + l, slot = k => { let q = kept.get(k); if (!q) { q = {}; q.p = new Promise(ok => { q.ok = f => { q.f = f; q.done = true; ok(f); }; }); kept.set(k, q); if (kept.size > 60) kept.delete(kept.keys().next().value); } return q; };
  function sound(text, voice, l) { const k = [E.id, voice, E.has().model, l, text].join('|'); let p = made.get(k); if (!p) { p = E.speech(text, voice, l); made.set(k, p); p.catch(() => made.delete(k)); if (made.size > 40) made.delete(made.keys().next().value); } return p; }
  async function make(e, l) {
    const q = slot(key(e.id, l)); if (q.on) return; q.on = true; const m = e.k === 'say' && w.minis.get(e.m), who = () => m ? app.elVoice(m) : teller(), s = script(e.t[l], e.v?.m); let f = null;
    try { try { f = await sound(s, who(), l); } catch (x) { if (x.code !== 'el_voice') throw x; const was = who(); await E.refresh(); if (there(was)) throw x; app.toast('One of the voices is gone. Another one speaks now.', 6000); f = await sound(s, who(), l); } } catch (x) { oops(x); }
    q.ok(f); const b = f ? b64(f) : '', n = Math.ceil(b.length / PIECE); if (!f || n > 60) return app.send({ t: 'clip', id: e.id, l, n: 0 }); for (let i = 0; i < n; i++) app.send({ t: 'clip', id: e.id, l, i, n, b: b.slice(i * PIECE, (i + 1) * PIECE) });
  }
  const mine = e => (e.k === 'say' || e.k === 'tell') && !e.to;
  app.on('telling', e => { if (on() && mine(e)) for (const l of new Set([...tongues(app), e.l])) if (e.t[l]) make(e, l); });
  app.on('worded', (e, l) => { if (on() && mine(e)) for (const k of l) if (e.t[k] && tongues(app).includes(k)) make(e, k); });
  app.msg.clip = (m, from, gm) => {
    if (!gm || app.isGM || typeof m.id !== 'string' || m.id.length > 12 || !/^[a-z]{2}$/.test(m.l) || !Number.isInteger(m.n) || m.n < 0 || m.n > 60) return; const q = slot(key(m.id, m.l)); if (q.done) return; if (!m.n) return q.ok(null);
    if (!Number.isInteger(m.i) || m.i < 0 || m.i >= m.n || typeof m.b !== 'string' || m.b.length > PIECE) return; q.l ||= []; q.l[m.i] = m.b; q.at = Date.now(); if (q.l.filter(Boolean).length === m.n) try { q.ok(un64(q.l.join(''))); q.l = null; } catch { q.ok(null); }
  };
  // Somebody who came in just now, or whose language was not known yet, asks for the sound of what is being said.
  app.msg.noclip = (m, from) => { if (!on() || !app.people.has(from) || !tongues(app).includes(m.l)) return; const e = app.taleLog().find(e => e.id === m.id); if (!e || !mine(e) || !e.t[m.l] || Date.now() - e.at > 60000) return; const q = kept.get(key(e.id, m.l)); if (q?.on && (!q.done || Date.now() - (q.again || 0) < 5000)) return; const s = slot(key(e.id, m.l)); s.on = false; s.again = Date.now(); make(e, m.l); };
  /** The sound of a line, or null when this device has to speak for itself. now: only if it is here already. */
  app.clip = async (e, l, now) => {
    if (!mine(e)) return null; const k = key(e.id, l); if (now) return kept.get(k)?.f || null; if (!(app.isGM ? on() && kept.has(k) : share)) return null; const q = slot(k), t0 = Date.now(); let asked = app.isGM;
    for (;;) { const r = await Promise.race([q.p, new Promise(r => setTimeout(r, 400, 'wait'))]); if (r !== 'wait') return r; if (!asked && !q.at && Date.now() - t0 > 2500) { asked = true; app.send({ t: 'noclip', id: e.id, l }); } if (Date.now() - t0 > ((app.isGM ? E.slow() : share === 2) ? 45000 : q.at && Date.now() - q.at < 4000 ? 25000 : 12000)) return null; }
  };
  /** Tries a voice out, only here. Costs credits like any other line. */
  app.tryVoice = async (text, m, mood) => { hush(); try { const f = await sound(script(text, mood), app.elVoice(m), app.lang); return await play(f, app.voiceRate(m), app.sound.vol || 0.8); } catch (e) { told = 0; oops(e); return false; } };
  let demo = null; const hear = id => { hush(); demo?.pause(); const u = E.voices().find(v => v.id === id)?.url; if (!u) return; demo = new Audio(u); demo.volume = Math.min(1, app.sound.vol || 0.8); demo.play().catch(() => { /* no sample today */ }); };
  const short = n => n.split(/ [-–—] /)[0], names = id => {
    const one = v => { const o = el('option', { value: v.id, selected: v.id === id }); o.textContent = v.n + (v.g ? v.g === 'f' ? ' ♀' : ' ♂' : ''); return o; }, l = E.voices().slice().sort((a, b) => a.n < b.n ? -1 : 1); if (l.length < 40) return l.map(one);
    const by = new Map(); for (const v of l) { const k = v.own ? '' : v.l?.includes(app.lang) ? app.lang : v.l?.[0] || 'en'; by.set(k, [...(by.get(k) || []), v]); } return [...by].sort(([a], [b]) => (a !== '') - (b !== '') || (b === app.lang) - (a === app.lang) || (a < b ? -1 : 1)).map(([k, q]) => { const g = el('optgroup'); g.label = k ? LANGS[k]?.n || k : t('Your voices'); g.append(...q.map(one)); return g; });
  };
  /** A list to pick a voice from; picking one plays its free sample. */
  app.voicePick = (id, label, set) => { const s = el('select', { className: 'pickv', 'aria-label': label, onchange: () => { set(s.value); hear(s.value); } }, ...names(id)); return s; };
  app.voiceNames = () => E.voices().filter(v => !v.own && !/child|teen|asmr/.test(v.d) && (!v.l || v.l.includes(app.lang) || v.l.includes('en'))).slice(0, 60).map(v => short(v.n)); app.voiceNamed = n => { n = String(n || '').trim().toLowerCase(); return n ? E.voices().find(v => short(v.n).toLowerCase() === n || v.n.toLowerCase() === n)?.id : undefined; };

  // Settings, for the game master.
  const link = (href, textContent, className = '') => el('a', { href, textContent, className, target: '_blank', rel: 'noopener noreferrer' });
  function fill(b) {
    const f = from(), own = STUDIOS.find(q => q.id === f), say = el('p', { className: 'aisay', role: 'status' }), who = el('div', { className: 'line own-pick studios' }, ...[['device', t('Device')], ...STUDIOS.map(q => [q.id, q.name])].map(([v, n]) => { const x = btn('<span></span>', () => { store.set('voicefrom', v); pick(v); rest = 0; changed(); }, 'btn' + (v === f ? ' on' : '')); x.firstChild.textContent = n; x.setAttribute('aria-pressed', v === f); return x; }));
    if (!own) return b.replaceChildren(who, el('p', { textContent: 'Each device speaks with its own voice. For lifelike voices with real feeling, pick a service and enter your key. Players hear them too and need nothing.' }));
    pick(f); const o = E.has(); if (!o) {
      const i = el('input', { id: 'elkey', type: 'password', autocomplete: 'off', spellcheck: false, autocapitalize: 'off' }), go = btn('Connect', async () => { say.textContent = t('Checking the connection…'); go.disabled = true; try { await E.connect(i.value); rest = 0; arm(); changed(); app.toast(`${E.name} is connected.`); } catch (e) { go.disabled = false; say.textContent = t(SAY[e?.code] || SAY.el_other) + (e?.more ? ' (' + e.more + ')' : ''); } }, 'btn go');
      return b.replaceChildren(who, el('label', { htmlFor: 'elkey', textContent: 'Key' }), i, el('div', { className: 'line' }, go, link(E.page, 'Get a key', 'btn')), say, el('p', { className: 'soft', textContent: f === 'fish' ? 'Fish Audio has a free model, which takes 10 to 15 seconds before it speaks. The key is kept on this device only, encrypted.' : 'The key is kept on this device only, encrypted.' }));
    }
    const left = el('p', { className: 'soft' }), model = el('select', { className: 'pickv', 'aria-label': 'Model', onchange: () => E.change({ model: model.value }).then(changed) }, ...E.models.map(([v, n]) => { const q = el('option', { value: v, selected: v === o.model }); q.textContent = t(n); return q; }));
    E.left().then(c => { left.textContent = c ? t(c) : ''; }); const D = E;
    b.replaceChildren(who, left, el('b', { textContent: 'Narrator' }), app.voicePick(teller(), 'Narrator', v => D.change({ teller: v })), el('b', { textContent: 'Model' }), model, el('p', { className: 'soft', textContent: 'Every language at the table is made and paid for separately. Lines typed by players use the voice of the device.' }), el('div', { className: 'line' }, btn('Remove the key', async () => { await D.off(); changed(); app.toast('Disconnected.'); }, 'btn')));
  }
  let n = 0; app.voiceBox = () => { const b = el('div', { className: 'mouth' }); b.dataset.n = n++; boxes.add(b); fill(b); return b; };
  app.menu.push(() => app.isGM ? [el('h3', { textContent: 'Voices' }), app.voiceBox()] : null);
  app.on('open', () => { kept.clear(); }); (async () => { await Promise.all(STUDIOS.map(q => q.wake())); pick(from()); if (on()) { arm(); changed(); } })();
  if (new URLSearchParams(location.search).has('debug')) app.elDebug = { STUDIOS, kept, stop }; void I; void speak;
};
