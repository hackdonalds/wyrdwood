// Who sits at which table, who may hear what, and the boards. A table is the pair in its invite link: r, a random name that nobody can guess, and g, the public id
// of its game master. An id is the hash of a secret that only one browser has, so everybody can prove who they are and nothing has to be registered.
//   from a browser: { join: { r, g, sk, code?, rev?, awake? } } first, then { m, to? } for the others; "ping". From the game master also { state, rev }, { awake }, { code }, { kick: id },
//     { undo: 1 }, { took: 1 } when the kept boards are on the shelf, and { done, value, error } as the answer to a call
//   to a browser: { in: id }, { from, m }, { kicked: 1 }; "pong". To the game master also { code }, { state }, { want: 1 }, { flush: 1 }, { rev, k, now, done, hide, kept, runs } about what an agent
//     did, and { call, what, args } for what only a screen can do
// Everything is in memory, and there is an end to all of it: a table that nobody used for half a day is forgotten, the oldest ones sooner if there are too many.
import { Board } from './board.js';
const ROOM = /^[\w-]{43}$/, ID = /^[0-9a-f]{64}$/, SK = /^[\w-]{43}$/, CODE = /^[A-Z0-9]{8}$/;
const SEATS = 60, AWAY = 12e3, WAIT = 100e3, FLUSH = 1500, QUIET = 45e3, /* a message counts as one, and one more for every 50 KB */ BURST = 400, PER_SECOND = 100;
export const LIMITS = { idle: 12 * 3600e3, tables: 500, bytes: 400e6, mail: 20 };
export const idOf = sk => new Bun.CryptoHasher('sha256').update(sk).digest('hex'), sorry = text => ({ content: [{ type: 'text', text }], isError: true });
const plain = code => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''), tell = (s, m) => s.send(JSON.stringify(m));

export class Tables {
  rooms = new Map(); codes = new Map(); calls = new Map(); n = 0; clock = setInterval(() => this.sweep(), 300e3);

  // Coming and going -----------------------------------------------------------------
  came(s) { s.data.late = setTimeout(() => s.close(1008, 'nobody sat down'), 10000); }
  join(s, j) {
    if (!j || !ROOM.test(j.r) || !ID.test(j.g) || !SK.test(j.sk)) return s.close(1008, 'not a table'); clearTimeout(s.data.late); const key = j.r + j.g; let room = this.rooms.get(key); if (!room) this.rooms.set(key, room = { key, gm: j.g, seats: new Set(), away: new Map(), board: null, code: '', off: false, mail: [], used: 0 });
    if (room.seats.size >= SEATS) return s.close(1013, 'the table is full'); const id = idOf(j.sk), gm = id === room.gm, { board } = room; Object.assign(s.data, { room, id, awake: j.awake !== false }); room.seats.add(s); room.used = Date.now(); clearTimeout(room.away.get(id)); room.away.delete(id); tell(s, { in: id });
    if (gm) { if (!room.code && !room.off && j.code) this.name(room, j.code); tell(s, { code: room.code || null }); if (!board) tell(s, { want: 1 }); else { if (j.rev !== board.rev) tell(s, { state: board.state() }); else tell(s, { rev: board.rev }); tell(s, { runs: board.runs.map(r => board.did(r)), ...(board.kept.length ? { kept: board.kept } : {}) }); } }
    else if (board) tell(s, { from: room.gm, m: board.pack() }); for (const q of room.mail.filter(q => q.to === id)) tell(s, { from: room.gm, m: q.m }); room.mail = room.mail.filter(q => q.to !== id);
  }
  left(s, now) { // a phone that was only put away for a moment is not missed
    const { room, id, late } = s.data; clearTimeout(late); if (!room?.seats.delete(s)) return; room.used = Date.now(); for (const [n, c] of this.calls) if (c.seat === s) this.answer(n, { error: 'The game was closed before it answered.' });
    const gone = () => { room.away.delete(id); if (![...room.seats].some(o => o.data.id === id)) for (const o of room.seats) tell(o, { from: id, m: { t: 'bye' } }); if (!room.seats.size && !room.away.size && !room.board) this.forget(room); };
    if (now) gone(); else { clearTimeout(room.away.get(id)); room.away.set(id, setTimeout(gone, AWAY)); }
  }
  kick(room, id) { for (const o of [...room.seats]) if (o.data.id === id) { tell(o, { kicked: 1 }); this.left(o, true); o.close(4003, 'removed'); } }
  forget(room) { for (const t of room.away.values()) clearTimeout(t); room.away.clear(); room.board?.end(); room.flushed?.(); if (room.code) this.codes.delete(room.code); this.rooms.delete(room.key); }
  sweep(now = Date.now()) { let bytes = 0, n = 0; for (const r of [...this.rooms.values()].filter(r => r.board).sort((a, b) => b.used - a.used)) { bytes += r.board.size * (1 + r.board.kept.length); n++; if (!r.seats.size && (now - r.used > LIMITS.idle || n > LIMITS.tables || bytes > LIMITS.bytes)) this.forget(r); } }

