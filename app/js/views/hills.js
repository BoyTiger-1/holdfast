import { h, toast, area } from '../util.js'; import { allHills, dropHill, SAMPLES, live, optOf, loadSample } from '../store.js'; import { mapView } from '../map.js'; import { io } from './open.js'; import { foot } from './home.js';
export const title = 'Your hills';
export default async function (root, { query }) {
  document.body.className = 'on-hills'; const el = h('div', { className: 'pickmap' }), msg = h('p', { className: 'pick-msg', role: 'status', text: 'Click a slope on the map. Holdfast loads the square kilometre around it.' }), dig = h('button', { className: 'btn', type: 'button', text: 'Open this hill', disabled: true });
  const input = h('input', { id: 'place', name: 'q', autocomplete: 'off', placeholder: 'Town, address, or 45.535, -122.74', value: query.get('q') || '' }), list = h('ul', { className: 'hits' });
  const form = h('form', { className: 'find', onsubmit: e => { e.preventDefault(); search(input.value.trim()); } }, h('label', { htmlFor: 'place', text: 'Find a place' }), h('div', {}, input, h('button', { className: 'btn', type: 'submit', text: 'Search' })));
  const saved = h('ul', { className: 'cards' });
  root.append(h('section', { className: 'choose' }, el, h('div', { className: 'choose-side' }, h('h1', { text: 'Pick a hillside' }), form, list, msg, dig, h('div', { className: 'gets' }, h('h2', { text: 'What gets loaded' }), h('ul', {}, ...['Height of the ground, every 5 metres', 'Tree cover', 'Houses and roads', 'Thirty years of daily rain'].map(x => h('li', { text: x }))), h('p', { text: 'All from open data. The hill and your cuts stay in this browser.' })))), h('section', { className: 'shelf under' }, h('h2', { className: 'shelf-h' }), saved, foot()));
  const Lf = await import('../../vendor/leaflet/leaflet.js'); if (!el.isConnected) return;
  const map = Lf.map(el, { zoomControl: true, scrollWheelZoom: true }).setView([46.5, -121.5], 6); let mark = null, at = null, name = '';
  const osm = Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map), topo = Lf.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' }), photo = Lf.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'USGS The National Map' });
  Lf.control.layers({ 'Street map': osm, 'US contours': topo, 'US aerial photo': photo }).addTo(map);
  const box = (la, lo) => { const d = 500 / 111320, e = d / Math.cos(la * Math.PI / 180); return [[la - d, lo - e], [la + d, lo + e]]; };
  const choose = (la, lo, n) => { if (Math.abs(la) > 75) return; at = [la, lo]; name = n || ''; if (mark) mark.setBounds(box(la, lo)); else mark = Lf.rectangle(box(la, lo), { color: '#e23a20', weight: 3, fillOpacity: .12 }).addTo(map); if (map.getZoom() < 13) map.setView([la, lo], 14); dig.disabled = false; msg.textContent = 'This square kilometre. Click elsewhere to move it.'; };
  map.on('click', e => choose(e.latlng.lat, e.latlng.wrap().lng));
  dig.onclick = () => { location.hash = `#/open?${new URLSearchParams({ at: at.map(v => v.toFixed(5)).join(','), n: name || `Hill at ${at.map(v => v.toFixed(3)).join(', ')}` })}`; };
  async function search(q) {
    list.replaceChildren(); if (!q) return; const m = q.match(/^\s*(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)\s*$/); if (m && Math.abs(+m[1]) <= 75 && Math.abs(+m[2]) <= 180) { map.setView([+m[1], +m[2]], 14); return choose(+m[1], +m[2]); }
    msg.textContent = 'Searching'; try { const r = await io.json(`https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`); if (!r.length) { msg.textContent = 'No place found by that name. Try a town, or click the map.'; return; }
      msg.textContent = 'Now click the slope you care about.'; const goTo = x => { map.setView([+x.lat, +x.lon], 14); choose(+x.lat, +x.lon, x.display_name.split(',').slice(0, 2).join(',')); msg.textContent = 'Now click the slope you care about, or open this one.'; }; goTo(r[0]); if (r.length > 1) list.append(...r.map(x => h('li', {}, h('button', { className: 'link', type: 'button', text: x.display_name, onclick: () => goTo(x) }))));
    } catch { msg.textContent = 'Place search is not answering. Click the map or type coordinates instead.'; }
  }
  if (input.value) search(input.value.trim());
  const maps = [];
  async function shelf() {
    maps.splice(0).forEach(m => m.dispose()); const mine = await allHills(), have = new Set(mine.map(r => r.id)); const recs = [...mine]; for (const s of SAMPLES) if (!have.has(s.id)) recs.push(await loadSample(s.id)); if (!saved.isConnected) return;
    root.querySelector('.shelf-h').textContent = mine.length ? 'Saved in this browser' : 'No saved hills yet. Start with an example.';
    saved.replaceChildren(...recs.map(r => { const pic = h('div', { className: 'pic' }), L = live(r), opt = optOf(r.opt), any = L.hill.cut.some(Boolean), y = any ? L.hill.worstYear(opt) : -1, p = L.hill.risk(y, opt, r.opt.rain), s = L.hill.summary(p).likely;
      setTimeout(() => { if (pic.isConnected) { const m = mapView(pic, L, { label: 'Map of ' + r.name }); m.draw({ risk: p }); maps.push(m); } });
      return h('li', {}, h('a', { href: '#/hill/' + r.id }, pic, h('strong', { text: r.name })), h('p', { text: any ? `${area(s)} likely to slide in the weakest year` : SAMPLES.find(q => q.id === r.id)?.line || 'No cut drawn yet' }), r.updated ? h('button', { className: 'link', type: 'button', text: SAMPLES.some(q => q.id === r.id) ? 'Reset' : 'Delete', 'aria-label': 'Delete ' + r.name, onclick: async () => { if (confirm(`Remove your saved copy of ${r.name}?`)) { await dropHill(r.id); toast('Removed.'); shelf(); } } }) : null); }));
  }
  await shelf(); return () => { map.remove(); maps.forEach(m => m.dispose()); };
}
