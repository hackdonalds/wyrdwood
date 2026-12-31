// A remote MCP connector: Claude, also on a phone, plays game master at a table that is open in a browser somewhere else.
//   Claude  → POST /mcp (OAuth)  → Table, a Durable Object  → WebSocket /game  → the game master's tab (src/mods/claude.js), which does the work
// Nothing of the board is kept here: only the list of tools, and hashes of the keys that Claude was given.
// The tab holds a random secret. Its hash is the name of the room, so whoever knows the secret owns the room and nothing has to be registered.
import { DurableObject } from 'cloudflare:workers';

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR, WAIT = 100e3, BIG = 12e6, VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
const LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'; // none that look alike
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join(''), sha = async s => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)), hash = async s => hex(await sha(s));
const random = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n))), b64url = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const roomOf = async secret => (await hash('room:' + secret)).slice(0, 32), SECRET = /^[0-9a-f]{64}$/, KEY = /^([0-9a-f]{32})\.[0-9a-f]{64}$/;
const newCode = () => { let s = ''; while (s.length < 8) for (const v of crypto.getRandomValues(new Uint8Array(16))) if (v < 240 && s.length < 8) s += LETTERS[v % 30]; return s; };
const SAY = (text, isError = false) => ({ content: [{ type: 'text', text }], isError });

export class Table extends DurableObject {
  waiting = new Map();

  // The game's side -----------------------------------------------------------
  async fetch(req) {
    const [mine, theirs] = Object.values(new WebSocketPair()); this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    for (const s of this.ctx.getWebSockets()) try { s.close(4001, 'opened elsewhere'); } catch { /* already gone */ } // the newest tab is the table
    this.ctx.acceptWebSocket(theirs); theirs.serializeAttachment(req.headers.get('X-Room')); theirs.send(JSON.stringify({ t: 'state', linked: await this.linked() }));
    return new Response(null, { status: 101, webSocket: mine, headers: { 'Sec-WebSocket-Protocol': 'wyrdwood' } });
  }
  game() { return this.ctx.getWebSockets().filter(s => s.readyState === 1).at(-1); }
  open() { return !!this.game(); }
  async linked() { return (await this.ctx.storage.list({ prefix: 'refresh:' })).size > 0; }
  async webSocketMessage(s, raw) {
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object' || s !== this.game()) return;
    if (m.t === 'tools' && Array.isArray(m.tools)) await this.ctx.storage.put('tools', { tools: m.tools.slice(0, 80), guide: String(m.guide || '').slice(0, 8000) });
    else if (m.t === 'done') { const f = this.waiting.get(m.id); this.waiting.delete(m.id); f?.(Array.isArray(m.content) ? { content: m.content, isError: !!m.isError } : SAY('The game gave no answer.', true)); }
    else if (m.t === 'code') { const code = newCode(); await this.env.TABLE.get(this.env.TABLE.idFromName('code:' + code)).setCode(s.deserializeAttachment()); s.send(JSON.stringify({ t: 'code', code, ms: 10 * MIN })); }
    else if (m.t === 'off') { await this.ctx.storage.deleteAll(); s.send(JSON.stringify({ t: 'state', linked: false })); }
  }
  async webSocketClose(s) { this.dropped(s); }
  async webSocketError(s) { this.dropped(s); }
  dropped(s) { if (this.game() && this.game() !== s) return; for (const f of this.waiting.values()) f(SAY('The game was closed or lost its connection before it answered. Call look first to see what was done.', true)); this.waiting.clear(); }

