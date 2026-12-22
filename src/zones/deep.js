// From the Sun outwards: the Sun itself, the Kuiper belt, the heliopause, the Oort cloud and Alpha Centauri.
import { state, rel } from '../core/path.js';
import { AU, DEG, add, len, norm, smooth, curve, mul, quatApply } from '../core/math.js';
import { ecliptic } from '../core/space.js';
import { SHUTTER } from '../core/look.js';
import { PAIR } from '../stops/deep.js';
import { viewMatrix } from './deep-common.js';
import { glare } from './deep-glare.js';
import { kuiper } from './deep-kuiper.js';
import { heliopause, radius } from './deep-helio.js';
import { oort } from './deep-oort.js';

// The Sun's look against distance (log10 of AU): brightness of the disc, strength and size of the lens halo.
const sunI = curve([[0, 500], [1.6, 260], [2, 190], [3, 70], [4, 36], [5, 18], [5.45, 9]]);
const sunHalo = curve([[0, 1.6], [1, 0.8], [1.6, 0.42], [2, 0.3], [3, 0.17], [4, 0.12], [5, 0.085], [5.45, 0.06]]);
const sunR0 = curve([[0, 46], [1, 28], [1.6, 20], [2, 15], [3, 9], [4, 7], [5, 5], [5.45, 4]]);
const sunCore = curve([[0, 2.6], [1.6, 2.3], [3, 1.7], [5, 1.3], [5.45, 1.1]]);

