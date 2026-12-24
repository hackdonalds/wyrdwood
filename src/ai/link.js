// The line to the AI, straight from this device: OpenRouter, or any endpoint that speaks OpenAI's chat format and lets web pages use it.
// (A ChatGPT plan cannot be used from a web page: OpenAI answers, but does not allow the page to read it. Checked in December 2026.)
// What is needed for it is kept on this device only, encrypted with a key the browser will use but never show.
export const ROUTER = 'https://openrouter.ai/api/v1', ROUTER_MODEL = 'openai/gpt-6-luna';
const enc = new TextEncoder(), dec = new TextDecoder(), b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = n => b64(crypto.getRandomValues(new Uint8Array(n))), sha = async s => b64(await crypto.subtle.digest('SHA-256', enc.encode(s)));
export class Oops extends Error { constructor(code, more) { super(code); this.code = code; this.more = more; } }

// The strongbox: one IndexedDB store with the key and what it locks.
const box = (() => {
  let db; const open = () => db ||= new Promise((ok, no) => { const r = indexedDB.open('wyrd-ai', 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });
  const run = async (mode, f) => { const t = (await open()).transaction('v', mode), r = f(t.objectStore('v')); return new Promise((ok, no) => { t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
  const raw = k => run('readonly', s => s.get(k)), put = (k, v) => run('readwrite', s => s.put(v, k));
  const key = async () => { let k = await raw('key'); if (!k) { const n = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await run('readwrite', s => { const q = s.get('key'); q.onsuccess = () => { if (!q.result) s.put(n, 'key'); }; }); k = await raw('key'); } return k; };
  return {
    async get(k) { try { const v = await raw(k); return v ? JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: v.iv }, await key(), v.d))) : null; } catch { return null; } },
    async set(k, o) { const iv = crypto.getRandomValues(new Uint8Array(12)); await put(k, { iv, d: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), enc.encode(JSON.stringify(o))) }); },
    del: k => run('readwrite', s => s.delete(k)),
  };
})();
let now = null; // { kind, url, key, model }
export const link = () => now;
export async function wake() { now = await box.get('link'); return now; }
async function keep(o) { now = o; await box.set('link', o); }
export async function choose(model) { if (now) await keep({ ...now, model, effort: undefined }); }
/** How little a model may think before it answers. Quick is what counts at the table, but some models insist. */
async function effort(o) { if (o.kind !== 'openrouter' || o.effort) return; try { const r = await fetch(`${ROUTER}/models`), m = (await r.json()).data.find(m => m.id === o.model)?.reasoning, l = m?.supported_efforts, e = !m ? 'off' : !l || l.includes('none') && !m.mandatory ? 'none' : ['minimal', 'low', 'medium'].find(k => l.includes(k)) || 'low'; if (now?.model === o.model) await keep({ ...now, effort: e }); } catch { /* asked again next time */ } }
export const spare = what => { if (now) now[what] = true; }; // something this service does not take: left out from now on

// OpenRouter: there and back again with one tap.
export async function openrouter() {
  const verifier = rand(48); await box.set('router', { verifier, hash: location.hash, at: Date.now() }); const back = new URL(location.href); back.hash = ''; back.searchParams.delete('code'); back.searchParams.set('ai', 'openrouter');
  location.href = 'https://openrouter.ai/auth?' + new URLSearchParams({ callback_url: back.href, code_challenge: await sha(verifier), code_challenge_method: 'S256' });
}
export async function returned() { // called at the start: is this somebody coming back from OpenRouter?
  const q = new URLSearchParams(location.search); if (q.get('ai') !== 'openrouter') return false; const p = await box.get('router'), code = q.get('code'); q.delete('ai'); q.delete('code'); history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '') + (location.hash || p?.hash || '')); await box.del('router');
  if (!code || !p || Date.now() - p.at > 20 * 60000) throw new Oops('sign_in_old'); let r; try { r = await fetch(ROUTER + '/auth/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, code_verifier: p.verifier, code_challenge_method: 'S256' }) }); } catch { throw new Oops('offline'); }
  const d = await r.json().catch(() => ({})); if (!r.ok || !d.key) throw new Oops('sign_in_failed'); await keep({ kind: 'openrouter', url: ROUTER, key: d.key, model: ROUTER_MODEL }); return true;
}
export async function custom({ url, key, model }) {
  let u; try { u = new URL(String(url).trim()); } catch { throw new Oops('bad_url'); } if (u.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)) throw new Oops('bad_url'); if (!String(model).trim()) throw new Oops('no_model');
  const o = { kind: u.hostname === 'openrouter.ai' ? 'openrouter' : 'custom', url: u.href.replace(/\/+$/, '').replace(/\/chat\/completions$/, ''), key: String(key).trim(), model: String(model).trim() }; await keep(o); return o;
}
export async function off() { now = null; await box.del('link'); }

/** What a request needs. */
export function ready() { if (!now) throw new Oops('no_link'); if (now.kind === 'openrouter' && !now.effort) effort(now); return now; }
const known = (c, status) => /usage_limit_exceeded|insufficient_quota/.test(c) ? 'usage_limit' : /not_eligible|not_authorized|authorization_context|unsupported_country/.test(c) ? 'not_eligible' : /model_not_found|unsupported_capability/.test(c) ? 'bad_model' : status === 402 ? 'no_credit' : status === 429 ? 'too_fast' : status === 401 || status === 403 ? 'refused' : status === 404 || status === 400 ? 'bad_model' : 'busy';
export async function refused(r) { const t = (await r.text().catch(() => '')).slice(0, 1500); let c = '', m = t; try { const d = JSON.parse(t); c = String(d.error?.code || ''); m = d.error?.message || d.detail || t; } catch { /* not every refusal is JSON */ } console.warn('AI refused', r.status, c, String(m).slice(0, 300)); return new Oops(known(c, r.status), String(m).slice(0, 200)); }
export const failed = e => new Oops(known(String(e?.code || ''), 0), e?.message);
export const lend = keep; // for tests: a link that was made elsewhere
