import { h, area, pct, rainText, lengthText, units, toast, download, plural } from '../util.js';
import { openRecord, live, optOf, saveLive, isSample, dropHill, shareLink } from '../store.js';
import { HillScene, webgl } from '../scene.js'; import { mapView } from '../map.js'; import { timeline } from '../timeline.js'; import { SPECIES, STANDS, cutStrength } from '../../core/roots.js';
import { rainAt, gumbel } from '../../core/rain.js'; import { photoTiles, photoSource } from '../../core/place.js'; import { geoToMask } from '../codec.js'; import { worstDisc } from '../presets.js'; import { houseCells } from '../scene.js';
export const title = 'Your hill';

export default async function (root, { args: [id] }) {
  const rec = await openRecord(id); if (!rec) throw new Error('That hill is not saved in this browser.');
  const L = live(rec), { hill } = L, o = rec.opt, n2 = hill.n ** 2, buf = new Float32Array(n2); document.body.className = 'on-tool dark';
  let t = -1, layer = 'risk', photo = null, showReach = false, dead = false, saveT = 0; const past = []; let fresh = false;
  const stage = h('div', { className: 'stage', tabIndex: 0, 'aria-label': 'The hill. Arrow keys move the brush, space cuts, B puts trees back.' });
  const answer = h('p', { className: 'answer' }), detail = h('p', { className: 'detail' }), below = h('p', { className: 'below' }), yearEl = h('p', { className: 'year' });
  const tl = timeline({ onyear: y => { t = y; paint(); } });
  const seg = (name, items, value, on) => h('fieldset', { className: 'seg' }, h('legend', { text: name }), h('div', {}, ...items.map(([v, l, title]) => h('label', { title }, h('input', { type: 'radio', name, value: v, checked: v === value, onchange: () => on(v) }), h('span', { text: l })))));
  const tools = seg('Tool', [['look', 'Turn the hill'], ['cut', 'Cut trees'], ['plant', 'Put trees back']], 'look', v => setTool(v));
  const brush = h('input', { type: 'range', min: 10, max: 120, step: 5, value: 40, 'aria-label': 'Brush size', oninput: e => { if (scene) scene.brush = +e.target.value; bl.textContent = lengthText(e.target.value * 2); } }), bl = h('output', { text: lengthText(80) }), brushRow = h('label', { className: 'brush', hidden: true }, 'Brush', brush, bl);
  const undoB = h('button', { className: 'link', type: 'button', text: 'Undo', disabled: true, onclick: () => { const m = past.pop(); if (m) { hill.cut = m; edited(true); } undoB.disabled = !past.length; } });
  const file = h('input', { type: 'file', accept: '.geojson,.json,application/geo+json', hidden: true, onchange: async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { if (f.size > 5e6) throw new Error('That file is over 5 MB. Export just the boundary.'); const m = geoToMask(JSON.parse(await f.text()), L.g); if (!m.some((v, i) => v && hill.inside(i))) throw new Error('That boundary is not on this hill.'); snap(); hill.cut = m; edited(true); toast('Boundary loaded as the cut.'); } catch (x) { toast(x instanceof SyntaxError ? 'That file is not valid GeoJSON.' : x.message); } } });
  const name = h('input', { className: 'hill-name', value: rec.name, 'aria-label': 'Name of this hill', maxLength: 80, onchange: () => { rec.name = name.value.trim() || 'Unnamed hill'; name.value = rec.name; save(); } });
  const pick = (label, list, val, on) => h('label', { className: 'field' }, h('span', { text: label }), h('select', { onchange: e => on(e.target.value) }, ...list.map(s => h('option', { value: s.id, text: s.name, selected: s.id === val }))));
  const rainIn = h('input', { type: 'range', min: 20, max: 250, step: 5, value: o.rain, 'aria-label': 'Rain in a day' }), rainOut = h('output'), rainNote = h('small');
  rainIn.oninput = () => { o.rain = +rainIn.value; rainWords(); refresh(); };
  const replant = h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: o.replant, onchange: e => { o.replant = e.target.checked; refresh(); } }), 'Replant the next year');
  const chk = (label, on, hint) => h('label', { className: 'check', title: hint }, h('input', { type: 'checkbox', onchange: e => on(e.target.checked) }), label);
  const actions = h('div', { className: 'acts' }, h('a', { className: 'btn light', href: `#/hill/${id}/plan`, text: 'Which trees should stay?' }));
  const quick = h('div', { className: 'quick' }, h('p', { text: 'Pick up the cutting tool and paint, or start with a ready-made cut.' }), h('button', { className: 'btn light', type: 'button', text: 'Cut the riskiest clearing', onclick: () => { snap(); hill.cut = worstDisc(L); edited(true); scene?.faceCut(); } }), h('button', { className: 'btn quiet', type: 'button', text: 'Load a boundary file', onclick: () => file.click() }));
  root.append(h('div', { className: 'tool' }, h('div', { className: 'world' }, stage, h('div', { className: 'bar' }, tools, brushRow, undoB), h('div', { className: 'ground-strip' }, yearEl, tl.el)),
    h('aside', { className: 'panel', 'aria-label': 'Result and settings' }, name, h('div', { 'aria-live': 'polite' }, answer, detail, below), quick, actions,
      h('div', { className: 'fields' }, pick('Kind of tree', SPECIES, o.species, v => { o.species = v; refresh(); }), pick('Age of the forest', STANDS, o.stand, v => { o.stand = v; refresh(); }), replant,
        h('label', { className: 'field' }, h('span', {}, 'Rain in one day ', rainOut), rainIn, rainNote)),
      h('div', { className: 'fields' }, chk('Show where slides would run', v => { showReach = v; paint(); }), chk('Hide the trees', v => scene?.showTrees(!v)), chk('Aerial photo', async v => { if (v && !photo) { try { photo = await loadPhoto(L); } catch { toast('The photo did not load.'); } } layer = v ? 'photo' : 'risk'; paint(); }), rec.slides?.length ? chk('Pin the 1996 slides', v => { if (scene?.pins) { scene.pins.visible = v; scene.dirty = true; } }) : null),
      h('div', { className: 'more' }, h('button', { className: 'link', type: 'button', text: 'Copy link', onclick: async () => { const u = shareLink(L); try { await navigator.clipboard.writeText(u); toast('Link copied. It carries the place, the cut and your settings.'); } catch { prompt('Copy this link', u); } } }), h('button', { className: 'link', type: 'button', text: 'Load a boundary', onclick: () => file.click() }), h('button', { className: 'link', type: 'button', text: 'Clear the cut', onclick: () => { snap(); hill.cut = new Uint8Array(n2); edited(true); } }), isSample(id) ? h('button', { className: 'link', type: 'button', text: 'Reset example', onclick: async () => { clearTimeout(saveT); saveT = -1; await dropHill(id); location.reload(); } }) : h('button', { className: 'link', type: 'button', text: 'Delete hill', onclick: async () => { if (confirm(`Delete ${rec.name} from this browser?`)) { clearTimeout(saveT); saveT = -1; await dropHill(id); location.hash = '#/hills'; } } })),
      ...(rec.notes || []).map(x => h('p', { className: 'note', text: x })), h('p', { className: 'note', text: `Ground: Terrain Tiles on AWS. Trees: ${credit(L)}. Houses and roads: © OpenStreetMap contributors.` }), file)));

  let scene = null, flat = null;
  if (webgl()) { scene = new HillScene(stage, hill, { osm: rec.osm, slides: rec.slides, deep: 700, label: `3D view of ${rec.name}`, view: innerWidth < 820 ? { dist: 1.9, lift: .5, aim: .1, turn: .25 } : { dist: 1.75, lift: .42, aim: .1, turn: .3, shift: [0, -.03] } }); scene.onstart = snap; scene.onpaint = done => edited(done); stage.scene = scene; }
  else { flat = mapView(stage, L); toast('3D is off in this browser, so you get the map from above.'); }
  const houses = scene ? scene.houses : (rec.osm?.buildings || []).map(r => ({ cells: houseCells(r, hill.n).map(([x, y]) => y * hill.n + x) }));
  function setTool(v) { if (scene) scene.setTool(v); brushRow.hidden = v === 'look'; tools.querySelectorAll('input').forEach(i => { i.checked = i.value === v; }); }
  function snap() { past.push(hill.cut.slice()); if (past.length > 30) past.shift(); undoB.disabled = false; }
  const save = () => { if (saveT === -1) return; clearTimeout(saveT); saveT = setTimeout(() => saveLive(L).catch(() => toast('This browser would not save the hill. Copy the link instead.')), 500); };
  function rainWords() { rainOut.textContent = rainText(o.rain); const G = L.rain; rainNote.textContent = !G ? '' : (() => { const p = G.period(o.rain); return p < 1.3 ? 'Happens here every year.' : p > 200 ? 'More than any day in 30 years of records here.' : `About a 1-in-${p < 10 ? p.toFixed(p < 3 ? 1 : 0) : Math.round(p / 5) * 5}-year day here, from 1991 to 2020 weather records.`; })(); }
  function edited(done) { hill.changed(); const any = hill.cut.some(Boolean); if (t < 0 && any) { t = 0; fresh = true; } if (!any) t = -1; if (!done) return paint(); refresh(); if (fresh && any) { fresh = false; tl.set(0, true); tl.play(hill.worstYear(optOf(o)), 2600); } }
  function refresh() { const any = t >= 0, opt = optOf(o); if (any) tl.data(hill.timeline(opt, o.rain, 40, 1), hill.summary(hill.risk(-1, opt, o.rain, buf)).likely); tl.el.classList.toggle('off', !any); quick.hidden = any; actions.hidden = !any; paint(); save(); }
  function paint() {
    if (dead) return; const opt = optOf(o), p = hill.risk(t, opt, o.rain, buf), now = hill.summary(p).likely, reach = hill.reach(p), hit = houses.filter(b => b.cells.some(c => reach[c])).length;
    scene ? scene.show({ t, opt, risk: layer === 'photo' && !showReach && t < 0 ? null : p, reach: showReach ? reach : null, photo: layer === 'photo' ? photo : null }) : flat.draw({ risk: p, reach: showReach ? reach : null });
    if (scene) scene.paintHouses(showReach ? scene.hits(reach) : new Set());
    if (t < 0) { yearEl.textContent = 'Before any cut'; answer.textContent = now < 25 ? 'This hill is holding' : `${area(now)} could already slide`; detail.textContent = now < 25 ? `With its trees, no ground here is likely to slide in a day with ${rainText(o.rain)} of rain.` : `Even with every tree standing, in a day with ${rainText(o.rain)} of rain.`; }
    else { const was = hill.summary(hill.risk(-1, opt, o.rain)).likely; yearEl.textContent = `Year ${Math.round(t)}`; answer.textContent = now < 25 ? 'Still holding' : `${area(now)} likely to slide`; detail.textContent = `${Math.round(t) === 0 ? 'Just after the cut' : `${plural(Math.round(t), 'year')} after the cut`}, in a day with ${rainText(o.rain)} of rain. ${was < 25 ? 'None before it' : `${area(was)} before it`}. Cut ground has ${pct(cutStrength(t, opt) / opt.max)} of its root strength.`; }
    below.textContent = !rec.osm ? '' : hit ? `${plural(hit, 'building')} in the way of a likely slide.` : now >= 25 ? 'No mapped building in the way.' : ''; below.classList.toggle('bad', hit > 0);
  }
  let cur = [hill.n / 2 - hill.edge, hill.n / 2 - hill.edge];
  stage.addEventListener('keydown', e => { if (!scene) return; const d = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[e.key]; const act = e.key === ' ' ? 'cut' : e.key.toLowerCase() === 'b' ? 'plant' : null; if (!d && !act) return; e.preventDefault(); if (scene.tool === 'look') setTool('cut'); if (d) cur = cur.map((v, i) => Math.max(0, Math.min(scene.m - 1, v + d[i]))); scene.setRing(cur); if (act) { snap(); setTool(act); scene.setRing(cur); scene.dab(...cur); edited(true); } });
  rainWords(); if (hill.cut.some(Boolean)) t = hill.worstYear(optOf(o)); refresh(); tl.set(Math.max(0, t), true); clearTimeout(saveT);
  if (!L.rain) rainAt(rec.lat, rec.lon).then(m => { if (dead) return; rec.rainYears = m; L.rain = gumbel(m); rainWords(); save(); }).catch(() => { rainNote.textContent = 'Local rain records did not load.'; });
  return () => { dead = true; tl.stop(); if (saveT > 0) { clearTimeout(saveT); saveLive(L).catch(() => {}); } scene?.dispose(); flat?.dispose(); };
}
const credit = L => L.rec.lon > -125 && L.rec.lon < -66.5 && L.rec.lat > 24 && L.rec.lat < 49.4 ? 'USDA Forest Service and MRLC tree canopy cover, 2021' : 'Impact Observatory, Microsoft and Esri land cover, CC BY 4.0';
export async function loadPhoto(L) {
  const m = L.hill.n - 2 * L.hill.edge, S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); let ok = 0;
  await Promise.all(photoTiles(L.g, S).map(t => new Promise(r => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => { ok++; x.drawImage(i, t.x, t.y, t.w + .5, t.w + .5); r(); }; i.onerror = r; i.src = t.url; }))); if (!ok) throw new Error('photo');
  const k = document.createElement('canvas'); k.width = k.height = m; const y = k.getContext('2d'), e = L.hill.edge / L.hill.n * S; y.imageSmoothingQuality = 'high'; y.drawImage(c, e, e, S - 2 * e, S - 2 * e, 0, 0, m, m); toast('Photo: ' + photoSource(L.g).credit); return y.getImageData(0, 0, m, m).data;
}
