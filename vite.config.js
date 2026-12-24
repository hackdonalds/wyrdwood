import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
// Offline play: once everything is written, list the files with a hash of what is in them. The page and dist/sw.js both carry that version.
const offline = () => ({
  name: 'offline', apply: 'build',
  writeBundle({ dir }) {
    const all = fs.readdirSync(dir, { recursive: true }).map(f => f.split(path.sep).join('/')).filter(f => fs.statSync(path.join(dir, f)).isFile() && f !== 'sw.js').sort(), sw = fs.readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8');
    const sum = (l, s = '') => { const h = createHash('sha256').update(s); for (const f of l) h.update(f).update(fs.readFileSync(path.join(dir, f))); return h.digest('hex').slice(0, 16); }, page = path.join(dir, 'index.html');
    const noise = all.filter(f => f.endsWith('.mp3') || /^minis\/(?!knight|mage|goblin|skeleton)/.test(f)), files = all.filter(f => !/^minis\/(?!knight|mage|goblin|skeleton)|^index\.html$|^social\.jpg$|\.(mp3|woff|map)$|(^|\/)\./.test(f)), v = sum(['index.html', ...files, ...noise], sw);
    fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace('<meta charset="utf-8">', `$&\n<meta name="version" content="${v}">`));
    fs.writeFileSync(path.join(dir, 'sw.js'), sw.replace('__VERSION__', v).replace('__SOUNDS__', sum(noise)).replace("['__FILES__']", JSON.stringify(files)));
  },
});
// Only the game's own scripts may run in the page: a name or a letter that somebody else wrote can never become a program.
const fence = () => ({
  name: 'fence', apply: 'build', transformIndexHtml: { order: 'post', handler(html) {
    const own = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
    return html.replace('<meta charset="utf-8">', `$&\n<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'wasm-unsafe-eval' ${own}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src * data: blob:; object-src 'none'; base-uri 'self'; form-action 'none'">`);
  } },
});
export default { base: './', build: { chunkSizeWarningLimit: 1500, assetsInlineLimit: 4096 }, plugins: [fence(), offline()] };