  // Letting Claude in ---------------------------------------------------------
  async keep(room, kind, data, ms) { const k = room + '.' + random(); await this.ctx.storage.put(`${kind}:${await hash(k)}`, { ...data, exp: Date.now() + ms }); if (!await this.ctx.storage.getAlarm()) await this.ctx.storage.setAlarm(Date.now() + DAY); return k; }
  async setCode(room) { await this.ctx.storage.put('code', { room, exp: Date.now() + 10 * MIN }); await this.ctx.storage.setAlarm(Date.now() + 11 * MIN); }
  async takeCode() { const q = await this.ctx.storage.get('code'); if (!q) return null; await this.ctx.storage.delete('code'); return q.exp > Date.now() ? q.room : null; }
  async grant(room, data) { return this.keep(room, 'grant', data, 5 * MIN); }
  async keys(room, client) { return { access_token: await this.keep(room, 'access', { client }, HOUR), token_type: 'Bearer', expires_in: HOUR / 1000, refresh_token: await this.keep(room, 'refresh', { client }, 90 * DAY) }; }
  async trade(code, { client, redirect, verifier }) {
    const k = 'grant:' + await hash(code), q = await this.ctx.storage.get(k); if (!q) return null; await this.ctx.storage.delete(k); // it works once
    if (q.exp < Date.now() || q.client !== client || q.redirect !== redirect || q.challenge !== b64url(await sha(verifier))) return null;
    const out = await this.keys(code.slice(0, 32), client); try { this.game()?.send(JSON.stringify({ t: 'state', linked: true, fresh: true })); } catch { /* it will hear when it is back */ } return out;
  }
  async renew(token, client) {
    const k = 'refresh:' + await hash(token), q = await this.ctx.storage.get(k); if (!q || q.exp < Date.now() || q.client !== client) return null;
    await this.ctx.storage.put(k, { ...q, exp: Math.min(q.exp, Date.now() + MIN) }); return this.keys(token.slice(0, 32), client); // the old one lives a minute longer, in case the answer gets lost
  }
  async alarm() {
    const now = Date.now(); let left = 0; for (const [k, v] of await this.ctx.storage.list()) if (v?.exp) { if (v.exp < now) await this.ctx.storage.delete(k); else left++; }
    if (left) await this.ctx.storage.setAlarm(now + DAY); else if (!this.open()) await this.ctx.storage.deleteAll();
  }

  // Claude's side -------------------------------------------------------------
  async allowed(token) { const q = await this.ctx.storage.get('access:' + await hash(token)); return !!q && q.exp > Date.now(); }
  async ask(m) {
    const p = m.params || {}, kept = await this.ctx.storage.get('tools');
    if (m.method === 'initialize') return { result: { protocolVersion: VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: 'wyrdwood', title: 'Wyrdwood', version: '1.0.0' }, instructions: kept?.guide || '' } };
    if (m.method === 'ping') return { result: {} };
    if (m.method === 'tools/list') return { result: { tools: kept?.tools || [] } };
    if (m.method !== 'tools/call') return { error: { code: -32601, message: 'Method not found' } };
    if (typeof p.name !== 'string' || !kept?.tools.some(t => t.name === p.name)) return { error: { code: -32602, message: 'Unknown tool' } };
    return { result: await this.call(p.name, p.arguments || {}) };
  }
  call(name, args) {
    const s = this.game(); if (!s) return SAY('The game is not open. Ask the game master to open Wyrdwood on the device that holds the table, and to leave it on the screen.', true);
    const id = random(8); return new Promise(ok => { const t = setTimeout(() => { this.waiting.delete(id); ok(SAY('The game did not answer in time. Its tab may be in the background. Call look before trying again, as it may still have worked.', true)); }, WAIT); this.waiting.set(id, r => { clearTimeout(t); ok(r); }); try { s.send(JSON.stringify({ t: 'call', id, name, args })); } catch { this.dropped(s); } });
  }
}

