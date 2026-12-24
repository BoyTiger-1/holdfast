// Trees and roots seen from the side, drawn on a plain canvas.
import { decay, regrow } from '../core/roots.js'; import { rgb } from './palettes.js';
const hash = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// One tree's roots as short segments: x, y (metres), width, how far along the root (0 at the trunk, 1 at the tip).
export function rootSet(seed, count, reach) {
  const out = []; let s = seed; const R = () => hash(s += 1.31);
  const go = (x, y, a, len, w, al, gen) => { const n = 9; for (let q = 0; q < n; q++) { const X = x + Math.cos(a) * len / n, Y = Math.max(.07, Math.min(1.33, y + Math.sin(a) * len / n)), b = al + (1 - al) * (q + 1) / n; out.push([x, y, X, Y, w * (1 - .75 * q / n), b]); x = X; y = Y; a += (R() - .5) * .75; a += ((a > Math.PI / 2 ? 2.75 : .4) - a) * .14; if (gen < 3 && R() < (gen ? .42 : .75)) go(x, y, a + (R() < .5 ? -1 : 1) * (.4 + R() * .7), len * (.3 + R() * .25), w * .5, b, gen + 1); } };
  for (let k = 0; k < count; k++) { const a = Math.PI * (.06 + .88 * (k + R() * .8) / count); go(0, .02, a, reach * (.55 + R() * .55) * (1 - .45 * Math.sin(a)), .11, 0, 0); } return out;
}
export function drawRoots(c, set, x, S, show, col, k = 1, deep = 1.25) { c.strokeStyle = col; c.lineCap = 'round'; for (const r of set) if (r[5] <= show) { c.lineWidth = Math.max(.8, r[4] * S * k); c.beginPath(); c.moveTo(x + r[0] * S, r[1] * S * deep); c.lineTo(x + r[2] * S, r[3] * S * deep); c.stroke(); } }
export function drawFir(c, S, k, pal, tall = 8.5) {
  const H = tall * S * k; c.fillStyle = '#5a3520'; c.fillRect(-.15 * S * k, -1.4 * S * k, .3 * S * k, 1.7 * S * k); const f = pal.fir.map(v => rgb(v));
  for (let i = 0; i < 5; i++) { const y = -1 * S * k - H * i * .155, w = (1.85 - i * .31) * S * k, top = y - H * .3; c.fillStyle = f[0]; c.beginPath(); c.moveTo(-w, y); c.lineTo(0, top); c.lineTo(w, y); c.fill(); c.fillStyle = f[1]; c.beginPath(); c.moveTo(-w, y); c.lineTo(0, top); c.lineTo(w * .22, y); c.fill(); c.fillStyle = f[2]; c.beginPath(); c.moveTo(-w, y); c.lineTo(0, top); c.lineTo(-w * .4, y); c.fill(); }
}
// Where a tree stood: a pale outline in the sky.
export function drawGhost(c, S, k, col = '#fff6dc', tall = 8.5) { const H = tall * S * k; c.fillStyle = col; c.globalAlpha = .34; c.beginPath(); c.moveTo(0, -1 * S * k - H * .92); for (let i = 4; i >= 0; i--) { const y = -1 * S * k - H * i * .155, w = (1.85 - i * .31) * S * k; c.lineTo(w, y); if (i) c.lineTo(w * .62, y); } for (let i = 0; i < 5; i++) { const y = -1 * S * k - H * i * .155, w = (1.85 - i * .31) * S * k; if (i) c.lineTo(-w * .62, y); c.lineTo(-w, y); } c.closePath(); c.fill(); c.globalAlpha = 1; }
export function drawStump(c, S, k = 1) { c.fillStyle = '#7b4a2a'; c.fillRect(-.24 * S * k, -.45 * S * k, .48 * S * k, .75 * S * k); c.fillStyle = '#ffdca4'; c.beginPath(); c.ellipse(0, -.45 * S * k, .24 * S * k, .075 * S * k, 0, 0, 7); c.fill(); }
export function fitCanvas(cv) { const W = cv.clientWidth, H = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!W) return null; if (cv.width !== Math.round(W * d)) cv.width = Math.round(W * d); if (cv.height !== Math.round(H * d)) cv.height = Math.round(H * d); const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); return { c, W, H }; }
// Printed sky: a few flat bands and a sun.
export function drawSky(c, W, H, pal, sx = .5, sy = .24) { const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), B = 8; for (let k = 0; k <= B; k++) { const f = k / B * (pal.sky.length - 1), i = Math.min(pal.sky.length - 2, f | 0), a = hex(pal.sky[i]), b = hex(pal.sky[i + 1]); c.fillStyle = rgb(a.map((v, q) => v + (b[q] - v) * (f - i))); const y = H * .62 * k / (B + 1); c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(W * .3, y - H * .03, W * .6, y + H * .035, W, y); c.lineTo(W, H); c.lineTo(0, H); c.fill(); } const r = Math.min(W, H) * .1; c.fillStyle = pal.sun; c.globalAlpha = .16; for (const q of [2.6, 1.8]) { c.beginPath(); c.arc(W * sx, H * sy, r * q, 0, 7); c.fill(); } c.globalAlpha = 1; c.beginPath(); c.arc(W * sx, H * sy, r, 0, 7); c.fill(); }

