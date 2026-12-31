// The Claude app as game master: this tab connects to the connector in mcp/ and does what Claude asks for, with the tools in ai/claude.js.
// Kept on this device: { url, secret, full }. The secret is this browser's own; the connector only knows Claude by keys that a code from here gave out.
// Whatever table is open here with the rights of the game master is the one Claude plays at.
import './claude.css';
import { GUIDE, claudeTools, listed } from '../ai/claude.js';

export default function claude(app) {
  if (app.tv) return; const { el, btn, store, sheet, toast, $, t } = app, p = s => el('p', { textContent: s });
  let link = store.get('claude', null), ws = null, up = false, linked = false, code = null, wait = 1000, again = 0, beat = 0, sent = '', line = Promise.resolve(), shown = null, moved = false, asks = null;
  if (!link || typeof link.url !== 'string' || !/^[0-9a-f]{64}$/.test(link.secret)) link = null;
  const keep = () => store.set('claude', link), draw = () => { if (shown?.isConnected) shown.replaceChildren(...inside()); };

  async function bring(u) {
    let r; try { r = await fetch(link.url + '/fetch', { method: 'POST', headers: { Authorization: 'Bearer ' + link.secret, 'Content-Type': 'application/json' }, body: JSON.stringify({ url: u }) }); } catch { throw new Error('The file could not be fetched.'); }
    if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || 'The file could not be fetched.'); return r.blob();
  }
  const say = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  function tell() { if (!up || !app.isGM) return; const s = JSON.stringify({ t: 'tools', tools: listed(claudeTools(app, bring)), guide: GUIDE }); if (s !== sent) { sent = s; ws.send(s); } } // the languages of the table are part of the list

  function connect() {
    clearTimeout(again); clearInterval(beat); if (!link || moved) return; let s; try { s = new WebSocket(link.url.replace(/^http/, 'ws') + '/game', ['wyrdwood', link.secret]); } catch { return; } ws = s; let heard = Date.now();
    s.onopen = () => { if (ws !== s) return s.close(); up = true; wait = 1000; sent = ''; heard = Date.now(); tell(); if (shown?.isConnected) say({ t: 'code' }); beat = setInterval(() => { if (Date.now() - heard > 70000) s.close(); else say2('ping'); }, 25000); draw(); };
    const say2 = m => s.readyState === 1 && s.send(m);
    s.onclose = e => { if (ws !== s) return; clearInterval(beat); up = false; ws = null; code = null; if (e.code === 4001) { moved = true; toast('Claude now plays in the tab you opened last.', 5000); } else if (link) { again = setTimeout(connect, wait); wait = Math.min(30000, wait * 2); } draw(); };
    s.onmessage = e => {
      heard = Date.now(); if (e.data === 'pong' || ws !== s) return; let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'state') { linked = !!m.linked; if (m.fresh) { code = null; toast('Claude is connected.', 5000); } draw(); }
      if (m.t === 'code') { code = String(m.code).slice(0, 12); setTimeout(() => { if (code === m.code && shown?.isConnected) say({ t: 'code' }); }, Math.max(60000, m.ms - 30000)); draw(); }
      if (m.t === 'call') line = line.then(async () => { const r = await run(m.name, m.args); if (s.readyState === 1) s.send(JSON.stringify({ t: 'done', id: m.id, ...r })); }); // one after the other, in the order they came
    };
  }
  async function run(name, args) {
    try {
      if (!app.isGM) throw new Error('The table that is open on this device belongs to another game master. Ask for the own table to be opened.');
      const f = claudeTools(app, bring).find(q => q.name === name); if (!f) throw new Error('There is no such tool.');
      const { out, asks: q } = await app.outside(f, args && typeof args === 'object' ? args : {}); if (out?.image) return { content: [{ type: 'image', data: out.image, mimeType: 'image/jpeg' }] };
      let s = typeof out === 'string' ? out : out?.text || 'done'; if (q) { if (link.full) { await q.go(); s = 'Done at once, as full control is on.'; } else { permit(q); s = 'The game master is asked on the screen of the game, and it happens when they agree. They can turn on full control there under Claude app.'; } }
      return { content: [{ type: 'text', text: app.mask(s) }] };
    } catch (e) { return { content: [{ type: 'text', text: app.mask('That did not work: ' + (e?.message || e)) }], isError: true }; }
  }
  function permit(q) {
    asks = q; const n = el('p'); n.textContent = t(q.ask); sheet('Claude asks', n, q.map ? p('Put this map on the table? The board you have now is kept in your scenes.') : null, el('div', { className: 'line' }, btn(q.yes, async () => { if (asks !== q) return; asks = null; $('sheet').close(); try { await q.go(); } catch (e) { toast(e.message); } }, 'btn go'), btn('Not now', () => { asks = null; $('sheet').close(); }, 'btn')));
  }

  // Connecting ------------------------------------------------------------------
  function inside() {
    if (!link) {
      const u = el('input', { id: 'clurl', inputMode: 'url', autocomplete: 'off', spellcheck: false, autocapitalize: 'off', placeholder: 'https://…', value: store.get('claudeurl', '') }), out = el('p', { className: 'msg', role: 'status' });
      return [p('Be the game master from the Claude app on your phone: tell it what should happen, and it happens on this board. Leave the game open on this device.'), el('label', { htmlFor: 'clurl', textContent: 'Address of your connector' }), u, out, el('div', { className: 'line' }, btn('Connect', () => {
        let q; try { q = new URL(/^\w+:\/\//.test(u.value.trim()) ? u.value.trim() : 'https://' + u.value.trim()); if (q.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(q.hostname)) throw 0; } catch { out.textContent = t('That is not a web address. It starts with https://'); return; }
        link = { url: q.origin, secret: [...crypto.getRandomValues(new Uint8Array(32))].map(v => v.toString(16).padStart(2, '0')).join(''), full: false }; store.set('claudeurl', q.origin); keep(); moved = false; linked = false; connect(); draw();
      }, 'btn go'))];
    }
    const full = el('input', { type: 'checkbox', id: 'clfull', checked: !!link.full, onchange: () => { link.full = full.checked; keep(); } }), adr = el('p', { className: 'claudeurl' }), big = el('p', { className: 'claudecode', role: 'status' }); adr.textContent = link.url + '/mcp'; big.textContent = code ? code.slice(0, 4) + ' ' + code.slice(4) : '…';
    return [p(moved ? 'Claude now plays in the tab you opened last.' : !up ? 'The connector cannot be reached. Trying again…' : linked ? 'Claude is connected.' : 'Almost there: now add it in Claude.'),
      moved ? btn('Use this tab', () => { moved = false; connect(); draw(); }, 'btn go') : null, ...(up ? [el('details', { open: !linked }, el('summary', { textContent: linked ? 'Connect again' : 'How to add it' }), p('1. On claude.ai, open Settings, then Connectors, and add a custom connector with this address:'), adr, p('2. Choose Connect there and type this code. It works once, for ten minutes.'), big, p('3. In the Claude app on your phone, turn the connector on in a chat and say what should happen.'))] : []),
      el('label', { htmlFor: 'clfull', className: 'check' }, full, 'Full control: never ask here before opening another map, deleting something or removing a player'), p('Claude sees the board, your secret notes and what is said in the story. Names of players are left out. It all passes through your connector, which keeps none of it.'),
      el('div', { className: 'line' }, btn('Disconnect', () => { const s = ws; say({ t: 'off' }); link = null; ws = null; up = linked = moved = false; code = null; clearTimeout(again); clearInterval(beat); keep(); setTimeout(() => s?.close(), 1500); draw(); toast('Disconnected.'); }, 'btn'))].filter(Boolean);
  }
  function open() { shown = el('div', { className: 'claude' }); shown.append(...inside()); sheet('Claude app', shown); if (up) say({ t: 'code' }); }
  app.menu.push(() => app.isGM ? [el('h3', { textContent: 'Claude app' }), p(link && linked ? 'Claude is connected.' : 'Be the game master from the Claude app on your phone.'), el('div', { className: 'line' }, btn(link ? 'Claude settings' : 'Connect the Claude app', open, 'btn'))] : null);
  app.claudeSheet = open; app.on('people', () => tell()); app.on('open', () => { asks = null; if (link && !ws && !moved) connect(); else tell(); });
}
