// Staying up: what the table sees when the picture is lost, when saving fails, how good the picture is, and what is kept where.
import './solid.css';
const MODES = { auto: 'Automatic', best: 'Best', light: 'Light' };
export default function (app) {
  const { stage, store, el, btn, sheet, toast, $ } = app;

  // The picture ----------------------------------------------------------------
  let over = null, timer; const cover = (text, reload) => { over?.remove(); over = el('div', { id: 'lost', role: 'alert' }, el('p', { textContent: text })); if (reload) over.append(btn('Reload', () => { save(); location.reload(); }, 'btn go')); if ($('sheet').open) $('sheet').close(); document.body.append(over); };
  const save = () => { try { if (app.table) app.saveHere(); } catch (e) { console.warn(e); } };
  stage.onLost = () => { save(); cover('Picture lost, bringing it back…'); clearTimeout(timer); timer = setTimeout(() => cover('The picture has not come back yet. Reload to carry on where you were.', true), 5000); };
  stage.onBack = () => { clearTimeout(timer); over?.remove(); over = null; };
  stage.onStuck = () => { save(); cover('Something went wrong with the board. Reload to carry on where you were.', true); };

  // Saving ---------------------------------------------------------------------
  let told = false; const full = () => { if (told || !app.table || !app.isGM) return; told = true; toast('This scene is not being saved on this device: its storage is full or blocked. Keep this page open while you play.', 12000); };
  store.bad = () => setTimeout(full); app.on('open', () => { if (store.failed) full(); });

  // Quality --------------------------------------------------------------------
  const mode = () => MODES[store.get('quality')] ? store.get('quality') : 'auto', use = m => { store.set('quality', m); stage.quality(m, store.get('tier')); };
  stage.onTier = n => store.set('tier', n); stage.quality(mode(), store.get('tier'));
  app.menu.push(() => {
    const row = el('div', { className: 'opts', role: 'group', 'aria-label': 'Picture quality' }), fill = () => row.replaceChildren(...Object.entries(MODES).map(([k, n]) => { const b = btn(n, () => { use(k); fill(); }, 'btn' + (mode() === k ? ' go' : '')); b.setAttribute('aria-pressed', mode() === k); return b; })); fill();
    return [el('h3', { textContent: 'Picture quality' }), el('p', { textContent: 'Automatic keeps the game smooth. Light saves battery.' }), row];
  });

  // Privacy --------------------------------------------------------------------
  const wipe = async () => {
    store.off = true; app.net?.stop(); app.emit('clear'); const mine = /^(lh|wyrd)/i;
    for (const s of [localStorage, sessionStorage]) try { for (const k of Object.keys(s)) if (k.startsWith('lh.')) s.removeItem(k); } catch { /* blocked, so nothing is there */ }
    try { for (const d of await indexedDB.databases()) if (mine.test(d.name)) indexedDB.deleteDatabase(d.name); } catch { /* not in this browser */ }
    try { const r = await navigator.serviceWorker.getRegistration(); if (r?.scope === new URL('./', location.href).href) await r.unregister(); } catch { /* never kept for offline */ }
    try { for (const k of await caches.keys()) if (mine.test(k)) await caches.delete(k); } catch { /* nothing kept */ }
    history.replaceState(null, '', location.pathname + location.search); location.reload();
  };
  const sure = () => sheet('Clear everything?', el('p', { textContent: 'Your scenes, notes, name and settings on this device will be gone. You also stop being the game master of your tables. This cannot be undone.' }), el('div', { className: 'line' }, btn('Clear everything', wipe, 'btn go'), btn('Keep it', () => privacy(), 'btn')));
  const li = t => el('li', { textContent: t }), privacy = () => sheet('Privacy', el('div', { className: 'privacy' },
    el('p', { textContent: 'No accounts, no tracking, no adverts, no cookies.' }),
    el('ul', {}, li('Your scenes, notes, name and settings are kept on this device.'), li('When you invite players, the table is sent through public relays, locked so they cannot read it. They can see your internet address, a random number that stands for you, which messages belong together, when they are sent and how big they are.'), li('Anyone with the invite link can read the table and join it, so share it only with your players. Removing a player makes a new link.'), li('The website is hosted by GitHub, which sees that your browser asked for the page.'), li('With an AI connected, the game master\'s device sends it what is asked, the board, the notes, and what is told and said at the table, so it can act and translate. Names of players are taken out first. The AI service handles this under its own terms.'), li('With ElevenLabs or Fish Audio connected, wha, what characters and the narrator say is sent there to be spoken. What players type, and letters to one player, are not.'), li('The key to the AI stays on the game master\'s device, encrypted. Speaking into the microphone uses the speech recognition of your browser, which may send the sound to its maker.')),
    btn('Clear everything on this device', sure, 'btn')));
  app.menu.push(() => [el('h3', { textContent: 'Privacy' }), btn('Privacy and your data', privacy, 'btn')]);
}
