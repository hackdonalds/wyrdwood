// Voices from ElevenLabs, on the game master's account. The key never leaves this device, except to ElevenLabs itself, and is locked away like the key of the AI.
import { box, Oops } from '../ai/link.js';
import { parts } from './marks.js';
const API = 'https://api.elevenlabs.io', FORMAT = 'mp3_24000_48';
export const MODELS = [['eleven_v4_turbo', 'Eleven v4 Turbo'], ['eleven_v4', 'Eleven v4']];
// Our moods as their tags.
const TAG = { calm: 'calm', merry: 'happy', excited: 'excited', angry: 'angry', afraid: 'scared', sad: 'sad', whispering: 'whispers', shouting: 'shouting', laughing: 'laughs', surprised: 'surprised', proud: 'proud', tender: 'gently', disgusted: 'disgusted', weary: 'tired', sighing: 'sighs', coughing: 'coughs', crying: 'crying', screaming: 'screams', humming: 'hums', sniffing: 'sniffs' };
/** A text with marks as they write it. m: the mood it begins with. */
export const script = (s, m) => { let was = ''; return parts(s, m).map(q => { const t = q.m ? `[${TAG[q.m]}] ` : was ? '[calm] ' : ''; was = q.m; return t + q.s; }).join(' '); };
let now = null; // { key, model, voices: [{ id, n, g, a, d, own, url }], at }
export const has = () => now, voices = () => now?.voices || [];
async function call(path, o = {}, key = now?.key) {
  let r; const stop = new AbortController(), T = setTimeout(() => stop.abort(), 30000); try { r = await fetch(API + path, { ...o, signal: stop.signal, headers: { 'xi-api-key': key, ...(o.body ? { 'Content-Type': 'application/json' } : {}) } }); if (r.ok) return o.body ? await r.arrayBuffer() : await r.json(); } catch { throw new Oops('el_offline'); } finally { clearTimeout(T); }
  const d = await r.json().catch(() => ({})), c = String(d.detail?.code || d.detail?.status || ''), m = String(d.detail?.message || ''); console.warn('ElevenLabs refused', r.status, c, m.slice(0, 200));
  throw new Oops(/quota|credit/.test(c) || r.status === 402 ? 'el_empty' : /voice/.test(c) || r.status === 404 ? 'el_voice' : r.status === 429 || r.status >= 500 ? 'el_busy' : /permission|feature|subscription|denied/.test(c) || r.status === 403 ? 'el_rights' : r.status === 401 ? 'el_key' : 'el_other', m.slice(0, 200));
}
const tidy = v => ({ id: String(v.voice_id), n: String(v.name || 'Voice').slice(0, 60), g: { female: 'f', male: 'm' }[v.labels?.gender] || '', a: String(v.labels?.age || ''), d: `${v.name} ${v.labels?.descriptive || ''} ${v.labels?.use_case || ''} ${v.labels?.accent || ''} ${String(v.description || '').slice(0, 160)}`.toLowerCase(), own: v.category === 'cloned' || v.category === 'professional' && v.is_owner === true, c: v.category, url: /^https:\/\//.test(v.preview_url) ? v.preview_url : '' });
/** All voices this account can use. */
export async function list(key = now?.key) { const l = []; let next = ''; for (let i = 0; i < 4; i++) { const d = await call('/v2/voices?page_size=100' + (next ? '&next_page_token=' + encodeURIComponent(next) : ''), {}, key); l.push(...(d.voices || []).map(tidy)); if (!d.has_more || !(next = d.next_page_token)) break; } return l; }
export async function connect(key) { key = String(key).trim(); if (!key) throw new Oops('el_key'); const v = await list(key); if (!v.length) throw new Oops('el_none'); await keep({ key, model: now?.model || MODELS[0][0], voices: v, at: Date.now() }); return v; }
async function keep(o) { now = o; await box.set('eleven', o); }
export const change = o => now && keep({ ...now, ...o });
export async function wake() { now = await box.get('eleven'); if (now && Date.now() - (now.at || 0) > 43200000) refresh().catch(() => {}); return now; }
export async function refresh() { const v = await list(); if (v.length && now) await keep({ ...now, voices: v, at: Date.now() }); return voices(); }
export async function off() { now = null; await box.del('eleven'); }
/** Credits left, or null when the key may not see that. */
export async function credits() { try { const d = await call('/v1/user/subscription'); return Number.isFinite(d.character_limit) ? { left: Math.max(0, d.character_limit - d.character_count), of: d.character_limit } : null; } catch { return null; } }
// Two at a time: small accounts are not allowed more.
let busy = 0; const line = []; const turn = async f => { if (busy >= 2) await new Promise(r => line.push(r)); busy++; try { return await f(); } finally { busy--; line.shift()?.(); } };
/** Makes the sound of a text: an mp3 file. */
export const speech = (text, voice, lang) => turn(async () => { const go = () => call(`/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=${FORMAT}`, { method: 'POST', body: JSON.stringify({ text: text.slice(0, 3000), model_id: now.model, language_code: lang, voice_settings: { stability: 0.5, similarity_boost: 0.9 } }) }); try { return await go(); } catch (e) { if (e.code !== 'el_busy') throw e; await new Promise(r => setTimeout(r, 1200)); return go(); } });
export async function preview(id) { const v = voices().find(q => q.id === id); if (!v?.url) return null; try { const r = await fetch(v.url); return r.ok ? await r.arrayBuffer() : null; } catch { return null; } }

// Who fits whom, when nobody has picked. Copies of real people's voices are never given out by themselves.
const FIT = { knight: 'confident|fierce|firm|steady', mage: 'wise|old|mature|storytell|deep', goblin: 'trickster|quirky|husky|sassy|playful', skeleton: 'crisp|husky|formal|deep', golem: 'deep|dominant|resonant', ranger: 'confident|clear|calm', rogue: 'trickster|husky|laid-back|casual', dwarf: 'rough|fierce|down-to-earth|husky', priest: 'wise|comforting|balanced|calm', bard: 'charming|energetic|playful|captivating', farmer: 'down-to-earth|laid-back|casual', villager: 'warm|bright|playful', innkeeper: 'warm|down-to-earth|laid-back|classy', merchant: 'energetic|smooth|charming|upbeat', guard: 'firm|steady|confident', queen: 'velvety|mature|confident|professional', orc: 'fierce|rough|dominant|warrior', ghost: 'velvety|calm|soft|reassuring', wolf: 'rough|fierce', spider: 'velvety|sassy|husky', bear: 'deep|rough', troll: 'deep|dominant|rough|fierce', dragon: 'deep|resonant|dominant', teller: 'storytell|narrat|captivating|audiobook' };
export function choose(kind, g, seed = 0, not = '') {
  let l = voices().filter(v => !v.own && v.id !== not && !/asmr|sensual|seductive/.test(v.d)); if (l.some(v => v.c === 'premade' || v.c === 'high_quality')) l = l.filter(v => v.c === 'premade' || v.c === 'high_quality'); const s = l.filter(v => !g || v.g === g); if (s.length) l = s; if (!l.length) return '';
  const want = (FIT[kind] || '').split('|').filter(Boolean), old = /mage|priest|skeleton/.test(kind), score = v => want.reduce((a, w, i) => a + (v.d.includes(w) ? 3 - i * 0.4 : 0), 0) + (old && v.a === 'old' ? 2 : 0); const top = l.map(v => [score(v), v]).sort((a, b) => b[0] - a[0] || (a[1].id < b[1].id ? -1 : 1)), best = top.filter(q => q[0] >= top[0][0] - 1.2).slice(0, 5); return best[Math.abs(seed) % best.length][1].id;
}
