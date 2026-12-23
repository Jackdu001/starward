// Stops 5 to 9: pulling away from the Sun through the Kuiper belt, heliopause and Oort cloud, then Alpha Centauri.
import { AU, DEG, logCurve, smoother, slerpDir, slerpQuat, lookQuat, quatFromBasis, quatApply, rotate, add, mul, curve, norm, cross, sub, dot, len } from '../core/math.js';
import { ANCHORS, ecliptic, EARTH_LON, ECL_NORTH } from '../core/space.js';
const toAC = norm(sub(ANCHORS.alphacen, ANCHORS.sun)), back = mul(toAC, -1);
// How far from the Sun. The wall of the heliopause is crossed at 120 AU, 34 s.
const r = logCurve([[23, 40.2 * AU], [25.4, 47 * AU], [28, 66 * AU], [30, 92.5 * AU], [31, 104 * AU], [32, 109.5 * AU], [33, 114 * AU], [34, 120 * AU], [35.2, 134 * AU], [36, 158 * AU], [37, 270 * AU], [38, 500 * AU], [39, 1100 * AU], [40.2, 4500 * AU], [41.5, 17000 * AU], [43, 52000 * AU], [44.4, 82000 * AU], [46.5, 98000 * AU], [47.6, 101500 * AU]]);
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
const TURN = 46.1, turning = t => slerpQuat(straight, framed, smoother(TURN, 48.5, t));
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
// The last stretch, from JOIN on, is flown from here alone, in two parts that melt into each other (47.408 to 47.828 s).
// First the leap away from the Sun, then the rush at the pair: the camera is P AU from it, with the pair in the direction `aside`.
export const JOIN = 46.4;
const WHOLE = len(sub(ANCHORS.alphacen, ANCHORS.sun)) / AU;
// Where the pair is as the camera sees it, in degrees (left and down are minus), for the view as it is before it starts turning on
// to the Eagle Nebula (path.js, 49.3 s). It comes in over the left edge at 47.77 s, over half a light year off, and
// grows out of a faint point as we rush at it. The later marks are places on the frame: at rest at x 505, then a slow drift
// through the middle as the pair shrinks to a point, as far right as it takes for the distance from Earth not to fall.
const seen = [[47.5, -66.44, -16], [47.6, -49.44, -12.2], [47.7, -36.44, -8.997], [47.8, -31.06, -5.974], [47.9, -27.3, -3.5], [48, -23.9, -2.6], [48.1, -21.32, -1.9], [48.2, -19.41, -1.5], [48.35, -18.08, -1.1],
  ...[[49, 500, 574], [49.3, 506, 572], [49.5, 516, 569], [49.7, 557, 559], [49.9, 635, 536], [50.1, 701, 498], [50.3, 729, 446], [50.5, 714, 378], [50.7, 680, 292], [50.9, 641, 185], [51.1, 594, 56]].map(([t, x, y]) => { const v = ray(x, y); return [t, Math.atan2(v[0], -v[2]) / DEG, Math.asin(v[1]) / DEG]; })];
const yaw = curve(seen.map(m => [m[0], m[1]])), pitch = curve(seen.map(m => [m[0], m[2]]));
const aside = t => { const y = yaw(t) * DEG, p = pitch(t) * DEG; return quatApply(turning(t), [Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)]); };
// These numbers were found by trying about three thousand routes and keeping the one whose speed and direction change most gently, on
// which near things stream across the frame one way, the Sun leaves without a jerk and the pair only ever slows down on its way in
// (tools/check-path.mjs holds it to all of these). Change one and find the others anew.
// The leap: how far from the Sun, and how many degrees round it the camera swings out to the side. The view is turning away
// from the Sun meanwhile; the swing holds the Sun back just enough that it slides out of the picture one way, ever faster, while
// it and its cloud shrink. Where the Sun is on the frame depends on the turn and on this swing alone, so change them together.
const far = logCurve([[JOIN, r(JOIN) / AU], [46.7, 102000], [46.9, 113000], [47.1, 136000], [47.3, 168676.643], [47.5, 208429.768], [47.7, 268642], [47.8, 270479]], 0.036);
const swing = curve([[JOIN, 0], [46.5, 0.26], [46.6, 1.14], [46.7, 2.74], [46.8, 5.08], [46.9, 8.11], [47, 11.65], [47.1, 15.23], [47.2, 17.92], [47.3, 19.15], [47.4, 18.42], [47.5, 16.31], [47.7, 9.5], [47.8, 6.43]], 0);
const side = norm(sub(mul(toAC, dot(aside(47.7), toAC)), aside(47.7)));
const leap = t => { const a = swing(t) * DEG, d = far(t); return add(mul(toAC, d * Math.cos(a) - WHOLE), mul(side, d * Math.sin(a))); };
const P = logCurve([[47.3, 208260], [47.5, 94875], [47.7, 45383], [47.8, 30860], [47.9, 19061], [48, 11846], [48.1, 8106], [48.2, 5072], [48.3, 2900], [48.42, 1400], [48.65, 330], [48.88, 100], [49.1, 54], [49.35, REST], [49.6, 53], [49.85, 80], [50.1, 260], [50.35, 1200], [50.6, 7000], [50.85, 32000], [51.1, 110000]], undefined, 0);
const flown = t => { const w = smoother(47.408, 47.828, t); return add(w < 1 ? mul(leap(t), (1 - w) * AU) : [0, 0, 0], w > 0 ? mul(aside(t), -P(t) * w * AU) : [0, 0, 0]); };
/** From 52.4 s on this must stay as it is: the race to the Eagle Nebula starts from here. */
const settled = mul(quatApply(framed, ray(430, 590)), -2000 * AU);
const acOffset = t => t >= 52.4 ? settled : add(mul(flown(t), 1 - smoother(51.1, 52.4, t)), mul(settled, smoother(51.1, 52.4, t)));
export const alphacen = { anchor: 'alphacen', offset: acOffset, look: () => ({ anchor: 'alphacen', offset: [0, 0, 0], up: ECL_NORTH }) };
