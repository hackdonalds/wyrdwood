// When a player arrives, the GM gets a slip with the minis nobody plays yet: one tap hands one over.
import './welcome.css';
export default app => {
  const { w, el, btn, I } = app, slip = el('div', { id: 'offer', className: 'plank', hidden: true, role: 'group', 'aria-label': 'Hand out a mini' }); document.body.append(slip); let line = [];
  const has = k => [...w.minis.values()].some(m => m.o === k), spare = () => [...w.minis.values()].filter(m => !m.o && m.hp > 0);
  app.on('joined', k => { if (!app.isGM || has(k) || !spare().length) return; line = [...line.filter(q => q !== k), k]; draw(); });
  let sig = ''; function draw() {
    line = line.filter(k => app.people.has(k) && !has(k)); const k = line[0], l = spare(); slip.hidden = !k || !l.length || app.mode !== 'play' || app.film || app.$('sheet').open || app.playTool || app.selected || app.dicePicked() || app.act; // only when the GM is doing nothing else
    const now = slip.hidden ? '' : k + app.nameOf(k) + l.map(m => m.id + m.n + m.k).join(); if (now === sig) return place(); sig = now; if (!now) return slip.replaceChildren();
    slip.replaceChildren(el('div', { className: 'vs' }, el('b', { textContent: `Give ${app.nameOf(k)} a mini` }), btn(I.x, () => { line.shift(); draw(); }, '', 'Not now')), el('div', { className: 'give' }, ...l.map(m => { const b = btn(`<span class="token" style="--c:${m.c}"><img alt="" draggable="false" src="${app.thumb(m.k)}"></span><b></b>`, () => { app.assign(m, k); line.shift(); draw(); }, '', `${m.n} for ${app.nameOf(k)}`); b.querySelector('b').textContent = app.t(m.n); return b; }))); place();
  }
  const place = () => { if (!slip.hidden) slip.style.bottom = innerHeight - app.deck() + 8 + 'px'; }; app.on('frame', () => { if (line.length || !slip.hidden) draw(); }); app.on('strip', () => draw()); app.on('sheet', () => queueMicrotask(draw)); app.$('sheet').addEventListener('close', () => draw()); app.on('open', () => { line = []; draw(); });
};
