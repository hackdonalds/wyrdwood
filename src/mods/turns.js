// Turn order. The GM's device holds the truth: S = { at: stamp, r: round (0 while rolling), c: whose turn, l: [[mini, number or null], …] in order.
// Players only ask: 'troll' (a d20 for their own mini) and 'tdone' (their own turn is over).
import * as THREE from 'three';
import './turns.css';
export default app => {
  const { w, el, btn, row, I, stage } = app, svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`;
  I.turns = svg('M5 2h14v2.500h-1.500c0 3.500-1.500 5.700-3.700 7.500 2.200 1.800 3.700 4 3.700 7.500H19V22H5v-2.500h1.500c0-3.500 1.500-5.700 3.700-7.500C8 10.200 6.500 8 6.500 4.500H5zm4 2.500c.200 2.500 1.300 4 3 5.300 1.700-1.300 2.800-2.800 3-5.300z'); I.tback = svg('M16.500 4v16L5 12z'); I.tnext = svg('M7.500 4 19 12 7.500 20z');
  const none = () => ({ at: 0, r: 0, c: '', l: [] }), id = v => typeof v === 'string' && v.length > 0 && v.length <= 12; let S = none(), bonus = new Map();
  function clean(d) { if (!d || typeof d !== 'object' || !Number.isFinite(d.at) || d.at <= 0 || d.at > 9e15 || !Array.isArray(d.l)) return null; const seen = new Set(), l = []; for (const q of d.l.slice(0, 60)) if (Array.isArray(q) && id(q[0]) && !seen.has(q[0])) { seen.add(q[0]); l.push([q[0], app.int(q[1], -99, 199) ? q[1] : null]); } return { at: d.at, r: l.length && app.int(d.r, 0, 9999) ? d.r : 0, c: seen.has(d.c) ? d.c : '', l }; }
  const sees = m => !!m && (app.isGM || !w.fog[w.fogI(m.x, m.z)]), mini = i => w.minis.get(i), cur = () => S.r ? mini(S.c) : null, mine = m => !!m && !app.isGM && m.o === app.me, list = () => S.l.map(([i, v]) => ({ m: mini(i), v })).filter(q => sees(q.m));
  app.shared.turns = { pack: () => S.at ? S : null, load(d, force) { const n = clean(d); if (force) { S = n || none(); sig = ''; } else if (n) take(n); } };
  app.secret.turns = { pack() { for (const i of bonus.keys()) if (!w.minis.has(i)) bonus.delete(i); return bonus.size ? [...bonus] : null; }, load(d) { bonus = new Map((Array.isArray(d) ? d.slice(0, 200) : []).filter(q => Array.isArray(q) && id(q[0]) && app.int(q[1], -30, 30))); } };
  function take(n) { if (n.at <= S.at) return; const was = S; S = n; if (S.r && (S.c !== was.c || S.r !== was.r)) mine(cur()) ? yours() : spoken(); draw(); }
  const spoken = () => { const c = cur(); app.emit('say', `Round ${S.r}. ${sees(c) ? c.n + ' is up.' : 'Someone hidden is up.'}`, 'turn'); };
  function yours() { app.toast(`Your turn, ${cur().n}!`, 3500); if (app.store.get('turnSound', true)) app.sound.play('horn', { v: 0.25 }); }
  app.msg.turns = (m, from, gm) => { const n = gm && clean(m.s); if (n) { take(n); app.persist(); } };
  app.msg.troll = (m, from) => { const q = app.isGM && id(m.id) && S.l.find(q => q[0] === m.id), o = mini(m.id); if (!q || q[1] !== null || !o || o.o !== from || !app.int(m.v, 1, 20)) return; place(m.id, m.v + (bonus.get(m.id) || 0)); set({}); };
  app.msg.tdone = (m, from) => { const c = app.isGM && cur(); if (c && m.id === c.id && c.o === from && m.r === S.r) step(1); };
  // Everything below that changes the order runs on the GM's device only.
  function set(o) { if (!app.isGM) return; if (o.c && (o.c !== S.c || o.r && o.r !== S.r)) queueMicrotask(spoken); S = { ...S, ...o, at: Math.max(Date.now(), S.at + 1) }; app.send({ t: 'turns', s: S }); app.keep(); draw(); }
  const alive = q => mini(q[0])?.hp > 0;
  function step(d) { const n = S.l.length, at = S.l.findIndex(q => q[0] === S.c); let r = S.r, i = at; for (let k = 0; k < n; k++) { i += d; if (i >= n) { i = 0; r++; } if (i < 0) { i = n - 1; r--; } if (r < 1) return; if (alive(S.l[i])) return set({ c: S.l[i][0], r }); } }
  function place(i, v) { const l = S.l.filter(q => q[0] !== i), at = v === null ? -1 : l.findIndex(q => q[1] === null || q[1] < v); l.splice(at < 0 ? l.length : at, 0, [i, v]); S = { ...S, l }; } // after the ones it ties with
  function drop(ids) { let c = S.c; if (ids.includes(c)) { const at = S.l.findIndex(q => q[0] === c), on = [...S.l.slice(at + 1), ...S.l.slice(0, at)].filter(q => !ids.includes(q[0])), k = on.find(alive) || on[0]; if (k && S.l.indexOf(k) < at) S = { ...S, r: S.r + 1 }; c = k?.[0] || ''; } const l = S.l.filter(q => !ids.includes(q[0])); set({ l, c, ...(l.length ? {} : { r: 0 }) }); }
  function rollAll() { const rest = S.l.some(q => q[1] === null), l = S.l.map(([i, v]) => [i, rest && v !== null ? v : app.fair(20) + (bonus.get(i) || 0)]).sort((a, b) => b[1] - a[1]); app.stage.snd('dice', { v: 0.6 }); set({ l }); }
  function begin() { const l = [...S.l.filter(q => q[1] !== null), ...S.l.filter(q => q[1] === null)], f = l.find(alive); if (!f) return app.toast('Everyone here is down.'); set({ l, r: 1, c: f[0] }); }
  const token = m => { const t = el('span', { className: 'token' + (m.hp ? '' : ' dead'), html: `<img alt="" draggable="false" src="${app.thumb(m.k)}">` }); t.style.setProperty('--c', m.c); return t; };
  // Sheet: who takes part, their numbers and their order
  let re = null; function sheet() {
    if (!app.isGM) return; const box = el('div', { className: 'order' }); let pick = null;
    const chips = (all, on, f) => el('div', { className: 'give wrap' }, ...all.map(m => { const b = btn('', () => f(m.id), on(m.id) ? 'on' : '', m.n); b.append(token(m), el('b', { textContent: m.n })); b.setAttribute('aria-pressed', on(m.id)); return b; }));
    const num = (v, label, f, hint) => el('input', { type: 'number', inputMode: 'numeric', value: v ?? '', placeholder: hint, 'aria-label': label, onchange: e => { const n = parseInt(e.target.value); e.target.blur(); f(Number.isInteger(n) ? n : null); } });
    re = () => {
      if (!box.isConnected || !app.$('sheet').open) return re = null; if (box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; const y = app.$('sheet').scrollTop, all = [...w.minis.values()];
      if (!S.l.length) { // not started: choose
        pick ||= new Set(all.filter(m => !w.fog[w.fogI(m.x, m.z)] && m.hp > 0).map(m => m.id));
        box.replaceChildren(...(all.length ? [el('p', { textContent: 'Who takes part?' }), chips(all, i => pick.has(i), i => { pick.has(i) ? pick.delete(i) : pick.add(i); re(); }), el('div', { className: 'line' }, btn('All', () => { pick = new Set(all.map(m => m.id)); re(); }, 'btn'), btn('None', () => { pick.clear(); re(); }, 'btn'), btn('Start', () => { const l = all.filter(m => pick.has(m.id)).slice(0, 60).map(m => [m.id, null]); pick = null; l.length ? set({ l, r: 0, c: '' }) : app.toast('Pick at least one mini.'); }, 'btn go'))] : [el('p', { textContent: 'No minis yet. Add some in Build first.' })]));
      } else {
        const out = all.filter(m => !S.l.some(q => q[0] === m.id));
        box.replaceChildren(el('p', { textContent: S.r ? 'Highest number goes first. Use the arrows to settle ties.' : 'Roll for everyone, type numbers, or let players roll for their own minis.' }), el('div', { className: 'line' }, btn('Roll for all', rollAll, 'btn' + (S.r ? '' : ' go')), S.r ? null : btn('Begin round 1', begin, 'btn' + (S.l.every(q => q[1] !== null) ? ' go' : ''))),
          el('div', { className: 'heads', 'aria-hidden': 'true' }, el('span', { textContent: 'Bonus' }), el('span', { textContent: 'Total' })), ...S.l.map(([i, v], k) => { const m = mini(i); if (!m) return ''; const mv = d => () => { const l = [...S.l];[l[k], l[k + d]] = [l[k + d], l[k]]; set({ l }); }, u = btn(I.up, mv(-1), '', `Move ${m.n} up`), d = btn(I.down, mv(1), '', `Move ${m.n} down`); u.disabled = !k; d.disabled = k === S.l.length - 1; return el('div', { className: 'one' + (S.r && S.c === i ? ' now' : '') }, token(m), el('b', { textContent: m.n }), num(bonus.get(i) ?? '', `Bonus for ${m.n}`, n => { n ? bonus.set(i, Math.min(30, Math.max(-30, n))) : bonus.delete(i); app.persist(); re?.(); }, '+0'), num(v, `Number for ${m.n}`, n => { place(i, n === null ? null : Math.min(199, Math.max(-99, n))); set({}); }, '–'), el('span', { className: 'ud' }, u, d), btn(I.x, () => drop([i]), '', `Take ${m.n} out`)); }),
          ...(out.length ? [el('h3', { textContent: 'Add to the fight' }), chips(out, () => false, i => S.l.length < 60 && set({ l: [...S.l, [i, null]] }))] : []), el('p'), btn('End the fight', () => { set({ l: [], r: 0, c: '' }); app.$('sheet').close(); }, 'btn'));
      } app.$('sheet').scrollTop = y;
    }; app.sheet('Turn order', box); re();
  }
  // What a person can do right now: shown on the bar, and under the row
  const toRoll = () => list().find(q => q.v === null && mine(q.m))?.m;
  function rollMine(m) { const v = app.fair(20), h = stage.dice.aim(), d = [{ s: 20, v }]; app.send({ t: 'troll', id: m.id, v }); app.send({ t: 'roll', d, mod: 0, h, n: app.myName }); app.showRoll(d, 0, 'You', app.me, h); asked = m.id; setTimeout(() => { asked = ''; draw(); }, 5000); draw(); }
  let asked = ''; const todo = () => { const c = cur(), t = toRoll(); return app.isGM ? S.r ? btn('Next' + I.tnext, () => step(1), 'go', 'Next turn') : btn('Set up', sheet, 'go') : mine(c) ? btn('End turn', () => app.send({ t: 'tdone', id: c.id, r: S.r }), 'go') : t && asked !== t.id ? btn(`Roll d20`, () => rollMine(t), 'go', `Roll for ${t.n}`) : null; };
  app.tools.push({ id: 'turns', icon: 'turns', name: 'Turns', about: 'Whose turn it is in a fight.', strip() {
    if (!S.l.length) return row('', el('span', { className: 'hint', textContent: app.isGM ? 'No fight right now.' : 'The GM has not started a fight.' }), app.isGM ? btn('Start a fight', sheet, 'go') : null);
    const back = btn(I.tback + 'Back', () => step(-1), '', 'Back one turn'); back.disabled = S.r === 1 && S.l.slice(0, S.l.findIndex(q => q[0] === S.c)).every(q => !alive(q));
    const t = app.isGM && !S.r ? null : todo(); return el('div', { className: 'col' }, row('scroll cast turns', ...list().map(({ m, v }) => { const on = S.r && m.id === S.c, b = btn('', () => app.lookAt(m), (on ? ' on' : '') + (m.hp ? '' : ' down'), `${m.n}, ${v ?? 'not rolled'}${on ? ', now' : ''}${m.hp ? '' : ', down'}`), c = app.condBadges?.(m); b.append(token(m), el('b', { textContent: m.n }), el('em', { textContent: v ?? '–' })); if (c) b.append(c); return b; })),
      row('', el('span', { className: 'hint', textContent: S.r ? 'Round ' + S.r : 'Rolling' }), app.isGM && S.r ? back : null, t, app.isGM ? btn('Edit', sheet) : null));
  } });
  app.menu.push(() => { if (app.isGM) return null; const i = el('input', { type: 'checkbox', id: 'turnSound', checked: app.store.get('turnSound', true), onchange: () => app.store.set('turnSound', i.checked) }); return el('label', { htmlFor: 'turnSound', className: 'check' }, i, 'Sound when it is your turn'); });
  // The slim bar in Play, and the ring under whoever is up. The ring hangs on the mini itself, so fog and floors hide both together.
  const bar = el('div', { id: 'turnbar', hidden: true, role: 'group', 'aria-label': 'Turn order' }); document.body.append(bar);
  const mark = new THREE.Group(), gold = new THREE.MeshBasicMaterial({ color: 0xffc23d }), flat = (g, x = 0, z = 0, a = 0) => { const m = new THREE.Mesh(g, gold); m.rotation.set(-Math.PI / 2, 0, a); m.position.set(x, 0.035, z); mark.add(m); }; flat(new THREE.RingGeometry(0.56, 0.61, 48)); { const g = new THREE.CircleGeometry(0.1, 3); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; flat(g, Math.sin(a) * 0.68, Math.cos(a) * 0.68, a + Math.PI / 2); } }
  app.turns = { get now() { return S; }, start(ids) { const l = ids.map(i => mini(i)).filter(m => m?.hp > 0).slice(0, 60); if (!l.length) return false; S = { ...S, l: l.map(m => [m.id, null]), r: 0, c: '' }; rollAll(); begin(); return true; }, step, end: () => set({ l: [], r: 0, c: '' }), join: i => { if (!S.l.some(q => q[0] === i)) { place(i, app.fair(20)); set({}); } } }; // for the AI helper
  let sig = '';
  function draw() {
    const on = S.l.length > 0 && app.mode === 'play'; bar.hidden = !on; document.body.classList.toggle('fight', on); re?.();
    if (on) { const c = cur(), v = sees(c) ? c : null, you = mine(v), t = v && token(v), b = btn('', () => app.pickTool(app.playTool === 'turns' ? null : 'turns'), 'who', 'Show the turn order'); if (t) b.append(t); b.append(el('span', {}, el('b', { textContent: !S.r ? 'Rolling for turns' : you ? 'Your turn' : v ? v.n : 'Hidden' }), el('small', { textContent: S.r ? `Round ${S.r}` + (you ? `, ${v.n}` : '') : `${list().filter(q => q.v !== null).length} of ${list().length} ready` }))); const d = todo(), play = app.isGM && S.r && c && !c.o && c.hp > 0 && app.aiOn?.() ? btn(I.ember, () => app.playTurn(c), 'ai', `Play the turn of ${c.n}`) : null; bar.classList.toggle('you', you); bar.replaceChildren(b, ...(play ? [play] : []), ...(d ? [d] : [])); }
    if (app.playTool === 'turns') { const x = document.querySelector('#strip .turns')?.scrollLeft; app.drawStrip(); const q = document.querySelector('#strip .turns'); if (q) { q.scrollLeft = x || 0; const c = q.querySelector('.on'); if (c && S.c !== shown) { shown = S.c; q.scrollLeft = c.offsetLeft - q.offsetLeft - q.clientWidth / 2 + 35; } } }
    ring(); stage.dirty = true;
  }
  let shown = ''; function ring() { const e = app.mode === 'play' && cur() && stage.minis.get(S.c); if (!e) mark.removeFromParent(); else if (mark.parent !== e.root) { e.root.add(mark); stage.dirty = true; } }
  app.on('frame', () => { // names, health, fog and conditions all show here, so look for a change
    if (app.isGM && S.l.length) { const lost = S.l.filter(q => !w.minis.has(q[0])).map(q => q[0]); if (lost.length) return drop(lost); }
    const n = app.mode + app.isGM + S.at + (S.l.length ? JSON.stringify(S.l.map(([i]) => { const m = mini(i); return m ? [m.n, m.hp > 0, m.c, m.o, sees(m), m.cd] : 0; })) : ''); if (n !== sig) { sig = n; draw(); } else ring();
  });
};
