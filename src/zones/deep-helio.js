// The heliopause: ONE thin, curved wall round the Sun, blunt towards the way the Sun travels (galactic l 3.8, b 14.9) and
// open into a long tail behind. It gives off no light anyone could see; this is a drawing of where it is. Its brightness
// comes only from how long the line of sight runs inside the wall, so it is nearly invisible face-on and shows as one soft
// arc where we look along it, like the airglow round the Earth's edge. Marched at half size, then laid over the frame.
import * as THREE from 'three';
import { AU, dot, len, smooth } from '../core/math.js';
import { galactic } from '../core/space.js';
import { ADD, QUAD_VERT } from './deep-common.js';

export const NOSE = galactic(3.8, 14.9);
const FRONT = 108, SIDE = 119.4, FLARE = 62, OPEN = 380;             // AU: Sun to nose, half-width at the Sun, how much the tail widens, over what length
const IN = 6.5, OUT = 1.7, FADE = 330;                               // AU: soft inner edge, sharper outer edge, length over which the tail dies away

// Slow, shallow swells of the wall: [height in AU, wave vector (per AU), phase].
const SWELL = [[2.1, [0.031, -0.017, 0.012], 0.4], [1.7, [-0.014, 0.037, 0.026], 2.1], [1.2, [0.045, 0.030, -0.041], 4.0], [0.7, [-0.071, 0.052, 0.063], 1.2], [0.4, [0.13, -0.11, 0.09], 5.3]];
const swell = (p, near) => SWELL.reduce((s, [a, k, c]) => s + a * (a < 1 ? near : 1) * Math.sin(dot(p, k) + c), 0);      // near: 0 beside the camera, 1 from 25 AU on
/** How far a place (AU from the Sun) lies outside the smooth wall; negative inside. */
export function beyond(p) {
  const z = dot(p, NOSE), r = Math.sqrt(Math.max(dot(p, p) - z * z, 0));
  if (z <= 0) return r - SIDE - FLARE * (1 - 1 / (1 + (z / OPEN) ** 2));
  const a = Math.hypot(r / SIDE, z / FRONT), b = Math.hypot(r / SIDE ** 2, z / FRONT ** 2); return a * (a - 1) / b;
}
/** Length of wall (AU) along a line of sight from o in direction d, the same sum as the shader without its fine structure. */
export function column(o, d, wide = 1, calm = 1, feather = 1) {
  let s = 0.3, sum = 0; const p = [0, 0, 0];
  for (let i = 0; i < 400 && s < 1600; i++) {
    for (let c = 0; c < 3; c++) p[c] = o[c] + d[c] * s;
    const f = beyond(p) + calm * swell(p, smooth(5, 25, s)), w = f > 0 ? OUT * wide * feather : IN * wide, step = Math.max(0.35 * w, (Math.abs(f) - 3 * w) * 0.7);
    if (Math.abs(f) < 3.2 * w) sum += Math.exp(-(f > 0 ? (y => y * y + (1.6 * y - y * y) * Math.min(1, feather - 1))(f / w) : f * f / (w * w))) * Math.exp(Math.min(dot(p, NOSE), 0) / FADE) * step * smooth(0, 5, s) * (f > 0 ? 0.25 : 1);
    s += step;
  }
  return sum;
}

