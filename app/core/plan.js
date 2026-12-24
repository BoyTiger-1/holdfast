// If some of these trees are going, which ones should stay?
// Greedy choice over 20 m clumps: at every step keep the clump whose roots prevent the most sliding
// per tree kept, measured in the weakest year. Roots reach into neighbouring cells, so gains are
// re-measured around each choice.
import { cutStrength, brushStrength } from './roots.js';

const K = [1 / 4, 1 / 2, 1 / 4];

export function planKeep(hill, opt, rain, { size = 4, maxShare = 0.6 } = {}) {
  const { n, cut, canopy, trees, theta, area, table } = hill, q = rain / 1000, t = hill.worstYear(opt);
  const S0 = opt.max, S = cutStrength(t, opt), O = brushStrength(-1), felled = Float32Array.from(hill.felled);
  const p = (i, f) => table.p(theta[i], q * area[i], (trees[i] - f) * S0 + f * S + (1 - trees[i]) * O);
  const clumps = new Map();
  for (let i = 0; i < cut.length; i++) if (cut[i] && canopy[i] > 0.05 && hill.inside(i)) {
    const id = ((((i / n) | 0) / size) | 0) * 1000 + (((i % n) / size) | 0);
    if (!clumps.has(id)) clumps.set(id, []); clumps.get(id).push(i);
  }
  const scratch = new Map();
  const spread = cells => { scratch.clear(); for (const c of cells) { const x = c % n, y = (c / n) | 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const j = Y * n + X; scratch.set(j, (scratch.get(j) || 0) + canopy[c] * K[a + 1] * K[b + 1]); } } return scratch; };
  const gain = c => { let g = 0; for (const [j, w] of spread(c.cells)) if (hill.inside(j)) g += p(j, felled[j]) - p(j, Math.max(0, felled[j] - w)); return g; };
  const list = [...clumps].map(([id, cells]) => { const c = { id, cells, trees: cells.reduce((s, i) => s + canopy[i], 0) }; c.gain = gain(c); return c; });
  const total = list.reduce((s, c) => s + c.trees, 0);
  let before = 0, after = 0;
  for (let i = 0; i < felled.length; i++) if (hill.inside(i)) { before += p(i, 0); after += p(i, felled[i]); }
  const added = after - before, near = new Map(list.map(c => [c.id, c])), open = new Set(list), steps = [{ share: 0, avoided: 0 }], order = [];
  let kept = 0, left = after;
  while (open.size && kept < maxShare * total) {
    let best = null, score = -1; for (const c of open) { const s = c.gain / c.trees; if (s > score) { score = s; best = c; } }
    if (!(score > 1e-6)) break;
    for (const [j, w] of spread(best.cells)) felled[j] = Math.max(0, felled[j] - w);
    left -= best.gain; kept += best.trees; open.delete(best); order.push(best);
    for (const d of [-1001, -1000, -999, -1, 1, 999, 1000, 1001]) { const c = near.get(best.id + d); if (c && open.has(c)) c.gain = gain(c); }
    steps.push({ share: kept / total, avoided: added > 0 ? (after - left) / added : 0 });
  }
  return { year: t, before, after, added, trees: total, steps, order, clumps: list, cell2: hill.cell ** 2 };
}

// Same number of trees, but left evenly spread across the cut: the usual thinning.
export function evenThin(hill, opt, rain, share) {
  const t = hill.worstYear(opt), q = rain / 1000, S0 = opt.max, S = cutStrength(t, opt), O = brushStrength(-1); let full = 0, none = 0, thin = 0;
  for (let i = 0; i < hill.cut.length; i++) if (hill.inside(i)) {
    const f = hill.felled[i], a = hill.trees[i], r = x => hill.table.p(hill.theta[i], q * hill.area[i], (a - x) * S0 + x * S + (1 - a) * O);
    none += r(0); full += r(f); thin += r(f * (1 - share));
  }
  return full > none ? (full - thin) / (full - none) : 0;
}
export const atShare = (steps, share) => { let k = 0; while (k < steps.length - 1 && steps[k + 1].share <= share) k++; return k; };
export const shareFor = (steps, avoided) => steps.find(s => s.avoided >= avoided) || null;

// Any hand-picked set of clumps, scored the same way: the share of the added sliding it prevents in the weakest year.
// Used by the "pick your own" game, so a person's choice and the plan's are measured with one ruler.
export function scoreKeep(hill, opt, rain, year, clumps) {
  const sum = t => hill.summary(hill.risk(t, opt, rain)).expected, none = sum(-1), full = sum(year), saved = [];
  for (const c of clumps) for (const i of c.cells) { saved.push(i); hill.cut[i] = 0; }
  hill.changed(); const v = sum(year); for (const i of saved) hill.cut[i] = 1; hill.changed();
  return { avoided: full > none ? Math.max(0, (full - v) / (full - none)) : 0, trees: clumps.reduce((s, c) => s + c.trees, 0) };
}
// What the ground under a set of clumps is like: mean slope in degrees and mean uphill area draining through, in m² per metre of contour.
export function groundOf(hill, clumps) {
  let th = 0, a = 0, k = 0; for (const c of clumps) for (const i of c.cells) { th += hill.theta[i]; a += hill.area[i]; k++; }
  return k ? { slope: th / k * 180 / Math.PI, drain: a / k } : null;
}
