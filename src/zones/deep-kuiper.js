// The Kuiper belt: a thick ring of icy specks 30 to 50 AU out, a very faint haze between them, and the giants' orbits
// as hairlines. Specks and haze are invented within the belt's real extent; they are far too faint to see by eye.
import * as THREE from 'three';
import { AU, rng } from '../core/math.js';
import { ecliptic, ECL_NORTH } from '../core/space.js';
import { specks, gauss, ADD, QUAD_VERT } from './deep-common.js';

const E1 = ecliptic(0, 0), E2 = ecliptic(90, 0), N = ECL_NORTH;
export function kuiper(engine) {
  const R = rng(3050), G = gauss(R), n = 110000, data = new Float32Array(n * 5);
  for (let i = 0; i < n; i++) {
    const kind = R();
    let a = kind < 0.55 ? 43.8 + G() * 2.0 : kind < 0.75 ? 39.4 + G() * 0.7 : kind < 0.98 ? 34 + R() * 14 : 48 + Math.abs(G()) * 6;
    if (kind < 0.55 && a > 47.6) a = 47.6 - R() * 3;                  // the outer edge is fairly sharp
    let M = R() * 6.2831853;
    // Bodies locked in step with Neptune gather a quarter turn ahead of and behind it.
    if (kind >= 0.55 && kind < 0.75 && R() < 0.8) M = (R() < 0.5 ? 1.57 : 4.71) + G() * 0.55;
    const e = Math.abs(G()) * (kind > 0.98 ? 0.14 : 0.05), rr = a * (1 - e * Math.cos(M));
    const inc = Math.abs(G()) * (R() < 0.08 ? 0.14 : 0.05), u = R() * 6.2831853;
    const w = kind >= 0.55 && kind < 0.75 ? 0.8 : R() * 6.2831853, x = rr * Math.cos(M + w), y = rr * Math.sin(M + w), z = rr * Math.sin(inc) * Math.sin(u);
    for (let c = 0; c < 3; c++) data[i * 5 + c] = E1[c] * x + E2[c] * y + N[c] * z;
    const L = Math.min(Math.pow(R() + 1e-4, -0.7), 60);             // many faint ones, a few bright
    const az = Math.atan2(y, x);
    const gaps = Math.max(0.2, 0.68 + 0.36 * Math.cos(2 * az - 1.6) + 0.26 * Math.sin(5 * az + 1) + 0.26 * Math.sin(11 * az + 4));
    data[i * 5 + 3] = 0.015 * L * gaps; data[i * 5 + 4] = R() < 0.4 ? 0.55 + 0.45 * R() : 0.3 * R();
  }
  const dots = specks(data, { sigma: 0.8, ref: 60, falloff: 1.25, cap: 0.45, minD: 24, defocus: 7, phase: 1.2, floor: 0.012 });

  const u = { cam: { value: new THREE.Matrix3() }, sun: { value: new THREE.Vector3() }, tanH: { value: 1 }, res: { value: new THREE.Vector2() }, jit: { value: new THREE.Vector2() }, k: { value: 1 }, seed: { value: 0 }, e1: { value: new THREE.Vector3(...E1) }, e2: { value: new THREE.Vector3(...E2) }, en: { value: new THREE.Vector3(...N) } };
  const haze = new THREE.ShaderMaterial({
    ...ADD, uniforms: u, vertexShader: QUAD_VERT,
    fragmentShader: `uniform mat3 cam; uniform vec3 sun, e1, e2, en; uniform float tanH, k, seed; uniform vec2 res, jit;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec2 n = (gl_FragCoord.xy + vec2(jit.x, -jit.y)) / res * 2.0 - 1.0;
  vec3 w = normalize(transpose(cam) * vec3(n.x * tanH * res.x / res.y, n.y * tanH, -1.0));
  vec3 d = vec3(dot(w, e1), dot(w, e2), dot(w, en)), o = -vec3(dot(sun, e1), dot(sun, e2), dot(sun, en));
  // Only the slab the belt lives in, inside a 62 AU sphere.
  float B = dot(o, d), C = dot(o, o) - 62.0 * 62.0, D = B * B - C; if (D <= 0.0) discard;
  float t0 = max(-B - sqrt(D), 0.0), t1 = -B + sqrt(D);
  if (abs(d.z) > 1e-5) { float a = (-15.0 - o.z) / d.z, b = (15.0 - o.z) / d.z; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)); } else if (abs(o.z) > 15.0) discard;
  if (t1 <= t0) discard;
  const int STEPS = 28; float ds = (t1 - t0) / float(STEPS), j = h(gl_FragCoord.xy + seed), sum = 0.0;
  for (int i = 0; i < STEPS; i++) {
    float t = t0 + (float(i) + j) * ds; vec3 p = o + d * t; float r = length(p.xy);
    float ring = smoothstep(29.0, 41.0, r) * (1.0 - smoothstep(45.5, 50.5, r));
    if (ring <= 0.0) continue;
    float H = 0.11 * r, z = p.z / H;
    float az = atan(p.y, p.x);
    float clump = (0.05 + 2.4 * n2(p.xy * 0.09) * n2(p.xy * 0.09) * (0.25 + 1.5 * n2(p.xy * 0.37 + 7.0))) * (0.75 + 0.45 * cos(2.0 * az - 1.6));
    sum += ring * exp(-0.5 * z * z) * clump * ds * smoothstep(1.0, 14.0, t);
  }
  vec3 toSun = normalize(-o);
  float fwd = 1.0 + 1.6 * pow(max(dot(d, toSun), 0.0), 5.0);
  gl_FragColor = vec4(vec3(0.66, 0.72, 0.86) * sum * fwd * k, 1.0);
}`,
  });

  const pos = [];
  for (const a of [5.2, 9.6, 19.2, 30.1]) for (let i = 0; i < 720; i++) for (const j of [i, i + 1]) { const t = j / 720 * 6.2831853; for (let c = 0; c < 3; c++) pos.push((E1[c] * Math.cos(t) + E2[c] * Math.sin(t)) * a); }
  const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const lineMat = new THREE.LineBasicMaterial({ ...ADD, color: new THREE.Color(0.35, 0.5, 0.75) });
  const lines = new THREE.LineSegments(lineGeo, lineMat); lines.frustumCulled = false; const lineScene = new THREE.Scene(); lineScene.add(lines);

  return {
    dispose() { dots.dispose(); haze.dispose(); lineGeo.dispose(); lineMat.dispose(); },
    draw(ctx, cam, sun, sunPrev, k, orbitK) {
      if (k <= 0.001) return;
      const S = sun.map(v => v / AU);
      u.cam.value.copy(cam.view); u.sun.value.set(...S); u.tanH.value = cam.tanH; u.res.value.set(ctx.width, ctx.height); u.jit.value.set(...ctx.jitter); u.seed.value = ctx.sub * 17.13; u.k.value = 0.00048 * k;
      engine.pass(haze, ctx.target);
      if (orbitK > 0.001) { lines.position.set(...S); lineMat.color.setRGB(0.3, 0.45, 0.7).multiplyScalar(0.035 * orbitK * k); ctx.draw(lineScene, 0.05, 2000); }
      dots.draw(ctx, cam, sun, sunPrev, AU, k);
    },
  };
}
