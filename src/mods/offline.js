// Wyrdwood as an app: opens without a network, says when a new version is ready, and can be put on the home screen.
import './offline.css';
export default function (app) {
  const { el, btn } = app, sw = (() => { try { return navigator.serviceWorker; } catch { return null; } })(), mine = document.querySelector('meta[name=version]')?.content;

  // A new version ---------------------------------------------------------------
  let note = null; const reload = w => {
    try { if (app.table) app.saveHere(); } catch (e) { console.warn(e); }
    let gone = false; const go = () => { if (!gone) { gone = true; location.reload(); } }; sw.addEventListener('controllerchange', go); setTimeout(go, 3000); w.postMessage('go');
  };
  const tell = w => { note?.remove(); note = el('div', { id: 'fresh', role: 'status' }, el('span', { textContent: 'A new version is ready' }), btn('Reload', () => reload(w), 'btn go'), btn(app.I.x, () => { note.remove(); note = null; }, '', 'Not now')); document.body.append(note); };
  // The page itself may be new already, as it comes from the network first: then the new worker just takes over.
  const ready = w => { const c = new MessageChannel(); c.port1.onmessage = e => { c.port1.close(); if (e.data === mine) w.postMessage('go'); else tell(w); }; w.postMessage('version', [c.port2]); };
  const watch = r => {
    const come = w => { if (!w) return; const see = () => { if (w.state === 'installed' && r.active) ready(w); }; w.addEventListener('statechange', see); see(); };
    if (r.waiting) come(r.waiting); come(r.installing); r.addEventListener('updatefound', () => come(r.installing));
    let last = Date.now(); const look = () => { if (document.hidden || !navigator.onLine || Date.now() - last < 18e5) return; last = Date.now(); r.update().catch(() => {}); }; document.addEventListener('visibilitychange', look); setInterval(look, 6e5); // an installed app can stay open for days
  };
  const start = async () => {
    try {
      watch(await sw.register('./sw.js', { scope: './', updateViaCache: 'none' })); await sw.ready; if (!sw.controller) await new Promise(ok => sw.addEventListener('controllerchange', ok, { once: true }));
      for (const e of performance.getEntriesByType('resource')) if (/\/sound\/\w+\.mp3$/.test(e.name)) fetch(e.name).catch(() => {}); // heard before the worker was there
    } catch { /* an embedded preview, http or a private window: the game works, only not offline */ }
  };
  if (sw && import.meta.env.PROD && (!navigator.webdriver || new URLSearchParams(location.search).has('offline'))) start();

  // On the home screen ----------------------------------------------------------
  let ask = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; }); addEventListener('appinstalled', () => { ask = null; });
  const ua = navigator.userAgent, installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, apple = (/iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1) && /Version\/.*Safari\//.test(ua) && window.top === window;
  app.menu.push(() => {
    if (installed()) return null;
    if (ask) { const b = btn('Install Wyrdwood', async () => { const q = ask; ask = null; b.disabled = true; try { await q.prompt(); } catch { /* the browser said no */ } b.remove(); }, 'btn install'); return b; }
    return apple ? [el('h3', { textContent: 'Install Wyrdwood' }), el('p', { textContent: 'Tap Share, then Add to Home Screen.' })] : null;
  });
}
