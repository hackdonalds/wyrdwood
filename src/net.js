import { generateSecretKey, getPublicKey, finalizeEvent, verifyEvent, nip44 } from 'nostr-tools';
// Table talk over public Nostr relays. Content is encrypted with a key that only
// travels in the invite link; relays see a room hash and random public keys.
const LIVE = 21117;   // ephemeral: moves, rolls, presence, scene pushes
const SAVED = 30078;  // replaceable app data: the GM's latest scene, for late joiners
export const DEFAULT_RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net'];

const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const newKey = () => b64(generateSecretKey());
export const pubOf = sk => getPublicKey(un64(sk));
export const randomKey = () => b64(crypto.getRandomValues(new Uint8Array(32)));
export function cleanRelay(s) { s = s.trim(); if (!s) return null; if (!/^wss?:\/\//i.test(s)) s = 'wss://' + s; try { const u = new URL(s); return u.hostname.includes('.') || u.hostname === 'localhost' ? u.href.replace(/\/$/, '') : null; } catch { return null; } }

export async function roomTag(key) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', un64(key))); return [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join(''); }

// A note only one person can read, and a table's saved event made without being connected to it.
export const sealTo = (sk, pub, s) => nip44.v2.encrypt(s, nip44.v2.utils.getConversationKey(un64(sk), pub));
export const openFrom = (sk, pub, s) => nip44.v2.decrypt(s, nip44.v2.utils.getConversationKey(un64(sk), pub));

export class Net {
  constructor({ sk, key, gm, onMsg, onStatus }) { this.sk = un64(sk); this.pub = getPublicKey(this.sk); this.key = un64(key); this.keyStr = key; this.gm = gm; this.onMsg = onMsg; this.onStatus = onStatus; this.links = new Map(); this.seen = new Set(); this.lastSaved = 0; this.pendingSaved = null; this.asides = new Map(); this.sent = new Map(); }
  async start(relays) { this.tag = await roomTag(this.keyStr); if (!this.stopped) this.setRelays(relays); }
  setRelays(urls) { for (const [u, l] of this.links) if (!urls.includes(u)) { l.dead = true; clearTimeout(l.timer); l.ws?.close(); this.links.delete(u); } for (const u of urls) if (!this.links.has(u)) { const l = { url: u, tries: 0, state: 'connecting' }; this.links.set(u, l); this.open(l); } this.onStatus(); }
  open(l) {
    if (l.dead) return; l.state = 'connecting'; let ws; try { ws = l.ws = new WebSocket(l.url); } catch { l.state = 'down'; this.onStatus(); return; }
    const slow = setTimeout(() => ws.close(), 10000);
    ws.onopen = () => {
      clearTimeout(slow); l.state = 'up'; l.tries = 0; l.note = '';
      ws.send(JSON.stringify(['REQ', 'live', { kinds: [LIVE], '#d': [this.tag] }]));
      ws.send(JSON.stringify(['REQ', 'saved', { kinds: [SAVED], authors: [this.gm], '#d': [this.tag], limit: 1 }]));
      if (this.lastEvt) ws.send(this.lastEvt); for (const s of this.owed?.(l.url) || []) ws.send(s); this.onStatus(); this.onMsg({ t: 'open' }, this.pub);
    };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m[0] === 'EVENT') this.recv(m[2]); else if (m[0] === 'OK' && (m[2] === true || /^(duplicate|replaced)/.test(m[3])) && this.taken?.(m[1], l.url)) return; else if (m[0] === 'OK' && m[2] === true && this.sent.has(m[1])) this.onAside?.(l.url, this.sent.get(m[1])); else if (m[0] === 'OK' && m[2] === false) { l.note = String(m[3] || 'refused').slice(0, 80); this.onStatus(); } else if (m[0] === 'CLOSED') { l.note = String(m[2] || 'closed').slice(0, 80); this.onStatus(); } };
    ws.onclose = () => { clearTimeout(slow); if (l.dead || l.ws !== ws) return; l.state = 'down'; this.onStatus(); l.timer = setTimeout(() => this.open(l), Math.min(30000, 1000 * 2 ** l.tries++) * (0.7 + Math.random() * 0.6)); };
  }
  // Phones drop sockets in the background; call this on return.
  wake() { for (const l of this.links.values()) if (l.state === 'down') { clearTimeout(l.timer); l.tries = 0; this.open(l); } }
  recv(ev) {
    if (this.stopped || !ev || this.seen.has(ev.id)) return;
    const d = ev.tags?.find?.(t => t[0] === 'd')?.[1]; if (d !== this.tag && !(this.asides.has(d) && ev.kind === SAVED && ev.pubkey === this.gm) || !verifyEvent(ev)) return;
    this.seen.add(ev.id); if (this.seen.size > 3000) this.seen = new Set([...this.seen].slice(-1000));
    if (ev.kind === LIVE && ev.created_at < Date.now() / 1000 - 600) return;
    let m; try { m = JSON.parse(nip44.v2.decrypt(ev.content, this.key)); } catch { return; }
    if (m && typeof m === 'object') try { this.onMsg(m, ev.pubkey, ev.kind === SAVED); } catch (e) { console.warn('ignored message', e); }
  }
  // Things too big for the scene are saved one by one, each under a tag of its own that only people with the key can work out.
  async asideTag(id) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(this.tag + this.keyStr + id))); return [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  async want(ids) { if (!this.tag || !ids.length) return; const d = await Promise.all(ids.map(i => this.asideTag(i))); for (const t of d) this.asides.set(t, 1); this.push(JSON.stringify(['REQ', 'aside', { kinds: [SAVED], authors: [this.gm], '#d': d, limit: d.length }])); }
  async aside(id, m) { const s = this.make(SAVED, m, Math.floor(Date.now() / 1000), await this.asideTag(id)); this.sent.set(JSON.parse(s)[1].id, id); return s; }
  make(kind, m, at, d = this.tag) { const ev = finalizeEvent({ kind, created_at: at, tags: [['d', d]], content: nip44.v2.encrypt(JSON.stringify(m), this.key) }, this.sk); this.seen.add(ev.id); return JSON.stringify(['EVENT', ev]); }
  push(s) { for (const l of this.links.values()) if (l.ws?.readyState === 1) l.ws.send(s); }
  send(m) { if (this.tag) this.push(this.make(LIVE, { ...this.mark?.(), ...m }, Math.floor(Date.now() / 1000))); }
  save(get, now) { // throttled so public relays stay friendly
    if (this.pendingSaved && !now || now && !this.tag) return; clearTimeout(this.pendingSaved); this.pendingSaved = setTimeout(() => { this.pendingSaved = null; const at = Math.max(Math.floor(Date.now() / 1000), this.lastSaved + 1); this.lastSaved = at; this.lastEvt = this.make(SAVED, get(), at); this.push(this.lastEvt); }, now ? 0 : 4000);
  }
  last(m) { clearTimeout(this.pendingSaved); const s = this.lastEvt = this.make(SAVED, m, Math.max(Math.floor(Date.now() / 1000), this.lastSaved) + 1); this.push(s); return s; } // the final word in this room
  get up() { return [...this.links.values()].filter(l => l.state === 'up').length; }
  stop() { this.stopped = true; clearTimeout(this.pendingSaved); for (const l of this.links.values()) { l.dead = true; clearTimeout(l.timer); l.ws?.close(); } this.links.clear(); }
}
