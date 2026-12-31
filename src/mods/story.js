// What is told at the table: narration, minis that speak, letters and clues, and what players say. Every line is kept once per language ({ en: …, tr: … }),
// and each device shows and reads out its own. What an agent tells comes in every language of the table; what somebody typed stays as it was written.
//   e = { id, k: 'tell' | 'say' | 'talk' | 'note', at, l: language it was written in, t: { lang: text }, h?: { lang: title }, who?, m?: mini, v?: voice, by?: player, to?: [players] }
import './story.css';
import { speak, hush, canSpeak, canHear, listen } from '../voice/say.js';
import { plain, tidy } from '../voice/marks.js';
const TELLER = { p: 0.85, r: 0.95 }, MAX = 1200, KEEP = 80, KINDS = ['tell', 'say', 'talk', 'note'], LANG = /^[a-z]{2}$/;
export default function story(app) {
  const { el, btn, w, stage, store, I, t, lang } = app, svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`;
  I.story = svg('M4 3.500h6.500L12 5l1.500-1.500H20v15h-6L12 20.500l-2-2H4zm2 2.200v10.600h4.200l.7.600V6.800L9.800 5.700zm12 0h-3.800l-1.100 1.100v10.100l.700-.600H18z'); I.speak = svg('M3 4h18v12.500h-9L6.500 21v-4.500H3zm3.500 3.500v2.200h11V7.500zm0 4v2.200H14v-2.200z'); I.loud = svg('M3 9h4l5-5v16l-5-5H3zm11.500-1.500a6 6 0 0 1 0 9l-1.300-1.600a4 4 0 0 0 0-5.800zM17 4.500a10 10 0 0 1 0 15l-1.300-1.700a7.800 7.800 0 0 0 0-11.600z'); I.quiet = svg('M3 9h4l5-5v16l-5-5H3zm11.400-.100L16 7.300l2 2 2-2 1.600 1.600-2 2 2 2-1.600 1.600-2-2-2 2-1.600-1.600 2-2z'); I.mic = svg('M12 2.500a3.300 3.300 0 0 1 3.300 3.300v5.400a3.300 3.300 0 0 1-6.600 0V5.800A3.300 3.300 0 0 1 12 2.500zM5.200 10.500h2.300a4.500 4.500 0 0 0 9 0h2.300a6.800 6.800 0 0 1-5.600 6.700v2.300h3v2.200H7.800v-2.200h3v-2.300a6.800 6.800 0 0 1-5.600-6.700z'); I.letter = svg('M3 5h18v14H3zm2.200 3v8.800h13.600V8L12 13zm1.500-.800L12 11l5.300-3.800z');
  let log = [], queue = [], on = null, loud = store.get('voice', true); const seen = new Set();
  const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n) : '', texts = (o, n) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 12).filter(([k, v]) => LANG.test(k) && str(v, n)).map(([k, v]) => [k, str(v, n)]));
  const id = v => typeof v === 'string' && v.length > 0 && v.length <= 12, voice = v => v && typeof v === 'object' ? { ...(app.num(v.p, 0.1, 2) ? { p: v.p } : {}), ...(app.num(v.r, 0.4, 2) ? { r: v.r } : {}), ...(v.g === 'f' || v.g === 'm' ? { g: v.g } : {}), ...(app.int(v.s, 0, 99) ? { s: v.s } : {}), ...(/^[a-z]{2,12}$/.test(v.m) ? { m: v.m } : {}) } : undefined;
  function clean(e) { if (!e || !id(e.id) || !KINDS.includes(e.k)) return null; const q = texts(e.t, MAX); if (!Object.keys(q).length) return null; const h = texts(e.h, 80); return { id: e.id, k: e.k, at: Number.isFinite(e.at) ? Math.min(e.at, Date.now() + 5000) : Date.now(), l: LANG.test(e.l) ? e.l : Object.keys(q)[0], t: q, ...(Object.keys(h).length ? { h } : {}), ...(str(e.who, 40) ? { who: str(e.who, 40) } : {}), ...(id(e.m) ? { m: e.m } : {}), ...(e.v ? { v: voice(e.v) } : {}), ...(/^[0-9a-f]{64}$/.test(e.by) ? { by: e.by } : {}), ...(Array.isArray(e.to) ? { to: e.to.filter(p => /^[0-9a-f]{64}$/.test(p)).slice(0, 20) } : {}) }; }
  const full = e => app.inMine(e.t, e.l), here = (e, f = 't') => plain(app.inMine(e[f], e.l)), name = e => e.who ? t(e.who) : '', sees = m => m && (app.isGM || !w.hidden(m, app.me));

  // Keeping it: the last lines travel with the scene for those who come later; each device keeps its own longer list.
  const save = () => { if (app.table) store.set('tale.' + app.table.key, log.slice(-KEEP)); };
  app.shared.story = { pack() { let n = 5000; const l = []; for (const e of log.filter(e => !e.to).slice(-10).reverse()) { n -= JSON.stringify(e).length; if (n < 0) break; l.unshift(e); } return l.length ? l : null; }, load(d) { if (Array.isArray(d)) for (const q of d.slice(-10)) { const e = clean(q); if (e && !e.to) put(e, false); } } };
  app.on('open', () => { stop(); log = (store.get('tale.' + app.table.key, []) || []).map(clean).filter(Boolean); seen.clear(); for (const e of log) seen.add(e.id); });
  function put(e, live = true) { if (seen.has(e.id)) return; seen.add(e.id); log.push(e); log.sort((a, b) => a.at - b.at); log = log.slice(-KEEP); save(); if (live) { if (e.k === 'talk') { if (queue.filter(q => q.k === 'talk').length < 3) queue.push(e); } else { const i = queue.findIndex(q => q.k === 'talk'); i < 0 ? queue.push(e) : queue.splice(i, 0, e); } next(); } redraw(); app.emit('tale', e, live); }

  // Messages. Only the GM tells; players talk, and only for the minis they play.
  app.msg.tale = (m, from, gm) => { const e = gm && clean(m.e); if (e) put(e); };
  const pace = new Map(), calmDown = from => { const n = Date.now(), l = (pace.get(from) || []).filter(t => n - t < 60000); if (l.length >= 25) return true; l.push(n); pace.set(from, l); return false; }; // nobody floods the table
  app.msg.talk = (m, from) => { if (!id(m.id) || seen.has(m.id) || calmDown(from)) return; // an id that is known is never touched
    const q = w.minis.get(m.m), mini = q && q.o === from ? q : null, e = clean({ id: m.id, k: 'talk', l: m.l, t: { [m.l]: str(m.s, 400) }, by: from, m: mini?.id, who: mini ? mini.n : app.people.get(from)?.n || 'Player', at: Date.now() }); if (!e) return; put(e); if (app.isGM) app.emit('talk', e, id(m.to) ? m.to : ''); };
  const newId = () => Math.random().toString(36).slice(2, 11);
  /** The GM tells something. o: { k, t: { lang: text } or a text, h, m, who, v, to }. to: only these players get it. */
  app.tell = o => {
    const as = v => v === undefined ? undefined : typeof v === 'string' ? { [lang]: tidy(v) } : v, e = clean({ ...o, id: newId(), at: Date.now(), t: as(o.t), h: as(o.h), l: typeof o.t === 'string' || o.t?.[lang] ? lang : undefined }); if (!e || !app.isGM) return null;
    put(e); if (e.to) for (const p of e.to) app.send({ t: 'tale', e }, p); else { app.send({ t: 'tale', e }); app.persist(); } return e;
  };
  app.talk = (s, m, to) => { s = str(tidy(s), 400); if (!plain(s)) return; if (!s) return; const e = clean({ id: newId(), k: 'talk', l: lang, t: { [lang]: s }, by: app.me, m: m?.id, who: m ? m.n : app.myName, at: Date.now() }); put(e); app.send({ t: 'talk', id: e.id, s, l: lang, m: m?.id, to }); };
  app.taleLog = () => log; app.stopTale = () => stop();

  // Showing it, one after the other: over the head of the mini that speaks, or on a slip of paper above the tools.
  const slip = el('div', { id: 'tale', hidden: true, role: 'status' }); document.body.append(slip); let clock = 0;
  function next() {
    if (on || !queue.length || document.body.classList.contains('film')) { if (queue.length && !on) { clearTimeout(clock); clock = setTimeout(next, 600); } return; } const e = queue.shift(); if (e.k === 'note') return letter(e);
    const m = w.minis.get(e.m), over = sees(m) && e.k !== 'tell', text = el('p'), who = over || !e.who ? null : el('b', { textContent: name(e) }), ear = btn(loud ? I.loud : I.quiet, x => { x.stopPropagation(); loud = !loud; store.set('voice', loud); ear.innerHTML = loud ? I.loud : I.quiet; ear.setAttribute('aria-pressed', loud); if (!loud) { hush(); } }, 'ear', 'Read aloud'); ear.setAttribute('aria-pressed', loud);
    slip.className = e.k + (over ? ' over' : ''); slip.replaceChildren(el('div', {}, ...[who, text].filter(Boolean)), ...(canSpeak() ? [ear] : [])); slip.hidden = false; slip.style.transform = slip.style.bottom = ''; slip.classList.remove('in'); void slip.offsetWidth; slip.classList.add('in');
    const me = on = { e, m: over ? e.m : null, box: slip.firstChild, t0: Date.now(), mine: false, fill() { text.textContent = here(e); app.emit('say', (e.who ? name(e) + ': ' : '') + here(e), 'tale'); } }; me.fill(); place(); scroll();
    if (over && stage.director.on && !app.act && !document.activeElement?.matches('input,textarea')) app.lookAt(m); const s = here(e), read = 1800 + s.length * 58, t0 = Date.now(), own = e.by === app.me;
    (async () => { let said = false; if (loud && !own) { app.sound.duck(true); said = await speak(full(e), e.v || (e.k === 'tell' ? TELLER : { s: parseInt((e.by || e.m || '0').slice(0, 4), 36) % 90 }), e.t[lang] ? lang : e.l, app.sound.vol || 0.8); app.sound.duck(false); } if (on === me) clock = setTimeout(() => on === me && done(), Math.max(said ? 500 : 0, read - (Date.now() - t0))); })();
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); function done() { clearTimeout(clock); const r = on?.m && stage.minis.get(on.m); if (r) { r.tip.rotation.z = 0; stage.dirty = true; } on = null; slip.hidden = true; next(); } function stop() { queue = []; hush(); if (on) done(); }
  for (const k of ['touchmove', 'wheel']) slip.addEventListener(k, () => { if (on) on.mine = true; }, { passive: true });
  slip.onclick = () => { if (!on) return; hush(); app.sound.duck(false); done(); };
  function place() {
    if (!on) return; if (!on.m) return void (slip.style.bottom = innerHeight - app.deck() + 8 + 'px'); const r = stage.minis.get(on.m); if (!r) return; if (!calm.matches) { r.tip.rotation.z = Math.sin(performance.now() / 95) * 0.045; stage.dirty = true; }
    // over the head when there is room for it, else at the feet; never over the face. A long text gets a few lines and moves along
    const p = stage.project(r.root.position, app.tallness(w.minis.get(on.m)?.k) + 0.6), foot = stage.project(r.root.position).y + 22, top = $top(), room = p.y - 12 - top - 19, below = app.deck() - 8 - foot - 19, under = room < 44 && below > room, W = slip.offsetWidth, x = Math.min(innerWidth - W - 8, Math.max(8, p.x - W / 2));
    slip.style.setProperty('--room', Math.round(Math.max(42, Math.min(84, under ? below : room))) + 'px'); slip.classList.toggle('under', under); const H = slip.offsetHeight, y = under ? Math.min(foot, app.deck() - 8 - H) : Math.max(top, p.y - H - 12); slip.style.transform = `translate(${x}px,${y}px)`; slip.style.setProperty('--tail', Math.min(W - 18, Math.max(18, p.x - x)) + 'px');
  }
  const $top = () => { const q = document.getElementById('turnbar'), b = q && !q.hidden && q.getBoundingClientRect(); return Math.max(64, b && b.width ? b.bottom + 6 : 0); };
  let roll = 0; const scroll = () => { clearInterval(roll); roll = setInterval(() => { const q = on?.box; if (!on) return clearInterval(roll); if (!q || on.mine || q.scrollHeight <= q.clientHeight + 2) return; const t = Date.now() - on.t0, all = Math.max(1, 58 * q.textContent.length - 2600); q.scrollTop = (q.scrollHeight - q.clientHeight) * Math.min(1, Math.max(0, t - 1500) / all); }, 60); }; // unless somebody scrolls by hand
  app.on('frame', place);
  function letter(e) { app.stage.snd('place', { v: 0.6 }); const b = btn(I.letter + '<span></span>', () => { b.closest('#toast>div')?.remove(); read(e); }, 'letter'); b.lastChild.textContent = here(e, 'h') || t('A letter for you'); app.toast([b], 15000, 'slip'); on = null; next(); }
  function read(e) { const say = canSpeak() ? btn(I.loud + 'Read aloud', () => { hush(); speak(full(e), e.v || {}, e.t[lang] ? lang : e.l, app.sound.vol || 0.8); }, 'btn') : null; app.sheet(here(e, 'h') || 'A letter', el('div', { className: 'parch' }, ...here(e).split('\n').filter(Boolean).map(s => el('p', { textContent: s }))), el('div', { className: 'line' }, say)); app.$('sheet').addEventListener('close', hush, { once: true }); }

  // The book: everything told so far, and a line to add your own.
  let redraw = () => {}; const again = e => { hush(); return speak(full(e), e.v || (e.k === 'tell' ? TELLER : {}), e.t[lang] ? lang : e.l, app.sound.vol || 0.8); };
  function book() {
    const list = el('div', { className: 'tales' }); redraw = () => { if (!list.isConnected || !app.$('sheet').open) return void (redraw = () => {}); fill(); }; const fill = () => { list.replaceChildren(...(log.length ? log.map(e => { const b = btn('<b></b><span></span>', () => e.k === 'note' ? read(e) : again(e), 'tl ' + e.k); b.firstChild.textContent = e.k === 'note' ? here(e, 'h') || t('A letter') : name(e) || t(e.k === 'tell' ? 'The story' : 'Player'); b.lastChild.textContent = here(e); return b; }) : [el('p', { textContent: 'Nothing has been told yet.' })])); list.lastElementChild?.scrollIntoView({ block: 'nearest' }); };
    const kid = app.isGM ? line('Tell the players something', s => app.tell({ k: 'tell', t: s })) : line('Say something', s => app.talk(s, own()));
    const voice = el('input', { type: 'checkbox', id: 'voice', checked: loud, onchange: () => { loud = voice.checked; store.set('voice', loud); if (!loud) hush(); } });
    app.sheet('Story', list, kid, canSpeak() ? el('label', { htmlFor: 'voice', className: 'check' }, voice, 'Read aloud') : null, el('p', { className: 'soft', textContent: 'What Claude tells, everyone reads in their own language.' })); fill();
  }
  const own = () => { const m = w.minis.get(app.selected); return m && m.o === app.me ? m : [...w.minis.values()].find(m => m.o === app.me); };
  /** A text field with a microphone and a send button. */
  function line(label, send, first = '') {
    const i = el('textarea', { rows: 1, maxLength: 1000, value: first, placeholder: label, 'aria-label': label, className: 'say1', enterKeyHint: 'send', autocomplete: 'off' }), grow = () => { i.style.height = 'auto'; i.style.height = Math.min(120, i.scrollHeight + 2) + 'px'; }, go = () => { const s = i.value.trim(); if (!s) return i.focus(); if (send(s) !== false) { i.value = ''; grow(); } };
    i.oninput = grow; i.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); go(); } }; let stopEar = null; const mic = canHear ? btn(I.mic, () => { if (stopEar) return stopEar(); mic.classList.add('on'); const was = i.value.trim(); try { stopEar = listen((s, end) => { i.value = [was, s].filter(Boolean).join(' '); grow(); if (end) { stopEar = null; mic.classList.remove('on'); } }, e => { if (e === 'not-allowed' || e === 'service-not-allowed') app.toast('The microphone is not allowed. You can change that in the settings of your browser.', 6000); }); } catch { stopEar = null; mic.classList.remove('on'); } }, 'mic', 'Speak') : null;
    const box = el('div', { className: 'say' }, i, mic, btn(I.arrow, go, 'send', 'Send')); box.field = i; return box;
  }
  app.sayLine = line; app.storyBook = book;
  app.tools.push({ sky: true, id: 'story', icon: 'story', name: 'Story', about: 'What was told and said, in your own language.', open: book });
  // On the panel of a mini: your own speaks for you; any other can be spoken to.
  app.hero.push((m, mine) => app.isGM ? null : btn(I.speak + `<span>${mine ? 'Speak' : 'Talk'}</span>`, () => { const l = line(mine ? 'Say something' : 'What do you say?', s => { app.talk(s, own(), mine ? undefined : m.id); app.$('sheet').close(); }); app.sheet(mine ? m.n : `Talk to ${t(m.n)}`, l); l.field.focus(); }, 'ntb', mine ? 'Say something' : 'Talk'));
}
