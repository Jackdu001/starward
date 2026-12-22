// The Oort cloud: a huge, very faint, grainy ball of icy specks reaching about 50,000 AU, its inner part a little
// flattened, with a few long-period comets as faint streaks. Predicted, never seen: every speck here is invented.
import * as THREE from 'three';
import { AU, rng, rotate, norm, cross } from '../core/math.js';
import { ECL_NORTH, ecliptic } from '../core/space.js';
import { specks, gauss, ADD, QUAD_VERT } from './deep-common.js';

export function oort(engine) {
  const R = rng(5150), G = gauss(R), N = ECL_NORTH;
  const dir = () => { const z = R() * 2 - 1, a = R() * 6.2831853, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), s * Math.sin(a), z]; };
  // Units of 1000 AU. Only the bodies bright enough to pick out are drawn; the haze below carries the body of the cloud.
  const clumps = Array.from({ length: 150 }, () => { const d = dir(), r = 6 + 24 * Math.pow(R(), 1.2); return [d[0] * r, d[1] * r, d[2] * r, 0.6 + R() * 1.8]; });
  const count = 100000, data = new Float32Array(count * 5);
  for (let i = 0; i < count; i++) {
    const kind = R(); let p;
    if (kind < 0.07) {                                                   // inner cloud, flattened
      const d = dir(), r = 4 + Math.abs(G()) * 11, h = (d[0] * N[0] + d[1] * N[1] + d[2] * N[2]) * 0.5;
      p = [0, 1, 2].map(c => (d[c] - N[c] * h) * r);
    } else if (kind < 0.84) {                                            // outer shell, thinning away to 50,000 AU
      const d = dir(), r = R() < 0.04 ? 30 + R() * 20 : Math.min(36, Math.abs(19 + G() * 7));
      p = d.map(v => v * r);
    } else { const c = clumps[(R() * clumps.length) | 0]; p = [c[0] + G() * c[3], c[1] + G() * c[3], c[2] + G() * c[3]]; }
    data.set(p, i * 5);
    data[i * 5 + 3] = 0.0105 * Math.min(Math.pow(R() + 1e-4, -0.8), 90); data[i * 5 + 4] = R() < 0.18 ? 0.5 + 0.5 * R() : 0.25 * R();
  }
  const dots = specks(data, { sigma: 1.0, ref: 45, falloff: 1.0, cap: 0.4, minD: 0.8, defocus: 5, trail: 5, floor: 0.013 });

  // A few long-period comets: a small bright head and a gently curved tail pointing away from the Sun.
  const comets = [];
  for (const [lon, lat, r, long, bend] of [[52, 24, 15, 5.5, 0.22], [214, -14, 21, 4.0, -0.3], [318, 40, 12, 3.2, 0.26]]) {
    const out = ecliptic(lon, lat), side = norm(cross(N, out)), head = out.map(v => v * r);
    comets.push(...head, 0.6, 0.1);
    for (let i = 0; i < 1100; i++) {
      const s = Math.pow(R(), 1.3), wide = 0.03 + s * 0.3;
      const p = [0, 1, 2].map(c => head[c] + (out[c] * s + side[c] * bend * s * s) * long + G() * wide);
      comets.push(...p, 0.022 * Math.pow(1 - s, 1.6), 0.05);
    }
  }
  const streaks = specks(new Float32Array(comets), { sigma: 1.1, ref: 60, falloff: 0.6, cap: 0.5, minD: 3 });

  // The grain too fine to draw one by one: the summed light of countless specks along each line of sight.
  const u = { cam: { value: new THREE.Matrix3() }, sun: { value: new THREE.Vector3() }, tanH: { value: 1 }, res: { value: new THREE.Vector2() }, jit: { value: new THREE.Vector2() }, k: { value: 1 }, seed: { value: 0 }, en: { value: new THREE.Vector3(...N) } };
  const haze = new THREE.ShaderMaterial({
    ...ADD, uniforms: u, vertexShader: QUAD_VERT,
    fragmentShader: `uniform mat3 cam; uniform vec3 sun, en; uniform float tanH, k, seed; uniform vec2 res, jit;
float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec2 n = (gl_FragCoord.xy + vec2(jit.x, -jit.y)) / res * 2.0 - 1.0;
  vec3 d = normalize(transpose(cam) * vec3(n.x * tanH * res.x / res.y, n.y * tanH, -1.0));
  vec3 o = -sun;
  float B = dot(o, d), C = dot(o, o) - 54.0 * 54.0, D = B * B - C; if (D <= 0.0) discard;
  float t0 = max(-B - sqrt(D), 0.0), t1 = -B + sqrt(D); if (t1 <= t0) discard;
  const int STEPS = 40; float ds = (t1 - t0) / float(STEPS), j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))) + seed), sum = 0.0;
  for (int i = 0; i < STEPS; i++) {
    float t = t0 + (float(i) + j) * ds; vec3 p = o + d * t;
    float z = dot(p, en), r = length(p), rf = length(p + en * z * 1.2);       // rf: flattened distance, for the inner part
    float outer = exp(-pow((r - 19.0) / 9.0, 2.0)) * (1.0 - smoothstep(27.0, 38.0, r));
    float inner = exp(-rf * rf / 90.0) * 0.14 * smoothstep(1.0, 9.0, r);
    float m = 0.15 + 2.3 * noise(p * 0.15) * noise(p * 0.15 + 31.0) * (0.3 + 1.4 * noise(p * 0.42 + 9.0)) + 0.8 * pow(noise(p * 1.1 + 17.0), 3.0);
    sum += (outer * m + inner) * ds * smoothstep(0.0, 9.0, t);
  }
  gl_FragColor = vec4(vec3(0.6, 0.7, 0.92) * sum * k, 1.0);
}`,
  });
  return {
    dispose() { dots.dispose(); streaks.dispose(); haze.dispose(); },
    draw(ctx, cam, sun, sunPrev, k, hazeK, dotK = 1) {
      if (k <= 0.001) return;
      const unit = 1000 * AU;
      u.cam.value.copy(cam.view); u.sun.value.set(...sun).multiplyScalar(1 / unit); u.tanH.value = cam.tanH; u.res.value.set(ctx.width, ctx.height); u.jit.value.set(...ctx.jitter); u.seed.value = ctx.sub * 0.618; u.k.value = 0.00084 * k * hazeK;
      engine.pass(haze, ctx.target);
      dots.draw(ctx, cam, sun, sunPrev, unit, k * dotK);
      streaks.draw(ctx, cam, sun, sunPrev, unit, k);
    },
  };
}
