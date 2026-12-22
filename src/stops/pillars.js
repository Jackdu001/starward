// Stop 10. Offsets in light years in a frame seen from Earth: right, up, and toward Earth.
import { LY, DEG, curve, inBasis, norm, cross, rotate, mul } from '../core/math.js';
import { galactic, EQ_NORTH } from '../core/space.js';
export const FWD = galactic(16.96, 0.81);                       // from Earth into the scene
export const ROLL = 0;                                          // degrees, matches the photos' "up"
const r0 = norm(cross(FWD, EQ_NORTH)), u0 = cross(r0, FWD);
export const RIGHT = rotate(r0, FWD, ROLL * DEG), UPV = rotate(u0, FWD, ROLL * DEG), BACK = mul(FWD, -1);
export const FRAME = [RIGHT, UPV, BACK];
export const toWorld = (x, y, z) => mul(inBasis(FRAME, x, y, z), LY);
// time, camera x, y, z, then aim x, y (aim z = 0)
export const KEYS = [
  [57, 2.5, 1.0, 60, 0, 0.6], [60, 1.8, 0.8, 21, 0, 0.5], [64, 0.9, 0.2, 10.5, -0.3, 0.2], [67, -0.5, 0.9, 6.4, -0.9, 0.9],
  [70, -1.1, 1.7, 4.4, -1.0, 1.6], [73, -0.7, 1.7, 3.3, -0.8, 1.5], [75.5, 0.0, 1.2, 4.2, -0.4, 1.0], [79, 0.6, 0.8, 9.5, 0, 0.4], [83, 1.0, 2.5, 17, 0, 0.3]];
const c = [1, 2, 3, 4, 5].map(i => curve(KEYS.map(k => [k[0], k[i]])));
export const pillars = { anchor: 'm16', offset: t => toWorld(c[0](t), c[1](t), c[2](t)), look: t => ({ anchor: 'm16', offset: toWorld(c[3](t), c[4](t), 0), up: UPV }) };
