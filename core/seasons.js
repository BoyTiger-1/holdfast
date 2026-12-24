// Dates and next steps. Seasons flip in the southern hemisphere.
export const ORDER = ['spring', 'summer', 'autumn', 'winter'];
const START = { spring: 2, summer: 5, autumn: 8, winter: 11 };      // month index, northern half
export const month = (season, lat) => (START[season] + (lat < 0 ? 6 : 0)) % 12;
export const seasonOf = (date, lat) => ORDER[(Math.floor(((date.getMonth() + (lat < 0 ? 6 : 0)) % 12 + 10) % 12 / 3))];
export const yearsSince = (when, now = new Date()) => { if (!when) return null; const [y, m] = when.split('-').map(Number); return (now.getFullYear() - y) + (now.getMonth() + 1 - m) / 12; };

const pad = v => String(v).padStart(2, '0'), stamp = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
// Yearly checks from the cut until the roots are back, plus planting. `when` is "YYYY-MM"; `weak` is { from, to } in years.
export function checks({ when, weak, worst, lat, replant, delay = 1 }) {
  const [y, m] = when.split('-').map(Number), cut = new Date(y, m - 1, 1), out = [], last = Math.min(40, Math.ceil(weak ? weak.to : worst + 2));
  const after = (season, from) => { const d = new Date(from.getFullYear(), month(season, lat), 15); while (d < from) d.setFullYear(d.getFullYear() + 1); return d; };
  if (replant) out.push({ date: after('winter', new Date(y + Math.max(0, delay - 1), m - 1, 1)), title: 'Plant seedlings', note: 'New roots take decades to replace the old ones, so every year counts.' });
  let first = after('autumn', cut); for (let k = 0; k < last; k++) { const d = new Date(first); d.setFullYear(first.getFullYear() + k); const age = Math.round((d - cut) / 3.156e10); out.push({ date: d, title: 'Walk the slope before the rains', note: `Year ${age} since the cut.${weak && age >= weak.from && age <= weak.to ? ' Roots are under half strength.' : ''} Look for new cracks, leaning trees, wet ground and bulges.` }); }
  return out.sort((a, b) => a.date - b.date);
}
const esc = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
const fold = s => { const out = []; let r = s; while (new TextEncoder().encode(r).length > 74) { let k = Math.min(73, r.length); while (new TextEncoder().encode(r.slice(0, k)).length > 73) k--; out.push(r.slice(0, k)); r = ' ' + r.slice(k); } return [...out, r].join('\r\n'); };
export function calendar(events, name, now = new Date()) {
  const at = `${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, id = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Holdfast//Slope checks//EN', 'CALSCALE:GREGORIAN', ...events.flatMap(e => { const end = new Date(e.date); end.setDate(end.getDate() + 1); return ['BEGIN:VEVENT', `UID:${stamp(e.date)}-${id(name + e.title)}@holdfast`, `DTSTAMP:${at}`, `DTSTART;VALUE=DATE:${stamp(e.date)}`, `DTEND;VALUE=DATE:${stamp(end)}`, `SUMMARY:${esc(`${e.title}: ${name}`)}`, `DESCRIPTION:${esc(e.note)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P7D', `DESCRIPTION:${esc(e.title)}`, 'END:VALARM', 'END:VEVENT']; }), 'END:VCALENDAR'];
  return lines.map(fold).join('\r\n') + '\r\n';
}

// What to do next on this hill, and how far along it is.
export function progress(rec) {
  const stops = rec.walk?.stops || [], seen = stops.filter(s => rec.walk.seen?.[s.id]?.signs?.length).length, tags = rec.keep?.tags || [], tied = tags.filter(t => rec.tied?.[t.id]).length, any = !!rec.cut && rec.cut !== '';
  return { stops: stops.length, seen, walked: stops.length > 0 && seen === stops.length, cut: any, kept: !!rec.keep, tags: tags.length, tied, crewed: tags.length > 0 && tied === tags.length, plant: !!rec.plant, watch: !!rec.when };
}
export function nextStep(rec) {
  const p = progress(rec);
  if (!p.walked) return { season: 'spring', page: 'walk', title: p.seen ? 'Finish the walk' : 'Walk the hill', why: p.seen ? `${p.stops - p.seen} of ${p.stops} stops still to look at.` : 'Six stops, chosen where the slope needs its roots most.' };
  if (!p.cut) return { season: 'summer', page: 'mark', title: 'Mark the trees', why: 'Paint what you are thinking of cutting and run it forward 40 years.' };
  if (!p.kept && !rec.already) return { season: 'summer', page: 'keep', title: 'Choose the keepers', why: 'Find the clumps whose roots do most of the holding.' };
  if (p.tags && !p.crewed && !rec.already) return { season: 'summer', page: 'crew', title: p.tied ? 'Finish the ribbons' : 'Ribbon the keepers', why: `${p.tags - p.tied} of ${p.tags} clumps still need a ribbon before the saw starts.` };
  if (!p.plant) return { season: 'autumn', page: 'plant', title: 'Plan the planting', why: 'Compare planting now, later or not at all.' };
  if (!p.watch) return { season: 'winter', page: 'watch', title: 'Set the cutting date', why: 'Then Holdfast can count the winters and watch the forecast.' };
  return { season: 'winter', page: 'watch', title: 'Check this week’s rain', why: 'See the forecast against what this hill can take this year.' };
}
