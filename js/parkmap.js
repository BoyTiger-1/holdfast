// The illustrated park map: one square kilometre from above, drawn from the hill's own heights, trees, roads and houses.
import { h, riskOver, animate, calm } from './util.js'; import { roofs } from './scene.js'; import { PALETTES, rgb } from './palettes.js';
const hash = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const bases = new WeakMap(), lines = new WeakMap(), groves = new WeakMap();
const cached = (store, hill, key, make) => { let m = store.get(hill); if (!m) store.set(hill, m = new Map()); if (!m.has(key)) m.set(key, make()); return m.get(key); };

// Ground in flat inks: light falls in steps, the way a printed map shades a hill.
function groundOf(hill, pal, R) {
  const n = hill.n, c = document.createElement('canvas'), k = n / R; c.width = c.height = R; const x = c.getContext('2d'), im = x.createImageData(R, R), d = im.data, lit = new Float32Array(n * n);
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const q = j * n + i, gx = (hill.z[q + 1] - hill.z[q - 1]) / (2 * hill.cell), gy = (hill.z[q + n] - hill.z[q - n]) / (2 * hill.cell); lit[q] = Math.max(0, (gx * .62 + .72 + gy * .5) / Math.hypot(gx, 1, gy)); }
  for (let y = 0, o = 0; y < R; y++) { const fy = Math.min(n - 1.01, y * k), j = fy | 0, v = fy - j; for (let xx = 0; xx < R; xx++, o += 4) {
    const fx = Math.min(n - 1.01, xx * k), i = fx | 0, u = fx - i, q = j * n + i, L = (lit[q] * (1 - u) + lit[q + 1] * u) * (1 - v) + (lit[q + n] * (1 - u) + lit[q + n + 1] * u) * v;
    let s = Math.max(0, Math.min(1, (L - .3) / .68)) * 5; const f = s % 1; s = Math.min(1, ((s | 0) + Math.max(0, Math.min(1, (f - .42) / .16))) / 5);
    const w = Math.min(1, Math.max(0, Math.sin(fx * .21 + Math.sin(fy * .17) * 2) * Math.sin(fy * .19 + Math.sin(fx * .13) * 2) * 2 + .3));
    for (let b = 0; b < 3; b++) d[o + b] = (pal.ground[b] + (pal.grass[b] - pal.ground[b]) * w) * (pal.shade[b] / 255 + (1.03 - pal.shade[b] / 255) * s); d[o + 3] = 255;
  } }
  x.putImageData(im, 0, 0); return c;
}
// Contour lines as paths in grid units: fine every 10 m, heavy every 50.
function contours(hill) {
  const n = hill.n, thin = new Path2D(), bold = new Path2D(), z = hill.z;
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
    const a = z[y * n + x], b = z[y * n + x + 1], c = z[(y + 1) * n + x + 1], d = z[(y + 1) * n + x], lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d);
    for (let l = Math.ceil(lo / 10) * 10; l < hi; l += 10) { const p = [], e = (u, v, X, Y, dx, dy) => { if ((u < l) !== (v < l)) { const t = (l - u) / (v - u); p.push([X + dx * t + .5, Y + dy * t + .5]); } }; e(a, b, x, y, 1, 0); e(b, c, x + 1, y, 0, 1); e(d, c, x, y + 1, 1, 0); e(a, d, x, y, 0, 1); const P = l % 50 ? thin : bold; for (let k = 0; k + 1 < p.length; k += 2) { P.moveTo(...p[k]); P.lineTo(...p[k + 1]); } }
  }
  return { thin, bold };
}
function grove(hill, roof, step) {
  const n = hill.n, out = []; for (let v = 0, q = 0; v < n - 1; v += step) for (let u = 0; u < n - 1; u += step, q++) { const x = u + hash(q) * step, y = v + hash(q + 9e4) * step, i = Math.min(n - 1, y | 0) * n + Math.min(n - 1, x | 0); if (hash(q + 5e4) < hill.canopy[i] && !roof.has(i)) out.push([x, y, i, .8 + .4 * hash(q + 7e4), q % 3]); } return out;
}
const sprites = new Map();
// One little drawn fir, inked once per colour and stamped thousands of times.
export function fir(a, b, c, snow = 0, rim) {
  const key = [a, b, c, snow, rim].join('|'); if (sprites.has(key)) return sprites.get(key);
  const s = document.createElement('canvas'); s.width = 48; s.height = 66; const x = s.getContext('2d');
  x.fillStyle = 'rgba(20,20,45,.24)'; x.beginPath(); x.ellipse(29, 58, 17, 6, 0, 0, 7); x.fill(); x.fillStyle = '#5a3520'; x.fillRect(21, 50, 6, 11);
  const tier = (top, bot, w) => { if (rim) { x.strokeStyle = rim; x.lineWidth = 6; x.lineJoin = 'round'; x.beginPath(); x.moveTo(24, top); x.lineTo(24 + w, bot); x.lineTo(24 - w, bot); x.closePath(); x.stroke(); } };
  const T = [[29, 54, 18], [16, 40, 15], [4, 25, 11]]; T.forEach(t => tier(...t));
  for (const [top, bot, w] of T) { x.fillStyle = a; x.beginPath(); x.moveTo(24, top); x.lineTo(24 + w, bot); x.lineTo(24 - w, bot); x.closePath(); x.fill(); x.fillStyle = b; x.beginPath(); x.moveTo(24, top); x.lineTo(27, bot); x.lineTo(24 - w, bot); x.closePath(); x.fill(); x.fillStyle = c; x.beginPath(); x.moveTo(24, top); x.lineTo(24 - w * .35, bot - 1); x.lineTo(24 - w, bot); x.closePath(); x.fill(); if (snow) { x.fillStyle = '#f3f7ff'; x.beginPath(); x.moveTo(24, top - 1); x.lineTo(24 + w * .55, top + (bot - top) * .5); x.lineTo(24 + 2, top + (bot - top) * .42); x.lineTo(24 - w * .6, top + (bot - top) * .62); x.closePath(); x.fill(); } }
  sprites.set(key, s); return s;
}