// The web side ----------------------------------------------------------------
// Keys are only ever sent to Claude: the apps, and Claude Code, which listens on the machine itself.
export const isClaude = u => { try { const q = new URL(u); return ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'].includes(u) || q.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(q.hostname) && q.pathname === '/callback' && !q.username && !q.password && !q.hash; } catch { return false; } };
const json = (d, status = 200, h = {}) => new Response(JSON.stringify(d), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', ...h } });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const page = (body, status = 200) => new Response(`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Wyrdwood and Claude</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#2b160e;color:#3a2314;font:18px/1.45 system-ui,sans-serif}main{box-sizing:border-box;width:min(420px,calc(100vw - 32px));padding:24px;border-radius:12px;background:#f4e6c6;box-shadow:0 8px 30px #0008}h1{margin:0 0 8px;font:700 26px/1.2 Georgia,serif}p{margin:0 0 14px}label{font-weight:700}input{box-sizing:border-box;width:100%;margin:6px 0 14px;padding:12px;border:2px solid #8a642f;border-radius:8px;background:#fffaf0;color:inherit;font:700 24px/1.2 ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase}button{width:100%;min-height:50px;border:0;border-radius:8px;background:#a5273a;color:#fff6e2;font:700 19px system-ui,sans-serif}.bad{color:#a5273a;font-weight:700}code{overflow-wrap:anywhere}</style><main>${body}</main></html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' https://claude.ai https://claude.com http://localhost:* http://127.0.0.1:*" } });
const FIELDS = ['client_id', 'redirect_uri', 'state', 'code_challenge', 'code_challenge_method', 'response_type', 'resource'];
const form = (q, bad = '') => page(`<h1>Let Claude play</h1><p>Claude will be able to see and change everything at your table, the secret notes too.</p><p>In the game, open the menu, then <b>Claude app</b>, and type the code you see there. Only go on if you started this yourself in Claude.</p>${bad ? `<p class="bad" role="alert">${esc(bad)}</p>` : ''}<form method="post" action="/authorize">${FIELDS.map(k => `<input type="hidden" name="${k}" value="${esc(q.get(k))}">`).join('')}<label for="code">Code</label><input id="code" name="code" required maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" autofocus><button>Connect</button></form>`, bad ? 400 : 200);

async function authorize(req, url, env, stub) {
  const q = req.method === 'POST' ? await req.formData() : url.searchParams, back = String(q.get('redirect_uri') || '');
  if (!isClaude(back) || !q.get('client_id')) return page('<h1>This did not come from Claude</h1><p>Start again from the connectors in Claude.</p>', 400);
  const to = o => { const u = new URL(back); for (const [k, v] of Object.entries({ ...o, state: q.get('state'), iss: url.origin })) if (v) u.searchParams.set(k, v); return new Response(null, { status: 302, headers: { Location: u.href, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } }); };
  if (q.get('response_type') !== 'code') return to({ error: 'unsupported_response_type' }); if (q.get('code_challenge_method') !== 'S256' || !/^[\w-]{43}$/.test(q.get('code_challenge') || '')) return to({ error: 'invalid_request' });
  if (q.get('resource') && String(q.get('resource')).replace(/\/$/, '') !== url.origin + '/mcp') return to({ error: 'invalid_target' }); if (req.method !== 'POST') return form(q);
  if (!await calm(req, env)) return form(q, 'Too many tries. Wait a minute.');
  const code = String(q.get('code') || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), room = code.length === 8 ? await stub('code:' + code).takeCode() : null; if (!room) return form(q, 'This code is wrong or too old. Take a new one from the game.');
  return to({ code: await stub(room).grant(room, { client: String(q.get('client_id')), redirect: back, challenge: q.get('code_challenge') }) });
}
const calm = async (req, env) => !env.LIMIT || (await env.LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || 'nobody' })).success;

async function token(req, stub) {
  const q = new URLSearchParams(await req.text()), no = (error, s = 400) => json({ error }, s), type = q.get('grant_type'), client = q.get('client_id') || '', k = q.get(type === 'refresh_token' ? 'refresh_token' : 'code') || '', room = KEY.exec(k)?.[1];
  if (!['authorization_code', 'refresh_token'].includes(type)) return no('unsupported_grant_type'); if (!room) return no('invalid_grant');
  const r = type === 'refresh_token' ? await stub(room).renew(k, client) : await stub(room).trade(k, { client, redirect: q.get('redirect_uri') || '', verifier: q.get('code_verifier') || '' }); return r ? json(r) : no('invalid_grant');
}

async function mcp(req, url, stub) {
  const from = req.headers.get('Origin'); if (from && !/^https:\/\/claude\.(ai|com)$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(from)) return json({ error: 'forbidden origin' }, 403);
  const t = /^Bearer (\S+)$/i.exec(req.headers.get('Authorization') || '')?.[1] || '', room = KEY.exec(t)?.[1];
  if (!room || !await stub(room).allowed(t)) return json({ error: 'invalid_token' }, 401, { 'WWW-Authenticate': `Bearer ${t ? 'error="invalid_token", ' : ''}resource_metadata="${url.origin}/.well-known/oauth-protected-resource/mcp"` });
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405, { Allow: 'POST' }); const v = req.headers.get('MCP-Protocol-Version'), fail = (code, message, s = 400, id = null) => json({ jsonrpc: '2.0', id, error: { code, message } }, s);
  if (v && !VERSIONS.includes(v)) return fail(-32000, `Bad Request: Unsupported protocol version (supported versions: ${VERSIONS.join(', ')})`);
  const raw = await req.text(); if (raw.length > 2e6) return fail(-32600, 'Too large', 413); let m; try { m = JSON.parse(raw); } catch { return fail(-32700, 'Parse error'); }
  const one = async q => !q || q.jsonrpc !== '2.0' ? { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } } : q.id === undefined || typeof q.method !== 'string' ? null : { jsonrpc: '2.0', id: q.id, ...await stub(room).ask({ method: q.method, params: q.params }) };
  if (Array.isArray(m)) { const l = []; for (const q of m.slice(0, 20)) { const a = await one(q); if (a) l.push(a); } return l.length ? json(l) : new Response(null, { status: 202 }); }
  const a = await one(m); return a ? json(a) : new Response(null, { status: 202 });
}

