// A clearing by a stream, with tents round a fire, and a broken tower on the far bank.
import { kit, N, S, E, WEST } from './kit.js';
export const id = 'camp', name = 'Forest camp', about = 'Tents round a fire, a stream and an old tower.';
export function make() {
  const k = kit('fo'), { p } = k;
  k.water([19.4, -8, 18.6, 0, 21, 6, 20.2, 12, 22.6, 18, 21.4, 24, 23.2, 30, 22, 40], 1.9);
  k.path([-6, 22.4, 2, 21.6, 7, 19.6, 11.6, 19.2, 17, 18.6, 21.8, 16.4, 25, 14.6, 26.4, 12.6, 26.6, 10.9], 0.9, 1); k.path([11, 19.1, 9.2, 25, 10.4, 31, 9, 40], 0.75, 1);
  k.house(26.8, 8.4, 4.4, 4.4, 3, 2, { rd: 1, rf: 'flat', i: 'guard' }); k.house(4.6, 11.8, 3.8, 3, 1.5, 4, { a: 0.5, i: 'store' }); k.path([6, 14.6, 7.6, 17, 8, 19.4], 0.7, 1);
  k.wall([23.4, 5.4, 24.4, 4.2, 26.4, 3.7], 0.6); k.wall([30.2, 9.6, 30.4, 11.6, 29.4, 13.4], 0.5); p('rock', 29.4, 15.4, 0.6);
  p('fire', 13.2, 14.6); for (const a of [0.2, 1.75, 3.3, 4.7]) p('bench', 13.2 + Math.sin(a) * 1.7, 14.6 + Math.cos(a) * 1.7, a);
  for (const [x, z] of [[9.4, 14.4], [10.8, 10.9], [14.7, 10.1], [17.5, 13]]) p('tent', x, z, Math.atan2(13.2 - x, 14.6 - z));
  p('woodpile', 12.8, 11.3, 0.2); p('cauldron', 15.6, 16.8); p('barrels', 16.8, 10.9, 0.4); p('crates', 9, 12.5, 1.1); p('sacks', 12.7, 9.8, 0.2); p('chest', 8.9, 16.2, WEST); p('weapons', 16.2, 9, 2.7); p('laundry', 17.6, 15.6, 1.2);
  p('cart', 5.4, 17.2, 1.3); p('hay', 3.6, 18.8, 0.4); p('trough', 6.4, 21.6, 0.2); p('target', 14.6, 23.4, -0.6); p('dummy', 12.4, 24.2, 0.3); p('sign', 12.9, 20.5, 0.4); p('rock', 18.6, 22.2, 1); p('rock', 17.8, 5.6, 0.3); p('rock', 3.6, 27, 2); p('boat', 21.9, 21.4, 0.25);
  k.mini('knight', 'Brann', 12, 17.2, 20, 'red', N); k.mini('mage', 'Odo', 15.4, 13.6, 14, 'blue', WEST); k.mini('goblin', 'Snik', 24.6, 16.6, 7, 'green', WEST); k.mini('goblin', 'Grub', 28.2, 12.6, 7, 'green', WEST); k.mini('goblin', 'Moss', 25.8, 21.6, 9, 'gold', WEST);
  k.trees((x, z) => Math.hypot((x - 13) / 1.25, z - 15.4) > 7.6 + Math.sin(x * 1.3) * 0.7 && Math.hypot(x - 26.8, z - 9.4) > 4.2 && !(z > 21 && Math.hypot(x - 13.4, z - 23) < 2.8), { max: 235, gap: 1.15, pine: (x, z) => 0.2 + (z < 12) * 0.5 });
  k.furnish(); k.hide((x, z) => x > 23.4 && z < 13 + Math.sin(x) && Math.hypot(x - 26.8, z - 8.4) < 6); k.env = { h: 18.4, wx: 'clear', s: 2, m: 1 }; return k.done();
}
