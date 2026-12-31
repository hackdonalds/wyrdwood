// The soundtrack. One track at a time, and never a hard change: the next one comes in while the last one goes out. A track is joined to its own
// beginning in the same way, so it goes on for as long as it is wanted. Tracks are fetched when they are first played.
export const BLEND = 5; // seconds
const RATE = 32000; // unpacked at this rate, a track takes a third less memory than it would otherwise; there is little to hear above 16 kHz
export class Jukebox {
  constructor(sound, url) { this.sound = sound; this.url = url; this.voices = []; this.bufs = new Map(); this.id = ''; this.vol = 0.6; this.asked = 0; this.last = 0; setInterval(() => this.tick(), 60); }
  /** id: a track, or '' for silence. at: when it was started on the table (ms), so that every device is at about the same place in it. */
  play(id, at = Date.now()) { if (id === this.id && (!id || at === this.at)) return; const same = id === this.id; this.id = id; this.at = at; if (!same) this.want = null; this.asked++; }
  volume(v) { this.vol = Math.min(1, Math.max(0, v)); }
  get on() { const { c, vol } = this.sound; return !!c && !!vol && c.state === 'running' && !document.hidden; }
  async load(id) {
    if (!this.bufs.has(id)) this.bufs.set(id, fetch(this.url + id + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((ok, no) => { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; let c; try { c = new O(2, 1, RATE); } catch { c = this.sound.c; } c.decodeAudioData(b, ok, no)?.catch?.(() => {}); })).catch(() => { setTimeout(() => this.bufs.delete(id), 15000); return null; }));
    return this.bufs.get(id);
  }
  start(id, buf, from) { // another voice, silent at first
    const c = this.sound.c; if (!this.bus) { this.bus = c.createGain(); this.bus.gain.value = this.vol; this.bus.connect(this.sound.out); }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; g.gain.value = 0; s.connect(g).connect(this.bus); s.start(0, from); const v = { id, s, g, k: 0, up: true, ends: c.currentTime + buf.duration - from }; for (const o of this.voices) o.up = false; this.voices.push(v); return v;
  }
  tick() {
    const c = this.sound.c; if (!this.on) { this.last = 0; return; } const now = c.currentTime, dt = this.last ? Math.min(0.5, now - this.last) : 0; this.last = now; if (this.bus) this.bus.gain.setTargetAtTime(this.vol, now, 0.12);
    const lead = this.voices.find(v => v.up); if (lead && lead.id !== this.id) lead.up = false;
    if (this.id && (!lead || lead.id !== this.id)) { const v = this.voices.find(v => v.id === this.id && v.ends - now > BLEND * 2); if (v) { for (const o of this.voices) o.up = o === v; } } // it was on its way out: back it comes
    if (this.id && this.want !== this.id && (!lead || lead.id !== this.id)) { // a track that is not sounding yet
      this.want = this.id; const id = this.id, n = this.asked; this.load(id).then(b => { if (n !== this.asked && id !== this.id) return; if (!b) { this.want = null; return; } if (!this.on) { this.want = null; return; } if (this.voices.some(v => v.up && v.id === id)) return; const len = Math.max(1, b.duration - BLEND), past = Math.max(0, (Date.now() - this.at) / 1000); this.start(id, b, past < 3 ? 0 : past % len); });
    } else if (lead && lead.id === this.id && !lead.next && lead.ends - now < BLEND + 0.05) { lead.next = true; this.load(this.id).then(b => { if (b && lead.id === this.id && this.on) this.start(this.id, b, 0); }); } // round again
    this.mix(now, dt);
    for (const id of this.bufs.keys()) if (id !== this.id && !this.voices.some(v => v.id === id)) this.bufs.delete(id); // the file itself stays on the device
  }
  mix(now, dt) {
    for (const v of this.voices) { v.k = Math.min(1, Math.max(0, v.k + (v.up ? dt : -dt) / BLEND)); v.g.gain.setTargetAtTime(Math.sin(v.k * Math.PI / 2), now, 0.03); } // equally loud all the way through
    this.voices = this.voices.filter(v => { if (v.up && now < v.ends || !v.up && v.k > 0 && now < v.ends) return true; try { v.s.stop(now + 0.15); } catch { /* has ended */ } setTimeout(() => v.g.disconnect(), 400); if (v.up) this.want = null; return false; });
  }
}
