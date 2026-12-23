// Ready-made cuts, for people who would rather press a button than paint.
import { optOf } from './store.js'; import { roofs } from './scene.js';
const disc = (hill, cx, cy, r) => { const n = hill.n, m = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) m[y * n + x] = 1; return m; };
// The round clearing of `metres` radius that would do the most harm on this hill.
export function worstDisc(L, metres = 90) {
  const { hill } = L, roof = roofs(L.rec.osm, hill.n), opt = optOf(L.rec.opt), n = hill.n, r = Math.round(metres / hill.cell), keep = hill.cut;
  const p0 = hill.risk(-1, opt, 100); hill.cut = new Uint8Array(n * n).fill(1); hill.changed(); const p1 = hill.risk(hill.worstYear(opt), opt, 100); hill.cut = keep; hill.changed();
  let best = null; for (let y = hill.edge + r; y < n - hill.edge - r; y += 4) for (let x = hill.edge + r; x < n - hill.edge - r; x += 4) { let s = 0; for (let j = -r; j <= r; j += 2) for (let i = -r; i <= r; i += 2) if (i * i + j * j <= r * r) { const k = (y + j) * n + x + i; s += roof.has(k) ? -2 : p1[k] - p0[k]; } if (!best || s > best.s) best = { s, x, y }; }
  const m = disc(hill, best.x, best.y, r); for (const k of roof) m[k] = 0; return m;
}
export const presetCut = L => worstDisc(L, 80);
