// Taking somebody off the table. The server closes their connection; with the invite link they can come back.
export default function guard(app) {
  const { el, btn, w, people } = app;
  app.sendAway = k => { for (const m of w.minis.values()) if (m.o === k) app.assign(m, ''); delete app.names[k]; app.store.set('names.' + app.table.key, app.names); people.delete(k); app.net?.say({ kick: k }); app.draw(); };
  app.seat.push((k, n) => btn('Remove', () => app.sheet(`Remove ${n}?`, el('p', { textContent: 'They lose their place and their minis come back to you. With the invite link they can join again.' }), el('div', { className: 'line' }, btn('Remove', () => { app.sendAway(k); app.openPlayers(); app.toast(`${n} was removed.`); }, 'btn go'), btn('Cancel', () => app.openPlayers(), 'btn'))), 'out', 'Remove ' + n));
}
