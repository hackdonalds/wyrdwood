// Your own minis: a picture printed on thick card, or a 3D file on the GM's device with such a card for everybody else.
//   The table's list (id, name, shape, colour) travels with the scene in app.shared.own. Pictures never do: each is its own message,
//   { t: 'kpic', k: id, d: base64 picture, p: cut line }, sent live when somebody asks with { t: 'kask', l: [ids] } and saved on the relays under its own tag.
//   An id is 'x' and a hash of shape, colour, cut line and picture, so a picture that does not belong is refused.
//   app.minis = {
//     list()      → [{ id, n: name, s: shape, c: colour, have: picture is here }] of this table
//     pack(ids?)  → { v: 1, l: [{ n, s, c, p, d }] }   plain JSON for a scene file, about 8–20 KB per mini (default: every kind of this table)
//     make(file, name, shape)  → Promise of the id of a new kind, from a picture or a .glb, without asking anything; remove(id) takes one away for good
//     load(data)  → Promise of the ids that were taken in. Everything is checked. Call it on the GM's device, before or after applyScene.
//   }
import './mymini.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OWN } from '../scene.js';
import { able, here, plain, figure as findFigure, SIZE as MB } from '../cut/cut.js';
import { fresh, result, retouch } from '../cut/retouch.js';

const MAX = 40, MINE = 60, CAP = 15000, AIM = 11000, GLB = 8e6, TRIS = 60000; // CAP keeps one encrypted event under 32 KB, which public relays take
const SIZE = [[208, 260], [208, 260], [240, 240]], TALL = [1.08, 1.08, 0.94], SHAPE = ['Card', 'Arch', 'Round'], INKS = ['#f4ecd8', '#2b2320', '#a5273a', '#2f6d9c', '#3f7d3a', '#d39a2e', '#6d4391'];
const ID = /^x[0-9a-f]{16}$/, HEX = /^#[0-9a-f]{6}$/;
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
async function idOf(q) { const h = new TextEncoder().encode(`${q.s}|${q.c}|${q.p}|`), a = new Uint8Array(h.length + q.b.length); a.set(h); a.set(q.b, h.length); return 'x' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', a))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join(''); }
// Width, height and type from the first bytes, so nothing strange or enormous ever reaches a decoder.
export function sizeOf(b) {
  const s = (i, n) => String.fromCharCode(...b.subarray(i, i + n)), v = new DataView(b.buffer, b.byteOffset, b.length);
  try {
    if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') { const k = s(12, 4); if (k === 'VP8 ') return [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff, 'image/webp']; if (k === 'VP8L') { const n = v.getUint32(21, true); return [(n & 0x3fff) + 1, (n >> 14 & 0x3fff) + 1, 'image/webp']; } if (k === 'VP8X' && !(b[20] & 2)) return [1 + (v.getUint32(24, true) & 0xffffff), 1 + (v.getUint32(26, true) >>> 8), 'image/webp']; return null; }
    if (b[0] === 0x89 && s(1, 3) === 'PNG') return [v.getUint32(16), v.getUint32(20), 'image/png'];
    if (b[0] === 0xff && b[1] === 0xd8) for (let i = 2; i < b.length - 9;) { if (b[i] !== 0xff) return null; const m = b[i + 1]; if (m === 0xff) { i++; continue; } if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [v.getUint16(i + 7), v.getUint16(i + 5), 'image/jpeg']; i += 2 + v.getUint16(i + 2); }
  } catch { /* cut short */ } return null;
}
const cleanCut = p => Array.isArray(p) && p.length <= 320 && !(p.length & 1) && (!p.length || p.length >= 8) && p.every(n => Number.isInteger(n) && n >= 0 && n <= 260) ? p : null;
async function decode(b) { const z = sizeOf(b); if (!z || z[2] === 'image/png' || z[0] < 8 || z[1] < 8 || z[0] > 320 || z[1] > 320) return null; try { return await createImageBitmap(new Blob([b], { type: z[2] })); } catch { return null; } }

// The cut line, in the picture's own pixels.
function lineOf(s, p) {
  const [w, h] = SIZE[s]; if (s === 0 && p?.length) { const l = []; for (let i = 0; i < p.length; i += 2) l.push([p[i], p[i + 1]]); return l; }
  const l = [], arc = (x, y, r, a, b, n) => { for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; l.push([x + Math.cos(t) * r, y + Math.sin(t) * r]); } }, P = Math.PI, r = 14;
  if (s === 2) { for (let i = 0; i < 48; i++) l.push([w / 2 + Math.cos(i / 24 * P) * w / 2, h / 2 + Math.sin(i / 24 * P) * h / 2]); return l; }
  if (s === 1) arc(w / 2, w / 2, w / 2, P, 2 * P, 28); else { arc(r, r, r, P, 1.5 * P, 5); arc(w - r, r, r, 1.5 * P, 2 * P, 5); } arc(w - 6, h - 6, 6, 0, P / 2, 3); arc(6, h - 6, 6, P / 2, P, 3); return l;
}
const trace = (g, l) => { g.beginPath(); l.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
// Round a figure with a see-through background: fatten it, give it a foot to stand on, keep one piece, walk round it and smooth the line.
function cutOut(cv) {
  const N = 4, [w, h] = SIZE[0], W = w / N + 2, H = h / N + 2, small = canvas(W - 2, H - 2), g = small.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0, W - 2, H - 2); const d = g.getImageData(0, 0, W - 2, H - 2).data, at = (x, y) => y * W + x; let m = new Uint8Array(W * H), low = 0, lx = 0, n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (d[((y - 1) * (W - 2) + x - 1) * 4 + 3] > 70) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j < 6) { const X = Math.min(W - 2, Math.max(1, x + i)), Y = Math.min(H - 2, Math.max(1, y + j)); m[at(X, Y)] = 1; low = Math.max(low, Y); }
  if (!low) return []; for (let y = Math.max(1, low - 5); y <= low; y++) for (let x = 1; x < W - 1; x++) if (m[at(x, y)]) { lx += x; n++; }
  const cx = Math.min(W - 11, Math.max(10, Math.round(lx / n))); for (let y = Math.max(1, low - 3); y < H - 1; y++) for (let x = cx - 9; x <= cx + 9; x++) m[at(x, y)] = 1;
  const flood = (from, v) => { const q = [from], s = new Uint8Array(W * H); s[from] = 1; while (q.length) { const i = q.pop(), x = i % W; for (const k of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (k >= 0 && k < W * H && !s[k] && m[k] === v) { s[k] = 1; q.push(k); } } return s; };
  m = flood(at(cx, H - 2), 1); m = flood(0, 0).map(v => 1 - v); let y0 = 1, x0 = 0; for (; !x0; y0++) for (let x = 1; x < W; x++) if (m[at(x, y0)]) { x0 = x; y0--; break; }
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1]], R = [[0, 0, 0, -1], [-1, 0, 0, 0], [-1, -1, -1, 0], [0, -1, -1, -1]], inn = (x, y) => m[at(x, y)]; let x = x0, y = y0, dir = 0, l = [];
  do { l.push([x, y]); x += D[dir][0]; y += D[dir][1]; const [rx, ry, lx2, ly] = R[dir], right = inn(x + rx, y + ry), left = inn(x + lx2, y + ly); if (!right) dir = (dir + 1) % 4; else if (left) dir = (dir + 3) % 4; } while ((x !== x0 || y !== y0 || dir !== 0) && l.length < 4000);
  for (let k = 0; k < 2; k++) l = l.map((p, i) => { const a = l[(i || l.length) - 1], b = l[(i + 1) % l.length]; return [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4]; });
  const thin = (a, b, e) => { const [p, q] = [l[a], l[b]], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; let bd = e, bi = 0; for (let i = a + 1; i < b; i++) { const t = Math.abs((q[0] - p[0]) * (l[i][1] - p[1]) - (q[1] - p[1]) * (l[i][0] - p[0])) / L; if (t > bd) { bd = t; bi = i; } } return bi ? [...thin(a, bi, e), ...thin(bi, b, e)] : [l[a]]; };
  const half = l.length >> 1; let out, e = 0.12; do { out = [...thin(0, half, e), ...thin(half, l.length - 1, e)]; e *= 1.4; } while (out.length > 150);
  return out.flatMap(([a, b]) => [Math.min(w, Math.max(0, Math.round((a - 1) * N))), Math.min(h, Math.max(0, Math.round((b - 1) * N)))]);
}

