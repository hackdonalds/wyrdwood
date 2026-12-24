// The languages of the game. The code says everything in English; this turns it into the language of the device just before it is shown.
// To add a language: a line in LANGS, and a file next to this one with the same keys as tr.js. A key that is missing stays English.
//   'Undo': 'Geri al'                       a text as it is in the code
//   '{0} joined': '{0} katıldı'             a text with something filled in; what is filled in is looked up as well
//   '{0} minis': '{0} {0:mini|minis|minių}'   the form that goes with a number, in the order of Intl.PluralRules (one, few, many, other)
export const LANGS = { en: { n: 'English', v: 'en-GB' }, tr: { n: 'Türkçe', v: 'tr-TR' }, lt: { n: 'Lietuvių', v: 'lt-LT' } };
const files = import.meta.glob(['./*.js', '!./index.js'], { import: 'default' });
const saved = (() => { try { return JSON.parse(localStorage.getItem('lh.lang')); } catch { return null; } })();
export const lang = [saved, ...(navigator.languages || [navigator.language]).map(l => String(l).slice(0, 2).toLowerCase())].find(l => Object.hasOwn(LANGS, l)) || 'en';
export const setLang = l => { try { localStorage.setItem('lh.lang', JSON.stringify(l)); } catch { /* not kept, so nothing changes */ } location.reload(); };
document.documentElement.lang = lang;

let words = {}; if (files[`./${lang}.js`]) try { words = await files[`./${lang}.js`](); } catch (e) { console.warn('language not loaded', e); }
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), forms = new Intl.PluralRules(lang), ORDER = ['zero', 'one', 'two', 'few', 'many', 'other'].filter(c => forms.resolvedOptions().pluralCategories.includes(c));
const shapes = Object.entries(words).filter(([k]) => k.includes('{0}')).map(([k, v]) => { const at = []; return { re: new RegExp('^' + k.split(/(\{\d\})/).map(p => /^\{\d\}$/.test(p) ? (at.push(+p[1]), '([^]+?)') : esc(p)).join('') + '$'), at, v, n: k.replace(/\{\d\}/g, '').length }; }).sort((a, b) => b.n - a.n);
let names = {}; /** Names of this table, such as minis and places: { name: { lang: text } }. They win over the game's own words. */
export const learn = o => { names = o || {}; kept.clear(); };
const kept = new Map(), missed = new Set(); export const misses = () => [...missed];
/** A text of the game in the language of this device. Names and other texts that are not in the list come back as they are. */
export function t(s) {
  if (typeof s !== 'string') return s; if (Object.hasOwn(names, s)) return names[s][lang] || s; if (lang === 'en' || !/\p{L}{2}/u.test(s)) return s; if (Object.hasOwn(words, s)) return words[s]; let r = kept.get(s); if (r !== undefined) return r; r = s;
  const lead = /^\s*/.exec(s)[0], tail = /\s*$/.exec(s)[0], core = s.trim(), num = /^(.*\p{L}) (\d+)$/u.exec(core);
  if (core !== s) r = lead + t(core) + tail; else if (/^\d+ [^,]+(, \d+ [^,]+)+$/.test(core)) r = core.split(', ').map(t).join(', '); // 3 houses, 2 minis
  else { const q = shapes.map(p => [p, p.re.exec(s)]).find(q => q[1]); if (q) { const got = {}; q[0].at.forEach((n, i) => { got[n] = q[1][i + 1]; }); r = q[0].v.replace(/\{(\d)(?::([^}]*))?\}/g, (_, n, f) => f ? f.split('|')[ORDER.indexOf(forms.select(parseInt(got[n]) || 0))] ?? f.split('|').at(-1) : t(got[n] ?? '')); } else if (num && Object.hasOwn(words, num[1])) r = words[num[1]] + ' ' + num[2]; else missed.add(s); }
  if (kept.size > 4000) kept.clear(); kept.set(s, r); if (r !== s) kept.set(r, r); return r;
}
/** The same for markup: only what stands between the tags. */
export const tHtml = h => lang === 'en' || typeof h !== 'string' ? h : h.split(/(<[^>]*>)/).map(p => p[0] === '<' ? p : t(p)).join('');
/** Which of these texts { en: …, tr: … } to show here. */
export const mine = (o, from = 'en') => o?.[lang] || o?.[from] || o?.en || Object.values(o || {})[0] || '';
