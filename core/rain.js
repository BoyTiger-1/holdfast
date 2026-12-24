// How hard does it rain here? Gumbel fit (L-moments) to the largest daily total of each year.
export function annualMax(dates, mm) {
  const by = {}; dates.forEach((d, i) => { const y = d.slice(0, 4); if (mm[i] != null) (by[y] ??= []).push(mm[i]); });
  return Object.values(by).filter(v => v.length > 330).map(v => Math.max(...v));
}
export function gumbel(max) {
  const x = [...max].sort((a, b) => a - b), n = x.length; if (n < 10) return null;
  const b0 = x.reduce((a, b) => a + b, 0) / n, b1 = x.reduce((a, v, i) => a + v * i / (n - 1), 0) / n;
  const scale = (2 * b1 - b0) / Math.LN2, loc = b0 - 0.5772156649 * scale;
  return { scale, loc, years: n, level: T => loc - scale * Math.log(-Math.log(1 - 1 / T)), period: mm => 1 / (1 - Math.exp(-Math.exp(-(mm - loc) / scale))) };
}
export async function rainAt(lat, lon) {
  const u = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&start_date=1991-01-01&end_date=2020-12-31&daily=precipitation_sum&timezone=UTC`;
  const r = await fetch(u); if (!r.ok) throw new Error('Rain records did not load');
  const d = await r.json(); return annualMax(d.daily.time, d.daily.precipitation_sum);
}
