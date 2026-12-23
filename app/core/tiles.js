// Web-Mercator helpers and elevation tiles (Terrain Tiles on AWS, "terrarium" encoding).
export const R = 6378137, WORLD = 2 * Math.PI * R;
export const mx = lon => lon * Math.PI / 180 * R;
export const my = lat => R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
export const lonOf = x => x / R * 180 / Math.PI;
export const latOf = y => (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * 180 / Math.PI;
export const tileUrl = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

// Square grid of n x n cells of `cell` metres centred on a point. Row 0 is north.
export function gridFor(lon, lat, n, cell) {
  const k = Math.cos(lat * Math.PI / 180), step = cell / k, half = n * step / 2, x = mx(lon), y = my(lat);
  return { lon, lat, n, cell, k, step, x0: x - half, y1: y + half, bbox: [x - half, y - half, x + half, y + half] };
}
export const cellAt = (g, lon, lat) => [Math.floor((mx(lon) - g.x0) / g.step), Math.floor((g.y1 - my(lat)) / g.step)];
export const lonLat = (g, cx, cy) => [lonOf(g.x0 + cx * g.step), latOf(g.y1 - cy * g.step)];

export function tilesFor([x0, y0, x1, y1], z) {
  const s = WORLD / 2 ** z, a = Math.floor((x0 + WORLD / 2) / s), b = Math.floor((x1 + WORLD / 2) / s), c = Math.floor((WORLD / 2 - y1) / s), d = Math.floor((WORLD / 2 - y0) / s), out = [];
  for (let ty = c; ty <= d; ty++) for (let tx = a; tx <= b; tx++) out.push([z, tx, ty]);
  return out;
}

// `get(z,x,y)` resolves to 256x256 RGBA bytes. Returns bilinear elevations at the centre of each grid cell.
export async function elevations(bbox, w, h, z, get) {
  const list = tilesFor(bbox, z), xs = list.map(t => t[1]), ys = list.map(t => t[2]);
  const tx0 = Math.min(...xs), ty0 = Math.min(...ys), W = (Math.max(...xs) - tx0 + 1) * 256, H = (Math.max(...ys) - ty0 + 1) * 256, m = new Float32Array(W * H);
  await Promise.all(list.map(async t => {
    const d = await get(...t), ox = (t[1] - tx0) * 256, oy = (t[2] - ty0) * 256;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; m[(oy + y) * W + ox + x] = d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768; }
  }));
  const px = WORLD / 2 ** z / 256, ax = bbox[0] + WORLD / 2 - tx0 * 256 * px, ay = WORLD / 2 - bbox[3] - ty0 * 256 * px;
  const out = new Float32Array(w * h), sx = (bbox[2] - bbox[0]) / w, sy = (bbox[3] - bbox[1]) / h;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const fx = Math.min(W - 1.001, Math.max(0, (ax + (i + .5) * sx) / px - .5)), fy = Math.min(H - 1.001, Math.max(0, (ay + (j + .5) * sy) / px - .5));
    const x = fx | 0, y = fy | 0, u = fx - x, v = fy - y, o = y * W + x;
    out[j * w + i] = (m[o] * (1 - u) + m[o + 1] * u) * (1 - v) + (m[o + W] * (1 - u) + m[o + W + 1] * u) * v;
  }
  return out;
}
