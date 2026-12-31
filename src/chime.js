// Bells made on the device: the one in the chapel, and those on a sleigh. The rest of what you hear is recorded (see sound.js).
const TAU = Math.PI * 2, render = (c, sec, f) => { const R = c.sampleRate, n = R * sec | 0, b = c.createBuffer(1, n, R); f(b.getChannelData(0), R, n); return b; };
// A partial of a bell: a sine that dies away. Kept as a turning pair, so no sine is worked out for each sample.
const ring = (d, R, at, hz, v, half) => { const k = Math.exp(-Math.LN2 / (half * R)), c = Math.cos(TAU * hz / R) * k, s = Math.sin(TAU * hz / R) * k; let x = 0, y = v; for (let i = at * R | 0; i < d.length && y * y + x * x > 1e-9; i++) { d[i] += x; const q = x * c + y * s; y = y * c - x * s; x = q; } };
export const CHIMES = {
  bell: c => render(c, 9, (d, R, n) => { for (const at of [0.02, 2.3, 4.6]) for (const [m, v, h] of [[0.5, 0.2, 1.3], [1, 0.22, 0.95], [1.19, 0.16, 0.7], [1.5, 0.09, 0.5], [2, 0.16, 0.42], [2.51, 0.07, 0.25], [3.01, 0.06, 0.17], [4.1, 0.05, 0.09], [5.4, 0.03, 0.05]]) ring(d, R, at, 311 * m, v, h); for (let i = n - R; i < n; i++) d[i] *= (n - i) / R; }),
  sleigh: c => render(c, 4.4, (d, R, n) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 5; j++) ring(d, R, 0.02 + i * 0.24 + ((i * 7 + j * 5) % 11) * 0.004, 2600 + ((i * 13 + j * 29) % 17) * 175, 0.055 * (i % 2 ? 0.6 : 1) * Math.sin((i + 1) / 17 * Math.PI), 0.045); for (let i = n - R / 4 | 0; i < n; i++) d[i] *= (n - i) / (R / 4); }),
};
