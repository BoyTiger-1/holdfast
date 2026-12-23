// Does the model put its red where the 1996 storm slides really happened? Same code as the app.
import fs from 'node:fs';
import { elevations } from '../../app/core/tiles.js'; import { getTile } from '../nodetiles.mjs';
import { smooth, slope, specificArea } from '../../app/core/terrain.js'; import { HoldTable } from '../../app/core/stability.js'; import { BARE } from '../../app/core/roots.js';
const A = JSON.parse(fs.readFileSync(new URL('../raw/areas.json', import.meta.url)));
const CELL = 5, Q = 0.1, table = new HoldTable();
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
export function auc(pos, neg) { const all = [...pos.map(v => [v, 1]), ...neg.map(v => [v, 0])].sort((a, b) => a[0] - b[0]); let r = 0; for (let i = 0; i < all.length;) { let j = i; while (j < all.length && all[j][0] === all[i][0]) j++; const m = (i + j + 1) / 2; for (let k = i; k < j; k++) if (all[k][1]) r += m; i = j; } return (r - pos.length * (pos.length + 1) / 2) / (pos.length * neg.length); }
const pooled = { pos: {}, neg: {} }, result = { areas: {} };
for (const [name, a] of Object.entries(A)) {
  const step = CELL / a.k, N = Math.ceil(Math.max(a.bb[2] - a.bb[0], a.bb[3] - a.bb[1]) / step), cx = (a.bb[0] + a.bb[2]) / 2, cy = (a.bb[1] + a.bb[3]) / 2, H = N * step / 2;
  const bb = [cx - H, cy - H, cx + H, cy + H];
  const z = smooth(await elevations(bb, N, N, 14, getTile), N, 1), th = slope(z, N, CELL), sa = specificArea(z, N, CELL);
  const maps = { model: new Float32Array(N * N), bare: new Float32Array(N * N), slope: th };
  for (let i = 0; i < N * N; i++) { maps.bare[i] = table.p(th[i], Q * sa[i], BARE * 2); maps.model[i] = table.p(th[i], Q * sa[i], 7.5); }
  const cell = (p) => [Math.floor((p.x - bb[0]) / step), Math.floor((bb[3] - p.y) / step)];
  const pts = a.pts.filter(p => !p.road && !p.pre), P = pts.map(cell), all = a.pts.map(cell);
  const RAD = 6; // 30 m: mapped points are not exact
  const at = (m, [x, y]) => { let b = -1; for (let j = -RAD; j <= RAD; j++) for (let i = -RAD; i <= RAD; i++) if (i * i + j * j <= RAD * RAD) { const v = m[Math.min(N - 1, Math.max(0, y + j)) * N + Math.min(N - 1, Math.max(0, x + i))]; if (v > b) b = v; } return b; };
  // Controls: random spots within 400 m of some slide (the surveyed ground) and at least 60 m from every slide.
  const C = []; for (let g = 0; C.length < 1500 && g < 4e6; g++) { const c = [Math.floor(rnd() * N), Math.floor(rnd() * N)]; let d = 1e9; for (const q of all) d = Math.min(d, Math.hypot(q[0] - c[0], q[1] - c[1])); if (d * CELL > 60 && d * CELL < 400) C.push(c); }
  const o = { slides: P.length, controls: C.length };
  for (const m in maps) { const p = P.map(c => at(maps[m], c)), n = C.map(c => at(maps[m], c)); o[m] = +auc(p, n).toFixed(3); (pooled.pos[m] ??= []).push(...p); (pooled.neg[m] ??= []).push(...n); }
  result.areas[name] = o; console.log(name, N, o);
}
const all = {}; for (const m in pooled.pos) all[m] = +auc(pooled.pos[m], pooled.neg[m]).toFixed(3); console.log('pooled', pooled.pos.model.length, all); result.pooled = { slides: pooled.pos.model.length, controls: pooled.neg.model.length, ...all };
// bootstrap interval for pooled AUC and for model minus slope
const pick = a => a.map(() => (rnd() * a.length) | 0), b1 = [], b2 = [];
for (let r = 0; r < 300; r++) { const ip = pick(pooled.pos.model), ineg = pick(pooled.neg.model), f = m => auc(ip.map(i => pooled.pos[m][i]), ineg.map(i => pooled.neg[m][i])); const a = f('bare'); b1.push(a); b2.push(a - f('slope')); }
const ci = a => (a.sort((x, y) => x - y), [+a[7].toFixed(3), +a[292].toFixed(3)]); result.pooled.ci = ci(b1); result.pooled.gainOverSlope = ci(b2); console.log(result.pooled);
// frequency ratio by model score
const edges = [0, .05, .15, .3, .5, 1.01]; result.bins = edges.slice(0, -1).map((e, i) => { const f = v => v.filter(x => x >= e && x < edges[i + 1]).length / v.length, s = f(pooled.pos.bare), c = f(pooled.neg.bare); return { from: e, to: Math.min(1, edges[i + 1]), slides: +s.toFixed(3), land: +c.toFixed(3), ratio: +(s / c).toFixed(2) }; }); console.table(result.bins);
result.scores = { pos: pooled.pos.bare.map(v => +v.toFixed(3)), neg: pooled.neg.bare.map(v => +v.toFixed(3)), slopePos: pooled.pos.slope.map(v => +v.toFixed(3)), slopeNeg: pooled.neg.slope.map(v => +v.toFixed(3)) };
fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(result));
