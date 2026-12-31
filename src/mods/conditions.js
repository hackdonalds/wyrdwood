// Conditions on minis: small badges by the name on the board, a sheet to set them. How they change the mini itself is in afflict.js. They travel as `cd` (a short list of numbers) with the stamp `ct`, next to a mini's base.
import './conditions.css';
import { CONDITIONS } from '../world.js';
const p = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`;
const CONDS = [ // the drawings, in the order of the names
  p('M12 2c4 5 7 8.500 7 12.500a7 7 0 0 1-14 0C5 10.500 8 7 12 2zM9.500 12a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200zm5 2.500a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200z'), // Poisoned
  p('M10.90 2.00L13.10 2.00L13.10 12.00L10.90 12.00zM8.10 2.70L12.00 6.60L15.90 2.70L15.90 5.40L12.00 9.30L8.10 5.40zM20.11 6.05L21.21 7.95L12.55 12.95L11.45 11.05zM18.10 3.97L16.68 9.30L22.00 10.73L19.67 12.08L14.34 10.65L15.77 5.32zM21.21 16.05L20.11 17.95L11.45 12.95L12.55 11.05zM22.00 13.27L16.68 14.70L18.10 20.03L15.77 18.68L14.34 13.35L19.67 11.92zM13.10 22.00L10.90 22.00L10.90 12.00L13.10 12.00zM15.90 21.30L12.00 17.40L8.10 21.30L8.10 18.60L12.00 14.70L15.90 18.60zM3.89 17.95L2.79 16.05L11.45 11.05L12.55 12.95zM5.90 20.03L7.32 14.70L2.00 13.27L4.33 11.92L9.66 13.35L8.23 18.68zM2.79 7.95L3.89 6.05L12.55 11.05L11.45 12.95zM2.00 10.73L7.32 9.30L5.90 3.97L8.23 5.32L9.66 10.65L4.33 12.08z').replace('evenodd', 'nonzero'), // Frozen
  p('M12 1.500l2.600 6.900 7.400.300-5.800 4.600 2 7.200L12 16.400l-6.200 4.100 2-7.200L2 8.700l7.400-.300z'), // Stunned
  p('M8 3a5 5 0 0 1 5 5v2h-2.800V8a2.200 2.200 0 0 0-4.400 0v4a2.200 2.200 0 0 0 2.200 2.200V17A5 5 0 0 1 3 12V8a5 5 0 0 1 5-5zm8 4a5 5 0 0 1 5 5v4a5 5 0 0 1-10 0v-2h2.800v2a2.200 2.200 0 0 0 4.400 0v-4A2.200 2.200 0 0 0 16 9.800z'), // Restrained
  p('M12 2a9 9 0 0 1 9 9v11l-3-2.500-3 2.500-3-2.500L9 22l-3-2.500L3 22V11a9 9 0 0 1 9-9zM8.500 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 13.500a2 2.400 0 1 0 0 4.800 2 2.400 0 0 0 0-4.800z'), // Frightened
  p('M12 21.500C5 15.500 2 12.500 2 8.500A5.500 5.500 0 0 1 12 5.300 5.500 5.500 0 0 1 22 8.500c0 4-3 7-10 13z'), // Charmed
  p('M4.300 2.500l17.200 17.200-1.800 1.800-3.500-3.500c-1.300.600-2.700 1-4.200 1-5 0-8.500-4-10-7a15 15 0 0 1 4.200-5L2.500 4.300zM12 5c5 0 8.500 4 10 7a15 15 0 0 1-3 4L9.500 5.400C10.300 5.100 11.100 5 12 5z'), // Blinded
  p('M10 2h4v2.600h-4zM16.500 3.200l3 2.600-1.700 2-3-2.600zM19 9.500h2.600v4H19zM17.800 15.600l1.900 1.800-2.800 2.900-1.800-1.800zM10 19.400h4V22h-4zM7 18.500l-1.900 1.800-2.700-2.900 1.800-1.800zM2.400 9.500H5v4H2.400zM4.500 5.800l3-2.600 1.700 2-3 2.600z'), // Invisible
  p('M3 4h9v2.300L6.800 12H12v2.600H3v-2.300l5.200-5.700H3zM14 12h7.500v2L17.300 18.700h4.200V21H14v-2l4.200-4.700H14z'), // Unconscious
  p('M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2.700a7.300 7.300 0 1 0 0 14.600 7.300 7.300 0 0 0 0-14.600zM12 8.500a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7z'), // Concentrating
  p('M10.300 2h3.400v5.800H20v3.400h-6.300V22h-3.400V11.200H4V7.800h6.300z'), // Blessed
  p('M12.500 2c.500 3.500 6 6 6 12a6.500 6.500 0 0 1-13 0c0-2.500 1-4.500 2.500-5.800 0 1.500.500 2.600 1.500 3.200C9.500 8 10.500 4.500 12.500 2z'), // Burning
].map((d, i) => [CONDITIONS[i], d]);
export default app => {
  const { w, el, btn, I } = app; I.conds = p('M12 2l8.500 3.200v6.300c0 5-3.500 8.700-8.500 10.500-5-1.800-8.500-5.500-8.500-10.500V5.200zM10.800 6.500v6h2.400v-6zm0 8v2.500h2.400v-2.500z');
  const names = m => (m.cd || []).map(i => CONDS[i][0]).join(', ');
  app.condBadges = (m, max = 3) => { const l = m.cd || []; if (!l.length) return null; return el('div', { className: 'cds' }, ...l.slice(0, max).map(i => el('i', { html: CONDS[i][1], className: 'cd c' + i, title: CONDS[i][0] })), l.length > max ? el('b', { textContent: '+' + (l.length - max) }) : null); };
  function flip(m, i) { if (!app.can(m)) return; const s = new Set(m.cd || []); s.has(i) ? s.delete(i) : s.add(i); m.cd = s.size ? [...s].sort((a, b) => a - b) : undefined; m.ct = Math.max(Date.now(), (m.ct || 0) + 1); app.send({ t: 'look', id: m.id, ...app.look(m) }); app.persist(); app.stage.syncMinis(); app.stage.dirty = true; app.drawStrip(); }
  app.setConds = (m, l) => { m.cd = l.length ? [...new Set(l)].sort((a, b) => a - b) : undefined; m.ct = Math.max(Date.now(), (m.ct || 0) + 1); app.send({ t: 'look', id: m.id, ...app.look(m) }); app.persist(); app.stage.syncMinis(); app.stage.dirty = true; app.drawStrip(); };
  let show = null; // redraws the open sheet when somebody else changes the mini
  function open(id) {
    const box = el('div', { className: 'cdgrid' }); let was;
    show = () => { if (!box.isConnected || !app.$('sheet').open) return show = null; const m = w.minis.get(id); if (!m || !app.can(m)) { show = null; return app.$('sheet').close(); } const sig = String(m.cd); if (sig === was) return; was = sig; const at = [...box.children].indexOf(document.activeElement); box.replaceChildren(...CONDS.map(([n, svg], i) => { const on = !!m.cd?.includes(i), b = btn(svg + `<span>${n}</span>`, () => { flip(w.minis.get(id), i); show?.(); if (i === 7 && w.minis.get(id)?.cd?.includes(7)) app.toast(app.isGM ? 'Now only you and its player see it.' : 'Now only you and the GM see it.', 3500); }, on ? 'on' : ''); b.setAttribute('aria-pressed', on); return b; })); box.children[at]?.focus({ preventScroll: true }); };
    app.sheet(w.minis.get(id).n + ': conditions', box); show();
    const m = w.minis.get(id), r = app.stage.minis.get(id), y = r && app.stage.project(r.root.position, 0.6).y, d = app.$('sheet').getBoundingClientRect(); if (r && innerWidth >= innerHeight && d.height > innerHeight * 0.8 && d.left > innerWidth * 0.3) { app.lookAt(m); const c = app.stage.cam, back = () => { c.clearViewOffset(); app.stage.moveCam(); }; c.setViewOffset(innerWidth, innerHeight, (innerWidth - d.left) / 2, 0, innerWidth, innerHeight); app.stage.moveCam(); app.$('sheet').addEventListener('close', back, { once: true }); addEventListener('resize', back, { once: true }); } /* beside the panel */ else if (r && innerWidth < innerHeight && (y > innerHeight - d.height - 40 || y < 120)) app.lookAt(m); // the mini stays in sight above the panel
  }
  app.hero.push((m, mine) => { const f = document.createDocumentFragment(); if (m.cd?.length) f.append(el('span', { className: 'cdl', textContent: names(m) })); if (mine) f.append(btn(I.conds + '<span>Conditions</span>', () => open(m.id), 'cdb', 'Conditions')); return f; });
  app.on('frame', () => {
    show?.(); for (const m of w.minis.values()) { const t = app.tags.get(m.id); if (!t) { if (m.cd) app.stage.dirty = true; continue; } const k = String(m.cd || ''); if ((t.cd || '') === k) continue; t.cd = k; t.e.querySelector('.cds')?.remove(); const b = app.condBadges(m); if (b) t.e.prepend(b); }
  });
};
