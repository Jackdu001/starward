// The one camera move. state(t) is a pure function of time: position (anchor + offset), direction, zoom, counter.
import { AU, LY, KM, add, sub, mul, len, norm, curve, smoother, slerpQuat, slerpDir, lookQuat, lerp } from './math.js';
import { ANCHORS, between2, NORTH, UP } from './space.js';
import { shibuya, landing, topUp, DIVE } from '../stops/shibuya.js';
import { mars, vesta, pluto } from '../stops/planets.js';
import { outward, alphacen } from '../stops/deep.js';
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
const legs = [
  leg(shibuya, mars, 9.25, 11.15, 48000 * KM, 14000 * KM),
  leg(mars, vesta, 11.3, 13.2, 14000 * KM, 1500 * KM),
  leg(vesta, pluto, 16.3, 21.6, 700 * KM, 8000 * KM, [[18, 0.02], [19.8, 0.765]]),
  leg(pluto, outward, 23.6, 27, 5000 * KM, 0.5 * AU),
  { a: outward, b: alphacen, t0: 47.6, t1: 47.6 },          // same place on both sides of the join: alphacen.offset flies the rest
  held(leg(alphacen, pillars, 49.3, 60.5, 45 * AU, 25 * LY, [[50.3, 0.0015], [54, 0.19], [57, 0.86]]), [[50, -16], [50.6, -9], [51, -3.6], [51.4, -1.3], [51.9, -0.25], [52.4, 0]]),
  leg(pillars, galaxy, 79.2, 87, 12 * LY, 30000 * LY, [[82.6, 0.12], [84.4, 0.6]]),
  { a: galaxy, b: landing, t0: DIVE, t1: DIVE + 0.6, ratio: t => { const w = smoother(DIVE, DIVE + 0.6, t); return w / (1 - w); } },
];
function place(t) {
  let cur = shibuya;
  for (const g of legs) {
    if (t <= g.t0) return { anchor: cur.anchor, off: cur.offset(t) };
    if (t < g.t1) {
      const R = g.ratio(t), ao = g.a.offset(t), bo = g.b.offset(t);
      return R < 1
        ? { anchor: g.a.anchor, off: add(ao, mul(between2(g.a.anchor, ao, g.b.anchor, bo), R / (1 + R))) }
        : { anchor: g.b.anchor, off: add(bo, mul(between2(g.b.anchor, bo, g.a.anchor, ao), 1 / (1 + R))) };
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
  { t0: 9.2, t1: 11.2, look: mars.look },
  { t0: 11.2, t1: 13.0, look: vesta.look },
  { t0: 16.2, t1: 18.0, look: pluto.look },
  { t0: 23.5, t1: 27.2, look: outward.look },
  { t0: 49.3, t1: 54.5, look: pillars.look },
  { t0: 80.6, t1: 85.6, look: galaxy.look },
  { t0: 90.5, t1: 92.0, look: t => ({ anchor: 'earth', offset: [0, 0, 0], up: slerpDir([1, 0, 0], topUp(t), smoother(91.8, 93.8, t)) }) },   // one look all the way home, so the Sun and Earth stay in the middle
  { t0: 94.6, t1: 96, look: landing.look },
];
const fov = curve([[0, 44], [4, 44], [7, 40], [48, 40], [56, 42], [62, 38], [80, 38], [88, 40], [91, 40], [94, 40], [96, 44], [97, 44]]);
// When a new look starts, the old one is frozen, so flying past something never whips the camera round.
const frozen = [];
const aimAt = (l, t, p) => { const k = l.look(t); return lookQuat(between2(p.anchor, p.off, k.anchor, k.offset), k.up); };
function orientTo(i, t, p) {
  const l = looks[i], q = aimAt(l, t, p);
  if (i === 0) return q;
  frozen[i] ??= orientTo(i - 1, l.t0, place(l.t0));
  return t >= l.t1 ? q : slerpQuat(frozen[i], q, smoother(l.t0, l.t1, t));
}
function orient(t, p) { let i = 0; while (i + 1 < looks.length && t >= looks[i + 1].t0) i++; return orientTo(i, t, p); }
/** Everything about the camera at time t (seconds). */
export function state(t) {
  const p = place(t), D = len(between2('crossing', [0, 0, 0], p.anchor, p.off));
  return { t, anchor: p.anchor, off: p.off, q: orient(t, p), fov: fov(t), D, au: D / AU, ly: D / LY };
}
/** Vector in metres from the camera to a place. */
export const rel = (s, anchor, offset) => between2(s.anchor, s.off, anchor, offset);
