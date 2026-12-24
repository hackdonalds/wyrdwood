// The service worker: keeps the game on the device so it opens without a network. vite.config.js fills in the version and the lists and writes it to dist/sw.js.
const V = '__VERSION__', SOUNDS = '__SOUNDS__', FILES = ['__FILES__'];
const base = new URL('./', self.location), ours = `wyrd:${base.pathname}:`, GAME = ours + V, SOUND = `${ours}sound-${SOUNDS}`; // the path is in the name, as copies of the site may share one host
const HOME = base.href, list = new Set(FILES.map(f => new URL(f, base).href)), any = { ignoreVary: true };
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(no, ms, new Error('slow')))]);

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(GAME), get = async u => {
    const hashed = u.includes('/assets/'), r = hashed && await caches.match(u, any) || await fetch(u, { cache: hashed ? 'default' : 'reload' }); if (!r.ok) throw new Error('missing ' + u);
    if (u === HOME) { const t = await r.clone().text(); if (!t.includes(V)) throw new Error('the page is of another version'); } // half a release: try again later
    await c.put(u, r);
  };
  try { await Promise.all([HOME, ...list].map(get)); } catch (err) { await caches.delete(GAME); throw err; }
})()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith(ours) && k !== GAME && k !== SOUND) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'version') e.ports[0]?.postMessage(V); if (e.data === 'go') self.skipWaiting(); });

// The page and files whose names stay the same come from the network when it answers in time, so an old copy never meets a new game.
async function fresh(q, key, ms) {
  const kept = await caches.open(GAME).then(c => c.match(key, any)).catch(() => null), net = fetch(q, { cache: 'no-cache' }); if (!kept) return net;
  try { const r = await soon(net, ms); return r.ok || r.type === 'opaqueredirect' ? r : kept; } catch { net.catch(() => {}); return kept; }
}
async function asset(q) { return await caches.match(q.url, any).catch(() => null) || fetch(q); }
// Minis that do not come with the first visit are kept once they were on a board.
async function later(e) { const c = await caches.open(SOUND).catch(() => null), k = await c?.match(e.request.url, any); if (k) return k; const r = await fetch(e.request); if (r.ok && c) e.waitUntil(c.put(e.request.url, r.clone()).catch(() => { /* no room */ })); return r; }
// Sounds are kept whole when first asked for; players that ask for a part get that part.
async function sound(e) {
  const u = e.request.url, c = await caches.open(SOUND).catch(() => null); let r = await c?.match(u, any);
  if (!r) { r = await fetch(u); if (r.status !== 200) return r; if (c) e.waitUntil(c.put(u, r.clone()).catch(() => { /* no room */ })); }
  const m = /^bytes=(\d*)-(\d*)$/.exec(e.request.headers.get('range') || ''); if (!m || !m[1] && !m[2]) return r;
  const b = await r.arrayBuffer(), n = b.byteLength, from = m[1] ? +m[1] : Math.max(0, n - m[2]), to = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${n}` } });
  return new Response(b.slice(from, to + 1), { status: 206, headers: { 'Content-Type': r.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': `bytes ${from}-${to}/${n}`, 'Content-Length': String(to - from + 1), 'Accept-Ranges': 'bytes' } });
}
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return; u.search = u.hash = '';
  if (q.mode === 'navigate') { if (u.href === HOME || u.href === HOME + 'index.html') e.respondWith(fresh(q, HOME, 2500)); return; }
  if (u.href.startsWith(HOME + 'assets/')) e.respondWith(asset(q)); else if (/\.mp3$/.test(u.pathname)) e.respondWith(sound(e)); else if (/\/minis\/\w+\.glb$/.test(u.pathname) && !list.has(u.href)) e.respondWith(later(e)); else if (list.has(u.href)) e.respondWith(fresh(q, u.href, 2000));
});
