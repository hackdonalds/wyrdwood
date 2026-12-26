// What the agent (pi-agent-core) talks through. It comes with the agent, once an AI is linked: most tables never need it.
import { createAssistantMessageEventStream, getCurrentSystemPrompt, getCurrentTools } from '@earendil-works/pi-ai';
import { parse, talk } from './wire.js';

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
