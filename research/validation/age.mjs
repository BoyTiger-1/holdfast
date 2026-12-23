// Slides per area by stand age, relative to forest over 100 years: model vs the 1996 field survey
// (Robison et al. 1999, Table 15, density ratio on slopes over 60%). Nothing here is fitted to the survey.
import fs from 'node:fs';
import { elevations } from '../../app/core/tiles.js'; import { getTile } from '../nodetiles.mjs';
import { smooth, slope, specificArea } from '../../app/core/terrain.js'; import { HoldTable } from '../../app/core/stability.js';
import { cutStrength, species, STANDS } from '../../app/core/roots.js';
const A = JSON.parse(fs.readFileSync(new URL('../raw/areas.json', import.meta.url))), table = new HoldTable();
const observed = { 'Elk Creek': [.78, .61, .59], Mapleton: [2.26, .09, .35], Scottsburg: [5.38, 3.35, 1.55], Vida: [2.26, .41, .42] };
const classes = [[0, 9], [10, 30], [31, 100]], out = { observed, model: {} };
for (const name of ['mapleton', 'elkscotts', 'vida']) {
  const a = A[name], step = 5 / a.k, N = 1000, cx = (a.bb[0] + a.bb[2]) / 2, cy = (a.bb[1] + a.bb[3]) / 2, H = N * step / 2;
  const z = smooth(await elevations([cx - H, cy - H, cx + H, cy + H], N, N, 14, getTile), N), th = slope(z, N, 5), sa = specificArea(z, N, 5);
  const idx = []; for (let i = 0; i < N * N; i += 7) if (Math.tan(th[i]) > .6) idx.push(i);
  const mean = c => idx.reduce((s, i) => s + table.p(th[i], .1 * sa[i], c), 0) / idx.length;
  const ratios = {};
  const old = STANDS[0].kPa;
  for (const st of STANDS.slice(0, 2)) { const before = st.kPa, base = mean(old), opt = { sp: species('douglas'), max: before, replant: true, delay: 1, t90: 26 };
    ratios[st.id] = classes.map(([f, t]) => { let s = 0, k = 0; for (let y = f; y <= t; y += 1) { s += mean(cutStrength(y, opt)); k++; } return +(s / k / base).toFixed(2); }); }
  out.model[name] = ratios; console.log(name, idx.length, 'old forest mean P', mean(old).toFixed(3), ratios);
}
fs.writeFileSync(new URL('./age.json', import.meta.url), JSON.stringify(out));
