// Where everything is. World axes are galactic: +x to the galaxy's centre, +z to its north pole. Metres.
// Every position is "anchor + offset", because one number cannot hold a metre and 100,000 light years at once.
import { AU, LY, KM, DEG, add, sub, mul, norm, cross, inBasis, rotate } from './math.js';
export const R_EARTH = 6371 * KM, LAT = 35.6595, LON = 139.7005;
const E2G = [[-0.0548755604, 0.4941094279, -0.8676661490], [-0.8734370902, -0.4448296300, -0.1980763734], [-0.4838350155, 0.7469822445, 0.4559837762]];
export const galactic = (l, b) => [Math.cos(b * DEG) * Math.cos(l * DEG), Math.cos(b * DEG) * Math.sin(l * DEG), Math.sin(b * DEG)];
export const equatorial = (ra, dec) => inBasis(E2G, ...galactic(ra, dec));
const eps = 23.4393 * DEG;
export const ecliptic = (lon, lat) => { const v = galactic(lon, lat); return inBasis(E2G, v[0], v[1] * Math.cos(eps) - v[2] * Math.sin(eps), v[1] * Math.sin(eps) + v[2] * Math.cos(eps)); };
export const ECL_NORTH = ecliptic(0, 90), EQ_NORTH = equatorial(0, 90);

// A late evening in the second half of May: the night sky over Tokyo then faces outward, away from the Sun.
const LST = 220;
export const UP = equatorial(LST, LAT), EAST = norm(cross(EQ_NORTH, UP)), NORTH = cross(UP, EAST), SOUTH = mul(NORTH, -1);
/** City axes for three.js: x east, y up, z south. */
export const CITY = [EAST, UP, SOUTH];
export const enu = (e, n, u) => inBasis([EAST, NORTH, UP], e, n, u);
export const EARTH_LON = 239.5;                          // Earth's direction from the Sun on that date
export const OUT = ecliptic(EARTH_LON, 0);               // straight away from the Sun
const earth = mul(UP, -R_EARTH), sun = sub(earth, mul(OUT, AU));
/** Point at distance d from Earth and r from the Sun (both in AU), in the plane of the planets. */
const between = (d, r, side = 1) => { const a = Math.acos((r * r - 1 - d * d) / (2 * d)); return add(earth, mul(rotate(OUT, ECL_NORTH, side * a), d * AU)); };
const nadir = mul(UP, -1);
export const ANCHORS = {
  crossing: [0, 0, 0], earth, sun,
  moon: add(earth, mul(rotate(nadir, norm(add(mul(NORTH, 0.95), mul(EAST, 0.3))), -15.2 * DEG), 384400 * KM)),
  mars: between(0.62, 1.524),
  vesta: between(1.60, 2.50),
  pluto: add(sun, mul(ecliptic(EARTH_LON + 2, -8), 39.5 * AU)),
  alphacen: add(sun, mul(galactic(315.73, -0.68), 4.344 * LY)),
  proxima: add(sun, mul(galactic(313.94, -1.93), 4.246 * LY)),
  m16: add(sun, mul(galactic(16.96, 0.81), 5700 * LY)),
  gc: add(sun, mul(galactic(359.94, -0.05), 26000 * LY)),
};
/** Vector in metres from (anchor a, offset ao) to (anchor b, offset bo). Exact when both share an anchor. */
export const between2 = (a, ao, b, bo = [0, 0, 0]) => a === b ? sub(bo, ao) : add(sub(ANCHORS[b], ANCHORS[a]), sub(bo, ao));