export function mapView(host, L, { season = 'summer', frame = 'all', label = 'Map of the hill from above', pan = false, inset = [0, 0, 0, 0], fine = true } = {}) {
  const { hill } = L, n = hill.n, e = hill.edge, pal = PALETTES[season], cv = h('canvas', { className: 'map2', role: 'img', 'aria-label': label }), pins = h('div', { className: 'pins' }), over = document.createElement('canvas'), roof = roofs(L.rec.osm, n); over.width = over.height = n; host.append(cv, pins);
  let last = {}, amount = 1, stop = null, fly = null, dead = false, S = 1, ox = 0, oy = 0, W = 0, H = 0; const view = { x: n / 2, y: n / 2, zoom: 1 }, marks = [];
  if (frame === 'cut') { let x0 = n, y0 = n, x1 = 0, y1 = 0; for (let i = 0; i < n * n; i++) if (hill.cut[i]) { const x = i % n, y = (i / n) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 > x0) Object.assign(view, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, span: Math.max(x1 - x0, y1 - y0) + 16 }); }
  let start = { ...view }; const colours = pal.fir.map(c => rgb(c)), snow = pal.snow, trees3 = [fir(colours[0], colours[1], colours[2], snow), fir(colours[0], colours[1], colours[1], snow), fir(colours[0], colours[0], colours[1], snow)], hotFir = fir('#6b1710', '#a52a18', '#d1452a'), keepFir = fir('#1f6b3c', '#46a24a', '#a7d852', 0, '#ffd640');
  function fit() {
    const w = W - inset[1] - inset[3], hh = H - inset[0] - inset[2]; const sheet = inset.some(Boolean); S = (sheet ? Math.min(w / (n - 10), hh / (n - 30)) : Math.max(Math.min(w, hh) / (n - 2 * e), Math.max(W, H) / (n * .985))); if (view.span) { view.zoom = Math.max(1, Math.min(7, Math.min(w, hh) / view.span / S)); delete view.span; start = { ...view }; } S *= view.zoom; const cx = inset[3] + w / 2, cy = inset[0] + hh / 2;
    ox = cx - view.x * S; oy = cy - view.y * S; const hold = (o, size, a, b) => size <= b - a ? (a + b - size) / 2 : Math.min(a, Math.max(b - size, o)); if (n * S < W) ox = hold(ox, n * S, inset[3], W - inset[1]); else ox = Math.min(0, Math.max(W - n * S, ox)); if (n * S < H) oy = hold(oy, n * S, inset[0], H - inset[2]); else oy = Math.min(0, Math.max(H - n * S, oy));
  }
  function paint() {
    if (dead) return; W = host.clientWidth; H = host.clientHeight || W; if (!W) return; const q = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * q) || cv.height !== Math.round(H * q)) { cv.width = Math.round(W * q); cv.height = Math.round(H * q); } fit();
    const { keep, reach, trees = true, slides, route, risk } = last, x = cv.getContext('2d'); x.setTransform(q, 0, 0, q, 0, 0); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    if (n * S < W || n * S < H) { x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(ox - 4, oy + 2, n * S + 16, n * S + 16); x.fillStyle = '#fffdf4'; x.fillRect(ox - 9, oy - 9, n * S + 18, n * S + 18); } const R = W * q > 700 ? 1200 : 480; x.drawImage(cached(bases, hill, season + R, () => groundOf(hill, pal, R)), ox, oy, n * S, n * S); x.drawImage(over, ox, oy, n * S, n * S);
    x.save(); x.beginPath(); x.rect(ox, oy, n * S, n * S); x.clip(); x.translate(ox, oy); x.scale(S, S); const C = cached(lines, hill, 'c', () => contours(hill)); x.strokeStyle = rgb(pal.shade.map(v => v * .55), .55); if (S > 2.2) { x.lineWidth = .8 / S; x.stroke(C.thin); } x.lineWidth = 1.7 / S; x.stroke(C.bold);
    if (L.rec.osm) { x.lineJoin = x.lineCap = 'round'; for (const [col, w] of [[rgb(pal.shade.map(v => v * .5), .55), 1.7], [rgb(pal.road), 1.05]]) { x.strokeStyle = col; x.lineWidth = Math.max(w, w * 1.6 / S); for (const r of L.rec.osm.roads) { x.beginPath(); r.line.forEach(([a, b], k) => x[k ? 'lineTo' : 'moveTo'](a, b)); x.stroke(); } } }
    x.restore();
    if (trees) {
      const step = Math.max(fine ? 1.7 : 2.4, 7 / S), key = 'g' + step.toFixed(2), G = cached(groves, hill, key, () => grove(hill, roof, step)), w0 = step * S * 1.42;
      for (const [u, v, i, f, k] of G) { const X = ox + u * S, Y = oy + v * S; if (v < 2 || u > n - 2 || u < 1 || X < -20 || Y < -9 || X > W + 20 || Y > H + 34) continue; const kept = keep?.has(i);
        if (hill.cut[i] && !kept) { if (w0 > 7) { x.fillStyle = 'rgba(70,40,24,.8)'; x.beginPath(); x.ellipse(X, Y + 1, w0 * .13, w0 * .09, 0, 0, 7); x.fill(); x.fillStyle = '#ffe2b0'; x.beginPath(); x.ellipse(X, Y, w0 * .12, w0 * .075, 0, 0, 7); x.fill(); } continue; }
        const w = w0 * f * (kept ? 1.12 * amount : 1); if (w > .5) x.drawImage(kept ? keepFir : reach?.[i] || risk?.[i] > .5 ? hotFir : trees3[k], X - w / 2, Y - w * 1.24, w, w * 1.375); }
    }
    x.save(); x.beginPath(); x.rect(ox, oy, n * S, n * S); x.clip(); for (const p of L.rec.osm?.buildings || []) { const ring = (dx, dy) => { x.beginPath(); p.forEach(([a, b], k) => x[k ? 'lineTo' : 'moveTo'](ox + a * S + dx, oy + b * S + dy)); }; ring(S * .5, S * .6); x.fillStyle = 'rgba(20,20,45,.35)'; x.fill(); ring(0, 0); const hit = last.hit?.has(p); x.fillStyle = hit ? '#e0301e' : '#fffaf0'; x.fill(); x.lineWidth = Math.max(.7, S * .16); x.strokeStyle = hit ? '#5c0d06' : '#6a4a55'; x.stroke(); } x.restore();
    if (route?.length > 1) { x.lineJoin = x.lineCap = 'round'; for (const [col, w, dash] of [['rgba(255,252,240,.95)', 7, []], ['#c5203a', 3.4, [9, 8]]]) { x.strokeStyle = col; x.lineWidth = w; x.setLineDash(dash); x.beginPath(); [...route, route[0]].forEach((s, k, all) => { const X = ox + s.x * S, Y = oy + s.y * S; if (!k) x.moveTo(X, Y); else { const a = all[k - 1], ax = ox + a.x * S, ay = oy + a.y * S, bend = (hash(k * 3) - .5) * .34; x.quadraticCurveTo((ax + X) / 2 + (Y - ay) * bend, (ay + Y) / 2 - (X - ax) * bend, X, Y); } }); x.stroke(); } x.setLineDash([]); }
    if (slides) for (const [k, [a, b]] of slides.entries()) { const f = Math.min(1, Math.max(0, amount * slides.length * 1.2 - k)); if (!f) continue; x.beginPath(); x.arc(ox + a * S, oy + b * S, 10 * f, 0, 7); x.fillStyle = '#141c40'; x.fill(); x.lineWidth = 3.5; x.strokeStyle = '#fff'; x.stroke(); }
    for (const m of marks) { const X = ox + m.at.x * S, Y = oy + m.at.y * S; m.el.style.left = `${(X / W * 100).toFixed(3)}%`; m.el.style.top = `${(Y / H * 100).toFixed(3)}%`; m.el.classList.toggle('off-map', X < 4 || Y < 4 || X > W - 4 || Y > H - 4); }
  }
  // Risk, cut ground and slide paths go on a small sheet that is stretched over the print.
  function inkOver() {
    const { risk, reach, keep, water } = last, c = over.getContext('2d'), im = c.createImageData(n, n), d = im.data, t = [0, 0, 0];
    for (let i = 0; i < n * n; i++) { const o = i * 4; let a = 0; t[0] = t[1] = t[2] = 0; if (hill.cut[i] && hill.canopy[i] > .05 && !keep?.has(i)) { t[0] = pal.felled[0]; t[1] = pal.felled[1]; t[2] = pal.felled[2]; a = .78; } if (water && water[i] >= .25) { const w = Math.min(1, Math.floor(water[i] * 4) / 4); t[0] = 168 - 140 * w; t[1] = 206 - 130 * w; t[2] = 240 - 60 * w; a = .45 + .45 * w; } if (reach?.[i]) { t[0] = 104; t[1] = 34; t[2] = 34; a = .82; } if (risk && risk[i] >= .1) { riskOver(risk[i], t[0], t[1], t[2], t, 0, 1.04); a = Math.max(a, Math.min(.92, (risk[i] - .1) * 3)); if (risk[i] < .35 && !hill.cut[i]) { t[0] = 236; t[1] = 120; t[2] = 84; } } d[o] = t[0]; d[o + 1] = t[1]; d[o + 2] = t[2]; d[o + 3] = a * 255; }
    c.putImageData(im, 0, 0);
  }
  const ro = new ResizeObserver(paint); ro.observe(host); inkOver();
  const cellAt = (cx, cy) => { const b = cv.getBoundingClientRect(); return [(cx - b.left - ox) / S, (cy - b.top - oy) / S]; };
  function to(v, ms = 700) { fly?.(); const a = { ...view }, b = { x: v.x ?? view.x, y: v.y ?? view.y, zoom: Math.max(1, Math.min(7, v.zoom ?? view.zoom)) }; fly = animate(ms, k => { const f = k * k * (3 - 2 * k); view.x = a.x + (b.x - a.x) * f; view.y = a.y + (b.y - a.y) * f; view.zoom = a.zoom + (b.zoom - a.zoom) * f; paint(); }); }
  if (pan) {
    const held = new Map(); let grab = null; cv.style.cursor = 'grab'; cv.style.touchAction = 'none';
    const mid = () => { const p = [...held.values()]; return { x: p.reduce((s, q) => s + q[0], 0) / p.length, y: p.reduce((s, q) => s + q[1], 0) / p.length, d: p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0 }; }, again = () => { grab = held.size ? { ...mid(), v: { ...view }, S } : null; };
    cv.addEventListener('pointerdown', ev => { fly?.(); cv.setPointerCapture(ev.pointerId); held.set(ev.pointerId, [ev.clientX, ev.clientY]); again(); });
    cv.addEventListener('pointermove', ev => { if (!held.has(ev.pointerId)) return; held.set(ev.pointerId, [ev.clientX, ev.clientY]); const m = mid(); if (grab.d) view.zoom = Math.max(1, Math.min(7, grab.v.zoom * m.d / grab.d)); view.x = Math.max(0, Math.min(n, grab.v.x - (m.x - grab.x) / S)); view.y = Math.max(0, Math.min(n, grab.v.y - (m.y - grab.y) / S)); paint(); });
    for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, ev => { held.delete(ev.pointerId); again(); });
    cv.addEventListener('wheel', ev => { ev.preventDefault(); const [a, b] = cellAt(ev.clientX, ev.clientY), z = Math.max(1, Math.min(7, view.zoom * Math.exp(-ev.deltaY * .0016))), k = 1 - view.zoom / z; view.x += (a - view.x) * k; view.y += (b - view.y) * k; view.zoom = z; paint(); }, { passive: false });
    host.append(h('div', { className: 'zoom' }, h('button', { type: 'button', 'aria-label': 'Zoom in', text: '+', onclick: () => to({ zoom: view.zoom * 1.6 }, 300) }), h('button', { type: 'button', 'aria-label': 'Zoom out', text: '−', onclick: () => to({ zoom: view.zoom / 1.6 }, 300) })));
  }
  return { canvas: cv, view, cellAt, to, home: () => to(start), pin(at, el) { marks.push({ at, el }); pins.append(el); paint(); return el; }, clearPins() { marks.splice(0).forEach(m => m.el.remove()); },
    draw(o = {}) { stop?.(); last = { ...last, ...o }; inkOver(); if (o.grow) { stop = animate(900, k => { amount = calm() ? 1 : 1 - Math.pow(1 - k, 3); paint(); }); last.grow = false; } else { amount = 1; paint(); } },
    dispose() { dead = true; stop?.(); fly?.(); ro.disconnect(); cv.remove(); pins.remove(); } };
}
