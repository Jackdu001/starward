// Stops 5 to 9: pulling away from the Sun through the Kuiper belt, heliopause and Oort cloud, then Alpha Centauri.
import { AU, DEG, logCurve, smoother, slerpDir, slerpQuat, lookQuat, quatFromBasis, quatApply, add, mul, curve, norm, cross, sub, dot, len } from '../core/math.js';
import { ANCHORS, ecliptic, EARTH_LON, ECL_NORTH } from '../core/space.js';
const toAC = norm(sub(ANCHORS.alphacen, ANCHORS.sun)), toPluto = ecliptic(EARTH_LON + 2, -8), back = mul(toAC, -1);
const r = logCurve([[23, 40.2 * AU], [25.4, 47 * AU], [28, 66 * AU], [30, 82 * AU], [32.2, 106 * AU], [34, 120 * AU], [35.6, 136 * AU], [38, 320 * AU], [41, 7000 * AU], [44, 80000 * AU], [47.4, 100000 * AU], [48.4, 101000 * AU], [50, 104000 * AU]]);

// --- Alpha Centauri framing. From beside the pair the Sun and Proxima have fixed true directions, about 60 degrees apart.
// So the view rolls and turns gently just before arriving, to hold the pair on the left and tiny Proxima on the right.
// (60 degrees apart means the Sun cannot also be in this picture.)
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
const turning = t => slerpQuat(straight, framed, smoother(46.5, 49.15, t));
export const outward = {
  anchor: 'sun', offset: t => mul(slerpDir(toPluto, toAC, smoother(23.6, 35, t)), r(t)),
  look: t => {
    if (t <= 46.5) return { anchor: 'sun', offset: [0, 0, 0], up: ECL_NORTH };
    const q = turning(t);
    return { anchor: 'sun', offset: mul(quatApply(q, [0, 0, -1]), 1e22), up: quatApply(q, [0, 1, 0]) };
  },
};

// The pair: where each star sits on the frame as the camera settles (49 s), and its distance along the view from the middle (AU).
const REST = 50, centre = toWorld(ray(505, 575));
const at = (x, y, depth) => { const d = toWorld(ray(x, y)); return sub(mul(d, (REST + depth) / dot(d, centre)), mul(centre, REST)); };
const sep = sub(at(640, 700, 9), at(385, 465, -9)), k = 23 / len(sep);      // true separation 23 AU
export const PAIR = { A: mul(sep, -0.45 * k * AU), B: mul(sep, 0.55 * k * AU) };
// The camera looks back at the Sun as it flies out, so the pair stays behind it until it has gone past them, and the travel
// leg in path.js gets there only at its very end. So from 48.3 s the offset is worked backwards from where the stars should
// be: on their marks, P AU away, first as one faint point and then growing and parting. (Camera a few hundred AU past them.)
const P = logCurve([[48.3, 620], [48.4, 400], [48.5, 235], [48.6, 142], [48.7, 90], [48.8, 63], [48.9, 52], [49.0, REST], [49.7, REST], [50.1, 2000]]);
const px = curve([[48, 505], [49, 505], [50.4, 430]]), py = curve([[48, 575], [50.4, 590]]);
// How much of the leg into Alpha Centauri is still to go. This repeats leg() in path.js (47.75-49.0 s, 3000 and 45 AU):
// keep the two in step.
const stay = mul(centre, -REST * AU), done = curve([[47.75, 0], [49.0, 1]], 0, 0);
const L = len(sub(add(ANCHORS.alphacen, stay), add(ANCHORS.sun, mul(toAC, r(47.75))))), U = Math.log(L / (3000 * AU) + 1), V = Math.log(L / (45 * AU) + 1);
const toGo = t => { if (t >= 49) return 0; const s = done(t), a = 3000 * Math.expm1(U * s), b = 45 * Math.expm1(V * (1 - s)); return b / (a + b); };
const AC_SUN = len(sub(ANCHORS.alphacen, ANCHORS.sun));
function acOffset(t) {
  const d = quatApply(turning(t), ray(px(t), py(t))), rem = Math.min(toGo(t), 0.999);
  const plain = mul(d, -P(t) * AU), w = smoother(48.04, 48.3, t);
  if (w <= 0) return plain;
  const exact = mul(add(mul(d, P(t) * AU), mul(back, rem * (AC_SUN - r(t)))), -1 / (1 - rem));
  return add(mul(plain, 1 - w), mul(exact, w));
}
export const alphacen = { anchor: 'alphacen', offset: acOffset, look: () => ({ anchor: 'alphacen', offset: [0, 0, 0], up: ECL_NORTH }) };
