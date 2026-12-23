// Describe a scene and get a map, made by ChatGPT on the game master's own plan. Off until the GM pairs a helper (see helper/), which holds the sign-in; this device only keeps the helper's address and a key to it.
import './ai.css';
import { RULES, readPlan, fromPlan } from '../maps/plan.js';
const USAGE = 'https://chatgpt.com/settings/usage', SAY = {
  offline: 'The AI helper cannot be reached. Check your connection and try again.', wrong_code: 'That pairing code is not right.', code_used: 'That pairing code has been used already. Each code pairs one device.', not_paired: 'This device is no longer paired with the AI helper. Disconnect it and pair again.',
  bad_address: 'That is not the right address. It starts with http://127.0.0.1:1455/', sign_in_expired: 'That address is too old or from another try. Start again with "Continue with ChatGPT".', sign_in_failed: 'ChatGPT did not finish the sign-in. Try again.', access_denied: 'You did not give permission, so nothing was connected.',
  signed_out: 'You are signed out of ChatGPT. Sign in again.', no_plan: 'ChatGPT did not allow Wyrdwood to use your plan. Sign in again and allow it.', not_eligible: 'Your ChatGPT account cannot be used for this. Your plan, workspace or region may not allow it.', usage_limit: 'You have reached a ChatGPT usage limit.', cut_short: 'The answer was cut short. Try again.', plan: 'ChatGPT answered with something that is not a map. Try again, or describe it differently.',
}, say = e => SAY[e?.message] || 'ChatGPT is not available right now. Try again later.';