export function heliopause(engine) {
  const buf = new THREE.WebGLRenderTarget(engine.width >> 1, engine.height >> 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const u = { cam: { value: new THREE.Matrix3() }, sun: { value: new THREE.Vector3() }, tanH: { value: 1 }, res: { value: new THREE.Vector2(buf.width, buf.height) }, jit: { value: new THREE.Vector2() }, k: { value: 1 }, seed: { value: 0 }, wide: { value: 1 }, calm: { value: 1 }, feather: { value: 1 }, reach: { value: 1 }, nose: { value: new THREE.Vector3(...NOSE) } };
  const n = v => v.toFixed(3);
  const march = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: u, vertexShader: QUAD_VERT,
    fragmentShader: `uniform mat3 cam; uniform vec3 sun, nose; uniform float tanH, k, seed, wide, calm, feather, reach; uniform vec2 res, jit;
float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
float beyond(vec3 p, float z){
  float r = sqrt(max(dot(p, p) - z * z, 0.0));
  if (z <= 0.0) { float q = z / ${n(OPEN)}; return r - ${n(SIDE)} - ${n(FLARE)} * (1.0 - 1.0 / (1.0 + q * q)); }
  float a = length(vec2(r / ${n(SIDE)}, z / ${n(FRONT)})), b = length(vec2(r / ${n(SIDE * SIDE)}, z / ${n(FRONT * FRONT)})); return a * (a - 1.0) / b; }
float swell(vec3 p, float near){ return ${SWELL.map(([a, k, c]) => `${n(a)}${a < 1 ? ' * near' : ''} * sin(dot(p, vec3(${k.map(n)})) + ${n(c)})`).join(' + ')}; }
void main(){
  vec2 q = (gl_FragCoord.xy + vec2(jit.x, -jit.y) * 0.5) / res * 2.0 - 1.0;
  vec3 d = normalize(transpose(cam) * vec3(q.x * tanH * res.x / res.y, q.y * tanH, -1.0)), o = -sun;
  float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))) + seed), s = 0.2, sum = 0.0, warm = 0.0;
  float far = length(o) + 1500.0, fine = 1.0 - smoothstep(1.02, 1.14, wide);
  for (int i = 0; i < 420; i++) {
    if (s > far) break;
    vec3 p = o + d * s; float z = dot(p, nose), f = beyond(p, z);
    f += calm * swell(p, smoothstep(5.0, 25.0, s));
    float w = (f > 0.0 ? ${n(OUT)} * feather : ${n(IN)}) * wide, stp = max(0.33 * w, (abs(f) - 3.2 * w) * 0.6);
    if (abs(f) < 3.2 * w) {
      float y0 = f / w, pr = exp(-(f > 0.0 ? mix(y0 * y0, 1.6 * y0, clamp(feather - 1.0, 0.0, 1.0)) : y0 * y0)) * exp(min(z, 0.0) / ${n(FADE)}) * (0.8 + 0.5 * smoothstep(-20.0, 100.0, z));
      // Fine broken structure, drawn out along the flow from nose to tail, and thin uneven layers inside the wall that show
      // as faint lines running along the arc. Both average out along a long line of sight, so the contrast stays low.
      vec3 e = p - nose * z, g = e * 0.11 + nose * z * 0.018;
      float a = noise(g + f * 0.10), b = noise(g * 3.1 + 7.0 + f * 0.2), c = noise(p * 0.55 + 11.0), m = noise(p * 0.012 + 5.0);
      float y = f / wide + 3.0 * (noise(p * 0.009 + 21.0) - 0.5), l1 = noise(vec3(y * 0.75, g.xy * 0.16 + 4.0)), l2 = noise(vec3(y * 1.9 + 9.0, g.yz * 0.3));
      float tex = (0.6 + 0.8 * smoothstep(0.25, 0.8, m)) * (0.35 + 1.3 * a * (0.35 + 1.3 * b)) * (0.7 + 0.6 * c) * (0.3 + 1.5 * mix(0.3, l1 * l1, 0.4 + 0.6 * fine) + 0.9 * mix(0.3, l2 * l2, fine));
      float add = pr * tex * stp * smoothstep(0.0, 5.0, s) * mix(1.0 - smoothstep(170.0, 290.0, s), 1.0, reach);
      sum += add; warm += add * smoothstep(-0.2, -1.6, f / w);
    }
    s += stp * (i == 0 ? j + 0.02 : 1.0);
  }
  // Face-on the wall is a few AU deep, along its edge sixty or more: a curve that keeps the first almost unseen.
  float x = sum / 40.0, v = x * sqrt(x) / (1.0 + 0.35 * x);
  vec3 col = mix(vec3(0.44, 0.56, 0.78), vec3(0.78, 0.66, 0.56), 0.55 * warm / max(sum, 1e-4));
  gl_FragColor = vec4(col * v * k, 1.0);
}`,
  });
  const comp = new THREE.ShaderMaterial({
    ...ADD, uniforms: { a: { value: buf.texture }, full: { value: new THREE.Vector2(engine.width, engine.height) }, px: { value: new THREE.Vector2(1 / buf.width, 1 / buf.height) } }, vertexShader: QUAD_VERT,
    fragmentShader: `uniform sampler2D a; uniform vec2 full, px;
void main(){ vec2 v = gl_FragCoord.xy / full;
  vec3 c = texture2D(a, v + px * vec2(0.5, 0.25)).rgb + texture2D(a, v + px * vec2(-0.25, 0.5)).rgb + texture2D(a, v + px * vec2(-0.5, -0.25)).rgb + texture2D(a, v + px * vec2(0.25, -0.5)).rgb;
  gl_FragColor = vec4(c * 0.25, 1.0); }`,
  });
  return {
    dispose() { buf.dispose(); march.dispose(); comp.dispose(); },
    /** calm: 1 the wall with its slow swells, less smooths them out. feather: from 1 to 2 and up, the outer edge
     * widens and its light dies away slowly instead of stopping. */
    draw(ctx, cam, sun, k, calm = 1, feather = 1, reach = 1) {
      if (k <= 0.001) return;
      u.cam.value.copy(cam.view); u.sun.value.set(...sun).multiplyScalar(1 / AU); u.tanH.value = cam.tanH; u.jit.value.set(...ctx.jitter); u.seed.value = ctx.sub * 0.618; u.k.value = 0.068 * k;
      u.calm.value = calm; u.feather.value = feather; u.reach.value = reach; u.wide.value = widen(len(sun) / AU);
      engine.pass(march, buf); engine.pass(comp, ctx.target);
    },
  };
}
/** Seen from far off the wall is drawn a little thicker, so the outline stays soft. */
export const widen = au => 1 + Math.max(0, au - 150) / 420;
