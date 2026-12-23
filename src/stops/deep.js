// Stops 5 to 9: pulling away from the Sun through the Kuiper belt, heliopause and Oort cloud, then Alpha Centauri.
import { AU, DEG, logCurve, smoother, slerpDir, slerpQuat, lookQuat, quatFromBasis, quatApply, rotate, add, mul, curve, norm, cross, sub, dot, len } from '../core/math.js';
import { ANCHORS, ecliptic, EARTH_LON, ECL_NORTH } from '../core/space.js';
const toAC = norm(sub(ANCHORS.alphacen, ANCHORS.sun)), back = mul(toAC, -1);
// How far from the Sun. The wall of the heliopause is crossed at 120 AU, 34 s.
const r = logCurve([[23, 40.2 * AU], [25.4, 47 * AU], [28, 66 * AU], [30, 88 * AU], [31, 100 * AU], [32, 108 * AU], [33, 114 * AU], [34, 120 * AU], [35.2, 134 * AU], [36, 158 * AU], [37, 270 * AU], [38, 500 * AU], [39, 1100 * AU], [40.2, 4500 * AU], [41.5, 17000 * AU], [43, 52000 * AU], [44.4, 82000 * AU], [46.5, 98000 * AU], [47.6, 101500 * AU]]);
// The camera swings a quarter turn round the Sun on the way out, to the side of the heliopause (its nose is at ecliptic
// longitude 256, its tail at 76), so that it is crossed beside its flank and then seen side-on. Later it swings back.
const lon = curve([[23.6, 241.5], [27, 241], [29.3, 230], [31.4, 199], [33.6, 169], [36, 160], [38.5, 158], [42, 200], [44.5, 235], [46, 239.5]], 0, 0);
const lat = curve([[23.6, -8], [27, -17], [30, -31], [33.5, -41], [36, -43], [46, -42.6]], 0, 0);
const out = t => slerpDir(ecliptic(lon(t), lat(t)), toAC, smoother(43.5, 46, t));
// Mostly the camera looks back at the Sun. From 28.6 s it lets the Sun drift aside and looks along the wall towards its tail;
// once through (34 s) it turns along the wall's edge, keeping the edge in view, and rises back to the Sun by 37.8 s.
const alongLon = curve([[34.3, 64], [36.5, -14]], 0, 0), alongLat = curve([[34.3, -3], [35.6, -9], [36.5, -9]], 0, 0);
const wall = t => smoother(28.6, 31.8, t) * (1 - smoother(35.2, 37.8, t));
const gaze = t => slerpDir(mul(out(t), -1), ecliptic(alongLon(t), alongLat(t)), wall(t));

