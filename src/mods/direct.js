// Direct: a third way to hold the board, for a game master who is telling a story. It is a layer over Play, so everything on the board works as
// it does there; the dice make room for a remote with the next cue, the heroes, the notes beside the board, and marks where a cue belongs.
import './direct.css';
import { W, F, clamp } from '../world.js';
const NEAR = 3.4;
export default app => {
  const { w, el, btn, I, $, stage, store } = app, svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`, mini = i => w.minis.get(i);
  Object.assign(I, { direct: svg('M3 9.500h18V20H3zM3.200 4.800 20 2l.500 3L3.700 7.800zM5.500 12v5.500h13V12z'), play: svg('M7 3.500 20 12 7 20.500z'), pin: svg('M12 2a7 7 0 0 1 7 7c0 4.500-4.500 8.500-7 13-2.500-4.500-7-8.500-7-13a7 7 0 0 1 7-7zm-1.200 3.500v2.300H8.500v2.400h2.300v2.300h2.400v-2.300h2.300V7.800h-2.300V5.500z'), halt: svg('M5.500 5.500h13v13h-13z'), prev: svg('M15.500 4 17.500 6l-6 6 6 6-2 2-8-8z'), next: svg('M8.500 4l8 8-8 8-2-2 6-6-6-6z'), grow: svg('M12 2.500 17 8h-3.500v8H17l-5 5.500L7 16h3.500V8H7z'), pen: svg('M16.500 3 21 7.500 8.500 20H4v-4.500zM6.500 16.500v1h1l9.800-9.800-1-1z'), whisper: svg('M4 4h16v11h-6l-4.500 5V15H4zm2.500 2.500v6h11v-6z') });
  let on = false, aim = '', browsed = false, spotting = null, open = false, tall = false, hint = '';
  const cues = () => app.cues.list(), at = () => { const l = cues(); return l.find(q => q.i === aim && (browsed || !q.d)) || l.find((q, i) => !q.d && i > l.findLastIndex(c => c.d)) || l.find(q => !q.d); }, name = q => app.inMine(q.n), words = q => q.t ? app.inMine(q.t).replace(/\[[a-z]+\]\s*/g, '') : q.c ? app.inMine(q.c) : '';
  const heroes = () => [...w.minis.values()].filter(m => m.o && m.o !== app.me);

  // Coming and going --------------------------------------------------------------
  const set = v => { v = !!v && app.isGM; if (v && app.mode !== 'play') app.setMode('play'); if (v === on) return; on = v; aim = ''; document.body.classList.toggle('direct', on); if (app.table) store.set('direct.' + app.table.key, on); if (app.playTool) app.pickTool(null); app.draw(); all(); };
  app.direct = set; Object.defineProperty(app, 'directing', { get: () => on });
  app.on('mode', () => { if (!on) return; on = false; document.body.classList.remove('direct'); store.set('direct.' + app.table.key, false); all(); });
  app.on('open', () => { on = false; document.body.classList.remove('direct'); aim = ''; if (app.isGM && store.get('direct.' + app.table.key, false)) set(true); else all(); });
  app.on('top', seg => { // the switch at the top gets a third place
    if (seg.children.length < 3) { seg.classList.add('three'); seg.append(btn(I.direct, () => set(true), '', 'Direct')); }
    seg.classList.toggle('d', on); if (on) { seg.children[0].className = ''; seg.children[0].setAttribute('aria-pressed', false); } const b = seg.children[2]; b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', on);
  });
  app.dock = () => {
    if (!on || !app.isGM) return null; const tool = (id, icon, n) => btn(I[icon] + n, () => app.pickTool(app.playTool === id ? null : id), app.playTool === id ? 'on' : 'off'), sheet = id => app.tools.find(t => t.id === id).open();
    return [btn(I.notes + 'Notes', () => { open = !open; script(); app.drawDock(); }, open ? 'on' : 'off'), btn(I.cues + 'Cues', () => sheet('cues'), 'off'), btn(I.speak + 'Speak', speak, 'off'), btn(I.ask + 'Ask', () => sheet('ask'), 'off'), tool('sounds', 'sounds', 'Sounds'), tool('fog', 'fog', 'Fog'), tool('turns', 'turns', app.tools.find(t => t.id === 'turns').name), tool('tools', 'tools', 'Tools')];
  };

  // The remote ----------------------------------------------------------------------
  const box = el('div', { id: 'remote', hidden: true, role: 'group', 'aria-label': 'Story remote' }); document.body.append(box);
  const DOCKED = new Set(['notes', 'cues', 'ask', 'fog', 'turns', 'sounds']); { const all = app.inTools; app.inTools = t => !t.hid && all(t) && !(on && DOCKED.has(t.id)); } // no tool twice on the screen
  const step = d => { const l = cues(), i = l.indexOf(at()), n = l[i < 0 ? (d < 0 ? l.length - 1 : 0) : i + d]; if (n) { aim = n.i; browsed = true; remote(); script(); } };
  function go(q) {
    browsed = false; const l = cues(), i = l.indexOf(q); aim = l.slice(i + 1).find(c => !c.d)?.i || ''; app.cue(q.i);
  }
  function remote() {
    box.hidden = !on || !app.isGM || app.playTool === 'tools' || app.playTool === 'pin' || !!document.querySelector('#strip .sky'); if (box.hidden) return; const l = cues(), q = at(), i = l.indexOf(q), had = box.contains(document.activeElement) && document.activeElement.dataset.k;
    const main = btn(`${q ? I.play : I.cues}<b></b><small></small>`, () => q ? go(q) : app.cues.edit(), 'play' + (q && !q.d ? '' : ' gone'), q ? `Play ${name(q)}` : 'Write a cue'); main.querySelector('b').textContent = q ? name(q) : app.t(l.length ? 'Every cue was played' : 'No cues yet'); main.querySelector('small').textContent = q ? words(q) : app.t(l.length ? 'Tap to write another' : 'Tap to write the first one');
    let t; main.addEventListener('pointerdown', e => { if (e.button) return; t = setTimeout(() => { app.eatClick(); app.cues.open(); }, 480); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) main.addEventListener(k, () => { clearTimeout(t); });
    const back = btn(I.prev, () => step(-1), '', 'Cue before'), on1 = btn(I.next, () => step(1), '', 'Cue after'), stop = btn(I.halt, quiet, 'halt', 'Stop words and sounds'); back.disabled = !l.length || i === 0; on1.disabled = i < 0 || i >= l.length - 1; [back, main, on1, stop].forEach((b, n) => { b.dataset.k = n; });
    const c = l.find(q => q.i === hint && !q.d && q !== at()), near = c && btn(I.play + '<span></span>', () => go(c), 'near', `Play ${name(c)}`); if (near) near.querySelector('span').textContent = name(c);
    box.replaceChildren(...[near, el('div', { className: 'deck plank' }, back, main, on1, stop)].filter(Boolean)); if (had) box.querySelector(`[data-k="${had}"]`)?.focus({ preventScroll: true }); place();
  }
  const deck = app.deck; app.deck = () => box.hidden ? deck() : Math.min(deck(), box.getBoundingClientRect().top || innerHeight); // whatever sits above the tools now sits above the remote
  const place = () => { clear(); if (box.hidden) return; const b = Math.round(innerHeight - deck() + 7) + 'px'; if (box.style.bottom !== b) box.style.bottom = b; };

  // The round buttons at the side give way when the panels below reach them.
  const clear = () => { const y = on ? app.deck() - 3 : 1e9; for (const e of [$('claude'), eye, plus]) if (e) { const v = e.getBoundingClientRect().bottom > y ? 'hidden' : ''; if (e.style.visibility !== v) e.style.visibility = v; } };

  // Silence, for everybody
  const hush = () => { app.stopTale(); app.sound.cut(); app.sound.duck(false); if (document.getElementById('card')) document.getElementById('veil')?.click(); };
  function quiet() { hush(); app.send({ t: 'hush' }); } app.quiet = quiet; app.msg.hush = (m, from, gm) => { if (gm) hush(); };

  // "Look here": every camera comes to what the GM sees, once. After that everybody looks where they like again.
  //   view = { x, z, y: yaw, e: tilt, d: distance, p: 1 when held upright, l: storey looked into, or -1 }
  const eye = btn(I.eye, () => { app.gather(); app.toast('Everybody sees what you see now.', 2000); }, '', 'Bring everybody to my view'); eye.id = 'gather'; eye.hidden = true; $('floors').after(eye);
  const r2 = v => Math.round(v * 100) / 100, tall1 = () => innerWidth < innerHeight ? 1 : 0; app.myView = () => { const o = stage.orbit; return { x: r2(o.x), z: r2(o.z), y: r2(o.yaw), e: r2(o.tilt), d: r2(o.dist), p: tall1(), l: stage.view.cut ? stage.view.level : -1 }; };
  app.cleanView = m => { const n = app.num; return n(m.x, -8, W + 8) && n(m.z, -8, W + 8) && n(m.y, -1e4, 1e4) && n(m.e, -2, 2) && n(m.d, 1, 90) ? { x: m.x, z: m.z, yaw: m.y, tilt: m.e, dist: clamp(m.d * (m.p === 1 && !tall1() ? 0.66 : m.p !== 1 && tall1() ? 1.5 : 1), 4, 40), l: app.int(m.l, -1, F - 1) ? m.l : -1 } : null; }; // an upright screen needs more distance to show as much
  const plus = btn(I.pin, () => app.playTool === 'pin' ? app.pickTool(null) : app.pinAt(p => app.cues.edit({ i: Math.random().toString(36).slice(2, 9), k: 'tell', ...p })), '', 'New pin'); plus.id = 'newpin'; plus.hidden = true; eye.after(plus);
  // A place for a cue: press on the board, move the pin about if you like, and let go.
  const ghost = el('div', { id: 'pinning', hidden: true, html: `<i>${I.cues}</i>` }); document.body.append(ghost); const under = e => { const h = app.standAt(e.clientX, e.clientY); ghost.hidden = !h; if (h) { const p = stage.project({ x: h.x, z: h.z, y: w.surface(h.x, h.z, h.f).y }, 0.7); ghost.style.transform = `translate(${p.x - 20}px,${p.y - 20}px)`; } return h; };
  app.pinAt = f => { app.pickTool('pin'); spotting = f; };
  app.tools.push({ id: 'pin', icon: 'pin', name: 'Pin', gm: true, hid: true, strip: () => app.row('wide', el('span', { className: 'sum', textContent: 'Tap where the cue belongs' }), btn(I.x, () => app.pickTool(null), '', 'No pin')), down: e => { under(e); }, move: e => { under(e); }, cancel() { ghost.hidden = true; }, off() { ghost.hidden = true; spotting = null; },
    up(e) { const h = under(e), f = spotting; ghost.hidden = true; if (!h) return; const v = app.myView(); for (const k of ['x', 'z']) delete v[k]; app.pickTool(null); f?.({ at: [Math.round(h.x * 10) / 10, Math.round(h.z * 10) / 10], v: { ...v, l: h.b && !h.deck ? h.f : -1 } }); } });
  app.goView = (m, n = 0) => { const v = app.cleanView(m); if (!v) return; if (app.film) { if (n) setTimeout(app.goView, 400, m, n - 1); return; } if (v.l >= 0) app.setLevel(v.l, true); else { stage.setView({ level: 0, cut: false }); app.drawFloors(); } app.flyTo(v); };
  app.gather = () => app.send({ t: 'view', ...app.myView() });
  app.msg.view = (m, from, gm) => { if (gm && !app.isGM) app.goView(m, 30); }; // a title card is not cut short

  // The heroes ------------------------------------------------------------------------
  const party = el('div', { id: 'party', hidden: true, role: 'group', 'aria-label': 'Heroes' }); document.body.append(party); let was = '';
  function heads() {
    const l = on ? heroes() : [], tv = on && app.tvs?.() || 0; party.hidden = !l.length && !tv; document.body.classList.toggle('party', !party.hidden); const sig = JSON.stringify([l.map(m => [m.id, m.n, m.k, m.c, m.hp, m.mx, app.people.has(m.o)]), tv]); if (sig === was) return; was = sig;
    party.replaceChildren(...l.map(m => { const here = app.people.has(m.o), k = m.hp / m.mx, b = btn(`<span class="token" style="--c:${m.c}"><img alt="" draggable="false" src="${app.thumb(m.k)}"></span><u><s style="width:${k * 100}%;background:${k > 0.5 ? '#4cc27c' : k > 0.25 ? '#f0b23c' : '#ef5350'}"></s></u><i class="dot ${here ? 'up' : 'down'}"></i>`, () => { const q = mini(m.id); if (!q) return; app.select(q.id); app.lookAt(q); }, (m.hp ? '' : 'dead') + (here ? '' : ' away'), `${m.n}, ${m.hp}/${m.mx}`);
      let t; b.addEventListener('pointerdown', e => { if (!e.button) t = setTimeout(() => { app.eatClick(); if (mini(m.id)) app.hpSheet([mini(m.id)]); }, 480); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, () => clearTimeout(t)); b.addEventListener('contextmenu', e => e.preventDefault()); return b; }), ...(tv ? [btn(I.tv, app.tvSheet, 'tvs', 'On a TV')] : []));
  }
  app.hero.push(m => { if (!on || !m.o || m.o === app.me) return null; const b = btn(I.whisper + '<span>Whisper</span>', () => whisper(m), '', 'Write to this player alone'); b.dataset.more = 1; return b; });
  function whisper(m) { const a = el('textarea', { id: 'wh', className: 'note', maxLength: 600, placeholder: 'What only this player learns' }); app.sheet('Whisper to ' + m.n, el('p', { textContent: 'Arrives as a letter on this player\'s device. Nobody else sees it.' }), el('label', { htmlFor: 'wh', textContent: 'Message' }), a, el('p'), btn('Send', () => { const t = a.value.trim(); if (!t) return a.focus(); if (!app.people.has(m.o)) return app.toast('This player is not connected right now.'); app.tell({ k: 'note', t, to: [m.o] }); $('sheet').close(); app.toast('Sent.'); }, 'btn go')); }
  function speak() { // the one that is picked, or a choice of those nearby
    const m = mini(app.selected); if (m && !m.o) return app.castSheet(m); const o = stage.orbit, l = [...w.minis.values()].filter(q => !q.o && q.hp > 0).sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z));
    app.sheet('Who speaks?', el('div', { className: 'give wrap' }, ...l.map(q => { const b = btn(`<span class="token" style="--c:${q.c}"><img alt="" draggable="false" src="${app.thumb(q.k)}"></span><b></b>`, () => app.castSheet(q), 'on', q.n); b.querySelector('b').textContent = app.t(q.n); return b; })), el('div', { className: 'line' }, btn('The narrator', () => app.storyBook(), 'btn')));
  }

  // The notes, beside the board -----------------------------------------------------------
  const drawer = el('section', { id: 'script', hidden: true, 'aria-label': 'Notes' }); document.body.append(drawer); let read = '';
  app.closeScript = () => { open = false; script(); app.drawDock(); };
  const parts = s => s.split(/\n\s*\n|\n(?=\d+\. )/).map(p => p.trim()).filter(Boolean);
  function script() {
    drawer.hidden = !on || !open; if (drawer.hidden) { read = ''; return; } drawer.classList.toggle('tall', tall); const q = at() || cues().at(-1), m = mini(app.selected), own = m && app.notes.get(m.id), all = app.notes.get(), z = q?.z, key = JSON.stringify([all, z, own, m?.n]); if (key === read) return; const kept = drawer.querySelector('.text')?.scrollTop, moved = JSON.parse(read || '[]')[1] !== z || !read; read = key;
    const text = el('div', { className: 'text', tabIndex: 0 }), add = (s, c = '') => { const p = el('p', { className: c }); p.textContent = s; text.append(p); return p; }; let now = null; if (own) add(`${app.t(m.n)}: ${own}`, 'now'); for (const p of parts(all)) { const e = add(p, z && p.startsWith(z + '. ') ? 'now' : ''); if (e.className) now = e; } if (!all && !own) add(app.t('Nothing written yet. Tap the pen.'));
    drawer.replaceChildren(el('header', {}, el('b', { textContent: 'Notes' }), btn(I.pen, () => app.tools.find(t => t.id === 'notes').book(), '', 'Write notes'), btn(I.grow, () => { tall = !tall; drawer.classList.toggle('tall', tall); }, '', 'Taller or shorter'), btn(I.x, app.closeScript, '', 'Close notes')), text); text.scrollTop = own ? 0 : moved && now ? now.offsetTop - text.offsetTop - 6 : kept || 0;
  }

  // Marks where a cue belongs, and a word when a hero comes near --------------------------------
  const pins = el('div', { id: 'pins', hidden: true }); $('labels').after(pins); const marks = new Map(), spot = q => { const p = q.at ?? q.m; if (Array.isArray(p)) return { x: p[0], z: p[1], y: w.surface(p[0], p[1], 0).y, h: 0.7, k: p.join() }; const m = p && mini(p), e = m && stage.minis.get(m.id); return e ? { x: e.root.position.x, z: e.root.position.z, y: e.root.position.y, h: 0.1, off: 26, k: m.id } : null; };
  function mark() {
    pins.hidden = !on; if (!on) return; const used = new Set(), aimed = at(); for (const q of cues()) { if (q.d) continue; const s = spot(q); if (!s || used.has(s.k)) continue; used.add(s.k); let b = marks.get(s.k); if (!b) { b = btn(`<i>${I.cues}</i>`, () => { const c = cues().find(c => c.i === b.cue); if (c) go(c); }, '', 'Cue'); { let t; const n = b; n.addEventListener('pointerdown', e => { if (!e.button) t = setTimeout(() => { app.eatClick(); const c = cues().find(c => c.i === n.cue); if (c) app.cues.edit(c); }, 480); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) n.addEventListener(k, () => clearTimeout(t)); n.addEventListener('contextmenu', e => e.preventDefault()); } marks.set(s.k, b); pins.append(b); } if (b.cue !== q.i) { b.cue = q.i; b.setAttribute('aria-label', name(q)); } b.classList.toggle('aimed', aimed === q); const p = stage.project(s, s.h); b.hidden = p.y < 60 || p.y > app.deck() - 12; const t = `translate(${(p.x - 20 + (s.off || 0)).toFixed(1)}px,${(p.y - 20).toFixed(1)}px)`; if (b.at !== t) b.style.transform = b.at = t; }
    for (const [k, b] of marks) if (!used.has(k)) { b.remove(); marks.delete(k); }
  }
  function look() { const h = heroes().filter(m => m.hp > 0); let best = '', d = NEAR; for (const q of cues()) { if (q.d) continue; const s = spot(q); if (s) for (const m of h) { const n = Math.hypot(m.x - s.x, m.z - s.z); if (n < d) { d = n; best = q.i; } } } if (best !== hint) { hint = best; remote(); } }

  const all = () => { eye.hidden = plus.hidden = !on; plus.className = app.playTool === 'pin' ? 'on' : ''; remote(); heads(); script(); mark(); }; let last = 0;
  app.on('frame', () => { if (!on) return; place(); mark(); const t = performance.now(); if (t - last > 400) { last = t; look(); } });
  for (const k of ['strip', 'scene', 'cues', 'people']) app.on(k, () => { if (on) all(); }); setInterval(() => { if (on) heads(); }, 1000); $('sheet').addEventListener('close', () => { if (on) all(); });
};
