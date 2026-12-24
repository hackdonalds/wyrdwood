// Better voices for English: offered once, fetched when somebody wants them, and taken off again as easily.
import './voices.css';
import * as mouth from '../voice/mouth.js';
import { hush, speak } from '../ai/voice.js';
export default app => {
  const { el, btn, store, lang, I } = app; let far = -1; const boxes = new Set(), draw = () => { for (const b of boxes) b.isConnected ? fill(b) : boxes.delete(b); };
  const get = async () => { if (far >= 0) return; far = 0; draw(); const ok = await mouth.get(k => { far = k; for (const b of boxes) { const p = b.querySelector('progress'); if (p) p.value = k; } }); far = -1; draw(); if (ok) { app.toast('The new voices are ready.'); test(); } else app.toast('The voices could not be fetched. Check your connection and try again.', 6000); };
  const test = () => { hush(); speak('Good evening, traveller. Come in, come in! The night is no friend of yours.', { n: 'bill', m: 'excited' }, 'en', app.sound.vol || 0.8); };
  function fill(b) {
    const s = mouth.status(); if (far >= 0) return b.replaceChildren(el('p', { textContent: 'Fetching the voices…' }), el('progress', { max: 1, value: far, 'aria-label': 'Fetching the voices…' }));
    if (s === 'none') return b.replaceChildren(el('p', { textContent: `Better voices: twelve people who can laugh, rage and tremble. Free, made on this device, also without internet.` }), btn(`Get the voices (${mouth.SIZE} MB)`, get, 'btn go'));
    if (s === 'old') return b.replaceChildren(el('p', { textContent: 'The voices show much more feeling now. Until you update them, the voices of this device speak.' }), btn('Update the voices (13 MB)', get, 'btn go'));
    const use = el('input', { type: 'checkbox', id: 'mouth' + b.dataset.n, checked: s === 'here', onchange: () => { mouth.use(use.checked); draw(); } }); b.replaceChildren(el('label', { htmlFor: use.id, className: 'check' }, use, 'Better voices'), el('div', { className: 'line' }, s === 'here' ? btn(I.loud + 'Listen', test, 'btn') : null, btn('Remove them', async () => { await mouth.remove(); draw(); app.toast('The voices are off this device.'); }, 'btn')), el('small', { className: 'soft', textContent: 'MakoraTTS and Kyutai Pocket TTS, CC BY 4.0' }));
  }
  let n = 0; app.moreVoices = () => { if (!mouth.able || lang !== 'en') return null; const b = el('div', { className: 'mouth' }); b.dataset.n = n++; boxes.add(b); fill(b); return b; };
  app.menu.push(() => { const b = app.moreVoices(); return b ? [el('h3', { textContent: 'Voices' }), b] : null; });
  if (mouth.able && lang === 'en' && mouth.status() === 'old') app.on('open', () => { if (store.get('mouthnew') === 2) return; store.set('mouthnew', 2); setTimeout(() => { const b = btn(I.speak + '<span></span>', () => { b.closest('#toast>div')?.remove(); get(); }, 'letter'); b.lastChild.textContent = app.t('More feeling in the voices: update (13 MB)'); app.toast([b], 12000, 'give'); }, 4000); });
  // Said once, after somebody has heard a character speak with the voice of the device.
  app.on('spoken', () => { if (!mouth.able || lang !== 'en' || mouth.status() !== 'none' || far >= 0 || store.get('mouthsaid') || !navigator.onLine) return; store.set('mouthsaid', 1); const b = btn(I.speak + '<span></span>', () => { b.closest('#toast>div')?.remove(); get(); }, 'letter'); b.lastChild.textContent = app.t(`Get better voices (${mouth.SIZE} MB)`); app.toast([b], 12000, 'give'); });
};
