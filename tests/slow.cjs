// Loaded before every suite. SHARP=1 draws the board in full; without it the board is drawn small, as there is no graphics card and drawing is most of the work.
// Screenshots are small too (window.small), as nobody looks at them unless something is wrong: SHARP=1 npm test -- <suite> makes good ones.
// THROTTLE=4 makes the browser itself that much slower, to see here what a slow machine sees.
// On slow machines (SLOW=3, or on GitHub) every fixed wait and time limit is stretched by that much.
const k = +process.env.SLOW || (process.env.CI ? 3 : 1);
const drag = +process.env.THROTTLE || 1, small = !process.env.SHARP;
if (k !== 1 || drag !== 1 || small) {
  const { chromium } = require('playwright'), launch = chromium.launch.bind(chromium), more = o => o && typeof o.timeout === 'number' ? { ...o, timeout: o.timeout * k } : o;
  const page = p => {
    for (const f of ['waitForTimeout', 'setDefaultTimeout', 'setDefaultNavigationTimeout']) { const was = p[f].bind(p); p[f] = ms => was(ms * k); }
    const wait = p.waitForFunction.bind(p); p.waitForFunction = (f, a, o) => wait(f, a, more(o)); p.setDefaultTimeout(30000); return p;
  };
  const context = async c => { if (small) await c.addInitScript(() => { window.small = 0.3; Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.25 }); }); const make = c.newPage.bind(c); c.newPage = async () => { const p = await make(); if (drag !== 1) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: drag }); return page(p); }; return c; };
  chromium.launch = async o => { const b = await launch(o), make = b.newContext.bind(b), one = b.newPage.bind(b); b.newContext = async q => context(await make(q)); b.newPage = async q => page(await one(q)); return b; };
}
