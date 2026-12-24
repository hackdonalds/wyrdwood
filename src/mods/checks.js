// The GM asks for a roll: a button on the screen of whoever has to throw, and all results together for the GM (and the helper, who goes on with the story).
import './checks.css';
export default function checks(app) {
  const { w, el, btn, I, stage } = app, DICE = [4, 6, 8, 10, 12, 20]; let open = null; const slip = el('div', { id: 'check', hidden: true, role: 'alert' }); document.body.append(slip); const mine = [];
  const id = v => typeof v === 'string' && v.length > 0 && v.length <= 12;
  /** l: minis, what: { lang: text }, dice: [sides], target: number or nothing */
  app.askRoll = (l, what, dice, target) => { if (!app.isGM) return; end(true); open = { id: Math.random().toString(36).slice(2, 10), what, dice: dice.slice(0, 6), target: Number.isFinite(target) ? Math.round(target) : null, left: new Map(l.map(m => [m.id, m.o])), got: [], t: setTimeout(() => end(), 90000) }; app.send({ t: 'check', id: open.id, w: what, d: open.dice, m: [...open.left.keys()] }); app.emit('check'); };
  app.checking = () => open;
  app.msg.check = (m, from, gm) => { if (gm && m.end) { for (let i = mine.length; i--;) if (mine[i].id === m.id) mine.splice(i, 1); return draw(); } if (!gm || !id(m.id) || !Array.isArray(m.d) || !Array.isArray(m.m)) return; const d = m.d.filter(s => DICE.includes(s)).slice(0, 6); if (!d.length) return; mine.length = 0; for (const i of m.m.slice(0, 40)) { const q = w.minis.get(i); if (q?.o === app.me) mine.push({ id: m.id, m: i, w: m.w && typeof m.w === 'object' ? m.w : {}, d }); } if (mine.length) { app.sound.play('horn', { v: 0.18 }); draw(); } };
  app.msg.checked = (m, from) => { if (!app.isGM || !open || m.id !== open.id || open.left.get(m.m) !== from) return; const v = Array.isArray(m.v) ? m.v.slice(0, 6) : []; if (v.length !== open.dice.length || v.some((n, i) => !app.int(n, 1, open.dice[i]))) return; const q = w.minis.get(m.m); open.left.delete(m.m); open.got.push([q?.n || '?', v.reduce((a, n) => a + n, 0) + (app.int(m.b, -20, 20) ? m.b : 0), v.length === 1 && open.dice[0] === 20 ? v[0] : 0]); app.emit('check'); if (!open.left.size) setTimeout(() => end(), 1700); }; // when the dice have come to rest
  function end(quiet) { const o = open; if (!o) return; open = null; if (o.left.size) app.send({ t: 'check', id: o.id, end: 1 }); clearTimeout(o.t); app.emit('check'); if (!quiet) app.emit('checks', o); }
  app.endCheck = quiet => end(quiet);
  let bonus = 0; function draw() {
    const q = mine[0]; slip.hidden = !q; if (!q) return; const m = w.minis.get(q.m); if (!m) { mine.shift(); return draw(); } const n = el('b'); n.textContent = app.inMine(q.w) || app.t('Roll'); const sum = el('span', { textContent: `${q.d.map(s => 'd' + s).join(' + ')}${bonus ? (bonus > 0 ? ' + ' : ' − ') + Math.abs(bonus) : ''}` });
    slip.replaceChildren(el('div', { className: 'what' }, n, el('small', { textContent: m.n })), btn(I.minus, () => { bonus = Math.max(-20, bonus - 1); draw(); }, '', 'Modifier down'), sum, btn(I.plus, () => { bonus = Math.min(20, bonus + 1); draw(); }, '', 'Modifier up'), btn('Roll', () => { const v = q.d.map(s => app.fair(s)), h = stage.dice.aim(), d = q.d.map((s, i) => ({ s, v: v[i] })); mine.shift(); app.send({ t: 'roll', d, mod: bonus, h, n: app.myName }); app.showRoll(d, bonus, 'You', app.me, h); app.send({ t: 'checked', id: q.id, m: q.m, v, b: bonus }); bonus = 0; draw(); }, 'go')); place();
  }
  const place = () => { if (!slip.hidden) slip.style.bottom = innerHeight - app.deck() + 8 + 'px'; }; app.on('frame', place); app.on('open', () => { mine.length = 0; end(true); draw(); });
}
