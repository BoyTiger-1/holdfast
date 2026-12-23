// Terrain analysis on a square grid of elevations (metres), row 0 at the north edge.

export function smooth(z, n, passes = 1) {
  let src = Float32Array.from(z);
  for (let p = 0; p < passes; p++) {
    const tmp = new Float32Array(n * n), out = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, l = x ? i - 1 : i, r = x < n - 1 ? i + 1 : i;
      tmp[i] = (src[l] + 2 * src[i] + src[r]) / 4;
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, u = y ? i - n : i, d = y < n - 1 ? i + n : i;
      out[i] = (tmp[u] + 2 * tmp[i] + tmp[d]) / 4;
    }
    src = out;
  }
  return src;
}

// Slope angle in radians, Horn's 3x3 method.
export function slope(z, n, cell) {
  const out = new Float32Array(n * n);
  const c = v => v < 0 ? 0 : v > n - 1 ? n - 1 : v;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = c(y - 1) * n, m = y * n, d = c(y + 1) * n, l = c(x - 1), r = c(x + 1);
    const sx = (c(x + 1) - c(x - 1)) / 2, sy = (c(y + 1) - c(y - 1)) / 2;
    const gx = (z[u + r] + 2 * z[m + r] + z[d + r] - z[u + l] - 2 * z[m + l] - z[d + l]) / (8 * cell * sx);
    const gy = (z[d + l] + 2 * z[d + x] + z[d + r] - z[u + l] - 2 * z[u + x] - z[u + r]) / (8 * cell * sy);
    out[m + x] = Math.atan(Math.hypot(gx, gy));
  }
  return out;
}

const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];

// Priority-flood (Barnes et al. 2014): raises pits so that all water can leave the grid.
export function fillPits(z, n) {
  const out = Float64Array.from(z), seen = new Uint8Array(n * n);
  const heap = new Int32Array(n * n + 1); let size = 0;
  const push = i => {
    let k = size++;
    while (k > 0) { const p = (k - 1) >> 1; if (out[heap[p]] <= out[i]) break; heap[k] = heap[p]; k = p; }
    heap[k] = i;
  };
  const pop = () => {
    const top = heap[0], last = heap[--size]; let k = 0;
    for (;;) {
      let c = 2 * k + 1; if (c >= size) break;
      if (c + 1 < size && out[heap[c + 1]] < out[heap[c]]) c++;
      if (out[heap[c]] >= out[last]) break;
      heap[k] = heap[c]; k = c;
    }
    heap[k] = last; return top;
  };
  for (let i = 0; i < n; i++) for (const j of [i, (n - 1) * n + i, i * n, i * n + n - 1]) if (!seen[j]) { seen[j] = 1; push(j); }
  while (size) {
    const i = pop(), x = i % n, y = (i / n) | 0;
    for (let k = 0; k < 8; k++) {
      const X = x + DX[k], Y = y + DY[k];
      if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
      const j = Y * n + X; if (seen[j]) continue;
      seen[j] = 1; if (out[j] <= out[i]) out[j] = out[i] + 1e-4; push(j);
    }
  }
  return out;
}

// Upslope area per unit contour width (m), multiple flow direction (Freeman 1991, p = 1.1).
export function specificArea(z, n, cell) {
  const f = fillPits(z, n), order = new Uint32Array(n * n);
  for (let i = 0; i < order.length; i++) order[i] = i;
  order.sort((a, b) => f[b] - f[a]);
  const area = new Float32Array(n * n).fill(cell * cell), w = new Float64Array(8);
  for (const i of order) {
    const x = i % n, y = (i / n) | 0; let sum = 0;
    for (let k = 0; k < 8; k++) {
      w[k] = 0; const X = x + DX[k], Y = y + DY[k];
      if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
      const g = (f[i] - f[Y * n + X]) / (k & 1 ? Math.SQRT2 : 1);
      if (g > 0) sum += w[k] = Math.pow(g / cell, 1.1);
    }
    if (sum) for (let k = 0; k < 8; k++) if (w[k]) area[(y + DY[k]) * n + x + DX[k]] += area[i] * w[k] / sum;
  }
  for (let i = 0; i < area.length; i++) area[i] /= cell;
  return area;
}

// Steepest-descent neighbour of every cell on the filled surface; -1 where water leaves the grid.
export function flowTo(z, n) {
  const f = fillPits(z, n), to = new Int32Array(n * n).fill(-1);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x; let best = 0;
    for (let k = 0; k < 8; k++) {
      const X = x + DX[k], Y = y + DY[k];
      if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
      const g = (f[i] - f[Y * n + X]) / (k & 1 ? Math.SQRT2 : 1);
      if (g > best) { best = g; to[i] = Y * n + X; }
    }
  }
  return to;
}

export const DEPOSIT_ANGLE = 17.8, RUNOUT_RATIO = 0.6;

// Path of a slide from `start`. Follows steepest descent until the ground is gentler than 17.8 degrees
// (measured over ~25 m), then runs on for 0.6 x the height already lost. Lorente et al. (2003).
export function runout(start, z, to, n, cell) {
  const path = [start], win = Math.max(2, Math.round(25 / cell)), limit = Math.tan(DEPOSIT_ANGLE * Math.PI / 180);
  const step = (a, b) => (a % n !== b % n && ((a / n) | 0) !== ((b / n) | 0) ? Math.SQRT2 : 1) * cell;
  let i = start, budget = -1;
  for (let guard = 0; guard < 4 * n; guard++) {
    if (budget < 0) {
      let j = i, d = 0;
      for (let k = 0; k < win && to[j] >= 0; k++) { d += step(j, to[j]); j = to[j]; }
      if (!d) break;
      if ((z[i] - z[j]) / d < limit) budget = RUNOUT_RATIO * Math.max(0, z[start] - z[i]);
    }
    const j = to[i]; if (j < 0) break;
    if (budget >= 0) { budget -= step(i, j); if (budget < 0) break; }
    path.push(j); i = j;
  }
  return path;
}
