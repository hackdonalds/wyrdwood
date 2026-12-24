// A keep inside its curtain wall, with a moat all round. The bridge, the gate and the great door stand in one line.
import { kit, N, S, E, WEST } from './kit.js';
export const id = 'castle', name = 'Castle keep', about = 'A moat, high walls and a great hall.';
export function make() {
  const k = kit('ca'), { p, house, path } = k, L = 6, R = 26, T = 5.6, B = 24.6;
  k.water([4, 2.6, 10, 2.4, 16, 2.4, 22, 2.4, 28, 2.6, 29.4, 4, 29.5, 10, 29.5, 16, 29.5, 21, 29.4, 26.4, 28, 27.8, 22, 28, 16, 28, 10, 28, 4, 27.8, 2.6, 26.4, 2.5, 21, 2.5, 16, 2.5, 10, 2.6, 4, 4, 2.6], 2.2);
  for (const q of [[L, T, R, T], [R, T, R, B], [R, B, L, B], [L, B, L, T]]) k.wall(q, 1.9, 0.5);
  for (const [x, z, i] of [[L, T, 'guard'], [R, T, 'library'], [R, B, 'guard'], [L, B, 'store']]) house(x, z, 3.6, 3.6, 3.2, 3, { rd: 1, i });
  const door = { o: [{ e: 2, t: 0.5, f: 0, k: 'door' }] }; house(13.9, 24.8, 2.2, 2.2, 3, 3, door); house(18.1, 24.8, 2.2, 2.2, 3, 3, door);
  path([16, 40, 15.6, 34, 16, 30, 16, 25, 16, 20, 16, 14.2], 1.6); path([16, 19.4, 16, 20.4], 5); path([16, 19.6, 11, 19.8, 8.4, 21.6, 7.1, 23.2], 0.8); path([16, 19.6, 21, 19.8, 23.6, 21.6, 24.9, 23.2], 0.8); path([15, 19, 10, 17, 8.2, 11, 7, 7.2], 0.8); path([17, 19, 22, 17, 23.8, 11, 25, 7.2], 0.8);
  house(16, 10.8, 8.4, 6.6, 4.4, 3, { i: 'hall' }); house(20.4, 8, 3, 3, 6, 3, { rd: 1, i: 'library' });
  house(9.4, 13.2, 0.1 + 2.6, 3, 1.6, 1, { i: 'bakery' }); house(22.9, 14, 2.7, 3, 1.7, 2, { i: 'chapel', p: 1.3 }); path([10.7, 13.6, 11.8, 15, 13, 17.6], 0.7); path([21.6, 14.2, 20.2, 15.4, 19, 17.6], 0.7);
  house(10, 23.1, 3, 2.2, 1.5, 4, { i: 'smithy' }); path([10.4, 22.1, 10.6, 19.8], 0.7);
  p('statue', 14.6, 15.4, S); p('statue', 17.4, 15.4, S); p('brazier', 14.7, 26.6); p('brazier', 17.3, 26.6); p('well', 19.4, 21.6, 0.3); p('dummy', 22, 21.6, 0.3); p('dummy', 20.9, 22.6, -0.3); p('target', 23, 23.2, 0.1); p('weapons', 24.9, 18.6, E); p('trough', 12.2, 23.4, E); p('hay', 8, 18.4, 0.4); p('cart', 12.6, 21.5, 1.2); p('woodpile', 7, 14.2, WEST); p('barrels', 8.3, 16, 0.2); p('crates', 24.8, 12, E); p('brazier', 13, 18.4); p('brazier', 19, 18.4); p('sacks', 11.2, 11.2, 0.2); p('banner', 13.9, 14.24, N); p('banner', 18.1, 14.24, N); p('lamp', 14, 29.8); p('lamp', 18, 29.8); p('sign', 14.2, 31.2, 0.3); p('stall', 11, 30.9, N);
  k.mini('knight', 'Brann', 15.6, 30.6, 20, 'red', N); k.mini('mage', 'Odo', 16.7, 31.2, 14, 'violet', N); k.mini('knight', 'Sir Aldous', 15.2, 18, 24, 'blue', S); k.mini('guard', 'Gate guard', 17, 22.8, 16, 'blue', S); k.mini('queen', 'The Regent', 16, 12.2, 18, 'gold', S);
  k.trees((x, z) => (x < 0.8 || x > 31.2 || z < 0.7 || z > 29.8) && Math.abs(x - 15) > 5.6, { max: 90, gap: 1.35, pine: () => 0.85 });
  k.furnish(); k.env = { h: 14, wx: 'clear', s: 3 }; return k.done();
}
