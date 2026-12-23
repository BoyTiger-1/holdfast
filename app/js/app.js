import { h, units } from './util.js';
const routes = [
  [/^\/?$/, () => import('./views/home.js')], [/^\/hills$/, () => import('./views/hills.js')], [/^\/open$/, () => import('./views/open.js')],
  [/^\/hill\/([\w-]+)$/, () => import('./views/hill.js')], [/^\/hill\/([\w-]+)\/plan$/, () => import('./views/plan.js')],
  [/^\/roots$/, () => import('./views/roots.js')], [/^\/evidence$/, () => import('./views/evidence.js')],
];
const main = document.getElementById('main'), unit = document.querySelector('.units'); let cleanup = null, turn = 0;
export const go = p => { location.hash = '#' + p; };
async function route() {
  const me = ++turn, [path, query] = (location.hash.slice(1) || '/').split('?'), hit = routes.find(([r]) => r.test(path));
  const show = async () => {
    cleanup?.(); cleanup = null; main.replaceChildren(); main.className = ''; document.body.className = ''; window.scrollTo(0, 0);
    document.querySelectorAll('.top nav a').forEach(a => a.getAttribute('href') === '#' + path || (a.hash === '#/hills' && path.startsWith('/hill/')) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (!hit) return main.append(h('section', { className: 'lost' }, h('h1', { text: 'Nothing growing here' }), h('p', {}, 'That page does not exist. ', h('a', { href: '#/', text: 'Back to the hillside' }), '.')));
    try {
      const mod = await hit[1](); if (me !== turn) return; document.title = `${mod.title} · Holdfast`;
      const c = await mod.default(main, { args: path.match(hit[0]).slice(1), query: new URLSearchParams(query || '') }); if (me !== turn) c?.(); else cleanup = c || null;
    } catch (e) { console.error(e); if (me === turn) main.replaceChildren(h('section', { className: 'lost' }, h('h1', { text: 'This page did not load' }), h('p', {}, e.message, ' ', h('a', { href: '#/hills', text: 'Go to your hills' }), '.'))); }
  };
  await show();
}
const label = () => { unit.textContent = units.us ? 'US units' : 'Metric'; unit.setAttribute('aria-label', `Units: ${units.us ? 'US' : 'metric'}. Click to switch.`); };
unit.onclick = () => { units.us = !units.us; label(); route(); }; label();
addEventListener('hashchange', route); document.querySelector('.skip').onclick = e => { e.preventDefault(); main.focus(); }; route();
