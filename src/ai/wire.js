// Asking and listening, in the chat format that nearly every AI service speaks.
// once() is a single question that must be answered with one filled-in form.
import { ready, refused, failed, spare, Oops } from './link.js';
let hide = s => s; /** The last thing that happens to every text before it leaves: names of players are taken out here. */
export const veil = f => { hide = f; };
const clean = m => typeof m.content === 'string' ? { ...m, content: hide(m.content) } : Array.isArray(m.content) ? { ...m, content: m.content.map(q => q.type === 'text' ? { ...q, text: hide(q.text) } : q) } : m;
const text = c => typeof c === 'string' ? c : (c || []).filter(q => q.type === 'text').map(q => q.text).join('\n'), pic = q => `data:${q.mimeType};base64,${q.data}`;

function chat(o, { system, messages, tools, must }) {
  const l = [{ role: 'system', content: system }]; for (const m of messages.map(clean)) {
    if (m.role === 'user') l.push({ role: 'user', content: typeof m.content === 'string' ? m.content : m.content.map(q => q.type === 'image' ? { type: 'image_url', image_url: { url: pic(q) } } : { type: 'text', text: q.text }) });
    else if (m.role === 'assistant') { const c = m.content.filter(q => q.type === 'toolCall'), s = text(m.content); if (s || c.length) l.push({ role: 'assistant', content: s || null, ...(c.length ? { tool_calls: c.map(q => ({ id: q.id, type: 'function', function: { name: q.name, arguments: JSON.stringify(q.arguments || {}) } })) } : {}) }); }
    else if (m.role === 'toolResult') l.push({ role: 'tool', tool_call_id: m.toolCallId, content: text(m.content) || 'done' });
  }
  return { model: o.model, messages: l, stream: true, ...(tools?.length ? { tools: tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } })) } : {}), ...(must && !o.noMust ? { tool_choice: 'required' } : {}), ...(o.kind === 'openrouter' ? { ...(o.noThink || o.effort === 'off' ? {} : { reasoning: { effort: o.effort || 'none' } }), provider: { sort: 'latency' } } : {}) };
}
async function* events(body) { const rd = body.pipeThrough(new TextDecoderStream()).getReader(); let buf = ''; for (;;) { const { done, value } = await rd.read(); buf += done ? '\n' : value; const l = buf.split('\n'); buf = l.pop(); for (const s of l) if (/^data: ?\[DONE\]/.test(s)) yield 'DONE'; else if (s.startsWith('data:')) { let e; try { e = JSON.parse(s.slice(5)); } catch { continue; } yield e; } if (done) return; } }

/** Yields { t: text } for a bit of text, { i, id, name, a } for a bit of a call to tool number i, and ends with { end, use }. */
export async function* talk(q, signal) {
  const o = ready(); let r; for (let i = 0; ; i++) {
  try { r = await fetch(o.url + '/chat/completions', { method: 'POST', signal, headers: { 'Content-Type': 'application/json', ...(o.key ? { Authorization: 'Bearer ' + o.key } : {}), ...(o.kind === 'openrouter' ? { 'X-Title': 'Wyrdwood' } : {}) }, body: JSON.stringify(chat(o, q)) }); } catch (e) { if (signal?.aborted) throw e; throw new Oops('offline'); }
  if (r.ok) break; const e = await refused(r), why = String(e.more || ''); if (i < 2 && r.status === 400 && /reasoning|effort/i.test(why) && !o.noThink) { spare('noThink'); continue; } if (i < 2 && r.status === 400 && /tool_choice/i.test(why) && !o.noMust) { spare('noMust'); continue; } throw e; }
  let end = '', use = null, count = 0, said = false, all = false; const at = new Map();
  for await (const e of events(r.body)) {
    if (e === 'DONE') { all = true; continue; }
    if (e.error) throw failed(e.error); if (e.usage) use = { in: e.usage.prompt_tokens || 0, out: e.usage.completion_tokens || 0 }; const c = e.choices?.[0]; if (!c) continue; if (c.delta?.content) said = true; if (c.delta?.content) yield { t: c.delta.content };
    for (const k of c.delta?.tool_calls || c.message?.tool_calls || []) { const i = k.index ?? 0, now = at.get(i), first = !now || k.id && now.id && k.id !== now.id && !!k.function?.name; if (first) at.set(i, { n: count++, id: k.id }); const q = at.get(i), a = k.function?.arguments; yield { i: q.n, ...(first ? { id: k.id || 'call' + q.n + Date.now(), name: k.function?.name } : {}), a: a && typeof a === 'object' ? JSON.stringify(a) : a || '' }; } // some services number every call 0
    if (c.finish_reason) end = c.finish_reason === 'length' ? 'length' : 'stop';
  }
  if (!end && all && (count || said)) end = 'stop'; if (!end) throw new Oops('cut_short'); yield { end, use };
}
export const parse = s => { try { const v = JSON.parse(s || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return null; } };

/** One question whose answer is one filled-in form (a JSON schema). */
export async function once({ system, ask, form, signal, pics }) {
  let raw = ''; const messages = [{ role: 'user', content: pics?.length ? [{ type: 'text', text: ask }, ...pics] : ask }];
  for await (const e of talk({ system, messages, tools: [{ name: 'answer', description: 'Give the answer', parameters: form }], must: true }, signal)) if (e.i === 0 && e.a) raw += e.a;
  const v = parse(raw); if (!v || !raw) throw new Oops('cut_short'); return v;
}
