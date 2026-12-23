// Will this patch of soil stay put? Block model with roots pulling on the sides of the slide
// (Schmidt et al. 2001, eq. 10) and steady shallow groundwater (Montgomery & Dietrich 1994).
//
// The equation can be solved for one number: the root strength at which a patch just holds.
// We solve it for many plausible soils, count how often a given root strength is not enough,
// and keep the answers in a table indexed by slope, wetness and root strength. One table serves
// every cell of every hill, so painting a cut or moving through the years is a lookup.

export const G = 9.81, RHO_W = 1000;

// Basal area (m2), perimeter (m) of 25 measured slides. Schmidt et al. (2001), Table 2.
export const SCARS = [[59.1, 24.5], [132, 20.5], [75, 18.5], [42, 71.8], [30.9, 27.6], [72.2, 22.5], [31.6, 15.2], [7.4, 8.8], [14.4, 12.7],
  [34, 18], [44.9, 17.7], [11.4, 11], [5.6, 4.9], [40.2, 25.4], [179.2, 45.8], [35.8, 17.3], [51.3, 24.5], [139.4, 41], [210, 50],
  [65, 30.3], [105.9, 44.5], [98, 37], [135.3, 43.3], [132, 20.5], [75, 18.5]];

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
// Acklam's inverse normal, good to about 1e-9 relative error in the range used here.
export function probit(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const tail = q => (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  if (p < 0.02425) return tail(Math.sqrt(-2 * Math.log(p)));
  if (p > 0.97575) return -tail(Math.sqrt(-2 * Math.log(1 - p)));
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

export const SOIL = {
  depth: [0.5, 1.5],      // m, uniform
  phi: [36, 4],           // friction angle, degrees, normal
  cohesion: [0, 3],       // kPa, uniform
  density: [1600, 1900],  // kg/m3, uniform
  T: [65, 0.7],           // transmissivity m2/day, lognormal (median, sigma)
  patchy: 0.6,            // lognormal spread of root strength from place to place
};

export function drawSoils(count = 512, soil = SOIL) {
  const u = (r, p) => r[0] + (r[1] - r[0]) * p, out = [];
  for (let i = 1; i <= count; i++) {
    const h = [2, 3, 5, 7, 11, 13, 17].map(b => halton(i + 20, b));
    const [ab, per] = SCARS[Math.floor(h[5] * SCARS.length)];
    out.push({ z: u(soil.depth, h[0]), tanPhi: Math.tan(Math.min(50, Math.max(20, soil.phi[0] + soil.phi[1] * probit(h[1]))) * Math.PI / 180),
      cs: u(soil.cohesion, h[2]), rho: u(soil.density, h[3]), T: soil.T[0] * Math.exp(soil.T[1] * probit(h[4])), side: per / ab, patchy: Math.exp(soil.patchy * probit(h[6])) });
  }
  return out;
}

// Factor of safety for one soil. theta radians, qa = recharge (m/day) x upslope area per contour width (m), cr kPa.
export function safetyFactor(theta, qa, cr, s) {
  const M = Math.min(1, qa / (s.T * Math.max(1e-6, Math.sin(theta)))), g = G / 1000;
  const drive = s.rho * g * s.z * Math.sin(theta) * Math.cos(theta);
  const hold = (s.rho - M * RHO_W) * g * s.z * Math.cos(theta) ** 2 * s.tanPhi + s.cs + cr * s.patchy * s.side * s.z;
  return hold / Math.max(1e-9, drive);
}
// Root strength (kPa) at which that patch has a safety factor of exactly 1. Negative: holds without roots.
export function criticalRoot(theta, qa, s) {
  const M = Math.min(1, qa / (s.T * Math.max(1e-6, Math.sin(theta)))), g = G / 1000;
  const drive = s.rho * g * s.z * Math.sin(theta) * Math.cos(theta);
  const hold = (s.rho - M * RHO_W) * g * s.z * Math.cos(theta) ** 2 * s.tanPhi + s.cs;
  return (drive - hold) / (s.patchy * s.side * s.z);
}

const NT = 76, NX = 40, NC = 56, X0 = -2, X1 = 3, CMAX = 40;     // slope 0..75 deg, log10(qa), root strength
const cAt = j => CMAX * (j / (NC - 1)) ** 2;

export class HoldTable {
  constructor(soil = SOIL, count = 512) {
    const draws = drawSoils(count, soil), t = this.t = new Float32Array(NT * NX * NC);
    for (let a = 0; a < NT; a++) for (let b = 0; b < NX; b++) {
      const th = a * Math.PI / 180, qa = 10 ** (X0 + (X1 - X0) * b / (NX - 1)), o = (a * NX + b) * NC;
      for (const s of draws) {
        const c = criticalRoot(th, qa, s); if (!(c > 0)) continue;
        let j = Math.ceil(Math.sqrt(Math.min(1, c / CMAX)) * (NC - 1)); if (c <= cAt(j - 1)) j--;
        for (let q = 0; q < j; q++) t[o + q]++;
        if (c > CMAX) t[o + NC - 1]++;
      }
      for (let j = 0; j < NC; j++) t[o + j] /= draws.length;
    }
  }
  // Share of plausible soils in which this patch slides.
  p(theta, qa, cr) {
    let a = theta * 180 / Math.PI, b = (Math.log10(qa) - X0) / (X1 - X0) * (NX - 1), c = Math.sqrt(cr / CMAX) * (NC - 1);
    a = a < 0 ? 0 : a > NT - 1.001 ? NT - 1.001 : a; b = b < 0 ? 0 : b > NX - 1.001 ? NX - 1.001 : b; c = c < 0 ? 0 : c > NC - 1.001 ? NC - 1.001 : c;
    const ia = a | 0, ib = b | 0, ic = c | 0, fa = a - ia, fb = b - ib, fc = c - ic, t = this.t, o = (ia * NX + ib) * NC + ic, A = NX * NC;
    const m = q => t[q] + (t[q + 1] - t[q]) * fc;
    const lo = m(o) + (m(o + NC) - m(o)) * fb, hi = m(o + A) + (m(o + A + NC) - m(o + A)) * fb;
    return lo + (hi - lo) * fa;
  }
}
