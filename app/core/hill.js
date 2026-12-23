// One hillside: ground, trees, what has been cut, and what that does to stability over time.
import { smooth, slope, specificArea, flowTo, runout } from './terrain.js';
import { cutStrength, brushStrength, weakest } from './roots.js';

export const N = 240, CELL = 5, EDGE = 20;        // 1.2 km computed, inner 1 km shown
export const LIKELY = 0.5;                        // more plausible soils slide than hold

const blur = (src, n) => smooth(src, n, 1);       // roots reach a few metres past the trunk

export class Hill {
  constructor({ z, canopy, n = N, cell = CELL, edge = EDGE }, table) {
    Object.assign(this, { n, cell, edge, table }); this.canopy = canopy = smooth(canopy, n, 3);   // tree cover maps have 10 to 30 m pixels
    this.z = smooth(z, n, 1); this.theta = slope(this.z, n, cell); this.area = specificArea(this.z, n, cell); this.to = flowTo(this.z, n);
    this.cut = new Uint8Array(n * n); this.trees = blur(canopy, n); this.changed();
  }
  inside(i) { const x = i % this.n, y = (i / this.n) | 0, e = this.edge; return x >= e && y >= e && x < this.n - e && y < this.n - e; }
  changed() {
    const f = new Float32Array(this.n * this.n);
    for (let i = 0; i < f.length; i++) f[i] = this.cut[i] ? this.canopy[i] : 0;
    this.felled = blur(f, this.n);
  }
  // Root strength (kPa) at each cell `t` years after the cut. t < 0 means before it.
  roots(t, opt, out = new Float32Array(this.n * this.n)) {
    const S0 = Math.max(opt.max, 0), S = t < 0 ? S0 : cutStrength(t, opt), O = brushStrength(-1);
    for (let i = 0; i < out.length; i++) { const f = this.felled[i], a = this.trees[i]; out[i] = (a - f) * S0 + f * S + (1 - a) * O; }
    return out;
  }
  // Share of plausible soils that slide, per cell, in a storm of `rain` mm a day.
  risk(t, opt, rain, out = new Float32Array(this.n * this.n)) {
    const q = rain / 1000, S0 = opt.max, S = t < 0 ? S0 : cutStrength(t, opt), O = brushStrength(-1);
    for (let i = 0; i < out.length; i++) { const f = this.felled[i], a = this.trees[i]; out[i] = this.table.p(this.theta[i], q * this.area[i], (a - f) * S0 + f * S + (1 - a) * O); }
    return out;
  }
  summary(p) {
    let likely = 0, expected = 0;
    for (let i = 0; i < p.length; i++) if (this.inside(i)) { expected += p[i]; if (p[i] >= LIKELY) likely++; }
    const a = this.cell ** 2; return { likely: likely * a, expected: expected * a };
  }
  cutArea() { let c = 0; for (let i = 0; i < this.cut.length; i++) if (this.cut[i] && this.inside(i)) c++; return c * this.cell ** 2; }
  // Everything the slides from cells above the threshold would run over. Counts how many paths cross each cell.
  reach(p, threshold = LIKELY) {
    const hit = new Uint16Array(p.length);
    for (let i = 0; i < p.length; i++) if (p[i] >= threshold && this.inside(i)) for (const j of runout(i, this.z, this.to, this.n, this.cell)) if (hit[j] < 65535) hit[j]++;
    return hit;
  }
  timeline(opt, rain, years = 40, step = 1) {
    const out = [], buf = new Float32Array(this.n * this.n);
    for (let t = 0; t <= years; t += step) out.push({ year: t, ...this.summary(this.risk(t, opt, rain, buf)) });
    return out;
  }
  worstYear(opt) { return weakest(opt, 40).year; }
}
