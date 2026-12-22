// Stops 2 to 5: Mars and Venus, Vesta, the four giants, Pluto and Charon.
import * as THREE from 'three';
import { ANCHORS, ECL_NORTH } from '../core/space.js';
import { state, rel } from '../core/path.js';
import { sub, add, mul, norm, cross, dot, len, rotate, quatApply, smooth, curve, clamp, rng, DEG, AU, KM } from '../core/math.js';
import { texture } from './earth-ray.js';
import { body } from './planets-body.js';
import { vesta } from './planets-vesta.js';
import { arrive, leave, VESTA_IN } from './planets-stage.js';

const sunOf = p => norm(sub(ANCHORS.sun, p));
/** Body frame with the given pole, turned so that longitude `lon` (degrees) faces the direction `to`. */
function axes(pole, to, lon) {
  const Z = norm(pole), e = norm(sub(to, mul(Z, dot(to, Z)))), X = rotate(e, Z, -lon * DEG);
  return [X, cross(Z, X), Z];
}
/** Camera position and screen axes at time t. */
function view(t) {
  const s = state(t), f = quatApply(s.q, [0, 0, -1]), r = quatApply(s.q, [1, 0, 0]), u = quatApply(s.q, [0, 1, 0]);
  /** World direction through a point of the 1920x1080 picture. */
  const ray = (x, y) => { const k = 2 * Math.tan(s.fov * DEG / 2) / 1080; return norm(add(f, add(mul(r, (x - 960) * k), mul(u, (540 - y) * k)))); };
  return { s, f, r, u, ray };
}
const from = (t, anchor) => mul(rel(state(t), anchor), -1);           // camera position seen from a body

