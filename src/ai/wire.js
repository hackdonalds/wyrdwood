// Asking and listening, in the chat format that nearly every AI service speaks.
// stream() is what the agent (pi-agent-core) talks through; once() is a single question that must be answered with one filled-in form.
import { createAssistantMessageEventStream, getCurrentSystemPrompt, getCurrentTools } from '@earendil-works/pi-ai';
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
const parse = s => { try { const v = JSON.parse(s || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return null; } };

export function stream(model, context, options = {}) {
  const S = createAssistantMessageEventStream(), m = { role: 'assistant', content: [], api: 'wyrd', provider: 'wyrd', model: model.id, usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } }, stopReason: 'stop', timestamp: Date.now() };
  (async () => {
    const calls = new Map(); let said = -1; S.push({ type: 'start', partial: m });
    try {
      for await (const e of talk({ system: getCurrentSystemPrompt(context.messages), tools: getCurrentTools(context.messages), messages: context.messages.filter(q => q.role !== 'system'), }, options.signal)) {
        if (e.t) { if (said < 0) { said = m.content.push({ type: 'text', text: '' }) - 1; S.push({ type: 'text_start', contentIndex: said, partial: m }); } m.content[said].text += e.t; S.push({ type: 'text_delta', contentIndex: said, delta: e.t, partial: m }); }
        else if (e.i !== undefined) { let c = calls.get(e.i); if (!c) { calls.set(e.i, c = { raw: '', q: { type: 'toolCall', id: e.id, name: e.name, arguments: {} } }); c.at = m.content.push(c.q) - 1; S.push({ type: 'toolcall_start', contentIndex: c.at, partial: m }); } if (e.a) { c.raw += e.a; S.push({ type: 'toolcall_delta', contentIndex: c.at, delta: e.a, partial: m }); } }
        else if (e.end) { if (said >= 0) S.push({ type: 'text_end', contentIndex: said, content: m.content[said].text, partial: m }); for (const c of calls.values()) { const a = parse(c.raw); if (a) c.q.arguments = a; else c.q.argumentsError = 'The arguments were not valid JSON.'; S.push({ type: 'toolcall_end', contentIndex: c.at, toolCall: c.q, partial: m }); } if (e.use) Object.assign(m.usage, { input: e.use.in, output: e.use.out, totalTokens: e.use.in + e.use.out }); m.stopReason = e.end === 'length' ? 'length' : calls.size ? 'toolUse' : 'stop'; }
      }
      S.push({ type: 'done', reason: m.stopReason, message: m });
    } catch (e) { m.stopReason = options.signal?.aborted ? 'aborted' : 'error'; m.errorMessage = e?.code || (options.signal?.aborted ? 'aborted' : 'busy'); if (!e?.code && !options.signal?.aborted) console.warn('AI stream', e); S.push({ type: 'error', reason: m.stopReason, error: m }); }
    S.end(m);
  })(); return S;
}

/** One question whose answer is one filled-in form (a JSON schema). */
export async function once({ system, ask, form, signal, pics }) {
  let raw = ''; const messages = [{ role: 'user', content: pics?.length ? [{ type: 'text', text: ask }, ...pics] : ask }];
  for await (const e of talk({ system, messages, tools: [{ name: 'answer', description: 'Give the answer', parameters: form }], must: true }, signal)) if (e.i === 0 && e.a) raw += e.a;
  const v = parse(raw); if (!v || !raw) throw new Oops('cut_short'); return v;
}
