// Christmas on the board: a lit tree, presents, a snowman, a sleigh and a wreath. Same rules as wares.js: props face -w.
import { tint, M } from './geo.js';
const RED = 0xb3202c, GOLD = 0xd9a520, PINE = 0x2f5b38, SNOW = 0xf2f5fa, COAL = 0x1c1c20, WRAP = [[RED, GOLD], [0x2f6b45, 0xf0e4c8], [0x35609c, 0xe8edf2], [0xf0e4c8, RED], [0x7a4fa3, GOLD]], LIGHTS = [[2, 0.5, 0.25], [2, 1.35, 0.35], [0.4, 1.7, 0.6], [0.45, 0.9, 2.1]];

export const YULE = {
  yuletree({ g, lf, mod, C, o, r, GL, light, vary }) { // smaller indoors, so it stays under the ceiling
    const k = o.b ? 0.54 : 1, at = v => (0.34 + v * 1.95) * k, wide = v => (0.68 * (1 - v) ** 0.85 + 0.04) * k;
    mod(g, M.wood); g.lathe(0, 0, 0, [[0.17 * k, 0], [0.21 * k, 0.24 * k], [0.18 * k, 0.24 * k], [0, 0.22 * k]], C.oak2, 12); g.lathe(0, 0.1 * k, 0, [[0.05 * k, 0], [0.035 * k, 1.1 * k], [0.008, 2.15 * k]], C.oak, 8);
    for (let i = 0; i < 13; i++) { // the needles face outwards, so snow only dusts them
      const v = i / 13, y = at(v), R = wide(v), m = Math.max(4, Math.round(11 * (1 - v * 0.6))); for (let j = 0; j < m; j++) { const a = j / m * 6.283 + i * 0.7 + g.rnd() * 0.4, A = Math.sin(a), Z = Math.cos(a), q = R * (0.85 + g.rnd() * 0.3); lf.piece(0, y, 0); lf.card(A * q * 0.62, y - q * 0.12, Z * q * 0.62, q * 1.05 + 0.1 * k, [A * 0.55, 1, Z * 0.55], [A, 0.08 + g.rnd() * 0.34, Z], vary(g, PINE, 0.25), 2, 0.55 + v * 0.45, Math.PI + (g.rnd() - 0.5) * 0.4); } }
    for (let i = 0; i < 46; i++) { const v = i / 48, a = i * 2.4 + r(2) * 6, R = wide(v) * 1.03, u = Math.sin(a) * R, w = Math.cos(a) * R, y = at(v) - R * 0.16; if (i % 3) { mod(g, GL); g.rock(u, y, w, 0.021 * k + 0.006, 0.026 * k + 0.006, 0.021 * k + 0.006, o.off ? 0x5a5648 : LIGHTS[i % 4], 1, 0); } else { mod(g, M.metal); g.rock(u, y - 0.03 * k, w, 0.045 * k, 0.048 * k, 0.045 * k, [RED, GOLD, 0xd8dde4][i / 3 % 3 | 0], 0.8, 0); } }
    mod(g, o.off ? M.metal : GL); for (const q of [0, 0.785]) g.box(0, at(1.0) - 0.02 * k, 0, 0.17 * k, 0.17 * k, 0.05 * k, o.off ? GOLD : [2.2, 1.5, 0.4], { rz: q, b: 0.006 }); light(0, 1.1 * k, 0, 4.2 * k + 0.6, 1.3, [1.8, 1.1, 0.5]);
  },
  gifts({ g, mod, r, vary }) {
    const box = (u, h, w, x, y, z, a, i) => { const [paper, band] = WRAP[(i + (r(2) * 5 | 0)) % 5], c = Math.cos(a), s = Math.sin(a); mod(g, M.plaster); g.box(u, h, w, x, y, z, vary(g, paper, 0.08), { ry: a, b: 0.008 }); mod(g, M.plain); g.box(u, h - 0.001, w, 0.035, y + 0.006, z + 0.008, band, { ry: a, b: 0 }); g.box(u, h - 0.001, w, x + 0.008, y + 0.006, 0.035, band, { ry: a, b: 0 }); for (const q of [-1, 1]) g.rock(u + c * q * 0.04, h + y + 0.022, w - s * q * 0.04, 0.042, 0.024, 0.026, band, 0.8, 0); };
    box(-0.2, 0, 0.12, 0.34, 0.24, 0.3, 0.2, 0); box(0.2, 0, 0.14, 0.28, 0.3, 0.26, -0.25, 1); box(-0.02, 0, -0.17, 0.26, 0.15, 0.22, 0.5, 2); box(-0.18, 0.248, 0.12, 0.2, 0.14, 0.18, -0.35, 3); box(0.31, 0, -0.16, 0.16, 0.16, 0.16, 0.9, 4);
  },
  snowman({ g, mod, C, r, cloth, vary }) {
    mod(g, M.plain); g.rock(0, 0.21, 0, 0.27, 0.25, 0.27, SNOW, 0.85, 0.06); g.rock(0, 0.56, 0, 0.195, 0.19, 0.195, SNOW, 0.88, 0.05); g.rock(0, 0.835, 0, 0.14, 0.14, 0.14, SNOW, 0.9, 0.04);
    for (const q of [-1, 1]) g.rock(q * 0.05, 0.87, -0.122, 0.017, 0.019, 0.012, COAL); for (let i = 0; i < 5; i++) { const u = (i - 2) * 0.027; g.rock(u, 0.782 + u * u * 8, -0.122 + Math.abs(u) * 0.15, 0.009, 0.009, 0.008, COAL); } for (const h of [0.5, 0.58, 0.66]) g.rock(0, h, -0.19 + (h - 0.58) ** 2 * 3, 0.016, 0.017, 0.012, COAL);
    g.box(0, 0.75, -0.2, 0.036, 0.17, 0.036, 0xe07a26, { rx: -1.5, taper: 0.2, b: 0.006 });
    mod(g, M.wood); for (const q of [-1, 1]) { g.box(q * 0.3, 0.5, 0, 0.02, 0.34, 0.02, C.oak, { rz: -q * 0.95, b: 0.004 }); g.box(q * 0.43, 0.73, 0, 0.012, 0.1, 0.012, C.oak, { rz: q * 0.15, b: 0 }); }
    mod(g, M.plaster); g.lathe(0, 0.69, 0, [[0.13, 0], [0.165, 0.02], [0.16, 0.06], [0.12, 0.07]], cloth, 16); g.box(0.09, 0.47, -0.185, 0.07, 0.24, 0.02, vary(g, cloth, 0.1), { rz: 0.12, b: 0.006 });
    if (r(3) > 0.4) { g.lathe(0, 0.935, 0, [[0.19, 0], [0.19, 0.015], [0.115, 0.02], [0.11, 0.17], [0, 0.175]], COAL, 16); g.lathe(0, 0.95, 0, [[0.119, 0], [0.118, 0.035], [0.11, 0.036]], RED, 16); } else { g.lathe(0, 0.92, 0, [[0.125, 0], [0.12, 0.05], [0.07, 0.15], [0, 0.18]], RED, 14); g.lathe(0, 0.905, 0, [[0.12, 0], [0.142, 0.02], [0.138, 0.05], [0.11, 0.055]], SNOW, 14); g.rock(0, 1.11, 0, 0.04, 0.04, 0.04, SNOW); }
  },
  sleigh({ g, mod, C, sack, vary }) { // it drives towards -w
    mod(g, M.metal); for (const q of [-1, 1]) { g.box(q * 0.27, 0, 0.08, 0.035, 0.03, 1.3, GOLD, { b: 0.006 }); for (let i = 0; i < 6; i++) { const a = i * 0.42; g.box(q * 0.27, 0.13 - Math.cos(a) * 0.13, -0.57 - Math.sin(a) * 0.13, 0.034, 0.03, 0.075, GOLD, { rx: a, b: 0.005 }); } for (const w of [-0.35, 0.05, 0.45]) g.box(q * 0.27, 0.02, w, 0.028, 0.19, 0.028, GOLD, { b: 0.004 }); }
    mod(g, M.wood); g.box(0, 0.19, 0.06, 0.58, 0.05, 1.12, C.oak2, { b: 0.01 }); mod(g, M.plaster); const top = v => 0.26 + 0.34 * v ** 2.2 + 0.24 * Math.max(0, 0.3 - v) / 0.3; for (const q of [-1, 1]) { g.sheet((s, v) => [q * (0.29 + 0.03 * v), 0.22 + v * top(s), -0.5 + s * 1.14], 18, 4, (s, v) => v > 0.86 ? GOLD : RED); } g.sheet((s, v) => [(s - 0.5) * 0.62, 0.22 + v * 0.6, 0.62 + 0.05 * v], 6, 4, (s, v) => v > 0.88 ? GOLD : RED); g.sheet((s, v) => [(s - 0.5) * 0.6, 0.22 + v * 0.5, -0.5 - 0.1 * Math.sin(v * 2.4)], 6, 6, (s, v) => v > 0.88 ? GOLD : RED);
    g.box(0, 0.24, 0.02, 0.54, 0.16, 0.26, 0x6b2630, { b: 0.04, soft: 0.2 }); g.lathe(0, 0.24, 0.4, [[0.2, 0], [0.25, 0.14], [0.21, 0.36], [0.08, 0.47], [0.13, 0.55], [0, 0.53]], vary(g, 0xb9a57c, 0.1), 14); mod(g, M.metal); g.lathe(0, 0.69, 0.4, [[0.09, 0], [0.095, 0.02], [0.08, 0.04]], GOLD, 12);
  },
  wreath({ g, lf, mod, GL, o, vary }) { // hangs on a wall, in or out of doors
    const y = 0.86, R = 0.17; for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283, d = R + (g.rnd() - 0.5) * 0.04; lf.piece(0, y, 0); lf.card(Math.sin(a) * d, y + Math.cos(a) * d, -0.012 - g.rnd() * 0.02, 0.17, [(g.rnd() - 0.5) * 0.9, (g.rnd() - 0.5) * 0.9, -1], [Math.sin(a) * 0.5, 0.1 + Math.cos(a) * 0.2, -1], vary(g, PINE, 0.3), 2, 0.9, -a + Math.PI / 2 + (g.rnd() - 0.5)); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.35; mod(g, i % 3 ? M.plain : GL); g.rock(Math.sin(a) * R, y + Math.cos(a) * R, -0.045, 0.018, 0.018, 0.016, i % 3 ? RED : o.off ? 0x5a5648 : LIGHTS[1], 1, 0); }
    mod(g, M.plaster); for (const q of [-1, 1]) { g.box(q * 0.052, y - R - 0.035, -0.052, 0.09, 0.065, 0.02, RED, { rz: q * 0.35, b: 0.012 }); g.box(q * 0.03, y - R - 0.15, -0.045, 0.032, 0.12, 0.01, tint(RED, 0.85), { rz: q * 0.22, b: 0.003 }); } g.rock(0, y - R, -0.06, 0.022, 0.024, 0.018, RED, 1, 0);
  },
};
