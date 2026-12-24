// A map from a written plan, such as one ChatGPT makes (see mods/ai.js). Nothing in the plan is trusted: every field is checked, and what does not fit on the board is left out.
import { kit, COL } from './kit.js';
import { W, H, F, STYLE, PROPS, THEMES, WEATHER, SEASONS, building, storeys, clamp, r2, r3, inside, curve, nearCurve, uid } from '../world.js';
import { SIZE } from '../rooms.js';
export const STY = ['cottage', 'stone', 'castle', 'log', 'plank'], KIND = ['knight', 'mage', 'ranger', 'rogue', 'dwarf', 'priest', 'bard', 'farmer', 'villager', 'innkeeper', 'merchant', 'guard', 'queen', 'goblin', 'orc', 'skeleton', 'ghost', 'wolf', 'spider', 'bear', 'troll', 'golem', 'dragon'], ROOF = ['gable', 'flat'], WOOD = { none: 0, few: 40, some: 110, many: 220 };
export const INDOOR = new Set(['stairs', 'art', 'banner', 'darts', 'antlers', 'tools', 'shields', 'herbs', 'rug', 'bar']), YARD = new Set(['well', 'stall', 'cart', 'boat', 'rock', 'garden', 'laundry', 'trough', 'sign', 'tent', 'grave', 'fountain', 'scarecrow', 'hive', 'target']), OUT = PROPS.filter(p => !INDOOR.has(p) && SIZE[p]);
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

// The same plan in few words, as an AI writes three times as fast that way: one short string for each thing instead of an object.
export const TERSE = `The board is ${W} by ${W} units, x from 0 (west) to ${W} (east), z from 0 (north) to ${W} (south). One unit is 5 feet. A person is about 0.5 wide, a small cottage 4 by 3, a tavern 7 by 5, a great hall 10 by 7. Angles are degrees; 0 faces south, 90 faces east.
Everything on the map is one short string:
houses "x z w d storeys style room turn": x and z are the centre, storeys 1-${F}, style ${STY.join('|')}, room ${THEMES.join('|')} or empty. Add "round" for a tower (w is the diameter) and "flat" for a flat roof. Example "15 14 7 5 2 plank tavern 10". Houses that overlap join into one building; otherwise leave 1.5 between them. Doors and furniture are added for you.
paths, rivers "width x,z x,z x,z": a smooth line of 2 to 12 points; go past the edge (-6 or 38) to leave the board. Example "1.2 -6,18 9,17 16,19 38,22". A river is 1.5 to 3 wide, a harbour or lake up to 7. A path that crosses a river gets a bridge, so it may cross one but never run along on it; a path through a wall gets a gate. Lead a path to every house, and keep houses off paths and rivers.
walls, fences, hedges "height x,z x,z": the same.
props "type x z turn": outdoors at least 1.5 apart, not on paths or water. Types: ${OUT.join(' ')}. Inside houses also: ${[...INDOOR].join(' ')}.
minis "kind x z hp colour Name": kind ${KIND.join('|')} (the nearest one for other creatures), colour ${Object.keys(COL).join('|')}, name at most 20 characters. Example "goblin 12 9 7 green Snik".`;
const nums = s => (String(s).match(/-?\d+(\.\d+)?/g) || []).map(Number);
export function terse(v) {
  const each = (l, f) => Array.isArray(l) ? l.map(q => typeof q === 'string' ? f(q) : q) : l, o = { ...v }, path = k => q => { const n = nums(q.replace(/,/g, ' ')), odd = n.length % 2, p = odd ? n.slice(1) : n; return { ...(odd ? { [k]: n[0] } : {}), points: Array.from({ length: p.length >> 1 }, (_, i) => [p[i * 2], p[i * 2 + 1]]) }; };
  o.houses = each(v.houses, q => { const [x, z, w, d, st, a] = nums(q), l = q.toLowerCase().split(/[\s,]+/); return { x, z, w, d, storeys: st, turn: a, style: l.find(k => STY.includes(k)), room: l.includes('empty') ? '' : l.find(k => THEMES.includes(k)), ...(l.includes('round') ? { round: true } : {}), ...(l.includes('flat') ? { roof: 'flat' } : {}) }; });
  for (const k of ['paths', 'rivers']) o[k] = each(v[k], path('width')); for (const k of ['walls', 'fences', 'hedges']) o[k] = each(v[k], path('height'));
  o.props = each(v.props, q => { const [x, z, turn] = nums(q), l = q.toLowerCase().split(/[\s,]+/); return { type: l.find(k => PROPS.includes(k)), x, z, turn }; });
  o.minis = each(v.minis, q => { const m = /^\s*(\w+)\s+(-?[\d.]+)[\s,]+(-?[\d.]+)\s+(\d+)\s+(\w+)\s*(.*)$/.exec(q); return m ? { kind: m[1], x: +m[2], z: +m[3], hp: +m[4], colour: m[5], name: m[6].replace(/^"|"$/g, '') } : {}; });
  o.clearings = each(v.clearings, q => { const [x, z, r] = nums(q); return { x, z, r }; }); o.hidden = each(v.hidden, q => { const [x1, z1, x2, z2] = nums(q); return { x1, z1, x2, z2 }; }); return o;
}

