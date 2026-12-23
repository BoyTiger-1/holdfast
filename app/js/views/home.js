import { h, area, rainText, pct, calm, animate } from '../util.js'; import { loadSample, live, optOf, allHills, SAMPLES } from '../store.js';
import { HillScene, webgl } from '../scene.js'; import { decay, cutStrength } from '../../core/roots.js'; import { mapView } from '../parkmap.js'; import { skyView } from '../sky.js'; import { PALETTES, mixPalette } from '../palettes.js'; import { nextStep } from '../../core/seasons.js'; import { icon } from '../post.js';
export const title = 'A field guide to your own hillside';
export function heroCut(hill) { const n = hill.n, m = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = Math.atan2(y - 110, x - 42), r = 44 + 5 * Math.sin(a * 3 + 1) + 4 * Math.sin(a * 5); if (Math.hypot(x - 42, y - 110) < r) m[y * n + x] = 1; } return m; }

const NAMES = ['Start', 'Spring', 'Summer', 'Autumn', 'Winter'], PAL = ['spring', 'spring', 'summer', 'autumn', 'winter'].map(s => PALETTES[s]);
const wide = [{ dist: 1.22, lift: .19, turn: .2, aim: -.05, shift: [-.05, -.035] }, { dist: 1.12, lift: .27, turn: .42, aim: .1, shift: [-.05, -.14] }, { dist: 1.02, lift: .33, turn: .12, aim: .12, shift: [.05, -.12] }, { dist: .94, lift: .36, turn: -.02, aim: .1, shift: [.07, -.1] }, { dist: .98, lift: .4, turn: .1, aim: .1, shift: [.05, -.1] }];
const tall = [{ dist: 1.6, lift: .22, turn: .2, aim: -.1, shift: [0, -.03] }, { dist: 1.5, lift: .3, turn: .4, aim: -.1, shift: [0, -.02] }, { dist: 1.4, lift: .34, turn: .15, aim: -.1, shift: [.12, .01] }, { dist: 1.3, lift: .36, turn: 0, aim: -.1, shift: [.12, .01] }, { dist: 1.35, lift: .4, turn: .1, aim: -.1, shift: [.12, .01] }];
const between = (a, b, k) => Object.fromEntries(Object.keys(a).map(q => [q, Array.isArray(a[q]) ? a[q].map((v, i) => v + (b[q][i] - v) * k) : a[q] + (b[q] - a[q]) * k]));

