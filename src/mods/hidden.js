// Rolls behind the screen: the GM's dice stay on this device; the table only hears that something was rolled.
import './hidden.css';
export default app => {
  const { btn, I } = app; let on = !!app.store.get('hideRoll', false);
  Object.defineProperty(app, 'hideRoll', { get: () => on && app.isGM });
  I.veiled = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M4.300 2.500l17.200 17.200-1.800 1.800-3.500-3.500c-1.300.600-2.700 1-4.200 1-5 0-8.500-4-10-7a15 15 0 0 1 4.200-5L2.500 4.300zM12 5c5 0 8.500 4 10 7a15 15 0 0 1-3 4L9.500 5.400C10.300 5.100 11.100 5 12 5z"/></svg>';
  const show = () => document.body.classList.toggle('hideroll', app.hideRoll);
  app.rollSide = () => { const b = btn(I.veiled + ('<span class="hr">Hidden</span>'), () => { on = !on; app.store.set('hideRoll', on); show(); app.drawStrip(); app.toast(on ? 'Your rolls are hidden. Only you see them.' : 'Everyone sees your rolls again.'); }, on ? 'on' : '', on ? 'Hidden roll: on' : 'Hidden roll: off'); b.setAttribute('aria-pressed', on); return b; };
  app.setHidden = v => { on = !!v; app.store.set('hideRoll', on); show(); app.drawStrip(); };
  app.msg.hroll = (m, from, gm) => { if (gm && !app.isGM) app.toast('The GM rolls behind the screen.'); };
  app.on('open', show);
};
