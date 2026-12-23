// A map from a written plan, such as one ChatGPT makes (see mods/ai.js). Nothing in the plan is trusted: every field is checked, and what does not fit on the board is left out.
import { kit, COL } from './kit.js';
import { W, H, F, STYLE, PROPS, THEMES, WEATHER, SEASONS, clamp, inside, nearCurve, uid } from '../world.js';
import { SIZE } from '../rooms.js';
const STY = ['cottage', 'stone', 'castle', 'log', 'plank'], KIND = ['knight', 'mage', 'goblin', 'skeleton'], ROOF = ['gable', 'flat'], WOOD = { none: 0, few: 40, some: 110, many: 220 };
const INDOOR = new Set(['stairs', 'art', 'banner', 'darts', 'antlers', 'tools', 'shields', 'herbs', 'rug', 'bar']), OUT = PROPS.filter(p => !INDOOR.has(p) && SIZE[p]);
export const RULES = `You design maps for Wyrdwood, a 3D tabletop for fantasy role-playing games. Answer with one JSON object and nothing else: no Markdown, no comments.
The board is ${W} by ${W} units, x from 0 (west) to ${W} (east), z from 0 (north) to ${W} (south). A person is about 0.5 wide, a small cottage 4 by 3, a tavern 7 by 5, a great hall 10 by 7. Angles are degrees; 0 faces south, 90 faces east.
Fields, all optional except name:
name: at most 40 characters. hour: 0-24. weather: ${WEATHER.join(' | ')}. season: ${SEASONS.join(' | ').toLowerCase()}.
houses: up to 24 of {x, z, w, d, storeys (1-${F}), style: ${STY.join(' | ')}, roof: ${ROOF.join(' | ')}, round: true for towers (w is the diameter), turn, room: ${THEMES.join(' | ')}, or "" for an empty ruin}. x and z are the centre. Houses that overlap join into one building; otherwise leave at least 1.5 between them. Furniture and doors are added for you; doors open towards the nearest path.
paths, rivers: up to 12 each of {points: [[x, z], ...], width}. walls, fences, hedges: up to 16 each of {points, height}. Lines are smooth curves with 2 to 20 points; go past the edge (-6 or 38) to leave the board. A path over a river gets a bridge, and a path through a wall gets a gate. Keep houses off rivers and paths, and lead a path to every house.
props: up to 60 outdoor objects {type, x, z, turn}, at least 1.5 apart, not in houses or water. Types: ${OUT.join(', ')}.
minis: up to 12 of {kind: ${KIND.join(' | ')}, name (at most 20 characters), x, z, hp, colour: ${Object.keys(COL).join(' | ')}}. Only people and monsters the game master runs, never the players' heroes. Use the nearest kind for other creatures and say in the name what it is.
trees: none | few | some | many. clearings: up to 6 of {x, z, r} kept free of trees.
hidden: up to 8 of {x1, z1, x2, z2}, areas players cannot see yet, for ambushes and secrets.
notes: at most 1500 characters for the game master only: what is going on here, who the minis are, a secret and a hook. Write name, mini names and notes in the language of the request.
Use most of the board. Make a place worth exploring, with a clear centre and a reason for everything on it.`;

const list = (v, n) => Array.isArray(v) ? v.slice(0, n).filter(q => q && typeof q === 'object') : [], num = (v, a, b, d) => Number.isFinite(v) ? clamp(v, a, b) : d, word = (v, l, d) => { const s = String(v ?? '').toLowerCase(); return l.includes(s) ? s : d; };
const text = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n) : '', turn = v => num(v, -360, 360, 0) * Math.PI / 180, here = o => Number.isFinite(o.x) && Number.isFinite(o.z) && o.x > 0.5 && o.z > 0.5 && o.x < W - 0.5 && o.z < W - 0.5;
const line = o => { const l = (Array.isArray(o.points) ? o.points.slice(0, 20) : []).filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).map(q => [clamp(q[0], -8, W + 8), clamp(q[1], -8, W + 8)]).filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.3); return l.length > 1 ? l.flat() : null; };

/** The JSON object in an answer, also when there is text around it. */
export function readPlan(s) { const a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0 || b < a) throw new Error('no plan'); return JSON.parse(s.slice(a, b + 1)); }

