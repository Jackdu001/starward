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
  [57, 2.5, 1.0, 60, 0, 0.2], [60, 1.8, 0.2, 21, 1.88, 0.07], [64, 1.0, -0.5, 10.8, 1.0, -0.14], [66.6, 0.1, 0.55, 5.6, 0.0, 1.55],
  [68.9, -0.38, 1.55, 2.35, -0.55, 1.93], [71.6, -0.2, 1.05, 3.45, 1.19, 1.63], [74.4, 0.85, 1.0, 3.05, 0.84, 1.6],
  [77, -0.3, 0.5, 8, -1.06, 0.7], [79.2, -0.2, 0.8, 10, -1.27, 0.58], [83, 0.5, 2.5, 17, 0, 0.3]];
const c = [1, 2, 3, 4, 5].map(i => curve(KEYS.map(k => [k[0], k[i]])));
export const pillars = { anchor: 'm16', offset: t => toWorld(c[0](t), c[1](t), c[2](t)), look: t => ({ anchor: 'm16', offset: toWorld(c[3](t), c[4](t), 0), up: UPV }) };
