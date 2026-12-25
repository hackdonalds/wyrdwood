// The camera as a director would hold it. It only ever leans on top of where you are looking
// (stage.lean), so your own view is never changed and any touch takes over at once.
import { clamp } from './world.js';
const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

export class Director {
  constructor(st) { this.st = st; this.on = true; this.shots = []; this.shake = 0; st.lean = null; st.pace = 1; }
  get off() { return !this.on || !!this.st.hero || this.st.calm || this.st.sharp || document.body.classList.contains('film'); }
  // f: [x, z] to lean to, how close, how far to swing round, and the timing in seconds
  shot(o) { if (this.off) return; const now = this.shots.at(-1); if (now && now.out === undefined) now.out = 0; this.shots.push({ t: 0, k: 0, top: 0, in: 0.5, hold: 1, away: 0.7, close: 0.75, turn: 0, drop: 0, ...o }); if (this.shots.length > 3) this.shots.shift(); }
  cancel() { for (const s of this.shots) s.out ??= 0; this.shake = 0; this.slow = 0; }
  kick(k) { if (!this.off) this.shake = Math.max(this.shake, k); }
  // Time runs slow for `len` real seconds, starting after `wait`
  drag(wait, len, pace) { if (!this.off) this.slowly = { wait, len, pace }; }
  roll(o, crit) { // a throw: move in on where it comes to rest
    const l = o.list; if (!l.length || this.off) return 0; let x = 0, z = 0; for (const d of l) { const n = d.rec.length; x += d.rec[n - 7]; z += d.rec[n - 5]; } x /= l.length; z /= l.length; const q = this.st.orbit; if (Math.hypot(x - q.x, z - q.z) > q.dist * 0.75) return 0;
    let extra = 0; if (crit && o.end > 0.7) { const cut = 0.42, pace = 0.3; extra = cut / pace - cut; this.drag(o.end - cut, cut / pace, pace); }
    this.shot({ x, z, in: Math.max(0.5, o.end * 0.85), hold: extra + (crit ? 1.7 : 0.9), close: crit ? 0.42 : 0.72, turn: crit ? 0.22 : 0.06, drop: crit ? 0.12 : 0.04, away: 0.9 }); return extra;
  }
  strike(a, b) { // a: attacker, b: target, both standing somewhere on screen
    const st = this.st, q = st.orbit, p = a.root.position, r = b.root.position, x = (p.x + r.x) / 2, z = (p.z + r.z) / 2, d = Math.hypot(r.x - p.x, r.z - p.z); if (Math.hypot(x - q.x, z - q.z) > q.dist * 0.7) return; const side = Math.atan2(r.x - p.x, r.z - p.z) + Math.PI / 2, near = v => Math.atan2(Math.sin(v - q.yaw), Math.cos(v - q.yaw)), s0 = near(side), s1 = near(side + Math.PI), turn = clamp(Math.abs(s0) < Math.abs(s1) ? s0 : s1, -0.7, 0.7);
    const D = clamp(5.2 + d * 1.1, 5.5, 13); this.shot({ x, z, in: 0.34, hold: 0.75, away: 0.75, close: Math.min(1, D / q.dist), turn, drop: 0.16 }); this.drag(0.3, 0.42, 0.45);
  }
  // Once a frame, before anything moves. Returns the pace time should run at.
  tick(dt) {
    const st = this.st, s = this.slowly; let pace = 1; if (s) { if (s.wait > 0) s.wait -= dt; else if ((s.len -= dt) > 0) pace = s.pace; else this.slowly = null; }
    if (!this.shots.length && this.shake < 0.002) { if (st.lean) { st.lean = null; st.moveCam(); } return pace; }
    const L = { x: 0, z: 0, k: 0, zoom: 1, turn: 0, drop: 0, sx: 0, sy: 0 }; this.shots = this.shots.filter(q => { q.t += dt; if (q.out === undefined) { q.k = smooth(q.t / q.in); if (q.t > q.in + q.hold) q.out = 0; q.top = q.k; } else { q.out += dt; q.k = q.top * (1 - smooth(q.out / q.away)); if (q.out > q.away) return false; } L.x += q.x * q.k; L.z += q.z * q.k; L.k += q.k; L.zoom *= 1 + (q.close - 1) * q.k; L.turn += q.turn * q.k; L.drop += q.drop * q.k; return true; });
    if (L.k > 0) { L.x /= L.k; L.z /= L.k; L.k = Math.min(1, L.k); } this.shake *= Math.exp(-dt * 5.5); this.clock = (this.clock || 0) + dt; const c = this.clock, a = this.shake; L.sx = a * (Math.sin(c * 71) + Math.sin(c * 43 + 1)) * 0.5; L.sy = a * (Math.sin(c * 59 + 2) + Math.sin(c * 37)) * 0.5; st.lean = L; st.moveCam(); return pace;
  }
}
export { smooth };
