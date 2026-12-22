// The single dark clouds and small nebulae beside the camera's road: out through the arm, up past the Eagle Nebula,
// and down again on the way home. All placed by hand, so that each one crosses the frame at a chosen moment.
import { state } from '../core/path.js';
import { ANCHORS } from '../core/space.js';
import { LY, rng, smooth, add, sub, mul, dot, len, norm, cross, quatApply } from '../core/math.js';
export const NB = 24;

export function makeClouds(sunG) {
  const R = rng(1717), out = [], up1 = [], down = [];
  const make = (list, p, r, kind, k, long = 1.5, axis = null, when = null) => { const a = R() * 6.283; list.push({ p, r, kind, k, seed: R(), long, axis: axis ?? norm([Math.cos(a), Math.sin(a), 0.35 * (R() - 0.5)]), when }); };

  // ---- the flight out: distance from the Sun along the road, then right and up as seen on screen, light years ----
  const m16 = mul(sub(ANCHORS.m16, ANCHORS.sun), 1 / LY), fwd = norm(m16), q = state(56).q, U = quatApply(q, [0, 1, 0]), S = quatApply(q, [1, 0, 0]);
  const at = (along, x, y) => add(add(add(sunG, mul(fwd, along)), mul(S, x)), mul(U, y));
  const plane = norm(cross([0, 0, 1], fwd));                          // along the band, as seen from the road
  for (const [a, x, y, r, k, long] of [
    [1500, 330, -330, 330, 1.0, 1.7], [2150, -340, 300, 300, 0.9, 1.6], [2900, 300, 60, 260, 1.0, 1.5], [3150, -160, -420, 340, 1.0, 1.7],
    [3900, 360, -260, 330, 1.1, 1.6], [4300, -420, 330, 360, 1.0, 1.7], [5000, 330, 330, 330, 0.8, 1.5], [7200, 760, -900, 800, 0.8, 1.8], [8200, -900, 1100, 900, 0.8, 1.8]]) make(out, at(a, x, y), r, 0, k, long, norm(add(plane, mul(S, 0.5 * (R() - 0.5)))));
  for (const [a, x, y, r, k] of [[2500, 520, 470, 130, 0.9], [3500, -560, -60, 150, 1.0], [4700, 520, -480, 170, 1.0], [6900, -330, 420, 230, 1.0], [7900, 520, -760, 300, 1.0]]) make(out, at(a, x, y), r, 1, k, 1.2);

  return (t, P) => {
    const list = t < 72 ? out : t < 86 ? up1 : down, on = t < 72 ? smooth(52.2, 53.6, t) : 1;
    return list.map(b => { const rel = sub(b.p, P); return { ...b, rel, d: len(rel), fade: on * (b.when ? smooth(b.when[0], b.when[1], t) * (1 - smooth(b.when[2], b.when[3], t)) : 1) }; })
      .filter(b => b.fade > 0 && b.d < 14000).sort((a, b) => a.d - b.d).slice(0, NB);
  };
}
