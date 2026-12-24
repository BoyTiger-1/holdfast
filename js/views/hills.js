// The trailhead: pick a square kilometre, or pick up a hill you already have.
import { h, toast, area, download } from '../util.js'; import { allHills, dropHill, putHill, SAMPLES, live, optOf, loadSample, backup, restore } from '../store.js'; import { mapView } from '../parkmap.js'; import { io } from './open.js'; import { foot } from './home.js'; import { nextStep, seasonOf } from '../../core/seasons.js';
export const title = 'All hills';
export default async function (root, { query }) {
  document.body.className = 'on-hills'; const el = h('div', { className: 'pickmap' }), msg = h('p', { className: 'pick-msg', role: 'status', text: 'Search, or tap a slope on the map. Holdfast draws the square kilometre around it.' }), dig = h('button', { className: 'btn wide', type: 'button', text: 'Open this hill', disabled: true });
  const input = h('input', { id: 'place', name: 'q', autocomplete: 'off', placeholder: 'Town, address, or 45.535, -122.74', value: query.get('q') || '' }), list = h('ul', { className: 'hits' }), folds = h('ul', { className: 'folds' }), head = h('h2');
  const form = h('form', { className: 'find', onsubmit: e => { e.preventDefault(); search(input.value.trim()); } }, h('label', { htmlFor: 'place', text: 'Where is your slope?' }), h('div', {}, input, h('button', { className: 'btn', type: 'submit', text: 'Search' })));
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const n = await restore(await f.text()); toast(`${n} ${n === 1 ? 'hill' : 'hills'} restored.`); shelf(); } catch (x) { toast(x.message); } } });
  root.append(h('section', { className: 'trailhead' }, el, h('div', { className: 'sheet kiosk' }, h('h1', { text: 'Find your hill' }), form, list, msg, dig, h('p', { className: 'small', text: 'Loads ground height, tree cover, houses, roads and 30 years of rain, all open data. Nothing you do is uploaded.' }))),
    h('section', { className: 'after shelf' }, h('div', { className: 'shelf-top' }, head, h('div', { className: 'acts' }, h('button', { className: 'link', type: 'button', text: 'Save a backup file', onclick: async () => { const n = (await allHills()).length; if (!n) return toast('Nothing to back up yet. Open a hill first.'); download('holdfast-hills.json', await backup(), 'application/json'); toast('Saved holdfast-hills.json. Keep it somewhere safe.'); } }), h('button', { className: 'link', type: 'button', text: 'Restore from a file', onclick: () => file.click() }), file)), folds, foot()));
  const maps = []; let gone = false, map = null;
  async function shelf() {
    maps.splice(0).forEach(m => m.dispose()); const mine = await allHills(), have = new Set(mine.map(r => r.id)), recs = [...mine]; for (const s of SAMPLES) if (!have.has(s.id)) recs.push(await loadSample(s.id)); if (gone) return;
    head.textContent = mine.length ? 'Your hills' : 'Or start with one of these';
    folds.replaceChildren(...recs.map(r => { const pic = h('div', { className: 'fold-map' }), L = live(r), any = L.hill.cut.some(Boolean), opt = optOf(r.opt), risk = any ? L.hill.risk(L.hill.worstYear(opt), opt, r.opt.rain) : null, eg = SAMPLES.find(q => q.id === r.id);
      setTimeout(() => { if (pic.isConnected) { const m = mapView(pic, L, { label: 'Map of ' + r.name, season: seasonOf(new Date(r.updated || Date.UTC(2026, 6, 1)), r.lat), fine: false }); m.draw({ risk, route: r.walk?.stops, keep: new Set((r.keep?.tags || []).flatMap(t => t.cells)) }); maps.push(m); } });
      return h('li', {}, h('a', { className: 'fold', href: '#/hill/' + r.id }, pic, h('span', { className: 'fold-name', text: r.name }), h('span', { className: 'fold-line', text: r.updated ? `Next: ${nextStep(r).title.toLowerCase()}${any ? `. ${area(L.hill.cutArea())} marked.` : '.'}` : eg?.line })), r.updated ? h('button', { className: 'link', type: 'button', text: eg ? 'Reset' : 'Delete', 'aria-label': `${eg ? 'Reset' : 'Delete'} ${r.name}`, onclick: async () => { await dropHill(r.id); shelf(); toast(`${r.name} ${eg ? 'reset' : 'deleted'}.`, 'Undo', async () => { await putHill(r); shelf(); }); } }) : null); }));
  }
  const ready = shelf();
  const Lf = await import('../../vendor/leaflet/leaflet.js'); if (!el.isConnected) return;
  map = Lf.map(el, { zoomControl: false, scrollWheelZoom: false }).setView([46.5, -121.5], 6); Lf.control.zoom({ position: 'bottomright' }).addTo(map); let mark = null, at = null, name = '';
  const osm = Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }), topo = Lf.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }), photo = Lf.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' });
  osm.addTo(map); Lf.control.layers({ 'Street map': osm, 'US contours': topo, 'US aerial photo': photo }, null, { position: 'bottomright' }).addTo(map);
  const box = (la, lo) => { const d = 500 / 111320, e = d / Math.cos(la * Math.PI / 180); return [[la - d, lo - e], [la + d, lo + e]]; };
  const choose = (la, lo, n) => { if (Math.abs(la) > 75) return; at = [la, lo]; name = n || ''; if (mark) mark.setBounds(box(la, lo)); else mark = Lf.rectangle(box(la, lo), { color: '#c02c56', weight: 4, fillOpacity: .14 }).addTo(map); if (map.getZoom() < 13) map.setView([la, lo], 14); dig.disabled = false; msg.textContent = 'This square kilometre. Tap somewhere else to move it.'; };
  map.on('click', e => choose(e.latlng.lat, e.latlng.wrap().lng));
  dig.onclick = () => { location.hash = `#/open?${new URLSearchParams({ at: at.map(v => v.toFixed(5)).join(','), n: name || `Hill at ${at.map(v => v.toFixed(3)).join(', ')}` })}`; };
  async function search(q) {
    list.replaceChildren(); if (!q) return; const m = q.match(/^\s*(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)\s*$/); if (m && Math.abs(+m[1]) <= 75 && Math.abs(+m[2]) <= 180) { map.setView([+m[1], +m[2]], 14); return choose(+m[1], +m[2]); }
    msg.textContent = 'Searching'; try { const r = await io.json(`https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`); if (!r.length) { msg.textContent = 'No place found by that name. Try a town, or tap the map.'; return; }
      const goTo = x => { map.setView([+x.lat, +x.lon], 14); choose(+x.lat, +x.lon, x.display_name.split(',').slice(0, 2).join(',')); msg.textContent = 'Now tap the slope you care about, or open this square.'; }; goTo(r[0]); if (r.length > 1) list.append(...r.map(x => h('li', {}, h('button', { className: 'link', type: 'button', text: x.display_name, onclick: () => goTo(x) }))));
    } catch { msg.textContent = 'Place search is not answering. Tap the map or type coordinates instead.'; }
  }
  if (input.value) search(input.value.trim());
  await ready; return () => { gone = true; map.remove(); maps.forEach(m => m.dispose()); };
}
