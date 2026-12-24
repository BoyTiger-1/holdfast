// Summer, a game: pick the clumps you would keep, then see how the model's pick and two rules of thumb compare.
import { h, pct, rainText, toast, plural, units } from '../util.js'; import { optOf, isSample } from '../store.js'; import { mapView } from '../parkmap.js'; import { planKeep, evenThin, atShare, scoreKeep, groundOf } from '../../core/plan.js'; import { makeTags } from '../../core/tags.js'; import { openHill, insets } from '../field.js'; import { presetCut } from '../presets.js';
export const title = 'Pick your own clumps';
const RULES = [['steep', 'Steepest ground first', (hill, c) => groundOf(hill, [c]).slope], ['wet', 'Wettest ground first', (hill, c) => groundOf(hill, [c]).drain], ['big', 'Biggest clumps first', (hill, c) => c.trees]];
export default async function (root, { args: [id] }) {
  const L = await openHill(id), { rec, hill } = L, opt = optOf(rec.opt), rain = rec.opt.rain; document.body.className = 'on-field'; let example = false;
  for (const t of rec.keep?.tags || []) for (const c of t.cells) hill.cut[c] = 1; hill.changed();
  const marked = () => hill.cut.some((v, i) => v && hill.canopy[i] > .05 && hill.inside(i));
  if (!marked()) { if (!isSample(id)) { root.append(h('section', { className: 'lost' }, h('h1', { text: 'Nothing is marked yet' }), h('p', {}, 'Paint the trees you are thinking of cutting, then come back and pick the ones you would keep.'), h('p', { style: 'margin-top:20px' }, h('a', { className: 'btn', href: `#/hill/${id}/mark`, text: 'Mark the trees' })))); return; } hill.cut = presetCut(L); hill.changed(); example = true; }
  const plan0 = planKeep(hill, opt, rain); if (plan0.steps.length < 2 || plan0.added * hill.cell ** 2 < Math.max(25, .005 * hill.cutArea())) { root.append(h('section', { className: 'lost' }, h('h1', { text: 'This cut barely changes the slope' }), h('p', {}, 'Averaged over 512 plausible soils, it adds under 0.5% of its own area in sliding ground, so there is little to win by choosing trees. Mark a cut on steeper or wetter ground to play.'), h('p', { style: 'margin-top:20px' }, h('a', { className: 'btn', href: `#/hill/${id}/mark`, text: 'Change what is marked' })))); return; }
  const all = hill.cut.slice(), plan = plan0, byId = new Map(plan.clumps.map(c => [c.id, c])), budget = plan.steps[Math.max(1, atShare(plan.steps, .15))].share * plan.trees, mine = new Set(); let shown = false, wet = false;
  const lo = Math.log(40), hi = Math.log(1500), water = Float32Array.from(hill.area, v => Math.max(0, Math.min(1, (Math.log(v) - lo) / (hi - lo))));
  const fmtDrain = v => units.us ? `${Math.round(v * 3.28084 / 10) * 10} ft` : `${Math.round(v / 5) * 5} m`;
  const mapEl = h('div', { className: 'field-map' }), head = h('h1', { className: 'answer', tabIndex: -1 }), sub = h('p', { className: 'detail' }), fill = h('i'), meterText = h('span'), meter = h('div', { className: 'budget', role: 'meter', 'aria-label': 'Trees kept, against the budget', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('div', { className: 'budget-bar', 'aria-hidden': 'true' }, fill), meterText);
  const board = h('div', { className: 'score', hidden: true }), lesson = h('p', { className: 'small' }), reveal = h('button', { className: 'btn wide', type: 'button', text: 'Show the model\u2019s pick', onclick: () => { shown = true; draw(); head.focus(); } });
  const wetBtn = h('button', { className: 'chip', type: 'button', 'aria-pressed': 'false', text: 'Show where water gathers', onclick: () => { wet = !wet; wetBtn.setAttribute('aria-pressed', String(wet)); wetBtn.textContent = wet ? 'Hide the water' : 'Show where water gathers'; draw(); } }), hint = h('p', { className: 'small', hidden: true, text: 'Darker blue is ground that more of the slope drains through. In a storm the soil there fills with water first.' });
  const rules = h('div', { className: 'rules' }, h('p', { className: 'small', text: 'Or try a rule of thumb, using the same budget:' }), ...RULES.map(([k, name, by]) => h('button', { className: 'chip', type: 'button', text: name, onclick: () => { mine.clear(); let used = 0; for (const c of [...plan.clumps].sort((a, b) => by(hill, b) - by(hill, a))) if (used + c.trees <= budget * 1.0001) { mine.add(c.id); used += c.trees; } draw(); toast(`${name}: ${plural(mine.size, 'clump')} picked.`); } })));
  root.append(h('div', { className: 'field' }, mapEl, h('div', { className: 'side' }, h('div', { className: 'sheet' }, h('p', { className: 'kicker', text: 'Your turn' }), h('div', { 'aria-live': 'polite' }, head, sub), meter, reveal, board, lesson, h('div', { className: 'rules' }, wetBtn, hint), rules, example ? h('p', { className: 'small', text: 'This is an example cut 160 metres across. Mark your own trees to change it.' }) : null), h('div', { className: 'sheet tight' }, h('button', { className: 'link', type: 'button', text: 'Start again', onclick: () => { mine.clear(); shown = false; draw(); } }), h('a', { className: 'link', href: `#/hill/${id}/keep`, text: 'Back to the plan' })))));
  const map = mapView(mapEl, L, { frame: 'cut', season: 'summer', pan: true, inset: insets(), label: 'The planned cut from above. Tap a patch of cut trees to keep that clump.' }); let down = null;
  map.canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  map.canvas.addEventListener('click', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const [x, y] = map.cellAt(e.clientX, e.clientY); if (x < 0 || y < 0 || x >= hill.n || y >= hill.n) return;
    const c = byId.get(((y / 4) | 0) * 1000 + ((x / 4) | 0)); if (!c) { toast('Tap inside the cut, where the trees are marked to go.'); return; } flip(c);
  });
  function flip(c) { if (mine.has(c.id)) mine.delete(c.id); else if (used() + c.trees > budget * 1.0001) { toast('That is over the budget. Free a kept clump first.'); return false; } else mine.add(c.id); draw(); return true; }
  // Keyboard: arrows move a frame between clumps, Enter or Space keeps or frees the one inside it.
  const mid = c => ({ x: c.cells.reduce((s, i) => s + i % hill.n + .5, 0) / c.cells.length, y: c.cells.reduce((s, i) => s + ((i / hill.n) | 0) + .5, 0) / c.cells.length }), centre = new Map(plan.clumps.map(c => [c.id, mid(c)]));
  let at = plan.clumps.length ? [...plan.clumps].sort((a, b) => centre.get(a.id).y - centre.get(b.id).y || centre.get(a.id).x - centre.get(b.id).x)[0] : null; const spot = { ...(at ? centre.get(at.id) : { x: 0, y: 0 }) }, frame = map.pin(spot, h('span', { className: 'clump-frame', 'aria-hidden': 'true' })), said = h('p', { className: 'sr', 'aria-live': 'polite' }); mapEl.append(said);
  const say = () => { if (!at) return; const g = groundOf(hill, [at]); said.textContent = `Clump ${mine.has(at.id) ? 'kept' : 'not kept'}, on ${Math.round(g.slope)}° ground. ${pct(used() / plan.trees)} of the trees kept.`; };
  Object.assign(map.canvas, { tabIndex: 0 }); map.canvas.setAttribute('aria-label', 'The planned cut from above. Tap a patch of cut trees to keep that clump, or use the arrow keys to move between clumps and Enter to keep one.');
  map.canvas.addEventListener('focus', () => { frame.classList.add('on'); say(); }); map.canvas.addEventListener('blur', () => frame.classList.remove('on'));
  map.canvas.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if ((e.key === 'Enter' || e.key === ' ') && at) { e.preventDefault(); flip(at); say(); return; } if (!d || !at) return; e.preventDefault();
    const a = centre.get(at.id); let best = null, bs = Infinity; for (const c of plan.clumps) { const b = centre.get(c.id), dx = b.x - a.x, dy = b.y - a.y, along = dx * d[0] + dy * d[1]; if (along <= .5) continue; const sc = along + 2.5 * Math.abs(dx * d[1] - dy * d[0]); if (sc < bs) { bs = sc; best = c; } }
    if (best) { at = best; Object.assign(spot, centre.get(at.id)); map.draw({}); say(); }
  });
  const used = () => [...mine].reduce((s, q) => s + byId.get(q).trees, 0), pins = [];
  function draw() {
    const picked = [...mine].map(q => byId.get(q)), u = used(), share = u / plan.trees, me = scoreKeep(hill, opt, rain, plan.year, picked), k = atShare(plan.steps, share), model = plan.steps[k], even = evenThin(hill, opt, rain, share);
    const keep = new Set(picked.flatMap(c => c.cells)); for (const c of keep) hill.cut[c] = 0; hill.changed(); const p = hill.risk(plan.year, opt, rain); hill.cut = all.slice(); hill.changed(); map.draw({ risk: wet ? null : p, keep, water: wet ? water : null }); hint.hidden = !wet;
    fill.style.width = `${Math.min(100, u / budget * 100).toFixed(1)}%`; meterText.textContent = `${pct(share)} of the marked trees kept, of ${pct(budget / plan.trees)} allowed`; meter.setAttribute('aria-valuenow', Math.round(u / budget * 100));
    head.textContent = !picked.length ? 'Which clumps would you keep?' : `You prevent ${pct(me.avoided)} of the added sliding.`;
    sub.textContent = !picked.length ? `Tap patches of cut trees on the map to keep them, up to ${pct(budget / plan.trees)} of what is marked. The score is for the weakest year, year ${Math.round(plan.year)}, in a day with ${rainText(rain)} of rain.` : `${plural(picked.length, 'clump')}, ${pct(share)} of the marked trees. ${shown ? '' : 'When you are happy, see what the model would keep.'}`;
    reveal.hidden = shown || !picked.length; board.hidden = !shown || !picked.length; pins.splice(0).forEach(q => q.remove());
    if (shown && picked.length) {
      const rows = [['You', me.avoided, 'me'], ['The model\u2019s clumps', model.avoided, 'model'], ['Thinned evenly', even, 'even']], top = Math.max(...rows.map(r => r[1]), .01);
      board.replaceChildren(h('p', { className: 'small', text: `With the same ${pct(share)} of the trees kept:` }), h('ul', {}, ...rows.map(([name, v, cls]) => h('li', { className: cls }, h('span', { text: name }), h('b', { text: pct(v) }), h('i', { 'aria-hidden': 'true', style: `width:${(v / top * 100).toFixed(1)}%` })))));
      plan.order.slice(0, k).forEach((c, i) => { const [t] = makeTags({ steps: plan.steps.slice(i), order: [c], added: 1 }, 1, hill.n); pins.push(map.pin(t, h('span', { className: 'ribbon-pin', 'aria-hidden': 'true', text: i + 1 }))); });
      const a = groundOf(hill, picked), b = groundOf(hill, plan.order.slice(0, k));
      lesson.textContent = b ? `The model's ${plural(k, 'clump')} (pink ribbons) stand on ground averaging ${Math.round(b.slope)}° and collect water from about ${fmtDrain(b.drain)} of slope above. Yours: ${Math.round(a.slope)}° and ${fmtDrain(a.drain)}. Roots count most where the ground is steep and water gathers, and where they reach ground that is also losing trees. These are model results, not a survey of this hill.` : '';
    } else lesson.textContent = '';
  }
  draw(); return () => map.dispose();
}
