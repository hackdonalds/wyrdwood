// Voices from ElevenLabs or Fish Audio, on the game master's account. A key never leaves this device, except to the service it belongs to, and is locked away like the key of the AI.
import { box, Oops } from '../ai/link.js';
import { parts } from './marks.js';
// Our moods as both of them understand them.
const TAG = { calm: 'calm', merry: 'happy', excited: 'excited', angry: 'angry', afraid: 'scared', sad: 'sad', whispering: 'whispers', shouting: 'shouting', laughing: 'laughs', surprised: 'surprised', proud: 'proud', tender: 'gently', disgusted: 'disgusted', weary: 'tired', sighing: 'sighs', coughing: 'coughs', crying: 'crying', screaming: 'screams', humming: 'hums', sniffing: 'sniffs' };
/** A text with marks as they write it. m: the mood it begins with. */
export const script = (s, m) => { let was = ''; return parts(s, m).map(q => { const t = q.m ? `[${TAG[q.m]}] ` : was ? '[calm] ' : ''; was = q.m; return t + q.s; }).join(' '); };
const web = u => /^https:\/\//.test(u) ? u : '', low = l => l.filter(Boolean).join(' ').toLowerCase();

/* A service: { id, name, slot: where a mini keeps its voice, models: [[id, name]], page: where keys are made, ask(path, key, o), why(status, answer, headers), list(ask), left(ask), say(text, voice, lang, model) } */
const ELEVEN = {
  id: 'eleven', name: 'ElevenLabs', slot: 'el', page: 'https://elevenlabs.io/app/settings/api-keys', models: [['eleven_v4_turbo', 'Eleven v4 Turbo'], ['eleven_v4', 'Eleven v4']], url: 'https://api.elevenlabs.io', head: k => ({ 'xi-api-key': k }),
  why(n, d) { const c = String(d.detail?.code || d.detail?.status || ''); return [/quota|credit/.test(c) || n === 402 ? 'el_empty' : /voice/.test(c) || n === 404 ? 'el_voice' : n === 429 || n >= 500 ? 'el_busy' : /permission|feature|subscription|denied/.test(c) || n === 403 ? 'el_rights' : n === 401 ? 'el_key' : 'el_other', String(d.detail?.message || '')]; },
  async list(ask) { const l = []; let next = ''; for (let i = 0; i < 4; i++) { const d = await ask('/v2/voices?page_size=100' + (next ? '&next_page_token=' + encodeURIComponent(next) : '')); l.push(...(d.voices || []).map(v => ({ id: String(v.voice_id), n: String(v.name || 'Voice').slice(0, 60), g: { female: 'f', male: 'm' }[v.labels?.gender] || '', a: String(v.labels?.age || ''), d: low([v.name, v.labels?.descriptive, v.labels?.use_case, v.labels?.accent, String(v.description || '').slice(0, 160)]), own: v.category === 'cloned' || v.category === 'professional' && v.is_owner === true, best: v.category === 'premade' || v.category === 'high_quality', url: web(v.preview_url) }))); if (!d.has_more || !(next = d.next_page_token)) break; } return l; },
  async left(ask) { const d = await ask('/v1/user/subscription'); return Number.isFinite(d.character_limit) ? `${Math.max(0, d.character_limit - d.character_count)} of ${d.character_limit} credits left` : ''; },
  say: (text, voice, lang, model) => [`/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_24000_48`, { text: text.slice(0, 3000), model_id: model, language_code: lang, voice_settings: { stability: 0.5, similarity_boost: 0.9 } }],
};
// Only the voices Fish Audio made itself and those of the own account: the public library is full of copies of real people.
const FISH = {
  id: 'fish', name: 'Fish Audio', slot: 'fi', page: 'https://fish.audio/app/api-keys/', models: [['s3-pro-free', 'S3 Pro, free (slow to start)'], ['s3-pro', 'S3 Pro, paid']], slow: m => m === 's3-pro-free', url: 'https://api.fish.audio', head: k => ({ Authorization: 'Bearer ' + k }),
  why(n, d, h) { const c = String(h.get('x-fish-error-code') || d.code || ''), m = String(d.message || ''); return [n === 402 ? 'el_empty' : n === 401 ? 'el_key' : n === 403 ? 'el_rights' : /reference/i.test(m) ? 'el_voice' : n === 429 || n >= 500 ? 'el_busy' : 'el_other', m || c]; },
  async list(ask) {
    await ask('/apikey/self'); const l = [], add = (d, own) => { for (const v of d.items || []) if (v.type === 'tts' && v.state === 'trained' && !v.dmca_taken_down && (own || v.languages?.some(q => ['en', 'tr', 'lt'].includes(q)))) { const t = (v.tags || []).map(String); l.push({ id: String(v._id), n: String(v.title || 'Voice').slice(0, 60), g: t.includes('female') ? 'f' : t.includes('male') ? 'm' : '', a: t.includes('old') ? 'old' : t.includes('young') ? 'young' : '', d: low([v.title, ...t, String(v.description || '').slice(0, 160)]), l: (v.languages || []).slice(0, 4), own, best: !own, url: web(v.samples?.[0]?.audio) }); } };
    add(await ask('/model?self=true&page_size=100'), true); for (let p = 1; p < 8; p++) { const d = await ask('/model?author_id=d8b0991f96b44e489422ca2ddf0bd31d&sort_by=task_count&page_size=100&page_number=' + p); add(d, false); if (!d.items || d.items.length < 100) break; } return l;
  },
  async left(ask) { const d = await ask('/wallet/self/api-credit'), n = +d.available_credit || +d.credit; return Number.isFinite(n) ? `$${n.toFixed(2)} of API credit left` : ''; },
  say: (text, voice, lang, model) => ['/v1/tts', { text: text.slice(0, 3000), reference_id: voice, format: 'mp3', mp3_bitrate: 64, language: lang }, { model }],
};
// Two at a time each: small accounts are not allowed more.
function studio(S) {
  let now = null, busy = 0; const line = [], turn = async f => { if (busy >= 2) await new Promise(r => line.push(r)); busy++; try { return await f(); } finally { busy--; line.shift()?.(); } }; // now: { key, model, voices, at, teller }
  async function call(path, key, body, more = {}) {
    let r; const stop = new AbortController(), T = setTimeout(() => stop.abort(), 60000); try { r = await fetch(S.url + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: stop.signal, headers: { ...S.head(key), ...(body ? { 'Content-Type': 'application/json' } : {}), ...more } }); if (r.ok) return body ? await r.arrayBuffer() : await r.json(); } catch { throw new Oops('el_offline'); } finally { clearTimeout(T); }
    const [code, m] = S.why(r.status, await r.json().catch(() => ({})), r.headers); console.warn(S.name + ' refused', r.status, code, m.slice(0, 200)); throw new Oops(code, m.slice(0, 200));
  }
  const keep = async o => { now = o; await box.set(S.id, o); }, me = {
    id: S.id, name: S.name, slot: S.slot, models: S.models, page: S.page, has: () => now, voices: () => now?.voices || [], slow: () => !!now && !!S.slow?.(now.model), change: o => now && keep({ ...now, ...o }),
    async connect(key) { key = String(key).trim(); if (!key) throw new Oops('el_key'); const v = await S.list(p => call(p, key)); if (!v.length) throw new Oops('el_none'); await keep({ key, model: now?.model || S.models[0][0], teller: now?.teller, voices: v, at: Date.now() }); return v; },
    async wake() { now = await box.get(S.id); if (now && !S.models.some(m => m[0] === now.model)) now.model = S.models[0][0]; if (now && Date.now() - (now.at || 0) > 43200000) me.refresh().catch(() => {}); return now; },
    async refresh() { const v = await S.list(p => call(p, now.key)); if (v.length && now) await keep({ ...now, voices: v, at: Date.now() }); }, async off() { now = null; await box.del(S.id); },
    /** What is left to spend, as a sentence, or '' when the key may not see that. */
    async left() { try { return await S.left(p => call(p, now.key)); } catch { return ''; } },
    /** Makes the sound of a text: an mp3 file. */
    speech: (text, voice, lang) => turn(async () => { const [path, body, more] = S.say(text, voice, lang, now.model), go = () => call(path, now.key, body, more); try { return await go(); } catch (e) { if (e.code !== 'el_busy') throw e; await new Promise(r => setTimeout(r, 1500)); return go(); } }),
    choose: (kind, g, seed, not, lang) => choose(me.voices(), kind, g, seed, not, lang),
  }; return me;
}
export const STUDIOS = [studio(ELEVEN), studio(FISH)];

