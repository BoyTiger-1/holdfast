// Tiny DOM helpers, units and formatting.
export function h(tag, props = {}, ...kids) {
  const e = tag === 'svg' || h.svg.has(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'text') e.textContent = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k in e && !h.svg.has(tag) && tag !== 'svg' && !['list', 'form', 'width', 'height'].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
h.svg = new Set(['path', 'line', 'circle', 'rect', 'g', 'text', 'polyline', 'polygon', 'defs', 'clipPath', 'tspan', 'title', 'ellipse']);

export const units = {
  get us() { return localStorage.getItem('holdfast.units') !== 'metric'; },
  set us(v) { localStorage.setItem('holdfast.units', v ? 'us' : 'metric'); },
};
const num = (v, d = 0) => v.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
export function area(m2) {
  if (units.us) { const ac = m2 / 4046.86; return ac >= 0.25 ? `${num(ac, ac < 10 ? 1 : 0)} ${num(ac, ac < 10 ? 1 : 0) === '1.0' ? 'acre' : 'acres'}` : `${num(Math.round(m2 * 10.7639 / 100) * 100)} sq ft`; }
  return m2 >= 1e4 ? `${num(m2 / 1e4, 1)} ha` : `${num(m2)} m²`;
}
export const rainText = mm => units.us ? `${num(mm / 25.4, 1)} in` : `${num(mm)} mm`;
export const lengthText = m => units.us ? `${num(m * 3.28084)} ft` : `${num(m)} m`;
export const pct = v => `${Math.round(v * 100)}%`;
export const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function animate(ms, step, done) {
  if (calm()) { step(1); done?.(); return () => {}; }
  let id, t0; const f = t => { t0 ??= t; const k = Math.min(1, (t - t0) / ms); step(k); if (k < 1) id = requestAnimationFrame(f); else done?.(); };
  id = requestAnimationFrame(f); return () => cancelAnimationFrame(id);
}
export function toast(msg, act, on) {
  let t = document.querySelector('.toast'); if (!t) document.body.append(t = h('div', { className: 'toast', role: 'status' }));
  t.replaceChildren(h('span', { text: msg }), ...(act ? [h('button', { type: 'button', text: act, onclick: () => { t.classList.remove('on'); on(); } })] : [])); t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), act ? 7000 : 3600);
}
export function download(name, text, type) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export const RISK = [[248, 176, 138], [240, 108, 72], [222, 48, 28], [140, 14, 18]];
// 0..1 chance to a colour laid over the ground colour. Nothing is tinted below 0.1.
export function riskOver(p, r, g, b, out, o, scale = 1) {
  if (p < 0.1) { out[o] = r; out[o + 1] = g; out[o + 2] = b; return; }
  const x = Math.min(2.999, (p - 0.1) / 0.9 * 3), i = x | 0, f = x - i, a = Math.min(1, (p - 0.1) * 4), A = RISK[i], B = RISK[i + 1];
  out[o] = r + ((A[0] + (B[0] - A[0]) * f) * scale - r) * a; out[o + 1] = g + ((A[1] + (B[1] - A[1]) * f) * scale - g) * a; out[o + 2] = b + ((A[2] + (B[2] - A[2]) * f) * scale - b) * a;
}
