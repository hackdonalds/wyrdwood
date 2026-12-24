// Better voices for English: twelve people who can be angry, afraid or merry, made on this device by a small network (see engine.js). Nothing leaves the device.
// They are fetched once, when somebody asks for them. Until then, and in other languages, the device's own voices speak.
export const SIZE = 21, VOICES = [['caro', 'f'], ['alba', 'f'], ['anna', 'f'], ['fay', 'f'], ['nia', 'f'], ['eve', 'f'], ['bill', 'm'], ['stuart', 'm'], ['peter', 'm'], ['carl', 'm'], ['paul', 'm'], ['mike', 'm']], ALL = 20.8e6;
const MARK = { merry: '[enthusiasm]', excited: ['[elation]', 2], angry: ['[anger]', 2.5], afraid: '[fear] [surprise]', sad: '[sadness]', whispering: ['[affection]', 3, 0.5], shouting: '|shouting|', laughing: ['<laughter>', 2], surprised: '[surprise]', proud: '[pride]', tender: '[affection]', disgusted: '[disgust]', weary: ['[helplessness]', 1.8], sighing: ['<sigh>', 2], coughing: ['<cough>', 2], crying: ['<crying>', 2], screaming: ['<screaming>', 2], humming: ['<humming>', 2], sniffing: ['<sniff>', 2] }; // the mark, how much is made of it, how loud
// Sounds need something to be made of.
const CUE = { laughing: [/^\W*ha/i, 'Haha, '], sighing: [/^\W*a+h/i, 'Ahh, '], coughing: [/^\W*ahem/i, 'Ahem, '], crying: [/^\W*(boo|sob)/i, 'Boohoo, '], screaming: [/^\W*a+h/i, 'Aaah! '], humming: [/^\W*h?m+/i, 'Hmm, '], sniffing: [/^\W*sf/i, 'Sff, '] };
const BASE = new URL(import.meta.env.BASE_URL, location.href).href, KEY = 'lh.mouth', NOW = '2'; /* goes up with VER in worker.js */ let state = 'none', W = null, C = null, out = null, now = null, n = 0, idle = 0, pace = 0, getting = null;
export const able = typeof Worker === 'function' && typeof DecompressionStream === 'function' && typeof caches === 'object' && typeof WebAssembly === 'object';
try { if (able && localStorage[KEY]) { const [s, v] = localStorage[KEY].split(':'); state = v !== NOW ? 'old' : s === 'off' ? 'off' : 'here'; } } catch { /* nothing is kept here */ }
export const status = () => state, ready = () => state === 'here';
const mark = s => { state = s; try { s === 'none' ? delete localStorage[KEY] : localStorage[KEY] = s + ':' + NOW; } catch { /* for this visit only */ } };
function worker() {
  clearTimeout(idle); if (W) return W; W = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); W.postMessage({ t: 'base', base: BASE });
  W.onmessage = ({ data: q }) => { if (q.t === 'got') getting?.on(Math.min(0.99, q.n / ALL)); else if (q.t === 'here') { const g = getting; getting = null; mark('here'); g?.ok(true); rest(); } else if (q.t === 'fail') { console.warn('voices', q.e); const g = getting; getting = null; g?.ok(false); drop(); } else if (now && q.n === now.n) q.t === 'sound' ? now.sound(q) : now.over(q.e); };
  W.onerror = e => { console.warn('voices', e.message); const g = getting; getting = null; g?.ok(false); now?.over('worker'); drop(); }; return W;
}
const drop = () => { W?.terminate(); W = null; }, rest = () => { clearTimeout(idle); idle = setTimeout(() => { if (!now && !getting) drop(); }, 240000); }; // a phone needs its memory back
/** Fetches the voices. on(0..1) hears how far it is. */
export function get(on) { if (!able || getting) return Promise.resolve(false); touch(); navigator.storage?.persist?.().catch?.(() => {}); return new Promise(ok => { getting = { on, ok }; worker().postMessage({ t: 'get' }); }); }
/** Somebody will speak soon: get ready. */
export const warm = () => { if (state === 'here' && !W) { worker().postMessage({ t: 'warm' }); rest(); } };
export async function remove() { stop(); drop(); mark('none'); await caches.delete('wyrd-voice:1').catch(() => {}); }
export function use(v) { if (state === 'here' || state === 'off') { stop(); mark(v ? 'here' : 'off'); } }
// Phones play sound only after a touch.
function touch() { try { C ||= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { out = C.createGain(); const l = C.createDynamicsCompressor(); l.threshold.value = -10; l.ratio.value = 4; out.connect(l).connect(C.destination); } if (C.state !== 'running' && !document.hidden) C.resume(); } catch { C = null; } }
if (able) { for (const k of ['pointerup', 'keydown']) addEventListener(k, () => { if (state === 'here') touch(); }, { capture: true, passive: true }); document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : now && C.resume(); }); }
/** Which of the voices somebody has: the one that was picked, or always the same one for the same number. */
export const who = v => { if (VOICES.some(q => q[0] === v.n)) return v.n; const l = VOICES.filter(q => !v.g || q[1] === v.g); return l[Math.abs(v.s | 0) % l.length][0]; };
export function stop() { if (!now) return; const q = now; W?.postMessage({ t: 'stop', n: q.n }); for (const s of q.on) try { s.stop(); } catch { /* not begun */ } q.end(true); }
/** Says [{ s: text, m: mood }], one after the other. Resolves to true when it was heard to the end or stopped, to false when it could not be said and another voice should. */
export function say(list, v = {}, vol = 1) {
  stop(); touch(); if (!C || document.hidden) return Promise.resolve(false); const rate = (p => p < 1 ? 1 - (1 - p) * 0.32 : 1 + (p - 1) * 0.3)(v.p ?? 1);
  return new Promise(ok => {
    const q = now = { n: ++n, on: new Set(), wait: [], at: 0, heard: false, all: false, end(r) { if (now !== q) return; now = null; clearTimeout(q.late); rest(); ok(r); },
      sound({ w, k }) { pace = pace ? pace * 0.7 + k * 0.3 : k; clearTimeout(q.late); q.wait.push(w); if (q.heard || k / rate > 1.15) q.play(); }, // a slow phone finishes the line first, so there are no gaps
      play() { for (const w of q.wait.splice(0)) { const b = C.createBuffer(1, w.length, 24000); b.getChannelData(0).set(w); const s = C.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(out); q.at = Math.max(C.currentTime + 0.06, q.at); s.start(q.at); q.at += w.length / 24000 / rate; q.heard = true; q.on.add(s); s.onended = () => { q.on.delete(s); if (q.all && !q.on.size) q.end(true); }; } },
      over(e) { if (e) console.warn('voices', e); if (e === 'gone') mark('none'); q.all = true; q.play(); if (!q.heard) return q.end(false); if (!q.on.size) q.end(true); else q.late = setTimeout(() => q.end(true), (q.at - C.currentTime) * 1000 + 1500); } };
    out.gain.value = vol * 1.15; q.late = setTimeout(() => { if (!q.heard && !q.wait.length) { W?.postMessage({ t: 'stop', n: q.n }); q.end(false); } }, 45000); // loading takes a while on a phone, and another voice in between would be worse than waiting
    worker().postMessage({ t: 'say', n: q.n, l: list.slice(0, 40).map(({ s, m }) => ({ s: (CUE[m] && !CUE[m][0].test(s) ? CUE[m][1] : '') + s.slice(0, 1200), ...(([mark = '', push = 3, loud = 1]) => ({ mark, push, loud }))([MARK[m] || ''].flat()) })), o: { voice: who(v), seed: 7 + (v.s | 0) } });
  });
}
export const speed = () => pace;