// Who fits whom, when nobody has picked. Copies of real people's voices are never given out by themselves.
const FIT = { knight: 'confident|fierce|firm|steady', mage: 'wise|mysterious|old|mature|storytell|deep', sorceress: 'confident|mysterious|captivating|velvety|clear', santa: 'warm|jolly|old|deep|comforting|storytell', rudolph: 'playful|bright|warm|energetic', goblin: 'goblin|trickster|quirky|mischiev|animated|sassy|husky|raspy|playful', skeleton: 'mysterious|raspy|crisp|husky|formal|deep', golem: 'monster|zombie|deep|dominant|resonant', ranger: 'confident|clear|calm', rogue: 'trickster|husky|laid-back|casual', dwarf: 'rough|fierce|gruff|down-to-earth|raspy|husky|old', priest: 'wise|comforting|balanced|calm', bard: 'charming|energetic|playful|captivating', farmer: 'down-to-earth|laid-back|casual', villager: 'warm|bright|playful', innkeeper: 'warm|down-to-earth|laid-back|classy', merchant: 'energetic|smooth|charming|upbeat', guard: 'firm|steady|confident', queen: 'velvety|mature|confident|professional', orc: 'fierce|rough|raspy|dominant|warrior|deep', ghost: 'cursed|haunt|velvety|breathy|calm|soft|reassuring', wolf: 'rough|fierce|raspy|deep', spider: 'velvety|sassy|witch|husky|mysterious', bear: 'deep|rough', troll: 'monster|zombie|deep|dominant|rough|fierce', dragon: 'demon|deep|resonant|dominant', teller: 'storytell|narrat|captivating|dramatic|audiobook' };
const BEAST = /^(goblin|skeleton|golem|orc|ghost|wolf|spider|bear|troll|dragon)$/;
function choose(all, kind, g, seed = 0, not = '', lang = 'en') {
  let l = all.filter(v => !v.own && v.id !== not && !/asmr|sensual|seductive|child|teen|robotic|broadcast/.test(v.d)); if (l.some(v => v.best)) l = l.filter(v => v.best); const mine = l.filter(v => !v.l || v.l.includes(lang)); if (mine.length > 5) l = mine; else if (l.some(v => v.l?.includes('en'))) l = l.filter(v => !v.l || v.l.includes('en') || v.l.includes(lang)); const s = l.filter(v => !g || v.g === g); if (s.length) l = s; if (!l.length) return '';
  // A narrator is no monster, and a monster no narrator.
  const odd = kind === 'teller' ? /demon|monster|horror|cursed|vampire|character|cartoon|radio|asmr/ : BEAST.test(kind) ? /\bnarrator\b|radio|announcer|documentary/ : /demon|monster|zombie|witch|horror|cursed|vampire|\bnarrator\b|radio|announcer/, fair = l.filter(v => !odd.test(v.d)); if (fair.length) l = fair;
  const want = (FIT[kind] || '').split('|').filter(Boolean), old = /mage|priest|skeleton|santa/.test(kind), score = v => want.reduce((a, w, i) => a + (v.d.includes(w) ? 3 - i * 0.2 : 0), 0) + (old && v.a === 'old' ? 2 : 0); const top = l.map(v => [score(v), v]).sort((a, b) => b[0] - a[0] || (a[1].id < b[1].id ? -1 : 1)), best = top.filter(q => q[0] >= top[0][0] - 1.2).slice(0, 5); return best[Math.abs(seed) % best.length][1].id;
}