export async function create(engine) {
  const raw = '/assets/raw/planets/';
  const [mars, venus, jupiter, saturn, ringTex, uranus, neptune, plutoMap] = await Promise.all([
    texture(raw + '8k_mars.jpg'), texture(raw + '4k_venus_atmosphere.jpg'), texture(raw + '8k_jupiter.jpg'), texture(raw + '8k_saturn.jpg'),
    texture(raw + '8k_saturn_ring_alpha.png', { wrap: false }), texture(raw + '2k_uranus.jpg'), texture(raw + '2k_neptune.jpg'), texture('/assets/large/planets/pluto.jpg')]);
  ringTex.premultiplyAlpha = false;

  // Mars is where the path says. Venus is placed for the shot, further off, lit from the same side.
  const marsSun = sunOf(ANCHORS.mars);
  // The pole is tipped toward the camera and the Sun for the shot, so the ice cap can be seen.
  const vm = view(11.2), marsPole = norm(add(mul(vm.u, 0.85), add(mul(marsSun, 0.3), mul(vm.f, -0.3))));
  const Mars = body(engine, 'mars', { radius: 3390e3, flat: 0.9941, axes: axes(marsPole, from(11.3, 'mars'), -62), sun: marsSun, map: mars, dot: [0.9, 0.55, 0.3] });
  const v1 = view(10.9), venusAt = add(from(10.9, 'mars'), mul(v1.ray(1475, 315), 175000 * KM));     // relative to Mars
  const Venus = body(engine, 'venus', { radius: 6052e3, axes: axes(ECL_NORTH, mul(venusAt, -1), 0), sun: marsSun, map: venus, dot: [1, 0.95, 0.8] });

  // The light is swung a little further round to the side than the true Sun, for the shot: more of the ground shows its relief.
  const vc = norm(from(14.5, 'vesta')), vSun = rotate(sunOf(ANCHORS.vesta), ECL_NORTH, -17 * DEG);
  const vy = norm(add(ECL_NORTH, mul(vc, -0.05))), v0x = norm(cross(vy, vc)), vx = rotate(v0x, vy, 178 * DEG);
  const Vesta = await vesta(engine, [vx, vy, cross(vx, vy)], vSun);

  // Far-off points around Vesta: the rest of the belt, very thinly spread.
  const R = rng(46), v0 = view(14.5), far = [];
  for (let i = 0; i < 46; i++) { const depth = (4000 + 60000 * R() ** 2) * KM, x = -200 + 2320 * R(), y = -100 + 1280 * R(); far.push({ p: add(from(14.5, 'vesta'), mul(v0.ray(x, y), depth)), b: 0.1 + 0.9 * R() ** 4, tint: 0.85 + 0.3 * R() }); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(far.length * 3), 3));
  fg.setAttribute('color', new THREE.Float32BufferAttribute(far.flatMap(p => [p.b * p.tint, p.b, p.b * (2 - p.tint)]), 3));
  const fm = new THREE.ShaderMaterial({ uniforms: { k: { value: 1 }, s: { value: 1 } }, transparent: true, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 color; uniform float s; varying vec3 c; void main(){ c = color; gl_PointSize = 4.0*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float k; varying vec3 c; void main(){ vec2 q = gl_PointCoord*2.0-1.0; gl_FragColor = vec4(c*k*exp(-dot(q,q)*3.5), 1.0); }' });
  const points = new THREE.Points(fg, fm); points.frustumCulled = false; const farScene = new THREE.Scene(); farScene.add(points);

  // The four giants, staged along the way out. Depth is ln(their distance / ours), so we pass them one by one.
  // Everything is real relative size; places and lighting are arranged for the shot.
  const g = view(18.6), K = 2 * Math.tan(20 * DEG) / 1080, START = 18.1, D0 = state(START).au, Z0 = 0.36, S = 0.0018 / 1000;
  // Sunlight comes from just behind the camera, a little to the upper left, for each planet as seen from here.
  const giantSun = (pos, side, up) => norm(add(norm(mul(pos, -1)), add(mul(g.r, -side), mul(g.u, up))));
  const giants = [
    { name: 'jupiter', D: 4.2, km: 69911, flat: 0.935, at: [500, 505], out: [18.88, 19.08], pole: add(g.u, add(mul(g.r, -0.07), mul(g.f, -0.1))), lon: -34, map: jupiter },
    { name: 'saturn', D: 8.5, km: 60268, flat: 0.902, at: [1375, 665], out: [18.86, 19.07], pole: add(g.u, add(mul(g.r, 0.25), mul(g.f, -0.42))), lon: 0, map: saturn, ring: ringTex, tag: 1.2, lift: 0.19 },
    { name: 'uranus', D: 18.2, km: 25362, flat: 0.977, at: [985, 205], out: [19.02, 19.22], pole: add(g.r, add(mul(g.u, 0.25), mul(g.f, -0.55))), lon: 0, map: uranus },
    { name: 'neptune', D: 29, km: 24622, flat: 0.983, at: [1045, 505], out: [19.68, 19.92], pole: add(g.u, add(mul(g.r, -0.45), mul(g.f, -0.2))), lon: 0, map: neptune },
  ];
  for (const p of giants) {
    const z = Math.log(p.D / D0) + Z0; p.x = (p.at[0] - 960) * K * z; p.y = (540 - p.at[1]) * K * z; p.r = p.km * S;
    p.body = body(engine, p.name, { radius: p.r, flat: p.flat, axes: axes(p.pole, mul(g.f, -1), p.lon), sun: norm(mul(g.f, -1)), map: p.map, ring: p.ring, dot: [0.8, 0.8, 0.8] });
  }

  // Pluto's heart faces us as we pass. Charon sits behind, at its true distance and size.
  const toCam = norm(from(22.2, 'pluto')), north = norm(sub(ECL_NORTH, mul(toCam, dot(ECL_NORTH, toCam))));
  const pSun = sunOf(ANCHORS.pluto);
  const Pluto = body(engine, 'pluto', { radius: 1188.3e3, axes: axes(add(mul(north, 0.95), mul(toCam, 0.31)), toCam, 4), sun: pSun, map: plutoMap, dot: [0.8, 0.68, 0.55] });
  const v2 = view(22.2), camP = from(22.2, 'pluto');
  // the point 19,600 km from Pluto that appears at this place on screen, on the far side
  const cr = v2.ray(470, 330), b = dot(camP, cr), tFar = -b + Math.sqrt(Math.max(b * b - dot(camP, camP) + (19600 * KM) ** 2, 0));
  const charonAt = mul(norm(add(camP, mul(cr, tFar))), 19600 * KM);
  const Charon = body(engine, 'charon', { radius: 606e3, axes: axes(add(mul(north, 0.9), mul(v2.r, 0.25)), toCam, 0), sun: pSun, dot: [0.6, 0.6, 0.6] });

  // The moves between stops, staged so that there is always something to look at (see planets-stage.js).
  const marsAt = s => rel(s, 'mars'), venusRel = s => rel(s, 'mars', venusAt);
  const marsIn = arrive([[9.6, 2250, 800, 3], [10.0, 1800, 680, 9], [10.35, 1500, 590, 24], [10.7, 1290, 545, 66]], 10.45, 10.9);
  const marsOut = leave(11.25, marsAt, 3390e3, [[11.65, 760, 640, 240], [12.05, 370, 680, 120], [12.45, -20, 690, 62], [13.0, -400, 700, 30]]);
  const venusIn = arrive([[9.6, 2250, 120, 2], [10.0, 1760, 200, 7], [10.35, 1560, 270, 15], [10.7, 1500, 305, 30]], 10.45, 10.9);
  const venusOut = leave(11.25, venusRel, 6052e3, [[11.7, 1660, 240, 46], [12.2, 1840, 190, 30], [12.8, 2100, 130, 18]]);
  const vestaIn = arrive(VESTA_IN.keys, ...VESTA_IN.join);
  const vestaOut = leave(16.25, s => rel(s, 'vesta'), 262e3, [[16.65, 330, 505, 330], [17.05, -40, 500, 190], [17.5, -420, 490, 110]]);
  const plutoIn = arrive([[19.65, 1008, 540, 8], [19.9, 1000, 540, 14], [20.35, 978, 540, 30], [20.9, 940, 542, 64], [21.25, 885, 550, 116]], 20.9, 21.45);
  // Leaving Pluto: it falls away behind us inside the picture, down to a point, while the camera turns outward.
  const plutoOut = leave(23.5, s => rel(s, 'pluto'), 1188.3e3, [[23.95, 838, 535, 214], [24.35, 905, 520, 134], [24.75, 1000, 501, 66], [25.15, 1110, 479, 25], [25.55, 1205, 461, 8.5], [26.0, 1280, 447, 2.6], [26.6, 1335, 437, 0.8]]);
  // How far along the row of giants we are, in the same ln(distance) measure the row is laid out in. It follows the
  // counter's direction but lingers while all four are in frame.
  const along = curve([[16.4, 0.50], [17.4, 0.58], [18.2, 0.66], [18.95, 0.80], [19.35, 1.5], [19.7, 2.3], [19.95, 2.72], [20.3, 3.6], [20.6, 4.6]]);

  return {
    render(ctx) {
      const t = ctx.t;
      // Mars and Venus
      if (t < 13.4) {
        const fade = smooth(9.55, 9.9, t), m = (t < marsOut.te ? marsIn(ctx.state, ctx.rel('mars'), 3390e3) : marsOut(ctx.state));
        const v = t < venusOut.te ? venusIn(ctx.state, ctx.rel('mars', venusAt), 6052e3) : venusOut(ctx.state);
        Venus.draw(ctx, v.seen, { fade, q: v.q }); Mars.draw(ctx, m.seen, { fade, q: m.q });
        if (len(m.v) < 2e9) ctx.label('mars', m.v, 3390e3);
      }
      // Giants
      if (t > 16.4 && t < 20.6) {
        const fade = smooth(16.4, 17.0, t), u = along(t);
        const list = giants.map(p => ({ p, z: Math.log(p.D) - u })).sort((a, b) => b.z - a.z);
        for (const { p, z } of list) {
          const pos = add(mul(g.r, p.x), add(mul(g.u, p.y), mul(g.f, z)));
          // gone once it has slipped behind us
          const alive = smooth(-0.02, 0.05, z);
          if (alive > 0) {
            let sunDir = giantSun(pos, p.lift ? 0.72 : 0.40, p.lift ? 0.30 : 0.22);
            // Saturn: the Sun stands higher over the rings than we do, so their shadow crosses the globe
            if (p.lift) { const n = norm(p.pole); sunDir = norm(add(sunDir, mul(n, p.lift - dot(sunDir, n)))); }
            p.body.draw(ctx, pos, { fade: fade * alive, sunDir });
          }
          // each name tag fades out (from, to) before its planet slides off
          const q = z > p.r * 1.5 ? ctx.project(pos, p.r * (p.tag ?? 1)) : null;
          if (q) ctx.labelPx(p.name, ...q, 1 - smooth(...p.out, t)); else ctx.labelPx(p.name, -99, -99, 1, 0);
        }
      }
      // Vesta and the far points
      if (t > 11.2 && t < 18.3) {
        const fade = smooth(11.45, 11.85, t) * (1 - smooth(17.0, 17.6, t));
        if (fade > 0) {
          const a = fg.attributes.position; far.forEach((p, i) => { const q = ctx.rel('vesta', p.p); a.setXYZ(i, q[0] / 1e6, q[1] / 1e6, q[2] / 1e6); }); a.needsUpdate = true;
          fm.uniforms.k.value = fade; fm.uniforms.s.value = ctx.height / 1080; ctx.draw(farScene, 1, 1e6);
        }
        const c = t < vestaOut.te ? vestaIn(ctx.state, ctx.rel('vesta'), 262e3) : vestaOut(ctx.state);
        if (len(c.v) < 3e9 && t > 11.6) { ctx.renderer.setRenderTarget(ctx.target); ctx.renderer.clearDepth(); Vesta.draw(ctx, c.seen, { q: c.q }); }
        const vp = ctx.project(c.v, 262e3); if (vp) ctx.labelPx('vesta', vp[0] + vp[2] * 0.07, vp[1] - vp[2] * 0.66, 0.001);        // the line ends on sunlit ground, not on the dark edge
      }
      // Pluto and Charon
      if (t > 19.6) {
        const at = t < plutoOut.te ? plutoIn(ctx.state, ctx.rel('pluto'), 1188.3e3) : plutoOut(ctx.state), p = at.v, c = ctx.rel('pluto', charonAt), fade = 1 - smooth(25.8, 26.6, t);
        const two = [[Charon, c], [Pluto, p]].sort((a, b) => len(b[1]) - len(a[1]));
        for (const [o, v] of two) {
          if (o === Charon) o.draw(ctx, v, { fade: fade * smooth(20.9, 21.4, t) * (1 - smooth(23.2, 23.5, t)) });
          else o.draw(ctx, at.seen, { fade: fade * smooth(19.65, 19.9, t), q: at.q });
        }
        ctx.label('pluto', p, len(p) < 3e8 ? 1188e3 : 0);
      }
    },
    dispose() { for (const x of [mars, venus, jupiter, saturn, ringTex, uranus, neptune, plutoMap, Mars, Venus, Vesta, Charon, Pluto, fg, fm, ...giants.map(p => p.body)]) x.dispose(); },
  };
}
