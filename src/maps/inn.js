// A big inn where two roads meet, on a wet evening: yard, stable, kitchen garden, and woods too close to the road.
import { kit, N, S, E, WEST } from './kit.js';
export const id = 'inn', name = 'Roadside inn', about = 'Warm windows on a wet evening.';
export function make() {
  const k = kit('in'), { p, house, path } = k;
  k.water([-8, 28.6, 2, 27.2, 9, 28.8, 16, 27.4, 23, 28.6, 30, 27, 40, 28], 1.7);
  path([-6, 20.4, 3, 21.4, 10, 21.2, 17, 21.6, 24, 20.6, 38, 21.4], 1.6, 1); path([17, 21.4, 18.6, 25, 18, 28, 19, 32, 18.4, 40], 1.2, 1); path([15.6, 17.6, 19.6, 17.8], 4.4, 1); path([17.4, 19, 17.2, 21.4], 1.6, 1);
  house(13.4, 11.6, 7.6, 4.6, 3.1, 1, { i: 'tavern' }); house(18.4, 9.6, 4, 7, 3.1, 1, { i: 'tavern' }); house(9.4, 8.6, 3, 3.4, 1.6, 2, { rf: 'hip', i: 'bakery' });
  path([14, 13.9, 14.6, 16.4], 1); path([18.6, 13.1, 18.4, 16.2], 0.9);
  const st = house(25.4, 15, 4.6, 6, 1.7, 5, {}); path([23.1, 16, 20.6, 17], 1.1, 1); k.inner(st, 25.4, 12, 25.4, 14); 
  p('hay', 24.1, 12.9, 0.1); p('hay', 26.7, 12.8, 0.2); p('trough', 26.9, 15.2, E); p('sacks', 26.9, 17.2, 0.3); p('barrels', 24, 17.4); p('cart', 25.9, 16.4, 0.1);
  house(5.4, 16.6, 3.2, 3, 1.6, 4, { a: 0.15, i: 'smithy' }); path([5.7, 18.1, 6, 21.2], 0.8, 1); house(25.4, 25, 3, 2.8, 1.5, 4, { a: -0.2, i: 'home' }); path([25.1, 23.6, 24.8, 21], 0.7, 1);
  p('sign', 15, 19.9, 0.2); p('lamp', 12.6, 14.6); p('lamp', 16.6, 14.6); p('lamp', 20.4, 19.8); p('well', 20.9, 14.7, 0.3); p('bench', 11.2, 14.4); p('bench', 16.4, 15.2, 0); p('keg', 9.2, 12.7, WEST); p('barrels', 9, 11, 0.3); p('crates', 9, 13.6, 0.4); p('cart', 12.4, 18.2, 1.2); p('trough', 21.9, 18.6, E); p('woodpile', 10.6, 5.9, N); p('laundry', 14.8, 6.8, 0.1); p('hive', 5.2, 8.4, 0.4); p('hive', 5, 10, 0.8);
  for (const [x, z] of [[11.8, 7.4], [13.6, 8.2]]) p('garden', x, z - 0.4, 0); p('garden', 6.6, 6.4, 0); p('scarecrow', 5.4, 6.9, 0.3); p('grindstone', 7.8, 17.6, 0.5); p('woodpile', 3.2, 15.8, -1.4); p('grave', 28.4, 7.4, 0.2); p('grave', 29.8, 8, -0.1); p('rock', 21.6, 24.6, 0.5); p('rock', 13.4, 24.8, 2); p('garden', 27.8, 25, 1.4); p('table', 13.2, 16.3, 0.2);
  k.fence([4, 12.6, 3.6, 8, 4.2, 4.8, 8, 4.6, 12.6, 4.8, 16.4, 5]); k.fence([20.6, 6.6, 24, 6.4, 28, 9.4, 28.8, 14, 28.4, 19.4, 23.2, 19.4]); k.hedge([1.2, 19.4, 3.8, 19.6], 0.5); k.hedge([8.2, 19.6, 13.6, 19.7], 0.5);
  k.mini('knight', 'Brann', 17.2, 18.6, 20, 'red', N); k.mini('mage', 'Odo', 18.4, 19, 14, 'blue', N); k.mini('innkeeper', 'Bram the innkeeper', 14.2, 14.8, 12, 'gold', S); k.mini('goblin', 'Snik', 28.4, 22.8, 7, 'green', WEST); k.mini('goblin', 'Grub', 30, 20.4, 7, 'green', WEST); k.mini('skeleton', 'Old Tam', 28.4, 9, 13, 'grey', S);
  k.trees((x, z) => (z > 23 || z < 3.6 || x < 2.4 || x > 29.4 || z < 10 && x > 22) && Math.hypot(x - 28.8, z - 8.4) > 2.2, { max: 160, gap: 1.25, pine: () => 0.45 });
  k.furnish(); k.env = { h: 18.9, wx: 'rain', s: 2 }; return k.done();
}
