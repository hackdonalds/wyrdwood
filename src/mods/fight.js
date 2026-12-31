// Fights with a result. An attack is rolled on one card: a d20 to hit and the damage. The GM then says with one tap whether it hits, and the blow,
// the number over the mini and the hit points follow on every screen. No rules are assumed: what counts as a hit stays the GM's word.
import './fight.css';
export default app => {
  const { w, el, btn, I, stage, store, $ } = app, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), DICE = [4, 6, 8, 10, 12, 20], mini = i => w.minis.get(i);
  const face = m => el('span', { className: 'token' + (m.hp ? '' : ' dead'), style: `--c:${m.c}`, html: `<img alt="" draggable="false" src="${app.thumb(m.k)}">` });

  // The card ------------------------------------------------------------------
  // Each mini keeps its last attack: h to hit, n dice of s sides, m added to them, v advantage
  const usual = { h: 0, n: 1, s: 6, m: 0 }, blows = () => store.get('blows', {}), blow = m => ({ ...usual, ...(blows()[m.id] || {}), v: app.duel?.v || 0 });
  const learn = (m, o) => { const { v, ...b } = { ...blow(m), ...o }; if (app.duel) app.duel.v = v; const all = blows(); delete all[m.id]; all[m.id] = b; store.set('blows', Object.fromEntries(Object.entries(all).slice(-60))); app.drawStrip(); };
  app.aimAt = (a, b) => { app.select(a); app.duel = { a, b }; app.drawStrip(); };
  app.duelStrip = () => {
    const A = mini(app.duel.a), B = mini(app.duel.b), q = blow(A), n2 = v => (v < 0 ? '−' : '+') + Math.abs(v), step = (k, d, label, a, b) => btn(d < 0 ? I.minus : I.plus, () => learn(A, { [k]: clamp(q[k] + d, a, b) }), '', label), next = (l, v) => l[(l.indexOf(v) + 1) % l.length];
    return el('div', { className: 'duel plank' },
      el('div', { className: 'vs' }, face(A), el('b', { textContent: A.n }), el('span', { html: I.sword }), face(B), el('b', { textContent: B.n }), btn(I.x, () => { app.duel = null; app.drawStrip(); }, '', 'Stop attacking')),
      el('div', { className: 'set' }, el('span', { textContent: 'To hit' }), step('h', -1, 'Less to hit', -20, 30), el('b', { textContent: 'd20 ' + n2(q.h) }), step('h', 1, 'More to hit', -20, 30), btn(q.v > 0 ? 'Advantage' : q.v < 0 ? 'Disadvantage' : 'Normal', () => learn(A, { v: next([0, 1, -1], q.v) }), 'chip' + (q.v ? ' lit' : ''), `One d20 or two: ${q.v > 0 ? 'Advantage' : q.v < 0 ? 'Disadvantage' : 'Normal'}`)),
      el('div', { className: 'set' }, el('span', { textContent: 'Damage' }), step('m', -1, 'Less damage', -20, 60), el('b', { textContent: n2(q.m) }), step('m', 1, 'More damage', -20, 60), btn(`${q.n}×`, () => learn(A, { n: q.n % 9 + 1 }), 'chip', `${q.n} damage dice. Add one`), btn('d' + q.s, () => learn(A, { s: next(DICE.slice(0, 5), q.s) }), 'chip', `Damage die d${q.s}. Change it`)),
      el('div', { className: 'do' }, btn('Only show it', () => { app.duel = null; app.attack(A.id, B.id); app.drawStrip(); }, 'plain'), btn('Roll the attack', () => roll(A, B, q), 'go')));
  };
  function roll(A, B, q) {
    const d = [...Array.from({ length: q.v ? 2 : 1 }, () => ({ s: 20, v: app.fair(20) })), ...Array.from({ length: q.n }, () => ({ s: q.s, v: app.fair(q.s) }))], x = { v: q.v, a: A.id, b: B.id, h: q.h, m: q.m }, h = stage.dice.aim(), mod = q.h + q.m; app.duel = null; app.drawStrip();
    if (app.hideRoll) { app.send({ t: 'hroll' }); return app.showRoll(d, mod, 'Hidden roll', app.me, h, x); } app.send({ t: 'roll', d, mod, h, n: app.myName, x }); app.showRoll(d, mod, 'You', app.me, h, x);
  }

  // The GM's word -------------------------------------------------------------
  const slip = el('div', { id: 'verdict', className: 'plank', hidden: true, role: 'group', 'aria-label': 'Does it hit?' }); document.body.append(slip); let open = [];
  app.on('landed', r => { if (!r.a || !app.isGM) return; open.push(r); open = open.slice(-8); judge(); });
  /** The same slip for anything else the GM has to say yes or no to. l: [[label, what to do, whether it is the likely one], …] */
  app.decide = (m, text, l) => { open.push({ a: m.id, b: m.id, q: text, l }); judge(); };
  function judge() {
    open = open.filter(r => mini(r.a) && mini(r.b)); const r = open[0]; slip.hidden = !r || app.mode !== 'play'; if (!r) return;
    if (r.q) { slip.replaceChildren(el('div', { className: 'vs' }, face(mini(r.a)), el('b', { textContent: mini(r.a).n }), el('em', { textContent: r.q })), el('div', { className: 'do' }, ...r.l.map(([n, f, go]) => btn(n, () => { open.shift(); f(); judge(); }, go ? 'go' : 'plain')))); return place(); } const A = mini(r.a), B = mini(r.b), half = Math.floor(r.dmg / 2);
    const end = (n, o) => () => { open.shift(); app.attack(A.id, B.id, o); if (n) app.harm([B], -n); judge(); }, rolled = r.luck > 0 ? 'Natural 20' : r.luck < 0 ? 'Natural 1' : `${r.tot} to hit`;
    slip.replaceChildren(el('div', { className: 'vs' }, face(A), el('b', { textContent: A.n }), el('span', { html: I.sword }), face(B), el('b', { textContent: B.n }), el('em', { textContent: rolled })),
      el('div', { className: 'do' }, btn('Miss', end(0, { miss: true }), r.luck < 0 ? 'go' : 'plain'), half && r.luck <= 0 ? btn(`Half −${half}`, end(half, {}), 'plain') : null, r.luck > 0 ? btn(`Critical −${r.crit}`, end(r.crit, { crit: true }), 'go') : null, btn(`Hit −${r.dmg}`, end(r.dmg, {}), r.luck ? 'plain' : 'go'), btn(I.x, () => { open.shift(); judge(); }, 'x', 'Leave it'))); place();
  }
  const place = () => { if (!slip.hidden) slip.style.bottom = innerHeight - app.deck() + 8 + 'px'; }; app.on('frame', () => { if (open.length && (slip.hidden === (app.mode === 'play') || !mini(open[0].a) || !mini(open[0].b))) judge(); place(); }); app.on('strip', () => { if (open.length) judge(); }); app.on('open', () => { open = []; app.duel = null; judge(); });

  // Hit points ----------------------------------------------------------------
  app.harm = (l, n) => { for (const m of l) { const v = clamp(m.hp + n, 0, m.mx); if (v === m.hp || !app.can(m)) continue; m.hp = v; app.miniChanged(m); } app.drawStrip(); };
  app.hpSheet = l => { // one mini, or everybody in a spell
    l = l.filter(m => app.can(m)); if (!l.length) return; const one = l.length === 1 && l[0], amt = el('input', { id: 'amt', type: 'number', inputMode: 'numeric', min: 0, max: 999, placeholder: '0' }), on = new Set(l.map(m => m.id)), val = () => clamp(parseInt(amt.value) || 0, 0, 999), who = () => l.filter(m => on.has(m.id) && mini(m.id)).map(m => mini(m.id)), done = n => { if (n) app.harm(who(), n); $('sheet').close(); };
    const pad = el('div', { className: 'pad' }, ...['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map(k => btn(k, () => { amt.value = String(val() ? amt.value + k : k).slice(0, 3); })), btn(I.x, () => { amt.value = ''; }, '', 'Clear the number'));
    const mx = one && app.isGM && el('input', { type: 'number', inputMode: 'numeric', min: 1, max: 999, value: one.mx, id: 'mx' });
    const chips = !one && el('div', { className: 'give wrap' }, ...l.map(m => { const b = btn('', () => { on.has(m.id) ? on.delete(m.id) : on.add(m.id); b.className = on.has(m.id) ? 'on' : ''; b.setAttribute('aria-pressed', on.has(m.id)); }, 'on', m.n); b.append(face(m), el('b', { textContent: m.n })); b.setAttribute('aria-pressed', true); return b; }));
    app.sheet(one ? one.n : 'Damage', one ? el('p', { textContent: `${one.hp} of ${one.mx} hit points` }) : chips, el('label', { htmlFor: 'amt', textContent: 'How much' }), el('div', { className: 'amount' }, amt, pad),
      el('div', { className: 'line harm' }, btn('Damage', () => done(-val()), 'btn go'), one ? null : btn('Half damage', () => done(-Math.floor(val() / 2)), 'btn'), btn('Heal', () => done(val()), 'btn'), one ? btn('Set to this', () => { if (amt.value !== '') app.harm([mini(one.id)].filter(Boolean), val() - one.hp); $('sheet').close(); }, 'btn') : null),
      ...(mx ? [el('label', { htmlFor: 'mx', textContent: 'Maximum hit points' }), el('div', { className: 'line' }, mx, btn('Save', () => { const m = mini(one.id); if (m) { const full = m.hp === m.mx; m.mx = clamp(parseInt(mx.value) || m.mx, 1, 999); m.hp = full ? m.mx : Math.min(m.hp, m.mx); m.t = Math.max(Date.now(), m.t + 1); app.sceneChanged(); stage.syncMinis(); app.drawStrip(); } $('sheet').close(); }, 'btn'))] : [])); app.typeIn(amt);
  };

  // Numbers over the minis, and a red edge when it is yours ---------------------
  const pops = new Map(), red = el('div', { id: 'ouch', 'aria-hidden': 'true' }); document.body.append(red);
  function pop(id, text, cls, n) { const old = pops.get(id); if (old && n && old.n && Math.sign(old.n) === Math.sign(n) && Date.now() - old.at < 700) { n += old.n; text = (n > 0 ? '+' : '−') + Math.abs(n); } if (old) { clearTimeout(old.end); old.e.remove(); } const e = el('div', { className: 'pop ' + cls }, el('b', { textContent: text })), p = { e, n, at: Date.now(), end: setTimeout(() => { e.remove(); if (pops.get(id) === p) pops.delete(id); }, 1500) }; $('labels').append(e); pops.set(id, p); put(); stage.dirty = true; }
  const put = () => { for (const [id, { e }] of pops) { const r = stage.minis.get(id), m = mini(id); if (!r || !m || !r.root.visible) { e.style.visibility = 'hidden'; continue; } const p = stage.project(r.root.position, app.tallness(m.k) * 0.8); e.style.visibility = ''; e.style.transform = `translate(${p.x}px,${p.y}px)`; } }; app.on('frame', put);
  stage.onMiss = id => pop(id, 'Miss', 'miss', 0);
  stage.onHp = (id, n) => { const m = mini(id); if (!m) return; pop(id, (n > 0 ? '+' : '−') + Math.abs(n), n > 0 ? 'heal' : 'harm', n); if (n > 0) stage.snd('heal', { v: 0.35, gap: 0.4 }); app.emit('say', `${m.n}, ${m.hp} of ${m.mx} hit points`, 'hp' + id); if (n < 0 && m.o === app.me && !app.isGM) { red.classList.remove('on'); void red.offsetWidth; red.classList.add('on'); navigator.vibrate?.(m.hp ? 70 : [120, 60, 200]); } };

  // What was rolled -------------------------------------------------------------
  let log = []; app.on('landed', r => { log.unshift(r); log = log.slice(0, 40); }); app.on('open', () => { log = []; }); I.rolls = I.log;
  app.tools.push({ id: 'rolls', icon: 'rolls', name: 'Rolls', about: 'Every roll since you came to the table.', open() {
    const clock = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); app.sheet('Rolls', ...(log.length ? [el('ol', { className: 'rolls' }, ...log.map(r => el('li', { className: r.luck > 0 ? 'crit' : r.luck < 0 ? 'fail' : '' }, el('b', { className: 'n', textContent: r.tot }), el('div', {}, el('b', { textContent: r.an ? `${r.an} attacks ${r.bn}` : r.who }), el('span', { textContent: r.how }), r.side ? el('span', { textContent: r.side }) : null, r.a ? el('span', { textContent: `Damage ${r.dmg}` }) : null), el('time', { textContent: clock(r.at) }))))] : [el('p', { textContent: 'Nobody has rolled yet.' })]));
  } });
};
