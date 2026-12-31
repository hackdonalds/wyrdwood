// Everything you hear is a real recording (see public/sound/credits.json), fetched the first
// time it is needed. Loops fade with weather, hour and distance; the rest are single shots.
import { clamp, curve, inside, hourOf } from './world.js';
import { CHIMES } from './chime.js';
const LOOPS = ['wind', 'river', 'fire', 'rain', 'crickets', 'birds', 'tavern', 'storm', 'lute'], URL0 = import.meta.env.BASE_URL + 'sound/';
const PICK = { thunder: 3, dice: 3, sword: 2, place: 2, build: 2, magic: 2 }, ease = (d, r) => 1 / (1 + (d / r) ** 2);

export class Sound {
  constructor(st, vol, music) {
    this.st = st; this.vol = vol; this.music = music; this.bufs = new Map(); this.on = new Map(); this.said = []; this.shots = new Set(); this.last = {}; this.owl = 20; st.snd = (n, o) => this.play(n, o);
    const go = () => this.wake(); for (const k of ['pointerup', 'touchend', 'keydown', 'click']) addEventListener(k, go, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!this.c) return; document.hidden ? this.c.suspend() : this.vol && this.c.resume(); }); setInterval(() => this.mix(), 300);
  }
  wake() { // browsers allow sound only after a touch
    if (!this.vol) return; try {
      if (!this.c) {
        const c = this.c = new (window.AudioContext || window.webkitAudioContext)(); this.out = c.createGain(); this.out.gain.value = this.vol; const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; this.out.connect(lim).connect(c.destination);
        this.far = c.createBiquadFilter(); this.far.type = 'lowpass'; this.far.frequency.value = 18000; this.far.connect(this.out); // weather goes through here: walls dull it
        fetch(URL0 + 'meta.json').then(r => r.json()).catch(() => ({})).then(m => { this.meta = m; this.mix(); }); for (const n of ['dice1', 'dice2', 'dice3', 'place1', 'place2']) this.load(n);
      }
      if (this.c.state !== 'running' && !document.hidden) this.c.resume();
    } catch { this.vol = 0; /* no sound on this device */ }
  }
  volume(v) { this.vol = v; if (v) this.wake(); if (this.out) { this.out.gain.setTargetAtTime(v, this.c.currentTime, 0.05); if (!v) this.c.suspend(); } }
  duck(on) { if (this.out) this.out.gain.setTargetAtTime(on ? this.vol * 0.35 : this.vol, this.c.currentTime, 0.15); } // while somebody speaks
  cut() { for (const g of this.shots) g.gain.setTargetAtTime(0, this.c.currentTime, 0.08); this.shots.clear(); } // single sounds end now
  load(n) {
    let q = this.bufs.get(n); if (!q) this.bufs.set(n, q = CHIMES[n] ? Promise.resolve().then(() => CHIMES[n](this.c)).catch(() => null) : fetch(URL0 + n + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((ok, no) => this.c.decodeAudioData(b, ok, no)?.catch?.(() => {}))).catch(() => null)); return q;
  }
  // A single sound. o: x, z where; v loudness; rate; wait seconds; gap shortest time between two of them
  play(name, o = {}) {
    this.said.push(name); if (this.said.length > 60) this.said.shift(); const { c } = this; if (!c || !this.vol || document.hidden || c.state !== 'running') return;
    const now = c.currentTime, at = now + (o.wait || 0); if (o.gap && now - (this.last[name] || -9) < o.gap) return; this.last[name] = now;
    const n = PICK[name] ? name + (1 + Math.floor(Math.random() * PICK[name])) : name;
    this.load(n).then(b => b || (n === name ? null : this.load(name + 1))).then(b => {
      if (!b || c.currentTime - at > 1.2) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = (o.rate || 1) * (0.94 + Math.random() * 0.12); let v = (o.v ?? 0.7) * (n === 'magic2' ? 0.45 : 1), pan = 0;
      if (o.x !== undefined) { const q = this.st.orbit, d = Math.hypot(o.x - q.x, o.z - q.z); v *= ease(d, 11) * ease(Math.max(0, q.dist - 12), 30); pan = clamp(((o.x - q.x) * Math.cos(q.yaw) - (o.z - q.z) * Math.sin(q.yaw)) / (q.dist * 0.6), -0.8, 0.8); }
      g.gain.value = v; s.connect(g); let end = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); end = p; } end.connect(this.out); s.start(Math.max(at, c.currentTime), b.skip ??= lead(b)); this.shots.add(g); s.onended = () => this.shots.delete(g);
    });
  }
  loop(n, v) { // v is where the loudness should be heading
    this.want[n] = v; if (!this.c || this.c.state !== 'running') return; let q = this.on.get(n); if (!q) { if (v < 0.004) return; this.on.set(n, q = { g: this.c.createGain() }); q.g.gain.value = 0; q.g.connect(['wind', 'rain', 'river', 'storm', 'crickets', 'birds'].includes(n) ? this.far : this.out); q.idle = 0;
      this.load(n).then(b => { if (!b || !this.on.has(n)) return; const s = q.s = this.c.createBufferSource(), m = this.meta?.[n]; s.buffer = b; s.loop = true; if (m) { s.loopStart = m.a; s.loopEnd = m.b; } s.connect(q.g); s.start(0, (m?.a || 0) + Math.random() * ((m ? m.b - m.a : b.duration) - 0.1)); }); }
    q.g.gain.setTargetAtTime(v, this.c.currentTime, 0.7); q.idle = v < 0.004 ? q.idle + 1 : 0; if (q.idle > 30) { q.s?.stop(); q.g.disconnect(); this.on.delete(n); }
  }
  mix() {
    this.want = {}; const { st } = this, w = st.w, sky = st.sky, e = sky?.env; if (!e || !this.meta && this.c || document.hidden) return; const o = st.orbit, [cloud, rain, snow, mist, wind, storm] = sky.k, sea = sky.sea, day = clamp((st.u.uDay.value - 0.22) / 0.78, 0, 1), close = ease(Math.max(0, o.dist - 9), 22);
    const { cut } = st.view, home = cut && o.dist < 20 ? w.of('b').find(b => inside(b, o.x, o.z)) : null, room = home ? 1 : 0; if (this.c) this.far.frequency.setTargetAtTime(room ? 750 : 18000, this.c.currentTime, 0.5);
    let river = 9e9; for (const q of w.of('water')) for (const [x, z] of curve(q)) river = Math.min(river, Math.max(0, Math.hypot(x - o.x, z - o.z) - q.w / 2));
    let fire = 9e9; for (const [x, , z] of st.fires) fire = Math.min(fire, Math.hypot(x - o.x, z - o.z)); for (const q of w.fx.values()) if (q.k === 'fire') fire = Math.min(fire, Math.max(0, Math.hypot(q.x - o.x, q.z - o.z) - q.r));
    let inn = 0; for (const b of w.of('b')) if (b.i === 'tavern' && w.lit(b.id)) inn = Math.max(inn, b === home ? 1 : 0.2 * ease(Math.max(0, Math.hypot(b.x - o.x, b.z - o.z) - b.w / 2), 3.5) * close); const eve = 0.55 + 0.45 * (1 - day), eerie = e.m === 3, fair = clamp(1 - rain * 2 - storm, 0, 1);
    if (eerie) inn *= 0.25; this.loop('wind', clamp((wind - 0.35) * 0.16 + (eerie ? 0.16 : 0) + snow * 0.08, 0.03, 0.42)); this.loop('storm', storm * 0.35); this.loop('rain', rain * 0.5);
    this.loop('river', snow + sky.snow > 0.7 ? 0 : 0.5 * ease(river, 3.5) * (0.25 + 0.75 * close)); this.loop('fire', 0.75 * ease(fire, 2.2) * close * (fire < 9 ? 1 : 0)); this.loop('birds', (eerie ? 0 : 0.26) * fair * clamp(day * 1.6 - 0.5, 0, 1) * (1 - sea[3] * 0.85) * (1 - sea[2] * 0.5) * (1 - mist * 0.6)); this.loop('crickets', 0.3 * fair * (1 - day) ** 1.5 * (1 - sea[3]) * (eerie ? 0.5 : 1));
    this.loop('tavern', 0.5 * inn * eve); this.loop('lute', this.music && !eerie ? 0.3 * inn * eve : 0);
    if ((this.owl -= 0.3) < 0) { this.owl = 25 + Math.random() * 50; if (day < 0.3 && fair > 0.5) this.play('owl', { v: 0.28 }); }
  }
}
// Some decoders put a little silence in front; a knock has to come on time.
function lead(b) { const d = b.getChannelData(0), n = Math.min(d.length, b.sampleRate * 0.12); for (let i = 0; i < n; i++) if (Math.abs(d[i]) > 0.02) return Math.max(0, i / b.sampleRate - 0.002); return 0; }
