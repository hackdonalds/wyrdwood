// The door for AI agents: MCP over plain HTTP, without a session and without signing in. Every call names its table with the code that the game shows.
import { SPEC, GUIDE } from '../src/agent/spec.js';
import { sorry } from './tables.js';
import { bring } from './bring.js';
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'], { version } = await Bun.file(new URL('../package.json', import.meta.url)).json();
const CODE = { type: 'string', description: 'The code of the table, as the game master gave it, such as K7QM-4XPD' };
const TOOLS = Object.entries(SPEC).map(([name, t]) => ({ name, description: t.d, inputSchema: { ...t.p, properties: { code: CODE, ...t.p.properties }, required: ['code', ...t.p.required] }, annotations: { readOnlyHint: !!t.reads, destructiveHint: !!t.risky, openWorldHint: name === 'import_model' } }));
const json = (d, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } }), fail = (code, message, status = 400) => json({ jsonrpc: '2.0', id: null, error: { code, message } }, status);

async function answer({ method, params: p = {} }, tables) {
  if (method === 'initialize') return { result: { protocolVersion: VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: 'wyrdwood', title: 'Wyrdwood', version }, instructions: GUIDE } };
  if (method === 'ping') return { result: {} }; if (method === 'tools/list') return { result: { tools: TOOLS } }; if (method !== 'tools/call') return { error: { code: -32601, message: 'Method not found' } };
  if (!Object.hasOwn(SPEC, p.name)) return { error: { code: -32602, message: 'Unknown tool' } }; const { code, ...args } = p.arguments || {};
  if (p.name === 'import_model' && tables.has(code)) try { args.file = await bring(args.url); } catch (e) { return { result: sorry(e.message) }; }
  return { result: await tables.call(code, p.name, args) };
}
export async function mcp(req, tables) {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } }); const v = req.headers.get('MCP-Protocol-Version'); if (v && !VERSIONS.includes(v)) return fail(-32000, `Bad Request: Unsupported protocol version (supported versions: ${VERSIONS.join(', ')})`);
  let q; try { q = await req.json(); } catch { return fail(-32700, 'Parse error'); } const one = async m => m?.jsonrpc !== '2.0' || typeof m.method !== 'string' ? { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } } : m.id === undefined ? null : { jsonrpc: '2.0', id: m.id, ...await answer(m, tables) };
  if (!Array.isArray(q)) { const a = await one(q); return a ? json(a) : new Response(null, { status: 202 }); }
  const l = []; for (const m of q.slice(0, 20)) { const a = await one(m); if (a) l.push(a); } return l.length ? json(l) : new Response(null, { status: 202 });
}
