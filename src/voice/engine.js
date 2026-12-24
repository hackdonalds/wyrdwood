// Speaks with MakoraTTS (Izahat2/MakoraTTS-18M, built on Kyutai's Pocket TTS, both CC BY 4.0), as it was exported by tools/voice. Two small networks: one writes twelve and a half
// "latents" for every second of speech, the other turns them into sound. This file only knows numbers; loading is in worker.js.
const DIM = 512, Z = 32, KV = 8 * 2 * 8 * 64, MEM = 49;
const half = u => { const o = new Float32Array(u.length); for (let i = 0; i < u.length; i++) { const h = u[i], s = h & 0x8000 ? -1 : 1, e = h >> 10 & 31, f = h & 1023; o[i] = e ? e === 31 ? s * Infinity : s * 2 ** (e - 15) * (1 + f / 1024) : s * 2 ** -14 * f / 1024; } return o; };
/** Text to numbers as SentencePiece does it: the likeliest way to cut it into known pieces. Marks such as [anger] stay whole. */
export function tokenizer(vocab) {
  const id = new Map(vocab.map(([p], i) => [p, i])), marks = vocab.filter(([p, s], i) => i > 3 && !s && /^[[<|]/.test(p)).map(q => q[0]), cut = new RegExp('(' + marks.map(m => m.replace(/[[\]|<>]/g, '\\$&')).join('|') + ')'), low = Math.min(...vocab.map(q => q[1])) - 10, long = Math.max(...vocab.map(q => q[0].length));
  const part = s => { const n = s.length, best = new Float64Array(n + 1).fill(-Infinity), from = new Int32Array(n + 1), what = new Int32Array(n + 1); best[0] = 0; for (let i = 0; i < n; i++) { if (best[i] === -Infinity) continue; for (let l = 1; l <= long && i + l <= n; l++) { const k = id.get(s.slice(i, i + l)); if (k === undefined || k < 4) continue; const v = best[i] + vocab[k][1]; if (v > best[i + l]) { best[i + l] = v; from[i + l] = i; what[i + l] = k; } } const w = s.codePointAt(i) > 65535 ? 2 : 1; if (best[i] + low > best[i + w]) { best[i + w] = best[i] + low; from[i + w] = i; what[i + w] = 0; } } const o = []; for (let i = n; i > 0; i = from[i]) if (what[i] || o.at(-1) !== 0) o.push(what[i]); return o.reverse(); };
  return text => ('▁' + text.normalize('NFKC').replace(/\s+/g, ' ').trim().replace(/ /g, '▁')).split(cut).flatMap(s => !s ? [] : marks.includes(s) ? [id.get(s)] : part(s));
}
/** Tidy text in pieces short enough to be said in one go. */
export function pieces(text, count) {
  let s = text.normalize('NFKC').replace(/[–—]/g, ',').replace(/[‘’]/g, "'").replace(/["“”„«»*_#()[\]{}<>|]/g, ' ').replace(/\s+/g, ' ').replace(/\s+([,.!?;:])/g, '$1').trim(); if (!/[\p{L}\p{N}]/u.test(s)) return [];
  const out = []; for (let q of s.match(/[^.!?…]+[.!?…]*\s*/g) || [s]) { q = q.trim(); if (!/[\p{L}\p{N}]/u.test(q)) continue; const l = count(q) > 48 ? q.split(/(?<=[,;:])\s/) : [q]; for (const p of l) { const a = out.at(-1); if (a && count(a + ' ' + p) <= 48) out[out.length - 1] = a + ' ' + p; else out.push(p); } }
  return out.map(p => { p = p[0].toUpperCase() + p.slice(1); return /[.!?…]$/.test(p) ? p : p.replace(/[,;:\-\s]+$/, '') + '.'; });
}
export class Engine {
  constructor(ort, lm, dec, pack) {
    this.ort = ort; this.lm = lm; this.dec = dec; const n = new DataView(pack).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(pack, 4, n))), body = 4 + n; this.voices = head.voices; this.encode = tokenizer(head.vocab); this.known = new Map();
    this.get = k => { const [at, shape] = head.at[k]; return half(new Uint16Array(pack.slice(body + at * 2, body + (at + shape.reduce((a, b) => a * b)) * 2))); }; this.embed = this.get('embed'); this.inp = this.get('inp'); this.bos = this.get('bos');
  }
  T(d, s, t = 'float32') { return new this.ort.Tensor(t, d, s); }
  static mul(M, v, n) { const o = new Float32Array(n * DIM); for (let t = 0; t < n; t++) for (let r = 0; r < DIM; r++) { let a = 0; for (let c = 0; c < Z; c++) a += M[r * Z + c] * v[t * Z + c]; o[t * DIM + r] = a; } return o; }
  async step(S, emb, noise, other, push) { // S: { kv, n } is all that was heard and said so far
    const t = emb.length / DIM, r = await this.lm.run({ emb: this.T(emb, [t, DIM]), past: this.T(S.kv.subarray(0, S.n * KV), [S.n, 8, 2, 8, 64]), noise: this.T(noise, [1, Z]), other: this.T(other || new Float32Array(64), [1, 64]), push: this.T(Float32Array.of(other ? push : 1), [1]) }); S.kv.set(r.kv.data, S.n * KV); S.n += t; return r;
  }
  async voice(name) { // listening to the recording of a voice: once, then it is remembered
    let v = this.known.get(name); if (v) return v; const z = this.get('v_' + name), n = z.length / Z, e = new Float32Array((n + 1) * DIM); e.set(this.get('bosv')); e.set(Engine.mul(this.get('spk'), z, n), DIM); v = { kv: new Float32Array((n + 1) * KV), n: 0 }; await this.step(v, e, new Float32Array(Z)); if (this.known.size > 5) this.known.delete(this.known.keys().next().value); this.known.set(name, v); return v;
  }
  /** Says a text; on(sound) gets pieces of 24 kHz sound as they are ready. mark: marks the model knows, or ''. push: how much is made of them.
   *  On its own a mark is hardly heard: a calm recording wins. So every moment is thought twice, with the mark and without, and the difference is made larger. */
  async say(text, { voice = 'bill', mark = '', push = 3, seed = 1, heat = 0.3 } = {}, on = () => {}, stopped = () => false) {
    const V = await this.voice(voice); let r = seed >>> 0 || 1; const rnd = () => { r = r + 0x6D2B79F5 | 0; let t = Math.imul(r ^ r >>> 15, 1 | r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, sd = Math.sqrt(heat), noise = () => Float32Array.from({ length: Z }, () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.283185 * rnd()) * sd);
    for (const p of pieces(text, s => this.encode(s).length)) {
      if (stopped()) return; const begin = async s => { const ids = this.encode(s), S = { kv: new Float32Array((V.n + ids.length + most) * KV), n: V.n }, e = new Float32Array(ids.length * DIM); S.kv.set(V.kv); ids.forEach((k, i) => e.set(this.embed.subarray(k * DIM, (k + 1) * DIM), i * DIM)); await this.step(S, e, new Float32Array(Z)); return S; }, most = Math.ceil((this.encode(p).length / 3 + 2) * 12.5), S = await begin(mark ? mark + ' ' + p : p), P = mark && push > 1 ? await begin(p) : null;
      let last = this.bos, end = -1, D = null, wait = [], first = true; const after = p.split(' ').length < 5 ? 4 : 2, flush = async () => { if (!wait.length) return; const l = new Float32Array(wait.length * Z); wait.forEach((q, i) => l.set(q, i * Z)); wait = []; D ||= this.fresh(); const w = await this.decode(D, l); if (first) { for (let i = 0; i < 120; i++) w[i] *= i / 120; first = false; } on(w); };
      for (let i = 0; i < most && !stopped(); i++) { const e = Engine.mul(this.inp, last, 1), o = P && (await this.step(P, e, new Float32Array(Z))).cond.data, q = await this.step(S, e, noise(), o, push); if (end < 0 && i >= 6 && q.eos.data[0] > -1) end = i; if (end >= 0 && i >= end + after) break; last = Float32Array.from(q.latent.data); wait.push(last); if (wait.length >= (first ? 4 : 8)) await flush(); }
      await flush();
    }
  }
  fresh() { const D = { pos: 0, kv: this.T(new Float32Array(12 * 2 * MEM * 4 * 32), [12, 2, MEM, 4, 32]) }; [[128, 16], [128, 2], [128, 6], [128, 2], [64, 5], [64, 2], [32, 4], [32, 2], [32, 2]].forEach(([c, n], i) => { D['s' + i] = this.T(new Float32Array(c * n), [1, c, n]); }); return D; }
  async decode(D, l) { const n = l.length / Z, { pos, ...st } = D, r = await this.dec.run({ lat: this.T(l, [n, Z]), pos: this.T(BigInt64Array.of(BigInt(pos)), [], 'int64'), ...st }); D.pos += n * 16; for (const k of Object.keys(st)) D[k] = r[k + '_']; return Float32Array.from(r.wav.data); }
}
