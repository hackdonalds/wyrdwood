// The table's side of an AI agent, such as the Claude app on a phone: the code that lets it in, a badge that shows what it does, and what it needs a screen for.
// The server does the work (server/board.js), also when this page is closed. It only comes here for pictures, models and saved scenes.
import './agent.css';
import { W, clamp } from '../world.js';
const LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789', show = c => c.slice(0, 4) + '-' + c.slice(4); // none that look alike
const newCode = () => { let s = ''; while (s.length < 8) for (const v of crypto.getRandomValues(new Uint8Array(16))) if (v < 240 && s.length < 8) s += LETTERS[v % 30]; return s; };

export default function agent(app) {
  const { w, el, btn, store, I, t, $, stage } = app;
  I.claude = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 1.500l2.300 6.900 7.200 2.100-7.200 2.300L12 19.700l-2.300-6.900-7.200-2.300 7.200-2.100zM19 15.500l1 2.700 2.700.900-2.700 1L19 22.800l-1-2.700-2.700-1 2.700-.900z"/></svg>';
  app.msg.gaze = (m, from, gm) => { if (gm) app.gaze(m); }; app.gaze = q => { const m = w.minis.get(q.m); if (m) app.lookAt(m); else if (app.num(q.x, 0, W) && app.num(q.z, 0, W)) app.lookAt({ id: '', x: q.x, z: q.z, f: 0 }); };
  app.noise = n => stage.snd(n, { v: 0.7 });

  // What only this device can do -----------------------------------------------------------
  const num = Number.isFinite, view = (a, o) => { if (num(a.x)) o.x = clamp(a.x, 0, W); if (num(a.z)) o.z = clamp(a.z, 0, W); if (num(a.turn)) o.yaw = a.turn * Math.PI / 180; if (num(a.distance)) o.dist = clamp(a.distance, 4.5, 58); if (num(a.tilt)) o.tilt = clamp(a.tilt, -0.3, 0.5); return o; }, named = async n => (await app.scenes.list()).find(q => q.n === n) || (() => { throw new Error('This scene is not there any more.'); })();
  const DO = {
    screenshot(a) {
      const o = stage.orbit, was = { ...o }, v = stage.r.domElement, c = document.createElement('canvas'), k = Math.min(1, 1024 / Math.max(v.width, v.height)); c.width = Math.max(1, Math.round(v.width * k)); c.height = Math.max(1, Math.round(v.height * k));
      try { if (a.whole) Object.assign(o, { x: W / 2, z: W / 2, yaw: 0.5, tilt: 0.1, dist: v.width < v.height ? 58 : 34 }); view(a, o); stage.moveCam(); stage.dirty = true; stage.frame(performance.now()); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); } finally { Object.assign(o, was); stage.moveCam(); stage.dirty = true; }
      let d = ''; for (const q of [0.82, 0.7, 0.55, 0.4, 0.25]) { d = c.toDataURL('image/jpeg', q).split(',')[1]; if (d.length < 125000) break; } return d; // Claude takes results of about 150,000 characters
    },
    camera(a) { if (num(a.inside)) app.setLevel(Math.max(0, Math.round(a.inside)), a.inside >= 0); app.flyTo(view(a, { ...stage.orbit })); }, gather: () => app.gather(), film: () => app.cinema(), tv: a => app.tvSet(a),
    async make(a) { return app.minis.make(a.parts ? await (await import('../sculpt.js')).sculpt(a.parts) : new Blob([Uint8Array.from(atob(a.file), c => c.charCodeAt(0))]), a.name, a.shape); },
    scenes: async () => (await app.scenes.list()).map(q => q.n), save: a => app.scenes.save(a.name), unsave: async a => app.scenes.del(await named(a.name)), async scene(a) { const q = await named(a.name); if (q.own) await app.minis.load(q.own); return { n: q.n, s: q.s, k: q.k }; },
  };

  // What the server says about the agent ----------------------------------------------------
  let runs = [], now = '', flash = 0, shown = null; const key = () => 'agent.' + app.table.key;
  /** The code this table has, as far as this device knows. */
  app.agentCode = () => store.get(key(), null); const setCode = c => { store.set(key(), c); app.net?.say({ code: c }); draw(); };
  app.fromAgent = async q => {
    if ('code' in q) store.set(key(), q.code); if (q.runs) runs = q.runs; if (q.now) now = q.now; if (q.done) { now = ''; runs = [...runs, q.done].slice(-20); flash = Date.now() + 5000; setTimeout(draw, 5100); } draw();
    if (q.kept?.length) { await app.scenes.shelve(q.kept); app.net?.say({ took: 1 }); }
    if (q.call) { let r; try { if (!Object.hasOwn(DO, q.what)) throw new Error('This device cannot do that.'); r = { value: await DO[q.what](q.args || {}) }; } catch (e) { console.warn('agent', q.what, e); r = { error: e.message || 'It did not work.' }; } app.net?.say({ done: q.call, ...r }); }
  };

  // The badge: always there once Claude is let in, so it is plain whether it can reach this table -------
  const badge = el('button', { id: 'claude', type: 'button', hidden: true, onclick: () => open() }); document.body.append(badge);
  const state = () => !app.net?.up ? 'No connection' : now ? now : Date.now() < flash && runs.length ? runs.at(-1).ok ? runs.at(-1).say : 'That did not work' : 'Ready';
  function draw() {
    if (!app.table) return; badge.hidden = !app.isGM || !app.agentCode() || !!app.act?.moved; if (!badge.hidden) { const s = state(), c = !app.net?.up ? 'off' : now ? 'on' : Date.now() < flash && runs.length ? runs.at(-1).ok ? 'ok' : 'bad' : '', text = c && c !== 'ok' || c === 'ok' ? s : ''; if (badge.dataset.k !== c + s) { badge.dataset.k = c + s; badge.className = c + (text ? ' wide' : ''); badge.replaceChildren(...(text ? [el('span', { textContent: text })] : []), el('i', { html: I.claude })); badge.setAttribute('aria-label', 'Claude: ' + t(s)); } }
    if (shown?.isConnected) fill();
  }
  const ago = at => { const m = Math.floor((Date.now() - at) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} minutes ago` : new Date(at).toLocaleTimeString(app.lang, { hour: '2-digit', minute: '2-digit' }); };
  const copy = (b, s) => navigator.clipboard.writeText(s).then(() => { b.textContent = t('Copied'); setTimeout(() => { b.textContent = t('Copy'); }, 1500); }, () => {}), box = (s, cls) => { const p = el('p', { className: cls }); p.textContent = s; return p; };
  function fill() {
    const code = app.agentCode(), last = runs.at(-1); shown.status.textContent = t(!app.net?.up ? 'No connection to the server. Trying again…' : last ? `Claude was here ${ago(last.at)}.` : 'Ready. Claude has not been here yet.'); shown.code.textContent = code ? show(code) : '';
    shown.list.replaceChildren(...runs.slice(-5).reverse().map(r => { const p = el('p', { className: r.ok ? '' : 'no' }, el('span', { textContent: r.say }), el('small', { textContent: r.back ? 'Taken back' : ago(r.at) })); return p; })); shown.undo.hidden = !runs.some(r => r.can);
  }
  function open() {
    if (!app.agentCode()) return app.sheet('Claude', el('p', { textContent: 'Be the game master from the Claude app on your phone: say what should happen, and it happens on this board. You can close the game meanwhile.' }), ...app.nameField(), el('p', { textContent: 'Claude sees everything at this table, your secret notes too, and can change all of it.' }), btn('Let Claude in', () => { if (!app.net) app.goLive(); setCode(newCode()); open(); }, 'btn go'));
    if (!app.net) app.goLive(); const url = new URL('./mcp', location.href); url.hash = url.search = ''; const c1 = btn('Copy', () => copy(c1, t(`Join my Wyrdwood table with the code ${show(app.agentCode())}`)), 'btn go'), c2 = btn('Copy', () => copy(c2, url.href), 'btn');
    shown = el('div', { className: 'claude' }); Object.assign(shown, { status: el('p', { role: 'status' }), code: el('b', { className: 'code' }), list: el('div', { className: 'did' }), undo: btn(I.undo + 'Undo the last one', () => app.net?.say({ undo: 1 }), 'back') });
    shown.append(shown.status, el('p', { textContent: 'Tell Claude this code. It opens this table and no other.' }), el('div', { className: 'line' }, shown.code, c1), ...app.nameField(), shown.list, shown.undo,
      el('details', { open: !runs.length && !store.get('agentadded', false), ontoggle: e => { if (!e.target.open) store.set('agentadded', true); } }, el('summary', { textContent: 'The first time: add Wyrdwood to Claude' }), el('p', { textContent: 'On claude.ai, open Settings, then Connectors, and add a custom connector with this address. It asks for nothing else, and works in the app on your phone too.' }), el('div', { className: 'line' }, box(url.href, 'adr'), c2)),
      el('p', { textContent: 'Whoever has the code is game master here. You can close the game: Claude goes on without it, and you see what it did when you come back. The table is kept until nobody used it for half a day. Pictures of the board, new models and saved scenes need the game open here.' }), el('div', { className: 'line' }, btn('New code', () => { setCode(newCode()); app.toast('The old code no longer works.'); }, 'btn'), btn('Turn off', () => { setCode(null); $('sheet').close(); app.toast('Claude can no longer reach this table.'); }, 'btn')));
    app.sheet('Claude', shown); fill();
  }
  app.claudeSheet = open; app.menu.push(() => app.isGM ? [el('h3', { textContent: 'Claude' }), el('p', { textContent: 'Be the game master from the Claude app on your phone.' }), btn(app.agentCode() ? 'Code and settings' : 'Let Claude in', open, 'btn')] : null);
  for (const e of ['net', 'mode']) app.on(e, draw); app.on('open', () => { runs = []; now = ''; flash = 0; draw(); }); app.on('frame', () => { if (!!app.act?.moved !== badge.hidden) draw(); });
}
