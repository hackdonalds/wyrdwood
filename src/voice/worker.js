// The speaker in its own thread, so the board never waits for it. Fetches what it needs once, keeps it, and turns texts into sound.
import * as ort from 'onnxruntime-web/wasm';
import { Engine } from './engine.js';
const BOX = 'wyrd-voice:1', VER = { lm: 2 }, /* a higher number here and for NOW in mouth.js when a file in public/voice or the version of onnxruntime-web changes: only that file is fetched again */ PARTS = ['run', 'lm', 'dec', 'pack']; let base = '', making = null, stop = 0;
const at = p => `${base}voice/${p}.bin${VER[p] ? '?' + VER[p] : ''}`, box = () => caches.open(BOX), say = (o, x) => postMessage(o, x);
async function part(p, on, net) { // from the box, or from the net and into the box
  const c = await box(), k = await c.match(at(p)); if (k) { const b = await k.arrayBuffer(); on?.(b.byteLength); return b; }
  if (!net) throw new Error('gone'); // the browser threw it away: nobody fetches 21 MB again without being asked
  const r = await fetch(at(p)); if (!r.ok) throw new Error('missing ' + p); const l = [], d = r.body.getReader(); for (;;) { const { done, value } = await d.read(); if (done) break; l.push(value); on?.(value.length); } const b = await new Blob(l).arrayBuffer(); await c.put(at(p), new Response(b.slice(0), { headers: { 'Content-Type': 'application/octet-stream' } })); return b;
}
const open = b => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const make = () => making ||= (async () => {
  const [run, lm, dec, pack] = await Promise.all(PARTS.map(async p => open(await part(p)))); Object.assign(ort.env.wasm, { numThreads: 1, wasmBinary: run }); ort.env.logLevel = 'error'; const o = { executionProviders: ['wasm'] };
  return new Engine(ort, await ort.InferenceSession.create(new Uint8Array(lm), o), await ort.InferenceSession.create(new Uint8Array(dec), o), pack);
})().catch(e => { making = null; throw e; });
let line = Promise.resolve();
onmessage = ({ data: q }) => {
  if (q.t === 'base') base = q.base;
  else if (q.t === 'get') (async () => { let n = 0, last = 0; for (const p of PARTS) await part(p, v => { n += v; if (n - last > 200000) { last = n; say({ t: 'got', n }); } }, true); await make(); const c = await box(), keep = new Set(PARTS.map(p => new URL(at(p), self.location).href)); for (const k of await c.keys()) if (!keep.has(k.url)) await c.delete(k); say({ t: 'here' }); })().catch(e => say({ t: 'fail', e: String(e?.message || e) }));
  else if (q.t === 'warm') make().catch(() => {});
  else if (q.t === 'stop') stop = q.n;
  else if (q.t === 'say') line = line.then(async () => { if (q.n <= stop) return; try { const E = await make(), t0 = performance.now(); let d = 0; for (const { s, mark, push, loud } of q.l) await E.say(s, { ...q.o, mark, push }, w => { if (loud !== 1) for (let i = 0; i < w.length; i++) w[i] *= loud; d += w.length / 24000; say({ t: 'sound', n: q.n, w, k: d / (performance.now() - t0) * 1000 }, [w.buffer]); }, () => q.n <= stop); say({ t: 'done', n: q.n }); } catch (e) { say({ t: 'done', n: q.n, e: String(e?.message || e) }); } });
};
