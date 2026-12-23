// Everything we need to know about a place, from open services that need no key.
import { gridFor, elevations, tilesFor, WORLD, lonOf, latOf, mx, my } from './tiles.js';
import { TCC } from './canopy-legend.js';
import { N, CELL } from './hill.js';

export const inUS = (lon, lat) => lon > -125 && lon < -66.5 && lat > 24.4 && lat < 49.4;
const legend = new Map(TCC.map((h, i) => [parseInt(h, 16), i / 100]));
const nearest = (r, g, b) => { let best = 0, d = 1e9; TCC.forEach((h, i) => { const v = parseInt(h, 16), e = Math.abs((v >> 16) - r) + Math.abs((v >> 8 & 255) - g) + Math.abs((v & 255) - b); if (e < d) { d = e; best = i / 100; } }); return best; };

export function canopyUrl(g, us = inUS(g.lon, g.lat)) {
  const b = g.bbox.map(v => v.toFixed(2)).join(',');
  return us
    ? `https://www.mrlc.gov/geoserver/mrlc_display/wms?service=WMS&version=1.1.1&request=GetMap&layers=nlcd_tcc_conus_2021_v2021-4&styles=&srs=EPSG:3857&bbox=${b}&width=${g.n}&height=${g.n}&format=image/png`
    : `https://ic.imagery1.arcgis.com/arcgis/rest/services/Sentinel2_10m_LandCover/ImageServer/exportImage?bbox=${b}&bboxSR=3857&imageSR=3857&size=${g.n},${g.n}&format=png&f=image`;
}
export function canopyFrom(rgba, g, us = inUS(g.lon, g.lat)) {
  const out = new Float32Array(g.n * g.n);
  for (let i = 0; i < out.length; i++) {
    const r = rgba[4 * i], gr = rgba[4 * i + 1], b = rgba[4 * i + 2], a = rgba[4 * i + 3];
    if (us) out[i] = a < 128 || (r > 250 && gr > 250 && b > 250) ? 0 : legend.get(r << 16 | gr << 8 | b) ?? nearest(r, gr, b);
    else out[i] = r === 53 && gr === 130 && b === 33 ? 0.85 : 0;      // land cover class "Trees"; the map has no percentage
  }
  return out;
}
export const photoSource = g => inUS(g.lon, g.lat)
  ? { z: 16, url: (z, x, y) => `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}`, credit: 'USGS The National Map' }
  : { z: 14, url: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`, credit: 'Sentinel-2 cloudless 2016 by EOX (modified Copernicus data), CC BY 4.0' };
// Where each photo tile lands on a size x size square covering the grid.
export function photoTiles(g, size) {
  const s = photoSource(g), w = WORLD / 2 ** s.z, px = size / (g.bbox[2] - g.bbox[0]);
  return tilesFor(g.bbox, s.z).map(([z, x, y]) => ({ url: s.url(z, x, y), x: (x * w - WORLD / 2 - g.bbox[0]) * px, y: (g.bbox[3] - (WORLD / 2 - y * w)) * px, w: w * px }));
}

export function overpassQuery(g) {
  const b = [latOf(g.bbox[1]), lonOf(g.bbox[0]), latOf(g.bbox[3]), lonOf(g.bbox[2])].map(v => v.toFixed(5)).join(',');
  return `[out:json][timeout:20];(way["building"](${b});way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service)$"](${b});way["railway"="rail"](${b}););out geom;`;
}
export function readOsm(json, g) {
  const out = { buildings: [], roads: [] };
  for (const e of json.elements || []) if (e.geometry) {
    const line = e.geometry.map(p => [+((mx(p.lon) - g.x0) / g.step).toFixed(2), +((g.y1 - my(p.lat)) / g.step).toFixed(2)]);
    if (e.tags?.building) out.buildings.push(line); else out.roads.push({ line, name: e.tags?.name || '', rail: !!e.tags?.railway });
  }
  return out;
}

// Public Overpass servers, tried in order. The main one is often full for a second or two, so it gets a second try.
export const OVERPASS = [['https://overpass-api.de/api/interpreter', 0], ['https://overpass-api.de/api/interpreter', 1500], ['https://overpass.kumi.systems/api/interpreter', 0], ['https://overpass.private.coffee/api/interpreter', 0]];
export async function loadOsm(g, io) {
  let err; for (const [url, wait] of OVERPASS) try {
    if (wait) await new Promise(r => setTimeout(r, wait));
    const j = await io.json(url, 'data=' + encodeURIComponent(overpassQuery(g))); if (!Array.isArray(j.elements) || /error/i.test(j.remark || '')) throw new Error('Overpass: ' + (j.remark || 'no data')); return readOsm(j, g);
  } catch (e) { err = e; } throw err;
}
// Tree cover: the US percent map first, the world land cover map if that is down or outside the US.
export async function loadCanopy(g, io) {
  if (inUS(g.lon, g.lat)) try { return { canopy: canopyFrom(await io.rgba(canopyUrl(g)), g), trees: 'nlcd' }; } catch { /* fall through to the world map */ }
  return { canopy: canopyFrom(await io.rgba(canopyUrl(g, false)), g, false), trees: 'landcover' };
}

// io: { rgba(url) -> bytes, json(url, body) } so the same code runs in the browser and in the data scripts.
export async function loadPlace(lon, lat, io, progress = () => {}) {
  const g = gridFor(lon, lat, N, CELL), notes = [];
  progress('ground'); const z = await elevations(g.bbox, N, N, 14, (tz, x, y) => io.rgba(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${tz}/${x}/${y}.png`));
  let lo = 1e9, hi = -1e9; for (const v of z) { if (v < lo) lo = v; if (v > hi) hi = v; }
  if (hi - lo < 12) throw new Error('This spot is almost flat. Shallow landslides need a slope: try the nearest hillside.');
  progress('trees, houses and roads');
  const [t, osm] = await Promise.all([loadCanopy(g, io).catch(() => { notes.push('No tree cover map answered, so the whole hill is drawn as forest.'); return { canopy: new Float32Array(N * N).fill(0.8), trees: 'none' }; }), loadOsm(g, io).catch(() => null)]);
  return { g, z, ...t, osm, notes };
}
