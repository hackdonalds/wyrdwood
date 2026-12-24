// Who speaks how. With a key of ElevenLabs the game master's device makes the sound of everything characters and the narrator say, once for each language at the table,
// and sends it to the players, locked like everything else. Without one, or when it does not come in time, every device speaks for itself (see ai/voice.js).
import './voices.css';
import * as E from '../voice/eleven.js';
import { play, stop, arm } from '../voice/play.js';
import { speak, hush } from '../ai/voice.js';
import { tongues } from '../ai/tools.js';
const PIECE = 30000, SAY = { el_key: 'ElevenLabs did not accept this key.', el_empty: 'Your ElevenLabs credits are used up. Until there are new ones, each device uses its own voice.', el_offline: 'ElevenLabs cannot be reached. Check your connection.', el_busy: 'ElevenLabs is busy right now.', el_rights: 'This key may not do that. In ElevenLabs, allow it to read voices and use text to speech.', el_none: 'There are no voices in this ElevenLabs account.', el_voice: 'This voice is not available any more.', el_other: 'ElevenLabs could not say this.' };
const b64 = u => { let s = ''; const a = new Uint8Array(u); for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
export default app => {
  const { el, btn, store, w, I, t } = app; let share = false, rest = 0, told = 0; const kept = new Map(), made = new Map(), boxes = new Set();
  const on = () => app.isGM && !!E.has() && store.get('eleven', true) && Date.now() > rest; app.elOn = on; app.elHere = () => app.isGM ? on() : share;
  try { for (const k of ['lh.mouth', 'lh.mouthsaid', 'lh.mouthnew']) delete localStorage[k]; globalThis.caches?.delete('wyrd-voice:1')?.catch?.(() => {}); } catch { /* the voices of before leave nothing behind */ }
  app.shared.el = { pack: () => (app.isGM ? on() : share) ? 1 : null, load(d) { share = !!d; if (share) arm(); } };
  const changed = () => { if (app.isGM && app.table) { app.keep(); app.net && app.send(app.pack()); } for (const b of boxes) b.isConnected ? fill(b) : boxes.delete(b); };
  const oops = e => { const c = SAY[e?.code] ? e.code : 'el_other'; if (c === 'el_key' || c === 'el_empty') { rest = Date.now() + 900000; changed(); } if (Date.now() - told > 30000) { told = Date.now(); app.toast(SAY[c], 7000); } };

  // A mini keeps its voice for good: the one that was picked, or the first that fitted.
  const num = s => { let h = 7; for (const c of String(s)) h = h * 31 + c.charCodeAt(0) >>> 0; return h; }, there = id => E.voices().some(v => v.id === id);
  app.elVoice = (m, not) => { const v = app.cast.get(m.id)?.v || {}; if (v.el && !not && there(v.el)) return v.el; const id = E.choose(m.k, app.voiceOf(m).g, num(m.id), not); if (id) app.setCast(m.id, { v: { ...v, el: id } }); return id; };
  const teller = () => { const v = E.has()?.teller; if (v && there(v)) return v; const id = E.choose('teller', '', 0); if (id) E.change({ teller: id }); return id; };

  // Making. Every line once for each language; the same words with the same voice are not paid for twice.
  const key = (id, l) => id + ' ' + l, slot = k => { let q = kept.get(k); if (!q) { q = {}; q.p = new Promise(ok => { q.ok = f => { q.f = f; q.done = true; ok(f); }; }); kept.set(k, q); if (kept.size > 60) kept.delete(kept.keys().next().value); } return q; };
  function sound(text, voice, l) { const k = [voice, E.has().model, l, text].join('|'); let p = made.get(k); if (!p) { p = E.speech(text, voice, l); made.set(k, p); p.catch(() => made.delete(k)); if (made.size > 40) made.delete(made.keys().next().value); } return p; }
  async function make(e, l) {
    const q = slot(key(e.id, l)); if (q.on) return; q.on = true; const m = e.k === 'say' && w.minis.get(e.m), who = () => m ? app.elVoice(m) : teller(), s = E.script(e.t[l], e.v?.m); let f = null;
    try { try { f = await sound(s, who(), l); } catch (x) { if (x.code !== 'el_voice') throw x; const was = who(); await E.refresh(); if (there(was)) throw x; app.toast('One of the voices is gone from ElevenLabs. Another one speaks now.', 6000); f = await sound(s, who(), l); } } catch (x) { oops(x); }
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
    for (;;) { const r = await Promise.race([q.p, new Promise(r => setTimeout(r, 400, 'wait'))]); if (r !== 'wait') return r; if (!asked && !q.at && Date.now() - t0 > 2500) { asked = true; app.send({ t: 'noclip', id: e.id, l }); } if (Date.now() - t0 > (q.at && Date.now() - q.at < 4000 ? 25000 : 12000)) return null; }
  };
  /** Tries a voice out, only here. Costs credits like any other line. */
  app.tryVoice = async (text, m, mood) => { hush(); try { const f = await sound(E.script(text, mood), app.elVoice(m), app.lang); return await play(f, app.voiceRate(m), app.sound.vol || 0.8); } catch (e) { told = 0; oops(e); return false; } };
  const hear = async id => { hush(); const f = await E.preview(id); if (f) play(f, 1, app.sound.vol || 0.8); };
  const short = n => n.split(/ [-–—] /)[0], names = id => E.voices().slice().sort((a, b) => a.n < b.n ? -1 : 1).map(v => { const o = el('option', { value: v.id, selected: v.id === id }); o.textContent = v.n + (v.g ? v.g === 'f' ? ' ♀' : ' ♂' : ''); return o; });
  /** A list to pick a voice from; picking one plays its free sample. */
  app.voicePick = (id, label, set) => { const s = el('select', { className: 'pickv', 'aria-label': label, onchange: () => { set(s.value); hear(s.value); } }, ...names(id)); return s; };
  app.voiceNames = () => E.voices().filter(v => !v.own).map(v => short(v.n)); app.voiceNamed = n => { n = String(n || '').trim().toLowerCase(); return n ? E.voices().find(v => short(v.n).toLowerCase() === n || v.n.toLowerCase() === n)?.id : undefined; };

  // Settings, for the game master.
  const link = (href, textContent, className = '') => el('a', { href, textContent, className, target: '_blank', rel: 'noopener noreferrer' });
  function fill(b) {
    const o = E.has(), say = el('p', { className: 'aisay', role: 'status' }); if (!o) {
      const i = el('input', { id: 'elkey', type: 'password', autocomplete: 'off', spellcheck: false, autocapitalize: 'off' }), go = btn('Connect', async () => { say.textContent = t('Checking the connection…'); go.disabled = true; try { await E.connect(i.value); store.set('eleven', true); rest = 0; arm(); changed(); app.toast('ElevenLabs is connected.'); } catch (e) { go.disabled = false; say.textContent = t(SAY[e?.code] || SAY.el_other) + (e?.more ? ' (' + e.more + ')' : ''); } }, 'btn go');
      return b.replaceChildren(el('p', { textContent: 'Lifelike voices with real feeling for your characters and the narrator, from your ElevenLabs account. Players hear them too and need nothing. Without them, each device speaks with its own voice.' }), el('label', { htmlFor: 'elkey', textContent: 'ElevenLabs key' }), i, el('div', { className: 'line' }, go, link('https://elevenlabs.io/app/settings/api-keys', 'Get a key', 'btn')), say, el('p', { className: 'soft', textContent: 'The key is kept on this device only, encrypted.' }));
    }
    const left = el('p', { className: 'soft', textContent: '…' }), use = el('input', { type: 'checkbox', id: 'eluse' + b.dataset.n, checked: store.get('eleven', true), onchange: () => { store.set('eleven', use.checked); rest = 0; changed(); } }), model = el('select', { className: 'pickv', 'aria-label': 'Model', onchange: () => E.change({ model: model.value }) }, ...E.MODELS.map(([v, n]) => { const q = el('option', { value: v, selected: v === o.model }); q.textContent = n; return q; }));
    E.credits().then(c => { left.textContent = c ? t(`${c.left} of ${c.of} credits left`) : ''; });
    b.replaceChildren(el('label', { htmlFor: use.id, className: 'check' }, use, 'Speak with ElevenLabs'), left, el('b', { textContent: 'Narrator' }), app.voicePick(teller(), 'Narrator', v => E.change({ teller: v })), el('b', { textContent: 'Model' }), model, el('p', { className: 'soft', textContent: 'Every language at the table is made and paid for separately. Lines typed by players use the voice of the device.' }), el('div', { className: 'line' }, btn('Remove the key', async () => { await E.off(); changed(); app.toast('Disconnected.'); }, 'btn')));
  }
  let n = 0; app.voiceBox = () => { const b = el('div', { className: 'mouth' }); b.dataset.n = n++; boxes.add(b); fill(b); return b; };
  app.menu.push(() => app.isGM ? [el('h3', { textContent: 'Voices' }), app.voiceBox()] : null);
  app.on('open', () => { kept.clear(); }); (async () => { await E.wake(); if (E.has()) { arm(); changed(); } })();
  if (new URLSearchParams(location.search).has('debug')) app.elDebug = { E, kept, stop }; void I; void speak;
};
