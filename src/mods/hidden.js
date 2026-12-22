// Rolls behind the screen: the GM's dice stay on this device; the table only hears that something was rolled.
import './hidden.css';
export default app => {
  const { btn, I } = app; let on = !!app.store.get('hideRoll', false);
  Object.defineProperty(app, 'hideRoll', { get: () => on && app.isGM });
  I.veiled = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M3 3h18v2.500h-1.200V20h-5V5.500H9.200V20h-5V5.500H3zM10.800 9h2.400v7h-2.400z"/></svg>';
  const show = () => document.body.classList.toggle('hideroll', app.hideRoll);
  app.rollSide = () => { const b = btn(I.veiled + (on ? 'Hidden' : ''), () => { on = !on; app.store.set('hideRoll', on); show(); app.drawStrip(); app.toast(on ? 'Your rolls are hidden. Only you see them.' : 'Everyone sees your rolls again.'); }, on ? 'on' : '', on ? 'Hidden roll: on' : 'Hidden roll: off'); b.setAttribute('aria-pressed', on); return b; };
  app.msg.hroll = (m, from, gm) => { if (gm && !app.isGM) app.toast('The GM rolls behind the screen.'); };
  app.on('open', show);
};
