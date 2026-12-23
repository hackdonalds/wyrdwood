// Describe a scene and get a map, made by ChatGPT. Anybody can do it by hand: the request is copied, pasted in ChatGPT, and the answer comes back the same way.
// A GM with a helper of their own (see helper/) gets it in one tap. The helper holds the sign-in; this device only keeps its address and a key to it.
import './ai.css';
import { RULES, readPlan, fromPlan } from '../maps/plan.js';
const USAGE = 'https://chatgpt.com/settings/usage', SAY = {
  offline: 'The AI helper cannot be reached. Check your connection and try again.', wrong_code: 'That pairing code is not right.', code_used: 'That pairing code has been used already. Each code pairs one device.', not_paired: 'This device is no longer paired with the AI helper. Disconnect it and pair again.',
  bad_address: 'That is not the address of the error page. It starts with http://127.0.0.1:1455/', sign_in_expired: 'That address is too old or from another try. Tap "Continue with ChatGPT" again.', sign_in_failed: 'ChatGPT did not finish the sign-in. Try again.', access_denied: 'You did not give permission, so nothing was connected.',
  signed_out: 'You are signed out of ChatGPT. Sign in again.', no_plan: 'ChatGPT did not allow Wyrdwood to use your plan. Sign in again and allow it.', not_eligible: 'Your ChatGPT account cannot be used for this. Your plan, workspace or region may not allow it.', usage_limit: 'You have reached a ChatGPT usage limit.', cut_short: 'The answer was cut short. Try again.', plan: 'That is not a complete map. Copy the whole answer from ChatGPT and try again, or ask again.',
}, say = e => SAY[e?.message] || 'ChatGPT is not available right now. Try again later.';

