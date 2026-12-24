import { h } from './util.js'; import { sceneBehind } from './rootart.js'; import { PALETTES } from './palettes.js'; import { buildPost, pointPost, current } from './post.js';
const on = (page, season) => [() => import(`./views/${page}.js`), season];
const routes = [
  [/^\/?$/, ...on('home', 'spring')], [/^\/hills$/, ...on('hills', 'summer')], [/^\/open$/, ...on('open', 'summer')],
  [/^\/hill\/([\w-]+)$/, ...on('hill', 'summer')], [/^\/hill\/([\w-]+)\/walk$/, ...on('walk', 'spring')], [/^\/hill\/([\w-]+)\/mark$/, ...on('mark', 'summer')], [/^\/hill\/([\w-]+)\/(?:keep|plan)$/, ...on('keep', 'summer')],
  [/^\/hill\/([\w-]+)\/crew$/, ...on('crew', 'summer')], [/^\/hill\/([\w-]+)\/guess$/, ...on('guess', 'summer')], [/^\/hill\/([\w-]+)\/plant$/, ...on('plant', 'autumn')], [/^\/hill\/([\w-]+)\/watch$/, ...on('watch', 'winter')], [/^\/hill\/([\w-]+)\/guide$/, ...on('guide', 'spring')],
  [/^\/(?:trees|roots)$/, ...on('trees', 'autumn')], [/^\/(?:proof|evidence)$/, ...on('proof', 'winter')],
];
const main = document.getElementById('main'); let cleanup = null, turn = 0;
export const go = p => { location.hash = '#' + p; };
const scenery = () => { const s = main.querySelector('.lost'); if (s && !s.querySelector('.behind')) sceneBehind(s, PALETTES[document.body.dataset.season]); };
const lost = (title, ...text) => { main.replaceChildren(h('section', { className: 'lost' }, h('h1', { text: title }), h('p', {}, ...text))); scenery(); };
async function route() {
  const me = ++turn, [path, query] = (location.hash.slice(1) || '/').split('?'), hit = routes.find(([r]) => r.test(path));
  try { cleanup?.(); } catch (e) { console.error(e); } cleanup = null; main.replaceChildren(); main.className = ''; document.body.className = ''; document.body.dataset.season = hit?.[2] || 'autumn'; document.querySelector('.toast')?.classList.remove('on'); window.scrollTo(0, 0);
  pointPost(path); if (!hit) { document.title = 'Off the trail · Holdfast'; return lost('You are off the trail', 'That page does not exist. ', h('a', { href: '#/', text: 'Back to the front page' }), '.'); }
  try {
    const mod = await hit[1](); if (me !== turn) return; document.title = `${mod.title} · Holdfast`; const args = path.match(hit[0]).slice(1);
    const c = await mod.default(main, { args, query: new URLSearchParams(query || '') }); if (me !== turn) return c?.(); cleanup = c || null; scenery(); if (args[0] && !main.querySelector('.lost')) { current.id = args[0]; pointPost(path); }
  } catch (e) { console.error(e); if (me === turn) { if (/not saved/.test(e.message)) localStorage.removeItem('holdfast.hill'); pointPost(path === '' ? '/' : '/hills'); lost('This page did not load', e.message, ' ', h('a', { href: '#/hills', text: 'Go to your hills' }), '.'); } }
}
document.body.insertBefore(buildPost(route), main);
addEventListener('hashchange', route); document.querySelector('.skip').onclick = e => { e.preventDefault(); main.focus(); }; route();
