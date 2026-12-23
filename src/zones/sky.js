// The real sky: NASA's Deep Star Map behind (diffuse light and faint grain), and the HYG catalogue as sharp stars in
// their true places in three dimensions, so near stars show parallax and draw short trails when the camera races past.
import * as THREE from 'three';
import { state, rel } from '../core/path.js';
import { LY, DEG, smooth, curve, quatApply, quatInv } from '../core/math.js';
import { SHUTTER } from '../core/look.js';
import { TRAIL } from './deep-common.js';

const E2G = [[-0.0548755604, 0.4941094279, -0.8676661490], [-0.8734370902, -0.4448296300, -0.1980763734], [-0.4838350155, 0.7469822445, 0.4559837762]];
const gain = curve([[5, 1], [9, 1], [11, 0.75], [21, 0.75], [26, 1.0], [38, 1.05], [44, 0.9], [49, 1.1], [56, 1.1], [90, 1.1], [92.2, 1.9], [97, 1.9]]);
const band = curve([[5, 1.5], [11, 1.5], [21, 1.5], [26, 1.0], [35.5, 1.0], [37, 0.6], [39, 0.75], [43, 0.6], [46.3, 0.7], [47.2, 1.9], [47.9, 1.8], [49, 1.0], [90, 1.0], [92.2, 2.4], [97, 2.4]]);   // strength of the soft Milky Way light

const REACH = 2.2, CLEAR = 0.28, PER_LY3 = 75;      // the icy specks of the leap: how far from the route they reach and how near they may come (light years), and how many there are in a cubic light year
async function bin(url) { const r = await fetch(url); if (!r.ok) throw Error('missing ' + url + ' (run node tools/prepare-sky.mjs)'); return r.arrayBuffer(); }
/** World-to-camera matrix for an orientation. */
export const viewMatrix = (q, m = new THREE.Matrix3()) => { const i = quatInv(q), a = quatApply(i, [1, 0, 0]), b = quatApply(i, [0, 1, 0]), c = quatApply(i, [0, 0, 1]); return m.set(a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]); };

