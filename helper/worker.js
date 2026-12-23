// The AI helper: a small Worker that belongs to one game master and lets their Wyrdwood use their own ChatGPT plan.
// Nobody else can use it. The first device that shows SETUP_CODE owns it; after that the code does nothing.
// ChatGPT tokens stay in here, encrypted with TOKEN_KEY, and are never sent to the browser.
//   POST /pair {code, token}   POST /status   POST /signin -> {url}   POST /finish {url}   POST /signout   POST /ask {instructions, input}
const AUTH = 'https://auth.openai.com', API = 'https://api.openai.com/v1', BACK = 'http://127.0.0.1:1455/auth/callback';
const SCOPES = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct', PLAN = 'chatgpt.tokens.use.direct';
const GONE = new Set(['invalid_grant', 'invalid_refresh_token', 'token_expired', 'refresh_token_expired', 'refresh_token_invalidated', 'refresh_token_reused']);
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const rand = (n = 32) => b64(crypto.getRandomValues(new Uint8Array(n))), sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const same = async (a, b) => { const [x, y] = await Promise.all([sha(a), sha(b)]); let d = 0; for (let i = 0; i < 32; i++) d |= x[i] ^ y[i]; return !d; };
class Oops extends Error { constructor(code, status = 400) { super(code); this.code = code; this.status = status; } }

const cors = (req, env) => { const o = req.headers.get('Origin') || ''; return (env.ORIGINS || '').split(',').includes(o) ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : null; };
export default {
  async fetch(req, env) {
    const head = cors(req, env); if (!head) return new Response('Wyrdwood AI helper', { status: req.method === 'GET' ? 200 : 403 });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
    if (req.method !== 'POST') return new Response(null, { status: 405, headers: head });
    const a = await env.OWNER.get(env.OWNER.idFromName('owner')).fetch(req), out = new Response(a.body, a); for (const [k, v] of Object.entries(head)) out.headers.set(k, v); out.headers.set('Cache-Control', 'no-store'); return out;
  },
};

export class Owner {
  constructor(state, env) { this.s = state.storage; this.env = env; }
  async fetch(req) {
    try {
      const path = new URL(req.url).pathname, raw = await req.text(); if (raw.length > 200000) throw new Oops('too_big', 413);
      let m; try { m = JSON.parse(raw || '{}'); } catch { throw new Oops('bad_request'); } if (!m || typeof m !== 'object') throw new Oops('bad_request');
      if (path === '/pair') return Response.json(await this.pair(m));
      const t = (req.headers.get('Authorization') || '').replace(/^Bearer /, ''), own = await this.s.get('owner'); if (!t || !own || !await same(b64(await sha(t)), own)) throw new Oops('not_paired', 401);
      if (path === '/status') { const a = await this.account(); return Response.json({ signedIn: !!a, plan: !!a?.plan, email: a?.email || '' }); }
      if (path === '/signin') return Response.json(await this.signin());
      if (path === '/finish') return Response.json(await this.finish(m));
      if (path === '/signout') return Response.json(await this.signout());
      if (path === '/ask') return await this.ask(m);
      throw new Oops('not_found', 404);
    } catch (e) { if (!(e instanceof Oops)) console.error('helper failed', e?.name, e?.message); return Response.json({ error: e instanceof Oops ? e.code : 'helper_failed' }, { status: e.status || 500 }); }
  }
  async pair({ code, token }) {
    if (typeof code !== 'string' || typeof token !== 'string' || token.length < 40 || token.length > 100) throw new Oops('bad_request');
    if (!this.env.SETUP_CODE || !await same(code, this.env.SETUP_CODE)) throw new Oops('wrong_code', 403);
    const used = b64(await sha(this.env.SETUP_CODE)); if (await this.s.get('used') === used) throw new Oops('code_used', 403); // a new SETUP_CODE pairs a new device
    await this.s.put({ used, owner: b64(await sha(token)) }); return { ok: true };
  }

