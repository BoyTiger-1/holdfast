// The signpost. It is the whole navigation: one board per season, plus the hills, the tree guide and the proof.
import { h, units } from './util.js'; import { SAMPLES } from './store.js';
export const current = { get id() { return localStorage.getItem('holdfast.hill') || SAMPLES[1].id; }, set id(v) { localStorage.setItem('holdfast.hill', v); } };
const ICON = {
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', walk: 'M8 3c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM6 15h4c0 3-1 5-2 5s-2-2-2-5zM17 8c2 0 2 2 2 4s-1 3-2 3-3-1-3-3 1-4 3-4zM15 17h4c0 2-1 4-2 4s-2-2-2-4z',
  mark: 'M4 20L15 9M12 6l6 6M14 4c3 0 6 3 6 6l-3 1-4-4z', plant: 'M12 21v-9M12 13c0-5-3-7-8-7 0 5 3 7 8 7zM12 11c0-4 3-6 8-6 0 4-3 6-8 6zM6 21h12', watch: 'M7 15a4 4 0 010-8 5 5 0 019.6 1.2A3.5 3.5 0 0117 15zM8 18l-1 3M12 18l-1 3M16 18l-1 3',
};
export const icon = (k, size = 26) => h('svg', { viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', class: 'ico' }, h('path', { d: ICON[k], fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
const BOARDS = [['spring', 'walk', 'Walk'], ['summer', 'mark', 'Mark'], ['autumn', 'plant', 'Plant'], ['winter', 'watch', 'Watch']];
let hillA, boards, unit, links;
export function buildPost(onunits) {
  const link = (href, text, cls = '') => h('a', { href, className: 'plank ' + cls, text });
  hillA = h('a', { className: 'board b-map' }, icon('map'), h('span', {}, h('small', { text: 'This hill' }), 'Map'));
  boards = BOARDS.map(([season, page, verb]) => { const a = h('a', { className: `board b-${season}` }, icon(page), h('span', {}, h('small', { text: season }), verb)); a.dataset.page = page; return a; });
  unit = h('button', { className: 'plank p-unit', type: 'button', onclick: () => { units.us = !units.us; label(); onunits(); } });
  links = [link('#/hills', 'All hills', 'p-hills'), link('#/trees', 'Tree guide'), link('#/proof', 'Proof')];
  const label = () => { unit.textContent = units.us ? 'Feet' : 'Metres'; unit.setAttribute('aria-label', `Units: ${units.us ? 'feet, acres and inches' : 'metres, hectares and millimetres'}. Press to switch.`); }; label();
  return h('header', { className: 'post' }, h('div', { className: 'pole', 'aria-hidden': 'true' }), h('a', { className: 'crest', href: '#/', 'aria-label': 'Holdfast, front page' }, h('svg', { viewBox: '0 0 24 24', width: 30, height: 30, 'aria-hidden': 'true' }, h('path', { d: 'M12 1.5L6.5 9h3L5 14.5h14L14.5 9h3zM12 14v9M12 15c0 4-6 3-8 7M12 15c0 4 6 3 8 7', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })), h('span', { text: 'Holdfast' })),
    h('nav', { className: 'planks', 'aria-label': 'Holdfast' }, ...links, unit), h('nav', { className: 'boards', 'aria-label': 'This hill, season by season' }, hillA, ...boards));
}
export function pointPost(path) {
  const m = path.match(/^\/hill\/([\w-]+)(?:\/(\w+))?/), id = m ? m[1] : current.id, page = m ? ({ keep: 'mark', crew: 'mark', plan: 'mark', guess: 'mark' }[m[2]] || m[2] || 'map') : ''; const set = (a, on) => on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  hillA.href = `#/hill/${id}`; set(hillA, page === 'map'); boards.forEach(b => { b.href = `#/hill/${id}/${b.dataset.page}`; set(b, page === b.dataset.page); }); links.forEach(a => set(a, a.getAttribute('href') === '#' + path));
}
