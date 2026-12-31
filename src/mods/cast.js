// The cast: who a mini of the GM is, how it talks and how it sounds. The GM decides.
import './cast.css';
import { canSpeak, speak, hush } from '../voice/say.js';
import { set as put } from '../voice/marks.js';
import { MOODS, SOUNDS } from '../voice/moods.js';
const KINDS = { knight: { p: 0.85, r: 0.95 }, mage: { p: 1, r: 0.88 }, goblin: { p: 1.6, r: 1.18 }, skeleton: { p: 0.5, r: 0.82 }, golem: { p: 0.3, r: 0.68 }, ranger: { p: 1.15, r: 1, g: 'f' }, rogue: { p: 0.95, r: 1.1 }, dwarf: { p: 0.65, r: 0.95, g: 'm' }, priest: { p: 0.9, r: 0.85, g: 'm' }, bard: { p: 1.2, r: 1.12, g: 'm' }, farmer: { p: 0.95, r: 0.95, g: 'm' }, villager: { p: 1.15, r: 1.02, g: 'f' }, innkeeper: { p: 0.75, r: 1, g: 'm' }, merchant: { p: 1.05, r: 1.18, g: 'm' }, guard: { p: 0.75, r: 0.95, g: 'm' }, queen: { p: 1.05, r: 0.85, g: 'f' }, orc: { p: 0.45, r: 0.9, g: 'm' }, ghost: { p: 1.35, r: 0.72, g: 'f' }, wolf: { p: 0.35, r: 0.9 }, spider: { p: 1.5, r: 0.8 }, bear: { p: 0.4, r: 0.75 }, troll: { p: 0.3, r: 0.72, g: 'm' }, dragon: { p: 0.25, r: 0.78 }, sorceress: { p: 1.1, r: 0.95, g: 'f' }, santa: { p: 0.6, r: 0.88, g: 'm' }, rudolph: { p: 1.3, r: 1.08 } };
export default function cast(app) {
  const { w, el, btn, I } = app, all = new Map(), id = v => typeof v === 'string' && v.length <= 12, seed = m => parseInt(String(m.id).replace(/[^0-9a-z]/gi, '').slice(-3) || '1', 36) % 90;
  app.cast = all; app.voiceOf = m => { return { ...(KINDS[m.k] || { p: 1, r: 1 }), s: seed(m), ...all.get(m.id)?.v }; };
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
