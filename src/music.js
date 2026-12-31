// Quiet music made on the spot, so nothing is downloaded: slow chords and a plucked string while the party wanders, a low drone when it
// gets dark or eerie, and drums under a fight. It changes at the end of a bar, never in the middle of one. Off until somebody turns it on.
const hz = n => 440 * 2 ** ((n - 69) / 12);
// notes are MIDI numbers. pad: one chord a bar; pick: notes the string may choose; beat: steps of an eighth on which a drum falls
const SET = {
  wander: { bar: 6.4, pad: [[50, 57, 65], [48, 55, 64], [46, 53, 62], [48, 57, 64]], pick: [62, 64, 65, 69, 72, 74, 76], chance: 0.34, gain: 0.8 },
  night: { bar: 8, pad: [[45, 52, 60], [43, 50, 59], [41, 48, 57], [40, 52, 59]], pick: [57, 60, 64, 67, 69, 72], chance: 0.2, gain: 0.7 },
  eerie: { bar: 7, pad: [[38, 45, 53], [38, 44, 53], [37, 44, 52], [38, 45, 51]], pick: [62, 63, 68, 69, 74], chance: 0.1, gain: 0.8 },
  fight: { bar: 3.2, pad: [[38, 45, 50], [38, 45, 50], [41, 48, 53], [36, 43, 48]], pick: [50, 53, 55, 57, 60], chance: 0.4, gain: 0.75, beat: [1, 0, 0, 0.6, 1, 0, 0.6, 0.4], bass: 1 },
};
// Carols for the Christmas mood, all long out of copyright. A song is a list of bars: a chord, then the tune as [note, eighths] with 0 for a rest.
const F = [41, 53, 57, 60], C7 = [36, 52, 58, 60], Bb = [46, 53, 58, 62], C = [36, 52, 55, 60], G = [43, 50, 55, 59], D = [38, 54, 57, 60];
const SILENT = [...[1, 2].flatMap(() => [[C, [67, 3], [69, 1], [67, 2]], [C, [64, 6]]]), [G, [74, 4], [74, 2]], [G, [71, 6]], [C, [72, 4], [72, 2]], [C, [67, 6]], ...[1, 2].flatMap(() => [[F, [69, 4], [69, 2]], [F, [72, 3], [71, 1], [69, 2]], [C, [67, 3], [69, 1], [67, 2]], [C, [64, 6]]]), [G, [74, 4], [74, 2]], [G, [77, 3], [74, 1], [71, 2]], [C, [72, 6]], [C, [76, 6]], [C, [72, 2], [67, 2], [64, 2]], [G, [67, 3], [65, 1], [62, 2]], [C, [60, 6]], [C, [0, 6]]];
const HALLS1 = [[F, [72, 3], [70, 1], [69, 2], [67, 2]], [F, [65, 2], [67, 2], [69, 2], [65, 2]], [C7, [67, 1], [69, 1], [70, 1], [67, 1], [69, 3], [67, 1]], [F, [65, 2], [64, 2], [65, 4]]];
const HALLS = [...HALLS1, ...HALLS1, [C7, [67, 3], [69, 1], [70, 2], [67, 2]], [F, [69, 3], [70, 1], [72, 2], [67, 2]], [F, [69, 1], [71, 1], [72, 2], [74, 1], [76, 1], [77, 2]], [C, [76, 2], [74, 2], [72, 4]], HALLS1[0], HALLS1[1], [Bb, [74, 1], [74, 1], [74, 1], [74, 1], [72, 3], [70, 1]], [F, [69, 2], [67, 2], [65, 4]], [F, [0, 8]]];
const TREE1 = [[F, [65, 1.5], [65, 0.5], [65, 2], [67, 2]], [F, [69, 1.5], [69, 0.5], [69, 3], [69, 1]], [C7, [67, 1], [69, 1], [70, 2], [64, 2]]];
const TREE = [[F, [0, 4], [60, 2]], ...TREE1, [F, [67, 2], [65, 2], [0, 1], [72, 1]], [Bb, [72, 1], [69, 1], [74, 3], [72, 1]], [C7, [72, 1], [70, 1], [70, 3], [70, 1]], [C7, [70, 1], [67, 1], [72, 3], [70, 1]], [F, [70, 1], [69, 1], [69, 2], [60, 2]], ...TREE1, [F, [67, 2], [65, 4]], [F, [0, 6]]];
const BELLS1 = [[C, [64, 2], [64, 2], [64, 4]], [C, [64, 2], [64, 2], [64, 4]], [C, [64, 2], [67, 2], [60, 3], [62, 1]], [C, [64, 8]], [F, [65, 2], [65, 2], [65, 3], [65, 1]], [C, [65, 2], [64, 2], [64, 2], [64, 1], [64, 1]]];
const BELLS = [...BELLS1, [D, [64, 2], [62, 2], [62, 2], [64, 2]], [G, [62, 4], [67, 4]], ...BELLS1, [G, [67, 2], [67, 2], [65, 2], [62, 2]], [C, [60, 8]], [C, [0, 8]]];
export const CAROLS = [[SILENT, 0.42], [HALLS, 0.24], [TREE, 0.36], [BELLS, 0.24]]; // and how long an eighth lasts
const BARS = CAROLS.flatMap(([l, e]) => l.map(([chord, ...tune]) => ({ chord, tune, e, bar: tune.reduce((a, q) => a + q[1], 0) * e })));
export class Music {
  constructor(sound, w, on) { this.sound = sound; this.w = w; this.on = on; this.next = 0; this.bar = 0; this.fight = () => false; setInterval(() => this.tick(), 400); }
  get mood() { const e = this.w.env, d = this.sound.st.u?.uDay.value ?? 1; return this.fight() ? 'fight' : e?.m === 5 ? 'yule' : e?.m === 3 || e?.m === 4 || e?.wx === 'storm' ? 'eerie' : d < 0.45 ? 'night' : 'wander'; }
  tick() {
    const c = this.sound.c, go = this.on && c && this.sound.vol && c.state === 'running' && !document.hidden; if (!go) { if (this.out) { this.out.gain.setTargetAtTime(0, c.currentTime, 0.4); const o = this.out; setTimeout(() => o.disconnect(), 2500); this.out = null; } this.next = 0; return; }
    if (!this.out) { this.out = c.createGain(); this.out.gain.value = 0; this.out.gain.setTargetAtTime(0.16, c.currentTime, 1.5); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400; this.out.connect(f).connect(this.sound.out); }
    if (!this.next || this.next < c.currentTime) this.next = c.currentTime + 0.15; if (this.next - c.currentTime < 0.9) { const m = this.mood; if (m !== this.was) { this.was = m; this.bar = 0; } if (m === 'yule') { const b = BARS[this.bar % BARS.length]; this.carol(b, this.next); this.next += b.bar; } else { const s = SET[m]; this.play(s, this.next); this.next += s.bar; } this.bar++; }
  }
  play(s, t) {
    const chord = s.pad[this.bar % s.pad.length], n = 8, step = s.bar / n; for (const p of chord) this.pad(p, t, s.bar, 0.16 * s.gain); if (s.bass) for (let i = 0; i < n; i += 2) this.pluck(chord[0], t + i * step, 0.5);
    for (let i = 0; i < n; i++) { if (Math.random() < s.chance) { const l = s.pick; this.at = Math.min(l.length - 1, Math.max(0, (this.at ?? 2) + Math.round((Math.random() - 0.5) * 3.4))); this.pluck(l[this.at], t + i * step, 0.34); } if (s.beat?.[i]) this.drum(t + i * step, s.beat[i] * 0.9); }
  }
  carol(b, t) { for (const p of b.chord) this.pad(p, t, b.bar, 0.09); this.pluck(b.chord[0], t, 0.4); this.pluck(b.chord[2], t + b.bar / 2, 0.22); let at = t; for (const [n, l] of b.tune) { if (n) this.chime(n + 12, at, 0.34); at += l * b.e; } }
  chime(n, t, v) { const c = this.sound.c; for (const [m, k, h] of [[1, 1, 0.5], [3, 0.22, 0.16], [6.2, 0.07, 0.06]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz(n) * m; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * k, t + 0.004); g.gain.setTargetAtTime(0.0001, t + 0.01, h); o.connect(g).connect(this.out); o.start(t); o.stop(t + h * 6); } } // a tooth of a music box
  note(t, len, v, rise) { const c = this.sound.c, g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + rise); g.gain.setTargetAtTime(0.0001, t + Math.max(rise, len * 0.6), len * 0.18); g.connect(this.out); return g; }
  pad(n, t, len, v) { const c = this.sound.c, g = this.note(t, len * 1.3, v, len * 0.3); for (const cents of [-5, 5]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(n); o.detune.value = cents; o.connect(g); o.start(t); o.stop(t + len * 1.9); } }
  pluck(n, t, v) { const c = this.sound.c, k = n + '', B = this.strings ||= new Map(); let b = B.get(k); if (!b) { const R = c.sampleRate, N = Math.round(R / hz(n)), L = R * 2 | 0; b = c.createBuffer(1, L, R); const d = b.getChannelData(0); let a = 0; for (let i = 0; i < N; i++) { a = a * 0.5 + (Math.random() * 2 - 1) * 0.5; d[i] = a; } for (let i = N; i < L; i++) d[i] = (d[i - N] + d[i - N + 1]) * 0.498; B.set(k, b); } const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = v; s.connect(g).connect(this.out); s.start(t); }
  drum(t, v) { const c = this.sound.c, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.16); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42); o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.45); }
}
