// How root strength fades after a tree is cut and returns when something new grows.

// Fits of D(t) = exp(-k t^n) in Fig. 2 of Sidle & Terry (1992), IAHS Publ. 209, with the study each fit rests on.
export const SPECIES = [
  { id: 'douglas', name: 'Coastal Douglas-fir', latin: 'Pseudotsuga menziesii var. menziesii', k: 0.506, n: 0.730, r2: 0.83, study: 'Burroughs & Thomas 1977', where: 'Pacific Northwest coast' },
  { id: 'hemlock', name: 'Sitka spruce and western hemlock', latin: 'Picea sitchensis, Tsuga heterophylla', k: 0.0958, n: 0.986, r2: 0.87, study: 'Ziemer & Swanston 1977', where: 'Alaska to northern Oregon coast' },
  { id: 'rocky', name: 'Rocky Mountain Douglas-fir', latin: 'Pseudotsuga menziesii var. glauca', k: 0.376, n: 0.595, r2: 0.90, study: 'Burroughs & Thomas 1977', where: 'Interior West' },
  { id: 'fir', name: 'White fir and mixed conifer', latin: 'Abies concolor and others', k: 0.402, n: 0.647, r2: 0.99, study: 'Ziemer 1981', where: 'Northern California' },
  { id: 'sugi', name: 'Sugi (Japanese cedar)', latin: 'Cryptomeria japonica', k: 0.299, n: 0.619, r2: 0.99, study: 'Kitamura & Namba 1981; Abe & Iwamoto 1986', where: 'Japan' },
  { id: 'radiata', name: 'Radiata pine', latin: 'Pinus radiata', k: 0.730, n: 0.737, r2: 0.95, study: "O'Loughlin & Watson 1979", where: 'New Zealand, Chile, Australia' },
];
export const species = id => SPECIES.find(s => s.id === id) || SPECIES[0];

// Published values assume every root snaps at once. Real roots break one after another, so the true strength is lower:
// 0.45 to 0.82 of the published figure (Pollen & Simon 2005), under 0.30 at one Oregon slide (Cronkite-Ratcliff et al. 2022).
export const BREAKAGE = 0.5;

// Lateral root cohesion of the standing forest, kPa. `measured` is from Schmidt et al. (2001), Table 2.
export const STANDS = [
  { id: 'old', name: 'Old forest', measured: 25.6, note: 'lowest median measured in natural forest' },
  { id: 'second', name: 'Second growth', measured: 15, note: 'middle of the 6.8 to 23.2 range in managed forest' },
  { id: 'young', name: 'Young or thinned', measured: 6.8, note: 'lowest median in managed forest' },
].map(s => ({ ...s, kPa: s.measured * BREAKAGE }));
export const stand = id => STANDS.find(s => s.id === id) || STANDS[1];

export const BARE = 1.5 * BREAKAGE;        // herbicided clear-cut, median kPa (Schmidt et al. 2001)
export const BRUSH = 6.7 * BREAKAGE;       // clear-cut pits, median kPa, 9 to 11 years of natural regrowth
const BRUSH_T90 = 11;

export const decay = (sp, t) => t <= 0 ? 1 : Math.exp(-sp.k * Math.pow(t, sp.n));

// Sigmoid regrowth from 0 at planting, 0.9 at t90 and 1 in the long run (the form used by Sidle 1991).
export function regrow(t, t90) {
  if (t <= 0) return 0;
  const mid = t90 / 2, s = Math.log(9) / mid, g = x => 1 / (1 + Math.exp(-s * (x - mid)));
  const g0 = g(0), at90 = (g(t90) - g0) / (1 - g0);
  return Math.min(1, (g(t) - g0) / (1 - g0) * (0.9 / at90));
}

// kPa of tree-root strength on fully forested ground `t` years after the cut.
export function treeStrength(t, { sp, max, replant, delay = 1, t90 = 26 }) {
  if (t < 0) return max;
  return max * Math.min(1, decay(sp, t) + (replant ? regrow(t - delay, t90) : 0));
}
// Ground cover and brush that comes back by itself, kPa.
export const brushStrength = t => BARE + (BRUSH - BARE) * (t < 0 ? 0.4 : regrow(t, BRUSH_T90) );

// Total on cut ground. Brush and young trees share the same soil, so the larger one counts, not the sum.
export function cutStrength(t, opt) {
  const old = opt.max * decay(opt.sp, t);
  const young = opt.replant ? opt.max * regrow(t - (opt.delay ?? 1), opt.t90 ?? 26) : 0;
  return Math.min(Math.max(opt.max, BRUSH), old + Math.max(young, brushStrength(t)));
}

export function weakest(opt, horizon = 40) {
  let best = { year: 0, kPa: Infinity };
  for (let t = 0; t <= horizon; t += 0.25) { const c = cutStrength(t, opt); if (c < best.kPa) best = { year: t, kPa: c }; }
  return best;
}
// First and last year in which strength is below `share` of the standing forest.
export function weakWindow(opt, share = 0.5, horizon = 60) {
  let from = null, to = null;
  for (let t = 0; t <= horizon; t += 0.25) if (cutStrength(t, opt) < share * opt.max) { from ??= t; to = t; }
  return from === null ? null : { from, to, open: to >= horizon };
}
