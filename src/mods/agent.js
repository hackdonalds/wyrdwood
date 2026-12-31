// The table's side of an AI agent, such as the Claude app on a phone: the code that lets it in, what it does while it is here, and a way to take that back.
// The agent talks to the server (server/mcp.js); the server asks this tab, the game master's, and the tools in agent/tools.js do the work.
import './agent.css';
import { SPEC } from '../agent/spec.js';
import { tools } from '../agent/tools.js';
import { W } from '../world.js';
const LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789', show = c => c.slice(0, 4) + '-' + c.slice(4); // none that look alike
const newCode = () => { let s = ''; while (s.length < 8) for (const v of crypto.getRandomValues(new Uint8Array(16))) if (v < 240 && s.length < 8) s += LETTERS[v % 30]; return s; };

export default function agent(app) {
  const { w, el, btn, store, I, t, $, stage } = app;
  I.claude = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 1.500l2.300 6.900 7.200 2.100-7.200 2.300L12 19.700l-2.300-6.900-7.200-2.300 7.200-2.100zM19 15.500l1 2.700 2.700.900-2.700 1L19 22.800l-1-2.700-2.700-1 2.700-.900z"/></svg>';
  /** The players who are here, by a name that is only theirs. */
  app.guests = () => { const n = new Map(); return [...app.people].filter(([k, p]) => k !== app.me && !p.tv).map(([id, p]) => { const c = (n.get(p.n) || 0) + 1; n.set(p.n, c); return { id, n: c > 1 ? `${p.n} ${c}` : p.n }; }); };
  app.msg.gaze = (m, from, gm) => { if (gm) app.gaze(m); }; app.gaze = q => { const m = w.minis.get(q.m); if (m) app.lookAt(m); else if (app.num(q.x, 0, W) && app.num(q.z, 0, W)) app.lookAt({ id: '', x: q.x, z: q.z, f: 0 }); };
  app.noise = n => stage.snd(n, { v: 0.7 });

  // What happened, for recaps ---------------------------------------------------------
  let past = []; const log = s => { past.push([Date.now(), s]); past = past.slice(-160); }; const keepPast = () => app.table && store.set('past.' + app.table.key, past); setInterval(() => app.isGM && past.length && keepPast(), 20000); app.on('open', () => { const d = store.get('past.' + app.table.key, []); past = Array.isArray(d) ? d.filter(q => Array.isArray(q) && typeof q[1] === 'string') : []; board = null; }); // it belongs to the table, not to one scene
  app.history = () => past.map(([, s]) => s).join('\n').slice(-9000) || 'Nothing yet.'; app.on('rolled', (who, sum, what) => app.isGM && log(`${who === 'You' ? 'GM' : who} rolled ${sum} (${what})`)); app.on('tale', (e, live) => live && app.isGM && log(`${e.k === 'tell' ? 'Narrator' : e.k === 'note' ? 'Handout' : e.who}: ${(e.t[app.lang] || Object.values(e.t)[0]).slice(0, 240)}`)); let hps = new Map(), hpT = 0, board = null;
  app.on('frame', () => { if (!app.isGM || Date.now() - hpT < 700) return; hpT = Date.now(); if (board !== w.bd) { const first = board === null; board = w.bd; hps = new Map([...w.minis.values()].map(m => [m.id, m.hp])); if (!first) { log('A new scene began.'); app.endCheck?.(true); } return; } for (const m of w.minis.values()) { const o = hps.get(m.id); if (o !== undefined && o !== m.hp) log(`${m.n}: ${o} to ${m.hp} hit points${m.hp ? '' : ', down'}`); hps.set(m.id, m.hp); } });
  app.on('checks', o => { const line = [...o.got.map(([n, v, d]) => `${n}: ${v}${d === 20 ? ' (20!)' : d === 1 ? ' (1!)' : ''}${o.target === null ? '' : v >= o.target ? ' ✓' : ' ✗'}`), ...[...o.left.keys()].map(i => `${w.minis.get(i)?.n || '?'}: –`)].join(', '), what = app.t(app.inMine(o.what)); app.toast(`${what}: ${line}`, 7000); log(`Check, ${what}: ${line}`); });

  // Taking back what the agent did ------------------------------------------------------
  const still = () => ({ o: new Map(w.o), m: new Map([...w.minis].map(([k, m]) => [k, { ...m }])), g: w.fog.slice(), e: { ...w.env }, x: new Map(w.fx), s: new Map([...w.sw].map(([k, v]) => [k, v[0]])), c: new Map(app.cast), n: new Map([...w.minis.keys()].map(k => [k, app.notes.get(k)]).filter(q => q[1])) });
  const track = async (f, r0) => { // notes in r0.did what the call changed
    const a = still(), bd = w.bd; let r, bad = null; try { r = await f(); } catch (e) { bad = e; } const b = still(), d = { bd, o: [], m: [], x: [], s: [], g: null, e: null }; for (const [k, v] of b.s) if (a.s.get(k) !== v) d.s.push([k, v]);
    for (const k of new Set([...a.o.keys(), ...b.o.keys()])) if (a.o.get(k) !== b.o.get(k)) d.o.push([k, a.o.get(k), b.o.get(k)]); const same = (p, q) => p && q && ['n', 'c', 'x', 'z', 'f', 'hp', 'mx', 'k', 'b', 'o', 'a'].every(k => p[k] === q[k]) && String(p.cd || '') === String(q.cd || ''); for (const k of new Set([...a.m.keys(), ...b.m.keys()])) if (!same(a.m.get(k), b.m.get(k))) d.m.push([k, a.m.get(k), b.m.get(k), a.c.get(k), a.n.get(k)]);
    for (const k of new Set([...a.x.keys(), ...b.x.keys()])) if (a.x.get(k) !== b.x.get(k)) d.x.push([k, a.x.get(k), b.x.get(k)]); if (a.g.some((v, i) => v !== b.g[i])) d.g = [a.g, b.g]; if (['h', 'wx', 's', 'm', 'run'].some(k => a.e[k] !== b.e[k])) d.e = a.e;
    if (d.o.length || d.m.length || d.x.length || d.s.length || d.g || d.e) r0.did.push(d); if (bad) throw bad; return r;
  };
  function takeBack(r) { // only what the agent changed; what people did since stays
    let any = false; for (const d of r.did.splice(0).reverse()) { if (d.bd !== w.bd) continue; any = true; for (const [k, a, b] of d.o) if (w.o.get(k) === b) a ? w.o.set(k, a) : w.o.delete(k); if (d.o.length) w.stale = true; if (d.g) d.g[1].forEach((v, i) => { if (d.g[0][i] !== v && w.fog[i] === v) w.fog[i] = d.g[0][i]; });
      const now = Date.now(); for (const [k, a, b, c, n] of d.m) { const m = w.minis.get(k); if (!a) { w.minis.delete(k); continue; } if (!m) { if (b) continue; w.minis.set(k, { ...a, t: now }); if (c) app.setCast(k, c); if (n) app.notes.set(n, k); continue; } for (const f of ['n', 'c', 'x', 'z', 'f', 'hp', 'mx', 'b', 'o', 'a', 'cd']) if (b && String(a[f] ?? '') !== String(b[f] ?? '') && String(m[f] ?? '') === String(b[f] ?? '')) m[f] = a[f]; m.t = Math.max(now, m.t + 1); m.bt = Math.max(now, (m.bt || 0) + 1); m.ot = Math.max(now, (m.ot || 0) + 1); m.ct = Math.max(now, (m.ct || 0) + 1); }
      if (d.x.length) { app.delFx(d.x.filter(([k, a, b]) => !a && w.fx.get(k) === b).map(q => q[0])); for (const [k, a] of d.x) if (a) app.putFx({ ...a, id: k + 'u' }); } for (const [k, v] of d.s) if (w.sw.get(k)?.[0] === v) app.toggle({ id: k, k: k.includes(':') ? 'door' : 'light' }); if (d.e) app.setSky({ h: d.e.h, wx: d.e.wx, s: d.e.s, m: d.e.m, run: d.e.run }); }
    if (any) { app.relayNow(); stage.rebuild(); stage.syncMinis(); app.sceneChanged(); app.drawStrip(); } return any;
  }
  app.agentUndo = () => { const r = runs.findLast(r => r.did.length); return !!r && takeBack(r); };

  // Letting it in ------------------------------------------------------------------------
  let runs = [], now = null, flash = 0, line = Promise.resolve(), shown = null; const key = () => 'agent.' + app.table.key;
  app.agentCode = () => store.get(key(), null); const setCode = c => { store.set(key(), c); app.net?.say({ code: c }); draw(); }; app.agentTaken = () => setCode(newCode()); // somebody else happens to have this one
  /** One call of the agent. One after the other, in the order they came. */
  app.agentCall = q => { line = line.then(async () => app.net?.say({ done: q.call, ...await run(q.name, q.args) })); };
  async function run(name, args) {
    const f = Object.hasOwn(SPEC, name) && tools(app)[name], r = { say: f ? SPEC[name].say(args) : 'Working', at: Date.now(), did: [], ok: true }; now = r; draw(); let content;
    try {
      if (!f) throw new Error('There is no such tool.'); if (!w.v) throw new Error('The board has not arrived at this device yet.'); const out = await (SPEC[name].reads || ['new_map', 'scenes', 'undo'].includes(name) ? f(args) : track(() => f(args), r)); content = out?.image ? { type: 'image', data: out.image, mimeType: 'image/jpeg' } : { type: 'text', text: out };
    } catch (e) { console.warn('tool', name, e); r.ok = false; content = { type: 'text', text: 'That did not work: ' + e.message }; }
    now = null; runs = [...runs, r].slice(-20); flash = Date.now() + 5000; setTimeout(draw, 5100); draw(); return { content: [content], isError: !r.ok };
  }

  // The badge: always there once Claude is let in, so it is plain whether it can reach this table -------
  const badge = el('button', { id: 'claude', type: 'button', hidden: true, onclick: () => open() }); document.body.append(badge);
  const state = () => !app.net?.up ? 'No connection' : now ? now.say : Date.now() < flash ? runs.at(-1).ok ? runs.at(-1).say : 'That did not work' : 'Ready';
  function draw() {
    if (!app.table) return; badge.hidden = !app.isGM || !app.agentCode() || !!app.act?.moved; if (!badge.hidden) { const s = state(), c = !app.net?.up ? 'off' : now ? 'on' : Date.now() < flash ? runs.at(-1).ok ? 'ok' : 'bad' : '', text = c && c !== 'ok' || c === 'ok' ? s : ''; if (badge.dataset.k !== c + s) { badge.dataset.k = c + s; badge.className = c + (text ? ' wide' : ''); badge.replaceChildren(...(text ? [el('span', { textContent: text })] : []), el('i', { html: I.claude })); badge.setAttribute('aria-label', 'Claude: ' + t(s)); } }
    if (shown?.isConnected) fill();
  }
  const ago = at => { const m = Math.floor((Date.now() - at) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} minutes ago` : new Date(at).toLocaleTimeString(app.lang, { hour: '2-digit', minute: '2-digit' }); };
  const copy = (b, s) => navigator.clipboard.writeText(s).then(() => { b.textContent = t('Copied'); setTimeout(() => { b.textContent = t('Copy'); }, 1500); }, () => {}), box = (s, cls) => { const p = el('p', { className: cls }); p.textContent = s; return p; };
  function fill() {
    const code = app.agentCode(), last = runs.at(-1); shown.status.textContent = t(!app.net?.up ? 'No connection to the server. Trying again…' : last ? `Claude was here ${ago(last.at)}.` : 'Ready. Claude has not been here yet.'); shown.code.textContent = code ? show(code) : '';
    shown.list.replaceChildren(...runs.slice(-5).reverse().map(r => { const p = el('p', { className: r.ok ? '' : 'no' }, el('span', { textContent: r.say }), el('small', { textContent: r.back ? 'Taken back' : ago(r.at) })); return p; })); shown.undo.hidden = !runs.some(r => r.did.length);
  }
  function open() {
    if (!app.agentCode()) return app.sheet('Claude', el('p', { textContent: 'Be the game master from the Claude app on your phone: say what should happen, and it happens on this board. The game stays open on this device.' }), ...app.nameField(), el('p', { textContent: 'Claude sees everything at this table, your secret notes too, and can change all of it.' }), btn('Let Claude in', () => { if (!app.net) app.goLive(); setCode(newCode()); open(); }, 'btn go'));
    if (!app.net) app.goLive(); const url = new URL('./mcp', location.href); url.hash = url.search = ''; const c1 = btn('Copy', () => copy(c1, t(`Join my Wyrdwood table with the code ${show(app.agentCode())}`)), 'btn go'), c2 = btn('Copy', () => copy(c2, url.href), 'btn');
    shown = el('div', { className: 'claude' }); Object.assign(shown, { status: el('p', { role: 'status' }), code: el('b', { className: 'code' }), list: el('div', { className: 'did' }), undo: btn(I.undo + 'Undo the last one', () => { app.agentUndo(); draw(); }, 'back') });
    shown.append(shown.status, el('p', { textContent: 'Tell Claude this code. It opens this table and no other.' }), el('div', { className: 'line' }, shown.code, c1), ...app.nameField(), shown.list, shown.undo,
      el('details', { open: !runs.length && !store.get('agentadded', false), ontoggle: e => { if (!e.target.open) store.set('agentadded', true); } }, el('summary', { textContent: 'The first time: add Wyrdwood to Claude' }), el('p', { textContent: 'On claude.ai, open Settings, then Connectors, and add a custom connector with this address. It asks for nothing else, and works in the app on your phone too.' }), el('div', { className: 'line' }, box(url.href, 'adr'), c2)),
      el('p', { textContent: 'Whoever has the code is game master here. Keep this page on the screen, as a device stops games in the background.' }), el('div', { className: 'line' }, btn('New code', () => { setCode(newCode()); app.toast('The old code no longer works.'); }, 'btn'), btn('Turn off', () => { setCode(null); $('sheet').close(); app.toast('Claude can no longer reach this table.'); }, 'btn')));
    app.sheet('Claude', shown); fill();
  }
  app.claudeSheet = open; app.menu.push(() => app.isGM ? [el('h3', { textContent: 'Claude' }), el('p', { textContent: 'Be the game master from the Claude app on your phone.' }), btn(app.agentCode() ? 'Code and settings' : 'Let Claude in', open, 'btn')] : null);
  for (const e of ['net', 'mode']) app.on(e, draw); app.on('open', () => { runs = []; now = null; flash = 0; draw(); }); app.on('frame', () => { if (!!app.act?.moved !== badge.hidden) draw(); });
}
