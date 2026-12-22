// The sea lies to the east: a stone quay, two piers with boats, warehouses, a sailors' tavern and a light on the point.
import { kit, N, S, E, WEST } from './kit.js';
export const id = 'harbour', name = 'Harbour', about = 'A quay, two piers and a lighthouse.';
export function make() {
  const k = kit('ha'), { p, house, path } = k;
  k.water([23.4, -8, 23.2, 4, 23, 14, 23.2, 22, 24.6, 27, 25.8, 32, 26, 40], 6); for (const x of [27.6, 31.8, 36, 40]) k.water([x, -8, x, 40], 6);
  path([18.4, -6, 18.4, 6, 18.2, 14, 18.4, 21, 18.8, 24], 2.6); path([18.6, 8, 24, 8, 29.4, 8.2], 1.5); path([18.6, 18.4, 24, 18.6, 30.2, 18.2], 1.5);
  path([-6, 14.6, 4, 14.2, 11, 13.6, 18, 13.4], 1.4); path([18.6, 23, 19.4, 26, 20, 28.5], 1); path([7, 14, 7.6, 20, 6.6, 26, 7.4, 40], 1, 1);
  house(13, 8.4, 5, 6, 2.9, 5, { i: 'store' }); path([15.5, 8.6, 18, 8.6], 1); house(13.4, 2.4, 4.4, 4, 1.7, 5, { i: 'store' }); path([15.6, 2.5, 18, 2.5], 1);
  house(13, 19, 5.2, 4.2, 3, 1, { i: 'tavern' }); house(9.9, 20, 2.8, 3, 1.6, 1, { i: 'tavern' }); path([15.6, 18.6, 18, 18.6], 1);
  house(6, 9.6, 3.6, 3.2, 1.6, 4, { a: 0.2, i: 'home' }); path([6.4, 11.3, 6.8, 14], 0.7); house(3.2, 19.4, 3.4, 3.2, 2.8, 2, { a: 0.1, i: 'guard' }); path([4.9, 19.2, 7.4, 19], 0.8); house(12.6, 26.8, 4, 3, 1.6, 4, { a: -0.15, i: 'home' }); path([10.6, 26.6, 6.8, 26], 0.7); house(20.4, 30.2, 3.4, 3.4, 6, 2, { rd: 1, p: 1.2, i: 'library' });
  p('boat', 23.4, 9.7, E); p('boat', 27.8, 6.4, E + 0.1); p('boat', 24, 16.9, E - 0.08); p('boat', 28.4, 20.1, E); p('boat', 25.4, 13, 0.5); p('boat', 22.4, 3, 0.1);
  p('crates', 19, 10.8, 0.1); p('crates', 17.6, 10.4, E); p('barrels', 19.1, 11.8, 0.4); p('barrels', 17.5, 5.4, 0.2); p('sacks', 19.2, 5.2, 0.3); p('crates', 19.2, 4.2, 0.15); p('cart', 17.8, 16, 0.15); p('lamp', 19.3, 9.5); p('lamp', 19.3, 16.9); p('lamp', 19.3, 20.2); p('stall', 17.4, 21.9, WEST); p('stall', 14.2, 15.5, 0.05); p('stall', 11.6, 15.6, -0.1); p('sign', 16.4, 15.9, 0.5); p('keg', 16.1, 20.6, E); p('bench', 16.6, 17.4, E); p('sacks', 10, 15.4, 0.3);
  p('laundry', 5.4, 6.7, 0.2); p('garden', 3.2, 10, 0.2); p('woodpile', 8.7, 9.2, E); p('well', 9.3, 16.9, 0.2); p('trough', 4.6, 15.6); p('hay', 3.2, 16.6, 0.4); p('target', 2.4, 22.6, 0.3); p('dummy', 4.6, 22.8); p('boat', 16.8, 25.9, 2.2); p('laundry', 16, 28.3, 1.2); p('rock', 17.4, 31.2, 1.7); p('barrels', 15.2, 26.4); p('garden', 12, 29.4, -0.15);
  k.fence([1.6, 8, 2, 12.4, 4.8, 12.6]); k.fence([10, 30.8, 14, 30.6, 15.2, 28.8]);
  k.mini('knight', 'Brann', 16.4, 14, 20, 'red', E); k.mini('mage', 'Odo', 15.3, 12.8, 14, 'blue', E); k.mini('knight', 'Dock warden', 18.2, 20.2, 18, 'gold', N); k.mini('goblin', 'Snik', 27.8, 8.1, 7, 'green', WEST); k.mini('goblin', 'Grub', 18.7, 3.2, 7, 'green', S); k.mini('skeleton', 'Drowned Pell', 28.6, 18.3, 13, 'grey', WEST);
  k.trees((x, z) => x < 17 && (x < 1.4 || z < -0.4 || z > 31.6 || Math.sin(x * 1.5) + Math.cos(z * 1.1 + 1) > 1.1), { max: 95, gap: 1.4, pine: () => 0.6 });
  k.furnish(); k.env = { h: 8.4, wx: 'clear', s: 1 }; return k.done();
}
