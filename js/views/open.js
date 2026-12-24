import { h } from '../util.js'; import { loadPlace } from '../../core/place.js'; import { isSample, loadSample, newId, putHill } from '../store.js'; import { SPECIES, STANDS } from '../../core/roots.js';
export const title = 'Opening a hill';
export const io = {
  rgba: url => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; const t = setTimeout(() => no(new Error('Timed out')), 15000); i.onload = () => { clearTimeout(t); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); x.drawImage(i, 0, 0); ok(x.getImageData(0, 0, i.width, i.height).data); }; i.onerror = () => { clearTimeout(t); no(new Error('Map data did not load')); }; i.src = url; }),
  json: async (url, body) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 20000); try { const r = await fetch(url, body ? { method: 'POST', body, headers: { 'content-type': 'application/x-www-form-urlencoded' }, signal: c.signal } : { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); } },
};
export default async function (root, { query: q }) {
  document.body.className = 'on-open'; const [lat, lon] = (q.get('at') || '').split(',').map(Number), id = q.get('id');
  if (!(Math.abs(lat) <= 75 && Math.abs(lon) <= 180) || q.get('at') == null) throw new Error('That link has no place in it.');
  const step = h('p', { role: 'status', text: 'Reading the ground' }), rings = Array.from({ length: 9 }, (_, i) => h('path', { d: blob(i), style: `--i:${i}` }));
  root.append(h('section', { className: 'drawing' }, h('svg', { viewBox: '-400 -300 800 600', 'aria-hidden': 'true' }, ...rings), h('div', {}, h('h1', { text: 'Drawing your map' }), step)));
  const has = (l, v, d) => l.some(s => s.id === v) ? v : d, mm = +q.get('mm');
  const opt = { species: has(SPECIES, q.get('s'), guess(lon, lat)), stand: has(STANDS, q.get('f'), 'second'), replant: q.get('r') !== '0', delay: Math.min(10, Math.max(0, +(q.get('d') ?? 1) || 0)), rain: mm >= 20 && mm <= 250 ? mm : 100 };
  const cut = /^[0-9a-z.]{0,200000}$/.test(q.get('c') || '') ? q.get('c') || '' : ''; let rec;
  if (isSample(id)) rec = { ...await loadSample(id), opt, cut };
  else { try { const p = await loadPlace(lon, lat, io, s => { step.textContent = 'Reading the ' + s; }); rec = { lon, lat, z: p.z, canopy: p.canopy, trees: p.trees, osm: p.osm, notes: p.notes, rainYears: null, cut, opt }; } catch (e) { throw new Error(/flat/.test(e.message) ? e.message : 'The elevation tiles did not load. Check your connection and try again.'); } }
  delete rec.setup; if (cut) rec.setup = true; rec.id = newId(); rec.name = (q.get('n') || `Hill at ${lat.toFixed(3)}, ${lon.toFixed(3)}`).slice(0, 80); rec.created = Date.now(); await putHill(rec); location.replace('#/hill/' + rec.id);
}
// A wobbly contour ring for the loading picture.
const blob = i => { const r = 34 + i * 33; return 'M' + Array.from({ length: 48 }, (_, k) => { const a = k / 48 * 6.2832, q = r * (1 + .13 * Math.sin(a * 3 + i * .3) + .07 * Math.sin(a * 5 + 2)); return `${(Math.cos(a) * q * 1.25).toFixed(1)},${(Math.sin(a) * q).toFixed(1)}`; }).join('L') + 'Z'; };
// A starting guess at the common conifer, from where the hill is. The visitor can change it.
export function guess(lon, lat) { if (lat < 0) return 'radiata'; if (lon > 128 && lon < 146 && lat > 30 && lat < 46) return 'sugi'; if (lon < -130 || (lat > 48.5 && lon < -122)) return 'hemlock'; if (lon < -114 && lat < 42) return 'fir'; if (lon > -121 && lon < -102) return 'rocky'; return 'douglas'; }
