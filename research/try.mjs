import fs from 'node:fs'; import { Hill, N } from '../app/core/hill.js'; import { HoldTable } from '../app/core/stability.js'; import { species, stand } from '../app/core/roots.js'; import { planKeep, evenThin, atShare, shareFor } from '../app/core/plan.js'; import { gumbel } from '../app/core/rain.js';
console.time('table'); const table = new HoldTable(); console.timeEnd('table');
for (const id of ['oregon', 'portland', 'tolaga']) {
  const m = JSON.parse(fs.readFileSync(new URL(`../app/data/${id}.json`, import.meta.url))), b = fs.readFileSync(new URL(`../app/data/${id}.bin`, import.meta.url)), z = new Float32Array(N * N), c = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { z[i] = b.readUInt16LE(2 * i) / 50 + m.lo; c[i] = b[N * N * 2 + i] / 100; }
  console.time('hill'); const h = new Hill({ z, canopy: c }, table); console.timeEnd('hill');
  const opt = { sp: species(m.species), max: stand(m.stand).kPa, replant: true, delay: 1, t90: 26 }, G = gumbel(m.rain);
  console.log(id, 'rain 2/10/50yr', [2, 10, 50].map(t => G.level(t).toFixed(0)).join(' '), 'worst', h.worstYear(opt));
  const best = { s: 0 }, p0 = h.risk(-1, opt, 100);
  // try circular cuts of 100 m radius
  const p9 = new Float32Array(N * N); h.cut.fill(1); h.changed(); h.risk(h.worstYear(opt), opt, 100, p9);
  for (let y = 45; y < N - 45; y += 5) for (let x = 45; x < N - 45; x += 5) { let s = 0; for (let j = -22; j <= 22; j++) for (let i = -22; i <= 22; i++) if (i * i + j * j < 484) { const k = (y + j) * N + x + i; s += p9[k] - p0[k]; } if (s > best.s) Object.assign(best, { s, x, y }); }
  h.cut.fill(0); for (let j = -22; j <= 22; j++) for (let i = -22; i <= 22; i++) if (i * i + j * j < 484) h.cut[(best.y + j) * N + best.x + i] = 1; h.changed();
  for (const rain of [50, 100]) {
    const tl = h.timeline(opt, rain, 40, 1), a = h.summary(h.risk(-1, opt, rain)); console.log(' cut at', best.x, best.y, 'area', h.cutArea(), 'rain', rain, 'before', a, 'yrs', [0, 2, 4, 6, 8, 12, 20, 30, 40].map(t => tl[t].likely).join(' '));
    console.time('plan'); const pl = planKeep(h, opt, rain); console.timeEnd('plan');
    console.log('  keep 10/20/30/50% avoids', [.1, .2, .3, .5].map(s => pl.steps[atShare(pl.steps, s)].avoided.toFixed(2)).join(' '), 'even', [.1, .2, .3, .5].map(s => evenThin(h, opt, rain, s).toFixed(2)).join(' '), 'half risk with', shareFor(pl.steps, .5)?.share.toFixed(2));
  }
  console.time('reach'); const r = h.reach(h.risk(6, opt, 100)); console.timeEnd('reach'); console.log('  reach cells', r.filter(v => v).length);
}
