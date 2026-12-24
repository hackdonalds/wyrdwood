// A square with a fountain and stalls; three roads lead in, and every house has its front on one of them.
import { kit, N, S, E, WEST } from './kit.js';
export const id = 'town', name = 'Market town', about = 'Stalls on the square, a tavern and a chapel.';
export function make() {
  const k = kit('to'), { p, house, path } = k;
  path([12.4, 16.4, 19.4, 16.2], 6); path([-6, 18, 2, 17.8, 8, 16.9, 13, 16.4], 1.5); path([18, 16.2, 23, 15.8, 28, 17, 38, 16.6], 1.5); path([16, 18, 16.6, 23, 15.6, 28, 16.4, 40], 1.4); path([14.4, 14, 13.8, 9.8, 13.9, 7.7], 1);
  house(13.9, 5.4, 4, 4.4, 2.1, 2, { p: 1.4, i: 'chapel' }); house(13.9, 2.4, 2.6, 2.6, 4.4, 2, { rf: 'hip', p: 1.5 });
  house(21.4, 8.8, 5.4, 3.8, 3, 1, { a: -0.12, i: 'tavern' }); house(23.4, 6.6, 2.8, 3.4, 1.7, 1, { a: -0.12, i: 'tavern' }); path([19.4, 13.6, 20.6, 12, 21, 10.8], 0.9);
  house(5.4, 13.2, 4, 3.2, 2.9, 5, { a: 0.1, i: 'home' }); path([5.6, 14.9, 5.8, 17.2], 0.8); house(7.7, 9, 3, 3, 1.6, 1, { a: 0.25, i: 'bakery' }); path([8.1, 10.6, 9.8, 13, 11, 15], 0.8);
  house(27.6, 12.6, 3.4, 3.2, 2.9, 1, { a: -0.2, i: 'alchemist' }); path([27.3, 14.3, 27, 16.6], 0.8);
  house(8.4, 22, 4.6, 3.4, 1.7, 2, { a: -0.06, i: 'smithy' }); path([8.3, 20.2, 8.2, 17], 0.9); house(21.6, 22.6, 4, 3.4, 3, 5, { a: 0.06, i: 'store' }); path([21.5, 20.8, 21, 18.8, 20, 17.4], 0.9);
  house(26.8, 22.4, 3.2, 3, 1.6, 4, { a: 0.1, i: 'home' }); path([26.7, 20.8, 26.4, 17], 0.7); house(20.6, 28.2, 3.4, 3.2, 2.8, 1, { a: 1.45, i: 'home' }); path([18.9, 28.2, 15.9, 27.6], 0.7); house(11.2, 27.6, 3.4, 3, 1.6, 1, { a: 0.05, i: 'home' }); path([12.9, 27.5, 15.7, 27.4], 0.7);
  p('fountain', 15.9, 16.3); p('stall', 11.6, 14.3, 0.1); p('stall', 17.4, 13.9, -0.05); p('stall', 12.4, 18.8, N); p('stall', 19.4, 18.6, N - 0.1); p('cart', 14.6, 19.6, 1.35); p('crates', 13.7, 13.9, 0.2); p('barrels', 10.4, 18.4, 0.5); p('sacks', 19, 14.4, 0.4); p('sign', 10.3, 15.4, 0.4); p('lamp', 17.8, 19.6); p('lamp', 12.6, 12.7); p('lamp', 24, 17.2); p('bench', 21, 15); p('statue', 11.4, 11.8, 0.3);
  p('well', 23.8, 19.4, 0.3); p('trough', 5, 19.2); p('hay', 4.6, 22.4, 0.3); p('woodpile', 11.5, 22.4, E); p('grindstone', 10.7, 19.6, 0.4); p('garden', 28, 25.2, 0.1); p('garden', 29.4, 24, E); p('laundry', 24.2, 26, 0.3); p('barrels', 25.2, 10.2); p('crates', 18, 23, 1.5); p('garden', 11, 30.2); p('hive', 6.6, 28.6, 0.6); p('scarecrow', 5.8, 26, 0.4);
  for (const [x, z, a] of [[9.8, 4, 0.1], [9.6, 6, -0.1], [18, 3.4, 0.05], [17.8, 5.4, -0.08]]) p('grave', x, z, a);
  k.fence([8, 2, 7.8, 5, 9, 7.2, 11, 7.4]); k.fence([24.4, 29, 25, 26.8, 28, 27, 31, 26.4, 31, 21]); k.hedge([1.6, 14.6, 1.4, 11, 3, 9.6], 0.6); k.fence([8, 30.6, 8, 32, 13.4, 32, 13.8, 29.6]); k.wall([18.6, 1.6, 20, 2, 27, 2.4, 31, 5, 31.4, 13], 0.7);
  k.mini('knight', 'Brann', 14, 17.4, 20, 'red', E); k.mini('mage', 'Odo', 17.9, 17.6, 14, 'violet', WEST); k.mini('guard', 'Captain Hale', 9, 17.7, 22, 'blue', E); k.mini('villager', 'Mira', 18.6, 11.9, 10, 'gold', S); k.mini('goblin', 'Snik', 24.4, 24.2, 7, 'green', WEST);
  k.trees((x, z) => Math.hypot(x - 16, z - 16) > 14.6 || Math.sin(x * 1.7) + Math.cos(z * 1.4) > 1.35 && Math.hypot(x - 16, z - 16) > 6.4, { max: 120, gap: 1.5, pine: () => 0.1 });
  k.furnish(); k.env = { h: 11, wx: 'clear', s: 1 }; return k.done();
}
