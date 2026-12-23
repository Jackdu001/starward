// Shared by the climb layers: full-screen ray setup in city axes, and the city haze seen from height.
import * as THREE from 'three';
import { CITY } from '../core/space.js';
import { SHUTTER } from '../core/look.js';
import { smooth } from '../core/math.js';

export const RE = 6371e3;
export const QUAD_VS = 'uniform mat4 uInv; uniform mat3 uRot; varying vec3 vRay; void main(){ vec4 v = uInv*vec4(position.xy,.5,1.); vRay = uRot*(v.xyz/v.w); gl_Position = vec4(position.xy,0.,1.); }';
export const rayUniforms = () => ({ uInv: { value: new THREE.Matrix4() }, uRot: { value: new THREE.Matrix3() } });
export function aimLocal(u, camera) {
  const [E, U, S] = CITY; u.uInv.value.copy(camera.projectionMatrixInverse);
  u.uRot.value.setFromMatrix4(camera.matrixWorld).premultiply(new THREE.Matrix3().set(E[0], E[1], E[2], U[0], U[1], U[2], S[0], S[1], S[2]));
}
// How much of the low, wet haze lies between the eye (height hc) and a point (height h) at distance d: the same air as in the
// street zone (thick near the ground, 220 m deep). Above 2 km it clears to the thin haze of an ordinary night.
export const HAZE = /* glsl */`
vec4 cityHaze(float d, float hc, float h){
  const float H = 220.; float lo = max(min(hc,h),0.), hi = max(max(hc,h),1.), mean = hi-lo < 1. ? exp(-lo/H) : H*(exp(-lo/H)-exp(-hi/H))/(hi-lo);
  float a = 1. - exp(-.0026*d*mean*mix(1., .35, smoothstep(700., 3000., hc)));
  return vec4(mix(vec3(.034,.024,.026), vec3(.016,.013,.019), smoothstep(60., 300., mix(hc, h, .5))), a);
}`;

/** How a district is exposed, given its light e on the photo's own scale (homes 0.3, the middle of Shibuya 7). local 1: low over the roofs, where
 *  an eye settles on the quiet streets and the bright ones are held back. local 0: from high up, one exposure for the whole city, as a camera has. */
export const DISTRICT = /* glsl */`
float district(float e, float local){ e = max(e, .006); float t = 1.2*e/(1.+1.2*e); return pow(t/e*pow(max(t, .02)/.10, -.55), local); }`;

/** Japan's lamps in the Earth scene while the camera is still close: exposed for Tokyo, which from orbit is by far the brightest place in Japan (the
 *  night map is burnt out over every big city and cannot say so). q: km east and north of the crossing. Past 4,000 km up it is 1: the globe as it was. */
export const JAPAN = /* glsl */`
float lampsNear(vec2 q, float altKm){ float d = dot(q-vec2(4.,2.), q-vec2(4.,2.)); vec2 n = q-vec2(-253.,-54.), o = q-vec2(-383.,-104.); return mix(.20*(1. - .6*exp(-dot(n,n)/900.) - .6*exp(-dot(o,o)/900.)) + 1.5*exp(-d/130.) + .34*exp(-d/900.), 1., smoothstep(6.8, 8.29, log(altKm))); }`;

/** The moments one zone draws for one engine moment. At the fastest part of the climb the ground moves 100 pixels a frame:
 *  blurred over a full shutter that is mush, and in eight steps it is eight ghost copies. So the zone's shutter closes as
 *  the move speeds up (the blur stays under SMEAR pixels, measured out in the corners and at roof height), and extra moments fill any step
 *  still wider than a pixel and a half, so a lamp draws a line and not a row of dots. Past 3,000 km up all is as the Earth scene has it. */
