// Stop 1 and the landing of stop 12. Camera offset from the crossing, and where it looks.
import { KM, LY, logCurve, smoother, add, sub, mul, norm, slerpDir } from '../core/math.js';
import { enu, UP, NORTH, ANCHORS } from '../core/space.js';
import { galaxy } from './galaxy.js';
export const VIEW = { e: 52, n: -48, u: 44, aim: [-6, 8, 2] };       // rooftop spot by the station, looking north-west
const start = enu(VIEW.e, VIEW.n, VIEW.u), aim = enu(...VIEW.aim);
const climb = logCurve([[4, VIEW.u], [4.6, 90], [5.5, 9 * KM], [7.2, 1500 * KM], [8.6, 38000 * KM], [10, 48000 * KM], [12, 60000 * KM]], 0);
// The dive: from the galaxy view straight down to the rooftop, turning slowly from "above the galaxy" to "above Tokyo".
export const DIVE = 90.8;
const far = add(ANCHORS.gc, galaxy.offset(DIVE)), farDir = norm(far), farD = Math.hypot(...far);
const fall = logCurve([[DIVE, farD], [91.6, 3e4 * LY], [92.6, 0.02 * LY], [93.6, 90000 * KM], [94.3, 900 * KM], [94.9, 6 * KM], [95.45, 74], [96, VIEW.u]], 0, 0);
export const HEADING = norm(enu(VIEW.aim[0] - VIEW.e, VIEW.aim[1] - VIEW.n, 0));   // which way the rooftop view faces
/** "Up" on screen while looking straight down: the rooftop heading near the ground, north from space. */
export const topUp = t => slerpDir(HEADING, NORTH, t < 50 ? smoother(5, 8.6, t) : 1 - smoother(93, 95.2, t));
const at = (h, s) => add(enu(VIEW.e * (1 - s), VIEW.n * (1 - s), 0), mul(UP, h));
export const shibuya = {
  anchor: 'crossing',
  offset: t => t <= 4 ? start : at(climb(t), smoother(4.2, 6.2, t)),
  look: () => ({ anchor: 'crossing', offset: aim, up: UP }),
};
export const landing = {
  anchor: 'crossing',
  offset: t => t >= 96 ? start : t < 94 ? mul(slerpDir(farDir, UP, smoother(90.9, 93.3, t)), fall(t)) : at(fall(t), 1 - smoother(94.3, 96, t)),
  look: () => ({ anchor: 'crossing', offset: aim, up: UP }),
};
