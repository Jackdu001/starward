// The single dark clouds and small nebulae beside the camera's road out through the arm.
// All placed by hand, so that each one slides across the frame at a chosen moment.
import { state } from '../core/path.js';
import { ANCHORS } from '../core/space.js';
import { LY, rng, smooth, add, sub, mul, len, norm, cross, quatApply } from '../core/math.js';
export const NB = 24;

export function makeClouds(sunG) {
  const R = rng(1717), all = [];
  // distance from the Sun along the road, then right and up as seen on screen, radius, all in light years; strength; stretch
  const m16 = mul(sub(ANCHORS.m16, ANCHORS.sun), 1 / LY), fwd = norm(m16), q = state(56).q, U = quatApply(q, [0, 1, 0]), S = quatApply(q, [1, 0, 0]);
  const at = (along, x, y) => add(add(add(sunG, mul(fwd, along)), mul(S, x)), mul(U, y));
  const plane = norm(cross([0, 0, 1], fwd));                          // along the band, as seen from the road
  const put = (p, r, kind, k, long, lean) => all.push({ p, r, kind, k, seed: R(), long, axis: norm(add(plane, add(mul(S, lean * (R() - 0.5)), mul(U, lean * (R() - 0.5))))) });
  for (const [a, x, y, r, k, long] of [
    [1900, 520, -430, 560, 1.8, 2.3], [2700, -520, 430, 560, 1.7, 2.4], [3300, 400, 60, 480, 1.8, 2.2], [3700, -330, -560, 560, 2.0, 2.4],
    [4500, 460, -330, 540, 2.2, 2.2], [5000, -560, 430, 600, 1.8, 2.4], [5600, 520, 470, 520, 1.6, 2.2], [7600, 900, -1100, 1300, 1.8, 2.3], [8800, -1300, 1500, 1500, 1.8, 2.3]]) put(at(a, x, y), r, 0, k, long, 0.7);
  for (const [a, x, y, r, k] of [[3900, -560, -210, 190, 1.0], [4700, 560, -500, 270, 1.0], [6900, -330, 420, 330, 1.0], [7900, 520, -760, 420, 1.0]]) put(at(a, x, y), r, 1, k, 1.35, 1.6);

  return (t, P) => {
    if (t > 72) return [];
    const on = smooth(52.2, 53.6, t);
    return all.map(b => { const rel = sub(b.p, P); return { ...b, rel, d: len(rel), fade: on }; }).filter(b => b.fade > 0 && b.d < 14000).sort((a, b) => a.d - b.d).slice(0, NB);
  };
}
