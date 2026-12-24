// The sky behind the 3D hill: flat bands of ink and far ridges cut from the hill's own skyline.
import { h } from './util.js'; import { rgb } from './palettes.js';
export function skyView(host, hill) {
  const cv = h('canvas', { className: 'sky', 'aria-hidden': 'true' }); host.prepend(cv); let pal = null, opt = {};
  const n = hill.n, rows = [.2, .5, .8].map(f => { const y0 = Math.round(f * n), r = Array.from({ length: n }, (_, x) => { let m = 0; for (let y = y0 - 8; y < y0 + 8; y++) m = Math.max(m, hill.z[y * n + x]); return m; }), lo = Math.min(...r), hi = Math.max(...r); return r.map(v => (v - lo) / (hi - lo || 1)); });
  function draw(p = pal, o = opt) {
    pal = p; opt = o; const W = host.clientWidth, H = host.clientHeight, q = Math.min(2, devicePixelRatio || 1); if (!W || !pal) return; if (cv.width !== Math.round(W * q)) cv.width = Math.round(W * q); if (cv.height !== Math.round(H * q)) cv.height = Math.round(H * q); const c = cv.getContext('2d'); c.setTransform(q, 0, 0, q, 0, 0);
    const { horizon = .58, sun = [.72, .26] } = o, B = 9, hz = H * horizon;
    const at = f => { const x = f * (pal.sky.length - 1), i = Math.min(pal.sky.length - 2, x | 0), g = x - i, a = num(pal.sky[i]), b = num(pal.sky[i + 1]); return rgb(a.map((v, k) => v + (b[k] - v) * g)); };
    c.fillStyle = at(0); c.fillRect(0, 0, W, H); const sx = W * sun[0], sy = H * sun[1], r = Math.min(W, H) * .105;
    for (let k = 1; k < B; k++) { c.fillStyle = at(k / (B - 1)); const y = hz * k / B; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(W * .3, y - H * .035, W * .62, y + H * .04, W, y - H * .012); c.lineTo(W, H); c.lineTo(0, H); c.fill(); }
    c.globalAlpha = .16; c.fillStyle = pal.sun; for (const f of [2.5, 1.75]) { c.beginPath(); c.arc(sx, sy, r * f, 0, 7); c.fill(); } c.globalAlpha = 1; c.beginPath(); c.arc(sx, sy, r, 0, 7); c.fill();
    pal.ridge.forEach((col, k) => { const row = rows[k], base = hz + H * (.0 + k * .055), amp = H * (.2 - k * .035), shift = k * 47; c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= n; i++) { const j = (i + shift) % (2 * n), v = row[j < n ? j : 2 * n - 1 - j]; c.lineTo(i / n * W, base - v * amp); } c.lineTo(W, H); c.fill(); });
  }
  const num = c => c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g).map(Number);
  const ro = new ResizeObserver(() => draw()); ro.observe(host); return { draw, dispose: () => { ro.disconnect(); cv.remove(); } };
}
