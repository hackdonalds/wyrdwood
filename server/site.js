// The built game. The list of files is made once, so no address can lead anywhere else. Text is sent packed.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
const TEXT = /\.(html|js|css|svg|json|webmanifest|txt)$/;
export function site(dir) {
  const files = new Map(), packed = new Map(); for (const f of existsSync(dir) ? readdirSync(dir, { recursive: true }) : []) { const p = join(dir, f), s = statSync(p); if (s.isFile()) files.set('/' + f.split(sep).join('/'), { p, tag: `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"` }); }
  if (files.has('/index.html')) files.set('/', files.get('/index.html')); else console.warn(`There is no game in ${dir}. Run "npm run build" first.`);
  return async (req, path) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } }); let q; try { q = files.get(decodeURIComponent(path)); } catch { /* not an address */ } if (!q) return new Response('Not found', { status: 404 });
    const f = Bun.file(q.p), h = { 'Content-Type': q.p.endsWith('.webmanifest') ? 'application/manifest+json' : f.type, ETag: q.tag, 'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "frame-ancestors 'none'" }; // the rest of the policy is in the page itself, see vite.config.js
    if (req.headers.get('If-None-Match') === q.tag) return new Response(null, { status: 304, headers: h });
    if (TEXT.test(q.p) && /\bgzip\b/.test(req.headers.get('Accept-Encoding') || '')) { if (!packed.has(q.p)) packed.set(q.p, Bun.gzipSync(await f.bytes())); return new Response(packed.get(q.p), { headers: { ...h, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } }); }
    const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('Range') || ''); if (m) { const a = +m[1], b = Math.min(f.size - 1, m[2] ? +m[2] : f.size); return a > b ? new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${f.size}` } }) : new Response(f.slice(a, b + 1), { status: 206, headers: { ...h, 'Content-Range': `bytes ${a}-${b}/${f.size}`, 'Accept-Ranges': 'bytes' } }); }
    return new Response(f, { headers: { ...h, 'Accept-Ranges': 'bytes' } });
  };
}
