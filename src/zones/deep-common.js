// Shared bits for the deep zone: additive drawing, seeded normal numbers, and the speck shader (soft points with short trails).
import * as THREE from 'three';
import { quatApply, quatInv } from '../core/math.js';

export const ADD = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false };
export const viewMatrix = (q, m = new THREE.Matrix3()) => { const i = quatInv(q), a = quatApply(i, [1, 0, 0]), b = quatApply(i, [0, 1, 0]), c = quatApply(i, [0, 0, 1]); return m.set(a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]); };
export const gauss = R => () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2831853 * R());
export const QUAD_VERT = 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** GLSL: along(x, len, sigma), the light of a moving soft point summed along its way, so that the pieces of one frame join without beads. */
export const TRAIL = `float erf(float x){ float y = x * x; return sign(x) * sqrt(1.0 - exp(-y * (1.2732 + 0.147 * y) / (1.0 + 0.147 * y))); }
// Brightness along a trail from 0 to len: 1 in the middle, and half at the ends, where the next piece takes over.
float along(float x, float len, float s){ if (len < 0.4 * s) return exp(-0.5 * (x - 0.5 * len) * (x - 0.5 * len) / (s * s)); float c = 0.70711 / s; return 0.5 * (erf(x * c) - erf((x - len) * c)) / erf(0.5 * len * c); }
`;

/**
 * Many small lights, each at a place measured from the Sun, drawn as soft dots that stretch into short trails when they
 * move across the frame. data: per speck x, y, z (in the caller's unit), brightness, warmth (0 icy blue .. 1 tan).
 * near/ref set how brightness falls with distance; minD fades out specks that would sit on the lens; trail is the longest
 * trail in a whole frame (px at 1080p): a faster speck is held nearer to its place in the middle of the frame, and dimmed.
 */
export function specks(data, { sigma, ref, falloff, cap, minD, defocus = 0, phase = 0, trail = 60, floor = 0 }) {
  const geo = new THREE.InstancedBufferGeometry(), ib = new THREE.InstancedInterleavedBuffer(data, 5);
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('p', new THREE.InterleavedBufferAttribute(ib, 3, 0)); geo.setAttribute('mc', new THREE.InterleavedBufferAttribute(ib, 2, 3)); geo.instanceCount = data.length / 5;
  const u = { sun: { value: new THREE.Vector3() }, sunPrev: { value: new THREE.Vector3() }, view: { value: new THREE.Matrix3() }, viewPrev: { value: new THREE.Matrix3() }, f: { value: 1 }, res: { value: new THREE.Vector2() }, jit: { value: new THREE.Vector2() }, k: { value: 1 }, S: { value: 1 }, part: { value: new THREE.Vector2(0, 1) }, trail: { value: trail }, gone: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    ...ADD, uniforms: u, defines: { SIGMA: sigma.toFixed(3), REF: ref.toFixed(5), FALLOFF: falloff.toFixed(3), CAP: cap.toFixed(4), MIND: minD.toFixed(5), DEFOCUS: defocus.toFixed(5), PHASE: phase.toFixed(3), FLOOR: floor.toFixed(5) },
    vertexShader: `attribute vec3 p; attribute vec2 mc; uniform vec3 sun, sunPrev; uniform mat3 view, viewPrev; uniform float f, k, S, trail, gone; uniform vec2 res, jit, part;
varying vec3 col; varying vec2 q; varying float len, sig, soft;
void main(){
  vec3 a = view * (p + sun), b = viewPrev * (p + sunPrev);
  float d = length(a);
  if (a.z > -0.3 * MIND) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 s1 = res * 0.5 + a.xy / -a.z * f - vec2(jit.x, -jit.y);
  vec2 s0 = b.z < -0.05 * MIND ? res * 0.5 + b.xy / -b.z * f - vec2(jit.x, -jit.y) : s1;
  vec2 dir = s1 - s0; len = length(dir);
  float whole = len * part.y / S, hold = min(1.0, trail / max(whole, 1e-3));
  s1 -= dir * (part.x + 0.5 - 0.5 * part.y) * (1.0 - hold); dir *= hold; len *= hold;
  dir = len > 1e-3 ? dir / len : vec2(1.0, 0.0);
  float blur = DEFOCUS > 0.0 ? min(DEFOCUS / d, 7.0) : 0.0;           // near specks fall out of focus
  sig = sqrt(SIGMA * SIGMA + blur * blur) * S;
  float peak = min(mc.x * pow(REF / d, FALLOFF), CAP) * smoothstep(0.35 * MIND, MIND, d) * k;
  if (PHASE > 0.0) { vec3 toSun = view * sun; peak *= 1.0 + PHASE * pow(max(dot(normalize(a), normalize(toSun)), 0.0), 6.0); }
  peak *= (SIGMA * SIGMA) / (SIGMA * SIGMA + blur * blur * 0.8);
  peak *= sig * 2.5 / (sig * 2.5 + len * 0.8) * pow(hold, 0.6) * (1.0 - smoothstep(180.0 * gone, 420.0 * gone, whole));
  if (FLOOR > 0.0) peak *= smoothstep(0.5 * FLOOR, 1.5 * FLOOR, peak);   // too faint to be seen one by one: left to the haze
  if (peak < 0.0006) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  soft = blur;
  col = mix(vec3(0.62, 0.78, 1.0), vec3(1.0, 0.76, 0.56), mc.y) * peak;
  float r = sig * 3.0;
  q = vec2(position.x > 0.0 ? len + r : -r, position.y * r);
  vec2 s = s1 - dir * len + dir * q.x + vec2(-dir.y, dir.x) * q.y;
  gl_Position = vec4(s / res * 2.0 - 1.0, 0.0, 1.0);
}`,
    fragmentShader: `varying vec3 col; varying vec2 q; varying float len, sig, soft;
${TRAIL}void main(){
  float x = q.x - clamp(q.x, 0.0, len), r2 = (x * x + q.y * q.y) / (sig * sig);
  float v = along(q.x, len, sig) * exp(-0.5 * q.y * q.y / (sig * sig));
  if (soft > 0.8) v = mix(v, smoothstep(4.5, 2.0, r2) * 0.6, clamp((soft - 0.8) / 2.0, 0.0, 1.0));
  gl_FragColor = vec4(col * v, 1.0);
}`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh);
  return {
    scene, u, dispose() { geo.dispose(); mat.dispose(); },
    /** cam: {view, viewPrev, f, jit, width, height} from the zone; sun, sunPrev: camera-relative metres; unit in metres. */
    draw(ctx, cam, sun, sunPrev, unit, k, stretch = 1) {      // stretch: how much longer a trail may be than usual, for the dive home
      u.trail.value = trail * stretch; u.gone.value = stretch;
      u.sun.value.set(...sun).multiplyScalar(1 / unit); u.sunPrev.value.set(...sunPrev).multiplyScalar(1 / unit);
      u.view.value.copy(cam.view); u.viewPrev.value.copy(cam.viewPrev); u.f.value = cam.f; u.jit.value.set(...ctx.jitter); u.res.value.set(ctx.width, ctx.height); u.S.value = ctx.height / 1080; u.k.value = k; u.part.value.set(ctx.sub, ctx.count);
      ctx.draw(scene, 0.1, 10);
    },
  };
}