export default function (app) {
  const { el, btn, store } = app; let at = null, busy = false, byHand = false;
  let wish = String(store.get('ai.wish', '')).slice(0, 2000);
  const conf = () => { const c = store.get('ai', null); return c && typeof c.url === 'string' && /^https?:\/\//.test(c.url) && typeof c.token === 'string' ? c : null; };
  async function call(path, body = {}, c = conf()) {
    let r, d; try { r = await fetch(c.url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.token }, body: JSON.stringify(body) }); d = await r.json(); } catch { throw new Error('offline'); }
    if (d?.error || !r.ok) throw new Error(String(d?.error || 'failed')); return d;
  }
  const p = t => el('p', { textContent: t }), note = () => el('p', { className: 'aisay', role: 'status' }), field = (id, label, props) => [el('label', { htmlFor: id, textContent: label }), el(props.rows ? 'textarea' : 'input', { id, autocomplete: 'off', className: props.rows ? 'note' : 'aiin', ...props })];
  const link = (href, t, cls = '') => el('a', { href, target: '_blank', rel: 'noopener noreferrer', textContent: t, className: cls }), acts = (...k) => el('div', { className: 'line' }, ...k);
  async function run(out, wait, f) { if (busy) return; busy = true; out.textContent = wait; try { await f(); } catch (e) { console.warn('AI helper', e?.message); out.textContent = say(e); if (e?.message === 'usage_limit') out.append(' ', link(USAGE, 'Manage usage')); if (['signed_out', 'no_plan'].includes(e?.message)) at = null; } finally { busy = false; } }

  // The clipboard. Copying is done at once, before another tab takes the focus; pasting asks the phone, and where that is refused the field is there to paste in by hand.
  function copy(text) { const t = el('textarea', { value: text, readOnly: true, className: 'aicopy' }); app.$('sheet').append(t); t.select(); t.setSelectionRange(0, text.length); let ok = false; try { ok = document.execCommand('copy'); } catch { /* said by the caller */ } t.remove(); return ok; }
  const paste = async () => { try { return (await navigator.clipboard.readText()).trim(); } catch { return ''; } };
  // A field with one button that pastes and goes on. What is typed in the field by hand wins.
  function pasted(id, label, props, name, out, go) {
    const f = field(id, label, props), i = f[1];
    return [...f, acts(btn(name, async () => { if (busy) return; const v = i.value.trim() || await paste(); if (!v) { out.textContent = 'Hold your finger on the field above, choose Paste, and tap the button again.'; i.focus(); return; } i.value = v; go(v); }, 'btn go')), out];
  }

  function pair() {
    const out = note(), go = v => run(out, 'Connecting…', async () => {
      const m = /(https?:\/\/[^\s#]+?)\/?#([^\s#]+)/.exec(v); if (!m) throw new Error('wrong_code');
      const c = { url: m[1], token: [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('') }; await call('/pair', { code: m[2], token: c.token }, c); store.set('ai', c); at = null; await open();
    });
    app.sheet('Use your own helper', p('With a helper, maps are made in one tap, without copying. It is a small service that you put on Cloudflare yourself; the README of Wyrdwood tells how. You do not need one to make maps.'), p('Only use a helper of your own. Whoever runs it can use the ChatGPT account you sign in with.'), ...pasted('aicode', 'Pairing code', { type: 'text', placeholder: 'https://…#…', spellcheck: false }, 'Paste and connect', out, go), acts(btn('Back', () => { byHand = true; describe(); }, 'btn')));
  }
  function signin() {
    const out = note(), start = el('a', { className: 'btn go', target: '_blank', rel: 'noopener noreferrer', textContent: 'Continue with ChatGPT' }), first = el('div', {}, acts(start)), second = el('div', { hidden: true });
    start.setAttribute('aria-disabled', 'true'); start.onclick = e => { if (!start.href) return e.preventDefault(); second.hidden = false; };
    second.append(el('p', { textContent: 'When you have allowed it, your browser shows an error page. That is meant to happen: its address is the key.' }), el('ol', { className: 'aisteps' }, el('li', { textContent: 'On the error page, tap the address bar and copy the whole address.' }), el('li', { textContent: 'Come back here and tap the button.' })),
      ...pasted('aiback', 'Address of the error page', { type: 'text', inputMode: 'url', placeholder: 'http://127.0.0.1:1455/…', spellcheck: false }, 'Paste and finish', out, v => run(out, 'Finishing…', async () => { at = await call('/finish', { url: v }); if (!at.plan) throw new Error('no_plan'); welcome(); }).then(() => { if (!out.isConnected || !out.textContent) return; document.getElementById('aiback').value = ''; if (out.textContent !== SAY.bad_address) ready(); })));
    const wait = note(), ready = async () => { start.removeAttribute('href'); start.setAttribute('aria-disabled', 'true'); try { const { url } = await call('/signin'); if (new URL(url).origin !== 'https://auth.openai.com') throw new Error('failed'); start.href = url; start.removeAttribute('aria-disabled'); } catch (e) { wait.textContent = say(e); } }; // the link is ready before the tap, or the phone blocks the new tab
    app.sheet('Sign in to ChatGPT', p('Complete AI requests in Wyrdwood with the usage included in your ChatGPT plan. You do this once.'), first, wait, second, bye()); ready();
  }
  const welcome = () => app.sheet("You're using your ChatGPT plan", p('Maps you ask for in Wyrdwood count towards your ChatGPT plan. You can see and limit this in your ChatGPT settings.'), p('What you type is sent to OpenAI through your helper. Your board, players and notes are not.'), acts(btn('Got it', describe, 'btn go'), link(USAGE, 'Manage usage', 'btn')));

  // Putting an answer on the table, wherever it came from.
  async function use(text, out) {
    let q; try { q = fromPlan(readPlan(text)); } catch (e) { console.warn('plan refused', e?.message); throw new Error('plan'); }
    if (!await app.scenes.start(q)) { out.textContent = 'The map could not be put on the table. Nothing was changed.'; return; }
    setWish(''); store.set('ai.asked', false); if (q.k) app.toast('What only you should know is in your notes.', 6000);
  }
  const setWish = v => { wish = v; store.set('ai.wish', v); }; // kept, as a phone may close this page while ChatGPT is open
  function describe() {
    const auto = !!at?.plan && !byHand, out = note(), area = field('aiwish', 'What should it look like?', { rows: 4, maxLength: 2000, placeholder: 'A ruined abbey by a river on a foggy night. Smugglers use the crypt.' }), box = area[1]; box.value = wish; box.oninput = () => setWish(box.value);
    const some = () => { if (box.value.trim()) return true; out.textContent = 'Describe the scene first.'; box.focus(); return false; };
    const make = () => { if (!some()) return; const t0 = Date.now(), tick = setInterval(() => { if (busy && out.isConnected) out.textContent = `ChatGPT is drawing the map… ${Math.round((Date.now() - t0) / 1000)} s. Keep this screen open.`; }, 1000);
      run(out, 'ChatGPT is drawing the map… Keep this screen open.', async () => {
        const table = app.table, d = await call('/ask', { instructions: RULES, input: wish.trim() }); clearInterval(tick);
        if (!out.isConnected || !app.$('sheet').open || app.table !== table || !app.isGM) return app.toast('The map was not used, as you closed the screen.', 5000); // never swap the board behind the GM's back
        await use(d.text, out);
      }).finally(() => clearInterval(tick)); };
    // By hand: the request goes along on the clipboard, and the answer comes back the same way.
    const said = note(), back = el('div', { hidden: !store.get('ai.asked', false) }), all = el('textarea', { className: 'note', readOnly: true, rows: 4, 'aria-label': 'The request', hidden: true });
    const ask = () => { if (!some()) return; const t = `${RULES}\nPut the JSON in one code block, so it can be copied with one tap.\n\nThe scene to make:\n${wish.trim()}`; out.textContent = ''; back.hidden = false; store.set('ai.asked', true); all.hidden = copy(t); all.value = t; window.open('https://chatgpt.com/', '_blank', 'noopener'); back.scrollIntoView({ block: 'nearest' }); };
    back.append(all, el('ol', { className: 'aisteps' }, el('li', {}, 'In ', link('https://chatgpt.com/', 'ChatGPT'), ', hold your finger on the message field, choose Paste, and send it.'), el('li', { textContent: 'When the answer is complete, tap the copy button on it.' }), el('li', { textContent: 'Come back here and tap "Use the answer".' })),
      ...pasted('aianswer', 'Answer from ChatGPT', { type: 'text', placeholder: 'Filled in for you', spellcheck: false }, 'Use the answer', said, v => run(said, 'Building the map…', async () => { try { await use(v, said); } finally { const i = document.getElementById('aianswer'); if (i) i.value = ''; } })));
    app.sheet('Describe a scene', p(auto ? 'ChatGPT makes a map with houses, minis and secret notes. The board you have now is kept in your scenes first.' : 'ChatGPT makes a map with houses, minis and secret notes. All you need is a ChatGPT account. The board you have now is kept in your scenes first.'), ...area, app.scenes.bring(),
      acts(auto ? btn('Make the map', make, 'btn go') : btn('Ask ChatGPT', ask, 'btn go')), out, ...(auto ? [el('p', { className: 'aiuse' }, 'Using ChatGPT plan. ', link(USAGE, 'Manage usage')), at?.email ? el('p', { className: 'aiuse', textContent: 'Signed in as ' + at.email }) : null, bye()] : [back, el('h3', { textContent: 'In one tap' }), p('Is copying too much work? With a helper of your own the map comes by itself.'), acts(btn(conf() ? 'Use my helper' : 'Use your own helper', () => { byHand = false; if (conf()) open(); else pair(); }, 'btn'))]));
  }
  function bye() {
    const out = note(); return el('div', {}, el('h3', { textContent: 'Your helper' }), acts(at?.signedIn ? btn('Sign out of ChatGPT', () => run(out, 'Signing out…', async () => { const d = await call('/signout'); at = null; signin(); if (!d.revoked) app.toast('Signed out here. Also remove Wyrdwood in your ChatGPT settings.', 7000); }), 'btn') : null, btn('Disconnect this device', () => { store.set('ai', null); at = null; app.$('sheet').close(); app.toast('Disconnected. To use the helper again you need a new pairing code.', 6000); }, 'btn')), out);
  }
  async function open() {
    if (!conf() || byHand) return describe(); if (at?.plan) return describe(); const out = note(); app.sheet('Describe a scene', out, acts(btn('Go on without the helper', () => { byHand = true; describe(); }, 'btn')), bye()); out.textContent = 'Connecting to your helper…';
    try { at = await call('/status'); if (!out.isConnected) return; if (at.plan) describe(); else signin(); } catch (e) { out.textContent = say(e); }
  }
  app.ai = open;
  app.menu.push(() => app.isGM ? [el('h3', { textContent: 'Make a map with ChatGPT' }), p('Describe a scene in your own words and ChatGPT makes the map.'), acts(btn('Describe a scene', open, 'btn'))] : null);
}