export async function create(engine) {
  const [skyBuf, starBuf] = await Promise.all([bin('/assets/large/sky/sky.bin'), bin('/assets/large/sky/stars.bin')]);
  const mips = []; for (let w = 8192, h = 4096, at = 0; ; w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) { mips.push({ data: new Uint32Array(skyBuf, at, w * h), width: w, height: h }); at += w * h * 4; if (w === 1 && h === 1) break; }
  const map = new THREE.DataTexture(mips[0].data, 8192, 4096, THREE.RGBFormat, THREE.UnsignedInt5999Type);
  Object.assign(map, { mipmaps: mips, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, needsUpdate: true });

  const add = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false };
  const bg = new THREE.ShaderMaterial({
    ...add, uniforms: { map: { value: map }, cam: { value: new THREE.Matrix3() }, tanH: { value: 1 }, jit: { value: new THREE.Vector2() }, res: { value: new THREE.Vector2(engine.width, engine.height) }, k: { value: 1 }, lod: { value: 0 }, soft: { value: 1 }, grain: { value: 0.4 }, lift: { value: 0 }, e0: { value: new THREE.Vector3(...E2G[0]) }, e1: { value: new THREE.Vector3(...E2G[1]) }, e2: { value: new THREE.Vector3(...E2G[2]) } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform mat3 cam; uniform float tanH, k, lod, soft, grain, lift; uniform vec2 jit, res; uniform vec3 e0, e1, e2;
// The two Magellanic Clouds would be grey smudges at the speed of the dive home: they are left out of it.
float clear(vec3 d, float l, float b, float r){ return smoothstep(r * 0.45, r, degrees(acos(clamp(dot(d, vec3(cos(b) * cos(l), cos(b) * sin(l), sin(b))), -1.0, 1.0)))); }
void main(){
  vec2 n = (gl_FragCoord.xy + vec2(jit.x, -jit.y)) / res * 2.0 - 1.0;
  vec3 d = normalize(transpose(cam) * vec3(n.x * tanH * res.x / res.y, n.y * tanH, -1.0));
  vec3 q = vec3(dot(d, e0), dot(d, e1), dot(d, e2));
  vec2 uv = vec2(fract(0.5 - atan(q.y, q.x) / 6.2831853), acos(clamp(q.z, -1.0, 1.0)) / 3.14159265);
  vec3 c = textureLod(map, uv, lod).rgb;
  // The map's countless faint stars would be an even speckle on a small screen: keep them, but well below the soft light.
  c = mix(textureLod(map, uv, lod + 2.0).rgb, c, grain);
  // Soft, deep band: lift the faint glow of the Milky Way a little more than the brightest grain.
  float l = dot(c, vec3(0.25, 0.65, 0.1));
  c *= pow((l + 0.004) / 0.06, -0.17);
  c = max(mix(vec3(dot(c, vec3(0.25, 0.65, 0.1))), c, 0.9), 0.0);
  // The band itself, as broad soft light taken from a coarse level of the map, so that it reads on a small screen.
  vec3 b = textureLod(map, uv, 3.6).rgb * 0.2; float cd = 1.0 / max(0.15, sqrt(max(1.0 - q.z * q.z, 0.0)));
  for (int i = 0; i < 12; i++) { float a = float(i) * 2.3999632, r = 0.0011 * sqrt(float(i) + 1.0); b += textureLod(map, uv + vec2(cos(a) * r * cd, sin(a) * r * 2.0), 4.2).rgb * (0.8 / 12.0); }
  float bl = dot(b, vec3(0.25, 0.65, 0.1));
  c = mix(c, vec3(dot(c, vec3(0.25, 0.65, 0.1))), 0.22);
  c += mix(b, vec3(bl), 0.45) * soft * (0.055 / (bl + 0.022)) * mix(0.6, 1.2, smoothstep(0.01, 0.06, bl)) * smoothstep(0.0025, 0.012, bl);
  // Looking straight away from the galaxy's plane, as on the dive home, there is no band: lift the faint light that is there.
  // Anything already bright there (the Large Magellanic Cloud) is held down, or it would outshine the Sun we are falling towards.
  if (lift > 0.0) { c += mix(b, vec3(bl), 0.3) * lift; float L = dot(c, vec3(0.25, 0.65, 0.1)), over = L / 0.011; c = mix(c, vec3(L), 0.7 * smoothstep(0.8, 2.0, over)) / sqrt(1.0 + over * over); c *= clear(d, 5.2848, -0.7732, 8.0) * clear(d, 4.8956, -0.5742, 14.0); }
  gl_FragColor = vec4(c * k, 1.0);
}`,
  });

  const data = new Float32Array(starBuf), n = data.length / 5;
  const geo = new THREE.InstancedBufferGeometry(), ib = new THREE.InstancedInterleavedBuffer(data, 5);
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('p', new THREE.InterleavedBufferAttribute(ib, 3, 0)); geo.setAttribute('mc', new THREE.InterleavedBufferAttribute(ib, 2, 3)); geo.instanceCount = n;
  const starMat = new THREE.ShaderMaterial({
    ...add, uniforms: { part: { value: new THREE.Vector2(0, 1) }, most: { value: 1e5 }, hold: { value: 0.82 }, dim: { value: new THREE.Vector2(6, 8.6) }, fast: { value: new THREE.Vector2(50, 130) }, speck: { value: 0 }, quiet: { value: 0 }, sunMid: { value: new THREE.Vector3() }, viewMid: { value: new THREE.Matrix3() }, soften: { value: 0 }, sun: { value: new THREE.Vector3() }, sunPrev: { value: new THREE.Vector3() }, view: { value: new THREE.Matrix3() }, viewPrev: { value: new THREE.Matrix3() }, f: { value: 1 }, res: bg.uniforms.res, jit: bg.uniforms.jit, k: { value: 1 }, S: { value: engine.height / 1080 } },
    vertexShader: `attribute vec3 p; attribute vec2 mc; uniform vec3 sun, sunPrev, sunMid; uniform mat3 view, viewPrev, viewMid; uniform float f, k, S, soften, most, hold; uniform vec2 res, jit, part, dim, fast; uniform float speck;
varying vec3 col; varying vec2 q; varying float len, sig;
vec3 colour(float bv){
  float t = 4600.0 * (1.0 / (0.92 * clamp(bv, -0.35, 1.9) + 1.7) + 1.0 / (0.92 * clamp(bv, -0.35, 1.9) + 0.62)) / 100.0;
  vec3 c = vec3(t <= 66.0 ? 255.0 : 329.7 * pow(t - 60.0, -0.1332), t <= 66.0 ? 99.47 * log(t) - 161.1 : 288.1 * pow(t - 60.0, -0.0755), t >= 66.0 ? 255.0 : 138.5 * log(t - 10.0) - 305.0);
  c = pow(clamp(c / 255.0, 0.0, 1.0), vec3(2.2));
  return c / dot(c, vec3(0.3, 0.6, 0.1));
}
void main(){
  vec3 a = view * (p + sun), b = viewPrev * (p + sunPrev);
  float d = length(a), m = mc.x + 5.0 * log(d / 3.2616) / log(10.0) - 5.0;
  if (a.z > -1e-4 || m > dim.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 s1 = res * 0.5 + a.xy / -a.z * f, s0 = b.z < -1e-4 ? res * 0.5 + b.xy / -b.z * f : s1;
  // Only the nearer stars streak: farther ones are held closer to where they are in the middle of the frame.
  vec3 md = viewMid * (p + sunMid);
  float far = hold * smoothstep(12.0, 90.0, d) * (1.0 - step(0.5, soften));
  far = max(far, 1.0 - most * S / max(length(s1 - s0) * part.y, most * S));       // and in a turn none may draw more than this
  if (far > 0.0 && md.z < -1e-4) {
    vec2 sm = res * 0.5 + md.xy / -md.z * f;
    if (length(sm - s1) < 300.0 * S) { s0 = mix(s0, sm, far); s1 = mix(s1, sm, far); }
  }
  // In the dive home the picture is already streaked by the zoom blur: keep each star a clean point for it to draw out.
  if (soften > 0.5 && md.z < -1e-4) s0 = s1 = res * 0.5 + md.xy / -md.z * f;
  vec2 dir = s1 - s0; len = length(dir);
  s1 -= vec2(jit.x, -jit.y) * (1.0 - max(smoothstep(1.0, 4.0, len / S), smoothstep(3.0, 9.0, len * part.y / S)));      // a long trail needs no smoothing of its edges, and stays straight without it
  float rush = 1.0 - smoothstep(fast.x, fast.y, len * part.y / S);      // a star that crosses this much of the frame at once is gone too fast to see
  float cap = mix(70.0, 22.0, smoothstep(10.0, 100.0, d)) * S;
  if (len > cap) { dir *= cap / len; len = cap; }
  dir = len > 1e-3 ? dir / len : vec2(1.0, 0.0);
  float bright = pow(10.0, -0.31 * (m - 5.6));                 // magnitude 6 = a faint but readable point
  float big = smoothstep(4.0, -1.0, m);
  sig = max(0.55, (0.62 + 0.45 * big) * S) * (1.0 + 0.25 * soften);
  float peak = min(0.15 * bright, 24.0) * k * (1.0 - smoothstep(dim.x, dim.y, m)) / (1.0 + 0.5 * soften);
  peak *= mix(1.0, pow(clamp(d / 0.8, 0.0, 1.0), 1.7), speck);      // and dimmer, or one that comes close is a white dash
  peak *= rush * sig * 2.5 / (sig * 2.5 + len * 0.35);
  col = colour(mc.y) * peak;
  float r = sig * (3.0 + big * 1.5);
  q = vec2(position.x > 0.0 ? len + r : -r, position.y * r);
  vec2 s = s1 - dir * len + dir * q.x + vec2(-dir.y, dir.x) * q.y;
  gl_Position = vec4(s / res * 2.0 - 1.0, 0.0, 1.0);
}`,
    fragmentShader: `varying vec3 col; varying vec2 q; varying float len, sig; uniform vec2 part, res; uniform float speck, quiet;
${TRAIL}void main(){
  float x = q.x - clamp(q.x, 0.0, len), r2 = (x * x + q.y * q.y) / (sig * sig);
  float v = along(q.x, len, sig) * exp(-0.5 * q.y * q.y / (sig * sig)) + 0.012 / (1.0 + r2 * 0.25) * smoothstep(20.0, 6.0, r2);
  float tail = len > 0.5 ? mix(0.35, 1.0, (part.x + clamp(q.x / len, 0.0, 1.0)) / part.y) : 1.0;      // one taper over the whole frame's trail
  if (speck > 0.5 && len > 0.5) { float along01 = (part.x + clamp(q.x / len, 0.0, 1.0)) / part.y; tail = 1.35 * smoothstep(0.0, 0.4, along01) * smoothstep(1.0, 0.6, along01); }      // an icy trail fades out at both ends
  if (quiet > 0.0) { vec2 at = gl_FragCoord.xy / res * vec2(1920.0, 1080.0), off = max(vec2(0.0), max(vec2(40.0, 60.0) - at, at - vec2(350.0, 195.0))); tail *= 1.0 - quiet * (1.0 - smoothstep(0.0, 90.0, length(off))); }      // no trails through the distance counter
  gl_FragColor = vec4(col * v * tail, 1.0);
}`,
  });
  const stars = new THREE.Mesh(geo, starMat); stars.frustumCulled = false; const scene = new THREE.Scene(); scene.add(stars);

  // The leap to Alpha Centauri: there is no star between the two, so the real sky alone looks like a slow pan. What there is are the
  // loose icy bodies at the rims of both stars' outer clouds. A thin scatter of them (made up, far too small to see in truth) keeps
  // fixed places along the route, in light years from the Sun, and streams past as we fly.
  const icy = []; let seed = 20261223; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let v = Math.imul(seed ^ (seed >>> 15), 1 | seed); v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v; return ((v ^ (v >>> 14)) >>> 0) / 4294967296; };
  const route = []; for (let s = 47.2; s <= 48.4; s += 1 / 60) route.push(rel(state(s), 'sun').map(v => -v / LY));
  const low = [0, 1, 2].map(i => Math.min(...route.map(p => p[i])) - REACH), high = [0, 1, 2].map(i => Math.max(...route.map(p => p[i])) + REACH);
  const count = Math.round(PER_LY3 * (high[0] - low[0]) * (high[1] - low[1]) * (high[2] - low[2]));
  for (let i = 0; i < count; i++) { const p = [0, 1, 2].map(j => low[j] + rnd() * (high[j] - low[j])), mag = 11 + 3.4 * rnd() * rnd(), tint = -0.1 + 0.6 * rnd(); const off = Math.min(...route.map(r => Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]))); if (off < REACH && off > CLEAR) icy.push(...p, mag, tint); }
  const icyGeo = new THREE.InstancedBufferGeometry(), icyBuf = new THREE.InstancedInterleavedBuffer(new Float32Array(icy), 5);
  icyGeo.setAttribute('position', geo.getAttribute('position')); icyGeo.setIndex([0, 1, 2, 0, 2, 3]);
  icyGeo.setAttribute('p', new THREE.InterleavedBufferAttribute(icyBuf, 3, 0)); icyGeo.setAttribute('mc', new THREE.InterleavedBufferAttribute(icyBuf, 2, 3)); icyGeo.instanceCount = icy.length / 5;
  const icyMat = starMat.clone(), specks = new THREE.Mesh(icyGeo, icyMat); specks.frustumCulled = false; const icyScene = new THREE.Scene(); icyScene.add(specks);

  return {
    render(ctx) {
      const t = ctx.t, edge = smooth(5.2, 6.8, t) * (1 - smooth(94.4, 95.2, t));
      const photo = edge * (t < 75 ? 1 - smooth(52.6, 57.2, t) : smooth(92.2, 92.5, t));
      const pts = edge * (t < 75 ? 1 - smooth(55.5, 61.5, t) : smooth(91.6, 92.2, t));
      const tanH = Math.tan(ctx.fov * DEG / 2), g = gain(t);
      viewMatrix(ctx.state.q, bg.uniforms.cam.value); bg.uniforms.tanH.value = tanH; bg.uniforms.jit.value.set(...ctx.jitter);
      bg.uniforms.lod.value = Math.max(0, Math.log2(ctx.fov / ctx.height / (360 / 8192)) - 0.2);
      if (photo > 0.001) { bg.uniforms.k.value = photo * g * 1.15; bg.uniforms.soft.value = band(t); bg.uniforms.lift.value = t > 90 ? 2.6 : 0; bg.uniforms.grain.value = t > 90 ? 0.75 : 0.4; engine.pass(bg, ctx.target); }
      if (pts <= 0.001) return;
      const dt = SHUTTER / 60 / ctx.count, prev = state(Math.max(0, t - dt)), u = starMat.uniforms;
      u.sun.value.set(...ctx.rel('sun')).multiplyScalar(1 / LY); u.sunPrev.value.set(...rel(prev, 'sun')).multiplyScalar(1 / LY);
      u.part.value.set(ctx.sub, ctx.count); u.sunMid.value.set(...rel(state(ctx.frame / 60), 'sun')).multiplyScalar(1 / LY); u.soften.value = t > 90 ? 1 : 0; u.dim.value.set(...(t > 90 ? [3.6, 5.8] : [6, 8.6])); const leap = smooth(47.1, 47.5, t) * (1 - smooth(47.7, 48.1, t)); u.most.value = t < 45 ? 1e5 : 10 * Math.pow(1e4, smooth(50, 50.6, t)) * (1 + 4 * leap); u.hold.value = 0.82 - 0.5 * leap; u.quiet.value = 0.96 * smooth(46.9, 47.2, t) * (1 - smooth(47.9, 48.3, t));      // the leap to Alpha Centauri may streak more than a mere turn
      u.view.value.copy(bg.uniforms.cam.value); viewMatrix(state(ctx.frame / 60).q, u.viewMid.value); viewMatrix(prev.q, u.viewPrev.value);
      u.f.value = ctx.height / 2 / tanH; u.k.value = pts * g * (1 + 1.6 * smooth(50.3, 51.3, t) * (1 - smooth(54.5, 56.5, t)) + 0.6 * leap);     // a touch more light while they race past
      ctx.draw(scene, 0.1, 10);
      const icyK = smooth(47.3, 47.46, t) * (1 - smooth(47.95, 48.35, t));      // not sooner: until 47.3 s the camera swings round and near things stream the other way
      if (icyK > 0.001) {
        const w = icyMat.uniforms;
        for (const name of ['sun', 'sunPrev', 'sunMid', 'view', 'viewPrev', 'viewMid', 'part', 'jit', 'res']) if (w[name].value.copy) w[name].value.copy(u[name].value);
        w.f.value = u.f.value; w.S.value = u.S.value; w.soften.value = 0; w.speck.value = 1; w.quiet.value = 0.88; w.most.value = 1e5; w.hold.value = 0; w.dim.value.set(4.6, 6.6); w.fast.value.set(190, 420); w.k.value = icyK * 9;
        ctx.draw(icyScene, 0.1, 10);
      }
    },
    dispose() { map.dispose(); geo.dispose(); bg.dispose(); starMat.dispose(); icyGeo.dispose(); icyMat.dispose(); },
  };
}
