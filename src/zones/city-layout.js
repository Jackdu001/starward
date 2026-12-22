// The street plan round the crossing, checked against OpenStreetMap. East/north metres.
import { en } from './city-common.js';
// Crosswalks: [ax, az, bx, bz, width]. Four sides, one long diagonal, one corner link.
export const WALKS = [
  [-26, 11, -9.5, 11.5, 7.5], [-27.5, 11, -29.5, -8, 9], [-19, -15, 10.5, -22, 10], [26.8, 3.5, 23.2, -17, 8.5], [3.5, 18.5, 21, 15.5, 8], [-5, 13.5, 15.5, -14.5, 9.5],
].map(([a, b, c, d, w]) => ({ a: en(a, b), b: en(c, d), w }));
// Roads leaving the crossing: centre line from the stop line outwards, and half width.
export const ROADS = [
  { pts: [[-32, 2], [-70, 4], [-86, -3], [-120, -15], [-170, -30]], hw: 9 },        // west, to Dogenzaka
  { pts: [[11, 22], [16, 40], [28, 103], [30, 170], [31, 240]], hw: 9 },            // north, Koen-dori
  { pts: [[-6, -23], [-14, -36], [-21, -60], [-20, -150], [-20, -240]], hw: 10 },   // south, past the station
  { pts: [[32, -7], [55, -8], [95, -8], [140, -2], [240, 4]], hw: 8 },              // east, under the railway
  { pts: [[-170, 128], [-60, 108], [28, 103], [60, 97], [150, 86], [240, 80]], hw: 7, cross: true },
  { pts: [[-72, 6], [-68, 60], [-45, 117], [-30, 170]], hw: 3, cross: true },
  { pts: [[-70, -2], [-72, -40], [-95, -90], [-110, -160]], hw: 3, cross: true },
].map(r => ({ ...r, pts: r.pts.map(p => en(...p)) }));
export const BOXROAD = [[-30, 17], [-14, 19], [3, 23], [21, 21], [31, 9], [32, -16], [20, -23], [11, -27], [-19, -21], [-33, -13], [-34, 8]].map(p => en(...p));
export const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
export const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k); };
/** Distance to the nearest kerb: negative on the roadway, positive on the pavement. */
export function kerb(x, z) {
  let d = 1e9; for (const r of ROADS) for (let i = 1; i < r.pts.length; i++) d = Math.min(d, segDist(x, z, r.pts[i - 1], r.pts[i]) - r.hw);
  let e = 1e9; for (let i = 0; i < BOXROAD.length; i++) e = Math.min(e, segDist(x, z, BOXROAD[i], BOXROAD[(i + 1) % BOXROAD.length]));
  return Math.min(d, inPoly(x, z, BOXROAD) ? -e : e);
}
/** Point a given distance along a road, with its direction outwards. */
export function along(r, s) {
  for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= l || i === r.pts.length - 1) { const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { p: [a[0] + d[0] * s, a[1] + d[1] * s], d }; } s -= l; }
}
