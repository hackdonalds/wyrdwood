// Draws the little pictures of the ready-made maps with the game itself, into src/maps/pics.
//   npx vite build && npx vite preview --port 4173, then: node tools/map-pics.cjs [map ...]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), out = path.join(__dirname, '../src/maps/pics');
const VIEW = { dungeon: { x: 16, z: 15.5, yaw: 0.35, dist: 30 }, camp: { x: 15.5, z: 14.5, yaw: 0.4, dist: 21 }, town: { x: 16, z: 15.5, yaw: 0.4, dist: 25 }, harbour: { x: 18.5, z: 14.5, yaw: 0.5, dist: 27 }, castle: { x: 16, z: 16.5, yaw: 0.45, dist: 33 }, inn: { x: 16, z: 14, yaw: 0.35, dist: 22 }, village: { x: 16, z: 14.5, yaw: 0.45, dist: 25 }, yule: { x: 16, z: 15, yaw: 0.35, dist: 22 }, frost: { x: 16, z: 14, yaw: 0.35, dist: 29 }, blank: { x: 16, z: 16, yaw: 0.5, dist: 22 } };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 736, height: 552 }, reducedMotion: 'reduce' }); fs.mkdirSync(out, { recursive: true });
  await p.goto(`http://localhost:${process.env.PORT || 4173}/?debug`); await p.waitForFunction(() => window.__lh?.stage.ready, null, { timeout: 40000 }); const { MAPS } = await import('../src/maps/index.js'), { rle } = await import('../src/world.js');
  const all = [...MAPS, { id: 'blank', make: () => ({ v: 1, s: 2, o: [], g: rle(new Uint8Array(4096)), m: [], e: { h: 15, s: 1 }, x: [], d: [] }) }], only = process.argv.slice(2);
  for (const m of all) if (!only.length || only.includes(m.id)) {
    const s = m.make(); s.g = rle(new Uint8Array(4096)); s.m = []; await p.evaluate(([s, v]) => { __lh.stage.sky.first = true; __lh.app.openBoard(s); Object.assign(__lh.stage.orbit, { tilt: 0, ...v }); __lh.stage.moveCam(); __lh.stage.dirty = true; }, [s, VIEW[m.id]]); await p.waitForTimeout(2500);
    const u = await p.evaluate(() => { const s = __lh.stage, v = s.r.domElement, c = document.createElement('canvas'); c.width = 184; c.height = 138; s.dirty = true; s.frame(performance.now()); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(v, 0, 0, 184, 138); return c.toDataURL('image/jpeg', 0.72); });
    const f = Buffer.from(u.split(',')[1], 'base64'); fs.writeFileSync(path.join(out, m.id + '.jpg'), f); console.log(m.id, f.length);
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