// --- Alpha Centauri framing. From beside the pair the Sun and Proxima have fixed true directions, about 60 degrees apart.
// So the view rolls and turns gently just before arriving, to hold the pair on the left and tiny Proxima on the right.
// (60 degrees apart means the Sun cannot also be in this picture.)
// Without this the wall would lie level across the picture for a second, like the horizon of a planet.
const ROLL = -28, roll = curve([[34, 0], [35.3, ROLL], [36.1, ROLL], [37.6, 0]], 0, 0), tilt = t => t > 34 && t < 37.6 ? rotate(ECL_NORTH, gaze(t), roll(t) * DEG) : ECL_NORTH;
const F = 540 / Math.tan(20.1 * DEG);
/** Direction in camera axes for a point on a 1920x1080 frame. */
const ray = (x, y) => norm([(x - 960) / F, (540 - y) / F, -1]);
const triad = (a, b) => { const x = norm(a), z = norm(cross(a, b)); return [x, cross(z, x), z]; };
const toProx = norm(sub(ANCHORS.proxima, ANCHORS.alphacen));
// The second point only sets the roll (the Sun itself ends up out of frame). This roll keeps the turn on to the Eagle
// Nebula close to the plane of the galaxy, so the Milky Way stays in view through the race that follows.
const C = triad(ray(1700, 540), ray(1805, 495)), W = triad(toProx, back);
/** Camera axes to world axes: Proxima exactly on its mark. */
const toWorld = v => [0, 1, 2].reduce((o, i) => add(o, mul(W[i], dot(C[i], v))), [0, 0, 0]);
const framed = quatFromBasis(toWorld([1, 0, 0]), toWorld([0, 1, 0]), toWorld([0, 0, 1]));
const straight = lookQuat(back, ECL_NORTH);
// The view turns gently from the Sun to the framing for Alpha Centauri just before arriving.
const TURN = 46.15, turning = t => slerpQuat(straight, framed, smoother(TURN, 48.5, t));
export const outward = {
  anchor: 'sun', offset: t => mul(out(t), r(t)),
  look: t => {
    if (t <= TURN) return { anchor: 'sun', offset: wall(t) > 0 ? add(mul(out(t), r(t)), mul(gaze(t), 1e22)) : [0, 0, 0], up: tilt(t) };
    const q = turning(t);
    return { anchor: 'sun', offset: mul(quatApply(q, [0, 0, -1]), 1e22), up: quatApply(q, [0, 1, 0]) };
  },
};
// The pair: where each star sits on the frame as the camera settles (49 s), and its distance along the view from the middle (AU).
const REST = 50, centre = toWorld(ray(505, 575));
const at = (x, y, depth) => { const d = toWorld(ray(x, y)); return sub(mul(d, (REST + depth) / dot(d, centre)), mul(centre, REST)); };
const sep = sub(at(640, 700, 9), at(385, 465, -9)), k = 23 / len(sep);      // true separation 23 AU
export const PAIR = { A: mul(sep, -0.45 * k * AU), B: mul(sep, 0.55 * k * AU) };
// The last stretch, from JOIN on, is flown from here alone: the camera is always P AU from the pair, with the pair in the
// direction `toPair`. The pair starts straight behind the camera, comes up at the left as one bright point about 47.6 s,
// grows and parts, rests, then falls back until it is one point again before the race to the Eagle Nebula begins.
export const JOIN = 46.9;
const WHOLE = len(sub(ANCHORS.alphacen, ANCHORS.sun)) / AU, D0 = WHOLE - r(JOIN) / AU;
// Where the pair sits on the frame, given for the view as it is before it starts turning on to the Eagle Nebula (path.js,
// 49.3 s). On screen that is: at rest at x 505, then a slow drift through the middle as the pair shrinks to a point. The
// drift is as far right as it takes for the distance from Earth not to run backwards while the camera falls back.
const mark = [[48, 470, 560], [49, 500, 574], [49.3, 506, 572], [49.5, 516, 569], [49.7, 557, 559], [49.9, 635, 536], [50.1, 701, 498], [50.3, 729, 446], [50.5, 714, 378], [50.7, 680, 292], [50.9, 641, 185], [51.1, 594, 56]];
const px = curve(mark.map(m => [m[0], m[1]])), py = curve(mark.map(m => [m[0], m[2]]));
// Until the view has nearly finished turning, the pair keeps its place among the stars and comes in from the left with them.
const still = t => t < 47.8 ? 48.05 : t < 48.3 ? 48.05 + (t - 47.8) ** 2 : t;
function aside(t) { const s = still(t); return quatApply(turning(s), ray(px(s), py(s))); }
function toPair(t) { return slerpDir(toAC, aside(t), smoother(46.85, 47.85, t)); }
// The leap itself: P as a share of the way to the point on that line of sight nearest the Sun. While the share only falls and the
// line only swings outward, the distance from the Sun can only grow, and it does so over most of a second instead of in a jerk.
const ARRIVED = 48.42, share = logCurve([[JOIN, D0 / WHOLE], [47.4, 0.625], [47.65, 0.59], [47.85, 0.39], [48.0, 0.21], [48.2, 0.088], [ARRIVED, 1350 / (WHOLE * dot(aside(ARRIVED), toAC))]], -0.017);
const P = t => t < ARRIVED ? share(t) * WHOLE * dot(toPair(t), toAC) : beside(t);
const beside = logCurve([[48.2, 6800], [48.42, 1350], [48.65, 330], [48.88, 100], [49.1, 54], [49.35, REST], [49.6, 53], [49.85, 80], [50.1, 260], [50.35, 1200], [50.6, 7000], [50.85, 32000], [51.1, 110000]], 0);
/** From 52.4 s on this must stay as it is: the race to the Eagle Nebula starts from here. */
const settled = mul(quatApply(framed, ray(430, 590)), -2000 * AU);
const acOffset = t => t >= 52.4 ? settled : add(mul(mul(toPair(t), -P(t) * AU), 1 - smoother(51.1, 52.4, t)), mul(settled, smoother(51.1, 52.4, t)));
export const alphacen = { anchor: 'alphacen', offset: acOffset, look: () => ({ anchor: 'alphacen', offset: [0, 0, 0], up: ECL_NORTH }) };
