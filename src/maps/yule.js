// Christmas Eve in Hollybell: the first half of "The Silent Bell". The second half is frost.js, and tale.js has the words.
import { kit, N, S, E, WEST } from './kit.js';
import { eve } from './tale.js';
export const id = 'yule', name = 'Christmas village', about = 'A story to play: who silenced the bell?';
function board() {
  const k = kit('yu'), { p, house, path } = k, at = {};
  k.water([-8, 26.4, 2, 25.6, 9, 26.6, 16, 25.8, 23, 26.6, 30, 25.6, 40, 26.4], 1.9);
  path([-6, 17.6, 3, 17.2, 9, 17.4, 16, 17, 23, 17.4, 29, 16.8, 38, 17.2], 1.3); path([16, 15.4, 16, 18], 5); path([16, 13.2, 16, 15], 1.2); path([16.4, 18, 16.8, 22, 16.4, 26, 17.2, 29, 21.6, 30.2, 28, 29.6, 38, 30], 1, 1);
  path([7.2, 13.6, 8, 15.4, 10.4, 17], 0.9); path([24.6, 13.4, 24.4, 15.2, 23.6, 17.2], 0.8); path([7.4, 20.2, 7.6, 17.6], 0.8); path([24.8, 20.2, 24.6, 17.4], 0.8);
  house(16, 10, 8.2, 5.2, 3.1, 1, { i: 'tavern' }); house(7.2, 10.8, 4, 5.4, 2.4, 2, { i: 'chapel', p: 1.3 }); house(24.8, 11.4, 4, 3.4, 1.6, 5, { i: 'bakery' }); house(7.2, 21.8, 4, 3.2, 1.6, 1, { i: 'home' }); house(25, 21.8, 4, 3.2, 1.6, 4, { i: 'home' });
  p('yuletree', 16, 16.2); at.gifts = p('gifts', 17.1, 15.7, 0.3).id; p('gifts', 14.9, 16.7, 2.6); at.snowman = p('snowman', 10.6, 14.6, 0.5).id; p('snowman', 21.8, 22.6, -0.4); at.sleigh = p('sleigh', 12.2, 19.6, 1.3).id;
  at.stall = p('stall', 20.6, 14.4, -0.1).id; p('stall', 12.2, 14.2, 0.1); p('fire', 19.8, 19.6); p('bench', 19.8, 21, 0); p('bench', 21.3, 19.6, E); p('lamp', 13.2, 18.8); p('lamp', 18.8, 13.4); p('lamp', 9.6, 18.8); p('lamp', 22.4, 18.8); p('lamp', 15.2, 23.6); p('well', 27.8, 14.2, 0.3); p('woodpile', 28, 11.6, E); p('barrels', 21.4, 10.6, 0.3); p('sign', 14.4, 22, 0.3); p('trough', 4, 18.8, 0.1);
  for (const x of [3.6, 4.8]) p('grave', x, 7.2, N); for (const [x, z] of [[14.3, 12.6], [17.7, 12.6]]) p('wreath', x, z + 0.2, N);
  p('tent', 22.8, 28.4, 0.4); p('rock', 12.6, 29.2, 0.6); p('rock', 27.4, 31, 2);
  k.fence([4.2, 23.9, 10.2, 23.9]); k.hedge([22.4, 24, 28, 24], 0.6);
  k.mini('knight', 'Brann', 14.4, 20.6, 20, 'red', N); k.mini('mage', 'Odo', 15.4, 21.4, 14, 'blue', N); k.mini('ranger', 'Wren', 18, 20.8, 16, 'green', N); k.mini('dwarf', 'Tilda', 18.2, 22, 22, 'violet', N);
  k.mini('innkeeper', 'Bram the innkeeper', 16, 13.9, 12, 'gold', S); k.mini('goblin', 'Snik', 24.4, 28.8, 7, 'green', WEST); k.mini('wolf', 'Grey wolf', 20.4, 28.4, 9, 'grey', WEST); k.mini('wolf', 'White wolf', 20, 31.2, 9, 'grey', WEST);
  k.trees((x, z) => (z > 27.4 || z < 5.6 || x < 2.6 || x > 29.6) && Math.hypot(x - 22, z - 29.2) > 2.6, { max: 150, gap: 1.2, pine: () => 0.85 });
  k.furnish(); k.hide((x, z) => z > 27.4 + Math.sin(x) * 0.4); k.env = { h: 17.9, wx: 'snow', s: 3 }; return { s: k.done(), at };
}
export const make = () => board().s;
/** What only the GM's device gets. */
export const secret = lang => eve(board().at, i => 'yum' + i, lang);