const SMEAR = [16, 13], GAP = [1.5, 2];
export function moments(engine, ctx, max) {
  if (ctx.t < 4 || ctx.t > 96.2) return [ctx];
  const mid = ctx.frame / 60, half = SHUTTER / 120, at = (t, k, n) => engine.context(Math.min(Math.max(t, 0), 96.9999), ctx.frame, k, n);
  const a = at(mid - half, 0, 1), b = at(mid + half, 0, 1), ra = a.rel('crossing', [0, 0, 0]), rb = b.rel('crossing', [0, 0, 0]), [E, U, S] = CITY;
  const cam = CITY.map(v => -(v[0] * ra[0] + v[1] * ra[1] + v[2] * ra[2])), far = smooth(Math.log(1.2e6), Math.log(3e6), Math.log(Math.max(cam[1], 1)));
  /** Screen motion over the engine's whole shutter: the most any point shows, on a square of n by n points step metres apart, at height y. */
  const motion = (n, step, y, X, Y) => { let px = 0; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const x = cam[0] + i * step, z = cam[2] + j * step, w = r => [0, 1, 2].map(k => r[k] + E[k] * x + U[k] * y + S[k] * z), p = a.project(w(ra)), q = b.project(w(rb));
    if (p && q && Math.abs(p[0] - 960) < X && Math.abs(p[1] - 540) < Y) px = Math.max(px, Math.hypot(q[0] - p[0], q[1] - p[1])); } return px; };
  const fine = far < 1 ? Math.max(motion(3, Math.max(cam[1] * 0.22, 18), 0, 990, 570), cam[1] < 3000 ? motion(3, Math.max(cam[1] * 0.20, 16), Math.min(25, cam[1] * 0.3), 990, 570) : 0) : 0;
  const px = fine * (1 - far) + (far > 0 ? motion(1, Math.max(cam[1] * 0.55, 45), 0, 1100, 650) : 0) * far, mix = v => v[0] + (v[1] - v[0]) * far;
  const shut = Math.min(1, mix(SMEAR) / Math.max(px, 1e-6)), t = mid + (ctx.t - mid) * shut, K = Math.min(max, Math.max(1, Math.ceil(px * shut / ctx.count / mix(GAP) - 0.05)));
  // Each moment is also shifted by part of a pixel, to smooth edges. In no order, those shifts turn a streak into a zigzag; so on a fast move they follow one gentle bow.
  const bow = (1 - far) * smooth(2.5, 5, px * shut), N = ctx.count * K, calm = (c, n) => { if (!bow || !c.jitter) return c; const u = (n + 0.5) / N, j = [c.jitter[0] * (1 - bow) + (u - 0.5) * bow, c.jitter[1] * (1 - bow) + 0.45 * Math.cos(Math.PI * u) * bow];
    return Object.assign(Object.create(c), { jitter: j, camera: (near, fr) => { const v = c.camera(near, fr); v.setViewOffset(c.width, c.height, j[0], j[1], c.width, c.height); return v; } }); };
  if (K === 1) return [calm(shut < 1 ? at(t, ctx.sub, ctx.count) : ctx, ctx.sub)];
  const width = 2 * half * shut / ctx.count;
  return Array.from({ length: K }, (_, k) => calm(at(t + ((k + 0.5) / K - 0.5) * width, ctx.sub * K + k, N), ctx.sub * K + k));
}

/** Averages several pictures into one target. */
export function averager(engine, w, h) {
  const sum = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
  const m = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D a; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = texture2D(a, vUv)*k; }', depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  const black = new THREE.Color(), old = new THREE.Color();
  return {
    texture: sum.texture,
    clear() { const r = engine.renderer, a = r.getClearAlpha(); r.getClearColor(old); r.setRenderTarget(sum); r.setClearColor(black, 0); r.clear(); r.setClearColor(old, a); },
    add(texture, k) { m.uniforms.a.value = texture; m.uniforms.k.value = k; engine.pass(m, sum); },
    dispose() { sum.dispose(); m.dispose(); },
  };
}
