// The cast: who a mini of the GM is, how it talks and how it sounds. The GM decides.
import './cast.css';
import { canSpeak, speak, hush } from '../voice/say.js';
import { set as put } from '../voice/marks.js';
import { MOODS, SOUNDS } from '../voice/moods.js';
import { voiceOf } from '../table/cast.js';
export default function cast(app) {
  const { w, el, btn, I } = app, all = new Map(), id = v => typeof v === 'string' && v.length <= 12;
  app.cast = all; app.voiceOf = m => voiceOf(m, all.get(m.id)?.v);
  app.secret.cast = { pack() { for (const i of all.keys()) if (!w.minis.has(i)) all.delete(i); return all.size ? [...all] : null; }, load(d) { all.clear(); for (const q of Array.isArray(d) ? d.slice(0, 100) : []) if (Array.isArray(q) && id(q[0]) && q[1] && typeof q[1] === 'object') all.set(q[0], { ...(typeof q[1].p === 'string' ? { p: q[1].p.slice(0, 600) } : {}), ...(q[1].v ? { v: { ...(app.num(q[1].v.p, 0.1, 2) ? { p: q[1].v.p } : {}), ...(app.num(q[1].v.r, 0.4, 2) ? { r: q[1].v.r } : {}), ...(q[1].v.g === 'f' || q[1].v.g === 'm' ? { g: q[1].v.g } : {}) } } : {}) }); } };
  app.setCast = (i, c) => { all.set(i, { ...(all.get(i) || {}), ...c }); app.persist(); };
  /** A mini of the GM says something. t: a text, or { lang: text }. */
  app.utter = (m, t, mood) => app.tell({ k: 'say', t, m: m.id, who: m.n, v: { ...app.voiceOf(m), ...(MOODS[mood] ? { m: mood } : {}) } });

  app.on('talk', (e, to) => { // somebody speaks to a mini of the GM
    const m = app.isGM && e.by !== app.me && w.minis.get(to); if (!m || m.o) return;
    const b = btn(I.speak + '<span></span>', () => { b.closest('#toast>div')?.remove(); open(m); }, 'letter'); b.lastChild.textContent = app.t(`Answer as ${m.n}`); app.toast([b], 12000, 'slip');
  });

  function open(m) {
    const v = () => app.voiceOf(m), c = () => all.get(m.id) || {}, line = app.sayLine('What it says', s => { app.utter(m, s); app.$('sheet').close(); }); let at = 0;
    const f = line.field; for (const k of ['keyup', 'pointerup', 'input', 'select']) f.addEventListener(k, () => { at = f.selectionStart; });
    const moods = el('div', { className: 'moods', role: 'group', 'aria-label': 'Mood' }, ...['calm', ...Object.keys(MOODS), ...SOUNDS].map(k => btn(k[0].toUpperCase() + k.slice(1), () => { const was = f.value, end = was.length - at; f.value = put(was, at, k); f.oninput(); at = Math.max(0, f.value.length - end); if (canSpeak()) sample(); })));
    const who = el('textarea', { className: 'note', id: 'castp', 'aria-label': 'Who it is and how it talks', rows: 3, maxLength: 600, value: c().p || '', placeholder: 'Gruff and tired. Short sentences. Calls everybody "lad". Knows who stole the crown.', onchange: () => app.setCast(m.id, { p: who.value.trim() }) });
    const slide = (i, label, k, a, b) => { const s = el('input', { type: 'range', id: i, min: a, max: b, step: 0.05, value: v()[k], className: 'vol', oninput: () => app.setCast(m.id, { v: { ...(c().v || {}), [k]: +s.value } }), onchange: () => sample() }); return el('div', { className: 'knob' }, el('label', { htmlFor: i, textContent: label }), s); };
    const sample = () => { hush(); const e = app.taleLog().findLast(e => e.m === m.id), q = (line.field.value.trim() || (e ? app.inMine(e.t, e.l) : app.t('Who goes there? Speak, stranger.'))).slice(0, 160); speak(q, v(), app.lang, app.sound.vol || 0.8); }, g = el('div', { className: 'line' }), drawG = () => g.replaceChildren(...[['', 'Any voice'], ['f', 'Woman'], ['m', 'Man']].map(([k, n]) => btn(n, () => { const q = { ...(c().v || {}) }; if (k) q.g = k; else delete q.g; app.setCast(m.id, { v: q }); drawG(); sample(); }, 'btn' + ((c().v?.g || '') === k ? ' go' : ''))), btn(I.loud, sample, 'btn', 'Listen')); drawG();
    app.sheet(m.n, line, moods, el('p', { className: 'soft', textContent: 'A mood holds from its place on. You can also type it: [angry] Get out! [whispering] Please.' }), el('h3', { textContent: 'Who it is and how it talks' }), who, ...(canSpeak() ? [el('h3', { textContent: 'Voice' }), slide('castp1', 'Deep to high', 'p', 0.3, 1.9), slide('castr', 'Slow to quick', 'r', 0.6, 1.6), g] : [])); if (matchMedia('(pointer: fine)').matches) line.field.focus();
  }
  app.castSheet = open; app.hero.push(m => app.isGM && !m.o ? btn(I.speak + '<span>Speak</span>', () => open(m), 'ntb', 'Let it speak') : null);
}
