// Plays spoken lines, one at a time. Phones play sound only after a touch.
let C = null, out = null, now = null;
function touch() { try { C ||= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { out = C.createGain(); const l = C.createDynamicsCompressor(); l.threshold.value = -10; l.ratio.value = 4; out.connect(l).connect(C.destination); } if (C.state !== 'running' && !document.hidden) C.resume(); } catch { C = null; } }
let armed = false; /** From now on a touch wakes the speaker. */
export function arm() { if (armed) return; armed = true; for (const k of ['pointerup', 'keydown']) addEventListener(k, touch, { capture: true, passive: true }); document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : now && C.resume(); }); touch(); }
export function stop() { const q = now; if (!q) return; now = null; try { q.s.stop(); } catch { /* not begun */ } q.ok(true); }
/** Plays a sound file. rate: 1 as it is, lower is deeper and slower. Resolves to true when it was heard or stopped, to false when it cannot be played. */
export async function play(file, rate = 1, vol = 1) {
  arm(); touch(); if (!C || document.hidden) return false; let b; try { b = await new Promise((ok, no) => C.decodeAudioData(file.slice(0), ok, no)?.catch?.(no)); } catch { return false; } stop();
  if (C.state !== 'running') { await Promise.race([C.resume(), new Promise(r => setTimeout(r, 300))]).catch(() => {}); if (C.state !== 'running') return false; }
  return new Promise(ok => { const s = C.createBufferSource(), q = now = { s, ok }; s.buffer = b; s.playbackRate.value = rate; out.gain.value = vol; s.connect(out); s.onended = () => { if (now === q) { now = null; ok(true); } }; s.start(); setTimeout(() => { if (now === q) { now = null; ok(true); } }, b.duration / rate * 1000 + 3000); });
}