export default function (app) {
  const { el, btn, store } = app; let at = null, busy = false, wish = '';
  const conf = () => { const c = store.get('ai', null); return c && typeof c.url === 'string' && /^https?:\/\//.test(c.url) && typeof c.token === 'string' ? c : null; };
  async function call(path, body = {}, c = conf()) {
    let r, d; try { r = await fetch(c.url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.token }, body: JSON.stringify(body) }); d = await r.json(); } catch { throw new Error('offline'); }
    if (d?.error || !r.ok) throw new Error(String(d?.error || 'failed')); return d;
  }
  const p = t => el('p', { textContent: t }), note = () => el('p', { className: 'aisay', role: 'status' }), field = (id, label, props) => [el('label', { htmlFor: id, textContent: label }), el(props.rows ? 'textarea' : 'input', { id, autocomplete: 'off', className: props.rows ? 'note' : 'aiin', ...props })];
  const link = (href, t, cls = '') => el('a', { href, target: '_blank', rel: 'noopener noreferrer', textContent: t, className: cls }), acts = (...k) => el('div', { className: 'line' }, ...k);
  async function run(out, wait, f) { if (busy) return; busy = true; out.textContent = wait; try { await f(); } catch (e) { console.warn('AI helper', e?.message); out.textContent = say(e); if (e?.message === 'usage_limit') out.append(' ', link(USAGE, 'Manage usage')); if (['signed_out', 'no_plan'].includes(e?.message)) at = null; } finally { busy = false; } }

  function pair() {
    const out = note(), go = () => run(out, 'Pairing…', async () => {
      const m = /^(https?:\/\/[^\s#]+?)\/?#(\S+)$/.exec(document.getElementById('aicode').value.trim()); if (!m) throw new Error('wrong_code');
      const c = { url: m[1], token: [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('') }; await call('/pair', { code: m[2], token: c.token }, c); store.set('ai', c); at = null; await open();
    });
    app.sheet('AI helper', p('Describe a scene and ChatGPT makes the map, using your own ChatGPT plan. For that you need a helper: a small service of your own that keeps your sign-in safe.'), ...field('aicode', 'Pairing code', { type: 'text', placeholder: 'https://…#…', spellcheck: false }), acts(btn('Pair this device', go, 'btn go')), out);
  }
  function signin() {
    const out = note(), step = el('div'), start = () => {
      const tab = window.open('', '_blank'); // opened by the tap itself, or the phone blocks it
      run(out, 'Opening ChatGPT…', async () => {
        let url; try { ({ url } = await call('/signin')); if (new URL(url).origin !== 'https://auth.openai.com') throw new Error('failed'); } catch (e) { tab?.close(); throw e; }
        if (tab) { tab.opener = null; tab.location.href = url; } out.textContent = '';
        step.replaceChildren(el('ol', { className: 'aisteps' }, el('li', {}, link(url, 'Sign in to ChatGPT'), ' and allow Wyrdwood to use your plan.'), el('li', { textContent: 'You end on a page that does not load. That is expected.' }), el('li', { textContent: 'Copy the whole address of that page, come back here and paste it.' })), ...field('aiback', 'Address of that page', { type: 'text', inputMode: 'url', placeholder: 'http://127.0.0.1:1455/…', spellcheck: false }), acts(btn('Finish', finish, 'btn go')));
      });
    }, finish = () => run(out, 'Finishing…', async () => { const i = document.getElementById('aiback'); at = await call('/finish', { url: i.value }); if (!at.plan) throw new Error('no_plan'); welcome(); });
    app.sheet('AI helper', p('Complete AI requests in Wyrdwood with the usage included in your ChatGPT plan.'), acts(btn('Continue with ChatGPT', start, 'btn go')), step, out, bye());
  }
  const welcome = () => app.sheet("You're using your ChatGPT plan", p('Maps you ask for in Wyrdwood count towards your ChatGPT plan. You can see and limit this in your ChatGPT settings.'), p('What you type is sent to OpenAI through your helper. Your board, players and notes are not.'), acts(btn('Got it', describe, 'btn go'), link(USAGE, 'Manage usage', 'btn')));
  function describe() {
    const out = note(), area = field('aiwish', 'What should it look like?', { rows: 5, maxLength: 2000, placeholder: 'A ruined abbey by a river on a foggy night. Smugglers use the crypt.' }); area[1].value = wish; area[1].oninput = () => { wish = area[1].value; };
    const make = () => { if (!wish.trim()) { area[1].focus(); return; } const t0 = Date.now(), tick = setInterval(() => { if (busy && out.isConnected) out.textContent = `ChatGPT is drawing the map… ${Math.round((Date.now() - t0) / 1000)} s. Keep this screen open.`; }, 1000);
      run(out, 'ChatGPT is drawing the map… Keep this screen open.', async () => {
        const table = app.table, d = await call('/ask', { instructions: RULES, input: wish.trim().slice(0, 2000) }); let q; try { q = fromPlan(readPlan(d.text)); } catch (e) { console.warn('plan refused', e); throw new Error('plan'); }
        clearInterval(tick); if (!out.isConnected || !document.getElementById('sheet').open || app.table !== table || !app.isGM) return app.toast('The map was not used, as you closed the screen.', 5000); // never swap the board behind the GM's back
        if (await app.scenes.start(q)) { wish = ''; if (q.k) app.toast('What only you should know is in your notes.', 6000); } else out.textContent = 'The map could not be put on the table. Nothing was changed.';
      }).finally(() => clearInterval(tick)); };
    app.sheet('Describe a scene', p('ChatGPT makes a map with houses, minis and secret notes. The board you have now is kept in your scenes first.'), ...area, app.scenes.bring(), acts(btn('Make the map', make, 'btn go')), out, el('p', { className: 'aiuse' }, 'Using ChatGPT plan. ', link(USAGE, 'Manage usage')), at?.email ? el('p', { className: 'aiuse', textContent: 'Signed in as ' + at.email }) : null, bye());
  }
  function bye() {
    const out = note(); return el('div', {}, el('h3', { textContent: 'Connection' }), acts(at?.signedIn ? btn('Sign out of ChatGPT', () => run(out, 'Signing out…', async () => { const d = await call('/signout'); at = null; signin(); if (!d.revoked) app.toast('Signed out here. Also remove Wyrdwood in your ChatGPT settings.', 7000); }), 'btn') : null, btn('Disconnect this device', () => { store.set('ai', null); at = null; app.$('sheet').close(); app.toast('Disconnected. To connect again you need a new pairing code.', 6000); }, 'btn')), out);
  }
  async function open() {
    if (!conf()) return pair(); if (at?.plan) return describe(); const out = note(); app.sheet('AI helper', out, bye()); out.textContent = 'Connecting…';
    try { at = await call('/status'); if (!out.isConnected) return; if (at.plan) describe(); else signin(); } catch (e) { out.textContent = say(e); }
  }
  app.ai = open;
  app.menu.push(() => app.isGM ? [el('h3', { textContent: 'AI helper' }), p('Describe a scene and ChatGPT makes the map.'), acts(btn('Describe a scene', open, 'btn'))] : null);
}
