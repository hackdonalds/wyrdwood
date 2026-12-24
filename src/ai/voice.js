// Speaking and listening with what the device has: its own voices, and its own speech recognition. English can have better voices, see voice/mouth.js.
import { LANGS, lang } from '../i18n/index.js';
import * as mouth from '../voice/mouth.js';
import { MOODS, parts } from '../voice/marks.js';
export { MOODS };
const synth = window.speechSynthesis, Ear = window.SpeechRecognition || window.webkitSpeechRecognition; let voices = [], open = false;
const list = () => { try { voices = synth?.getVoices() || []; } catch { voices = []; } }; list(); synth?.addEventListener?.('voiceschanged', list);
// Phones only speak after a touch: the first one says nothing, very quietly.
if (synth) addEventListener('pointerup', () => { if (open) return; open = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } catch { /* no voices here */ } }, { once: true, capture: true });
const fit = l => (voices.length || list(), voices).filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(l));
export const canSpeak = (l = lang) => l === 'en' && mouth.ready() || !!synth && fit(l).length > 0, canHear = !!Ear;
const WOMAN = /female|woman|zira|samantha|yelda|emel|ona|hazel|susan|kate|serena|fiona|moira|tessa|libby|sonia|aria|jenny/i, MAN = /\bmale|\bman\b|david|daniel|mark|george|leonas|ahmet|tolga|ryan|arthur|oliver|guy|cem/i;
/** Says a text, which may hold moods such as [angry]. v: { p: pitch 0.3–1.9, r: pace 0.6–1.6, g: 'f' | 'm', s: any number that picks one of the voices, n: one of the better voices, m: mood }. Resolves when it is said, or at once when it cannot be. */
export async function speak(text, v = {}, l = lang, vol = 1) {
  const l1 = parts(text, v.m); if (!l1.length) return false; if (l === 'en' && mouth.ready() && !document.hidden && await mouth.say(l1, v, vol)) return true;
  const me = ++turn; let ok = false; for (const q of l1) { if (me !== turn) return true; ok = await one(q.s, { ...v, m: q.m }, l, vol) || ok; } return ok;
}
let turn = 0; function one(text, v, l, vol) {
  const [mp, mr] = MOODS[v.m] || [1, 1];
  return new Promise(ok => {
    const all = fit(l); if (!synth || !all.length || document.hidden) return ok(false); const g = v.g === 'f' ? all.filter(q => WOMAN.test(q.name)) : v.g === 'm' ? all.filter(q => MAN.test(q.name)) : [], pool = g.length ? g : all.filter(q => q.localService).length ? all.filter(q => q.localService) : all;
    const u = new SpeechSynthesisUtterance(text); u.voice = pool[Math.abs(v.s | 0) % pool.length]; u.lang = u.voice.lang; u.pitch = Math.min(2, Math.max(0.1, (v.p ?? 1) * mp * (v.g === 'f' && !g.length ? 1.25 : v.g === 'm' && !g.length ? 0.8 : 1))); u.rate = Math.min(2, Math.max(0.5, (v.r ?? 1) * mr)); u.volume = vol;
    const end = s => { clearTimeout(late); ok(s); }, late = setTimeout(() => { synth.cancel(); end(false); }, 4000 + text.length * 160); u.onend = () => end(true); u.onerror = () => end(false); try { synth.speak(u); } catch { end(false); } // some engines never say that they are done
  });
}
export const hush = () => { turn++; mouth.stop(); try { synth?.cancel(); } catch { /* nothing to stop */ } };
/** Listens once. on(text, done) hears what is understood so far. Returns a function that stops. */
export function listen(on, bad) {
  const r = new Ear(); let all = ''; r.lang = LANGS[lang].v; r.interimResults = true; r.continuous = false; r.onresult = e => { all = [...e.results].map(q => q[0].transcript).join(''); on(all, false); }; r.onerror = e => bad?.(e.error); r.onend = () => on(all, true); hush(); r.start(); return () => { try { r.stop(); } catch { /* already over */ } };
}
