// The years after a cut, drawn as the ground that would slide, with a year you can drag.
import { h, area, animate } from './util.js';
export function timeline({ years = 40, onyear, label = 'Years since the cut' }) {
  const W = 1000, H = 100, fill = h('path', { class: 'tl-fill' }), line = h('path', { class: 'tl-line' }), base = h('line', { class: 'tl-base', x1: 0, x2: W }), now = h('line', { class: 'tl-now', y1: 0, y2: H + 8 });
  const input = h('input', { type: 'range', min: 0, max: years, step: 0.25, value: 0, 'aria-label': label }), peak = h('span', { className: 'tl-peak' });
  const svg = h('svg', { viewBox: `0 0 ${W} ${H + 8}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, base, fill, line, now);
  const ticks = h('div', { className: 'tl-ticks', 'aria-hidden': 'true' }, ...Array.from({ length: years / 10 + 1 }, (_, i) => h('span', { text: i ? i * 10 : 'Cut', style: { left: `${i * 1000 / years}%` } })));
  const el = h('div', { className: 'tl' }, h('div', { className: 'tl-plot' }, svg, peak, input), ticks); let year = 0, data = null;
  const put = (y, quiet) => { year = y; input.value = y; const x = y / years * W; now.setAttribute('x1', x); now.setAttribute('x2', x); input.setAttribute('aria-valuetext', `Year ${Math.round(y)}`); if (!quiet) onyear?.(y); };
  input.addEventListener('input', () => { stop?.(); put(+input.value); }); let stop = null;
  return {
    el, get year() { return year; }, set: put,
    data(d, before) {
      data = d; const top = Math.max(1, before * 3, ...d.map(p => p.likely)) * 1.12, X = p => p.year / years * W, Y = v => H - v / top * H;
      const pts = d.map(p => `${X(p).toFixed(1)},${Y(p.likely).toFixed(1)}`).join('L'); line.setAttribute('d', 'M' + pts); fill.setAttribute('d', `M0,${H}L${pts}L${W},${H}Z`); base.setAttribute('y1', Y(before)); base.setAttribute('y2', Y(before));
      const mx = d.reduce((a, b) => b.likely > a.likely || (b.likely === a.likely && b.expected > a.expected) ? b : a, d[0]); if (mx.likely > before * 1.05 + 25) { peak.hidden = false; peak.textContent = `Worst in year ${mx.year}: ${area(mx.likely)}`; const f = mx.year / years; peak.style.left = `${f * 100}%`; peak.classList.toggle('flip', f > .6); } else peak.hidden = true;
    },
    play(to, ms = 4200, done) { stop?.(); stop = animate(ms, k => put(to * (1 - Math.pow(1 - k, 2))), done); }, stop: () => stop?.(),
  };
}
