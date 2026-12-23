// Hills live in the visitor's own browser (IndexedDB). Nothing is uploaded.
import { Hill, N, CELL } from '../core/hill.js'; import { HoldTable } from '../core/stability.js'; import { gridFor } from '../core/tiles.js';
import { species, stand } from '../core/roots.js'; import { gumbel } from '../core/rain.js'; import { packMask, unpackMask } from './codec.js';
import { standing } from '../core/tags.js';

let tableOnce; export const table = () => tableOnce ??= new HoldTable();
const open = () => new Promise((ok, no) => { const r = indexedDB.open('holdfast', 1); r.onupgradeneeded = () => r.result.createObjectStore('hills', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction('hills', mode), q = f(t.objectStore('hills')); t.oncomplete = () => { ok(q.result); db.close(); }; t.onerror = () => no(t.error); }); };
export const allHills = async () => { try { return (await run('readonly', s => s.getAll())).sort((a, b) => b.updated - a.updated); } catch { return []; } };
export const getHill = async id => { try { return await run('readonly', s => s.get(id)); } catch { return null; } };
export const putHill = rec => run('readwrite', s => s.put({ ...rec, updated: Date.now() }));
// One file with every saved hill, for moving to another computer.
export const backup = async () => JSON.stringify({ holdfast: 1, hills: (await allHills()).map(r => ({ ...r, z: [...r.z].map(v => +v.toFixed(2)), canopy: [...r.canopy].map(v => +v.toFixed(2)) })) });
export async function restore(text) {
  let j; try { j = JSON.parse(text); } catch { throw new Error('That is not a Holdfast backup file.'); } if (j?.holdfast !== 1 || !Array.isArray(j.hills)) throw new Error('That is not a Holdfast backup file.');
  let n = 0; for (const r of j.hills) if (/^[\w-]{1,40}$/.test(r.id) && r.z?.length === N * N && r.canopy?.length === N * N && isFinite(r.lat) && isFinite(r.lon) && r.opt) { await putHill({ ...r, z: Float32Array.from(r.z), canopy: Float32Array.from(r.canopy) }); n++; } if (!n) throw new Error('No hills in that file.'); return n;
}
export const dropHill = id => run('readwrite', s => s.delete(id));

export const SAMPLES = [
  { id: 'oregon', name: 'Elk Creek, Oregon Coast Range', line: 'Surveyors mapped 20 slides on this one kilometre after the 1996 storms.' },
  { id: 'portland', name: 'West Hills, Portland', line: 'Houses above and below a steep urban forest.' },
  { id: 'tolaga', name: 'Tolaga Bay, New Zealand', line: 'Radiata pine country, where stumps rot fastest.' },
];
export const isSample = id => SAMPLES.some(s => s.id === id);
export async function loadSample(id) {
  const base = SAMPLES.find(s => s.id === id), [m, b] = await Promise.all([fetch(`data/${id}.json`).then(r => r.json()), fetch(`data/${id}.bin`).then(r => r.arrayBuffer())]);
  const u = new Uint16Array(b, 0, N * N), c = new Uint8Array(b, N * N * 2, N * N), z = new Float32Array(N * N), canopy = new Float32Array(N * N);
  for (let i = 0; i < z.length; i++) { z[i] = u[i] / 50 + m.lo; canopy[i] = c[i] / 100; }
  return { id, name: base.name, lon: m.lon, lat: m.lat, z, canopy, osm: m.osm, slides: m.slides, rainYears: m.rain, cut: '', opt: { species: m.species, stand: m.stand, replant: true, delay: 1, rain: 100 }, notes: [], updated: 0 };
}
export async function openRecord(id) { return (await getHill(id)) || (isSample(id) ? loadSample(id) : null); }

// A live hill: the saved record plus the computed ground.
export function live(rec) {
  const hill = new Hill({ z: rec.z, canopy: rec.canopy }, table()); hill.cut = unpackMask(rec.cut, N * N); hill.changed();
  return { rec, hill, g: gridFor(rec.lon, rec.lat, N, CELL), rain: rec.rainYears?.length ? gumbel(rec.rainYears) : null };
}
export const optOf = o => ({ sp: species(o.species), max: stand(o.stand).kPa, replant: o.replant, delay: o.delay ?? 1, t90: 26 });
// Ribbons only make sense on ground that is still standing, so a new cut through one removes it.
export const saveLive = L => { L.rec.cut = packMask(L.hill.cut); if (L.rec.keep) { L.rec.keep.tags = standing(L.rec.keep.tags, L.hill.cut); if (!L.rec.cut) L.rec.keep = null; } return putHill(L.rec); };
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// A link that rebuilds the same hill, cut and settings on someone else's screen.
export function shareLink(L) {
  const o = L.rec.opt, q = new URLSearchParams({ at: `${L.rec.lat.toFixed(6)},${L.rec.lon.toFixed(6)}`, n: L.rec.name, s: o.species, f: o.stand, r: o.replant ? 1 : 0, d: o.delay, mm: o.rain, c: packMask(L.hill.cut) });
  if (isSample(L.rec.id)) q.set('id', L.rec.id); return `${location.href.split('#')[0]}#/open?${q}`;
}