  // The account, encrypted at rest ------------------------------------------------
  key() { return this.k ||= sha(this.env.TOKEN_KEY).then(k => crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt'])); }
  async account() { const v = await this.s.get('account'); if (!v) return null; try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(v.iv) }, await this.key(), un64(v.d)))); } catch { return null; } }
  async keep(a) { const iv = crypto.getRandomValues(new Uint8Array(12)); await this.s.put('account', { iv: b64(iv), d: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await this.key(), enc.encode(JSON.stringify(a)))) }); }

  // Signing in. ChatGPT sends the browser to 127.0.0.1, where nothing answers on a phone; the owner pastes that address here.
  async signin() {
    let host = await this.s.get('host'); if (!host) await this.s.put('host', host = 'urn:uuid:' + crypto.randomUUID());
    const p = { state: rand(), nonce: rand(), verifier: rand(48), client: await this.s.get('client') || '', at: Date.now() }, u = new URL(AUTH + '/api/accounts/authorize'); await this.s.put('pending', p);
    for (const [k, v] of Object.entries({ client_id: p.client || 'dynamic_agent_client', ...(p.client ? {} : { agent_name_hint: 'Wyrdwood' }), ext_agent_host_id: host, response_type: 'code', redirect_uri: BACK, scope: SCOPES, resource: API, state: p.state, nonce: p.nonce, code_challenge_method: 'S256', code_challenge: b64(await sha(p.verifier)) })) u.searchParams.set(k, v);
    return { url: u.href };
  }
  async finish({ url }) {
    let u; try { u = new URL(String(url).trim()); } catch { throw new Oops('bad_address'); } if (u.origin + u.pathname !== BACK) throw new Oops('bad_address');
    const q = u.searchParams, p = await this.s.get('pending'); if (!p || Date.now() - p.at > 15 * 60000) throw new Oops('sign_in_expired');
    if (!q.get('state') || !await same(q.get('state'), p.state)) throw new Oops('sign_in_expired'); await this.s.delete('pending');
    if (q.get('error')) throw new Oops(q.get('error') === 'access_denied' ? 'access_denied' : 'sign_in_failed');
    const given = q.get('client_id') || '', client = p.client || given; if (!client || client === 'dynamic_agent_client' || p.client && given && given !== p.client || !q.get('code')) throw new Oops('sign_in_failed');
    const r = await this.token({ grant_type: 'authorization_code', client_id: client, code: q.get('code'), code_verifier: p.verifier, redirect_uri: BACK, resource: API }); if (!r.ok) { console.error('code exchange refused', r.status, r.code); throw new Oops('sign_in_failed', 502); }
    const id = await this.identity(r.d.id_token, client, p.nonce); await this.s.put('client', client); const a = this.take(r.d, { client, sub: id.sub, email: typeof id.email === 'string' ? id.email : '' }); await this.keep(a);
    return { signedIn: true, plan: a.plan, email: a.email };
  }
  async identity(jwt, client, nonce) {
    const [h, b, s] = String(jwt).split('.'); let head, c; try { head = JSON.parse(dec.decode(un64(h))); c = JSON.parse(dec.decode(un64(b))); } catch { throw new Oops('sign_in_failed', 502); }
    const jwk = head.alg === 'RS256' && (await (await fetch(AUTH + '/.well-known/jwks.json')).json()).keys?.find(k => k.kid === head.kid && k.kty === 'RSA'); if (!jwk) throw new Oops('sign_in_failed', 502);
    const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e }, alg, false, ['verify']);
    if (!await crypto.subtle.verify(alg, key, un64(s), enc.encode(h + '.' + b)) || c.iss !== AUTH || ![].concat(c.aud).includes(client) || !(c.exp * 1000 > Date.now() - 60000) || c.nonce !== nonce || !c.sub) throw new Oops('sign_in_failed', 502);
    return c;
  }
  async token(form) { const r = await fetch(AUTH + '/api/accounts/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form).toString() }), d = await r.json().catch(() => ({})); return { ok: r.ok && !!d.access_token, status: r.status, d, code: typeof d.error === 'string' ? d.error : d.error?.code || d.code || '' }; }
  take(d, a) { return { ...a, access: d.access_token, refresh: d.refresh_token || a.refresh, until: Date.now() + (d.expires_in || 3600) * 1000, plan: d.scope === undefined && a.plan !== undefined ? a.plan : String(d.scope || '').split(' ').includes(PLAN) }; }
  async fresh() { // a refresh token works once, so only one refresh runs at a time
    const a = await this.account(); if (!a) throw new Oops('signed_out', 409); if (!a.plan) throw new Oops('no_plan', 409); if (a.until > Date.now() + 5 * 60000) return a;
    return this.busy ||= (async () => {
      const r = await this.token({ grant_type: 'refresh_token', client_id: a.client, refresh_token: a.refresh, resource: API });
      if (!r.ok) { console.error('refresh refused', r.status, r.code); if (GONE.has(r.code)) { await this.s.delete('account'); throw new Oops('signed_out', 409); } throw new Oops('chatgpt_unavailable', 503); }
      const n = this.take(r.d, a); await this.keep(n); return n;
    })().finally(() => { this.busy = null; });
  }
  async signout() {
    const a = await this.account(); await this.s.delete(['account', 'pending']); let revoked = !a;
    if (a?.refresh) try { revoked = (await fetch(AUTH + '/api/accounts/oauth/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: a.refresh, token_type_hint: 'refresh_token', client_id: a.client }).toString() })).ok; } catch { /* said below */ }
    return { ok: true, revoked };
  }

  // One question, one answer. Spaces are sent while ChatGPT thinks, so phones and proxies keep the line open; JSON ignores them.
  async ask({ instructions, input }) {
    if (typeof instructions !== 'string' || typeof input !== 'string' || !input.trim()) throw new Oops('bad_request');
    const a = await this.fresh(), auth = { Authorization: 'Bearer ' + a.access }, stop = new AbortController(), { readable, writable } = new TransformStream(), w = writable.getWriter(), beat = setInterval(() => w.write(enc.encode(' ')).catch(() => stop.abort()), 5000);
    const work = async () => {
      const l = await fetch(API + '/models', { headers: auth, signal: stop.signal }); if (!l.ok) throw await refused(l); const model = (await l.json()).models?.find(q => q.visibility === 'list')?.slug; if (!model) throw new Oops('no_model');
      const r = await fetch(API + '/responses', { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, signal: stop.signal, body: JSON.stringify({ model, instructions, input: [{ role: 'user', content: input }], store: false, stream: true }) }); if (!r.ok) throw await refused(r);
      let text = ''; for await (const e of events(r.body)) {
        if (e.type === 'response.output_text.delta') text += e.delta; else if (e.type === 'response.completed') return { text, model };
        else if (e.type === 'response.failed' || e.type === 'error') throw new Oops(known(e.response?.error?.code || e.code)); else if (e.type === 'response.incomplete') throw new Oops('cut_short');
      } throw new Oops('cut_short');
    };
    work().catch(e => { if (!(e instanceof Oops)) console.error('ask failed', e?.name, e?.message); return { error: e instanceof Oops ? e.code : 'chatgpt_unavailable' }; }).then(async d => { clearInterval(beat); await w.write(enc.encode(JSON.stringify(d))); await w.close(); }).catch(() => clearInterval(beat));
    return new Response(readable, { headers: { 'Content-Type': 'application/json' } });
  }
}
const known = c => /limit_exceeded/.test(c) ? 'usage_limit' : /not_eligible|not_authorized|authorization_context/.test(c) ? 'not_eligible' : 'chatgpt_unavailable';
async function refused(r) { const t = (await r.text()).slice(0, 2000); let c = ''; try { const d = JSON.parse(t); c = d.error?.code || ''; } catch { /* not every refusal is JSON */ } console.error('ChatGPT refused', r.status, c, r.headers.get('x-request-id') || ''); return new Oops(c ? known(c) : r.status === 429 ? 'usage_limit' : r.status === 401 || r.status === 403 ? 'not_eligible' : 'chatgpt_unavailable'); }
async function* events(body) {
  const rd = body.getReader(), td = new TextDecoder(); let buf = '';
  for (;;) { const { done, value } = await rd.read(); buf += done ? '\n' : td.decode(value, { stream: true }); const l = buf.split('\n'); buf = l.pop(); for (const s of l) if (s.startsWith('data:')) { let e; try { e = JSON.parse(s.slice(5)); } catch { continue; } yield e; } if (done) return; }
}
