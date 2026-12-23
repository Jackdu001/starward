// The one camera move. state(t) is a pure function of time: position (anchor + offset), direction, zoom, counter.
import { AU, LY, KM, DEG, add, sub, mul, len, norm, dot, cross, rotate, curve, smooth, smoother, slerpQuat, slerpDir, lookQuat, quatApply, quatFromBasis, lerp } from './math.js';
import { ANCHORS, between2, NORTH, UP } from './space.js';
import { shibuya, landing, topUp, DIVE } from '../stops/shibuya.js';
import { mars, vesta, pluto } from '../stops/planets.js';
import { outward, alphacen, JOIN } from '../stops/deep.js';
import { pillars } from '../stops/pillars.js';
import { galaxy } from '../stops/galaxy.js';
export const DURATION = 97, FPS = 60, FRAMES = 5820;

/** Travel leg from stop a to stop b. ra, rb: roughly how close the camera is to each. mid: [time, fraction of the way] keys.
 *  It leaves and arrives exponentially, so it speeds up and brakes smoothly across many powers of ten. */
const leg = (a, b, t0, t1, ra, rb, mid = []) => {
  const L = len(between2(a.anchor, a.offset(t0), b.anchor, b.offset(t1))), U = Math.log(L / ra + 1), V = Math.log(L / rb + 1);
  const ratio = s => (ra * Math.expm1(U * s)) / (rb * Math.expm1(V * (1 - s)));          // done : still to go
  const solve = w => { let lo = 0, hi = 1; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; ratio(m) < w / (1 - w) ? lo = m : hi = m; } return lo; };
  const s = curve([[t0, 0], ...mid.map(([t, w]) => [t, solve(w)]), [t1, 1]], 0, 0);
  return { a, b, t0, t1, ratio: t => ratio(s(t)) };
};
/** The same leg with a later start: keys are [time, log of how much of the leg is let through]; 0 means all of it. */
const held = (g, keys) => { const k = curve(keys, 0, 0), end = keys.at(-1)[0]; return { ...g, ratio: t => t >= end ? g.ratio(t) : g.ratio(t) * Math.exp(k(t)) }; };
/** The same leg, but leaving along the way we came in and only then climbing out of the disk: the straight line would first carry us
 *  back toward the Sun, and the counter with it. keys: [light years from a, degrees off the line from a to Earth]; past the last key it is the straight line. */
