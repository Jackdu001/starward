// Stop 1 and the landing of stop 12. Camera offset from the crossing, and where it looks.
import { KM, LY, logCurve, smoother, add, sub, mul, norm, slerpDir } from '../core/math.js';
import { enu, UP, NORTH, ANCHORS } from '../core/space.js';
import { galaxy } from './galaxy.js';
export const VIEW = { e: 52, n: -48, u: 44, aim: [-8, 19, 15] };       // rooftop spot by the station, looking north-west
const start = enu(VIEW.e, VIEW.n, VIEW.u), aim = enu(...VIEW.aim);
// Slowest between 1.5 and 3 km, so the cloud deck is seen and flown through.
const climb = logCurve([[4, VIEW.u], [4.6, 82], [5.15, 420], [5.65, 1400], [6.3, 3300], [6.75, 22 * KM], [7.25, 600 * KM], [8.6, 38000 * KM], [10, 48000 * KM], [12, 60000 * KM]], 0);
// The dive: from the galaxy view straight down to the rooftop, turning slowly from "above the galaxy" to "above Tokyo".
export const DIVE = 90.8;
const far = add(ANCHORS.gc, galaxy.offset(DIVE)), farDir = norm(far), farD = Math.hypot(...far);
const fall = logCurve([[DIVE, farD], [91.6, 3e4 * LY], [92.6, 0.02 * LY], [93.6, 90000 * KM], [94.05, 600 * KM], [94.4, 22 * KM], [94.75, 3300], [95.1, 1400], [95.35, 300], [95.55, 100], [96, VIEW.u]], 0, 0);
export const HEADING = norm(enu(VIEW.aim[0] - VIEW.e, VIEW.aim[1] - VIEW.n, 0));   // which way the rooftop view faces
/** "Up" on screen while looking straight down: the rooftop heading near the ground, north from space. */
export const topUp = t => slerpDir(HEADING, NORTH, t < 50 ? smoother(5.9, 8.6, t) : 1 - smoother(92.9, 94.6, t));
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
