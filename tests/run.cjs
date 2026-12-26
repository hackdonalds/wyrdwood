// npm test: builds the game, serves it with a local relay, and plays every suite in a real browser.
//   node tests/run.cjs [word ...]   only suites whose name holds one of the words, e.g. `npm test -- touch dice`
//   SHARD=1/4  only the first of four parts that take about as long
//   SET=core   only what has to pass before the site is updated; SET=rest is everything else
//   SLOW=3     stretch every wait, for slow machines
//   SLOTS=n  browsers at once    LIMIT=n  seconds one suite may take    KEEP=1  use the site that is already in dist
// Any tests/*.cjs is picked up by itself. A suite fails on a bad exit code or on a line that starts with FAIL.
const { spawn, spawnSync } = require('child_process'), fs = require('fs'), http = require('http'), net = require('net'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(__dirname, 'out'), HELPERS = new Set(['run', 'relay', 'slow']);
const PARTS = { e2e: ['table', 'late'], access: ['screens', 'keys'], native: ['agent', 'talk'], touch: ['walls', 'garden', 'dice', 'build', 'lines', 'sky', 'rooms', 'magic', 'play', 'edit', 'shops', 'minis'], nodes: ['lines', 'minis'] };
// Seconds each suite takes on GitHub. Only used to share the work out evenly, so near enough is fine; the end of each run lists the real ones.
const TIMES = { light: 40, world: 90, duel: 90, voices: 90, 'native agent': 120, 'native talk': 90, lang: 90, 'e2e late': 313, guide: 256, solid: 243, combat: 210, measure: 206, 'e2e table': 197, maps: 196, 'touch build': 174, 'touch play': 157, 'access screens': 143, 'touch magic': 127, mymini: 123, offline: 119, 'nodes minis': 114, 'touch sky': 106, 'touch garden': 104, tables: 102, 'touch rooms': 98, 'touch edit': 87, 'access keys': 76, 'nodes lines': 74, together: 73, 'touch lines': 70, 'touch dice': 66, 'touch minis': 52, height: 49, ai: 35, 'touch walls': 32, fence: 23, 'touch shops': 20 };
// Drawing, playing, dice, saved boards and two players at one table: what must never go live broken.
const CORE = new Set(['light', 'world', 'duel', 'native talk', 'e2e table', 'together', 'offline', 'maps', 'ai', 'fence', 'touch walls', 'touch build', 'touch lines', 'touch garden', 'touch rooms', 'touch edit', 'touch dice', 'touch play', 'touch minis', 'touch shops', 'touch sky']);
const cpus = os.cpus().length, slots = +process.env.SLOTS || (process.env.CI ? 2 : Math.max(1, Math.min(3, cpus - 1))), limit = +process.env.LIMIT || (process.env.CI ? 900 : 300);
const words = process.argv.slice(2), kids = new Set(), sec = t => Math.round((Date.now() - t) / 1000) + 's';
const vite = path.join(root, 'node_modules/vite/bin/vite.js'), flock = spawnSync('flock', ['--version']).status === 0; // slot.sh shares places with other runs on this machine

const port = () => new Promise((ok, no) => { const s = net.createServer(); s.on('error', no); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const reach = async (p, ms = 20000) => { for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 100))) if (await new Promise(ok => { const c = net.connect(p, 'localhost', () => { c.destroy(); ok(true); }); c.on('error', () => ok(false)); })) return; throw new Error('nothing answers on port ' + p); };
// Its own small web server, so a preview that is already open in this folder is not in the way.
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/manifest+json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', mp3: 'audio/mpeg', ogg: 'audio/ogg', glb: 'model/gltf-binary' };
const serve = dir => http.createServer((q, a) => { let f; try { f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); } catch { f = dir; } if (f.endsWith(path.sep)) f += 'index.html'; if (!f.startsWith(dir)) f = ''; fs.readFile(f, (e, d) => { a.writeHead(e ? 404 : 200, { 'Content-Type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream' }); a.end(e ? '' : d); }); });
function start(cmd, args, env = {}) { const k = spawn(cmd, args, { cwd: root, env: { ...process.env, ...env }, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }); kids.add(k); k.on('exit', () => kids.delete(k)); return k; }
const stop = k => { try { process.kill(-k.pid, 'SIGKILL'); } catch { /* already gone */ } }; // its own group, so its browser goes too
const tidy = () => { for (const k of kids) stop(k); if (tidy.dir) fs.rmSync(tidy.dir, { recursive: true, force: true }); };
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { tidy(); process.exit(130); });