/** A scene for app.scenes.start, or an error when there is nothing to show. */
export function fromPlan(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('no plan'); const k = kit('a' + uid().slice(0, 4)), { w } = k;
  for (const o of list(v.houses, 24)) {
    if (!Number.isFinite(o.x) || !Number.isFinite(o.z)) continue; const rd = o.round === true, wd = num(o.w, 2, 14, 4), d = rd ? wd : num(o.d, 2, 14, 3.4), st = STY.indexOf(word(o.style, STY, 'cottage')) + 1, m = Math.max(wd, d) / 2 + 0.3, room = word(o.room, THEMES, o.room === '' ? '' : 'home');
    k.house(clamp(o.x, m, W - m), clamp(o.z, m, W - m), wd, d, Math.round(num(o.storeys, 1, F, 1)) * H, st, { a: turn(o.turn), rf: word(o.roof, ROOF, STYLE[st].rf), ...(rd ? { rd: 1 } : {}), ...(room ? { i: room } : {}) });
  }
  const lines = (l, n, f) => { for (const o of list(l, n)) { const p = line(o); if (p) f(p, o); } };
  lines(v.rivers, 12, (p, o) => k.water(p, num(o.width, 0.6, 5, 1.8))); lines(v.paths, 12, (p, o) => k.path(p, num(o.width, 0.5, 2.5, 1)));
  lines(v.walls, 16, (p, o) => k.wall(p, num(o.height, 0.4, 3, 1))); lines(v.fences, 16, p => k.fence(p)); lines(v.hedges, 16, (p, o) => k.hedge(p, num(o.height, 0.4, 2.4, 0.8)));
  w.derive(); const off = (l, x, z, r) => l.every(o => nearCurve(o, x, z) > o.w / 2 + r), houses = w.of('b'), rivers = w.of('water'), paths = w.of('path'), fences = w.of('fence'), props = []; // w.of() only knows what was there at derive()
  for (const o of list(v.props, 60)) {
    const t = word(o.type, OUT, ''); if (!t || !here(o)) continue; const r = Math.max(SIZE[t][0], SIZE[t][1]);
    if (houses.some(b => inside(b, o.x, o.z, r + 0.15)) || t !== 'boat' && !off(rivers, o.x, o.z, r) || !off(fences, o.x, o.z, r) || !off(paths, o.x, o.z, r * 0.6) || props.some(p => Math.hypot(p.x - o.x, p.z - o.z) < r + Math.max(SIZE[p.t][0], SIZE[p.t][1]))) continue;
    props.push(k.p(t, o.x, o.z, turn(o.turn)));
  }
  const free = (x, z) => here({ x, z }) && !houses.some(b => inside(b, x, z, 0.4)) && off(rivers, x, z, 0.3) && off(fences, x, z, 0.3) && props.every(p => Math.hypot(p.x - x, p.z - z) > Math.max(SIZE[p.t][0], SIZE[p.t][1]) + 0.3) && k.minis.every(m => Math.hypot(m.x - x, m.z - z) > 0.8);
  for (const o of list(v.minis, 12)) { // on the nearest free ground
    if (!here(o)) continue; for (let i = 0; i < 700; i++) { const a = i * 2.4, r = Math.sqrt(i) * 0.4, x = Math.round((o.x + Math.sin(a) * r) * 100) / 100, z = Math.round((o.z + Math.cos(a) * r) * 100) / 100; if (free(x, z)) { const kind = word(o.kind, KIND, 'goblin'); k.mini(kind, text(o.name, 20) || kind, x, z, Math.round(num(o.hp, 1, 999, 10)), word(o.colour, Object.keys(COL), 'grey'), 0); break; } }
  }
  if (!w.o.size && !k.minis.length) throw new Error('empty plan');
  const max = WOOD[word(v.trees, Object.keys(WOOD), 'some')], open = list(v.clearings, 6).filter(here).map(o => [o.x, o.z, num(o.r, 1, 12, 4)]);
  if (max) k.trees((x, z) => open.every(([a, b, r]) => Math.hypot(x - a, z - b) > r), { max, gap: 1.2 });
  k.furnish(); const dark = list(v.hidden, 8).filter(o => ['x1', 'z1', 'x2', 'z2'].every(q => Number.isFinite(o[q]))); if (dark.length) k.hide((x, z) => dark.some(o => x > Math.min(o.x1, o.x2) && x < Math.max(o.x1, o.x2) && z > Math.min(o.z1, o.z2) && z < Math.max(o.z1, o.z2)));
  k.env = { h: num(v.hour, 0, 24, 15) % 24, wx: word(v.weather, WEATHER, 'clear'), s: Math.max(0, SEASONS.findIndex(s => s.toLowerCase() === String(v.season ?? 'summer').toLowerCase())) };
  const notes = text(v.notes, 4000); return { n: text(v.name, 40) || 'A new place', s: k.done(), ...(notes ? { k: { notes: { s: notes, m: [] } } } : {}) };
}