  // Messages -------------------------------------------------------------------------
  heard(s, raw) {
    const d = s.data, now = Date.now(); d.left = Math.min(BURST, (d.left ?? BURST) + (now - (d.at ?? now)) / 1000 * PER_SECOND) - 1 - raw.length / 50000; d.at = now; if (d.left < 0) return s.close(1008, 'too fast'); // nobody drowns the table
    if (raw === 'ping') return void s.send('pong'); let q; try { q = JSON.parse(raw); } catch { return; } if (!q || typeof q !== 'object') return; const room = d.room; if (!room) return this.join(s, q.join); room.used = now;
    if (q.m && typeof q.m === 'object' && !Array.isArray(q.m)) {
      if (q.m.t === 'hi') Object.assign(d, { n: String(q.m.n || 'Player').slice(0, 20), l: /^[a-z]{2}$/.test(q.m.l) ? q.m.l : 'en', tv: q.m.tv === 1 }); if (q.to !== undefined) return this.pass(room, d.id, q.m, q.to, s); let m = q.m; if (room.board) try { m = room.board.hear(q.m, d.id); } catch (e) { console.error('message', e); return; } if (m) this.pass(room, d.id, m, undefined, s);
    } else if (q.done !== undefined) { if (this.calls.get(q.done)?.seat === s) this.answer(q.done, q); }
    else if (d.id !== room.gm) return;
    else if (q.state !== undefined) this.state(s, q); else if (q.awake !== undefined) d.awake = !!q.awake; else if (q.took) { if (room.board) room.board.kept = []; }
    else if (q.undo) { const { board } = room; if (board) board.run('undo', {}); }
    else if (ID.test(q.kick) && q.kick !== room.gm) this.kick(room, q.kick); else if (q.code !== undefined) { room.off = q.code === null; /* turned off here, so off on every device */ this.name(room, q.code); for (const o of room.seats) if (o.data.id === room.gm) tell(o, { code: room.code || null }); }
  }
  pass(room, from, m, to, not) { const out = JSON.stringify({ from, m }); let n = 0; for (const o of room.seats) if (o !== not && (to === undefined || o.data.id === to)) { o.send(out); n++; } return n; }
  /** The state of the table from the game master. rev: what it is based on. If an agent has changed the table since, the device gets that instead. */
  state(s, q) {
    const { room } = s.data; if (!room.board) { const b = this.board(room); if (!b.load(q.state)) return; room.board = b; tell(s, { rev: b.rev }); this.sweep(); } else if (q.rev !== room.board.rev) tell(s, { state: room.board.state() }); else if (room.board.load(q.state)) for (const o of room.seats) if (o !== s && o.data.id === room.gm) tell(o, { rev: room.board.rev, k: room.board.k }); room.flushed?.(); // a second device of the game master learns the secrets too
  }
  board(room) {
    const gms = () => [...room.seats].filter(s => s.data.id === room.gm), up = () => gms().findLast(s => s.data.awake && Date.now() - s.data.at < QUIET);
    return new Board({
      gm: room.gm, kick: id => this.kick(room, id), awake: () => !!up(), tell: q => { for (const s of gms()) tell(s, q); }, people: () => [...new Map([...room.seats].filter(s => s.data.n).map(s => [s.data.id, { id: s.data.id, n: s.data.n, l: s.data.l, tv: s.data.tv }])).values()],
      send: (m, to) => { if (!this.pass(room, room.gm, m, to) && to && m.t === 'tale') room.mail = [...room.mail, { to, m }].slice(-LIMITS.mail); },
      flush: () => { const s = up(); if (!s) return; return new Promise(ok => { const t = setTimeout(() => room.flushed?.(), FLUSH); room.flushed = () => { clearTimeout(t); room.flushed = null; ok(); }; tell(s, { flush: 1 }); }); },
      screen: (what, args) => { const seat = up(), n = ++this.n; return new Promise((ok, no) => { this.calls.set(n, { seat, ok, no, late: setTimeout(() => this.answer(n, { error: 'The game did not answer in time.' }), WAIT) }); tell(seat, { call: n, what, args }); }); },
    });
  }
  answer(n, q) { const c = this.calls.get(n); if (!c) return; this.calls.delete(n); clearTimeout(c.late); q.error ? c.no(new Error(String(q.error).slice(0, 500))) : c.ok(q.value); }

  // Agents. The browser of the game master makes up the code. --------------------------------
  name(room, code) { if (code !== null && !CODE.test(code) || code && this.codes.has(code) && this.codes.get(code) !== room) return; if (room.code) this.codes.delete(room.code); room.code = code || ''; if (code) this.codes.set(code, room); }
  has(code) { return this.codes.has(plain(code)); }
  async call(code, name, args) {
    const room = this.codes.get(plain(code)); if (!room) return sorry('There is no table with this code. The game master finds the code under Claude in the menu of the game. A table that was not used for half a day has to be opened in the game once.'); for (let i = 0; i < 50 && !room.board && room.seats.size; i++) await Bun.sleep(100); /* the code can be quicker than the board */ if (!room.board) return sorry('The table is just being set up. Try again in a moment.'); room.used = Date.now(); return room.board.run(name, args);
  }
}