const climb = (g, keys) => { const k = curve(keys.map(([d, a]) => [Math.log(d * LY), a * Math.PI / 180])), start = Math.log(keys[0][0] * LY), end = Math.log(keys.at(-1)[0] * LY); return { ...g, bend(p) {
  const v = between2(g.a.anchor, [0, 0, 0], p.anchor, p.off), home = norm(between2(g.a.anchor, [0, 0, 0], 'earth', [0, 0, 0])), d = Math.log(len(v)), now = Math.acos(dot(home, v) / len(v)), w = smooth(start, start + 1, d) * (1 - smooth(end - 0.9, end, d));
  return w > 0 ? { anchor: p.anchor, off: add(p.off, sub(rotate(v, norm(cross(home, v)), (k(d) - now) * w), v)) } : p;
} }; };
const legs = [
  leg(shibuya, mars, 9.25, 11.15, 48000 * KM, 14000 * KM),
  leg(mars, vesta, 11.3, 13.2, 14000 * KM, 1500 * KM),
  leg(vesta, pluto, 16.3, 21.6, 700 * KM, 8000 * KM, [[18, 0.02], [19.8, 0.765]]),
  leg(pluto, outward, 23.6, 27, 5000 * KM, 0.5 * AU),
  { a: outward, b: alphacen, t0: JOIN, t1: JOIN },          // same place on both sides of the join: alphacen.offset flies the rest
  held(leg(alphacen, pillars, 49.3, 60.5, 45 * AU, 25 * LY, [[50.3, 0.0015], [54, 0.19], [57, 0.86]]), [[50, -16], [50.6, -9], [51, -3.6], [51.4, -1.3], [51.9, -0.25], [52.4, 0]]),
  climb(leg(pillars, galaxy, 79.2, 87, 12 * LY, 30000 * LY, [[82.6, 0.12], [84.4, 0.6]]), [[10.5, 5], [20, 14], [40, 30], [80, 47], [160, 63.9], [320, 76.1], [500, 80.1], [700, 81.8], [1000, 82.2], [1600, 81.1], [2400, 78.2], [3500, 73.7], [5000, 67.8], [8000, 58.5], [16000, 50.6], [36000, 48]]),
  { a: galaxy, b: landing, t0: DIVE, t1: DIVE + 0.6, ratio: t => { const w = smoother(DIVE, DIVE + 0.6, t); return w / (1 - w); } },
];
function place(t) {
  let cur = shibuya;
  for (const g of legs) {
    if (t <= g.t0) return { anchor: cur.anchor, off: cur.offset(t) };
    if (t < g.t1) {
      const R = g.ratio(t), ao = g.a.offset(t), bo = g.b.offset(t);
      const p = R < 1
        ? { anchor: g.a.anchor, off: add(ao, mul(between2(g.a.anchor, ao, g.b.anchor, bo), R / (1 + R))) }
        : { anchor: g.b.anchor, off: add(bo, mul(between2(g.b.anchor, bo, g.a.anchor, ao), 1 / (1 + R))) };
      return g.bend ? g.bend(p) : p;
    }
    cur = g.b;
  }
  return { anchor: cur.anchor, off: cur.offset(t) };
}
// What the camera looks at. Each entry blends in between its two times.
const at = (anchor, offset = [0, 0, 0], up = UP) => () => ({ anchor, offset, up });
const looks = [
  { t0: -1, t1: 0, look: shibuya.look },
  { t0: 4.0, t1: 6.4, look: t => ({ anchor: 'earth', offset: [0, 0, 0], up: topUp(t) }) },
  { t0: 9.2, t1: 11.2, look: mars.look, hold: t => Math.max(t, 11.2) },
  { t0: 11.2, t1: 13.2, look: vesta.look, hold: t => t < 13 ? 13.3 : t < 13.6 ? 13.3 + (t - 13) ** 2 / 1.2 : t },
  { t0: 16.2, t1: 18.0, look: pluto.look },
  { t0: 23.5, t1: 27.2, look: outward.look },
  { t0: 49.3, t1: 54.5, look: pillars.look },
  { t0: 81, t1: 85.6, look: galaxy.look, live: true },          // live: the camera keeps following the Pillars while it turns to the galaxy
  { t0: 90.5, t1: 92.0, look: t => ({ anchor: 'earth', offset: [0, 0, 0], up: slerpDir([1, 0, 0], topUp(t), smoother(90.6, 92.7, t)) }) },   // one look all the way home, so the Sun and Earth stay in the middle
  { t0: 94.6, t1: 96, look: landing.look },
];
const fov = curve([[0, 44], [4, 44], [7, 40], [48, 40], [56, 42], [62, 38], [80, 38], [88, 40], [91, 40], [94, 40], [96, 44], [97, 44]]);
// When a new look starts, the old one is frozen, so flying past something never whips the camera round.
const frozen = [];
// hold: while the camera is still on its way, it already turns to where it will look on arrival, and only then follows the target.
// Aiming at the target itself from the start swings the view too far and back again, as the camera comes in beside it.
const aimAt = (l, time, here) => { const t = l.hold ? l.hold(time) : time, p = t === time ? here : place(t), k = l.look(t); return lookQuat(between2(p.anchor, p.off, k.anchor, k.offset), k.up); };
function orientTo(i, t, p) {
  const l = looks[i], q = aimAt(l, t, p);
  if (i === 0) return q;
  if (l.live && t < l.t1) return slerpQuat(orientTo(i - 1, t, p), q, smoother(l.t0, l.t1, t));
  frozen[i] ??= orientTo(i - 1, l.t0, place(l.t0));
  return t >= l.t1 ? q : slerpQuat(frozen[i], q, smoother(l.t0, l.t1, t));
}
// The shortest turn from Alpha Centauri to the Eagle Nebula swings 25 degrees above the plane of the galaxy, over almost empty sky.
// This tips the view back down by so many degrees, so the band of the Milky Way stays in the picture all the way.
const TIP = [50.7, 54.5], tip = curve([[50.7, 0], [51, 1], [51.3, 5.5], [51.6, 12], [51.9, 17.5], [52.2, 20], [52.5, 18.5], [52.8, 14], [53.1, 9], [53.4, 4.8], [53.7, 2], [54.1, 0.4], [54.5, 0]], 0, 0);
function tipped(q, a) {
  const k = norm(cross(quatApply(q, [0, 0, -1]), [0, 0, 1])), turn = v => rotate(quatApply(q, v), k, -a * DEG);
  return quatFromBasis(turn([1, 0, 0]), turn([0, 1, 0]), turn([0, 0, 1]));
}
function orient(t, p) {
  let i = 0; while (i + 1 < looks.length && t >= looks[i + 1].t0) i++;
  const q = orientTo(i, t, p); return t > TIP[0] && t < TIP[1] ? tipped(q, tip(t)) : q;
}
/** Everything about the camera at time t (seconds). */
export function state(t) {
  const p = place(t), D = len(between2('crossing', [0, 0, 0], p.anchor, p.off));
  return { t, anchor: p.anchor, off: p.off, q: orient(t, p), fov: fov(t), D, au: D / AU, ly: D / LY };
}
/** Vector in metres from the camera to a place. */
export const rel = (s, anchor, offset) => between2(s.anchor, s.off, anchor, offset);
