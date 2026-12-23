// The Oort cloud: an immense, very faint, soft ball of light round the Sun with a few thousand far-apart icy specks in it,
// thinning away to nothing by about 50,000 AU, and a flatter inner part. Predicted, never seen: every speck is invented.
// Bodies this far out are frozen and dark, so nothing here has a glowing head or a tail.
import * as THREE from 'three';
import { AU, rng } from '../core/math.js';
import { ECL_NORTH } from '../core/space.js';
import { specks, gauss, ADD, QUAD_VERT } from './deep-common.js';

export function oort(engine) {
  const R = rng(5150), G = gauss(R), N = ECL_NORTH;
  const dir = () => { const z = R() * 2 - 1, a = R() * 6.2831853, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), s * Math.sin(a), z]; };
  // Units of 1000 AU. Two sets: the flattened inner cloud, spread evenly over every scale from 500 to 9,000 AU so that
  // specks keep streaming past as we back out through it, and the great round outer cloud.
  const fill = (count, place, light) => {
    const d = new Float32Array(count * 5);
    for (let i = 0; i < count; i++) { const p = place(), r = Math.hypot(...p); d.set(p, i * 5); d[i * 5 + 3] = light(r); d[i * 5 + 4] = R() < 0.2 ? 0.45 + 0.4 * R() : 0.25 * R(); }
    return d;
  };
  const inner = specks(fill(5600, () => {
    const d = dir(), r = 0.5 * Math.pow(18, R()), h = (d[0] * N[0] + d[1] * N[1] + d[2] * N[2]) * 0.55; return [0, 1, 2].map(c => (d[c] - N[c] * h) * r);
  }, r => 0.0011 * r * Math.min(Math.pow(R() + 1e-4, -0.75), 60)), { sigma: 0.85, ref: 45, falloff: 1.0, cap: 0.3, minD: 0.5, defocus: 0, trail: 26, floor: 0.008 });
  const outer = specks(fill(6000, () => {
    // Gathered unevenly, thinner and thinner outwards, so that they do not look like one more field of stars.
    for (;;) { const r = Math.min(52, 12.5 * Math.exp(G() * 0.5)), p = dir().map(v => v * r), c = 0.5 + 0.25 * (Math.sin(p[0] * 0.31 + 1.3 * Math.sin(p[1] * 0.17 + 2)) + Math.sin(p[2] * 0.27 + 1.1 * Math.sin(p[0] * 0.21 + 4))); if (R() < 0.4 + 0.6 * c * c) return p; }
  },
    () => 0.0066 * Math.min(Math.pow(R() + 1e-4, -0.92), 110)), { sigma: 1.15, ref: 60, falloff: 1.0, cap: 0.34, minD: 2.5, defocus: 9, trail: 16, floor: 0.011 });

  // The light of all the bodies too small to pick out, summed along each line of sight.
  const u = { cam: { value: new THREE.Matrix3() }, sun: { value: new THREE.Vector3() }, tanH: { value: 1 }, res: { value: new THREE.Vector2() }, jit: { value: new THREE.Vector2() }, k: { value: 1 }, away: { value: 1 }, seed: { value: 0 }, en: { value: new THREE.Vector3(...N) } };
  const haze = new THREE.ShaderMaterial({
    ...ADD, uniforms: u, vertexShader: QUAD_VERT,
    fragmentShader: `uniform mat3 cam; uniform vec3 sun, en; uniform float tanH, k, seed, away; uniform vec2 res, jit;
float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec2 n = (gl_FragCoord.xy + vec2(jit.x, -jit.y)) / res * 2.0 - 1.0;
  vec3 d = normalize(transpose(cam) * vec3(n.x * tanH * res.x / res.y, n.y * tanH, -1.0)), o = -sun;
  float B = dot(o, d), C = dot(o, o), D = B * B - C + 56.0 * 56.0; if (D <= 0.0) discard;
  float t0 = max(-B - sqrt(D), 0.0), t1 = -B + sqrt(D); if (t1 <= t0) discard;
  // Steps crowd in where the line of sight passes closest to the Sun.
  float b = sqrt(max(C - B * B, 0.0)) + 0.35, a0 = atan((t0 + B) / b), a1 = atan((t1 + B) / b);
  float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))) + seed), sum = 0.0, low = 0.0;
  // Inside the cloud its glow lies all round us and is no shape at all: there the inner part round the Sun leads.
  float outerK = mix(0.16, 1.65, away), innerK = mix(34.0, 21.0, away);
  const int STEPS = 36; float da = (a1 - a0) / float(STEPS);
  for (int i = 0; i < STEPS; i++) {
    float tn = tan(a0 + (float(i) + j) * da), t = tn * b - B, ds = b * (1.0 + tn * tn) * da; vec3 p = o + d * t;
    float r = length(p), z = dot(p, en), rf = length(p + en * z * 1.3);                                  // rf: flattened distance
    float round_ = smoothstep(1.0, 9.0, r) / (1.0 + pow(r / 16.0, 3.2)) * (1.0 - smoothstep(26.0, 55.0, r));
    float flat_ = innerK * smoothstep(0.2, 1.1, rf) / (1.0 + pow(rf / 1.7, 3.0));
    float m = 0.5 + 0.75 * noise(p * 0.11 + 5.0) + 0.5 * noise(p * 0.33 + 31.0) * noise(p * 0.12 + 17.0) + 0.3 * noise(p * 0.8 + 3.0);
    sum += (round_ * outerK + flat_) * m * ds * smoothstep(0.0, 0.25 * r + 0.3, t);
  }
  gl_FragColor = vec4(vec3(0.60, 0.70, 0.88) * sum * k, 1.0);
}`,
  });
  return {
    dispose() { inner.dispose(); outer.dispose(); haze.dispose(); },
    /** hazeK, nearK, farK: strength of the haze, of the inner specks and of the outer ones. away: 0 inside the cloud, 1 outside. */
    draw(ctx, cam, sun, sunPrev, hazeK, nearK, farK, away, stretch = 1) {
      if (hazeK + nearK + farK <= 0.002) return;
      const unit = 1000 * AU;
      u.cam.value.copy(cam.view); u.sun.value.set(...sun).multiplyScalar(1 / unit); u.tanH.value = cam.tanH; u.res.value.set(ctx.width, ctx.height); u.jit.value.set(...ctx.jitter); u.seed.value = ctx.sub * 0.618; u.k.value = 0.0009 * hazeK; u.away.value = away;
      if (hazeK > 0.001) engine.pass(haze, ctx.target);
      if (nearK > 0.001) inner.draw(ctx, cam, sun, sunPrev, unit, nearK, stretch);
      if (farK > 0.001) outer.draw(ctx, cam, sun, sunPrev, unit, farK, stretch);
    },
  };
}
