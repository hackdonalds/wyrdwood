// First steps for a new GM or player. Each step points at the real control and moves on when the thing is really done, or on Next.
import './guide.css';
export default function guide(app) {
  const { w, stage, el, btn, store, $ } = app, forced = new URLSearchParams(location.search).has('guide'), quiet = navigator.webdriver && !forced;
  let run = null, wait = 0;
  const q = s => document.querySelector(s), named = (s, t) => [...document.querySelectorAll(s)].find(b => b.textContent.trim() === t), dock = t => { const b = named('#dock > button', t); return b && !b.classList.contains('on') ? b : null; };
  const count = k => w.of(k).length, own = () => [...w.minis.values()].filter(m => m.o === app.me), seg = i => { const b = document.querySelectorAll('#top .seg button')[i]; return b && !b.classList.contains('on') ? b : null; };
  const cam = { text: matchMedia('(pointer: coarse)').matches ? 'Drag to move around. Use two fingers to zoom and turn, or slide both up or down to look from lower or higher.' : 'Drag to move around. Scroll to zoom, and drag with the right button to turn.', start: () => ({ ...stage.orbit }), done: s => { const o = stage.orbit; return Math.hypot(o.x - s.x, o.z - s.z) > 1 || Math.abs(o.yaw - s.yaw) > 0.2 || Math.abs(o.dist / s.dist - 1) > 0.15; } };
  const sizes = () => JSON.stringify(w.of('b').map(b => [b.id, b.w, b.d, b.h])), openTools = id => app.playTool === 'tools' ? named('#strip button', app.tools.find(t => t.id === id)?.name) : seg(0) || dock('Tools');
  const GM = [cam,
    { text: 'Now build a house. Open Build, tap House, then drag across open ground.', at: () => seg(1) || dock('House'), start: () => count('b'), done: n => !app.act && count('b') > n },
    { text: 'Pull an arrow to move a wall. Tap a house first if you see no arrows.', at: () => app.act ? null : q('#grips .grip:not([hidden])'), start: sizes, done: s => !app.act && sizes() !== s },
    { text: 'Tap Path, then draw one with your finger.', at: () => seg(1) || dock('Path'), start: () => count('path'), done: n => !app.act && count('path') > n },
    { text: 'Add a mini: tap Minis, then pick one.', at: () => seg(1) || dock('Minis') || q('#strip .mini button'), start: () => w.minis.size, done: n => w.minis.size > n },
    { text: 'Claude can run the game from your phone: open the menu, then Claude.', at: () => q('#top .pod:not(.seg) button'), done: () => $('sheet').open && $('sheet').querySelector('h2')?.textContent === 'Claude' },
    { text: 'Invite players here. Once they join, the same page lets you hand out minis.', at: () => q('#top .pod:not(.seg) button:last-child'), done: () => $('sheet').open && $('sheet').querySelector('h2')?.textContent === 'Players' },
    { text: 'In Play, Fog under Tools hides the board. Reveal it with a finger as the party explores.', at: () => openTools('fog'), done: () => app.playTool === 'fog' }];
  const PLAYER = [cam,
    { text: () => own().length ? `You play ${own()[0].n}. Tap Minis, then the picture, to find your mini.` : 'The GM will hand you a mini. Tap Minis to see who is on the board.', at: () => dock('Minis') || named('#strip .cast button', own()[0]?.n), done: () => own().length ? !!q('#strip .cast .on') || own().some(m => m.id === app.selected) : app.playTool === 'mini' },
    { skip: () => !own().length, text: 'Drag your mini to walk. Or tap it, then tap where it should go, or a thing to pick up or search.', at: () => { const m = own()[0], r = m && stage.minis.get(m.id); if (!r?.root.visible || app.act) return null; const p = stage.project(r.root.position, 0.4); return p.z < 1 ? { left: p.x - 30, top: p.y - 34, width: 60, height: 68 } : null; }, start: () => JSON.stringify(own().map(m => [m.x, m.z])), done: s => !app.act && JSON.stringify(own().map(m => [m.x, m.z])) !== s },
    { text: 'Roll dice: tap one or more, then Roll. You can also throw a die off its tray.', at: () => named('#strip .go', 'Roll') || q('#dock .tray'), start: () => new Set(document.querySelectorAll('#toast .roll')), done: s => [...document.querySelectorAll('#toast .roll')].some(e => !s.has(e) && /^You/.test(e.querySelector('.by')?.textContent || '')) },
    { text: 'Tap Spells to mark an area, or Tools to measure a distance.', at: () => dock('Spells'), done: () => app.playTool === 'spell' || app.playTool === 'measure' }];
  function last() { const l = app.tools.filter(app.inTools); app.sheet('What else is here', el('p', { textContent: 'You will find these under Tools in Play.' }), ...l.map(t => el('div', { className: 'also', html: app.I[t.icon] || '' }, el('b', { textContent: t.name }), el('span', { textContent: t.about || '' }))), el('p', { textContent: 'To see these steps again, open the menu and tap Show me around.' }), btn('Start playing', () => $('sheet').close(), 'btn go')); }
  function stop(end) { if (!run) return; clearInterval(run.t); run.box.remove(); run.ring.remove(); store.set(run.key, 1); run = null; if (end) last(); }
  function go(i) {
    const S = run.steps; while (S[i]?.skip?.()) i++; if (i >= S.length) return stop(true); run.i = i; run.s = S[i]; run.from = S[i].start?.(); 
    run.n.textContent = app.t(`${i + 1} of ${S.length}`); run.next.textContent = app.t(i === S.length - 1 ? 'Done' : 'Next'); tick();
  }
  function tick() {
    if (!run) return; const s = run.s; let done = false, r = null; try { done = s.done(run.from); } catch { /* the control is not there */ } if (done) return go(run.i + 1);
    const text = typeof s.text === 'function' ? s.text() : s.text; if (run.p.textContent !== text) run.p.textContent = app.t(text); const busy = $('sheet').open || document.body.classList.contains('film'); run.box.hidden = busy; if (busy) { run.ring.hidden = true; return; }
    try { const e = s.at?.(); r = e?.getBoundingClientRect ? e.getBoundingClientRect() : e; } catch { /* point at nothing */ } if (r && (!r.width || r.left + r.width < 0 || r.top + r.height < 0 || r.left > innerWidth || r.top > innerHeight)) r = null;
    const box = run.box, bw = box.offsetWidth, bh = box.offsetHeight, wide = innerWidth > innerHeight && innerHeight <= 560, right = wide ? 130 : 60; run.ring.hidden = !r; let top = wide ? 62 : 76, left = wide ? 62 : 10;
    if (r) { const up = r.top + r.height / 2 < innerHeight / 2; run.ring.className = up ? 'up' : 'down'; Object.assign(run.ring.style, { left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: r.height + 8 + 'px' });
      const hits = t => r.top - 26 < t + bh && r.top + r.height + 26 > t && r.left < left + bw + 8 && r.left + r.width > left - 8; if (hits(top)) { const below = r.top + r.height + 30; if (below + bh < innerHeight - (wide ? 60 : 130)) top = below; else if (r.top - bh - 30 > 4) top = r.top - bh - 30; else left = Math.max(8, Math.min(innerWidth - right - bw, r.left - bw - 16)); } }
    box.style.top = top + 'px'; box.style.left = Math.max(8, Math.min(left, innerWidth - bw - 8)) + 'px';
  }
  function begin() {
    if (run) stop(); const p = el('p', { role: 'status' }), n = el('small'), next = btn('Next', () => go(run.i + 1), 'go'), box = el('section', { id: 'guide', 'aria-label': 'First steps' }, p, el('div', {}, n, btn('Skip', () => stop(), '', 'Skip the tour'), next)), ring = el('i', { id: 'guidering', hidden: true, 'aria-hidden': 'true' });
    document.body.append(box, ring); run = { p, n, next, box, ring, steps: app.isGM ? GM : PLAYER, key: app.isGM ? 'guide.gm' : 'guide.player', t: setInterval(tick, 200) }; if (app.mode !== 'play') app.setMode('play'); app.direct?.(false); go(0);
  }
  app.guide = { begin, stop, get step() { return run ? run.i : -1; } };
  app.menu.push(() => btn('Show me around', () => { $('sheet').close(); begin(); }, 'btn top'));
  app.on('open', () => { // not over the splash, the name sheet or an opening title, and for players not before the board is there
    clearInterval(wait); if (run) stopQuiet(); if (quiet || store.get(app.isGM ? 'guide.gm' : 'guide.player')) return;
    let calm = 0; wait = setInterval(() => { calm = $('splash') || $('sheet').open || document.body.classList.contains('film') || !app.isGM && !w.v ? 0 : calm + 1; if (calm < 4) return; clearInterval(wait); if (!run) begin(); }, 250);
  });
  function stopQuiet() { clearInterval(run.t); run.box.remove(); run.ring.remove(); run = null; }
}
