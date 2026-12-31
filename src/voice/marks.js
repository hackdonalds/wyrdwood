// Moods in a text: "[angry] Get out! [whispering] They are listening." A mark holds until the next one. Readers never see them; they are only heard.
import { t } from '../i18n/index.js';
import { TAGS } from './moods.js';
const ALSO = { merry: 'happy happily joyful cheerful amused smiling', excited: 'enthusiastic eager', angry: 'anger angrily furious mad growling', afraid: 'fear scared frightened fearful terrified nervous nervously', sad: 'sadly sadness sorrowful', whispering: 'whisper whispers quiet quietly softly', shouting: 'shout shouts yelling yells loud loudly', laughing: 'laugh laughs laughter chuckles', surprised: 'surprise shocked astonished', proud: 'pride proudly', tender: 'gentle gently kind kindly loving warm warmly', disgusted: 'disgust', weary: 'tired exhausted helpless', calm: 'normal neutral calmly', sighing: 'sigh sighs', coughing: 'cough coughs', crying: 'cry cries sobbing sobs weeping', screaming: 'scream screams', humming: 'hum hums', sniffing: 'sniff sniffs' };
const WORDS = new Map(TAGS.flatMap(m => [m, ...ALSO[m].split(' ')].map(w => [w, m]))), big = m => m[0].toUpperCase() + m.slice(1), low = s => s.trim().toLocaleLowerCase(document.documentElement.lang || 'en'), which = s => WORDS.get(s.trim().toLowerCase()) || TAGS.find(m => low(t(big(m))) === low(s));
const TAG = /\[([^[\]\n]{2,24})\]\s*/g;
/** The name of a mood as this reader writes it. */
export const label = m => t(big(m));
/** Marks in the reader's language become the ones every device knows. Other things in brackets stay as they are. */
export const tidy = s => String(s).replace(TAG, (a, w) => { const m = which(w); return m ? `[${m}] ` : a; });
/** The text without its marks. */
export const plain = s => String(s ?? '').replace(TAG, (a, w) => which(w) ? '' : a).trim();
/** What is said in which mood, one after the other. m: the mood it begins with. */
export function parts(s, m = '') { const o = []; let at = 0, now = m === 'calm' ? '' : m; const add = q => { q = q.trim(); if (q) o.push({ s: q, m: now }); }; for (const q of String(s).matchAll(TAG)) { const k = which(q[1]); if (!k) continue; add(s.slice(at, q.index)); at = q.index + q[0].length; now = k === 'calm' ? '' : k; } add(s.slice(at)); return o; }
/** Sets the mood of the sentence at place i of a text. Returns the new text. */
export function set(s, i, m) { let a = 0; for (const q of s.matchAll(/[.!?…]+["'”’]?\s+/g)) { const e = q.index + q[0].length; if (e <= i && s.slice(e).trim()) a = e; } const head = s.slice(0, a), rest = s.slice(a).replace(/^\s*\[([^[\]\n]{2,24})\]\s*/, (x, w) => which(w) ? '' : x); return head + (m === 'calm' && !parts(head).at(-1)?.m ? '' : `[${low(label(m))}] `) + rest; }
