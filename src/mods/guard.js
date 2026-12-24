// Who may sit at the table. The invite link holds the table's key, so taking somebody off, or making old links useless, means a new key:
// the GM hands it to every other known player in a note only they can read, and leaves those notes behind in the old room for whoever is away.
import { randomKey, cleanRelay, sealTo, openFrom } from '../net.js';
const KEY = /^[\w-]{43}$/, PUB = /^[0-9a-f]{64}$/;
export default function (app) {
  const { el, btn, store, me, w, people } = app; let told = '';
  // Notes that a relay has not confirmed yet are sent again whenever it is reached.
  app.on('net', net => { net.owed = url => app.isGM ? store.get('moves', []).filter(q => !q.ok.includes(url)).map(q => q.s) : []; net.taken = (id, url) => { const l = store.get('moves', []), q = l.find(q => q.id === id); if (!q || q.ok.includes(url)) return !!q; q.ok.push(url); store.set('moves', l); return true; }; });
  function change(out = []) {
    const net = app.net; if (!app.isGM || !net?.tag) return app.toast('Not connected yet. Try again in a moment.');
    const names = { ...app.names }, key = randomKey(); for (const k of out) { delete names[k]; people.delete(k); }
    for (const m of w.minis.values()) if (out.includes(m.o)) { m.o = ''; m.ot = Math.max(Date.now(), (m.ot || 0) + 1); }
    const who = new Set([...Object.keys(names), ...people.keys(), ...[...w.minis.values()].map(m => m.o), me]), p = {}, note = JSON.stringify({ r: key, w: app.relays }); for (const k of out) who.delete(k);
    for (const k of who) if (PUB.test(k || '')) try { p[k] = sealTo(app.sk, k, note); } catch { /* not a real person's key */ }
    store.set('names.' + app.table.key, names); const m = { t: 'moved', p, x: out }, s = net.last(m); store.set('moves', [...store.get('moves', []), { id: JSON.parse(s)[1].id, s, ok: [] }].slice(-12)); net.send(m); app.rekey(key); app.stage.syncMinis(); app.draw(); return true;
  }
  app.msg.moved = (m, from, gm) => { // only the GM's signature moves a table
    if (!gm || !m.p || typeof m.p !== 'object') return; const old = app.table.key;
    if (Object.hasOwn(m.p, me) && typeof m.p[me] === 'string') { let q; try { q = JSON.parse(openFrom(app.sk, from, m.p[me])); } catch { return; } if (!KEY.test(q?.r) || q.r === old || Object.hasOwn(store.get('went', {}), q.r)) return; const l = (Array.isArray(q.w) ? q.w : []).filter(u => typeof u === 'string').map(cleanRelay).filter(Boolean); return app.rekey(q.r, app.isGM ? null : [...new Set([...l, ...app.relays])].slice(0, 8)); }
    if (app.isGM || told === old) return; told = old; const out = Array.isArray(m.x) && m.x.includes(me); for (const q of w.minis.values()) if (q.o === me) q.o = ''; app.select(null);
    app.sheet(out ? 'The GM removed you from this table' : 'This invite link has changed', el('p', { textContent: out ? 'You no longer see what happens there, and your minis went back to the GM.' : 'The GM made a new link, so this one no longer works. Ask the GM for the new one.' }), btn('Go to my own table', () => { app.$('sheet').close(); app.leave(); }, 'btn go'));
  };
  app.sendAway = k => change(k ? [k] : []);
  const ask = (title, text, yes, f) => app.sheet(title, el('p', { textContent: text }), el('div', { className: 'line' }, btn(yes, f, 'btn go'), btn('Cancel', () => app.openPlayers(), 'btn')));
  app.seat.push((k, n) => { const b = btn('Remove', () => ask(`Remove ${n}?`, 'They lose their place and their minis come back to you. The invite link changes, so the old one stops working. Everyone else stays at the table and has nothing to do.', 'Remove', () => { if (change([k])) { app.openPlayers(); app.toast(`${n} was removed.`); } }), 'out', 'Remove ' + n); return b; });
  app.invite.push(() => app.isGM ? [el('h3', { textContent: 'New link' }), el('p', { textContent: 'Did the link end up in the wrong hands? Make a new one. Players who have been here move along by themselves; old links stop working.' }), btn('Change the invite link', () => ask('Change the invite link?', 'Players who have been here move along by themselves, also when they are away now. Anyone else needs the new link.', 'Change it', () => { if (change()) { app.openPlayers(); app.toast('The link is new. Old ones no longer work.'); } }), 'btn')] : null);
}
