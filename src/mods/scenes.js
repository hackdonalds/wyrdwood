// The GM's scenes: a shelf of saved boards on this device, putting one of them on the table for everybody, and scenes as files.
import './scenes.css';
import { World, W, cleanEnv, hourOf } from '../world.js';
import { cleanFx } from '../fx.js';
const OWNED = /^x[0-9a-f]{16}$/, MAX = 40e6, ROOM = 60000, NAME = 40, uid = () => Math.random().toString(36).slice(2, 11), day = t => new Date(t).toLocaleString(document.documentElement.lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const FULL = 'There is no room left on this device. Delete some scenes, or save them to a file first.';

// IndexedDB; where that is missing, localStorage without the pictures.
const shelf = (() => {
  let db; const open = () => db ||= new Promise((ok, no) => { const r = indexedDB.open('wyrdwood', 1); r.onupgradeneeded = () => r.result.createObjectStore('scenes', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); }).catch(() => null);
  const run = async (mode, f, low) => { let d = null; try { d = await open(); } catch { /* no database here */ } if (!d) return low(); return new Promise((ok, no) => { const t = d.transaction('scenes', mode), r = f(t.objectStore('scenes')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
  const get = () => { try { return JSON.parse(localStorage['lh.shelf'] || '[]'); } catch { return []; } }, set = l => { localStorage['lh.shelf'] = JSON.stringify(l); };
  return { all: () => run('readonly', s => s.getAll(), get), put: l => run('readwrite', s => { for (const q of l) s.put(q); }, () => set([...get().filter(o => !l.some(q => q.id === o.id)), ...l.map(q => ({ ...q, pic: '' }))])), del: id => run('readwrite', s => s.delete(id), () => set(get().filter(o => o.id !== id))) };
})();

export default function (app) {
  const { el, btn, store, w, stage, clip } = app; let list = [], cur = { id: '', n: '' }, box = null, open = '', note = null, busy = false, asked = false;
  app.I.scenes = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M7 3h14v11H7zM9.200 5.200v5l3-3 2.500 2.500 1.700-1.700 2.400 2.400V5.200zM3 7h2.300v9.700H17V19H3z"/></svg>';
  const setCur = (id, n) => { cur = { id, n }; if (app.table) store.set('cur.' + app.table.key, cur); };
  app.on('open', () => { const c = store.get('cur.' + app.table.key, {}); cur = { id: String(c?.id || ''), n: clip(c?.n, NAME) }; });

  // Making and checking ---------------------------------------------------------
  function picture() { // the whole board from above, a few KB
    try {
      const o = stage.orbit, was = { ...o }, c = document.createElement('canvas'), v = stage.r.domElement; c.width = 184; c.height = 138; Object.assign(o, { x: 16, z: 16, yaw: 0.5, tilt: 0.1, dist: v.width < v.height ? 58 : 34 }); stage.moveCam(); stage.dirty = true; stage.frame(performance.now());
      const s = Math.min(v.width / 4, v.height / 3), a = s * 4, b = s * 3; c.getContext('2d').drawImage(v, (v.width - a) / 2, (v.height - b) / 2, a, b, 0, 0, 184, 138); Object.assign(o, was); stage.moveCam(); stage.dirty = true; let u = ''; for (const q of [0.7, 0.5, 0.3]) { u = c.toDataURL('image/jpeg', q); if (u.length < 9000) break; } return u;
    } catch { return ''; }
  }
  const now = (n, id = uid()) => { const s = JSON.parse(JSON.stringify(app.pack())); s.e = { ...s.e, h: hourOf(w.env) }; return { id, n: clip(n, NAME) || 'Board, ' + day(Date.now()), at: Date.now(), s, own: app.minis?.pack([...new Set(s.m.map(m => m.k))]), k: app.packSecret(), pic: picture() }; };
  function check(q) { // nothing is taken from a file that does not pass
    if (!q || typeof q !== 'object' || !q.s || typeof q.s !== 'object') throw 0; const s = q.s, size = v => v === undefined ? 0 : JSON.stringify(v).length;
    if (!Array.isArray(s.o) || !Array.isArray(s.m) || s.o.length > 1500 || s.m.length > 100 || size(s) > 4 * ROOM || size(q.k) > 2e6) throw 0;
    const t = new World(); t.load({ o: s.o, g: s.g, v: 1 }); if (t.o.size !== s.o.length) throw 0; const m = s.m.map(v => { const x = OWNED.test(v?.k), c = app.cleanMini(x ? { ...v, k: 'knight' } : v); return c && x ? { ...c, k: v.k } : c; }); if (m.some(v => !v) || new Set(m.map(v => v.id)).size !== m.length) throw 0; t.derive();
    const at = Number.isFinite(q.at) && q.at > 0 && q.at < 4e12 ? q.at : Date.now(), obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    return { id: uid(), n: clip(typeof q.n === 'string' ? q.n : '', NAME) || 'A scene', at, k: obj(q.k), own: q.own && size(q.own) < 1.2e6 ? q.own : undefined, pic: typeof q.pic === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,20000}$/.test(q.pic) ? q.pic : '', s: { v: 1, s: 2, o: [...t.o.values()], g: s.g, m, e: cleanEnv(s.e), x: (Array.isArray(s.x) ? s.x : []).slice(0, 40).map(cleanFx).filter(Boolean), d: (Array.isArray(s.d) ? s.d : []).slice(0, 400).filter(d => Array.isArray(d) && typeof d[0] === 'string' && d[0].length < 28 && (d[1] === 0 || d[1] === 1)).map(d => [d[0], d[1], 1]), y: obj(s.y) } };
  }
  const inside = s => { const c = k => s.o.filter(o => o.k === k).length, n = (v, a, b) => v ? `${v} ${v === 1 ? a : b}` : ''; return [n(c('b'), 'house', 'houses'), n(c('p'), 'piece of furniture', 'props'), n(s.m.length, 'mini', 'minis')].filter(Boolean).join(', ') || 'No houses or minis'; };

  // The shelf ---------------------------------------------------------------------
  const load = async () => { try { list = (await shelf.all() || []).filter(q => q && typeof q.id === 'string' && q.s).sort((a, b) => b.at - a.at); } catch { list = []; } };
  async function keep(...l) { try { await shelf.put(l); } catch (e) { app.toast(FULL, 7000); throw e; } if (!asked) { asked = true; navigator.storage?.persist?.().catch(() => {}); } await load(); draw(); }
  const keepBoard = async () => { const q = now(cur.n, list.some(o => o.id === cur.id) ? cur.id : uid()); await keep(q); setCur(q.id, q.n); return q; };
  function carry(s) { // minis with a player come along, to a clear and visible spot near the middle
    const t = new World(); t.load(s); t.derive(); const far = (l, x, z, r) => l.every(p => Math.hypot(p.x - x, p.z - z) >= r); for (const m of w.minis.values()) {
      if (!m.o) continue; const i = s.m.findIndex(q => q.id === m.id); if (i >= 0) { const o = s.m[i]; s.m[i] = { ...m, x: o.x, z: o.z, f: o.f, a: o.a }; continue; } if (s.m.length >= 100) break;
      let best = null; for (let i = 0; i < 900; i++) { const a = i * 2.4, r = Math.sqrt(i) * 0.5, x = Math.round((W / 2 + Math.sin(a) * r) * 100) / 100, z = Math.round((W / 2 + Math.cos(a) * r) * 100) / 100; if (x < 0.5 || z < 0.5 || x > W - 0.5 || z > W - 0.5) continue; const f = t.surface(x, z, 0); if (f.b || t.wet(x, z) && !f.bridge || !far(s.m, x, z, 0.9) || !far(t.of('p'), x, z, 0.8)) continue; best ||= [x, z]; if (!t.fog[t.fogI(x, z)]) { best = [x, z]; break; } } const [x, z] = best || [W / 2, W / 2]; s.m.push({ ...m, x, z, f: 0, a: undefined });
    }
  }
  async function put(q, id) { // onto the table, for everyone
    if (busy) return; busy = true; try {
      const s = JSON.parse(JSON.stringify(q.s)), t = Date.now(), known = o => Object.hasOwn(app.names, o) || app.people.has(o); if (store.get('bring', true)) { carry(s); const here = app.pack().y?.own?.l || [], l = s.y?.own?.l || [], add = here.filter(r => s.m.some(m => m.k === r[0]) && !l.some(o => o[0] === r[0])); if (add.length) s.y = { ...s.y, own: { at: t, l: [...l, ...add] } }; }
      s.m = s.m.map(m => ({ ...m, o: m.o && known(m.o) ? m.o : '', t, bt: t, ot: t })); s.e = { ...s.e, at: t }; s.x = (s.x || []).map(e => ({ ...e, id: uid(), t })); s.d = (s.d || []).map(d => [d[0], d[1], t]);
      if (JSON.stringify(s).length > ROOM && app.net) return app.toast('This scene is too detailed to send to players. Nothing was changed.', 6000);
      const was = await keepBoard(); if (q.own) await app.minis?.load(q.own); app.openBoard(s); app.loadSecret(q.k); setCur(id, q.blank ? '' : q.n); app.persist(); app.$('sheet').close(); app.toast(`${q.n} is on the table. ${was.n} is kept in your scenes.`, 5000); return true;
    } catch (e) { console.warn('scene not opened', e); } finally { busy = false; }
  }
  const bring = () => { const i = el('input', { type: 'checkbox', id: 'bring', checked: store.get('bring', true), onchange: () => store.set('bring', i.checked) }); return el('label', { htmlFor: 'bring', className: 'check' }, i, 'Bring the players\' minis'); };
  app.scenes = { bring, start: async q => { await load(); return put(q, q.id && list.some(o => o.id === q.id) ? q.id : ''); }, list: async () => { await load(); return list; }, del: async q => { await shelf.del(q.id); if (q.id === cur.id) setCur('', ''); await load(); }, save: async n => { const q = await keepBoard(); if (n && n !== q.n) { const r = { ...q, n: clip(n, NAME) }; await keep(r); setCur(r.id, r.n); } } }; // for mods/maps.js: a scene that is not on the shelf
  function draw() {
    if (!box?.isConnected) return; const undoing = (text, back) => { note = { text, back }; draw(); }, link = (n, f) => btn(n, f);
    const row = q => {
      const on = q.id === cur.id, name = el('b', { textContent: q.n }), who = el('div', { className: 'who' }, name, el('small', { textContent: on ? 'On the table now' : day(q.at) })), acts = el('div', { className: 'acts' });
      if (open === q.id) acts.append(link(on ? 'Save changes' : 'Replace with this board', async () => { const n = now(q.n, q.id); await keep(n); setCur(q.id, q.n); undoing(`${q.n} was updated.`, () => keep(q)); }),
        link('Rename', () => { const i = el('input', { value: q.n, maxLength: NAME, 'aria-label': 'Scene name', onkeydown: e => { if (e.key === 'Enter') i.blur(); }, onchange: () => { const n = clip(i.value, NAME); if (n) { if (on) setCur(q.id, n); keep({ ...q, n }); } } }); name.replaceWith(i); i.focus(); i.select(); }),
        link('Duplicate', () => keep({ ...q, id: uid(), at: Date.now(), n: clip(q.n, NAME - 5) + ' copy' })), link('Save to a file', () => give('scene', [q], q.n)),
        link('Delete', async () => { await shelf.del(q.id); if (on) setCur('', ''); await load(); undoing(`${q.n} was deleted.`, () => keep(q)); }));
      const pic = q.pic ? el('img', { src: q.pic, alt: '' }) : el('div', { className: 'nopic' }), more = btn('⋯', () => { open = open === q.id ? '' : q.id; draw(); }, 'more', 'More for ' + q.n); more.setAttribute('aria-expanded', open === q.id);
      return el('div', { className: 'scene' + (on ? ' now' : '') }, el('div', { className: 'top' }, pic, who, on ? null : btn('Open', () => put(q, q.id), 'btn go', 'Open ' + q.n), more), acts);
    };
    const n = note; box.replaceChildren(...(n ? [el('div', { className: 'line', role: 'status' }, el('span', { className: 'fill', textContent: n.text }), btn('Undo', () => { note = null; n.back(); }, 'btn'))] : []), ...(list.length ? list.map(row) : [el('p', { textContent: 'No scenes yet. Save the board you have now, then build the next one.' })]));
  }
  async function library() {
    open = ''; note = null; await load(); const i = el('input', { id: 'sn', maxLength: NAME, placeholder: 'Name of this board', 'aria-label': 'Name of this board', className: 'fill', autocomplete: 'off' }); box = el('div', { className: 'shelf' });
    app.sheet('Scenes', el('p', { textContent: 'Open one and everyone at the table sees it. The board you have now is kept first.' }), el('div', { className: 'line' }, i, btn('Save this board', async () => { const q = now(i.value); await keep(q); setCur(q.id, q.n); i.value = ''; draw(); }, 'btn go')), el('div', { className: 'line' }, btn('New scene', () => app.maps(), 'btn')), bring(), box, el('h3', { textContent: 'Files' }), el('div', { className: 'line' }, btn('Save everything', () => list.length ? give('library', list, 'All my scenes') : app.toast('There are no scenes to save yet.'), 'btn'), btn('Open a file', pick, 'btn'))); draw();
  }

  // Files ---------------------------------------------------------------------------
  function give(kind, l, n) {
    const part = q => ({ n: q.n, at: q.at, s: q.s, k: q.k, own: q.own, pic: q.pic }), text = JSON.stringify(kind === 'scene' ? { wyrdwood: 'scene', v: 1, ...part(l[0]) } : { wyrdwood: 'library', v: 1, at: Date.now(), l: l.map(part) }), name = (n.replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/^[.\s]+|[.\s]+$/g, '') || 'scene') + '.wyrdwood', f = new File([text], name, { type: 'application/json' });
    const down = () => { const a = el('a', { href: URL.createObjectURL(f), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }; down(); if (!navigator.canShare?.({ files: [f] })) return app.toast(`Saved as ${name}`);
    app.sheet('Saved to a file', el('p', { textContent: `Look for ${name} in your downloads. You can also send it somewhere.` }), el('div', { className: 'line' }, btn('Send the file', () => navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') app.toast('This browser cannot send the file. It is in your downloads.'); }), 'btn go'), btn('Download again', down, 'btn')));
  }
  const nameNow = () => cur.n || 'My scene';
  function pick() { const i = el('input', { type: 'file', id: 'scenefile', hidden: true, onchange: () => { if (i.files[0]) read(i.files[0]); i.remove(); } }); document.getElementById('scenefile')?.remove(); document.body.append(i); i.click(); }
  async function read(f) {
    const no = t => app.sheet('This file cannot be opened', el('p', { textContent: t + ' Nothing was changed.' }), btn('Choose another file', pick, 'btn')); if (f.size > MAX) return no('It is far too big to be a Wyrdwood scene.');
    let d, l; try { d = JSON.parse(await f.text()); } catch { return no('It is not a Wyrdwood file, or it is damaged.'); } if (!d || !['scene', 'library'].includes(d.wyrdwood)) return no('It is not a Wyrdwood file.'); if (d.v !== 1) return no('It was made by a newer version of Wyrdwood. Reload this page and try again.');
    try { if (d.wyrdwood === 'library' && (!Array.isArray(d.l) || !d.l.length || d.l.length > 300)) throw 0; l = (d.wyrdwood === 'scene' ? [d] : d.l).map(check); } catch { return no('It is damaged, or made by a newer version of Wyrdwood.'); }
    const add = btn(l.length > 1 || d.wyrdwood === 'library' ? 'Add to my scenes' : 'Only add to my scenes', async () => { try { await keep(...l); } catch { return; } await library(); }, 'btn' + (d.wyrdwood === 'library' ? ' go' : ''));
    if (d.wyrdwood === 'library') return app.sheet('Open these scenes?', el('p', { textContent: `${l.length} ${l.length === 1 ? 'scene' : 'scenes'}. They are added to the ones you have; the board stays as it is.` }), ...l.slice(0, 12).map(q => el('p', { textContent: `${q.n}: ${inside(q.s)}` })), add);
    const q = l[0]; app.sheet('Open this scene?', q.pic ? el('div', { className: 'scene' }, el('img', { src: q.pic, alt: '' })) : null, el('h3', { textContent: q.n }), el('p', { textContent: `Saved ${day(q.at)}. ${inside(q.s)}.` }), el('p', { textContent: 'It replaces the board for everyone. The board you have now is kept in your scenes.' }), bring(), el('p'), el('div', { className: 'line' }, btn('Replace the board', () => put(q, ''), 'btn go'), add, btn('Cancel', () => app.$('sheet').close(), 'btn')));
  }
  app.tools.push({ id: 'scenes', icon: 'scenes', name: 'Scenes', gm: true, about: 'Save boards and switch between them.', open: library });
  app.menu.push(() => app.isGM ? [el('h3', { textContent: 'Scenes' }), el('p', { textContent: 'Keep boards on this device or in a file, and switch between them during play.' }), el('div', { className: 'line' }, btn('My scenes', library, 'btn go'), btn('Save to a file', () => give('scene', [now(nameNow())], nameNow()), 'btn'), btn('Open a file', pick, 'btn'))] : null);
}
