// A handful of small bells, made on the device. The rest of what you hear is recorded (see sound.js).
const TAU = Math.PI * 2, render = (c, sec, f) => { const R = c.sampleRate, n = R * sec | 0, b = c.createBuffer(1, n, R); f(b.getChannelData(0), R, n); return b; };
// A partial of a bell: a sine that dies away. Kept as a turning pair, so no sine is worked out for each sample.
const ring = (d, R, at, hz, v, half) => { const k = Math.exp(-Math.LN2 / (half * R)), c = Math.cos(TAU * hz / R) * k, s = Math.sin(TAU * hz / R) * k; let x = 0, y = v; for (let i = at * R | 0; i < d.length && y * y + x * x > 1e-9; i++) { d[i] += x; const q = x * c + y * s; y = y * c - x * s; x = q; } };
export const CHIMES = {
  chime: c => render(c, 3.2, (d, R, n) => { [1318.5, 1661.2, 1975.5, 2637, 2489, 3322.4, 3951, 5274].forEach((hz, i) => { for (const [m, v, h] of [[1, 0.13, 0.42], [2.76, 0.035, 0.13], [5.4, 0.012, 0.05]]) if (hz * m < R / 2.2) ring(d, R, 0.01 + i * 0.105 + (i > 4 ? 0.12 : 0), hz * m, v * (1 - i * 0.05), h); }); for (let i = n - R / 2 | 0; i < n; i++) d[i] *= (n - i) / (R / 2); }),
};
