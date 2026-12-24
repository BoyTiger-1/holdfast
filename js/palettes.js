// Four printings of the same hill. Colours are 0 to 255.
export const PALETTES = {
  spring: { sky: ['#f7b9b4', '#fbd0bd', '#fde3c8', '#e6efd2'], sun: '#fff4d6', ridge: ['#c9d8b9', '#9cc2a4', '#6ea58e'], letter: '#e4486f', ground: [150, 200, 118], grass: [196, 220, 120], road: [240, 226, 196], shade: [105, 160, 150], felled: [222, 186, 132], fir: [[20, 74, 66], [35, 112, 84], [86, 160, 92]], sprout: [152, 214, 72], haze: [230, 232, 206], snow: 0, soil: [52, 38, 42] },
  summer: { sky: ['#1295a8', '#45b3b4', '#8fd0bd', '#f4e3a1'], sun: '#ffd24a', ridge: ['#9ecdb4', '#58a79c', '#2b8285'], letter: '#fff6cf', ground: [226, 200, 106], grass: [176, 190, 88], road: [255, 240, 205], shade: [128, 142, 120], felled: [238, 196, 138], fir: [[10, 66, 66], [20, 102, 78], [74, 146, 74]], sprout: [150, 205, 70], haze: [214, 228, 176], snow: 0, soil: [60, 38, 30] },
  autumn: { sky: ['#d9502e', '#ee7f3c', '#f8ad57', '#fdd68c'], sun: '#fff0b8', ridge: ['#e59a5b', '#b9643f', '#7c3c3f'], letter: '#4a1521', ground: [214, 168, 72], grass: [236, 196, 92], road: [250, 226, 186], shade: [150, 100, 110], felled: [226, 172, 112], fir: [[38, 56, 62], [62, 88, 66], [150, 132, 56]], sprout: [214, 206, 84], haze: [246, 190, 120], snow: 0, soil: [58, 26, 30] },
  winter: { sky: ['#141d4d', '#26377a', '#4d67a8', '#9fb6dc'], sun: '#eef4ff', ridge: ['#7f99cb', '#5069a6', '#30457f'], letter: '#eef4ff', ground: [222, 232, 248], grass: [196, 212, 240], road: [250, 252, 255], shade: [118, 142, 200], felled: [236, 226, 222], fir: [[16, 34, 74], [32, 62, 98], [72, 106, 138]], sprout: [120, 166, 128], haze: [140, 162, 210], snow: .62, soil: [30, 26, 48] },
};
const hex = c => c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g).map(Number);
const lerp = (a, b, k) => typeof a === 'number' ? a + (b - a) * k : typeof a === 'string' ? `rgb(${hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * k)).join(',')})` : a.map((v, i) => lerp(v, b[i], k));
export const mixPalette = (a, b, k) => k <= 0 ? a : k >= 1 ? b : Object.fromEntries(Object.keys(a).map(q => [q, lerp(a[q], b[q], k)]));
export const rgb = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`;
