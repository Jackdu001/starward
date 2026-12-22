// Shared by the climb layers: full-screen ray setup in city axes, and the city haze seen from height.
import * as THREE from 'three';
import { CITY } from '../core/space.js';
import { SHUTTER } from '../core/look.js';

export const RE = 6371e3;
export const QUAD_VS = 'uniform mat4 uInv; uniform mat3 uRot; varying vec3 vRay; void main(){ vec4 v = uInv*vec4(position.xy,.5,1.); vRay = uRot*(v.xyz/v.w); gl_Position = vec4(position.xy,0.,1.); }';
export const rayUniforms = () => ({ uInv: { value: new THREE.Matrix4() }, uRot: { value: new THREE.Matrix3() } });
export function aimLocal(u, camera) {
  const [E, U, S] = CITY; u.uInv.value.copy(camera.projectionMatrixInverse);
  u.uRot.value.setFromMatrix4(camera.matrixWorld).premultiply(new THREE.Matrix3().set(E[0], E[1], E[2], U[0], U[1], U[2], S[0], S[1], S[2]));
}
// How much of the low haze lies between the eye (height hc) and a point (height h) at distance d.
export const HAZE = /* glsl */`
vec4 cityHaze(float d, float hc, float h){
  const float H = 900.; float lo = max(min(hc,h),0.), hi = max(max(hc,h),1.); float mean = hi-lo < 1. ? exp(-lo/H) : H*(exp(-lo/H)-exp(-hi/H))/(hi-lo);
  float k = 1. - exp(-d*mean/26000.);
  // Seen from a rooftop, the drizzle pales the far blocks as it does in the city zone, so nothing stands out black.
  float low = 1. - smoothstep(48., 420., hc);
  float kr = (1. - exp(-max(d-66., 0.)*.0068*exp(-max(mix(hc,h,.65),0.)/260.)))*.93*low;
  return vec4(mix(vec3(.030,.021,.022), vec3(.062,.046,.056), kr), 1. - (1.-k)*(1.-kr));
}`;

/** The moments one zone draws for one engine moment. At the fastest part of the climb the ground moves 100 pixels a frame:
 *  blurred over a full shutter that is mush, and in eight steps it is eight ghost copies. So the zone's shutter closes as
 *  the move speeds up (the blur stays under SMEAR pixels), and extra moments fill any step still wider than two pixels. */
const SMEAR = 13;
export function moments(engine, ctx, max) {
  if (ctx.t < 4 || ctx.t > 96.2) return [ctx];
  const mid = ctx.frame / 60, half = SHUTTER / 120, at = (t, k, n) => engine.context(Math.min(Math.max(t, 0), 96.9999), ctx.frame, k, n);
  const a = at(mid - half, 0, 1), b = at(mid + half, 0, 1), ra = a.rel('crossing', [0, 0, 0]), rb = b.rel('crossing', [0, 0, 0]), [E, , S] = CITY;
  const cam = CITY.map(v => -(v[0] * ra[0] + v[1] * ra[1] + v[2] * ra[2])), step = Math.max(cam[1] * 0.55, 45);
  let px = 0;                                                                 // screen motion of the ground over the engine's whole shutter
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const x = cam[0] + i * step, z = cam[2] + j * step, w = r => [0, 1, 2].map(k => r[k] + E[k] * x + S[k] * z);
    const p = a.project(w(ra)), q = b.project(w(rb));
    if (p && q && Math.abs(p[0] - 960) < 1100 && Math.abs(p[1] - 540) < 650) px = Math.max(px, Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  const shut = Math.min(1, SMEAR / Math.max(px, 1e-6)), t = mid + (ctx.t - mid) * shut, K = Math.min(max, Math.max(1, Math.ceil(px * shut / ctx.count / 2)));
  if (K === 1) return [shut < 1 ? at(t, ctx.sub, ctx.count) : ctx];
  const width = 2 * half * shut / ctx.count;
  return Array.from({ length: K }, (_, k) => at(t + ((k + 0.5) / K - 0.5) * width, ctx.sub * K + k, ctx.count * K));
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
