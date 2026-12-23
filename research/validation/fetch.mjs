// Study areas: ODF field-surveyed slides of the 1996 storms, elevation from USGS 3DEP at 5 m.
import fs from 'node:fs';
const raw = new URL('../raw/', import.meta.url);
const feats = JSON.parse(fs.readFileSync(new URL('odf.json', raw))).features.filter(f => /detailed field studies/.test(f.attributes.LOC_METHOD) && f.attributes.YEAR >= 1996);
const areas = { mapleton: [-123.80, 44.02, .12], elkscotts: [-123.9, 43.58, .13], vida: [-122.43, 44.2, .13], tillamook: [-123.6, 45.65, .12] };
const R = 6378137, X = l => l * Math.PI / 180 * R, Y = l => R * Math.log(Math.tan(Math.PI / 4 + l * Math.PI / 360));
const out = {};
for (const [name, [lo, la, r]] of Object.entries(areas)) {
  const pts = feats.filter(f => Math.abs(f.geometry.x - lo) < r && Math.abs(f.geometry.y - la) < r);
  const xs = pts.map(p => X(p.geometry.x)), ys = pts.map(p => Y(p.geometry.y)), k = Math.cos(la * Math.PI / 180);
  const pad = 700 / k, bb = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
  console.log(name, pts.length, 'road', pts.filter(p => /Road/.test(p.attributes.CONTR_FACT || '')).length, 'km', ((bb[2] - bb[0]) * k / 1000).toFixed(1), ((bb[3] - bb[1]) * k / 1000).toFixed(1));
  out[name] = { k, bb, pts: pts.map(p => ({ x: X(p.geometry.x), y: Y(p.geometry.y), lon: p.geometry.x, lat: p.geometry.y, road: /Road/.test(p.attributes.CONTR_FACT || ''), pre: /re-existing/.test(p.attributes.CONTR_FACT || ''), slope: p.attributes.SLOPE, name: p.attributes.SLIDE_NAME })) };
}
fs.writeFileSync(new URL('areas.json', raw), JSON.stringify(out));
