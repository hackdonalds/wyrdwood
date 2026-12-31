// What the feature modules in mods/ may use. main.js fills in the rest of `app` before any of them starts.
//   app.msg[type] = (m, from, gm) => {}     a message on the table's channel; `gm` is true when the game master sent it; the server vouches for who sent what. Check every field.
//   app.on(event, f)                        'open' (a table was opened), 'link' (the server has let this device in), 'scene' (whole scene arrived or was replaced), 'minis', 'frame', 'people', 'select', 'mode', 'draw', 'sheet', 'strip' (the row above the dock was drawn),
//                                         'joined' (a player arrived, by name), 'landed' (dice came to rest: what they say)
//                                         'top' (the switch at the top was drawn), 'cues' (the list of cues changed)
//   app.dock = () => [buttons] or null      other tools in the dock
//   app.emit('say', text, key)              reads something out to screen readers; a newer line with the same key replaces the older
//   app.tools.push({ id, icon, name, gm, strip(), down(e), move(e), up(e), off() })   an entry under the Tools button in Play
//   app.menu.push(() => node or [nodes])    a block in the menu sheet
//   app.hero.push((mini, mine) => node)     a button on the panel of the picked mini
//   app.shared[name] = { pack(), load(data, force) }   state everyone gets with the scene; players see all of it
//   app.secret[name] = { pack(), load(data) }          state that never leaves this device, except in a file the GM saves
const heard = {};
//   app.seat.push((id, name) => node)   GM: a button beside a player in the Players sheet;  app.invite.push(() => nodes)   below the invite link
//   A tool with open() instead of strip() opens a sheet. Event 'net': the connection came or went.
export const app = {
  seat: [], invite: [], msg: {}, tools: [], menu: [], hero: [], shared: {}, secret: {},
  on(e, f) { (heard[e] ||= []).push(f); }, emit(e, ...a) { for (const f of heard[e] || []) try { f(...a); } catch (err) { console.error(e, err); } },
  packShared() { const o = {}; for (const [k, s] of Object.entries(app.shared)) { const d = s.pack(); if (d != null) o[k] = d; } return o; },
  loadShared(d, force) { for (const [k, s] of Object.entries(app.shared)) try { s.load(d && typeof d === 'object' ? d[k] : undefined, force); } catch (err) { console.warn('ignored', k, err); } },
  packSecret() { const o = {}; for (const [k, s] of Object.entries(app.secret)) { const d = s.pack(); if (d != null) o[k] = d; } return o; },
  loadSecret(d) { for (const [k, s] of Object.entries(app.secret)) try { s.load(d && typeof d === 'object' ? d[k] : undefined); } catch (err) { console.warn('ignored', k, err); } },
};
