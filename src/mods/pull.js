// Panels go away when they are dragged down, as well as by their X: sheets, the notes and the helper's panel close, and the panel of a mini lets go of it.
const FAR = 84, QUICK = 0.55;
export default app => {
  if (app.tv) return; const { $ } = app, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const KEEP = 'input[type=range],textarea,select,.bag,.life button:not(.hp),canvas'; // things that are dragged themselves, or held down
  const scrolled = (e, top) => { for (let n = e; n; n = n.parentElement) { if (n.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true; if (n === top) return false; } return false; };
  const PANELS = [
    ['dialog[open]', () => $('sheet').close()],
    ['#script', () => app.closeScript()],
    ['#agent', p => p.querySelector('header button:last-of-type')?.click()],
    ['#strip .hero', () => app.select(null)],
    ['#strip .jb', () => app.pickTool(null)],
    ['#strip .toolbox', () => app.pickTool(null)],
  ];
  let d = null; const find = e => { for (const [q, close] of PANELS) { const p = e.closest?.(q); if (p) return { p, q, close }; } return null; };
  const live = () => d && (d.p.isConnected ? d.p : d.p = document.querySelector(d.q)); // the strip may be drawn anew under the finger
  const drop = back => { const p = live(); if (p) { p.style.transition = back && !calm.matches ? 'translate .18s ease-out' : ''; p.style.translate = ''; if (back) setTimeout(() => { p.style.transition = ''; }, 200); } d = null; };
  addEventListener('touchstart', e => { if (d) return drop(true); if (e.touches.length > 1) return; const t = e.target, f = t.closest && !t.closest(KEEP) && find(t); if (!f || t === document.activeElement && t.matches('input') || scrolled(t, f.p)) return; const q = e.touches[0]; d = { ...f, x: q.clientX, y: q.clientY, on: false, l: q.clientY, t: e.timeStamp, v: 0 }; }, { passive: true });
  addEventListener('touchmove', e => {
    if (!d) return; if (e.touches.length > 1) return drop(true); const q = e.touches[0], dy = q.clientY - d.y, dx = q.clientX - d.x;
    if (!d.on) { if (Math.hypot(dx, dy) < 7) { if (dy > 0 && dy > Math.abs(dx) && e.cancelable) e.preventDefault(); return; } if (dy <= Math.abs(dx) * 1.2 || !e.cancelable) { d = null; return; } d.on = true; } // up or sideways is a scroll
    e.preventDefault(); const dt = Math.max(1, e.timeStamp - d.t); d.v = d.v * 0.4 + (q.clientY - d.l) / dt * 0.6; d.l = q.clientY; d.t = e.timeStamp; const p = live(); if (p) { p.style.transition = 'none'; p.style.translate = `0 ${Math.max(0, dy)}px`; }
  }, { passive: false });
  addEventListener('touchend', e => { if (!d) return; if (!d.on) { d = null; return; } const dy = d.l - d.y, go = dy > FAR || dy > 28 && d.v > QUICK && e.timeStamp - d.t < 80, p = live(), { close } = d; app.eatClick(); if (!go || !p) return drop(true); d = null; const end = () => { p.style.transition = p.style.translate = ''; close(p); }; if (calm.matches) return end(); p.style.transition = 'translate .16s ease-in'; p.style.translate = `0 ${innerHeight - p.getBoundingClientRect().top + dy}px`; setTimeout(end, 150); }, { passive: true });
  addEventListener('touchcancel', () => { if (d) drop(true); }, { passive: true });
};