export default async function (root) {
  document.body.className = 'on-home'; const mine = (await allHills())[0], next = mine && nextStep(mine);
  const stage = h('div', { className: 'stage' }), out = { felled: h('b', { text: 'a clearing' }), left: h('b'), year: h('b', { text: 'Year 6' }), slide: h('b') };
  const card = (k, title, body, acts) => h('article', { className: 'chapter', hidden: k > 0 }, k ? h('p', { className: 'ch-season' }, icon(['', 'walk', 'mark', 'plant', 'watch'][k], 22), NAMES[k]) : null, h('h2', { text: title }), h('p', {}, ...body), h('div', { className: 'acts' }, ...acts));
  const go = (href, text, cls = '') => h('a', { className: 'btn ' + cls, href, text });
  const cards = [
    next ? card(0, `Back to ${mine.name.split(',')[0]}`, [`${next.title}. ${next.why}`], [go(`#/hill/${mine.id}/${next.page}`, next.title), go('#/hills', 'All my hills', 'quiet')])
      : card(0, 'Your trees are holding the hill up.', ['Cut them, and the roots rot slowly underground. The weak winters come years later. Holdfast helps you choose which trees stay, then looks after the slope with you, season by season.'], [go('#/hills', 'Open my hill'), go('#/hill/portland', 'Try an example', 'quiet')]),
    card(1, 'Walk the hill', ['Holdfast picks six places where your slope leans on its roots, and joins them into a loop. You look for cracks, leaning trees, wet ground and bulges.'], [go('#/hill/portland/walk', 'See a walk')]),
    card(2, 'Mark the trees', ['Paint what you might cut. Here ', out.felled, ' of Oregon forest comes down. Holdfast then finds the clumps worth leaving.'], [go('#/hill/portland/mark', 'Mark some trees')]),
    card(3, 'Plant before the rains', ['One year on, the old Douglas-fir roots have ', out.left, ' of their grip left. Seedlings go in now, because new roots need decades.'], [go('#/hill/portland/plant', 'Compare planting plans')]),
    card(4, 'Watch the weak winters', [out.year, ' after the cut, ', out.slide, ' would probably slide in a day with ', rainText(100), ' of rain. Holdfast compares the forecast with what your hill can take.'], [go('#/hill/portland/watch', 'Watch the weather')]),
  ];
  const dial = h('div', { className: 'dial', role: 'group', 'aria-label': 'Jump to a season' }, ...NAMES.map((n, k) => h('button', { type: 'button', className: `d-${n.toLowerCase()}`, text: n, onclick: () => scrollTo({ top: k * story.offsetHeight / 5.6, behavior: calm() ? 'auto' : 'smooth' }) })));
  const sticky = h('div', { className: 'story-view' }, h('h1', { className: 'giant' }, ...'HOLDFAST'.split('').map(c => h('span', { 'aria-hidden': 'true', text: c })), h('span', { className: 'sr', text: 'Holdfast' })), stage, h('div', { className: 'wayside' }, ...cards, dial)), story = h('section', { className: 'story' }, sticky);
  const find = h('form', { className: 'find', onsubmit: e => { e.preventDefault(); const q = e.target.q.value.trim(); location.hash = '#/hills' + (q ? '?q=' + encodeURIComponent(q) : ''); } }, h('label', { htmlFor: 'q', text: 'Town, address or coordinates' }), h('div', {}, h('input', { id: 'q', name: 'q', autocomplete: 'off', placeholder: 'Astoria, Oregon' }), h('button', { className: 'btn', type: 'submit', text: 'Find my hill' })));
  const covers = h('ul', { className: 'folds' });
  root.append(story, h('section', { className: 'after' },
    h('figure', { className: 'plaque' }, h('blockquote', { text: '“Barely stable slopes may fail several years after clearing or thinning.”' }), h('figcaption', {}, 'Washington State’s guide for bluff owners says dead roots lose their grip over three to nine years. It cannot say which trees matter on your slope. ', h('a', { href: 'https://apps.ecology.wa.gov/publications/documents/9331.pdf', text: 'Ecology publication 93-31' }))),
    h('div', { className: 'pick' }, h('div', {}, h('h2', { text: 'Pick up a map' }), h('p', { text: 'Three real hills to try, or bring your own. No account. Your hills stay in this browser.' }), find), covers), foot()));

  const L = live(await loadSample('oregon')), opt = optOf(L.rec.opt), { hill } = L, rain = 100, mask = heroCut(hill), none = new Uint8Array(hill.n ** 2), buf = new Float32Array(hill.n ** 2); if (!sticky.isConnected) return;
  const inner = mask.reduce((s, v, i) => s + (v && hill.inside(i) ? 1 : 0), 0) * 25; out.felled.textContent = area(inner); out.left.textContent = pct(decay(opt.sp, 1));
  const sky = skyView(sticky, hill); let scene = null, map = null, shown = -1, key = '', drag = 0, nudge = 0;
  if (webgl()) scene = new HillScene(stage, hill, { zoom: false, deep: 900, season: 'spring', label: 'A forested hill in the Oregon Coast Range, cut open to show its roots' }); else { map = mapView(stage, L, { season: 'summer' }); sticky.classList.add('flat'); }
  stage.scene = scene; sky.draw(PAL[0], { horizon: .6, sun: [.76, .2] });
  function at(p) {
    const k = Math.min(3, Math.floor(p)), f = p - k, near = Math.round(p), ease = f * f * (3 - 2 * f), narrow = innerWidth < 820, V = narrow ? tall : wide, pose = between(V[k], V[k + 1], ease); pose.turn += drag + nudge;
    const t = p < 1.7 ? -1 : p < 2.6 ? 0 : p < 3 ? 1 : Math.round((1 + 5 * Math.min(1, (p - 3) / .8)) * 4) / 4, cut = t >= 0 ? mask : none, pk = Math.round(ease * 12) / 12, now = [k, pk, t].join();
    if (near !== shown) { shown = near; cards.forEach((c, i) => { c.hidden = i !== near; }); [...dial.children].forEach((b, i) => i === near ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); document.body.dataset.season = PALETTES_NAME[near]; scene?.rainfall(near === 4 ? .8 : 0); }
    if (now !== key) {
      key = now; const pal = mixPalette(PAL[k], PAL[k + 1], pk); if (hill.cut !== cut) { hill.cut = cut; hill.changed(); } const risk = t < 0 ? null : hill.risk(t, opt, rain, buf); sticky.style.setProperty('--letter', pal.letter); sky.draw(pal, { horizon: .6, sun: [.76 - p * .05, .2 + p * .015] });
      if (scene) { scene.tint(pal); scene.show({ t, opt, risk }); } else map.draw({ risk }); if (t >= 1) { out.year.textContent = `Year ${Math.round(t)}`; out.slide.textContent = area(hill.summary(risk).likely); }
    }
    scene?.home(pose);
  }
  const where = () => Math.max(0, Math.min(4, scrollY / (story.offsetHeight / 5.6))); let tick = 0; const on = () => { cancelAnimationFrame(tick); tick = requestAnimationFrame(() => at(where())); }; at(0); addEventListener('scroll', on, { passive: true }); addEventListener('resize', on);
  // Drag to turn the hill; a mouse resting over it leans it slightly.
  let from = null, back = null; stage.addEventListener('pointerdown', e => { from = [e.clientX, drag]; back?.(); stage.setPointerCapture(e.pointerId); }); stage.addEventListener('pointermove', e => { if (from) drag = from[1] - (e.clientX - from[0]) / innerWidth * 2.2; else if (e.pointerType === 'mouse' && !calm()) nudge = -(e.clientX / innerWidth - .5) * .1; else return; on(); });
  for (const t of ['pointerup', 'pointercancel']) stage.addEventListener(t, () => { from = null; const d0 = drag; back = animate(900, k => { drag = d0 * (1 - k * k * (3 - 2 * k)); at(where()); }); });
  // The three example hills as folded maps.
  const maps = []; let gone = false; (async () => { for (const [k, s] of SAMPLES.entries()) { const R = live(await loadSample(s.id)); if (gone) return; const pic = h('div', { className: 'fold-map' }); covers.append(h('li', {}, h('a', { className: 'fold', href: `#/hill/${s.id}` }, pic, h('span', { className: 'fold-name', text: s.name }), h('span', { className: 'fold-line', text: s.line })))); const m = mapView(pic, R, { season: ['autumn', 'summer', 'winter'][k], label: `Map of ${s.name}`, fine: false }); m.draw({}); maps.push(m); } })();
  return () => { gone = true; removeEventListener('scroll', on); removeEventListener('resize', on); cancelAnimationFrame(tick); back?.(); sky.dispose(); scene?.dispose(); map?.dispose(); maps.forEach(m => m.dispose()); };
}
const PALETTES_NAME = ['spring', 'spring', 'summer', 'autumn', 'winter'];
export const foot = () => h('footer', { className: 'foot' }, h('p', {}, 'Holdfast is a screening tool, not an engineering report. It models shallow slides in soil, not deep ones in rock. If a slope is moving or a house depends on it, call a geotechnical engineer.'), h('p', {}, h('a', { href: '#/proof', text: 'How far to trust it' })));
