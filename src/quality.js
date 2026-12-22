// Picture quality. Each tier gives up a little more of the picture for speed; tier 0 is everything.
//   ratio: most pixels per point   sun: shadow picture size   soft: soft shadow edges   ao: contact shading size (0 none)
//   plain: no lens blur or lit air   lite: share of rain, snow, leaves and spell sparks   grass: share of the tufts
export const TIERS = [
  { ratio: 2, sun: 2048, soft: 1, ao: 0.5, plain: false, lite: 1, grass: 1 },
  { ratio: 1.5, sun: 2048, soft: 1, ao: 0.5, plain: false, lite: 0.8, grass: 1 },
  { ratio: 1.25, sun: 2048, soft: 0, ao: 0.4, plain: false, lite: 0.65, grass: 0.8 },
  { ratio: 1, sun: 1024, soft: 0, ao: 0.4, plain: true, lite: 0.5, grass: 0.65 },
  { ratio: 1, sun: 1024, soft: 0, ao: 0, plain: true, lite: 0.4, grass: 0.5 },
];
export const LIGHT = 3, LAST = TIERS.length - 1;

// A sensible first guess: what worked last time, else what the device says about itself. Phones that say nothing get the benefit of the doubt.
export function firstTier({ saved, px = 0, mem, cores } = {}) {
  if (Number.isInteger(saved) && saved >= 0 && saved <= LAST) return saved;
  const few = cores > 0 && cores <= 4, small = mem > 0 && mem <= 4; let t = mem > 0 && mem <= 2 ? 3 : few && small ? 2 : few || small ? 1 : 0; if (t && t < 3 && px > 3.5e6) t++; return t;
}

// Milliseconds between pictures. The rich tiers have to be near 60 a second, the light ones at least 30 (some phones never go faster to spare the battery).
const DOWN = [22, 22, 36, 36, 1e9], UP = [0, 20.5, 20.5, 25, 25], N = 24, DROP = 5;
export class Governor {
  constructor(tier = 0) { this.tier = tier; this.wait = 15000; this.tries = 0; this.pause(); }
  pause(skip = 20) { this.list = []; this.skip = skip; this.good = 0; } // after a tab switch, a load or a change of tier: look afresh
  // ms: how long the last drawn picture took. Returns the tier to use from now on.
  feed(ms) {
    if (!(ms > 0) || ms > 1500) { this.pause(); return this.tier; } if (this.skip > 0) { this.skip--; return this.tier; }
    this.since = (this.since ?? 1e9) + ms; this.list.push(ms); if (this.list.length < N) return this.tier;
    const l = this.list.sort((a, b) => a - b).slice(0, N - DROP), avg = l.reduce((s, v) => s + v, 0) / l.length, span = this.list.reduce((s, v) => s + v, 0), t = this.tier; this.list = []; // the slowest few are hitches
    if (avg > DOWN[t]) { if (this.rose && this.since < 20000) { this.tries++; this.wait *= 3; } this.rose = false; return this.go(Math.min(LAST, t + (avg > DOWN[t] * 2 ? 2 : 1))); } // going up did not work: wait longer before the next try
    this.good = avg < UP[t] ? this.good + span : 0; if (t && this.good > this.wait && this.tries < 3) { this.rose = true; return this.go(t - 1); }
    return t;
  }
  go(t) { this.tier = t; this.since = 0; this.pause(); return t; }
}
