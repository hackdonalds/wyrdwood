// Playing without a finger or without a screen: board keys, a focus that survives redrawing, and one quiet voice for screen readers.
import { W, F } from '../world.js';
export default app => {
  const { w, $, el, stage, store } = app, q = s => document.querySelector(s), view = $('view');
  // One voice. What is said within a moment goes out as one message, a repeat replaces itself, and nothing is said twice.
  const say = el('div', { id: 'say', className: 'sr', role: 'status' }); document.body.append(say); let lines = [], talk = 0;
  app.on('say', (t, key = '') => { t = String(app.t(t)).replace(/\s+/g, ' ').trim().slice(0, 200); if (!t) return; lines = lines.filter(l => l.t !== t && !(key && l.key === key)); lines.push({ t, key }); lines = lines.slice(-4); clearTimeout(talk); talk = setTimeout(() => { say.replaceChildren(...lines.map(l => { const p = el('p'); p.textContent = l.t; return p; })); lines = []; talk = setTimeout(() => say.replaceChildren(), 6000); }, 150); });
  const tell = (t, key) => app.emit('say', t, key);
  // The link: only a change that lasts is worth a word
  let link = null, next = null; setInterval(() => { const now = app.net ? !!app.net.up : null; if (now !== next) { next = now; return; } if (now === link) return; if (now !== null && (link !== null || now)) tell(now ? 'Connected.' : 'The connection is lost. Trying again.', 'link'); link = now; }, 2500);

  // Bars and sheets are redrawn all the time. If the button with the focus goes, the one that took its place gets it.
  const BOX = '#sheet,#strip,#dock,#top,#floors,#turnbar,#guide', FOCUS = 'button:not(:disabled),input,textarea,summary,a[href]', name = e => (e.getAttribute('aria-label') || e.id || e.textContent).replace(/[\d−+]+/g, '').trim();
  const mark = e => { const b = e.closest?.(BOX); if (!b) return null; const l = [...b.querySelectorAll(FOCUS)]; return { e, b, n: name(e), i: l.indexOf(e), same: l.filter(o => name(o) === name(e)).indexOf(e), text: /INPUT|TEXTAREA/.test(e.tagName) && e.type !== 'range' && e.type !== 'checkbox' }; };
  let last = null, opener = null; const shown = e => e.checkVisibility?.({ visibilityProperty: true }) !== false, usable = b => [...b.querySelectorAll(FOCUS)].filter(shown);
  function find(m) { const l = usable(m.b), same = l.filter(e => name(e) === m.n); return same[m.same] || same[0] || (m.b.id === 'sheet' ? l[Math.min(m.i, l.length - 1)] : null); }
  const home = m => m.b.id === 'strip' && (q('#dock .on') || q('#dock [tabindex="0"]')) || view;
  addEventListener('focusin', e => { last = mark(e.target); }); addEventListener('focusout', e => { const t = e.target; queueMicrotask(() => { if (t.isConnected && document.activeElement === document.body) last = null; }); });
  new MutationObserver(() => {
    if (!last || last.e.isConnected || document.activeElement !== document.body) return; const m = last; last = null; if (!m.b.isConnected || m.text && m.b.id !== 'sheet') return; if (m.b.id === 'sheet' && !m.b.open) return;
    (find(m) || (m.b.id === 'sheet' ? m.b.querySelector('h2') : home(m)))?.focus({ preventScroll: true });
  }).observe(document.body, { childList: true, subtree: true });
  const sheet = $('sheet'), meta = q('meta[name=viewport]'), wide = meta.content; app.on('sheet', () => { const e = document.activeElement; if (e !== document.body && !sheet.contains(e)) opener = mark(e); });
  // A sheet may be pinched larger. The board has its own pinch, so there the page stays put, and closing a sheet puts the page back to size.
  new MutationObserver(() => { meta.content = sheet.open ? wide.replace(',maximum-scale=1', '') : wide; }).observe(sheet, { attributeFilter: ['open'] });
  sheet.addEventListener('close', () => { const m = opener, a = document.activeElement; opener = null; if (!m || a !== document.body && a !== m.e && !sheet.contains(a)) return; if (m.e.isConnected && shown(m.e)) return m.e.focus({ preventScroll: true }); if (!m.text) (find(m) || home(m))?.focus({ preventScroll: true }); });

  // The dock is one stop for Tab; arrows walk along it, and along the other bars too
  const dock = $('dock'); dock.setAttribute('role', 'toolbar'); const rove = to => { const l = [...dock.querySelectorAll('button')], at = to || l.find(b => b === document.activeElement) || l.find(b => b.classList.contains('on')) || l[0]; for (const b of l) b.tabIndex = b === at ? 0 : -1; };
  new MutationObserver(() => rove()).observe(dock, { childList: true }); dock.addEventListener('focusin', e => rove(e.target)); rove();
  view.tabIndex = 0; view.setAttribute('role', 'application'); view.setAttribute('aria-description', app.t('Arrow keys move the board. N picks the next mini. More keys are in the menu.'));

  const who = m => `${m.n}, ${m.hp} of ${m.mx} hit points${m.o || !app.isGM ? ', played by ' + app.nameOf(m.o) : ''}`, sees = m => app.isGM || !w.hidden(m, app.me), feet = (a, b) => Math.round(5 * Math.max(Math.hypot(a.x - b.x, a.z - b.z), Math.abs(a.f - b.f) * 2));
  function near(m) { const l = [...w.minis.values()].filter(o => o !== m && sees(o)).sort((a, b) => feet(a, m) - feet(b, m))[0]; return l ? ` ${l.n} is ${feet(l, m)} feet away.` : ''; }
  function nextMini(d) { // your own first, then from left to right
    const l = [...w.minis.values()].filter(sees).sort((a, b) => app.can(b) - app.can(a) || a.x - b.x || a.z - b.z); if (!l.length) return tell('No minis on the board yet.'); const i = l.findIndex(m => m.id === app.selected), m = l[i < 0 ? d > 0 ? 0 : l.length - 1 : (i + d + l.length) % l.length];
    app.select(m.id); stage.orbit.x = m.x; stage.orbit.z = m.z; stage.moveCam(); tell(who(m) + '.' + near(m), 'mini');
  }
  let stepped = 0; function step(dx, dy) { // five feet along the board, whichever way is nearest to where the arrow points
    const m = w.minis.get(app.selected); if (!m) return tell('Pick a mini first, with N.', 'mini'); if (!app.can(m)) return tell(`You cannot move ${m.n}.`, 'mini'); if (Date.now() - stepped < 260 || app.act) return; stepped = Date.now();
    const y = Math.round(stage.orbit.yaw / (Math.PI / 4)) * Math.PI / 4, x = Math.min(W - 0.35, Math.max(0.35, m.x + dx * Math.cos(y) + dy * Math.sin(y))), z = Math.min(W - 0.35, Math.max(0.35, m.z - dx * Math.sin(y) + dy * Math.cos(y))), top = () => stage.view.cut ? stage.view.level : F;
    let s = w.surface(x, z, top()); if (s.b && !s.deck && !stage.view.cut) { app.setLevel(m.f, true); s = w.surface(x, z, top()); } if (Math.hypot(x - m.x, z - m.z) < 0.2) return tell('That is the edge of the board.', 'mini');
    app.walk(m, { x: +x.toFixed(2), z: +z.toFixed(2), f: s.f }); const p = stage.project({ x: m.x, y: s.y, z: m.z }); if (p.x < 60 || p.x > innerWidth - 60 || p.y < 110 || p.y > innerHeight - 170) { stage.orbit.x = m.x; stage.orbit.z = m.z; stage.moveCam(); } tell(`${m.n} moved.` + near(m), 'mini');
  }
  const zoom = k => { stage.orbit.dist *= k; stage.moveCam(); }, turn = a => { stage.orbit.yaw += a; stage.moveCam(); };
  function pan(x, y) { const o = stage.orbit; o.x += x * Math.cos(o.yaw) + y * Math.sin(o.yaw); o.z += -x * Math.sin(o.yaw) + y * Math.cos(o.yaw); stage.moveCam(); }
  const ARROW = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  let keys = 0; addEventListener('keydown', e => {
    const t = e.target, typing = /INPUT|TEXTAREA|SELECT/.test(t.tagName); if (!typing && !/^(Audio|Media|Go|Unid)/.test(e.key)) keys = 1; if (typing || sheet.open || e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains('film')) return;
    const a = ARROW[e.key], bar = t.closest?.(BOX); let did = true;
    if (a && bar && t.matches(':focus-visible') && !e.shiftKey) { const l = usable(bar), i = l.indexOf(t), n = l[(i + (a[0] + a[1]) + l.length) % l.length]; n?.focus(); }
    else if (a) e.shiftKey ? step(...a) : pan(...a);
    else if (e.key === 'Escape') did = app.back();
    else if (e.key === 'PageUp' || e.key === 'PageDown') { app.setLevel(stage.view.level + (e.key === 'PageUp' ? 1 : -1)); tell('Storey ' + (stage.view.level + 1), 'floor'); }
    else if (!store.get('keys', true)) did = false;
    else switch (e.key.toLowerCase()) {
      case 'q': turn(-0.2); break; case 'e': turn(0.2); break; case '+': case '=': zoom(0.85); break; case '-': case '_': zoom(1 / 0.85); break;
      case 'n': nextMini(e.shiftKey ? -1 : 1); break;
      case 'd': if (app.mode !== 'play') app.setMode('play'); q('#strip .go') && app.dicePicked() ? app.rollPool() : q('#dock .die')?.focus(); break;
      default: did = false;
    }
    if (did) e.preventDefault();
  });
  const LIST = [['Tab', 'Go to the next control'], ['Arrows', 'Move the board, or go along a bar'], ['Q and E', 'Turn the board'], ['+ and −', 'Zoom'], ['N', 'Pick the next mini, Shift + N the one before'], ['Shift + arrows', 'Walk the picked mini 5 feet'], ['R', 'Turn the picked mini or object'], ['D', 'Go to the dice, then roll what you picked'], ['Page up, down', 'Storey up or down'], ['Esc', 'Close or let go']];
  app.menu.push(() => { // a phone without a keyboard has no use for this
    if (!keys && !matchMedia('(any-hover: hover) and (any-pointer: fine)').matches) return null; const i = el('input', { type: 'checkbox', id: 'keys', checked: store.get('keys', true), onchange: () => store.set('keys', i.checked) });
    return el('details', { className: 'keys' }, el('summary', { textContent: 'Keyboard' }), el('dl', {}, ...LIST.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })])), el('label', { htmlFor: 'keys', className: 'check' }, i, 'Single letters are shortcuts'));
  });
};