// Puts houses, lines and props of a plan in a world. Says what it put there and how much did not fit.
export function lay(w, v, id = uid, push = false) { // push: what does not fit goes to the nearest place where it does
  v = terse(v);
  const out = { ids: [], left: 0 }, put = o => { w.put(o); out.ids.push(o.id); return o; };
  const lines = (l, n, k, st, f) => { for (const o of list(l, n)) { const p = line(o); if (p) put({ id: id(), k, p: p.map(r2), st, ...f(o) }); else out.left++; } };
  lines(v.rivers, 12, 'water', 0, o => ({ w: num(o.width, 0.6, 7, 1.8) })); w.derive();
  const wetHouse = b => { const c = Math.cos(b.a), n = Math.sin(b.a); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const u = i / 4 * b.w, q = j / 4 * b.d, x = b.x + u * c + q * n, z = b.z - u * n + q * c; if (w.of('water').some(o => nearCurve(o, x, z) < o.w / 2 + 0.25)) return true; } return false; }, moved = []; // nobody builds in a river: the house moves to the nearest bank
  for (const o of list(v.houses, 24)) {
    if (!Number.isFinite(o.x) || !Number.isFinite(o.z)) { out.left++; continue; } const rd = o.round === true, wd = num(o.w, 2, 14, 4), d = rd ? wd : num(o.d, 2, 14, 3.4), st = STY.indexOf(word(o.style, STY, 'cottage')) + 1, m = Math.max(wd, d) / 2 + 0.3, room = word(o.room, THEMES, o.room === '' ? '' : 'home');
    const b = { x: clamp(o.x, m, W - m), z: clamp(o.z, m, W - m), a: turn(o.turn), w: wd, d }; if (w.of('water').length && wetHouse(b)) { const touch = q => moved.filter(p => Math.hypot(p.x - q.x, p.z - q.z) < (Math.max(p.w, p.d) + Math.max(q.w, q.d)) / 2).length, was = touch(b); for (let i = 1; i < 260; i++) { const A = i * 2.4, R = Math.sqrt(i) * 0.42, q = { ...b, x: clamp(b.x + Math.sin(A) * R, m, W - m), z: clamp(b.z + Math.cos(A) * R, m, W - m) }; if (!wetHouse(q) && touch(q) <= was) { Object.assign(b, q); break; } } } moved.push(b);
    put({ ...building(b.x, b.z, b.a, wd, d, Math.round(num(o.storeys, 1, F, 1)) * H, st, { rf: word(o.roof, ROOF, STYLE[st].rf), ...(rd ? { rd: 1 } : {}), ...(room ? { i: room, r: 0, g: 0 } : {}) }), id: id() });
  }
  lines(v.paths, 12, 'path', 0, o => ({ w: num(o.width, 0.5, 2.5, 1) }));
  if (w.of('water').length) for (const i of out.ids) { // a path crosses a river; one that runs along on it moves to the bank
    const o = w.o.get(i); if (o.k !== 'path') continue; const wet = p => { const l = curve({ ...o, p }).filter(([x, z]) => x > 0 && z > 0 && x < W && z < W); return l.filter(([x, z]) => w.of('water').some(q => nearCurve(q, x, z) < q.w / 2 + o.w / 3)).length / (l.length || 1); }; let best = o.p, low = wet(o.p); if (low < 0.34) continue;
    for (const d of [1, 1.6, 2.2, 3, 4, 5]) for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const p = o.p.map((v, j) => r2(v + d * (j % 2 ? b : a))), n = wet(p); if (n < low - 0.02) { low = n; best = p; } } w.put({ ...o, p: best });
  }
  lines(v.walls, 16, 'fence', 0, o => ({ w: 0.34, h: num(o.height, 0.4, 3, 1) })); lines(v.fences, 16, 'fence', 1, () => ({ w: 0.1 })); lines(v.hedges, 16, 'fence', 2, o => ({ w: 0.4, h: num(o.height, 0.4, 2.4, 0.8) }));
  w.derive(); const off = (l, x, z, r) => l.every(o => nearCurve(o, x, z) > o.w / 2 + r), houses = w.of('b'), rivers = w.of('water'), paths = w.of('path'), fences = w.of('fence'), props = [...w.of('p')]; // w.of() only knows what was there at derive()
  for (const o of list(v.props, 60)) {
    const t = word(o.type, PROPS, ''); if (!t || !here(o)) { out.left++; continue; } const r = Math.max(SIZE[t]?.[0] || 0.5, SIZE[t]?.[1] || 0.5);
    const fits = (x, z) => { const home = houses.find(b => inside(b, x, z)), f = home ? Math.round(num(o.storey, 1, storeys(home), 1)) - 1 : 0, near = p => (p.f || 0) === f && Math.hypot(p.x - x, p.z - z) < (r + Math.max(SIZE[p.t]?.[0] || 0.5, SIZE[p.t]?.[1] || 0.5)) * (home ? 0.7 : 1); if (home ? YARD.has(t) : !OUT.includes(t)) return null; return (home ? !inside(home, x, z, -0.25) || props.some(near) && t !== 'rug' : houses.some(b => inside(b, x, z, r + 0.15)) || t !== 'boat' && !off(rivers, x, z, r) || !off(fences, x, z, r) || !off(paths, x, z, r * 0.6) || props.some(near)) ? null : { x, z, f }; };
    let at = null; for (let i = 0; i < 90 && !at; i++) { const a = i * 2.4, d = Math.sqrt(i) * (push ? 0.27 : 0), x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d; if (x > 0.5 && z > 0.5 && x < W - 0.5 && z < W - 0.5) at = fits(x, z); if (!push) break; } if (!at) { out.left++; continue; }
    props.push(put({ id: id(), k: 'p', t, x: r2(at.x), z: r2(at.z), a: r3(turn(o.turn)), f: at.f }));
  }
  if (w.stale) w.derive(); return out;
}
/** The free ground nearest to a place. taken: minis that stand there already. */
export function ground(w, x0, z0, taken = [], room = false) {
  const free = (x, z) => here({ x, z }) && (room || !w.of('b').some(b => inside(b, x, z, 0.4))) && w.of('water').every(o => nearCurve(o, x, z) > o.w / 2 + 0.3) && w.of('fence').every(o => nearCurve(o, x, z) > o.w / 2 + 0.3) && w.of('p').every(p => p.f || Math.hypot(p.x - x, p.z - z) > (Math.max(SIZE[p.t]?.[0] || 0.5, SIZE[p.t]?.[1] || 0.5) + 0.3) * (room ? 0.7 : 1)) && taken.every(m => Math.hypot(m.x - x, m.z - z) > 0.8);
  for (let i = 0; i < 900; i++) { const a = i * 2.4, r = Math.sqrt(i) * 0.4, x = r2(clamp(x0, 0.6, W - 0.6) + Math.sin(a) * r), z = r2(clamp(z0, 0.6, W - 0.6) + Math.cos(a) * r); if (free(x, z)) return [x, z]; } return null;
}