export default function (app) {
  const { stage, w, store, el, btn, I, sheet, toast, clip } = app;
  I.own = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M7 17V9a5 5 0 0 1 10 0v8M4 20.500h16M12 8v6M9 11h6"/></svg>';
  const pics = new Map(), mine = new Map(), thumbs = new Map(), solid = new Set(); let at = 0; // pictures here; the GM's own collection; little portraits; kinds shown in 3D on this device

  // On this device -----------------------------------------------------------
  let db = null; const ready = new Promise(ok => { try { const q = indexedDB.open('wyrdwood-minis', 1); q.onupgradeneeded = () => { for (const n of ['pics', 'mine', 'glb']) q.result.createObjectStore(n); }; q.onsuccess = () => { db = q.result; ok(); }; q.onerror = q.onblocked = () => ok(); } catch { ok(); } }); // private windows keep them only until closed
  const idb = (n, how, f) => ready.then(() => db ? new Promise(ok => { try { const t = db.transaction(n, how), q = f(t.objectStore(n)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => ok(undefined); } catch { ok(undefined); } }) : undefined);
  const put = (n, k, v) => idb(n, 'readwrite', s => s.put(v, k)), get = (n, k) => idb(n, 'readonly', s => s.get(k)), drop = (n, k) => idb(n, 'readwrite', s => s.delete(k));
  const keysOf = n => idb(n, 'readonly', s => s.getAllKeys()).then(l => l || []);
  async function stash(k, q) { await put('pics', k, { s: q.s, c: q.c, p: q.p, b: q.b }); const l = await keysOf('pics'); for (const o of l.filter(i => !OWN.has(i) && i !== k).slice(0, Math.max(0, l.length - 200))) drop('pics', o); } // at most 200 pictures, 3 MB

  // The card -----------------------------------------------------------------
  const flat = (o, x = {}) => stage.patch(new THREE.MeshLambertMaterial({ emissive: 0xffffff, emissiveIntensity: 0.2, ...o, ...x }), { mini: 1 });
  function cardOf(q, img) {
    const [pw, ph] = SIZE[q.s], H = TALL[q.s], k = H / ph, W = pw * k, sh = new THREE.Shape(lineOf(q.s, q.p).map(([x, y]) => new THREE.Vector2(x * k - W / 2, H - y * k)));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.036, bevelEnabled: true, bevelSize: 0.005, bevelOffset: -0.005, bevelThickness: 0.006, bevelSegments: 1, steps: 1 }), P = geo.attributes.position, U = geo.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / W + 0.5, P.getY(i) / H); geo.translate(0, 0.012, -0.018);
    const t = new THREE.CanvasTexture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const paper = new THREE.Color(q.c).lerp(new THREE.Color(0xd8c7a4), 0.72), block = new THREE.Color(0x4a3222);
    const g = new THREE.Group(), card = new THREE.Mesh(geo, [flat({ map: t, emissiveMap: t, color: 0xe6e6e6, emissiveIntensity: 0.12 }), flat({ color: paper, emissive: paper, emissiveIntensity: 0.1 })]), foot = new THREE.Group();
    for (const z of [-0.045, 0.045]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.062, 0.042), flat({ color: block, emissive: block, emissiveIntensity: 0.1 })); b.position.set(0, 0.024, z); foot.add(b); } // two strips hold the card
    g.add(card, foot); g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.layers.enable(2); o.userData.dm = stage.mats.miniD; } }); return g;
  }
  function blank(q) { const s = SIZE[q.s], c = canvas(...s), g = c.getContext('2d'); g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, ...s); g.strokeStyle = q.c; g.lineWidth = 16; trace(g, lineOf(q.s)); g.stroke(); g.fillStyle = '#6d4f35'; g.font = '700 130px Almendra,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(([...q.n][0] || '?').toUpperCase(), s[0] / 2, s[1] / 2); return c; }
  function portrait(q, img) { const [pw, ph] = SIZE[q.s], n = 120, k = (n - 8) / Math.max(pw, ph), c = canvas(n, n), g = c.getContext('2d'); g.translate((n - pw * k) / 2, (n - ph * k) / 2); g.scale(k, k); trace(g, lineOf(q.s, q.p)); g.save(); g.clip(); g.drawImage(img, 0, 0, pw, ph); g.restore(); g.strokeStyle = '#3a2314aa'; g.lineWidth = 3; g.stroke(); return c.toDataURL(); }
  function setThumb(k, u) { const old = thumbs.get(k); thumbs.set(k, u); if (old && old !== u) for (const i of document.querySelectorAll('img')) if (i.src === old) i.src = u; }
  function free(k) { const g = stage.models[k]; g?.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [o.material].flat()) m.map?.dispose(); }); } // the materials stay: the first compile may still be waiting for them
  function show(k, model) { const old = stage.models[k]; if (old) free(k); stage.remodel(k, model); }
  const info = k => OWN.get(k) || mine.get(k);
  function dress(k) { const q = info(k), d = pics.get(k); if (!q) return; if (d) { setThumb(k, portrait(d, d.img)); if (OWN.has(k) && !solid.has(k)) show(k, cardOf(d, d.img)); } else { const c = blank(q); setThumb(k, portrait({ s: q.s }, c)); if (OWN.has(k) && !solid.has(k)) show(k, cardOf({ s: q.s, c: q.c }, c)); } if (app.isGM && OWN.has(k)) solidify(k); }
  app.kindThumb = k => { if (!info(k)) return null; if (!thumbs.has(k)) { const q = info(k), d = pics.get(k); thumbs.set(k, d ? portrait(d, d.img) : portrait({ s: q.s }, blank(q))); } return thumbs.get(k); };

  // A picture is only taken when it matches its id and really is a small picture.
  async function take(k, q) {
    if (pics.has(k)) return true; if (!q || ![0, 1, 2].includes(q.s) || !HEX.test(q.c) || !cleanCut(q.p) || !(q.b instanceof Uint8Array) || q.b.length > CAP || await idOf(q) !== k) return false;
    const bit = await decode(q.b); if (!bit) return false; const img = canvas(bit.width, bit.height); img.getContext('2d').drawImage(bit, 0, 0); bit.close(); /* a canvas, as bitmaps end up upside down on a card */ pics.set(k, { s: q.s, c: q.c, p: q.p, b: q.b, img }); dress(k); return true;
  }
  const unpack = (d, q) => { if (typeof d?.d !== 'string' || d.d.length > CAP * 4 / 3 + 4 || !/^[\w+/]+=*$/.test(d.d)) return null; try { return { s: q.s, c: q.c, p: d.p, b: un64(d.d) }; } catch { return null; } };

  // The table's list ---------------------------------------------------------
  const cleanInfo = r => Array.isArray(r) && ID.test(r[0]) && typeof r[1] === 'string' && [0, 1, 2].includes(r[2]) && HEX.test(r[3]) ? [r[0], { n: clip(r[1], 20) || 'Mini', s: r[2], c: r[3] }] : null;
  app.shared.own = {
    pack: () => OWN.size || at ? { at, l: [...OWN].map(([k, q]) => [k, q.n, q.s, q.c]) } : null,
    load(d, force) {
      if (!force && !(Number.isFinite(d?.at) && d.at > at)) return; at = force && app.isGM ? Date.now() : Math.min(+d?.at || 0, Date.now() + 5000);
      const was = new Map(OWN); OWN.clear(); if (Array.isArray(d?.l)) for (const r of d.l.slice(0, MAX)) { const q = cleanInfo(r); if (q) OWN.set(...q); }
      for (const k of was.keys()) if (!OWN.has(k)) forget(k); for (const [k, q] of OWN) if (!was.has(k)) { dress(k); } else if (was.get(k).n !== q.n && !pics.has(k)) dress(k); if (OWN.size) fetchAll(true);
    },
  };
  function forget(k) { solid.delete(k); const g = stage.models[k]; if (g) { free(k); delete stage.models[k]; } if (!mine.has(k)) { pics.delete(k); thumbs.delete(k); } }
  function changed() { at = Math.max(Date.now(), at + 1); app.sceneChanged(); app.drawStrip(); }

  // Fetching what is missing: this device, then the relays, then the GM, each time after a longer wait -------
  let tries = 0, timer = 0; const missing = () => [...OWN.keys()].filter(k => !pics.has(k));
  async function fetchAll(first) {
    if (first) tries = 0; clearTimeout(timer); for (const k of missing()) { const q = await get('pics', k) || await get('mine', k); if (q) await take(k, q); }
    const l = missing(); clearTimeout(timer); if (app.isGM) publish(); if (!l.length || !app.net || app.isGM || tries > 6) return;
    app.net.want(l); const n = app.net; timer = setTimeout(() => { if (app.net !== n) return; const m = missing(); if (m.length) app.send({ t: 'kask', l: m }); timer = setTimeout(fetchAll, 6000 * 2 ** tries++); }, 2500);
  }
  app.on('link', () => fetchAll(true)); app.on('rekey', () => { store.set('kp.' + app.table.key, {}); fetchAll(true); }); // another room, other tags
  const said = new Map(), queue = []; let busy = false; const message = k => { const q = pics.get(k); return { t: 'kpic', k, p: q.p, d: b64(q.b) }; };
  app.msg.kask = m => { if (!app.isGM || !Array.isArray(m.l)) return; for (const k of m.l.slice(0, MAX)) if (OWN.has(k) && pics.has(k) && !queue.includes(k) && Date.now() - (said.get(k) || 0) > 20000) queue.push(k); if (!busy) answer(); };
  function answer() { const k = queue.shift(); busy = !!k; if (!k) return; if (OWN.has(k) && pics.has(k)) { said.set(k, Date.now()); app.send(message(k)); } setTimeout(answer, 600); }
  let checking = 0; app.msg.kpic = async (m, from, gm) => { if (!gm || !ID.test(m.k) || !OWN.has(m.k) || pics.has(m.k) || checking > 8) return; const q = unpack(m, OWN.get(m.k)); if (!q) return; checking++; try { if (await take(m.k, q)) { const d = pics.get(m.k); if (d) stash(m.k, d); } } finally { checking--; } };
  // The GM leaves every picture on every relay once a fortnight, one a second, so late joiners find them while the GM is away.
  let pub = 0; const done = () => store.get('kp.' + app.table.key, {}) || {}, tried = new WeakMap();
  async function publish() {
    if (pub || !app.isGM || !app.net?.tag) return; pub = 1; const n = app.net; n.onAside = (u, k) => { if (app.net !== n) return; const d = done(); (d[u] ||= {})[k] = Date.now(); store.set('kp.' + app.table.key, d); };
    try { for (const k of [...OWN.keys()]) { if (app.net !== n || !pics.has(k)) continue; const d = done(), to = [...n.links.values()].filter(l => l.ws?.readyState === 1 && !(Date.now() - d[l.url]?.[k] < 12096e5) && !tried.get(l.ws)?.has(k)); if (!to.length) continue; const s = await n.aside(k, message(k)); for (const l of to) if (l.ws.readyState === 1) { if (!tried.has(l.ws)) tried.set(l.ws, new Set()); tried.get(l.ws).add(k); l.ws.send(s); } await new Promise(r => setTimeout(r, 1000)); } } finally { pub = 0; if (app.net && app.net !== n) publish(); }
  }

  // The GM's collection ------------------------------------------------------
  (async () => { for (const k of (await keysOf('mine')).slice(0, MINE)) { const q = await get('mine', k); if (q && ID.test(k)) { mine.set(k, { n: clip(String(q.n), 20) || 'Mini', s: q.s, c: q.c, g: !!q.g }); await take(k, q); } } if (app.isGM) { for (const k of OWN.keys()) solidify(k); app.drawStrip(); } })();
  function register(k) { if (OWN.has(k)) return true; if (OWN.size >= MAX) { toast(`A table holds ${MAX} of your own minis. Delete one first.`); return false; } const q = mine.get(k); OWN.set(k, { n: q.n, s: q.s, c: q.c }); dress(k); return true; }
  function add(k) { const fresh = !OWN.has(k); if (!register(k)) return; if (fresh) at = Math.max(Date.now(), at + 1); app.dropMini(k); if (fresh) publish(); }
  app.miniStrip = () => /* first in the row, and it stays there; then your own, the newest first */ [btn(I.own + 'Your own', manage, 'own-new', 'Your own minis')].concat([...new Set([...OWN.keys(), ...mine.keys()])].reverse().map(k => btn(`<img alt="" draggable="false" src="${app.thumb(k)}">`, () => add(k), '', 'Add ' + info(k).n)));
  async function keepMine(q, glb) {
    const k = await idOf(q); if (!mine.has(k) && mine.size >= MINE) throw Error(`You can keep ${MINE} of your own minis. Delete one first.`); if (!await take(k, q)) throw Error('This picture could not be used. Try another one.');
    mine.set(k, { n: q.n, s: q.s, c: q.c, g: !!glb }); if (glb) await put('glb', k, glb); await put('mine', k, { n: q.n, s: q.s, c: q.c, p: q.p, b: q.b, g: !!glb }); return k;
  }
  function manage() {
    const say = el('div', { className: 'msg', role: 'status' }), pick = (accept, f) => { const i = el('input', { type: 'file', accept, hidden: true, onchange: async () => { const q = i.files[0]; i.value = ''; if (!q) return; say.textContent = app.t('One moment…'); try { await f(q); } catch (e) { say.textContent = app.t(e.message); } } }); return i; };
    const a = pick('image/*', async f => editor(await openPicture(f), f.name)), b = pick('.glb,model/gltf-binary', async f => { const raw = await openGlb(f); editor(raw.shot, f.name, raw.buf); });
    const list = el('div', { className: 'own-list' }, ...[...new Set([...OWN.keys(), ...mine.keys()])].map(k => { const n = el('input', { value: info(k).n, maxLength: 20, 'aria-label': 'Name', className: 'fill', onchange: () => { rename(k, n.value = clip(n.value, 20) || info(k).n); manage(); } }); return el('div', { className: 'line' }, el('img', { alt: '', src: app.thumb(k) }), n, btn(I.trash, () => ask(k), '', 'Delete ' + info(k).n)); }));
    sheet('Your own minis', el('p', { textContent: 'Turn a photo or drawing into a standing card. Everyone at the table sees it.' }), el('div', { className: 'line' }, btn('From a picture', () => a.click(), 'btn go'), btn('From a 3D file', () => b.click(), 'btn')), a, b, say, el('p', { textContent: 'A 3D file (.glb) stays on this device, because it is too large to send. You see the 3D mini, the others see a card with a picture of it.' }), list.children.length ? el('h3', { textContent: 'Your collection' }) : null, list);
  }
  // Without the editor, for Claude: the figure as large as fits, with a paper edge.
  async function make(f, name, s = 0) {
    const h = new TextDecoder().decode(await f.slice(0, 4).arrayBuffer()), glb = h === 'glTF' ? await openGlb(f) : null, src = glb ? glb.shot : await openPicture(f), fig = figure(src), { c, cut } = printed(src, fig, s, INKS[0], fitted(src, fig, s)), n = clip(String(name ?? ''), 20) || 'Mini';
    const k = await keepMine({ n, s, c: INKS[0], p: cut, b: await squeeze(c) }, glb?.buf); if (OWN.has(k)) { OWN.get(k).n = n; return k; } if (!register(k)) throw Error(`A table holds ${MAX} of your own minis. Delete one first.`); changed(); publish(); return k;
  }
  async function rename(k, n) { const q = mine.get(k); if (OWN.has(k)) { OWN.get(k).n = n; changed(); } if (!pics.has(k)) dress(k); if (q) { q.n = n; const r = await get('mine', k); if (r) put('mine', k, { ...r, n }); } app.drawStrip(); }
  async function remove(k) {
    const on = [...w.minis.values()].filter(m => m.k === k); for (const m of on) w.minis.delete(m.id); if (on.some(m => m.id === app.selected)) app.select(null); const here = OWN.delete(k); mine.delete(k); forget(k); drop('mine', k); drop('glb', k); drop('pics', k); stage.syncMinis();
    if (here) { changed(); const d = done(); for (const l of Object.values(d)) delete l[k]; store.set('kp.' + app.table.key, d); if (app.net) app.net.push(await app.net.aside(k, { t: 'kpic' })); } app.drawStrip();
  }
  function ask(k) {
    const on = [...w.minis.values()].filter(m => m.k === k), n = info(k).n;
    sheet(`Delete ${n}?`, el('p', { textContent: on.length ? `${on.length === 1 ? 'One mini' : on.length + ' minis'} on the board will go too.` : 'It also leaves your collection on this device.' }), el('div', { className: 'line' }, btn('Delete', async () => {
      await remove(k); manage();
    }, 'btn go'), btn('Keep it', manage, 'btn')));
  }

  // From a picture -----------------------------------------------------------
  async function openPicture(f) {
    if (f.size > 25e6) throw Error('This picture is too large. Use one under 25 MB.'); const z = sizeOf(new Uint8Array(await f.slice(0, 600000).arrayBuffer())); if (z && z[0] * z[1] > 6e7) throw Error('This picture has too many pixels. Make it smaller first.');
    let b; try { if (/svg|html|xml/.test(f.type)) throw 0; b = await createImageBitmap(f); } catch { throw Error('This file is not a picture that can be opened here. Try a PNG or JPG.'); }
    const k = Math.min(1, 1024 / Math.max(b.width, b.height)), c = canvas(Math.max(1, Math.round(b.width * k)), Math.max(1, Math.round(b.height * k))); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close(); return c;
  }
  // Where the figure is, when the picture has a see-through background.
  function figure(c) { const n = 128, k = canvas(n, n), g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data; let clear = 0, b = [n, n, 0, 0]; for (let i = 0; i < n * n; i++) { if (d[i * 4 + 3] < 70) clear++; else { const x = i % n, y = i / n | 0; b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x + 1), Math.max(b[3], y + 1)]; } } if (clear === n * n) throw Error('This picture is empty.'); return clear > n * n * 0.02 ? [b[0] * c.width / n, b[1] * c.height / n, b[2] * c.width / n, b[3] * c.height / n] : null; }
  async function squeeze(cv) {
    const blob = (c, t, q) => new Promise(ok => c.toBlob(ok, t, q)); let best = null; for (let k = 1; k > 0.4; k *= 0.8) { const c = k === 1 ? cv : canvas(Math.round(cv.width * k), Math.round(cv.height * k)); if (c !== cv) c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
      for (const q of [0.88, 0.8, 0.7, 0.6, 0.5]) { let b = await blob(c, 'image/webp', q); if (b?.type !== 'image/webp') b = await blob(c, 'image/jpeg', q); if (!b) continue; if (b.size <= AIM) return new Uint8Array(await b.arrayBuffer()); if (b.size <= CAP) best = b; } if (best) return new Uint8Array(await best.arrayBuffer()); } throw Error('This picture could not be made small enough. Try a simpler one.');
  }
  // Where the figure goes on its card, and the card itself.
  function fitted(src, fig, s) { const [W, H] = SIZE[s], b = fig || [0, 0, src.width, src.height], bw = b[2] - b[0], bh = b[3] - b[1], k = fig ? Math.min((W - 28) / bw, (H - 30) / bh) : Math.max(W / bw, H / bh); return { k, x: W / 2 - (b[0] + bw / 2) * k, y: fig && s < 2 ? H - 16 - b[3] * k : H / 2 - (b[1] + bh / 2) * k }; }
  function printed(src, fig, s, ink, { x, y, k }) { const [W, H] = SIZE[s], c = canvas(W, H), q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, x, y, src.width * k, src.height * k); const cut = fig && !s ? cutOut(c) : []; q.globalCompositeOperation = 'destination-over'; q.fillStyle = ink; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'source-over'; if (!cut.length) { q.strokeStyle = ink; q.lineWidth = 14; trace(q, lineOf(s)); q.stroke(); } return { c, cut }; }
  function editor(src, file, glb, pic = fresh(src), was = null) {
    const fig = figure(src), view = el('canvas', { className: 'own-edit', 'aria-label': 'Drag to move, pinch to zoom' }), g = view.getContext('2d'), name = el('input', { id: 'ownn', maxLength: 20, autocomplete: 'off', value: was ? was.n : clip(file.replace(/\.\w+$/, '').replace(/[_-]+/g, ' '), 20) }), say = el('div', { className: 'msg', role: 'status' });
    let s = was?.s || 0, ink = was?.ink || INKS[0], x, y, k, k0, cut = []; const zoom = el('input', { type: 'range', className: 'own-zoom', min: -1, max: 2, step: 0.01, value: 0, 'aria-label': 'Zoom', oninput: () => scale(k0 * 2 ** +zoom.value) });
    function fit() { ({ x, y, k } = fitted(src, fig, s)); k0 = k; zoom.value = 0; draw(); }
    function scale(n, cx = SIZE[s][0] / 2, cy = SIZE[s][1] / 2) { n = Math.min(k0 * 4, Math.max(k0 / 2, n)); x = cx - (cx - x) * n / k; y = cy - (cy - y) * n / k; k = n; zoom.value = Math.log2(k / k0); draw(); }
    function print() { const q = printed(src, fig, s, ink, { x, y, k }); cut = q.cut; return q.c; }
    function draw() { const [W, H] = SIZE[s], c = print(); if (view.width !== W * 2 || view.height !== H * 2) { view.width = W * 2; view.height = H * 2; } g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, W, H); const l = lineOf(s, cut); g.globalAlpha = 0.25; g.drawImage(src, x, y, src.width * k, src.height * k); g.globalAlpha = 1; g.save(); trace(g, l); g.clip(); g.drawImage(c, 0, 0); g.restore(); g.strokeStyle = '#3a2314'; g.lineWidth = 1.5; g.stroke(); }
    const pts = new Map(), pos = e => { const r = view.getBoundingClientRect(), q = SIZE[s][0] / r.width; return [(e.clientX - r.left) * q, (e.clientY - r.top) * q]; };
    view.onpointerdown = e => { try { view.setPointerCapture(e.pointerId); } catch { /* already gone */ } if (pts.size < 2) pts.set(e.pointerId, pos(e)); }; view.onpointerup = view.onpointercancel = e => pts.delete(e.pointerId);
    view.onpointermove = e => { const a = pts.get(e.pointerId); if (!a) return; const b = pos(e), o = [...pts].find(([i]) => i !== e.pointerId)?.[1]; pts.set(e.pointerId, b); if (o) { const d = Math.hypot(b[0] - o[0], b[1] - o[1]) / (Math.hypot(a[0] - o[0], a[1] - o[1]) || 1); x += (b[0] - a[0]) / 2; y += (b[1] - a[1]) / 2; scale(k * d, (b[0] + o[0]) / 2, (b[1] + o[1]) / 2); } else { x += b[0] - a[0]; y += b[1] - a[1]; draw(); } };
    view.onwheel = e => { e.preventDefault(); scale(k * 2 ** (-e.deltaY / 400), ...pos(e)); };
    const group = (c, l, f, on) => { const r = el('div', { className: c }, ...l.map((q, i) => { const b = q.b; b.onclick = () => { f(i); mark(i); }; return b; })), mark = n => [...r.children].forEach((b, i) => { b.classList.toggle('on', i === n); b.setAttribute('aria-pressed', i === n); }); mark(on); return r; };
    const shapes = group('line own-pick', SHAPE.map((n, i) => ({ b: btn(i || !fig ? n : 'Cut-out', () => {}, 'btn') })), i => { s = i; fit(); }, s), inks = group('own-inks', INKS.map((c, i) => { const b = btn('', () => {}, '', ['Paper', 'Black', 'Red', 'Blue', 'Green', 'Gold', 'Purple'][i] + ' edge'); b.style.background = c; return { b }; }), i => { ink = INKS[i]; draw(); }, INKS.indexOf(ink));
    // Cleaning up: by hand, or the background at once
    const again = q => { let c; try { c = result(q); editor(c, file, glb, q, { s, ink, n: name.value }); } catch (e) { editor(src, file, glb, pic, { s, ink, n: name.value }); toast(e.message); } }, bar = el('progress', { className: 'cutbar', max: 1, value: 0, hidden: true, 'aria-label': 'Fetching…' }), easy = plain(src);
    const off = !fig && (able || easy) ? btn(easy ? 'Remove background' : `Remove background (${MB} MB once)`, async () => {
      if (going) return; going = true; off.disabled = true; say.textContent = app.t('One moment…'); try { const [X, Y, W, H] = pic.crop, part = canvas(W, H); part.getContext('2d').drawImage(pic.pic, -Math.round(X), -Math.round(Y)); const m = easy || await findFigure(part, v => { if (!view.isConnected) return; bar.hidden = v >= 1; bar.value = v; }); if (!view.isConnected) return;
        const mask = canvas(pic.pic.width, pic.pic.height), q = mask.getContext('2d'); q.drawImage(pic.mask, 0, 0); q.globalCompositeOperation = 'destination-in'; const all = canvas(mask.width, mask.height); all.getContext('2d').drawImage(m, Math.round(X), Math.round(Y)); q.drawImage(all, 0, 0); again({ pic: pic.pic, mask, crop: pic.crop }); } catch (e) { say.textContent = app.t(e.message); bar.hidden = true; } going = false; off.disabled = false;
    }, 'btn') : null; if (off && !easy) here().then(h => { if (h) off.textContent = app.t('Remove background'); });
    const hand = btn('Crop and erase', () => retouch(app, pic, again, () => again(pic)), 'btn');
    let going = false; const save = btn('Add to the table', async () => { if (going) return; going = true; say.textContent = ''; try { const c = print(), p = cut, q = { n: clip(name.value, 20) || 'Mini', s, c: ink, p, b: await squeeze(c) }, id = await keepMine(q, glb); if (OWN.has(id)) OWN.get(id).n = q.n; $close(); add(id); app.drawStrip(); } catch (e) { say.textContent = app.t(e.message); } going = false; }, 'btn go');
    sheet(glb ? 'The card others see' : 'Make a mini', glb ? el('p', { textContent: 'You see the 3D mini on this device. Everyone else sees this card.' }) : null, view, zoom, el('div', { className: 'line' }, off, hand), bar, el('label', { textContent: 'Shape' }), shapes, el('label', { textContent: 'Edge' }), inks, el('label', { htmlFor: 'ownn', textContent: 'Name' }), name, say, save); fit();
  }
  const $close = () => app.$('sheet').close();

  // From a 3D file -----------------------------------------------------------
  const bad = t => { throw Error(t); };
  function checkGlb(buf) {
    if (buf.byteLength > GLB) bad('This 3D file is too large. Use one under 8 MB.'); const v = new DataView(buf); if (buf.byteLength < 28 || v.getUint32(0, true) !== 0x46546c67 || v.getUint32(4, true) !== 2) bad('This is not a .glb file.');
    let j; const n = v.getUint32(12, true); if (v.getUint32(8, true) !== buf.byteLength || v.getUint32(16, true) !== 0x4e4f534a || 20 + n > buf.byteLength) bad('This 3D file is damaged or cut short.'); try { j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))); } catch { bad('This 3D file is damaged.'); }
    const arr = q => Array.isArray(q) ? q : []; if ([...arr(j.buffers), ...arr(j.images)].some(q => q?.uri !== undefined && !/^data:/.test(q.uri))) bad('This 3D file needs other files. Save it as one single .glb.'); if (arr(j.extensionsRequired).some(e => /draco|meshopt|basisu/i.test(e))) bad('This 3D file is packed in a way that cannot be opened here. Save it without compression.');
    if (arr(j.nodes).length > 1000) bad('This 3D file has too many parts.'); let t = 0; for (const o of arr(j.nodes)) if (o?.mesh !== undefined) for (const p of arr(j.meshes?.[o.mesh]?.primitives)) t += (j.accessors?.[p.indices ?? p.attributes?.POSITION]?.count || 0) / 3; if (!t) bad('There is no 3D shape in this file.'); if (t > TRIS) bad(`This 3D file is too detailed (${Math.round(t / 1000)} thousand triangles). The most is 60 thousand.`);
  }
  async function modelOf(buf) { // every part baked to where it stands, with a plain material like the other minis
    checkGlb(buf); let g; try { g = await new GLTFLoader().register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'img' }; }).parseAsync(buf.slice(0), ''); } catch { bad('This 3D file could not be opened.'); }
    const out = new THREE.Group(), V = new THREE.Vector3(), box = new THREE.Box3(), small = new Map(); g.scene.updateMatrixWorld(true);
    const shrink = t => { const i = t?.image; if (!i?.width) return null; if (!small.has(t)) { const k = Math.min(1, 1024 / Math.max(i.width, i.height)), c = canvas(Math.max(1, i.width * k | 0), Math.max(1, i.height * k | 0)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); const n = new THREE.CanvasTexture(c); n.flipY = false; n.colorSpace = THREE.SRGBColorSpace; n.wrapS = t.wrapS; n.wrapT = t.wrapT; n.anisotropy = 4; small.set(t, n); } return small.get(t); };
    g.scene.traverse(o => {
      if (!o.isMesh) return; const s = o.geometry, n = s.attributes.position?.count; if (!n) return; const q = new THREE.BufferGeometry(), P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { o.getVertexPosition(i, V).applyMatrix4(o.matrixWorld); if (!Number.isFinite(V.x + V.y + V.z)) V.set(0, 0, 0); P.set([V.x, V.y, V.z], i * 3); box.expandByPoint(V); } q.setAttribute('position', new THREE.BufferAttribute(P, 3)); if (s.index) q.setIndex([...s.index.array]); if (s.attributes.uv) q.setAttribute('uv', s.attributes.uv.clone()); if (s.attributes.color) q.setAttribute('color', s.attributes.color.clone()); q.computeVertexNormals();
      const m = [o.material].flat()[0], map = shrink(m.map); out.add(new THREE.Mesh(q, flat({ map, color: m.color?.clone() || 0xffffff, vertexColors: !!s.attributes.color, side: THREE.DoubleSide, alphaTest: m.transparent || m.alphaTest ? 0.5 : 0 }, map ? { emissiveMap: map } : { emissive: m.color?.clone() || 0xffffff, emissiveIntensity: 0.15 })));
    });
    const z = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), big = Math.max(z.x, z.y, z.z); if (!(big > 0) || big > 1e7) bad('There is no 3D shape in this file.'); const k = Math.min(1.15 / Math.max(z.y, 1e-9), 1.15 / Math.max(z.x, z.z, 1e-9)); for (const o of out.children) { o.geometry.translate(-c.x, -box.min.y, -c.z); o.geometry.scale(k, k, k); o.castShadow = o.receiveShadow = true; o.layers.enable(2); o.userData.dm = stage.mats.miniD; } return out;
  }
  async function openGlb(f) {
    if (f.size > GLB) bad('This 3D file is too large. Use one under 8 MB.'); const buf = await f.arrayBuffer(), m = await modelOf(buf); // its portrait, taken with a small camera of its own
    const cv = canvas(416, 520), r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true }), s = new THREE.Scene(), box = new THREE.Box3().setFromObject(m), mid = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() / 2; try {
      for (const o of m.children) { const a = o.material; o.material = new THREE.MeshLambertMaterial({ map: a.map, color: a.color, vertexColors: a.vertexColors, side: a.side, alphaTest: a.alphaTest }); a.dispose(); } const sun = new THREE.DirectionalLight(0xfff2dd, 2.6); sun.position.set(1.5, 2.5, 3); s.add(m, sun, new THREE.HemisphereLight(0xffffff, 0xb09a80, 1.9));
      const cam = new THREE.PerspectiveCamera(26, 0.8, 0.05, 50), a = 0.35; cam.position.set(mid.x + Math.sin(a) * R * 5.4, mid.y + R * 0.9, mid.z + Math.cos(a) * R * 5.4); cam.lookAt(mid); r.render(s, cam); const shot = canvas(416, 520); shot.getContext('2d').drawImage(cv, 0, 0); return { shot, buf };
    } finally { m.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); r.dispose(); r.forceContextLoss(); }
  }
  async function solidify(k) { if (solid.has(k) || !mine.get(k)?.g) return; solid.add(k); const b = await get('glb', k); try { if (!b) throw 0; const m = await modelOf(b); if (OWN.has(k) && app.isGM) return show(k, m); } catch { /* the card will do */ } solid.delete(k); }

  // For scene files ----------------------------------------------------------
  app.minis = {
    make, remove,
    list: () => [...OWN].map(([id, q]) => ({ id, ...q, have: pics.has(id) })),
    pack: (ids = [...OWN.keys()]) => ({ v: 1, l: ids.filter(k => info(k) && pics.has(k)).slice(0, MAX).map(k => { const q = pics.get(k); return { n: info(k).n, s: q.s, c: q.c, p: q.p, d: b64(q.b) }; }) }),
    async load(d) { const got = []; if (!app.isGM || !Array.isArray(d?.l)) return got; let fresh = false; for (const r of d.l.slice(0, MAX)) { if (!r || ![0, 1, 2].includes(r.s) || !HEX.test(r.c) || !cleanCut(r.p)) continue; const q = unpack(r, r); if (!q) continue; q.n = clip(String(r.n ?? ''), 20) || 'Mini'; const k = await idOf(q); if (!await take(k, q)) continue; stash(k, q); if (!OWN.has(k)) { if (OWN.size >= MAX) continue; OWN.set(k, { n: q.n, s: q.s, c: q.c }); fresh = true; } dress(k); got.push(k); } if (fresh) changed(); if (got.length) publish(); return got; },
  };
}
