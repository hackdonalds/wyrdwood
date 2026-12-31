// Who sits at which table, and who may hear what.
// A table is the pair in its invite link: r, a random name that nobody can guess, and g, the public id of its game master. An id is the hash of a secret
// that only one browser has, so everybody can prove who they are and nothing has to be registered.
//   from a browser: { join: { r, g, sk, code? } } first, then { m, to? } for the others, { kick: id }, { code } for agents, { done, content, isError } as the answer to a call; "ping"
//   to a browser:   { in: id }, { from, m }, { kicked: 1 }, { taken: 1 } when a code is in use elsewhere, { call, name, args }; "pong"
const ROOM = /^[\w-]{43}$/, ID = /^[0-9a-f]{64}$/, SK = /^[\w-]{43}$/, CODE = /^[A-Z0-9]{8}$/;
const SEATS = 60, AWAY = 12e3, WAIT = 100e3, /* a message counts as one, and one more for every 50 KB */ BURST = 400, PER_SECOND = 100;
export const idOf = sk => new Bun.CryptoHasher('sha256').update(sk).digest('hex');
const plain = code => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''), tell = (s, m) => s.send(JSON.stringify(m));

export class Tables {
  rooms = new Map(); codes = new Map(); calls = new Map(); n = 0;

  came(s) { s.data.late = setTimeout(() => s.close(1008, 'nobody sat down'), 10000); }
  heard(s, raw) {
    const d = s.data, now = Date.now(); d.left = Math.min(BURST, (d.left ?? BURST) + (now - (d.at ?? now)) / 1000 * PER_SECOND) - 1 - raw.length / 50000; d.at = now; if (d.left < 0) return s.close(1008, 'too fast'); // nobody drowns the table
    if (raw === 'ping') return void s.send('pong'); let q; try { q = JSON.parse(raw); } catch { return; } if (!q || typeof q !== 'object') return; const room = d.room; if (!room) return this.join(s, q.join);
    if (q.m && typeof q.m === 'object') { const out = JSON.stringify({ from: d.id, m: q.m }); for (const o of room.seats) if (o !== s && (q.to === undefined || o.data.id === q.to)) o.send(out); }
    else if (q.done !== undefined) { const c = this.calls.get(q.done); if (c?.seat === s) this.answer(q.done, { content: Array.isArray(q.content) ? q.content : [], isError: !!q.isError }); }
    else if (d.id !== room.gm) return;
    else if (ID.test(q.kick) && q.kick !== room.gm) { for (const o of [...room.seats]) if (o.data.id === q.kick) { tell(o, { kicked: 1 }); this.left(o, true); o.close(4003, 'removed'); } }
    else if (q.code !== undefined) { const was = d.code; for (const o of [...room.seats]) if (o !== s && was && o.data.code === was) this.name(o, q.code); this.name(s, q.code); } // for all tabs that had the old one, so that is gone for good
  }
  join(s, j) {
    if (!j || !ROOM.test(j.r) || !ID.test(j.g) || !SK.test(j.sk)) return s.close(1008, 'not a table'); clearTimeout(s.data.late); const key = j.r + j.g; let room = this.rooms.get(key); if (!room) this.rooms.set(key, room = { key, gm: j.g, seats: new Set(), away: new Map() });
    if (room.seats.size >= SEATS) return s.close(1013, 'the table is full'); const id = idOf(j.sk); Object.assign(s.data, { room, id }); room.seats.add(s); clearTimeout(room.away.get(id)); room.away.delete(id); tell(s, { in: id }); if (id === room.gm && j.code) this.name(s, j.code);
  }
  left(s, now) { // a phone that was only put away for a moment is not missed
    const { room, id, late } = s.data; clearTimeout(late); if (!room?.seats.delete(s)) return; this.name(s, null); for (const [n, c] of this.calls) if (c.seat === s) this.answer(n, sorry('The game was closed before it answered. Use look to see what was done.'));
    const gone = () => { room.away.delete(id); if (![...room.seats].some(o => o.data.id === id)) for (const o of room.seats) tell(o, { from: id, m: { t: 'bye' } }); if (!room.seats.size && !room.away.size) this.rooms.delete(room.key); };
    if (now) gone(); else { clearTimeout(room.away.get(id)); room.away.set(id, setTimeout(gone, AWAY)); }
  }

  // Agents. The browser of the game master makes up the code; of several tabs with the same one the newest does what the agent asks.
  name(s, code) {
    const { room, code: was } = s.data, c = code && this.codes.get(code); if (code !== null && !CODE.test(code)) return; if (c && c.room !== room) return tell(s, { taken: 1 });
    if (was) { const l = this.codes.get(was).seats; l.splice(l.indexOf(s), 1); if (!l.length) this.codes.delete(was); } s.data.code = code; if (!code) return;
    if (!this.codes.has(code)) this.codes.set(code, { room, seats: [] }); this.codes.get(code).seats.push(s);
  }
  call(code, name, args) {
    const seat = this.codes.get(plain(code))?.seats.at(-1); if (!seat) return Promise.resolve(sorry('No open table has this code. Ask the game master for the code under Claude in the menu of the game, and to leave the game open on that device.'));
    const n = ++this.n; return new Promise(ok => { this.calls.set(n, { seat, ok, late: setTimeout(() => this.answer(n, sorry('The game did not answer in time. Its tab may be in the background. Use look before you try again, as it may still have worked.')), WAIT) }); tell(seat, { call: n, name, args }); });
  }
  has(code) { return this.codes.has(plain(code)); }
  answer(n, r) { const c = this.calls.get(n); if (!c) return; this.calls.delete(n); clearTimeout(c.late); c.ok(r); }
}
export const sorry = text => ({ content: [{ type: 'text', text }], isError: true });
