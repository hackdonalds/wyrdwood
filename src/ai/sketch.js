// A map drawn with a pen while the AI is still writing it: every line that is complete appears at once.
import { terse } from '../maps/plan.js';
import { W } from '../world.js';
const KEYS = ['houses', 'rivers', 'paths', 'walls', 'fences', 'hedges', 'props', 'minis'];
/** What can be read already of a plan that is not finished. */
export function soFar(raw) { const o = {}; for (const k of KEYS) { const at = raw.indexOf(`"${k}"`); if (at < 0) continue; const from = raw.indexOf('[', at); if (from < 0) continue; const to = raw.indexOf(']', from), part = raw.slice(from + 1, to < 0 ? undefined : to); o[k] = [...part.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(m => m[1]); } return terse(o); }
export function sketch(c, v) {
  const S = c.width / W, g = c.getContext('2d'), line = (l, w, s, dash = []) => { for (const o of l || []) { const p = o?.points || []; if (p.length < 2) continue; g.beginPath(); g.moveTo(p[0][0] * S, p[0][1] * S); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0] * S, p[i][1] * S, (p[i][0] + p[i + 1][0]) / 2 * S, (p[i][1] + p[i + 1][1]) / 2 * S); g.lineTo(p.at(-1)[0] * S, p.at(-1)[1] * S); g.lineWidth = Math.max(1, (w || o.width || 1.2) * S); g.strokeStyle = s; g.setLineDash(dash); g.stroke(); } g.setLineDash([]); };
  g.fillStyle = '#efdcb2'; g.fillRect(0, 0, c.width, c.height); g.lineCap = g.lineJoin = 'round'; line(v.rivers, 0, '#8fb4bd'); line(v.paths, 0, '#cfae78'); line(v.walls, 0.35, '#6d5a47'); line(v.fences, 0.2, '#8a6a42', [3, 3]); line(v.hedges, 0.4, '#7c9058');
  for (const h of v.houses || []) { if (!Number.isFinite(h?.x) || !Number.isFinite(h.z)) continue; const w = (h.w || 4) * S, d = (h.round ? h.w : h.d || 3) * S; g.save(); g.translate(h.x * S, h.z * S); g.rotate(-(h.turn || 0) * Math.PI / 180); g.fillStyle = '#b5563f'; g.strokeStyle = '#3a2314'; g.lineWidth = 1.5; g.beginPath(); h.round ? g.arc(0, 0, w / 2, 0, 7) : g.rect(-w / 2, -d / 2, w, d); g.fill(); g.stroke(); if (!h.round) { g.beginPath(); w > d ? (g.moveTo(-w / 2, 0), g.lineTo(w / 2, 0)) : (g.moveTo(0, -d / 2), g.lineTo(0, d / 2)); g.lineWidth = 1; g.stroke(); } g.restore(); }
  g.fillStyle = '#5a3d26'; for (const p of v.props || []) if (Number.isFinite(p?.x)) g.fillRect(p.x * S - 1.5, p.z * S - 1.5, 3, 3); g.fillStyle = '#a5273a'; for (const m of v.minis || []) if (Number.isFinite(m?.x)) { g.beginPath(); g.arc(m.x * S, m.z * S, 3.2, 0, 7); g.fill(); }
}
