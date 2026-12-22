// Staging for the moves between stops. The camera covers millions of kilometres in a fraction of a second there, so a body
// would leave the picture in a blink and arrive as a speck, with empty sky in between. For those moments the body's
// place and size ON SCREEN follow hand-set keys, joined to the true view at both ends. Its face and lighting are held.
import { state } from '../core/path.js';
import { curve, smooth, quatApply, quatInv, norm, len, mul, cross, dot, DEG } from '../core/math.js';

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
  const s0 = state(te), rel0 = anchorRel(s0), p0 = onScreen(s0, rel0, R), k = curve, all = [[te, ...p0], ...keys];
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
/** Vesta's arrival. It must only ever grow on screen from 11.6 to 16.2 s; src/zones/planets-check.js tests that. The true view is
 *  still a speck until 12.7 s and then balloons, so the keys carry it until both agree. */
export const VESTA_IN = { keys: [[11.6, 1640, 470, 6], [12.0, 1440, 498, 22], [12.4, 1205, 518, 58], [12.8, 990, 533, 122], [13.15, 865, 541, 184], [13.5, 798, 543, 222]], join: [13.05, 13.5] };
