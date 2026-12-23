// The same hill from straight above, on a plain canvas. Used for the plan, the evidence map and as the no-3D view.
import { h, riskOver, animate } from './util.js'; import { roofs } from './scene.js';
export function mapView(host, L, { frame = 'all', flat = false, label = 'Map of the hill from above' } = {}) {
  const { hill } = L, n = hill.n, e = hill.edge, cv = h('canvas', { className: 'map2', role: 'img', 'aria-label': label }), off = document.createElement('canvas'); host.append(cv); off.width = off.height = n;
  let box = [e, e, n - 2 * e], last = {}, amount = 1, stop = null;
  if (frame === 'cut') { let x0 = n, y0 = n, x1 = 0, y1 = 0; for (let i = 0; i < n * n; i++) if (hill.cut[i]) { const x = i % n, y = (i / n) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 > x0) { const s = Math.min(n - 2 * e, Math.max(x1 - x0, y1 - y0) + 24), lim = n - e - s; box = [Math.max(e, Math.min(lim, (x0 + x1 - s) / 2)), Math.max(e, Math.min(lim, (y0 + y1 - s) / 2)), s]; } }
  const shade = new Float32Array(n * n); for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const i = y * n + x, gx = (hill.z[i + 1] - hill.z[i - 1]) / (2 * hill.cell), gy = (hill.z[i + n] - hill.z[i - n]) / (2 * hill.cell); shade[i] = .5 + .62 * Math.max(0, (gx * .55 + .7 + gy * .45) / Math.hypot(gx, 1, gy)); }
  // Tree tops from above, the same jittered forest as the 3D view.
  const hash = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }, roof = roofs(L.rec.osm, n);
  function crowns(x, S, ox, oy, keep, risk) {
    const step = box[2] < 90 ? 1.5 : 1.7, r0 = .95 * S; const [bx, by, bs] = box;
    for (let v = Math.max(0, by - bs * .4), q = 0; v < Math.min(n - 1, by + bs * 1.4); v += step) for (let u = Math.max(0, bx - bs * .4); u < Math.min(n - 1, bx + bs * 1.4); u += step, q++) {
      const X = u + hash(q) * step, Y = v + hash(q + 9e4) * step, i = Math.min(n - 1, Y | 0) * n + Math.min(n - 1, X | 0); if (hash(q + 5e4) >= hill.canopy[i] || roof.has(i)) continue; const px = ox + X * S, py = oy + Y * S; if (px < -9 || py < -9 || px > cv.width + 9 || py > cv.height + 9) continue;
      const kept = keep?.has(i), k = kept ? amount : 1, f = .75 + .5 * hash(q + 7e4); if (hill.cut[i] && !kept) { if (S > 4) { x.fillStyle = 'rgba(92,66,44,.55)'; x.beginPath(); x.arc(px, py, S * .16, 0, 7); x.fill(); } continue; }
      const hot = risk && risk[i] > .4; x.fillStyle = kept ? '#8fa51c' : hot ? '#6d2a1f' : '#173d30'; x.beginPath(); x.arc(px, py, r0 * f * k, 0, 7); x.fill(); x.fillStyle = kept ? '#d6ec55' : hot ? '#a53a28' : ['#24584a', '#2b6350', '#1f4f41'][q % 3]; x.beginPath(); x.arc(px - r0 * .18, py - r0 * .2, r0 * f * k * .68, 0, 7); x.fill();
    }
  }
  function paint() {
    const { risk, keep, reach, trees = true, slides, cutOnly } = last, c = off.getContext('2d'), im = c.createImageData(n, n), d = im.data, t = [0, 0, 0];
    for (let i = 0; i < n * n; i++) {
      const a = trees ? hill.canopy[i] * (hill.cut[i] ? 0 : 1) : 0, s = shade[i]; let r = (168 - 70 * a) * s, g = (172 - 44 * a) * s, b = (148 - 48 * a) * s; if (hill.cut[i] && hill.canopy[i] > .05) { r = 182 * s; g = 152 * s; b = 118 * s; }
      if (reach?.[i]) { r = 78; g = 50; b = 40; }
      t[0] = r; t[1] = g; t[2] = b; if (risk) riskOver(risk[i], r, g, b, t, 0, .6 + .45 * s);
      d[i * 4] = t[0]; d[i * 4 + 1] = t[1]; d[i * 4 + 2] = t[2]; d[i * 4 + 3] = 255;
    }
    c.putImageData(im, 0, 0); const W = host.clientWidth, H = host.clientHeight || W, q = Math.min(2, devicePixelRatio || 1); if (!W) return; cv.width = W * q; cv.height = H * q; const x = cv.getContext('2d'), S = Math.max(W, H) * q / box[2], ox = (W * q - box[2] * S) / 2 - box[0] * S, oy = (H * q - box[2] * S) / 2 - box[1] * S;
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(off, ox, oy, n * S, n * S);
    if (trees) crowns(x, S, ox, oy, keep, risk); if (L.rec.osm) { x.strokeStyle = 'rgba(244,247,242,.6)'; x.lineWidth = Math.max(1, S * .7); for (const r of L.rec.osm.roads) { x.beginPath(); r.line.forEach(([a, b], k) => x[k ? 'lineTo' : 'moveTo'](ox + a * S, oy + b * S)); x.stroke(); } for (const p of L.rec.osm.buildings) { x.beginPath(); p.forEach(([a, b], k) => x[k ? 'lineTo' : 'moveTo'](ox + a * S, oy + b * S)); x.fillStyle = last.hit?.has(p) ? '#e03a22' : '#f5f7f2'; x.fill(); } }
    if (slides) for (const [k, [a, b]] of slides.entries()) { const f = Math.min(1, Math.max(0, amount * slides.length * 1.2 - k)); if (!f) continue; const X = ox + a * S, Y = oy + b * S, R = 9 * q * f; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fillStyle = '#12201c'; x.fill(); x.lineWidth = 3 * q; x.strokeStyle = '#fff'; x.stroke(); }
  }
  const ro = new ResizeObserver(paint); ro.observe(host);
  return { canvas: cv, draw(o) { stop?.(); last = { ...last, ...o }; if (o.grow) { stop = animate(900, k => { amount = k; paint(); }); last.grow = false; } else { amount = 1; paint(); } }, dispose() { stop?.(); ro.disconnect(); cv.remove(); },
    cellAt(cx, cy) { const b = cv.getBoundingClientRect(), S = Math.max(b.width, b.height) / box[2]; return [box[0] + (cx - b.left - (b.width - box[2] * S) / 2) / S, box[1] + (cy - b.top - (b.height - box[2] * S) / 2) / S]; } };
}