// Models and pictures from the web: a browser may not read most of them itself. Only for a table that is open, and only what can become a mini.
const known = b => { const s = String.fromCharCode(...b.subarray(0, 12)); return s.startsWith('glTF') || s.startsWith('\x89PNG') || s.startsWith('\xff\xd8\xff') || s.startsWith('RIFF') && s.endsWith('WEBP'); };
async function bring(req, stub) {
  const secret = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('Authorization') || '')?.[1]; if (!secret || !await stub(await roomOf(secret)).open()) return json({ error: 'This table is not connected.' }, 401);
  let u, r; try { u = new URL((await req.json()).url); for (let i = 0; ; i++) { if (u.protocol !== 'https:' || u.port || u.username || i > 4) return json({ error: 'Only plain https addresses can be fetched.' }, 400); r = await fetch(u, { redirect: 'manual', headers: { Accept: 'model/gltf-binary,image/*,*/*' }, signal: AbortSignal.timeout(40e3) }); const to = r.status > 299 && r.status < 400 && r.headers.get('Location'); if (!to) break; u = new URL(to, u); } } catch { return json({ error: 'This address cannot be reached.' }, 502); }
  if (!r.ok || !r.body) return json({ error: `This address answered with ${r.status}.` }, 502); const parts = []; let n = 0;
  try { for await (const c of r.body) { n += c.length; if (n > BIG) return json({ error: 'This file is too large.' }, 413); parts.push(c); } } catch { return json({ error: 'The file broke off half way.' }, 502); }
  const all = new Uint8Array(n); n = 0; for (const c of parts) { all.set(c, n); n += c.length; } if (!known(all)) return json({ error: 'This is not a .glb file or a PNG, JPG or WebP picture.' }, 415);
  return new Response(all, { headers: { 'Content-Type': 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), at = url.pathname, me = url.origin, stub = n => env.TABLE.get(env.TABLE.idFromName(n));
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, MCP-Protocol-Version', 'Access-Control-Max-Age': '86400' } });
    if (at === '/mcp') return mcp(req, url, stub);
    if (at === '/game') { const secret = (req.headers.get('Sec-WebSocket-Protocol') || '').split(',').map(s => s.trim()).find(s => SECRET.test(s)); if (req.headers.get('Upgrade') !== 'websocket' || !secret) return json({ error: 'a game connects here' }, 426); const room = await roomOf(secret), h = new Headers(req.headers); h.set('X-Room', room); return stub(room).fetch(new Request(req, { headers: h })); }
    if (at === '/fetch' && req.method === 'POST') return bring(req, stub);
    if (at === '/.well-known/oauth-protected-resource' || at === '/.well-known/oauth-protected-resource/mcp') return json({ resource: me + '/mcp', authorization_servers: [me], bearer_methods_supported: ['header'], resource_name: 'Wyrdwood' });
    if (at === '/.well-known/oauth-authorization-server') return json({ issuer: me, authorization_endpoint: me + '/authorize', token_endpoint: me + '/token', registration_endpoint: me + '/register', response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'], client_id_metadata_document_supported: true, authorization_response_iss_parameter_supported: true });
    // Nothing is remembered about a client: what counts is that the keys go back to Claude, see isClaude.
    if (at === '/register' && req.method === 'POST') { let q; try { q = await req.json(); } catch { q = null; } const l = q?.redirect_uris; if (!Array.isArray(l) || !l.length || l.length > 10 || !l.every(u => typeof u === 'string' && isClaude(u))) return json({ error: 'invalid_redirect_uri' }, 400); return json({ client_id: random(16), client_id_issued_at: Math.floor(Date.now() / 1000), client_name: String(q.client_name || 'Claude').slice(0, 80), redirect_uris: l, grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' }, 201); }
    if (at === '/authorize' && ['GET', 'POST'].includes(req.method)) return authorize(req, url, env, stub);
    if (at === '/token' && req.method === 'POST') return token(req, stub);
    if (at === '/') return page(`<h1>Wyrdwood and Claude</h1><p>This lets the Claude app be game master at your Wyrdwood table.</p><p>In Claude, add a custom connector with this address:</p><p><code>${esc(me)}/mcp</code></p><p>In the game, open the menu, then <b>Claude app</b>.</p>`);
    return json({ error: 'not found' }, 404);
  },
};
