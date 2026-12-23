// Where to look on foot. Picks a handful of spots the model cares about and joins them into a loop.
import { runout } from './terrain.js';

export const KINDS = {
  steep: { name: 'Weakest ground', why: 'The model leans on roots most here. Look along the top edge for cracks.' },
  water: { name: 'Where water gathers', why: 'The slope funnels rain into this hollow. Look for wet ground and new springs.' },
  above: { name: 'Above a building', why: 'A slide starting here would run toward a mapped building.' },
  foot: { name: 'Foot of the slope', why: 'Bulging ground at the bottom can mean the slope above is moving.' },
};

// Signs from the US Geological Survey's list of what can come before a landslide.
export const SIGNS = [
  { id: 'crack', name: 'New cracks', bad: true }, { id: 'lean', name: 'Leaning trees', bad: true },
  { id: 'wet', name: 'New wet ground', bad: true }, { id: 'bulge', name: 'Bulging ground', bad: true },
  { id: 'fine', name: 'Nothing unusual', bad: false },
];
export const SIGNS_URL = 'https://www.usgs.gov/programs/landslide-hazards/what-are-signs-landslide-development-what-do-i-do-if-a-landslide-occurs';
export const isWorrying = seen => !!seen?.signs?.some(s => SIGNS.find(q => q.id === s)?.bad);

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// The best-scoring cells, no two closer than `gap` cells.
function peaks(score, hill, count, gap, taken) {
  const order = []; for (let i = 0; i < score.length; i += 1) if (score[i] > 0 && hill.inside(i)) order.push(i);
  order.sort((a, b) => score[b] - score[a] || a - b); const out = [];
  for (const i of order) { if (out.length >= count) break; const p = { x: i % hill.n + .5, y: ((i / hill.n) | 0) + .5, i }; if ([...taken, ...out].every(q => far(p, q) >= gap)) out.push(p); }
  return out;
}

// `houses` is a list of { cells: [grid index] }. `opt` and `rain` are the hill's own settings.
export function pickStops(hill, opt, rain, houses = [], count = 6) {
  const n = hill.n, size = n * n, q = rain / 1000, bare = new Float32Array(size);
  for (let i = 0; i < size; i++) bare[i] = hill.table.p(hill.theta[i], q * hill.area[i], 1.5);   // roots gone: which ground needs them
  const stops = [], add = (kind, list) => list.forEach(p => stops.push({ ...p, kind }));

  const roof = new Set(houses.flatMap(h => h.cells));
  if (roof.size) {
    const above = new Float32Array(size);
    for (let i = 0; i < size; i += 2) if (bare[i] >= .5 && hill.inside(i) && !roof.has(i) && runout(i, hill.z, hill.to, n, hill.cell).some(j => roof.has(j))) above[i] = bare[i] + hill.canopy[i];
    add('above', peaks(above, hill, 2, 26, stops));
  }
  const steep = bare.map((p, i) => p >= .3 && !roof.has(i) ? p * (.3 + hill.canopy[i]) : 0); add('steep', peaks(steep, hill, 2, 26, stops));
  const water = bare.map((p, i) => p > .1 && !roof.has(i) ? Math.log1p(hill.area[i]) * Math.min(1, hill.theta[i] / .5) : 0); add('water', peaks(water, hill, 1, 26, stops));
  // Foot: follow the weakest spot down to where a slide would stop.
  const top = stops.find(s => s.kind === 'steep') || stops[0];
  if (top) { const path = runout(top.i, hill.z, hill.to, n, hill.cell), i = [...path].reverse().find(j => hill.inside(j) && !roof.has(j)); if (i != null) { const p = { x: i % n + .5, y: ((i / n) | 0) + .5, i }; if (stops.every(s => far(s, p) >= 8)) stops.push({ ...p, kind: 'foot' }); } }
  if (stops.length < count) add('steep', peaks(steep, hill, count - stops.length, 22, stops));
  return loop(stops.slice(0, count), hill).map((s, k) => ({ id: `${s.x | 0}-${s.y | 0}`, n: k + 1, x: s.x, y: s.y, kind: s.kind }));
}

// Shortest closed loop through every stop, starting from the lowest one. Few enough stops to improve by swapping.
export function loop(stops, hill) {
  if (stops.length < 3) return stops; const z = s => hill ? hill.z[(s.y | 0) * hill.n + (s.x | 0)] : 0;
  const left = [...stops].sort((a, b) => z(a) - z(b)), path = [left.shift()];
  while (left.length) { let k = 0; left.forEach((s, i) => { if (far(s, path.at(-1)) < far(left[k], path.at(-1))) k = i; }); path.push(...left.splice(k, 1)); }
  for (let again = true; again;) { again = false; for (let i = 1; i < path.length - 1; i++) for (let j = i + 1; j < path.length; j++) { const a = path[i - 1], b = path[i], c = path[j], d = path[(j + 1) % path.length]; if (far(a, c) + far(b, d) + 1e-9 < far(a, b) + far(c, d)) { path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse()); again = true; } } }
  return path;
}

// Ground height along the loop, in metres: [{ d, z, stop? }]. Straight lines between stops.
export function profile(stops, hill, every = 2) {
  if (!stops.length) return { line: [], length: 0, climb: 0 };
  const line = [], cell = hill.cell, h = (x, y) => hill.z[Math.max(0, Math.min(hill.n - 1, y | 0)) * hill.n + Math.max(0, Math.min(hill.n - 1, x | 0))]; let d = 0, climb = 0;
  const ring = stops.length > 1 ? [...stops, stops[0]] : stops;
  ring.forEach((s, k) => { if (k) { const a = ring[k - 1], len = far(a, s), m = Math.max(1, Math.round(len / every)); for (let q = 1; q < m; q++) line.push({ d: d + len * q / m * cell, z: h(a.x + (s.x - a.x) * q / m, a.y + (s.y - a.y) * q / m) }); d += len * cell; } line.push({ d, z: h(s.x, s.y), stop: s.n }); });
  for (let k = 1; k < line.length; k++) climb += Math.max(0, line[k].z - line[k - 1].z);
  return { line, length: d, climb };
}
