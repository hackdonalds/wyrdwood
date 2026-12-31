// The Frost Queen's hall: the second half of "The Silent Bell". One storey, so it plays with the roofs off.
import { kit, box, N, S, E, WEST } from './kit.js';
import { hall } from './tale.js';
export const id = 'frost', name = 'Frost Queen\'s hall', about = 'Where the Christmas story ends. Mostly hidden.';
function board() {
  const k = kit('fr'), { p, back, inner } = k, h = 1.5, at = {};
  k.path([16, 40, 16.4, 34, 15.8, 28, 16, 24, 16, 20], 1.4);
  const M = k.house(16, 11.5, 9, 17, h, 3), L = k.house(8.6, 11.5, 6.4, 17, h, 3), R = k.house(23.4, 11.5, 6.4, 17, h, 3); k.blind(M, [0, 0]); k.blind(L); k.blind(R);
  inner(L, 11.5, 3, 11.5, 20, [11.5, 6.6], [11.5, 11.6], [11.5, 17.2]); inner(L, 5.4, 8.6, 11.5, 8.6); inner(L, 5.4, 14.4, 11.5, 14.4);
  inner(R, 20.5, 3, 20.5, 20, [20.5, 6.6], [20.5, 11.6], [20.5, 17.2]); inner(R, 20.5, 8.6, 26.6, 8.6); inner(R, 20.5, 14.4, 26.6, 14.4);
  inner(M, 11.5, 8.6, 14.6, 8.6); inner(M, 17.4, 8.6, 20.5, 8.6);
  // The hall, and the throne behind it
  back('throne', N, 16, 3); back('banner', N, 14.2, 3); back('banner', N, 17.8, 3); p('crystals', 12.6, 4.2, 0.4); p('crystals', 19.4, 4.2, 2); p('orb', 13.6, 7.4); p('statue', 18.6, 7.4, S); p('rug', 16, 6, E);
  for (const z of [11, 14, 17]) for (const x of [13.2, 18.8]) p(z === 14 ? 'statue' : 'brazier', x, z, x < 16 ? WEST : E); p('rug', 16, 12, E); p('rug', 16, 15, E); at.bare = p('yuletree', 12.6, 19, 0).id;
  // West: her letters, the table that was never used, the kitchen
  at.desk = back('desk', N, 8.2, 3).id; back('shelf', N, 6.6, 3); back('shelf', N, 9.8, 3); back('armchair', WEST, 5.4, 6); back('fire', S, 8, 8.6);
  p('table', 7.6, 11.6, 0); p('table', 9.4, 11.6, 0); back('art', N, 8.4, 8.6); back('clock', S, 6.4, 14.4); back('wreath', S, 9, 14.4);
  back('kitchen', N, 7.4, 14.4); back('oven', S, 8.2, 20); back('barrels', WEST, 5.4, 18.4); back('sacks', S, 10.4, 20);
  // East: what the goblins brought her, the frozen garden, their bunks
  at.chest = back('chest', N, 23.6, 3).id; at.pile = p('gifts', 25.4, 4.6, E).id; p('gifts', 22, 4, 0.4); back('crates', S, 24.6, 8.6); back('votives', E, 26.6, 7);
  p('snowman', 23.6, 11.6, E); p('crystals', 25.4, 13.4, 1); p('crystals', 25.6, 9.8, 0.2); p('statue', 22, 13.2, N); back('bench', N, 23.4, 8.6);
  back('bunk', E, 26.6, 16); back('bunk', S, 25.4, 20); back('chest', S, 23.4, 20); p('stool', 22.6, 16.4); back('lamp', N, 23, 14.4);
  // The way in
  p('brazier', 14.3, 21.3); p('brazier', 17.7, 21.3); p('snowman', 12.6, 23.4, 0.2); p('snowman', 19.6, 23.6, -0.3); at.sleigh = p('sleigh', 20.8, 27.4, 0.5).id; p('rock', 9.6, 24, 0.5); p('rock', 24, 25.4, 2); p('lamp', 14.4, 28.6); p('lamp', 17.6, 28.6); k.wall([8, 27.6, 10.4, 26.8, 12.6, 27.4], 0.6);
  k.mini('golem', 'Old Snowbeard', 16, 22.4, 30, 'blue', S); k.mini('ghost', 'The Caroller', 8.4, 10.2, 12, 'grey', S); k.mini('goblin', 'Nibs', 23.4, 17.6, 7, 'green', WEST); k.mini('queen', 'Isolde', 16, 4.9, 40, 'blue', S);
  k.trees((x, z) => !box(4, 1.6, 28, 21.6)(x, z) && !box(8, 20, 24, 30)(x, z) && Math.abs(x - 16) > 2, { max: 130, gap: 1.25, pine: () => 0.95 });
  k.hide(() => true); k.hide((x, z) => z > 23.8 && Math.hypot((x - 16) / 1.5, z - 27.6) < 4.8, 0); k.env = { h: 22.2, wx: 'snow', s: 3 }; return { s: k.done(), at };
}
export const make = () => board().s;
export const secret = lang => hall(board().at, i => 'frm' + i, lang);
