import fs from 'node:fs'; import { PNG } from 'pngjs'; import { tileUrl } from '../app/core/tiles.js';
const dir = new URL('./raw/tiles/', import.meta.url); fs.mkdirSync(dir, { recursive: true });
let busy = 0; const wait = [];
export async function getTile(z, x, y) {
  const f = new URL(`${z}_${x}_${y}.png`, dir);
  if (!fs.existsSync(f)) {
    if (busy >= 6) await new Promise(r => wait.push(r)); busy++;
    try { const r = await fetch(tileUrl(z, x, y)); if (!r.ok) throw new Error('tile ' + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); } finally { busy--; wait.shift()?.(); }
  }
  return PNG.sync.read(fs.readFileSync(f)).data;
}
