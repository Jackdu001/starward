// From the Sun outwards: the Sun itself, the Kuiper belt, the heliopause, the Oort cloud and Alpha Centauri.
import { state, rel } from '../core/path.js';
import { AU, DEG, add, len, norm, smooth, curve, mul, quatApply, rotate, lerp } from '../core/math.js';
import { ecliptic } from '../core/space.js';
import { SHUTTER } from '../core/look.js';
import { PAIR } from '../stops/deep.js';
import { viewMatrix } from './deep-common.js';
import { glare } from './deep-glare.js';
import { kuiper, circle } from './deep-kuiper.js';
import { heliopause, column, widen } from './deep-helio.js';
import { oort } from './deep-oort.js';

// The Sun's look against distance (log10 of AU): brightness of the disc, strength and size of the lens halo.
const sunI = curve([[0, 500], [1.6, 260], [2, 190], [3, 70], [4, 36], [5, 18], [5.45, 9]]);
const sunHalo = curve([[0, 1.6], [1, 0.8], [1.6, 0.42], [2, 0.3], [3, 0.17], [4, 0.12], [5, 0.085], [5.45, 0.06]]);
const sunR0 = curve([[0, 46], [1, 28], [1.6, 20], [2, 15], [3, 9], [4, 7], [5, 5], [5.45, 4]]);
const sunCore = curve([[0, 2.6], [1.6, 2.3], [3, 1.7], [5, 1.3], [5.45, 1.1]]);
// On the dive home it must be seen to come nearer all the way, so there its disc and halo swell steadily with every power of ten.
const homeCore = curve([[0, 7], [1, 5], [2, 3.4], [3, 2.4], [4, 1.8], [5, 1.4], [6, 1]]), homeHalo = curve([[0, 1.9], [1, 1.15], [2, 0.62], [3, 0.36], [4, 0.22], [5, 0.13], [6, 0.06]]), homeR0 = curve([[0, 60], [1, 38], [2, 25], [3, 16], [4, 11], [5, 7.5], [6, 5]]);
// Strength of the Oort haze on the dive home (log10 of AU): held level, or it would flash as it fills the frame for three pictures.
const homeHaze = curve([[3, 0.6], [3.4, 0.55], [3.8, 0.95], [4.15, 1.7], [4.4, 2], [4.7, 1.45], [4.9, 1.05], [5.3, 1.15], [5.7, 1.6]]);
// The same for the Earth's own spark of light, until it is a globe (log10 of AU from it).
const earthCore = curve([[-2.2, 5], [-1.7, 3.1], [-1, 2], [0, 1.3]]), earthR0 = curve([[-2.2, 34], [-1.7, 23], [-1, 14], [0, 7]]);


// While the wall slides past close by, its swells flatten, or two of them would overlap and leave a notch in its edge.
const calm = t => 1 - 0.75 * smooth(33.6, 34.6, t) * (1 - smooth(35.2, 36.4, t));

// Its light swells as we cross it, and is held up afterwards, where we see it more and more face-on and it would fade.
const swellK = curve([[33.5, 1], [34, 1.22], [34.5, 1.2], [34.8, 1.25], [35.05, 1.28], [35.3, 1.4], [35.7, 1.55], [36.1, 1.5], [36.5, 1.25], [37, 1]]);
// Its outer edge is softer while we skim it, or with the dark sky below it would look like the horizon of a planet.
const feather = t => 1 + 1.7 * smooth(34.7, 35.3, t) * (1 - smooth(36.4, 37.3, t));

