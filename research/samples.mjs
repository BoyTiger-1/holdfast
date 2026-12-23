// Bakes the bundled example hillsides with the same loader the app uses.
import fs from 'node:fs'; import { PNG } from 'pngjs';
import { loadPlace } from '../app/core/place.js'; import { getTile } from './nodetiles.mjs'; import { rainAt } from '../app/core/rain.js'; import { mx, my } from '../app/core/tiles.js';
const A = JSON.parse(fs.readFileSync(new URL('./raw/areas.json', import.meta.url)));
const io = {
  rgba: async u => { const m = u.match(/terrarium\/(\d+)\/(\d+)\/(\d+)/); if (m) return getTile(+m[1], +m[2], +m[3]); const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return PNG.sync.read(Buffer.from(await r.arrayBuffer())).data; },
  json: async (u, b) => { for (let k = 0; k < 4; k++) { const r = await fetch(u, { method: 'POST', body: b, headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'holdfast-data-script' } }); if (r.ok) return r.json(); console.log('osm', r.status); await new Promise(s => setTimeout(s, 6000)); } throw new Error('osm'); },
};
// The kilometre around Mapleton, Oregon with the most field-mapped 1996 slides.
const pts = Object.values(A).slice(0, 2).flatMap(a => a.pts.filter(p => !p.road)); let best = null;
for (const p of pts) { const k = Math.cos(p.lat * Math.PI / 180), n = pts.filter(q => Math.abs(q.x - p.x) * k < 480 && Math.abs(q.y - p.y) * k < 480).length; if (!best || n > best.n) best = { n, lon: p.lon, lat: p.lat }; }
console.log('densest', best);
const list = [
  { id: 'oregon', lon: best.lon, lat: best.lat, species: 'douglas', stand: 'second' },
  { id: 'portland', lon: -122.706, lat: 45.494, species: 'douglas', stand: 'second' },
  { id: 'tolaga', lon: 178.22, lat: -38.33, species: 'radiata', stand: 'second' },
];
const only = process.argv[2];
for (const s of list) if (!only || only === s.id) {
  const p = await loadPlace(s.lon, s.lat, io), n = p.g.n; let lo = 1e9, hi = -1e9; for (const v of p.z) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const bin = Buffer.alloc(n * n * 3); p.z.forEach((v, i) => bin.writeUInt16LE(Math.round((v - lo) * 50), i * 2)); p.canopy.forEach((v, i) => bin.writeUInt8(Math.round(v * 100), n * n * 2 + i));
  const k = p.g.step, slides = Object.values(A).flatMap(a => a.pts.filter(q => !q.road && !q.pre)).map(q => [(q.x - p.g.x0) / k, (p.g.y1 - q.y) / k]).filter(([x, y]) => x > 20 && y > 20 && x < n - 20 && y < n - 20).map(v => v.map(c => +c.toFixed(1)));
  const max = await rainAt(s.lat, s.lon);
  fs.writeFileSync(new URL(`../app/data/${s.id}.bin`, import.meta.url), bin);
  fs.writeFileSync(new URL(`../app/data/${s.id}.json`, import.meta.url), JSON.stringify({ ...s, lo, osm: p.osm, notes: p.notes, slides, rain: max.map(v => +v.toFixed(1)) }));
  console.log(s.id, s.lon, s.lat, 'relief', (hi - lo).toFixed(0), 'canopy', (p.canopy.reduce((a, b) => a + b) / n / n).toFixed(2), 'buildings', p.osm?.buildings.length, 'roads', p.osm?.roads.length, 'slides', slides.length, 'rain', Math.max(...max).toFixed(0), p.notes);
}
