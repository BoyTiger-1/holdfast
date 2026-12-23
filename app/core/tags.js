// The keep plan as numbered ribbons a crew can tie.
export function makeTags(plan, count, n) {
  let left = 0; const total = plan.steps.at(-1) ? plan.added : 0;
  return plan.order.slice(0, count).map((c, k) => {
    const x = c.cells.reduce((s, i) => s + i % n + .5, 0) / c.cells.length, y = c.cells.reduce((s, i) => s + ((i / n) | 0) + .5, 0) / c.cells.length;
    const share = plan.steps[k + 1].avoided - left; left = plan.steps[k + 1].avoided;
    return { n: k + 1, id: String(c.id), x, y, cells: [...c.cells], share: total > 0 ? share : 0 };
  });
}
// Drop any tag whose ground has since been marked for cutting.
export const standing = (tags, cut) => tags.filter(t => !t.cells.some(i => cut[i]));

// An order that does not send the crew back and forth: always the nearest ribbon still untied.
export function walkOrder(tags, from) {
  const left = [...tags], out = []; let at = from || left.reduce((a, b) => !a || b.y > a.y ? b : a, null);
  while (left.length) { let k = 0; left.forEach((t, i) => { if (Math.hypot(t.x - at.x, t.y - at.y) < Math.hypot(left[k].x - at.x, left[k].y - at.y)) k = i; }); at = left[k]; out.push(...left.splice(k, 1)); }
  return out;
}
// Distance in metres and compass bearing in degrees between two points in grid cells. Row 0 is north.
export function toward(a, b, cell = 5) {
  const dx = b.x - a.x, dy = a.y - b.y; return { metres: Math.hypot(dx, dy) * cell, bearing: (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360 };
}
export const compass = deg => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(deg / 45) % 8];

const q = s => `"${String(s).replace(/"/g, '""')}"`;
export function tagsCsv(tags, place, done = {}) {
  return ['Tag,Latitude,Longitude,Share of prevented sliding,Tied', ...tags.map(t => { const [lon, lat] = place(t.x, t.y); return [t.n, lat.toFixed(6), lon.toFixed(6), q(`${(t.share * 100).toFixed(1)}%`), done[t.id] ? 'yes' : 'no'].join(','); })].join('\r\n') + '\r\n';
}
const x = s => String(s).replace(/[<>&"']/g, c => `&#${c.charCodeAt(0)};`);
export function tagsGpx(tags, stops, place, name) {
  const pt = (p, label, what) => { const [lon, lat] = place(p.x, p.y); return `  <wpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><name>${x(label)}</name><desc>${x(what)}</desc></wpt>`; };
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Holdfast" xmlns="http://www.topografix.com/GPX/1/1">\n  <metadata><name>${x(name)}</name></metadata>\n${[...tags.map(t => pt(t, `Keep ${t.n}`, 'Tie a ribbon. These trees stay.')), ...stops.map(s => pt(s, `Stop ${s.n}`, 'Slope check'))].join('\n')}\n</gpx>\n`;
}
