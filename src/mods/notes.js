// The GM's notebook: free text for the scene and a note per mini. It lives in app.secret, so it never goes over the network.
import './notes.css';
export default app => {
  const { w, el, btn, I } = app; I.notes = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M6 2.500h13v19H6A2.500 2.500 0 0 1 3.500 19V5A2.500 2.500 0 0 1 6 2.500zM8.500 6v2.400h7.500V6zm0 4.500v2.400h7.500v-2.400zM6 17.500a.800.800 0 0 0 0 1.600h10.500v-1.600z"/></svg>';
  let all = '', by = new Map(); const text = (s, n) => typeof s === 'string' ? s.slice(0, n) : '';
  app.secret.notes = {
    pack() { for (const id of by.keys()) if (!w.minis.has(id)) by.delete(id); return all || by.size ? { s: all, m: [...by] } : null; }, // a note goes with its mini
    load(d) { all = text(d?.s, 20000); by = new Map((Array.isArray(d?.m) ? d.m.slice(0, 200) : []).filter(q => Array.isArray(q) && typeof q[0] === 'string' && q[0].length <= 12 && text(q[1], 4000)).map(q => [q[0], text(q[1], 4000)])); },
  };
  app.notes = { get: id => id ? by.get(id) || '' : all, set(v, id) { v = String(v).slice(0, id ? 4000 : 20000); if (!id) all = v; else if (v.trim()) by.set(id, v); else by.delete(id); app.keep(); app.drawStrip(); } }; // for the AI helper
  const area = (id, value, max, hint, f) => el('textarea', { id, value, maxLength: max, placeholder: hint, className: 'note', oninput: e => { f(e.target.value); app.persist(); } }), only = () => el('p', { className: 'only', textContent: 'Only on this device. Players never see your notes. They save as you type.' });
  function miniNote(id) { const m = w.minis.get(id); if (!m || !app.isGM) return; app.sheet('Note on ' + m.n, only(), el('label', { htmlFor: 'nmini', textContent: 'Note' }), area('nmini', by.get(id) || '', 4000, 'What only you know about this mini', v => v.trim() ? by.set(id, v) : by.delete(id))); app.$('sheet').addEventListener('close', () => app.drawStrip(), { once: true }); }
  function open() {
    const l = [...by].filter(([id]) => w.minis.has(id)); app.sheet('Notes', only(), el('label', { htmlFor: 'nall', textContent: 'This scene' }), area('nall', all, 20000, 'Plans, secrets, names to remember', v => { all = v; }), el('h3', { textContent: 'Notes on minis' }),
      ...(l.length ? l.map(([id, t]) => { const b = btn('<b></b><span></span>', () => miniNote(id), 'noted'); b.firstChild.textContent = app.t(w.minis.get(id).n); b.lastChild.textContent = app.t(t); return b; }) : [el('p', { textContent: 'None yet. Pick a mini on the board and tap its notebook to write one.' })]));
  }
  app.tools.push({ book: open, id: 'notes', icon: 'notes', name: 'Notes', gm: true, about: 'Private notes that stay on this device.', strip() { queueMicrotask(() => { if (app.playTool === 'notes') { app.pickTool(null); open(); } }); return []; } }); // straight to the book
  app.hero.push(m => { if (!app.isGM) return null; const b = btn(I.notes + '<span>Note</span>', () => miniNote(m.id), 'ntb' + (by.has(m.id) ? ' has' : ''), by.has(m.id) ? 'Read your note' : 'Write a note'); b.dataset.more = 1; return b; });
};
