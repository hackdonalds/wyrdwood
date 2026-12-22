import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
// Offline play: once everything is written, list the files with a hash of what is in them. The page and dist/sw.js both carry that version.
const offline = () => ({
  name: 'offline', apply: 'build',
  writeBundle({ dir }) {
    const all = fs.readdirSync(dir, { recursive: true }).map(f => f.split(path.sep).join('/')).filter(f => fs.statSync(path.join(dir, f)).isFile() && f !== 'sw.js').sort(), sw = fs.readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8');
    const sum = (l, s = '') => { const h = createHash('sha256').update(s); for (const f of l) h.update(f).update(fs.readFileSync(path.join(dir, f))); return h.digest('hex').slice(0, 16); }, page = path.join(dir, 'index.html');
    const noise = all.filter(f => f.endsWith('.mp3')), files = all.filter(f => !/^index\.html$|^social\.jpg$|\.(mp3|woff|map)$|(^|\/)\./.test(f)), v = sum(['index.html', ...files, ...noise], sw);
    fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace('<meta charset="utf-8">', `$&\n<meta name="version" content="${v}">`));
    fs.writeFileSync(path.join(dir, 'sw.js'), sw.replace('__VERSION__', v).replace('__SOUNDS__', sum(noise)).replace("['__FILES__']", JSON.stringify(files)));
  },
});
export default { base: './', build: { chunkSizeWarningLimit: 1500, assetsInlineLimit: 4096 }, plugins: [offline()] };
