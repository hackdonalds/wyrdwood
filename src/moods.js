// Moods: one tap turns hour, weather, light, colour and mist together, for the whole table.
// c: colours are display values. Each number is a pull towards that value, scaled by how far the mood has faded in.
import * as THREE from 'three';
export const MOODS = [null,
  { n: 'Golden hour', set: { h: 18.25, wx: 'clear' }, k: [0.14, 0, 0, 0.1, 0.9, 0], sun: [0xff9a48, 0.45, 1.12], fill: 0.92, hz: [0xf2b478, 0.5], tp: [0x8a86b8, 0.35], gs: [0.9, 0.94, 1.1], gh: [1.09, 1.0, 0.86], air: 0.016, bloom: 0.3, con: 0.04, sat: 1.18, vig: 0.4, lamp: 0.1 },
  { n: 'Moonlit', set: { h: 23, wx: 'clear' }, k: [0.06, 0, 0, 0.16, 0.7, 0], sun: [0x8fb2ff, 0.5, 1.6], fill: 0.95, hz: [0x2c4670, 0.6], tp: [0x0a1838, 0.6], gs: [0.8, 0.97, 1.24], gh: [0.98, 1.02, 1.06], air: 0.012, bloom: 0.25, con: 0.1, sat: 1.06, vig: 0.44, lamp: 0 },
  { n: 'Horror', set: { h: 21.6, wx: 'fog' }, k: [0.5, 0, 0, 0.62, 0.75, 0], sun: [0x9fc4a0, 0.6, 2], fill: 0.95, hz: [0x2c362c, 0.8], tp: [0x090e0c, 0.75], gs: [0.78, 1.06, 0.86], gh: [1.03, 1.0, 0.84], air: 0, bloom: 0.1, con: 0.2, sat: 0.6, vig: 0.62, lamp: 0 },
  { n: 'Dark storm', set: { h: 17.6, wx: 'storm' }, k: [1, 1, 0, 0.34, 2.9, 1], sun: [0x9fb4c8, 0.6, 0.7], fill: 0.72, hz: [0x3e4c58, 0.7], tp: [0x1c2834, 0.75], gs: [0.8, 1.0, 1.16], gh: [1.02, 1.01, 0.94], air: 0, bloom: 0.15, con: 0.16, sat: 0.78, vig: 0.52, lamp: 0.35 },
  { n: 'Christmas', set: { h: 19.9, wx: 'snow' }, k: [0.3, 0, 1, 0.12, 0.4, 0], sun: [0xa9bcff, 0.45, 1.25], fill: 1.02, hz: [0x4a5488, 0.5], tp: [0x141c44, 0.5], gs: [0.9, 0.96, 1.16], gh: [1.1, 1.01, 0.88], air: 0.01, bloom: 0.42, con: 0.05, sat: 1.18, vig: 0.42, lamp: 0.3 },
];
for (const m of MOODS) if (m) for (const k of ['sun', 'hz', 'tp']) m[k][0] = k === 'sun' ? new THREE.Color(m[k][0]) : new THREE.Color().setHex(m[k][0], THREE.LinearSRGBColorSpace);
