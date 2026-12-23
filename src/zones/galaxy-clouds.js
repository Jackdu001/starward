// The single clouds beside the camera's road: dark dust, small pink nebulae and blue-white star clouds.
// All placed by hand, so that each one slides across the frame at a chosen moment.
import { state, rel as pathRel } from '../core/path.js';
import { ANCHORS } from '../core/space.js';
import { LY, DEG, rng, smooth, add, sub, mul, len, norm, cross, quatApply } from '../core/math.js';
export const NB = 24;

export function makeClouds(sunG) {
  const R = rng(1717), arm = [], climb = [], home = [];
  // ---------- the way out through the arm ----------
  // distance from the Sun along the road, then right and up as seen on screen, radius, all in light years; strength; stretch
  const m16 = mul(sub(ANCHORS.m16, ANCHORS.sun), 1 / LY), fwd = norm(m16), q = state(56).q, U = quatApply(q, [0, 1, 0]), S = quatApply(q, [1, 0, 0]);
  const at = (along, x, y) => add(add(add(sunG, mul(fwd, along)), mul(S, x)), mul(U, y));
  const plane = norm(cross([0, 0, 1], fwd));                          // along the band, as seen from the road
  const put = (list, p, r, kind, k, long, lean) => list.push({ p, r, kind, k, seed: R(), long, axis: norm(add(plane, add(mul(S, lean * (R() - 0.5)), mul(U, lean * (R() - 0.5))))) });
  for (const [a, x, y, r, k, long] of [
    [1900, 520, -430, 560, 1.8, 2.3], [2700, -520, 430, 560, 1.7, 2.4], [3300, 400, 60, 480, 1.8, 2.2], [3700, -330, -560, 560, 2.0, 2.4],
    [4500, 460, -330, 540, 2.2, 2.2], [5000, -560, 430, 600, 1.8, 2.4], [5600, 520, 470, 520, 1.6, 2.2], [7600, 900, -1100, 1300, 1.8, 2.3], [8800, -1300, 1500, 1500, 1.8, 2.3]]) put(arm, at(a, x, y), r, 0, k, long, 0.7);
  for (const [a, x, y, r, k] of [[7300, 260, 640, 170, 0.9], [4700, 560, -500, 270, 1.0], [6900, -330, 420, 330, 1.0], [7900, 520, -760, 420, 1.0]]) put(arm, at(a, x, y), r, 1, k, 1.35, 1.6);
  // ---------- the climb out of the disk, looking back down ----------
  // the moment it stands at that place on screen (fractions of the half frame, right and up), how far away it is then, radius, kind, strength, stretch
  for (const [t, x, y, d, r, kind, k, long] of [
    [81.15, -0.95, 0.75, 210, 90, 0, 2.6, 2.0], [81.3, 0.95, -0.55, 330, 130, 0, 2.6, 2.2], [81.5, 0.62, 0.95, 560, 210, 0, 2.6, 2.3], [81.6, -0.85, -0.75, 760, 300, 0, 2.4, 2.4], [81.8, 0.85, -0.15, 1350, 420, 0, 2.2, 2.4], [81.95, -0.62, 0.55, 2100, 620, 0, 2.0, 2.6],
    [81.35, -0.80, 0.10, 420, 120, 2, 0.8, 1.5], [81.65, 0.55, 0.62, 980, 260, 2, 0.8, 1.6]]) {
    const s = state(t), h = Math.tan(s.fov * DEG / 2), dir = quatApply(s.q, norm([x * h * 16 / 9, y * h, -1]));
    put(climb, add(mul(pathRel(s, 'gc'), -1 / LY), mul(dir, d)), r, kind, k, long, 0.9);
  }
  // ---------- the fall home: round the Sun, so that we drop through a gap between them ----------
  for (const [x, y, z, r, kind, k, long] of [
    [-900, 700, 250, 620, 0, 2.2, 2.4], [1000, -500, 420, 560, 0, 2.2, 2.3], [350, 620, 120, 330, 0, 2.4, 2.2], [-420, -640, 180, 340, 0, 2.4, 2.4], [240, -260, 60, 150, 0, 2.6, 2.0],
    [-330, 260, 40, 210, 2, 0.8, 1.5], [560, 60, 60, 260, 2, 0.8, 1.6], [-40, -330, 30, 170, 2, 0.8, 1.4], [-1500, -300, 60, 480, 2, 0.7, 1.7]]) put(home, add(sunG, [x, y, z]), r, kind, k, long, 0.9);

  return (t, P) => {
    const list = t < 72 ? arm : t < 90 ? climb : home, on = t < 72 ? smooth(52.2, 53.6, t) : t < 90 ? smooth(80.7, 81.15, t) * (1 - smooth(82.5, 83.3, t)) : smooth(91.45, 91.75, t) * (1 - smooth(91.96, 92.3, t));
    return on > 0 ? list.map(b => { const rel = sub(b.p, P); return { ...b, rel, d: len(rel), fade: on }; }).filter(b => b.d < 14000).sort((a, b) => a.d - b.d).slice(0, NB) : [];
  };
}
