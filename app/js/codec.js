// Cut masks as text: run lengths, base 36. Boundaries in and out as GeoJSON.
import { mx, my, lonLat } from '../core/tiles.js';
export function packMask(m) {
  const runs = []; let v = 0, c = 0; for (const x of m) { if ((x ? 1 : 0) === v) c++; else { runs.push(c); v ^= 1; c = 1; } }
  return runs.length ? runs.concat(c).map(n => n.toString(36)).join('.') : '';
}
export function unpackMask(s, size) {
  const m = new Uint8Array(size); if (!s) return m; let i = 0, v = 0;
  for (const r of String(s).split('.')) { const n = parseInt(r, 36); if (!(n >= 0) || i + n > size) return new Uint8Array(size); if (v) m.fill(1, i, i + n); i += n; v ^= 1; }
  return m;
}
export function maskToGeo(cells, g, props) {
  const set = new Set(cells), polys = [], n = g.n;      // one rectangle per row run
  for (const i of [...set].sort((a, b) => a - b)) {
    if (set.has(i - 1) && i % n) continue; let e = i; while (set.has(e + 1) && (e + 1) % n) e++;
    const x0 = i % n, x1 = e % n + 1, y = (i / n) | 0, r = [[x0, y], [x0, y + 1], [x1, y + 1], [x1, y], [x0, y]].map(([a, b]) => lonLat(g, a, b).map(v => +v.toFixed(7)));
    polys.push([r]);
  }
  return { type: 'Feature', properties: props, geometry: { type: 'MultiPolygon', coordinates: polys } };
}
export function geoToMask(json, g) {
  const rings = [], walk = o => {
    if (!o || typeof o !== 'object') return;
    if (o.type === 'FeatureCollection') (o.features || []).forEach(walk); else if (o.type === 'Feature') walk(o.geometry);
    else if (o.type === 'GeometryCollection') (o.geometries || []).forEach(walk);
    else if (o.type === 'Polygon') rings.push(...o.coordinates); else if (o.type === 'MultiPolygon') o.coordinates.forEach(p => rings.push(...p));
  };
  walk(json); if (!rings.length) throw new Error('No polygon found in that file. Export a boundary as GeoJSON and try again.');
  const pts = rings.map(r => r.map(([lo, la]) => { if (!isFinite(lo) || !isFinite(la)) throw new Error('That file has a broken coordinate.'); return [(mx(+lo) - g.x0) / g.step, (g.y1 - my(+la)) / g.step]; }));
  const m = new Uint8Array(g.n * g.n);
  for (let y = 0; y < g.n; y++) for (let x = 0; x < g.n; x++) { let c = false; for (const r of pts) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y + .5) !== (r[j][1] > y + .5) && x + .5 < (r[j][0] - r[i][0]) * (y + .5 - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; if (c) m[y * g.n + x] = 1; }
  return m;
}
