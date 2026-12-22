// The example village a new table starts with.
import { kit, N, S, E, WEST } from './kit.js';
import { starter } from '../world.js';
export const id = 'village', name = 'Example village', about = 'A tavern, a smithy, a river and a tower.';
export function make() { const k = kit('vi'); starter(k.w); const l = [...k.w.o.values()]; k.w.o.clear(); l.forEach((o, i) => k.w.put({ ...o, id: 'vi' + i.toString(36).padStart(2, '0') })); k.furnish(); k.mini('knight', 'Brann', 12.2, 17.6, 20, 'red', E); k.mini('mage', 'Odo', 13.6, 18.7, 14, 'blue', E); k.mini('goblin', 'Snik', 23.7, 17.5, 7, 'green', WEST); k.mini('skeleton', 'Rattle', 26.1, 14.7, 13, 'grey', WEST); return k.done(); }