// The place the heliopause callout points at. Along a line that swings round the title (degrees) it takes the brightest
// spot of the arc, then the title's side of it where the light is still 90% as strong. Averaged over a quarter of a second
// so the ring glides. Tested in tools/check-pointer.mjs.
const swing = curve([[32.4, 146], [33.3, 142], [35.0, 107], [35.5, 105]], 0, 0), LINE = 5;
function arc(t) {
  const s = state(t), o = mul(rel(s, 'sun'), -1 / AU), F = 540 / Math.tan(s.fov * DEG / 2), wide = widen(len(o)), a = swing(t) * DEG, dir = [Math.cos(a), Math.sin(a)];
  const at = q => [1080 + dir[0] * q, 310 + dir[1] * q];
  const light = q => { const [x, y] = at(q); return y > 1040 || x < 40 ? 0 : column(o, norm(quatApply(s.q, [(x - 960) / F, (540 - y) / F, -1])), wide, calm(t), feather(t)); };
  return { at, light };
}
function brightest(t) {
  const { light } = arc(t), v = []; let top = 0; for (let q = 200; q <= 1100; q += LINE) { const w = light(q); v.push(w); if (w > v[top]) top = v.length - 1; }
  let i = top; while (i > 0 && v[i - 1] > 0.9 * v[top]) i--;
  return { q: 200 + LINE * i, top: v[top] };
}
/** [x, y] of the ring at time t, and how bright the arc is there against the brightest place on its line (0 to 1). */
export function onArc(t) {
  let q = 0; const n = 6; for (let i = -n; i <= n; i++) q += brightest(t + i * 0.022).q / (2 * n + 1);
  const { at, light } = arc(t); return { p: at(q), share: light(q) / brightest(t).top };
}

// Keeps the light of the whole picture level while we back out through the Oort cloud, so that it does not pulse.
const level = curve([[39.6, 0.8], [40.4, 0.74], [41, 0.9], [41.5, 1.35], [42.1, 1.95], [42.6, 1.35], [43.2, 1], [44, 1]]);

