import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
// Offline play: once everything is written, list the files with a hash of what is in them. The page and dist/sw.js both carry that version.
// Cutting out a figure (src/cut): what runs the network is taken from its package and zipped here, so it always fits the script. Nothing of it is fetched before somebody wants it.
const cut = () => {
  const run = () => gzipSync(fs.readFileSync(new URL('./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', import.meta.url)), { level: 9 });
  return { name: 'cut', transform(code, id) { return /onnxruntime-web/.test(id) ? { code: code.replace(/new URL\((["'`])ort-wasm[\w.-]*\.wasm\1,\s*import\.meta\.url\)/g, '({href:""})'), map: null } : null; }, generateBundle() { this.emitFile({ type: 'asset', fileName: 'cut/run.bin', source: run() }); }, configureServer(s) { s.middlewares.use((q, r, next) => /\/cut\/run\.bin$/.test(q.url) ? r.end(run()) : next()); } };
};
const offline = () => ({
  name: 'offline', apply: 'build',
  writeBundle({ dir }) {
    const all = fs.readdirSync(dir, { recursive: true }).map(f => f.split(path.sep).join('/')).filter(f => fs.statSync(path.join(dir, f)).isFile() && f !== 'sw.js').sort(), sw = fs.readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8');
    const sum = (l, s = '') => { const h = createHash('sha256').update(s); for (const f of l) h.update(f).update(fs.readFileSync(path.join(dir, f))); return h.digest('hex').slice(0, 16); }, page = path.join(dir, 'index.html');
    const noise = all.filter(f => f.endsWith('.mp3') || /^minis\/(?!knight|mage|goblin|skeleton)/.test(f)), files = all.filter(f => !/^minis\/(?!knight|mage|goblin|skeleton)|^cut\/|^index\.html$|^social\.jpg$|\.(mp3|woff|map)$|(^|\/)\./.test(f)), v = sum(['index.html', ...files, ...noise], sw);
    fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace('<meta charset="utf-8">', `$&\n<meta name="version" content="${v}">`));
    fs.writeFileSync(path.join(dir, 'sw.js'), sw.replace('__VERSION__', v).replace('__SOUNDS__', sum(noise)).replace("['__FILES__']", JSON.stringify(files)));
  },
});
// Only the game's own scripts may run in the page: a name or a letter that somebody else wrote can never become a program.
const fence = () => ({
  name: 'fence', apply: 'build', transformIndexHtml: { order: 'post', handler(html) {
    const own = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
    return html.replace('<meta charset="utf-8">', `$&\n<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'wasm-unsafe-eval' ${own}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'none'">`);
  } },
});
// three.js carries things this game never uses: headsets, and comments and indents inside its shaders. A new three.js that looks different stops the build.
const lean = () => ({
  name: 'lean', apply: 'build', transform(code, id) {
    if (!/three\/build\/three\.module(\.min)?\.js$/.test(id.split('?')[0])) return;
    const from = code.indexOf('class WebXRManager extends EventDispatcher {'), to = code.indexOf('\n}\n', from); if (from < 0 || to < 0) throw new Error('lean: three.js has changed, look at vite.config.js');
    const xr = "class WebXRManager extends EventDispatcher { constructor() { super(); this.enabled = this.isPresenting = this.cameraAutoUpdate = false; } setAnimationLoop() {} dispose() {} getEnvironmentBlendMode() { return null; } hasDepthSensing() { return false; } getDepthSensingMesh() { return null; } getCamera() { return null; } updateCamera() {} getFoveation() {} setFoveation() {}";
    code = code.slice(0, from) + xr + code.slice(to);
    code = code.replace(/^((?:const|var) \w+ = ")((?:[^"\\]|\\.)*)(";)$/gm, (m, a, s, z) => !s.includes('\\n') ? m : a + s.replace(/\\t/g, ' ').replace(/\/\*.*?\*\//g, '').replace(/\/\/.*?(?=\\n|$)/g, '').replace(/ +/g, ' ').replace(/(?: ?\\n ?)+/g, '\\n') + z);
    return { code, map: null };
  },
});
const server = { proxy: { '/ws': { target: 'http://localhost:8000', ws: true }, '/mcp': 'http://localhost:8000' } }; // npm run dev: the game from vite, the table from server/index.js
export default { base: './', server, build: { chunkSizeWarningLimit: 1500, assetsInlineLimit: 4096 }, worker: { format: 'es', plugins: () => [cut()] }, plugins: [lean(), cut(), fence(), offline()] };