export async function create(engine) {
  const star = glare(engine), belt = kuiper(engine), veil = heliopause(engine), cloud = oort(engine);

  // The place the heliopause callout points at: where the line of sight through the upper right of the frame meets the veil.
  const onVeil = (() => {
    const s = state(34), from = mul(rel(s, 'sun'), -1 / AU), F = 540 / Math.tan(s.fov * DEG / 2);
    const ray = norm(quatApply(s.q, [(1665 - 960) / F, (540 - 150) / F, -1]));
    let d = 20; for (; d < 700; d += 1) { const p = add(from, mul(ray, d)); if (len(p) > radius(norm(p))) break; }
    return mul(add(from, mul(ray, d)), AU);
  })();

  function sunLight(ctx, cam, v, vPrev) {
    const au = len(v) / AU, L = Math.log10(Math.max(au, 1)), dim = au > 2.8e5 ? Math.pow(2.8e5 / au, 1.3) : 1;
    if (dim < 0.002) return;
    const disc = Math.atan(6.96e8 / len(v)) / (ctx.fov * DEG) * 1080;
    star.draw(ctx, cam, v, { rc: Math.max(sunCore(L), disc), I: sunI(L) * dim, halo: sunHalo(L) * Math.min(1, dim * 3), r0: sunR0(L), spike: 0.55, col: [1, 0.95, 0.87], seed: 3 }, vPrev);
  }

  return {
    render(ctx) {
      const t = ctx.t, sun = ctx.rel('sun');
      const dt = SHUTTER / 60 / ctx.count, prev = state(Math.max(0, t - dt)), sunPrev = rel(prev, 'sun');
      const tanH = Math.tan(ctx.fov * DEG / 2), cam = { view: viewMatrix(ctx.state.q), viewPrev: viewMatrix(prev.q), tanH, f: ctx.height / 2 / tanH };
      const au = len(sun) / AU;
      // The dive home: only the Sun. Held at its place in the middle of the frame, so it stays a round star, not a bar.
      if (t > 60) { const mid = state(ctx.frame / 60); return sunLight(ctx, { ...cam, view: viewMatrix(mid.q) }, rel(mid, 'sun')); }

      const beltK = smooth(23.7, 26.6, t) * (1 - smooth(40.0, 42.5, t)) * (1 - 0.55 * smooth(29.8, 32.2, t));
      belt.draw(ctx, cam, sun, sunPrev, beltK, smooth(24.6, 27, t) * (1 - smooth(37.5, 40, t)));
      const veilK = smooth(29.6, 31.8, t) * (1 - smooth(2500, 30000, au));
      // Faint while we are inside it; it gathers as we come up to it. Passing through, the near wall shows its threads.
      const pass = smooth(31.6, 32.6, t) * (1 - smooth(36.4, 37.4, t));
      veil.draw(ctx, cam, sun, veilK * (1.5 - 0.4 * smooth(33, 34.3, t) + 0.4 * smooth(35.5, 37.5, t) + 0.55 * smooth(36.6, 38.4, t)), pass);
      const cloudK = smooth(37.6, 41, t) * (1 - smooth(48.3, 49.05, t));
      // From deep inside, the summed haze would only be a flat wash, so it comes up as the camera leaves.
      cloud.draw(ctx, cam, sun, sunPrev, cloudK, smooth(12000, 65000, au) * (1 + 0.25 * smooth(60000, 100000, au)), (0.65 + 0.35 * smooth(4000, 40000, au)) * (0.2 + 0.8 * smooth(42, 44.6, t)));

      // Seen from very far the whole veil is one small soft dot round the Sun.
      const dot = smooth(2000, 9000, au) * (1 - smooth(20000, 60000, au));
      if (dot > 0.001) star.draw(ctx, cam, sun, { rc: 0.1, I: 0, halo: 0.05 * dot, r0: Math.max(4, 150 / au * 540 / tanH * 0.7), spike: 0, col: [0.45, 0.6, 1], seed: 1 });
      sunLight(ctx, cam, sun, sunPrev);

      // Alpha Centauri.
      if (t > 46) {
        const A = ctx.rel('alphacen', PAIR.A), B = ctx.rel('alphacen', PAIR.B), P = ctx.rel('proxima');
        const near = v => { const d = len(v) / AU; return d < 300 ? 1 : Math.pow(300 / d, 0.55); };
        const Ap = rel(prev, 'alphacen', PAIR.A), Bp = rel(prev, 'alphacen', PAIR.B), Pp = rel(prev, 'proxima');
        const show = smooth(48.28, 48.62, t) * (1 - smooth(49.62, 50.05, t));
        const a = near(A) * show, b = near(B) * show;
        star.draw(ctx, cam, B, { rc: 4.4, I: 140 * b, halo: 0.45 * Math.min(1, b * 2), r0: 22, spike: 0.6, col: [1, 0.74, 0.45], seed: 11 }, Bp);
        star.draw(ctx, cam, A, { rc: 5.6, I: 260 * a, halo: 0.75 * Math.min(1, a * 2), r0: 32, spike: 0.6, col: [1, 0.92, 0.74], seed: 7 }, Ap);
        // Proxima is a faint red dwarf 13,000 AU from the other two: from here just a small ember.
        star.draw(ctx, cam, P, { rc: 1.5, I: 5 * show, halo: 0.075 * show, r0: 6, spike: 0.3, col: [1, 0.24, 0.09], seed: 5 }, Pp);
      }

      // Where the callouts point.
      const e = cam.view.elements, right = [e[0], e[3], e[6]], up = [e[1], e[4], e[7]];
      if (t > 25.8 && t < 30) {                                             // the near-left side of the ring
        let best = null, score = 1e9;
        for (let i = 0; i < 720; i++) {
          const a = i / 720 * 2 * Math.PI, v = add(sun, ringPoint(a, 43 * AU)), p = ctx.project(v);
          if (p) { const s = Math.hypot(p[0] - 520, p[1] - 620); if (s < score) { score = s; best = v; } }
        }
        if (best) ctx.label('kuiper', best);
      }
      if (t > 32 && t < 36.2) ctx.label('heliopause', add(sun, onVeil));      // one fixed place on the veil
      if (t > 42.8 && t < 47.4) {                                           // upper left edge of the cloud
        const c = ctx.project(sun, 30000 * AU);                             // the lower left edge, clear of the words
        if (c) { const Rp = c[2] * 0.9; ctx.labelPx('oort', c[0] - 0.88 * Rp, c[1] + 0.47 * Rp); }
      }
      if (t > 47.9) {                                                       // between the two; just below them while they look like one
        const m = ctx.project(ctx.rel('alphacen', mul(add(PAIR.A, PAIR.B), 0.5))), p = ctx.project(ctx.rel('alphacen', PAIR.A)), q = ctx.project(ctx.rel('alphacen', PAIR.B));
        if (m && p && q && m[1] < 1080) ctx.labelPx('alphacen', m[0], m[1], 26 + 0.5 * Math.hypot(p[0] - q[0], p[1] - q[1]));     // the line stops outside both
      }
    },
    dispose() { star.dispose(); belt.dispose(); veil.dispose(); cloud.dispose(); },
  };
}
const E1 = ecliptic(0, 0), E2 = ecliptic(90, 0);
function ringPoint(a, r) { return [0, 1, 2].map(c => (E1[c] * Math.cos(a) + E2[c] * Math.sin(a)) * r); }
