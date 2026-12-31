// Table talk: one connection to the server the game came from, which passes messages on to the others at the table and knows how the board stands (see server/tables.js).
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** 32 random bytes: the name of a table, or the secret that proves who somebody is. */
export const randomKey = () => b64(crypto.getRandomValues(new Uint8Array(32)));
/** The id that everybody may know. The server works it out from the secret in the same way, so nobody can speak for another. */
export const idOf = async sk => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sk)))].map(v => v.toString(16).padStart(2, '0')).join('');

export class Net {
  /** mark(): fields every message carries; more(): what else to say on arrival. onMsg(m, from), onServer(q) for what the server itself says to the game master, onStatus(), onOpen(), onKicked(). */
  constructor(o) { Object.assign(this, o); this.up = false; this.tries = 0; this.open(); }
  open() {
    clearTimeout(this.timer); if (this.stopped) return; const u = new URL('./ws', location.href); u.protocol = u.protocol.replace('http', 'ws'); u.hash = u.search = ''; const s = this.ws = new WebSocket(u); let heard = Date.now();
    const beat = setInterval(() => { if (Date.now() - heard > 45000) s.close(); else if (s.readyState === 1) s.send('ping'); }, 20000), slow = setTimeout(() => { if (!this.up) s.close(); }, 10000);
    s.onopen = () => s.send(JSON.stringify({ join: { r: this.key, g: this.gm, sk: this.sk, awake: !document.hidden, ...this.more() } }));
    s.onmessage = e => {
      heard = Date.now(); if (this.ws !== s || e.data === 'pong') return; let q; try { q = JSON.parse(e.data); } catch { return; }
      if (q.in) { this.up = true; this.tries = 0; this.onStatus(); this.onOpen(); } else if (q.m) { try { this.onMsg(q.m, q.from); } catch (x) { console.warn('ignored message', x); } } else if (q.kicked) { this.stop(); this.onKicked(); } else this.onServer(q);
    };
    s.onclose = () => { clearInterval(beat); clearTimeout(slow); if (this.ws !== s || this.stopped) return; this.up = false; this.onStatus(); this.timer = setTimeout(() => this.open(), Math.min(15000, 700 * 2 ** this.tries++) * (0.7 + Math.random() * 0.6)); };
  }
  wake() { if (!this.up && this.ws.readyState > 1) { this.tries = 0; this.open(); } } // phones drop connections in the background
  say(q) { if (this.up && this.ws.readyState === 1) this.ws.send(JSON.stringify(q)); }
  /** to: the id of the only one who gets it. */
  send(m, to) { this.say({ m: { ...this.mark(), ...m }, to }); }
  stop() { this.stopped = true; this.up = false; clearTimeout(this.timer); this.ws.close(); }
}
