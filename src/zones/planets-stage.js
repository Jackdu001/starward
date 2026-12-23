// Staging for the moves between stops. The camera covers millions of kilometres in a fraction of a second there, so a body
// would leave the picture in a blink and arrive as a speck, with empty sky in between. For those moments the body's
// place and size ON SCREEN follow hand-set keys, joined to the true view at both ends. Its face and lighting are held.
import { state as at, rel } from '../core/path.js';
import { add, curve, smooth, quatApply, quatInv, norm, len, mul, cross, dot, DEG, KM } from '../core/math.js';

const focal = s => 540 / Math.tan(s.fov * DEG / 2);                 // in 1080-line pixels
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const between = (a, b) => { const c = cross(a, b), q = [c[0], c[1], c[2], 1 + dot(a, b)], n = Math.hypot(...q) || 1; return q.map(v => v / n); };
const rayCam = (s, x, y) => norm([(x - 960) / focal(s), (540 - y) / focal(s), -1]);
/** Where a camera-relative vector (metres) falls: [x, y, radius] in 1920x1080 pixels, or null behind the camera. */
export function onScreen(s, v, R) {
  const c = quatApply(quatInv(s.q), v); if (c[2] >= -0.05 * len(v)) return null;
  const f = focal(s); return [960 + c[0] / -c[2] * f, 540 - c[1] / -c[2] * f, R / len(v) * f];
}
const keyed = keys => { const f = [1, 2, 3].map(i => curve(keys.map(k => [k[0], i === 3 ? Math.log(k[i]) : k[i]]))); return t => [f[0](t), f[1](t), Math.exp(f[2](t))]; };

/** Coming into view: follows the keys [t, x, y, radiusPx], then hands over to the true view between t0 and t1.
 *  Returns { v: where to put it (camera-relative metres), seen: the vector its picture is made from, q: ray rotation, p } */
export function arrive(keys, t0, t1) {
  const k = keyed(keys);
  return (s, rel, R) => {
    const t = s.t; if (t >= t1) return { v: rel, seen: rel, q: null };
    const a = k(t), real = onScreen(s, rel, R), w = real ? smooth(t0, t1, t) : 0;
    const p = w > 0 ? [a[0] + (real[0] - a[0]) * w, a[1] + (real[1] - a[1]) * w, a[2] * Math.pow(Math.max(real[2], 1e-3) / a[2], w)] : a;
    const cam = rayCam(s, p[0], p[1]), dir = quatApply(s.q, cam), d = R * focal(s) / p[2], to = norm(rel);
    return { v: mul(dir, d), seen: mul(to, d), q: between(dir, to), p };
  };
}
/** Leaving: from the true view at time te, then along the keys [t, x, y, radiusPx]. anchorRel(state) gives the true vector. */
export function leave(te, anchorRel, R, keys) {
  const s0 = at(te), rel0 = anchorRel(s0), p0 = onScreen(s0, rel0, R), k = curve, all = [[te, ...p0], ...keys];
  const f = [1, 2, 3].map(i => k(all.map(q => [q[0], i === 3 ? Math.log(q[i]) : q[i]]), 0));
  const c0 = norm(quatApply(quatInv(s0.q), rel0));
  const move = s => {
    const p = [f[0](s.t), f[1](s.t), Math.exp(f[2](s.t))], cam = rayCam(s, p[0], p[1]), d = R * focal(s) / p[2];
    const q = qmul(s0.q, qmul(between(cam, c0), quatInv(s.q))), v = mul(quatApply(s.q, cam), d);
    return { v, seen: quatApply(q, v), q, p };
  };
  move.te = te; move.p0 = p0; move.s0 = s0;
  return move;
}
/** Camera position and screen axes at time t. */
export function view(t) {
  const s = at(t), f = quatApply(s.q, [0, 0, -1]), r = quatApply(s.q, [1, 0, 0]), u = quatApply(s.q, [0, 1, 0]);
  /** World direction through a point of the 1920x1080 picture. */
  const ray = (x, y) => { const k = 2 * Math.tan(s.fov * DEG / 2) / 1080; return norm(add(f, add(mul(r, (x - 960) * k), mul(u, (540 - y) * k)))); };
  return { s, f, r, u, ray };
}
export const from = (t, anchor) => mul(rel(at(t), anchor), -1);           // camera position seen from a body
/** Venus stands where the shot wants it, relative to Mars: set from the settled view, not from one the camera is still turning through. */
export const venusPlace = () => add(from(11.24, 'mars'), mul(view(11.24).ray(1824.2, 261.4), 164039 * KM));

/** The arrivals. Each body must only ever grow on screen, and evenly: src/zones/planets-check.js tests that. The true view is still
 *  a speck when the camera is nearly there and then balloons, so the keys carry the body until both agree in place and size. */
export const MARS_IN = { keys: [[9.6, 2250, 800, 4], [10.0, 1800, 680, 14.3], [10.35, 1505, 596, 43], [10.55, 1370, 566, 81], [10.75, 1255, 556, 150], [10.9, 1185, 563, 220], [11.05, 1134, 585, 279], [11.2, 1114, 598, 312]], join: [11.06, 11.25] };
export const VENUS_IN = { keys: [[9.6, 2250, 120, 2.4], [10.0, 1790, 200, 8], [10.35, 1650, 255, 19], [10.65, 1655, 276, 33], [10.9, 1735, 274, 45.5], [11.05, 1787, 266, 51.5], [11.2, 1818, 261.5, 54.6]], join: [11.08, 11.24] };
export const PLUTO_IN = { keys: [[19.65, 1008, 540, 8], [20.0, 997, 540, 14.2], [20.35, 978, 540, 25], [20.9, 937, 541, 61], [21.25, 893, 540, 119], [21.4, 870, 540.5, 154], [21.55, 850, 541.5, 185], [21.7, 838, 542, 205], [21.85, 834, 542.2, 214]], join: [21.45, 21.8] };
export const VESTA_IN = { keys: [[11.6, 1640, 470, 6], [12.0, 1440, 498, 22], [12.4, 1205, 518, 58], [12.8, 990, 533, 122], [13.15, 865, 541, 184], [13.5, 798, 543, 222]], join: [13.05, 13.5] };
