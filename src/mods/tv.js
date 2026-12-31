// A screen for everybody: a device that joins with the TV link shows the board without any controls, and the game master's device moves its camera.
// It joins like a player who has no mini, with a key and a memory of its own (see TV in main.js), so it sees what players see: no fog lifted, no secrets.
//   cam = { m: 'follow' | 'stay' | 'wander', b: 1 for a dark screen, x, z, y: yaw, e: tilt, d: distance, p: 1 when held upright, l: storey looked into, or -1 }
import './tv.css';
const WAYS = { follow: 'Follows me', stay: 'Stays put', wander: 'Wanders by itself' };
export default app => {
  const { el, btn, I, $, stage, store } = app; I.tv = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M2 4h20v13H2zm2.500 2.500v8h15v-8zM7.500 18.500h9V21h-9z"/></svg>';
  if (app.tv) return screen();

  // The game master's side ----------------------------------------------------------
  let way = 'follow', dark = 0, sig = '', at = 0; const r2 = v => Math.round(v * 100) / 100, tvs = () => [...app.people.values()].filter(p => p.tv).length; app.tvs = tvs;
  const tell = force => {
    if (!app.isGM || !app.net || !tvs()) return; const move = way === 'follow' && app.mode === 'play' && !app.film, c = { m: way, b: dark, ...(move || !sig ? app.myView() : {}) }, s = JSON.stringify(c), t = Date.now();
    if (s === sig && !force && t - at < 9000) return; sig = s; at = t; app.send({ t: 'cam', ...c });
  };
  /** For the AI helper. o: { way, dark, x, z }: with a place the TV goes there and stays. */
  app.tvSet = o => { if (!tvs()) throw new Error('No TV is connected. The GM can connect one under Tools, TV.'); if (typeof o.dark === 'boolean') dark = +o.dark; if (Object.hasOwn(WAYS, o.way)) way = o.way; if (Number.isFinite(o.x) && Number.isFinite(o.z)) { way = 'stay'; sig = JSON.stringify({ m: way, b: dark }); at = Date.now(); app.send({ t: 'cam', m: way, b: dark, ...app.myView(), x: r2(o.x), z: r2(o.z), e: 0, d: 10, p: 0, l: -1 }); } else tell(true); };
  setInterval(tell, 350); app.on('scene', () => setTimeout(() => tell(true), 300)); app.on('open', () => { way = 'follow'; dark = 0; sig = ''; });
  app.tvSheet = () => {
    if (!app.net) app.goLive(); const link = app.linkOf() + '&tv=1', qr = el('div', { className: 'qr' }), st = el('p', { role: 'status' }), out = el('input', { readOnly: true, value: link, 'aria-label': 'TV link', className: 'fill', onfocus: e => e.target.select() }), cp = btn('Copy', async () => { try { await navigator.clipboard.writeText(link); cp.textContent = app.t('Copied'); } catch { out.focus(); out.select(); } }, 'btn go');
    import('qrcode-generator').then(({ default: code }) => { const q = code(0, 'M'); q.addData(link); q.make(); qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }, () => qr.remove());
    const ways = el('div', { className: 'line tvline', role: 'group', 'aria-label': 'Camera of the TV' }), draw = () => { st.textContent = app.t(tvs() ? 'A TV is connected.' : 'No TV is connected yet.'); ways.replaceChildren(...Object.entries(WAYS).map(([k, n]) => { const b = btn(n, () => { way = k; draw(); tell(true); }, 'btn'); b.setAttribute('aria-pressed', way === k); return b; }), (() => { const b = btn('Dark screen', () => { dark = dark ? 0 : 1; draw(); tell(true); }, 'btn'); b.setAttribute('aria-pressed', !!dark); return b; })()); };
    app.sheet('On a TV', st, el('h3', { textContent: 'Camera' }), ways, el('p', { textContent: 'While you build, the TV keeps the last picture.' }), el('h3', { textContent: 'Connect' }), el('p', { textContent: 'Open this link on the device that is plugged into the TV. It shows what players see, without buttons.' }), qr, el('div', { className: 'line' }, out, cp), navigator.share ? btn('Share link', () => navigator.share({ title: 'Wyrdwood', url: link }).catch(() => {}), 'btn') : null); draw(); const t = setInterval(() => { if (!st.isConnected || !$('sheet').open) return clearInterval(t); st.textContent = app.t(tvs() ? 'A TV is connected.' : 'No TV is connected yet.'); }, 1000);
  };
  app.tools.push({ id: 'tv', icon: 'tv', name: 'TV', gm: true, about: 'Show the board on a TV, with a camera that you move.', open: app.tvSheet });
  app.invite.push(() => app.isGM ? [btn('Show it on a TV', app.tvSheet, 'btn')] : null);

  // The screen itself -------------------------------------------------------------------
  function screen() {
    document.body.classList.add('tv'); let to = null, way = 'follow', busy = 0, lock = null, level; const curtain = el('div', { id: 'curtain' }, el('img', { src: './logo.svg', alt: '' })); document.body.append(curtain);
    const wake = async () => { try { if (!document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen'); } catch { /* not on this device */ } }; document.addEventListener('visibilitychange', wake); wake();
    const go = btn('Tap for sound and full screen', () => { go.remove(); app.sound.wake(); wake(); document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); }); go.id = 'tvgo'; document.body.append(go);
    const stop = () => { if (app.film && !document.getElementById('card')) document.getElementById('veil')?.click(); };
    app.msg.cam = (m, from, gm) => {
      if (!gm) return; way = Object.hasOwn(WAYS, m.m) ? m.m : 'follow'; curtain.classList.toggle('on', m.b === 1); if (way !== 'wander') stop();
      const v = app.cleanView(m); if (v) { to = v; if (!app.film && v.l !== level) { level = v.l; if (level >= 0) app.setLevel(level, true); else stage.setView({ level: 0, cut: false }); } }
    };
    app.msg.view = (m, from, gm) => { if (gm) { busy = Date.now() + 12000; stop(); app.msg.cam({ ...m, m: way, b: curtain.classList.contains('on') ? 1 : 0 }, from, gm); } }; // the TV comes along too
    app.msg.gaze = (m, from, gm) => { if (gm) { busy = Date.now() + 12000; stop(); to = null; level = undefined; app.gaze(m); } };
    app.on('scene', () => { level = undefined; }); app.on('tale', (e, live) => { if (!live) return; busy = Date.now() + 9000; stop(); if (e.k === 'note' && !e.to) page(e); }); app.on('landed', () => { busy = Date.now() + 7000; }); app.stopPage = () => document.getElementById('tvpage')?.remove();
    function page(e) { app.stopPage(); const t = app.inMine(e.t, e.l), b = el('div', { id: 'tvpage' }); if (e.h) { const h = el('b'); h.textContent = app.inMine(e.h, e.l); b.append(h); } b.append(document.createTextNode(t)); document.body.append(b); setTimeout(() => b.remove(), 7000 + t.length * 65); }
    const hush = app.msg.hush; app.msg.hush = (m, from, gm) => { if (gm) app.stopPage(); (hush || app.hushed)?.(m, from, gm); };
    let t0 = performance.now(); const step = t => {
      requestAnimationFrame(step); const dt = Math.min(0.1, (t - t0) / 1000); t0 = t; if (way === 'wander' && !app.film && Date.now() > busy && app.w.v && stage.ready) { app.cinema(); return; } if (!to || app.film || way === 'wander' && Date.now() > busy) return;
      const o = stage.orbit, k = stage.calm ? 1 : 1 - Math.exp(-dt * 3.2), turn = Math.atan2(Math.sin(to.yaw - o.yaw), Math.cos(to.yaw - o.yaw)); if (Math.hypot(to.x - o.x, to.z - o.z) + Math.abs(turn) + Math.abs(to.dist - o.dist) * 0.2 + Math.abs(to.tilt - o.tilt) < 0.004) return;
      o.x += (to.x - o.x) * k; o.z += (to.z - o.z) * k; o.yaw += turn * k; o.tilt += (to.tilt - o.tilt) * k; o.dist += (to.dist - o.dist) * k; stage.moveCam(); stage.poke?.(); stage.dirty = true;
    }; requestAnimationFrame(step);
  } void store;
};
