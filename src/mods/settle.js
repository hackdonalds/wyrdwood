// On the Home Screen of an iPhone or iPad the page can come back from another app too short, with a bare strip where the status bar is: iOS
// has worked out the page as if it had to stay clear of that bar. Asking for the whole screen a second time makes it work it out again.
export default () => {
  const meta = document.querySelector('meta[name=viewport]'), apple = navigator.standalone === true; if (!meta || !apple) return;
  const whole = meta.content, tall = new Map(); let turn = 0; const note = () => tall.set(innerWidth, Math.max(tall.get(innerWidth) || 0, innerHeight)); note();
  const typing = () => document.activeElement?.matches('input,textarea,select'); // the keyboard makes the page shorter too, and rightly so
  // How tall it should be: as tall as it was before at this width, or else the screen, unless it only has a part of it
  const full = () => { const a = screen.width, b = screen.height, w = innerWidth; return Math.max(tall.get(w) || 0, w === a ? b : w === b ? a : 0); };
  const short = () => !document.hidden && !typing() && full() - innerHeight > 8 || !typing() && (scrollY !== 0 || (visualViewport?.offsetTop || 0) > 1);
  function nudge() {
    const me = ++turn; meta.content = whole.replace('viewport-fit=cover', 'viewport-fit=contain'); document.documentElement.style.height = 'calc(100% + 1px)';
    requestAnimationFrame(() => requestAnimationFrame(() => { if (me !== turn) return; meta.content = whole; document.documentElement.style.height = ''; scrollTo(0, 0); dispatchEvent(new Event('resize')); }));
  }
  let left = []; const back = () => { if (document.hidden) return; for (const t of left) clearTimeout(t); left = [60, 400, 1000, 2200].map(ms => setTimeout(() => { if (short()) nudge(); else note(); }, ms)); }; // iOS takes its time, so it is looked at more than once; a screen that really is shorter is left alone after that
  document.addEventListener('visibilitychange', back); addEventListener('pageshow', back); addEventListener('orientationchange', back); addEventListener('focusout', back); back();
};