export async function create(engine) {
  const star = glare(engine), belt = kuiper(engine), wall = heliopause(engine), cloud = oort(engine);
  // The Moon's path as we meet it on the way home: its real size and its real tilt, 5.1 degrees to the plane of the planets.
  // (The Moon itself is placed by eye for the shot at 8.65 s, so it does not lie on this line.)
  const MX = ecliptic(125, 0), MY = rotate(ecliptic(215, 0), MX, 5.14 * DEG), moonPath = circle(MX, MY, 3.844e8);

  function sunLight(ctx, cam, v, vPrev, k = 1, veil = 0, home = 0) {       // veil: its light still washing over the lens as it leaves the frame
    const au = len(v) / AU, L = Math.log10(Math.max(au, 1)), dim = au > 2.8e5 ? Math.pow(2.8e5 / au, 1.3) : 1;
    if (dim < 0.002) return;
    const disc = Math.atan(6.96e8 / len(v)) / (ctx.fov * DEG) * 1080;
    star.draw(ctx, cam, v, { rc: Math.max(home ? homeCore(L) : sunCore(L), disc), I: sunI(L) * dim * k, halo: (home ? homeHalo(L) : sunHalo(L)) * Math.min(1, dim * 3) * k * (1 + 1.5 * veil), reach: 1 + 1.1 * veil, r0: home ? homeR0(L) : sunR0(L), spike: 0.55, col: [1, 0.95, 0.87], seed: 3 }, vPrev);
  }

  return {
    render(ctx) {
      const t = ctx.t, sun = ctx.rel('sun');
      const dt = SHUTTER / 60 / ctx.count, prev = state(Math.max(0, t - dt)), sunPrev = rel(prev, 'sun');
      const tanH = Math.tan(ctx.fov * DEG / 2), cam = { view: viewMatrix(ctx.state.q), viewPrev: viewMatrix(prev.q), tanH, f: ctx.height / 2 / tanH };
      const au = len(sun) / AU;
      // The dive home: every stage of the way out again, in about a second, each driven by how far off the Sun is, so that something
      // is always rushing past. The Sun is held at its place in the middle of the frame, so it stays a round star, not a bar. While it
      // skims the lower edge it is still one star among many, and it flares up as it climbs into the picture.
      if (t > 60) {
        const mid = state(ctx.frame / 60), c = { ...cam, view: viewMatrix(mid.q) }, off = smooth(93.02, 93.12, t) * (1 - smooth(93.18, 93.36, t));
        // Thin lines would melt into nothing over the way they cover in one frame: they are drawn with a sixth of that blur.
        const calmer = engine.context(ctx.frame / 60 + (t - ctx.frame / 60) / 6, ctx.frame, ctx.sub, ctx.count), LONG = 4;
        const haze = smooth(92.1, 92.3, t) * smooth(300, 1500, au);
        cloud.draw(ctx, cam, sun, sunPrev, haze * homeHaze(Math.log10(Math.max(au, 1000))), 1.6 * smooth(500, 1500, au) * (1 - smooth(20000, 60000, au)), 1.5 * haze * (0.3 + 0.7 * smooth(6000, 30000, au)), smooth(26000, 76000, au), LONG);
        wall.draw(ctx, cam, sun, lerp(0.9, 1.35, smooth(200, 700, au)) * (1 - smooth(1500, 6000, au)) * smooth(60, 130, au), 1, 1, 1);
        const beltK = 1.8 * (1 - smooth(500, 1500, au)) * smooth(12, 30, au); belt.draw(ctx, cam, sun, sunPrev, beltK, 0, LONG);
        belt.orbits(calmer, calmer.rel('sun'), 6 * (1 - smooth(150, 500, au)) * smooth(0.95, 1.3, au));
        sunLight(ctx, c, rel(mid, 'sun'), undefined, 0.45 + 0.55 * smooth(92.05, 92.45, t), off, 1);
        // Home, before it is big enough to show as a globe (about 93.4 s, earth.js): the bright blue-white star it looks like from here.
        const dE = len(rel(mid, 'earth')) / AU, LE = Math.log10(dE), e = smooth(92.86, 93.1, t), globe = 6.371e6 / (dE * AU) * 540 / tanH, spark = e * (1 - smooth(4, 8, globe)), glow = e * (1 - smooth(93.34, 93.56, t));      // globe: its radius in px; the spark is gone before there is a disc to lie on
        if (glow > 0.002) star.draw(ctx, c, rel(mid, 'earth'), { rc: earthCore(LE), I: 26 * spark, halo: 0.26 * glow, r0: earthR0(LE), spike: 0.35, col: [0.62, 0.8, 1], seed: 9 });
        moonPath.draw(calmer, calmer.rel('earth'), 5 * (1 - smooth(0.06, 0.2, dE)) * smooth(93.68, 93.5, t));
        return;
      }

      const beltK = smooth(23.7, 26.6, t) * (1 - smooth(40.0, 42.5, t)) * (1 - 0.55 * smooth(29.8, 32.2, t));
      belt.draw(ctx, cam, sun, sunPrev, beltK, smooth(24.6, 27, t) * (1 - smooth(37.5, 40, t)));
      // The wall: comes up out of the dark as we near it, and shrinks away behind us until it melts into the glow round the Sun.
      const veilK = smooth(28.5, 30.2, t) * swellK(t) * (1 - smooth(4500, 15000, au)) * (1 + 1.1 * (1 - smooth(31, 33.4, t)) + 0.6 * smooth(29.9, 30.4, t) * (1 - smooth(31, 31.8, t)) + 0.2 * smooth(34.4, 35.2, t) * (1 - smooth(37, 38.2, t)));
      wall.draw(ctx, cam, sun, veilK, calm(t), feather(t), smooth(30.9, 32.6, t));      // its near side comes first, so it reads as one arc
      // The Oort cloud gathers with depth: first the flatter inner part round the Sun, then the great round haze as we leave it.
      const gone = 1 - smooth(47.7, 48.3, t);
      cloud.draw(ctx, cam, sun, sunPrev, level(t) * smooth(38.9, 40.8, t) * (0.6 + 0.4 * smooth(4500, 11000, au)) * gone, 0.8 * smooth(38.8, 40.2, t) * (1 - smooth(20000, 60000, au)), smooth(40.8, 43.4, t) * (0.45 + 0.55 * smooth(15000, 45000, au)) * gone * (1 - 0.8 * smooth(46.1, 46.6, t)), smooth(26000, 76000, au));

      if (t > 35) { const mid = state(ctx.frame / 60); sunLight(ctx, { ...cam, view: viewMatrix(mid.q) }, rel(mid, 'sun')); } else sunLight(ctx, cam, sun, sunPrev);

      // Alpha Centauri.
      if (t > 46) {
        // While they come and go the view turns fast: then each is drawn at its place in the middle of the frame, a point and not a smear.
        const quick = t < 48.75 || t > 49.6, mid = quick ? state(ctx.frame / 60) : ctx.state, c = quick ? { ...cam, view: viewMatrix(mid.q) } : cam;
        const A = rel(mid, 'alphacen', PAIR.A), B = rel(mid, 'alphacen', PAIR.B), P = rel(mid, 'proxima');
        // As we arrive the glare starts small and swells steadily with every halving of the distance; it shrinks more slowly as they fall behind.
        const coming = v => t < 49 ? Math.min(1, Math.max(0, Math.log10(len(v) / AU / 300) / 2.3)) : 0;      // 1 at 60,000 AU, 0 from 300 AU on
        const near = v => { const d = len(v) / AU; return d < 300 ? 1 : Math.pow(300 / d, t < 49 ? 0.75 : 0.55); };
        const size = v => Math.pow(Math.min(1, 60 / (len(v) / AU)), 0.28) * (1 - 0.5 * coming(v));
        const [Ap, Bp, Pp] = quick ? [] : [rel(prev, 'alphacen', PAIR.A), rel(prev, 'alphacen', PAIR.B), rel(prev, 'proxima')];
        // All three are lit before they come in over the left edge (47.7 s) and grow as we near them; none may light up inside the picture.
        const show = smooth(47.5, 47.66, t) * (1 - smooth(50.65, 51.1, t)), showP = smooth(47.5, 47.64, t) * (1 - smooth(50.4, 50.8, t)) * Math.min(1, Math.pow(14000 / (len(P) / AU), 0.8)) * (0.65 + 0.35 * smooth(48.25, 48.75, t));
        const a = near(A) * show, b = near(B) * show;
        star.draw(ctx, c, B, { rc: 1.0 + 3.4 * size(B), I: 140 * b, halo: 0.45 * Math.min(1, b * 2) * show, r0: 22 * size(B), spike: 0.6, col: [1, 0.74, 0.45], seed: 11 }, Bp);
        star.draw(ctx, c, A, { rc: 1.1 + 4.5 * size(A), I: 260 * a, halo: 0.75 * Math.min(1, a * 2) * show, r0: 32 * size(A), spike: 0.6, col: [1, 0.92, 0.74], seed: 7 }, Ap);
        // Proxima is a faint red dwarf 13,000 AU from the other two: from here just a small ember.
        star.draw(ctx, c, P, { rc: 1.5, I: 7 * showP, halo: 0.065 * showP * showP, r0: 6, spike: 0.3, col: [1, 0.24, 0.09], seed: 5 }, Pp);
      }

      // Where the callouts point.
      const e = cam.view.elements, right = [e[0], e[3], e[6]], up = [e[1], e[4], e[7]];
      if (t > 25.8 && t < 30) {                                             // the near-left side of the ring
        let best = null, score = 1e9;
        for (let i = 0; i < 720; i++) {
          const a = i / 720 * 2 * Math.PI, v = add(sun, ringPoint(a, 43 * AU)), p = ctx.project(v);
          if (p) { const s = Math.hypot(p[0] - 640, p[1] - 700); if (s < score) { score = s; best = v; } }
        }
        if (best) ctx.label('kuiper', best);
      }
      if (t > 32 && t < 36.2 && ctx.sub === 0) ctx.labelPx('heliopause', ...onArc(ctx.frame / 60).p);
      if (t > 42 && t < 47.4) {                                             // in the glow on the lower left, clear of the words
        const c = ctx.project(sun, 20000 * AU); if (c) ctx.labelPx('oort', c[0] - 0.62 * c[2], c[1] + 0.42 * c[2]);
      }
      if (t > 47.9) { // to the edge of the brighter star's glow
        const p = ctx.project(ctx.rel('alphacen', PAIR.A)), q = ctx.project(ctx.rel('alphacen', PAIR.B));
        if (p && q && p[1] < 1080) ctx.labelPx('alphacen', p[0], p[1], 26 + Math.min(34, 0.2 * Math.hypot(p[0] - q[0], p[1] - q[1])));
      }
    },
    dispose() { star.dispose(); belt.dispose(); wall.dispose(); cloud.dispose(); moonPath.dispose(); },
  };
}
const E1 = ecliptic(0, 0), E2 = ecliptic(90, 0);
function ringPoint(a, r) { return [0, 1, 2].map(c => (E1[c] * Math.cos(a) + E2[c] * Math.sin(a)) * r); }