/** A scene for app.scenes.start, or an error when there is nothing to show. */
export function fromPlan(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('no plan'); v = terse(v); const k = kit('a' + uid().slice(0, 4)), { w } = k; let n = 0;
  lay(w, { ...v, props: list(v.props, 60).filter(o => !INDOOR.has(o.type)) }, () => 'a' + uid().slice(0, 5) + (n++).toString(36));
  if (w.of('path').length) for (const b of w.of('b')) { // no house without a way to it
    const all = w.of('path').flatMap(o => curve(o)).filter(([x, z]) => x > 0 && z > 0 && x < W && z < W), gap = ([x, z]) => { const c = Math.cos(b.a), s = Math.sin(b.a), u = Math.abs((x - b.x) * c - (z - b.z) * s) - b.w / 2, q = Math.abs((x - b.x) * s + (z - b.z) * c) - (b.rd ? b.w : b.d) / 2; return Math.hypot(Math.max(0, u), Math.max(0, q)); };
    let P = null, d = 12; for (const q of all) { const g = gap(q); if (g < d) { d = g; P = q; } } if (!P || d < 1.1) continue; const at = t => [P[0] + (b.x - P[0]) * t, P[1] + (b.z - P[1]) * t]; let end = 1; for (let t = 0; t <= 1; t += 0.02) if (gap(at(t)) <= 0.05) { end = t; break; }
    if (Array.from({ length: 20 }, (_, i) => at(end * i / 20)).some(([x, z]) => w.of('b').some(o => o !== b && inside(o, x, z, 0.3)))) continue; const side = b.z % 2 < 1 ? 1 : -1, m = at(end / 2), L = Math.hypot(b.x - P[0], b.z - P[1]) || 1, bow = Math.min(0.7, d * 0.12) * side; w.put({ id: 'a' + uid().slice(0, 5) + 'w' + (n++).toString(36), k: 'path', p: [...P, m[0] + (b.z - P[1]) / L * bow, m[1] - (b.x - P[0]) / L * bow, ...at(end)].map(r2), w: 0.8, st: w.of('path')[0].st });
  }
  w.derive(); { const roads = w.of('path'); for (const p of w.of('p')) if (!w.of('b').some(b => inside(b, p.x, p.z)) && roads.some(o => nearCurve(o, p.x, p.z) < o.w / 2 + Math.min(...SIZE[p.t].slice(0, 2)) * 0.6)) w.del(p.id); w.derive(); }
  for (const o of list(v.minis, 12)) { // on the nearest free ground
    const g = here(o) && ground(w, o.x, o.z, k.minis); if (g) { const kind = word(o.kind, KIND, 'goblin'); k.mini(kind, text(o.name, 20) || kind, g[0], g[1], Math.round(num(o.hp, 1, 999, 10)), word(o.colour, Object.keys(COL), 'grey'), 0); }
  }
  if (!w.o.size && !k.minis.length) throw new Error('empty plan');
  const max = WOOD[word(v.trees, Object.keys(WOOD), 'some')], open = list(v.clearings, 6).filter(here).map(o => [o.x, o.z, num(o.r, 1, 12, 4)]);
  if (max) k.trees((x, z) => open.every(([a, b, r]) => Math.hypot(x - a, z - b) > r), { max, gap: 1.2 });
  k.furnish(); const dark = list(v.hidden, 8).filter(o => ['x1', 'z1', 'x2', 'z2'].every(q => Number.isFinite(o[q]))); if (dark.length) k.hide((x, z) => dark.some(o => x > Math.min(o.x1, o.x2) && x < Math.max(o.x1, o.x2) && z > Math.min(o.z1, o.z2) && z < Math.max(o.z1, o.z2)));
  k.env = { h: num(v.hour, 0, 24, 15) % 24, wx: word(v.weather, WEATHER, 'clear'), s: Math.max(0, SEASONS.findIndex(s => s.toLowerCase() === String(v.season ?? 'summer').toLowerCase())) };
  const notes = text(v.notes, 4000); return { n: text(v.name, 40) || 'A new place', s: k.done(), ...(notes ? { k: { notes: { s: notes, m: [] } } } : {}) };
}
