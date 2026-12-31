// New scene: ready-made maps, the example village or an empty field. The board on the table is kept in the GM's scenes first.
import './maps.css';
import { rle, FOG } from '../world.js';
const PICS = import.meta.glob('../maps/pics/*.jpg', { eager: true, import: 'default', query: '?url' }), pic = id => PICS[`../maps/pics/${id}.jpg`] || '';
const blank = { id: 'blank', name: 'Empty field', about: 'Grass, and nothing else yet.', blank: true, make: () => ({ v: 1, s: 2, o: [], g: rle(new Uint8Array(FOG * FOG)), m: [], e: { h: 15, wx: 'clear', s: 1 }, x: [], d: [] }) };

export default function (app) {
  const { el, btn, w } = app; let busy = false, seen = -1;
  const indoors = () => w.of('b').reduce((a, b) => a + (b.rf === 'flat' && b.h < 2 ? b.w * b.d : 0), 0) > 300; // a dungeon: nothing to see until its roofs are off
  const look = () => { if (w.bd === seen) return; seen = w.bd; if (indoors()) app.setLevel(0, true); }; app.on('scene', look); app.on('open', () => { seen = -1; look(); });
  async function open(m, card) {
    if (busy) return; busy = true; const about = card.querySelector('small'); about.textContent = app.t('Opening…'); card.setAttribute('aria-busy', 'true');
    try { await new Promise(r => setTimeout(r, 30)); const ok = await app.scenes.start({ n: m.name, blank: m.blank, s: m.make(), k: m.secret?.(app.lang) }); if (ok && m.blank) app.setMode('build'); }
    catch (e) { console.warn('map not opened', e); app.toast('This map could not be opened. Nothing was changed.'); } finally { busy = false; about.textContent = app.t(m.about); card.removeAttribute('aria-busy'); }
  }
  let maps = null; const load = () => maps ||= import('../maps/index.js').catch(e => { maps = null; throw e; }); // fetched when the menu that leads here opens
  app.maps = async () => { let MAPS; try { ({ MAPS } = await load()); } catch { return app.toast('This map could not be opened. Nothing was changed.'); } return app.sheet('New scene', el('p', { textContent: 'Pick a map and everyone at the table sees it. The board you have now is kept in your scenes first.' }), app.scenes.bring(), el('div', { className: 'maps' }, ...[...MAPS, blank].map(m => { const b = btn('', () => open(m, b), 'map'); b.append(el('img', { src: pic(m.id), alt: '', width: 184, height: 138 }), el('b', { textContent: m.name }), el('small', { textContent: m.about })); return b; }))); };
  // Another scene from a cue: a ready-made map, or one from the shelf as 's:' + its id. back: the one that was played before, as it was left.
  app.goTo = async (g, back) => {
    try { const l = await app.scenes.list(); if (g.startsWith('s:')) { const q = l.find(q => q.id === g.slice(2)); if (!q) { app.toast('That scene is not on your shelf any more.'); return false; } return await app.scenes.start(q); } const { MAPS } = await load(), m = MAPS.find(m => m.id === g), q = back && m && l.find(q => q.n === m.name); return !!m && await app.scenes.start(q || { n: m.name, s: m.make(), k: m.secret?.(app.lang) }); }
    catch (e) { console.warn('scene not opened', e); app.toast('This map could not be opened. Nothing was changed.'); return false; }
  };
  /** A ready-made map by name or id, as a scene to offer. */
  app.mapScene = async n => { const { MAPS } = await load(), s = String(n || '').toLowerCase(), m = s && (MAPS.find(m => m.id === s || m.name.toLowerCase() === s || app.t(m.name).toLowerCase() === s) || MAPS.find(m => m.name.toLowerCase().includes(s) || app.t(m.name).toLowerCase().includes(s))); return m ? { n: m.name, s: m.make(), k: m.secret?.(app.lang) } : null; };
  app.mapNames = async () => (await load()).MAPS.map(m => m.name);
  app.places = async () => { try { const [{ MAPS }, l] = await Promise.all([load(), app.scenes.list()]); return [...MAPS.map(m => [m.id, m.name]), ...l.map(q => ['s:' + q.id, q.n])]; } catch { return []; } };
  app.menu.push(() => app.isGM ? (load().catch(() => {}), [el('h3', { textContent: 'New scene' }), el('p', { textContent: 'Start from a dungeon, a town, a castle and more, or from an empty field.' }), el('div', { className: 'line' }, btn('Choose a map', app.maps, 'btn go'))]) : null);
}
