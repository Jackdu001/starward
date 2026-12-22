// The heliopause as a thin veil of plasma: a surface round the Sun, blunt towards the way the Sun travels through the
// gas between the stars and drawn out into a long fading tail behind. It gives off no light anyone could see; this is a
// drawing of where it is. Marched at half size, then laid over the frame.
import * as THREE from 'three';
import { AU, smooth } from '../core/math.js';
import { galactic } from '../core/space.js';
import { ADD, QUAD_VERT } from './deep-common.js';

export const NOSE = galactic(3.8, 14.9), NOSE_R = 109.8;
/** Distance of the veil from the Sun (AU) in the unit direction d. */
export const radius = d => NOSE_R * Math.min(4.2, Math.pow(Math.max(1e-3, (1 + d[0] * NOSE[0] + d[1] * NOSE[1] + d[2] * NOSE[2]) / 2), -0.45));

export function heliopause(engine) {
  const buf = new THREE.WebGLRenderTarget(engine.width >> 1, engine.height >> 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const u = { cam: { value: new THREE.Matrix3() }, sun: { value: new THREE.Vector3() }, tanH: { value: 1 }, res: { value: new THREE.Vector2(buf.width, buf.height) }, jit: { value: new THREE.Vector2() }, k: { value: 1 }, seed: { value: 0 }, t: { value: 0 }, pass: { value: 0 }, gap: { value: 0 }, nose: { value: new THREE.Vector3(...NOSE) } };
  const march = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: u, vertexShader: QUAD_VERT,
    fragmentShader: `uniform mat3 cam; uniform vec3 sun, nose; uniform float tanH, k, seed, t, pass, gap; uniform vec2 res, jit;
float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
float shell(float c){ return ${NOSE_R.toFixed(1)} * min(4.2, pow(max((1.0 + c) * 0.5, 1e-3), -0.45)); }
void main(){
  vec2 n = (gl_FragCoord.xy + vec2(jit.x, -jit.y) * 0.5) / res * 2.0 - 1.0;
  vec3 d = normalize(transpose(cam) * vec3(n.x * tanH * res.x / res.y, n.y * tanH, -1.0));
  vec3 o = -sun;
  float B = dot(o, d), C = dot(o, o) - 470.0 * 470.0, D = B * B - C;
  vec3 sum = vec3(0.0);
  if (D > 0.0) {
    float s = max(-B - sqrt(D), 0.0), end = -B + sqrt(D);
    float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))) + seed);
    s += j * 3.0;
    for (int i = 0; i < 110; i++) {
      if (s > end) break;
      vec3 p = o + d * s; float r = length(p); vec3 q = p / max(r, 1e-3);
      float c = dot(q, nose), R = shell(c), w = 0.04 * R * (1.0 + 1.6 * smoothstep(220.0, 700.0, length(o))), f = r - R;      // far off: a softer, deeper edge
      // Faint folds: the surface is gently uneven, and streaked along the flow from nose to tail.
      vec3 e = q - nose * c; e /= 0.3 + length(e);
      float fold = noise(q * 5.0 + vec3(0.0, t * 0.05, 0.0)) - 0.5;
      f += (fold * 2.6 + (noise(q * 13.0) - 0.5) * 1.3 + (noise(q * 37.0) - 0.5) * 0.45) * w;
      if (abs(f) < 4.2 * w) {
        float g = (f + 2.4 * w) / (0.6 * w);
        float dens = exp(-f * f / (w * w * (0.9 + 0.8 * fold * fold * 4.0))) * 0.8 + 0.3 * exp(-g * g) * noise(q * 9.0 + 2.0);          // the sheet and a fainter fold inside it
        float streak = noise(e * 9.0 + vec3(c * 1.3 - t * 0.03, fold * 2.0, 0.0));
        float fine = noise(e * 31.0 + vec3(fold * 5.0, c * 3.5 - t * 0.08, 0.0));
        float band = noise(q * 3.1 + 4.0);
        float fil = 1.0 - abs(noise(e * 17.0 + vec3(fold * 6.0, c * 2.2 - t * 0.05, 0.0)) * 2.0 - 1.0);
        float tex = 0.05 + 3.2 * streak * streak * streak * (0.25 + 1.5 * fine * fine) + 0.9 * pow(fil, 7.0) * band + 0.5 * smoothstep(0.55, 0.85, band);
        tex *= 0.25 + 1.5 * smoothstep(0.2, 0.75, noise(q * 2.0 + 23.0));
        // From far outside, fine streaks would read as tentacles: keep broad, soft mottling.
        tex = mix(tex, 0.35 + 1.3 * band * band + 0.35 * fine, 0.75 * smoothstep(220.0, 600.0, length(o)));
        float tail = 1.0 - smoothstep(1.05, 2.9, R / ${NOSE_R.toFixed(1)});
        float graze = 0.2 + 0.8 * abs(dot(d, q));               // thin where the line of sight only skims it: no hard rim
        float warm = smoothstep(0.5, 0.75, noise(q * 2.3 + 11.0)) * 0.35 + smoothstep(0.6, 1.0, c) * 0.3;
        vec3 col = mix(vec3(0.34, 0.47, 0.76), vec3(0.86, 0.62, 0.42), clamp(warm, 0.0, 1.0));
        float step_ = 0.55 * w;
        sum += col * dens * tex * tail * graze * step_ / w * (0.75 + 0.25 * ${NOSE_R.toFixed(1)} / R) * smoothstep(0.5, 8.0, s);
        s += step_;
      } else s += max(0.55 * w, (abs(f) - 3.8 * w) * 0.6);
    }
  }
  // Looking along the edge piles up the light: hold that down so the outline stays soft and no hard rim forms.
  vec3 v = sum * k; v /= 1.0 + dot(v, vec3(0.3, 0.6, 0.1)) * 30.0;
  // Passing through. We back out through the wall, so it reaches us from the edges of the view, closes over it and then
  // gathers inward ahead of us. Three thin layers at different depths, each of broken, grainy threads drawn out along the
  // flow: a drawing of thin plasma seen nearly edge-on.
  if (pass > 0.0) {
    vec3 ax = normalize(sun), e1 = normalize(nose - ax * dot(nose, ax)), e2 = cross(ax, e1);
    float fz = dot(d, ax);
    if (fz > 0.3) {
      vec2 x = vec2(dot(d, e1), dot(d, e2)) / fz;
      float rc = 0.72 * (1.0 - smoothstep(-15.0, 1.0, gap));
      float mask = smoothstep(rc - 0.2, rc + 0.28, length(x) + (noise(vec3(x * 2.3, 3.0)) - 0.5) * 0.4);
      vec3 near = vec3(0.0);
      for (int i = 0; i < 3; i++) {
        float fi = float(i), zl = exp(gap / (19.0 + 15.0 * fi));
        vec2 bent = vec2(x.x, x.y + 0.2 * x.x * x.x);          // all layers curve alike, round the blunt front
        vec2 p = mat2(0.906, 0.423, -0.423, 0.906) * bent * zl * (1.0 + 0.8 * fi) + vec2(7.3, 3.1) * fi;
        p.y += (noise(vec3(p * 1.6, fi)) - 0.5) * 0.55 + (noise(vec3(p * 4.7, fi + 9.0)) - 0.5) * 0.07;
        float n1 = noise(vec3(p.x * 0.55, p.y * 9.0, fi * 11.0)), n2 = noise(vec3(p.x * 1.3, p.y * 31.0, fi * 11.0 + 5.0));
        float broke = smoothstep(0.38, 0.8, noise(vec3(p.x * 2.1, p.y * 3.0, fi * 5.0 + 2.0)));
        float fil = pow(1.0 - abs(n1 * 2.0 - 1.0), 4.0) * broke + 0.8 * pow(1.0 - abs(n2 * 2.0 - 1.0), 8.0) * smoothstep(0.4, 0.75, noise(vec3(p * 5.5, fi + 31.0)));
        float cloud = smoothstep(0.32, 0.9, noise(vec3(p.x * 1.1, p.y * 2.6, fi + 20.0)));
        float fine = noise(vec3(vec2(p.x * 60.0, p.y * 190.0) / (1.0 + 0.8 * fi), fi + 40.0)), dots = noise(vec3(p * 210.0 / (1.0 + 0.8 * fi), fi + 50.0));
        float grain = (0.45 + 1.1 * fine) * (0.4 + 2.4 * dots * dots * dots);
        float patch_ = 0.15 + 1.7 * smoothstep(0.3, 0.78, noise(vec3(p * 0.9, fi + 61.0)));
        vec3 tint = mix(vec3(0.36, 0.49, 0.74), vec3(0.72, 0.58, 0.44), smoothstep(0.55, 0.8, noise(vec3(p * 1.4, fi + 71.0))));
        near += tint * (1.25 * fil + 0.2 * cloud) * grain * patch_ * (1.0 - 0.27 * fi);
      }
      v += near * mask * pass * 0.055 * smoothstep(0.3, 0.6, fz) * (0.22 + 0.78 * smoothstep(0.04, 0.5, length(x)));
    }
  }
  gl_FragColor = vec4(v, 1.0);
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
    draw(ctx, cam, sun, k, pass = 0) {
      if (k <= 0.001) return;
      u.cam.value.copy(cam.view); u.sun.value.set(...sun).multiplyScalar(1 / AU); u.tanH.value = cam.tanH; u.jit.value.set(...ctx.jitter); u.seed.value = ctx.sub * 0.618; u.t.value = ctx.t; u.k.value = 0.017 * k; 
      const D = u.sun.value.length();
      u.gap.value = D - radius(u.sun.value.toArray().map(v => -v / D));      // how far the camera is beyond the wall, AU
      u.pass.value = pass * smooth(-19, -4, u.gap.value) * (1 - smooth(9, 27, u.gap.value));
      engine.pass(march, buf); engine.pass(comp, ctx.target);
    },
  };
}
