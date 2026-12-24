// Finds the figure in a picture, in its own thread. Fetches what it needs once and keeps it; pictures never leave the device.
import * as ort from 'onnxruntime-web/wasm';
const BOX = 'wyrd-cut:1', /* a new number, here and in cut.js, when public/cut/model.bin or the version of onnxruntime-web changes */ PARTS = ['run', 'model'], N = 320; let base = '', net = null;
const at = p => `${base}cut/${p}.bin`, open = b => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
async function part(p, on) {
  const c = await caches.open(BOX), k = await c.match(at(p)); if (k) { const b = await k.arrayBuffer(); on(b.byteLength); return b; } const r = await fetch(at(p)); if (!r.ok) throw new Error('missing ' + p); const l = [], d = r.body.getReader(); for (;;) { const { done, value } = await d.read(); if (done) break; l.push(value); on(value.length); }
  const b = await new Blob(l).arrayBuffer(); await c.put(at(p), new Response(b.slice(0), { headers: { 'Content-Type': 'application/octet-stream' } })).catch(() => { /* no room: for this time only */ }); return b;
}
const make = on => net ||= (async () => { const run = await open(await part(PARTS[0], on)), model = await open(await part(PARTS[1], on)); Object.assign(ort.env.wasm, { numThreads: 1, wasmBinary: run }); ort.env.logLevel = 'error'; return ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'] }); })().catch(e => { net = null; throw e; });
onmessage = async ({ data: q }) => {
  if (q.base) base = q.base; try {
    let n = 0, last = 0; const s = await make(v => { n += v; if (n - last > 300000) { last = n; postMessage({ n }); } }); postMessage({ here: 1 }); const d = q.d, x = new Float32Array(3 * N * N), M = [0.485, 0.456, 0.406], D = [0.229, 0.224, 0.225]; let top = 1; for (let i = 0; i < d.length; i++) if (i % 4 < 3 && d[i] > top) top = d[i];
    for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) x[c * N * N + i] = (d[i * 4 + c] / top - M[c]) / D[c]; const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, N, N]) }), y = Float32Array.from(r[s.outputNames[0]].data); let a = Infinity, b = -Infinity; for (const v of y) { if (v < a) a = v; if (v > b) b = v; } for (let i = 0; i < y.length; i++) y[i] = (y[i] - a) / (b - a + 1e-6); postMessage({ y }, [y.buffer]);
  } catch (e) { postMessage({ e: String(e?.message || e) }); }
};
