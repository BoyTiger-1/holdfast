// How much rain the hill can take this year, and what the week ahead looks like.
export const RAINS = Array.from({ length: 47 }, (_, i) => 20 + i * 5);       // mm in a day, the range the model was tried on

// Ground likely to slide at each rain depth, `t` years after the cut.
export function rainCurve(hill, t, opt) { const buf = new Float32Array(hill.n ** 2); return RAINS.map(mm => ({ mm, likely: hill.summary(hill.risk(t, opt, mm, buf)).likely })); }

// The smallest day of rain that puts at least `extra` square metres more at risk than the same rain would with every tree standing.
export function tipping(now, standing, extra = 100) { const k = now.findIndex((r, i) => r.likely - standing[i].likely >= extra); return k < 0 ? null : now[k].mm; }

export const forecastUrl = (lat, lon) => `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&daily=precipitation_sum&forecast_days=7&timezone=auto`;
export function readForecast(json) {
  const d = json?.daily; if (!Array.isArray(d?.time) || !Array.isArray(d.precipitation_sum)) throw new Error('No forecast in that answer');
  return d.time.map((day, i) => ({ day, mm: Number.isFinite(d.precipitation_sum[i]) ? Math.max(0, d.precipitation_sum[i]) : null })).filter(x => x.mm != null);
}
export const verdict = (mm, tip) => tip == null ? 'calm' : mm >= tip ? 'over' : mm >= tip * .7 ? 'near' : 'calm';
