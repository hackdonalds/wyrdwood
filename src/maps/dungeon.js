// An old prison: a gatehouse, a hall with a throne behind it, and rooms on either side. One storey, so it plays with the roofs off.
import { kit, box, N, S, E, WEST } from './kit.js';
export const id = 'dungeon', name = 'Dungeon', about = 'Cells, a crypt and a throne. Mostly hidden.';
export function make() {
  const k = kit('du'), { p, back, inner } = k, x3 = 3, h = 1.5;
  k.path([14.5, 40, 15.4, 33, 16, 29, 16, 26.6], 1.3, 0);
  let A = k.house(11.95, 14, 17.9, 18, h, 3), B = k.house(24.85, 14, 9.1, 18, h, 3), C = k.house(16, 24.4, 6, 4, h, 3), D = k.house(7.4, 25, 6.4, 5.2, h, 3); const T = k.house(28.8, 6, 5.6, 5.6, 3, 3, { rd: 1 });
  k.blind(A); k.blind(B); k.blind(C, [0, 0]); k.blind(D);
  // West: three cells, their guards, the mess
  inner(A, 12.5, 5, 12.5, 23, [12.5, 9.8], [12.5, 14.2], [12.5, 20]); inner(A, x3, 8.4, 12.5, 8.4, [4.6, 8.4], [7.7, 8.4], [10.9, 8.4]); inner(A, 6.1, 5, 6.1, 8.4); inner(A, 9.3, 5, 9.3, 8.4); inner(A, x3, 11.3, 12.5, 11.3, [8.6, 11.3]); inner(A, x3, 17, 12.5, 17, [5, 17]);
  // East: the shrine with a walled-off corner, the alchemist, the crypt
  inner(B, 20.6, 5, 20.6, 23, [20.6, 8], [20.6, 15.2], [20.6, 20.4]); inner(B, 20.6, 12.8, 29.4, 12.8, [27.2, 12.8]); inner(B, 20.6, 17.5, 29.4, 17.5, [25.4, 17.5]); inner(B, 20.6, 10.2, 23.2, 12.8, [21.9, 11.5]);
  // The hall, and the wall before the throne
  inner(A, 12.5, 12.2, 15.3, 12.2); inner(A, 17.7, 12.2, 20.6, 12.2);
  for (const [z, l] of [[14.2, 'statue'], [17.2, 'brazier'], [20.2, 'statue']]) for (const x of [14.1, 19]) p(l, x, z, x < 16 ? WEST : E);
  back('throne', N, 16.5, 5); back('banner', N, 14.4, 5); back('banner', N, 18.6, 5); p('brazier', 14.6, 6.1); p('brazier', 18.4, 6.1); p('rug', 16.5, 8.2, E); p('statue', 13.3, 10.9, WEST); p('statue', 19.8, 10.9, E);
  back('bunk', N, 3.9, 5); p('sacks', 5.4, 7.6, 0.3); back('bunk', N, 8.7, 5); back('bunk', N, 10, 5); p('stool', 11.6, 6.4); back('shields', N, 6.2, 8.4); back('weapons', WEST, x3, 9.9); p('cage', 11.9, 10.6);
  back('weapons', N, 4.2, 11.3); back('armour', N, 5.4, 11.3); back('shields', N, 6.7, 11.3); back('bunk', S, 8.2, 17); back('bunk', S, 9.6, 17); back('chest', S, 11.2, 17); p('table', 7, 14.3, 0.1); back('target', WEST, x3, 14.4); back('lamp', N, 11.4, 11.3); p('brazier', 9.4, 12.6); p('crates', 11.7, 13, E); back('lamp', WEST, 3, 9.2); back('dummy', S, 3.8, 16.9);
  p('table', 6.1, 19.9, 0.05); p('table', 9, 19.8, -0.08); back('kitchen', S, 5.6, 27.6); back('oven', S, 7.6, 27.6); back('barrels', WEST, 4.2, 25.2); back('sacks', E, 10.6, 24.8); back('crates', S, 9.5, 27.6); back('keg', WEST, x3, 21.6); back('fire', WEST, x3, 19.4); back('barrels', E, 12.5, 21.8);
  back('altar', N, 24.4, 5); back('votives', N, 22.4, 5); p('brazier', 23, 6.2); p('brazier', 25.8, 6.2); p('brazier', 23.4, 20.4); p('brazier', 27.8, 20.4); p('rug', 16.5, 16.9, E); p('rug', 16.5, 19.4, E); p('brazier', 7.6, 22.2); back('shelf', N, 9.4, 17); back('banner', N, 13.4, 12.2); back('banner', N, 19.7, 12.2); p('bench', 24.4, 8.2, N); p('bench', 24.4, 9, N); p('bench', 24.4, 9.8, N); p('chest', 21.2, 12.2, 0.8);
  p('orb', 28.9, 6.2); p('crystals', 30.2, 7.4, 0.6); p('crystals', 29.9, 4.6, 2);
  back('potions', N, 22, 12.8); back('shelf', N, 23.6, 12.8); p('cauldron', 24, 15); back('alembic', E, 29.4, 15.6); back('desk', S, 27.8, 17.5); back('herbs', S, 22.2, 17.5); p('rug', 26.8, 15); back('shelf', S, 23.6, 17.5);
  for (const x of [22.4, 24.2, 27, 28.6]) p('grave', x, 21.8, N); for (const x of [22.4, 28.6]) p('grave', x, 19, N); back('votives', E, 29.4, 20.4); p('statue', 25.6, 22.3, S);
  back('barrels', WEST, 13, 25.6); back('crates', E, 19, 25.4); back('lamp', WEST, 13, 24); back('lamp', E, 19, 23.8);
  k.wall([24, 27.4, 26.5, 26.8, 30.6, 27.4], 0.5); k.wall([12.8, 31.6, 13, 29.6], 0.7); k.wall([19.6, 29.4, 21.8, 29.8], 0.6);
  for (const [x, z, a] of [[25.2, 28.6, 0.1], [27.2, 28.4, -0.08], [29, 28.9, 0.2], [26, 30.6, -0.1], [28.3, 30.8, 0.05]]) p('grave', x, z, a);
  p('brazier', 14.2, 27.7); p('brazier', 17.8, 27.7); p('rock', 21.6, 27.2, 0.4); p('rock', 1.2, 20, 1); p('rock', 3, 2.6, 2); p('cart', 10.6, 30.2, 1.9); p('rock', 31, 14, 0.7);
  k.mini('knight', 'Brann', 15.4, 29.6, 20, 'red', N); k.mini('mage', 'Odo', 16.7, 30.3, 14, 'blue', N); k.mini('goblin', 'Snik', 14.2, 15.8, 7, 'green', S); k.mini('spider', 'Grub', 8.6, 14.8, 11, 'green', WEST); k.mini('skeleton', 'Rattle', 25.4, 20.2, 13, 'grey', N); k.mini('skeleton', 'The Warden', 16.5, 7.3, 26, 'gold', S);
  k.trees((x, z) => !box(1.5, 3.5, 31, 27)(x, z) && !box(10, 26, 22, 33)(x, z), { max: 110, pine: () => 0.75, gap: 1.3 });
  k.hide(() => true); k.hide(box(13, 23.2, 19, 26.6), 0); k.hide((x, z) => z > 26.5 && Math.hypot((x - 16) / 1.5, z - 30) < 5.4, 0);
  k.env = { h: 20.4, wx: 'clear', s: 2, m: 2 }; return k.done();
}
