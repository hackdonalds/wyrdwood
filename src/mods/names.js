// What the table and its minis are called. A mini can have a name in every language, { "Pale Widow": { tr: "Soluk Dul" } }, when an agent placed it.
import { LANGS } from '../i18n/langs.js';
import { learn } from '../i18n/index.js';
export default function names(app) {
  const { w, el, clip, t } = app, str = (v, n) => typeof v === 'string' ? clip(v, n) : ''; let title = '', known = {};
  /** The name of the table: what the game master called it, or else whose it is. */
  app.tableName = () => title || t(`${app.isGM ? app.myName : app.people.get(app.table.gm)?.n || 'GM'}'s table`);
  app.shared.title = { pack: () => title || null, load(d) { title = str(d, 40); } };
  app.shared.names = { pack() { for (const n of Object.keys(known)) if (![...w.minis.values()].some(m => m.n === n)) delete known[n]; return Object.keys(known).length ? known : null; }, load(d) { known = Object.fromEntries(Object.entries(d && typeof d === 'object' ? d : {}).slice(0, 60).filter(([n, o]) => n.length <= 60 && o && typeof o === 'object').map(([n, o]) => [n, Object.fromEntries(Object.keys(LANGS).filter(l => str(o[l], 60)).map(l => [l, str(o[l], 60)]))])); learn(known); app.relabel(); } };
  app.nameIn = n => known[n]; app.nameWords = o => { Object.assign(known, o); learn(known); app.relabel(); };
  app.nameField = () => { const i = el('input', { id: 'tablen', value: title, maxLength: 40, placeholder: app.tableName(), autocomplete: 'off', onchange: () => { title = str(i.value, 40); app.sceneChanged(); } }); return [el('label', { htmlFor: 'tablen', textContent: 'Name of the table' }), i]; };
}
