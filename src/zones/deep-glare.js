// A star close enough to dazzle: a tiny disc, the lens's soft halo round it and very faint thin diffraction lines.
import * as THREE from 'three';
import { ADD } from './deep-common.js';

export function glare(engine) {
  const u = { at: { value: new THREE.Vector2() }, R: { value: 100 }, rc: { value: 2 }, I: { value: 10 }, halo: { value: 0.2 }, r0: { value: 20 }, spike: { value: 0.3 }, col: { value: new THREE.Color() }, res: { value: new THREE.Vector2() }, seed: { value: 0 }, tail: { value: new THREE.Vector2() }, moments: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    ...ADD, uniforms: u,
    vertexShader: `uniform vec2 at, res, tail; uniform float R; varying vec2 q;
void main(){ q = position.xy * (R + abs(tail) * 0.5) + tail * 0.5; gl_Position = vec4((at + q) / res * 2.0 - 1.0, 0.0, 1.0); }`,
    fragmentShader: `uniform float R, rc, I, halo, r0, spike, seed, moments; uniform vec2 tail; uniform vec3 col; varying vec2 q;
float h(float n){ return fract(sin(n * 91.345) * 47453.21); }
float noise(float x, float n){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(mod(i, n) + seed), h(mod(i + 1.0, n) + seed), f); }
void main(){
  // A star that moves during the blended moment is drawn along its path, so the moments join into one smooth streak.
  float L2 = dot(tail, tail), L = sqrt(L2);
  vec2 p = q - tail * clamp(dot(q, tail) / max(L2, 1e-4), 0.0, 1.0);
  float thin = (2.0 * rc + 2.0) / (2.0 * rc + 2.0 + L);
  float fast = 1.0 / (1.0 + L * moments / (6.0 * rc + 24.0));      // how far it travels in the whole frame
  float soft = 0.9 + min(L * moments * 0.08, rc * 0.9);
  float r = length(p), a = atan(p.y, p.x) / 6.2831853 + 0.5;
  float win = smoothstep(R, R * 0.35, r);
  float disc = smoothstep(rc + soft, rc - soft, r);
  float limb = 1.0 - 0.35 * (1.0 - sqrt(max(1.0 - r * r / (rc * rc + 1.0), 0.0)));
  float inner = exp(-max(r - rc, 0.0) / (rc * 0.9 + 1.2));
  float x = r / r0;
  float lens = halo / pow(1.0 + x * x, 1.3) + halo * 0.035 / (1.0 + x * x / 36.0);
  lens *= 0.9 + 0.2 * noise(a * 90.0, 90.0) * noise(a * 23.0 + 5.0, 23.0);           // the faint streaked look of a real lens
  float lines = 0.0;
  for (int i = 0; i < 3; i++) {
    float th = 0.26 + float(i) * 1.0471976;
    float d = abs(dot(p, vec2(-sin(th), cos(th))));
    lines += exp(-d * d / 1.1);
  }
  lines *= spike * halo * 0.55 / (1.0 + x * 0.7) / (1.0 + x * x * 0.06);
  vec3 tint = mix(vec3(1.0), col, smoothstep(0.0, r0 * 1.2, r));
  vec3 c = col * (disc * I * limb + inner * I * 0.12) * thin / (1.0 + pow(L * moments / (rc * 1.7), 3.0)) + tint * col * (lens + lines * thin);
  gl_FragColor = vec4(c * win * fast, 1.0);
}`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    dispose() { mesh.geometry.dispose(); mat.dispose(); },
    /** v: camera-relative place; cam from the zone. o: rc (disc radius at 1080p), I, halo, r0, spike, col, seed, reach (how far the halo carries). */
    draw(ctx, c, v, o, vPrev) {
      const at = (m, w) => { const e = m.elements; return [e[0] * w[0] + e[3] * w[1] + e[6] * w[2], e[1] * w[0] + e[4] * w[1] + e[7] * w[2], e[2] * w[0] + e[5] * w[1] + e[8] * w[2]]; };
      const [x, y, z] = at(c.view, v);
      if (z >= 0) return;
      const S = ctx.height / 1080, sx = ctx.width / 2 + x / -z * c.f - ctx.jitter[0], sy = ctx.height / 2 + y / -z * c.f + ctx.jitter[1];
      const R = Math.min(1500, Math.max(o.rc * 6 + 12, o.r0 * 16) * (o.reach ?? 1)) * S;
      let tx = 0, ty = 0;
      if (vPrev) {
        const [a, b, d] = at(c.viewPrev, vPrev);
        if (d < 0) { tx = ctx.width / 2 + a / -d * c.f - ctx.jitter[0] - sx; ty = ctx.height / 2 + b / -d * c.f + ctx.jitter[1] - sy; }
        const L = Math.hypot(tx, ty), max = 260 * S; if (L > max) { tx *= max / L; ty *= max / L; }
      }
      u.tail.value.set(tx, ty); u.moments.value = ctx.count;
      if (sx < -R - 260 || sy < -R - 260 || sx > ctx.width + R + 260 || sy > ctx.height + R + 260) return;
      u.at.value.set(sx, sy); u.res.value.set(ctx.width, ctx.height); u.R.value = R; u.rc.value = o.rc * S; u.I.value = o.I; u.halo.value = o.halo; u.r0.value = o.r0 * S; u.spike.value = o.spike ?? 0.4; u.col.value.setRGB(...o.col); u.seed.value = o.seed ?? 0;
      engine.renderer.setRenderTarget(ctx.target); engine.renderer.render(scene, cam);
    },
  };
}
