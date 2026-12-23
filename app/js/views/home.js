import { h, area, animate, pct, calm } from '../util.js'; import { loadSample, live, optOf, SAMPLES } from '../store.js';
import { HillScene, webgl } from '../scene.js'; import { timeline } from '../timeline.js'; import { cutStrength } from '../../core/roots.js'; import { mapView } from '../map.js';
export const title = 'See what holds your hill up';

export function heroCut(hill) { const n = hill.n, m = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = Math.atan2(y - 110, x - 42), r = 44 + 5 * Math.sin(a * 3 + 1) + 4 * Math.sin(a * 5); if (Math.hypot(x - 42, y - 110) < r) m[y * n + x] = 1; } return m; }

export default async function (root) {
  document.body.className = 'on-home';
  const stage = h('div', { className: 'stage' }), year = h('span', { className: 'num', text: '0' }), left = h('dd'), slide = h('dd');
  const cutBtn = h('button', { className: 'btn big', type: 'button', text: 'Cut these trees' }), undo = h('button', { className: 'link', type: 'button', text: 'Put them back', hidden: true });
  const tl = timeline({ onyear: y => draw(y) });
  const after = h('div', { className: 'hero-after', hidden: true }, h('p', { className: 'hero-year' }, 'Year ', year), h('dl', { className: 'reads' }, h('div', {}, h('dt', { text: 'Root strength, old and new' }), left), h('div', {}, h('dt', { text: 'Ground likely to slide' }), slide)), tl.el);
  const before = h('div', { className: 'hero-before' }, cutBtn, h('p', { text: 'A real square kilometre of the Oregon Coast Range. Roots are drawn about 30 times deeper than life.' }));
  const search = h('form', { className: 'find', onsubmit: e => { e.preventDefault(); const q = e.target.q.value.trim(); location.hash = '#/hills' + (q ? '?q=' + encodeURIComponent(q) : ''); } }, h('label', { htmlFor: 'q', text: 'Town, address or coordinates' }), h('div', {}, h('input', { id: 'q', name: 'q', autocomplete: 'off', placeholder: 'Astoria, Oregon' }), h('button', { className: 'btn', type: 'submit', text: 'Find my hill' })));
  root.append(
    h('section', { className: 'hero' }, stage, h('div', { className: 'hero-words' }, h('h1', {}, 'The hill falls years after the trees do.'), h('p', {}, 'Roots keep gripping the soil after a tree is cut, then they rot. Holdfast shows which trees are holding your slope, and when it is weakest.')), h('div', { className: 'hero-ground' }, before, after, undo)),
    h('section', { className: 'under' },
      h('div', { className: 'guide' }, h('blockquote', {}, 'Barely stable slopes may fail several years after clearing or thinning.'), h('p', {}, 'That is Washington State’s guide for bluff owners. It says dead roots lose their grip over three to nine years. It cannot tell you which trees, or how much ground. ', h('a', { href: 'https://apps.ecology.wa.gov/publications/documents/9331.pdf', text: 'Ecology publication 93-31' }))),
      h('div', { className: 'keepers' }, h('div', { className: 'keep-map' }), h('div', { className: 'keep-words' }, h('h2', { className: 'keep-line', text: 'Working out which trees matter' }), h('p', { className: 'keep-note' }), h('a', { className: 'btn light', href: '#/hill/portland/plan', text: 'Open this plan' }))),
      h('div', { className: 'start' }, h('h2', { text: 'Try it on your own slope' }), search, h('ul', { className: 'samples' }, ...SAMPLES.map(s => h('li', {}, h('a', { href: `#/hill/${s.id}` }, h('strong', { text: s.name }), h('span', { text: s.line })))))), foot()));
  const L = live(await loadSample('oregon')), opt = optOf(L.rec.opt), { hill } = L, rain = 100, mask = heroCut(hill); let t = -1, scene = null, map = null;
  const buf = new Float32Array(hill.n ** 2);
  if (webgl()) { scene = new HillScene(stage, hill, { zoom: false, deep: 900, label: 'A forested hillside cut open to show its roots', view: innerWidth < 700 ? { dist: 1.5, lift: .3, aim: .1, turn: .2, shift: [.1, -.13] } : { dist: 1.3, lift: .25, aim: -.1, turn: .2, shift: [-.04, -.165] } }); }
  else { map = mapView(stage, L); stage.classList.add('from-above'); } stage.scene = scene;
  const paint = () => scene ? scene.show({ t, opt, risk: hill.risk(t, opt, rain, buf) }) : map.draw({ risk: hill.risk(t, opt, rain, buf) });
  const draw = y => { t = y; const p = hill.risk(t, opt, rain, buf); scene ? scene.show({ t, opt, risk: p }) : map.draw({ risk: p }); year.textContent = Math.round(y); left.textContent = pct(cutStrength(y, opt) / opt.max); slide.textContent = area(hill.summary(p).likely); };
  paint();
  cutBtn.onclick = () => { hill.cut = mask; hill.changed(); const b0 = hill.summary(hill.risk(-1, opt, rain)).likely; tl.data(hill.timeline(opt, rain, 40, 1), b0); before.hidden = true; after.hidden = false; undo.hidden = false; draw(0); setTimeout(() => tl.play(6, 4600), calm() ? 0 : 900); after.querySelector('input').focus({ preventScroll: true }); };
  undo.onclick = () => { tl.stop(); hill.cut = new Uint8Array(hill.n ** 2); hill.changed(); t = -1; paint(); before.hidden = false; after.hidden = true; undo.hidden = true; cutBtn.focus({ preventScroll: true }); };
  // The keep plan for the Portland example, computed on this page when it comes into view.
  const box = root.querySelector('.keep-map'); let m2 = null; const io = new IntersectionObserver(async es => { if (!es.some(e => e.isIntersecting)) return; io.disconnect(); const { presetCut } = await import('../presets.js'), { planKeep, atShare, evenThin } = await import('../../core/plan.js');
    const P = live(await loadSample('portland')), o = optOf(P.rec.opt); if (!box.isConnected) return; P.hill.cut = presetCut(P); P.hill.changed(); const plan = planKeep(P.hill, o, 100), k = atShare(plan.steps, .1), s = plan.steps[k], keep = new Set(plan.order.slice(0, k).flatMap(c => c.cells));
    m2 = mapView(box, P, { frame: 'cut' }); m2.draw({ risk: P.hill.risk(plan.year, o, 100), keep, grow: true });
    root.querySelector('.keep-line').textContent = `Keep ${pct(s.share)} of the trees, prevent ${pct(s.avoided)} of the added sliding.`; root.querySelector('.keep-note').textContent = `On this Portland slope, the green clumps do most of the holding. Leaving the same number of trees evenly spaced prevents ${pct(evenThin(P.hill, o, 100, s.share))}. Model result for a ${100} mm day in the weakest year.`; }, { rootMargin: '200px' }); io.observe(box);
  return () => { tl.stop(); io.disconnect(); scene?.dispose(); map?.dispose(); m2?.dispose(); };
}
export const foot = () => h('footer', { className: 'foot' }, h('p', {}, 'Holdfast is a screening tool, not an engineering report. It models shallow slides in soil, not deep ones in rock. If a slope is moving or a house depends on it, call a geotechnical engineer.'), h('p', {}, h('a', { href: '#/evidence', text: 'How well it works, sources and limits' })));
