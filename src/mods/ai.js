// Describe a scene and get a map, made by ChatGPT. Nothing is sent from here: the request is copied, the GM pastes it in ChatGPT, and the answer comes back the same way.
import './ai.css';
import { RULES, readPlan, fromPlan } from '../maps/plan.js';
const BAD = 'That is not a complete map. Copy the whole answer from ChatGPT and try again, or ask again.';

export default function (app) {
  const { el, btn, store } = app; let busy = false; if (store.get('ai', null)) store.set('ai', null); // the key to a helper, from when there was one
  let wish = String(store.get('ai.wish', '')).slice(0, 2000);
  const p = t => el('p', { textContent: t }), note = () => el('p', { className: 'aisay', role: 'status' }), field = (id, label, props) => [el('label', { htmlFor: id, textContent: label }), el(props.rows ? 'textarea' : 'input', { id, autocomplete: 'off', className: props.rows ? 'note' : 'aiin', ...props })];
  const link = (href, t, cls = '') => el('a', { href, target: '_blank', rel: 'noopener noreferrer', textContent: t, className: cls }), acts = (...k) => el('div', { className: 'line' }, ...k);

  // The clipboard. Copying is done at once, before another tab takes the focus; pasting asks the phone, and where that is refused the field is there to paste in by hand.
  function copy(text) { const t = el('textarea', { value: text, readOnly: true, className: 'aicopy' }); app.$('sheet').append(t); t.select(); t.setSelectionRange(0, text.length); let ok = false; try { ok = document.execCommand('copy'); } catch { /* said by the caller */ } t.remove(); return ok; }
  const paste = async () => { try { return (await navigator.clipboard.readText()).trim(); } catch { return ''; } };
  // A field with one button that pastes and goes on. What is typed in the field by hand wins.
  function pasted(id, label, props, name, out, go) {
    const f = field(id, label, props), i = f[1];
    return [...f, acts(btn(name, async () => { if (busy) return; const v = i.value.trim() || await paste(); if (!v) { out.textContent = 'Hold your finger on the field above, choose Paste, and tap the button again.'; i.focus(); return; } i.value = v; go(v); }, 'btn go')), out];
  }

  async function use(text, out) {
    let q; try { q = fromPlan(readPlan(text)); } catch (e) { console.warn('plan refused', e?.message); out.textContent = BAD; return; }
    if (!await app.scenes.start(q)) { out.textContent = 'The map could not be put on the table. Nothing was changed.'; return; }
    setWish(''); store.set('ai.asked', false); if (q.k) app.toast('What only you should know is in your notes.', 6000);
  }
  const setWish = v => { wish = v; store.set('ai.wish', v); }; // kept, as a phone may close this page while ChatGPT is open
  function describe() {
    const out = note(), area = field('aiwish', 'What should it look like?', { rows: 4, maxLength: 2000, placeholder: 'A ruined abbey by a river on a foggy night. Smugglers use the crypt.' }), box = area[1]; box.value = wish; box.oninput = () => setWish(box.value);
    const some = () => { if (box.value.trim()) return true; out.textContent = 'Describe the scene first.'; box.focus(); return false; };
    const said = note(), back = el('div', { hidden: !store.get('ai.asked', false) }), all = el('textarea', { className: 'note', readOnly: true, rows: 4, 'aria-label': 'The request', hidden: true });
    const ask = () => { if (!some()) return; const t = `${RULES}\nPut the JSON in one code block, so it can be copied with one tap.\n\nThe scene to make:\n${wish.trim()}`; out.textContent = ''; back.hidden = false; store.set('ai.asked', true); all.hidden = copy(t); all.value = t; window.open('https://chatgpt.com/', '_blank', 'noopener'); back.scrollIntoView({ block: 'nearest' }); };
    back.append(all, el('ol', { className: 'aisteps' }, el('li', {}, 'In ', link('https://chatgpt.com/', 'ChatGPT'), ', hold your finger on the message field, choose Paste, and send it.'), el('li', { textContent: 'When the answer is complete, tap the copy button on it.' }), el('li', { textContent: 'Come back here and tap "Use the answer".' })),
      ...pasted('aianswer', 'Answer from ChatGPT', { type: 'text', placeholder: 'Filled in for you', spellcheck: false }, 'Use the answer', said, async v => { busy = true; said.textContent = 'Building the map…'; try { await use(v, said); } finally { busy = false; const i = document.getElementById('aianswer'); if (i) i.value = ''; } }));
    app.sheet('Describe a scene', p('ChatGPT makes a map with houses, minis and secret notes. All you need is a ChatGPT account. The board you have now is kept in your scenes first.'), ...area, app.scenes.bring(),
      acts(btn('Ask ChatGPT', ask, 'btn go')), out, back);
  }
  app.menu.push(() => app.isGM ? [el('h3', { textContent: 'Make a map with ChatGPT' }), p('Describe a scene in your own words and ChatGPT makes the map.'), acts(btn('Describe a scene', describe, 'btn'))] : null);
}