function play(job, env, n) {
  return new Promise(done => {
    const args = ['node', '-r', './tests/slow.cjs', path.join('tests', job.file), ...job.args]; let log = '', late = false, timer; const from = Date.now(), file = path.join(out, `${job.name.replace(' ', '-')}${n ? '.retry' : ''}.log`); fs.writeFileSync(file, '');
    const k = flock ? start('bash', ['tests/slot.sh', 'timeout', '-k', '5', String(limit), ...args], env) : start(args[0], args.slice(1), env);
    if (!flock) timer = setTimeout(() => { late = true; stop(k); }, limit * 1000);
    for (const s of [k.stdout, k.stderr]) s.on('data', d => { log += d; fs.appendFileSync(file, d); });
    k.on('close', code => {
      clearTimeout(timer); stop(k); if (code === 124 || code === 137) late = true; const bad = log.split('\n').filter(l => /^(FAIL|ERR)\b/.test(l) || /\bPAGEERR\b/.test(l)); if (late) bad.push(`took longer than ${limit}s`); else if (code && !bad.length) bad.push(...log.trim().split('\n').slice(-4), `exit code ${code}`);
      done({ ok: !code && !bad.length, bad, time: sec(from), n: log.split('\n').filter(l => /^ok\b/.test(l)).length });
    });
  });
}

(async () => {
  const t0 = Date.now(); fs.mkdirSync(out, { recursive: true });
  let jobs = fs.readdirSync(__dirname).filter(f => f.endsWith('.cjs') && !HELPERS.has(f.slice(0, -4))).sort().flatMap(file => { const k = file.slice(0, -4); return (PARTS[k] || [null]).map(a => ({ file, name: a ? `${k} ${a}` : k, args: a ? [a] : [] })); });
  if (words.length) jobs = jobs.filter(j => words.some(w => j.name.includes(w))); if (!jobs.length) throw new Error('no suite is called ' + words.join(', '));
  if (process.env.SET) jobs = jobs.filter(j => CORE.has(j.name) === (process.env.SET === 'core'));
  const long = j => TIMES[j.name] || 90; jobs.sort((a, b) => long(b) - long(a)); // the longest ones first
  if (process.env.SHARD) { const [i, n] = process.env.SHARD.split('/').map(Number), parts = Array.from({ length: n }, () => ({ t: 0, l: [] })); for (const j of jobs) { const p = parts.reduce((a, b) => b.t < a.t ? b : a); p.t += long(j); p.l.push(j); } jobs = parts[i - 1].l; if (!jobs.length) { console.log('nothing for this machine'); process.exit(0); } } // this machine's part of the work
  let dir = path.join(root, 'dist'); if (!process.env.KEEP) { dir = tidy.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wyrdwood-')); const b = spawnSync(process.execPath, [vite, 'build', '--outDir', dir, '--emptyOutDir', '--logLevel', 'warn'], { cwd: root, stdio: 'inherit' }); if (b.status) throw new Error('the build failed'); }
  const PORT = await port(), RELAY = await port(), env = { PORT: String(PORT), RELAY: String(RELAY) };
  serve(dir).listen(PORT); start(process.execPath, ['tests/relay.cjs'], env).stderr.pipe(process.stderr);
  await Promise.all([reach(PORT), reach(RELAY)]); console.log(`${jobs.length} suites, ${slots} at a time (built in ${sec(t0)})\n`);
  const failed = [], flaky = [], queue = jobs.slice(), w = Math.max(...jobs.map(j => j.name.length));
  await Promise.all(Array.from({ length: Math.min(slots, jobs.length) }, async () => {
    for (let j; (j = queue.shift());) {
      let r = await play(j, env, 0), first = null; if (!r.ok) { first = r; r = await play(j, env, 1); }
      const say = r.ok ? first ? 'FLAKY' : 'pass ' : 'FAIL '; if (!r.ok) failed.push(j.name); else if (first) flaky.push(j.name);
      console.log(`${say} ${j.name.padEnd(w)} ${String(r.n).padStart(3)} checks ${r.time.padStart(5)}`); if (first) for (const l of (r.ok ? first : r).bad.slice(0, 8)) console.log('        ' + l.slice(0, 240));
    }
  }));
  console.log(`\n${jobs.length - failed.length} of ${jobs.length} passed in ${sec(t0)}${flaky.length ? `, ${flaky.length} only on the second try (${flaky.join(', ')})` : ''}${failed.length ? `\nFailed: ${failed.join(', ')}. Logs and pictures are in tests/out.` : ''}`);
  tidy(); process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e.message); tidy(); process.exit(1); });