const TREES = Array.from({ length: 9 }, (_, i) => ({ u: (i - 4) * 4.5 + (hash(i + 3) - .5) * 1.1, cut: i > 1 && i < 7, old: rootSet(i * 91 + 5, 8, 3.5), young: rootSet(i * 57 + 9, 5, 2.4), size: 1 + hash(i * 5) * .25 }));
// A cut slope in section, `t` years on. `risk` is the share of plausible soils that slide.
export function drawSlope(cv, { angle, t, opt, risk, pal, at = [.5, .5], scale = 1 }) {
  const f = fitCanvas(cv); if (!f) return; const { c, W, H } = f, a = angle * Math.PI / 180, S = Math.max(W / 27, 32) * scale, old = decay(opt.sp, t), neu = opt.replant ? regrow(t - opt.delay, opt.t90) : 0, brush = .35 * regrow(t, 11), far = Math.hypot(W, H);
  drawSky(c, W, H, pal, .62, .2); c.save(); c.translate(W * at[0], H * at[1]); c.rotate(a); c.fillStyle = rgb(pal.soil.map(v => v * .5)); c.fillRect(-far, 0, 2 * far, far); const D = 1.68 * S, g = [1.55, 1.3, 1.08, .9]; g.forEach((m, k) => { c.fillStyle = rgb(pal.soil.map(v => v * m)); c.fillRect(-far, D * k / 4, 2 * far, D / 4 + 1); });
  c.fillStyle = `rgba(226,48,28,${Math.max(0, risk - .1) * .95})`; c.fillRect(-13 * S, 0, 26 * S, D); c.strokeStyle = risk > .5 ? '#ffb09c' : '#ffe9b4aa'; c.lineWidth = 2.5; c.setLineDash([10, 9]); c.beginPath(); c.moveTo(-far, D); c.lineTo(far, D); c.stroke(); c.setLineDash([]); c.fillStyle = rgb(pal.grass); c.fillRect(-far, -7, 2 * far, 8);
  for (const T of TREES) { const x = T.u * S, v = 105 + 145 * (T.cut ? old : 1); drawRoots(c, T.old, x, S, T.cut ? Math.max(.14, Math.pow(old, .7)) : 1, rgb([v, v * .92, v * .76])); if (T.cut) drawRoots(c, T.young, x + 1.5 * S, S, Math.max(neu, brush), '#c9f05a', .6);
    c.save(); c.translate(x, 0); c.rotate(-a); if (T.cut && t < 25) drawGhost(c, S * T.size, 1); T.cut ? drawStump(c, S) : drawFir(c, S * T.size, 1, pal); c.restore(); if (T.cut && neu > .02) { c.save(); c.translate(x + 1.5 * S, 0); c.rotate(-a); drawFir(c, S * T.size, Math.max(.08, neu * .9), pal); c.restore(); } }
  c.restore();
}

// The picture behind an empty page: a slope with one stump and a line of firs.
export function sceneBehind(host, pal) {
  const cv = document.createElement('canvas'); cv.className = 'behind'; cv.setAttribute('aria-hidden', 'true'); host.prepend(cv);
  const draw = () => { const f = fitCanvas(cv); if (!f) return; const { c, W, H } = f, S = Math.max(20, Math.min(W, 1500) / 34); drawSky(c, W, H, pal, .8, .2); const y0 = x => H * .74 + Math.sin(x / W * 5 + 1) * H * .045; for (const [k, col] of [[0, pal.ridge[1]], [1, pal.ridge[2]]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 12) c.lineTo(x, H * (.6 + k * .07) - Math.sin(x / W * 7 + k * 2) * H * .05); c.lineTo(W, H); c.fill(); }
    c.fillStyle = rgb(pal.soil); c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 12) c.lineTo(x, y0(x)); c.lineTo(W, H); c.fill(); c.strokeStyle = rgb(pal.grass); c.lineWidth = 9; c.beginPath(); for (let x = 0; x <= W; x += 12) c.lineTo(x, y0(x)); c.stroke();
    const n = Math.ceil(W / S / 3.1); for (let i = 0; i < n; i++) { const x = (i + .5) * S * 3.1, cut = i === Math.floor(n * .55); c.save(); c.translate(x, y0(x)); drawRoots(c, rootSet(i * 31 + 5, 7, 3), 0, S * .8, cut ? .4 : 1, cut ? '#9a7a68' : '#f3e6cb', 1, 2); if (cut) { drawGhost(c, S, .9); drawStump(c, S, 1.2); } else drawFir(c, S, .62 + hash(i) * .3, pal); c.restore(); } };
  const ro = new ResizeObserver(draw); ro.observe(cv); draw(); return () => ro.disconnect();
}
