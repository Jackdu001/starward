// The Orion Arm from inside and the whole Milky Way from above: one model for both.
// A ray-marched disk, bulge and bar laid out from NASA's map (tools/prepare-galaxy.mjs), millions of stars, pink gas,
// single dark clouds and small nebulae beside the camera's road, and some far galaxies. Unit: one light year, from the centre.
import * as THREE from 'three';
import { state, rel as pathRel } from '../core/path.js';
import { ANCHORS, galactic } from '../core/space.js';
import { LY, DEG, rng, smooth, lerp, sub, mul, norm, quatApply } from '../core/math.js';
import { SHUTTER } from '../core/look.js';
import { viewMatrix } from './sky.js';
import { makeClouds, NB } from './galaxy-clouds.js';
import { VOL_VERT, VOL_FRAG, DUST_FRAG, CLOUD_FRAG, STAR_VERT, STAR_FRAG, LOCAL_VERT, LOCAL_FRAG, FALL_VERT, NEB_VERT, NEB_FRAG, FAR_VERT, FAR_FRAG, BACK_FRAG } from './galaxy-shaders.js';

const DIR = '/assets/large/galaxy/';
const bin = async (f, tool = 'galaxy') => { const r = await fetch(f); if (!r.ok) throw Error(`missing ${f} (run node tools/prepare-${tool}.mjs)`); return r.arrayBuffer(); };
const sunG = mul(sub(ANCHORS.sun, ANCHORS.gc), 1 / LY);
const SHELL = 13000;                                               // how far off the far band is painted, light years
const RIFT = mul(galactic(27.6, 1.3), SHELL);                       // the Aquila Rift, a dust cloud of our own arm: its edge, where it stands brown and torn before the glowing band
/** How much of the normal shutter time to use: 1 is all of it. */
const shutter = t => 1 - 0.62 * smooth(80.6, 81.1, t) * (1 - smooth(82.6, 84.2, t)) - 0.5 * smooth(50.8, 51.4, t) * (1 - smooth(52.8, 53.6, t)) - 0.45 * smooth(91.2, 91.5, t) * (1 - smooth(92.1, 92.4, t));
const mod = (a, b) => ((a % b) + b) % b;

export async function create(engine) {
  const r = engine.renderer;
  const [mapBuf, baseBuf, noiseBuf, starBuf, nebBuf, skyBuf] = await Promise.all([...['map', 'base', 'noise', 'stars', 'neb'].map(f => bin(`${DIR}${f}.bin`)), bin('/assets/large/sky/sky.bin', 'sky')]);
  const mips = []; for (let w = 8192, h = 4096, at = 0; ; w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) { mips.push({ data: new Uint32Array(skyBuf, at, w * h), width: w, height: h }); at += w * h * 4; if (w === 1 && h === 1) break; }
  const sky = new THREE.DataTexture(mips[0].data, 8192, 4096, THREE.RGBFormat, THREE.UnsignedInt5999Type);
  Object.assign(sky, { mipmaps: mips, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, needsUpdate: true });
  const flat = (buf, n) => { const t = new THREE.DataTexture(new Uint8Array(buf), n, n, THREE.RGBAFormat, THREE.UnsignedByteType); return Object.assign(t, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, needsUpdate: true }); };
  const map = flat(mapBuf, 5600), base = flat(baseBuf, 1400);
  const noiseTex = new THREE.Data3DTexture(new Uint8Array(noiseBuf), 256, 256, 256);
  Object.assign(noiseTex, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, needsUpdate: true });
  for (const t of [map, base, noiseTex]) r.initTexture(t);

  const u = v => ({ value: v }), S = engine.height / 1080;
  const shared = { map: u(map), base: u(base), noiseTex: u(noiseTex), camP: u(new THREE.Vector3()) };
  const eye = { res: u(new THREE.Vector2(engine.width, engine.height)), invProj: u(new THREE.Matrix4()), camRot: u(new THREE.Matrix3()) };      // for full-screen passes
  const move = { res: eye.res, view: u(new THREE.Matrix3()), viewPrev: u(new THREE.Matrix3()), f: u(1) };                                       // for anything that draws trails
  const sun = { sunP: u(new THREE.Vector3(...sunG)), sunDim: u(0) };
  const quiet = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor };
  const additive = { ...quiet, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, over = { ...quiet, blendDst: THREE.OneMinusSrcAlphaFactor };

  const vol = new THREE.ShaderMaterial({ ...over, vertexShader: VOL_VERT, fragmentShader: VOL_FRAG, uniforms: { ...shared, ...eye, ...sun, pixAng: u(0.001), phase: u(0.5), fade: u(1), gain: u(1), oldK: u(1), low: u(0), knot: u(0), home: u(0), m16P: u(new THREE.Vector3(...mul(sub(ANCHORS.m16, ANCHORS.gc), 1 / LY))) } });
  const camPrev = u(new THREE.Vector3());
  const specks = new THREE.ShaderMaterial({ ...additive, vertexShader: VOL_VERT, fragmentShader: DUST_FRAG, uniforms: { ...shared, ...eye, ...move, camPrev, fade: u(1), k: u(1), S: u(S), trail: u(1), clump: u(0), cap: u(5), low: vol.uniforms.low } });
  const vec4s = () => u(Array.from({ length: NB }, () => new THREE.Vector4()));
  const cloud = new THREE.ShaderMaterial({ ...over, vertexShader: VOL_VERT, fragmentShader: CLOUD_FRAG, uniforms: { ...eye, noiseTex: shared.noiseTex, toLight: u(new THREE.Vector3(1, 0, 0)), phase: vol.uniforms.phase, pixAng: vol.uniforms.pixAng, fade: u(1), nBlob: u(0), blobP: vec4s(), blobK: vec4s(), blobQ: vec4s() } });
  const back = new THREE.ShaderMaterial({ ...over, vertexShader: VOL_VERT, fragmentShader: BACK_FRAG, uniforms: { ...eye, sky: u(sky), k: u(1), w: u(1), lod: u(0), rich: u(0), shift: u(new THREE.Vector3()),
    e0: u(new THREE.Vector3(-0.0548755604, 0.4941094279, -0.8676661490)), e1: u(new THREE.Vector3(-0.8734370902, -0.4448296300, -0.1980763734)), e2: u(new THREE.Vector3(-0.4838350155, 0.7469822445, 0.4559837762)) } });
  const drop = [], scene = o => { const s = new THREE.Scene(); o.frustumCulled = false; s.add(o); drop.push(o.geometry, o.material); return s; };

  // ---------- stars across the galaxy ----------
  const sb = new THREE.InterleavedBuffer(new Float32Array(starBuf), 4), sbytes = new THREE.InterleavedBuffer(new Uint8Array(starBuf), 16);
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.InterleavedBufferAttribute(sb, 3, 0));
  starGeo.setAttribute('col', new THREE.InterleavedBufferAttribute(sbytes, 4, 12, true));
  const starMat = new THREE.ShaderMaterial({ ...additive, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, uniforms: { ...shared, ...move, ...sun, camPrev, k: u(1), S: u(S), nearFade: u(100), farFade: u(1e9), trail: u(1), fade: u(1), hi: u(0), cap: u(11) } });
  const starScene = scene(new THREE.Points(starGeo, starMat));

  // ---------- the near stars ----------
  const cols = [[255, 180, 110], [255, 205, 140], [255, 232, 200], [240, 240, 255], [190, 212, 255], [150, 188, 255]];
  const paint = (R, L) => [...cols[R() * cols.length | 0], Math.round(Math.sqrt(L / 60) * 255)];
  const LN = 560000, BOX = 7200, lp = new Float32Array(LN * 3), lc = new Uint8Array(LN * 4);
  { const R = rng(2303); for (let i = 0; i < LN; i++) { lp.set([R(), R(), R()], i * 3); lc.set(paint(R, Math.min(50, 0.15 * Math.pow(R() + 1e-9, -0.62))), i * 4); } }
  const quad = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3), cards = n => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; return g; };
  const locGeo = cards(LN); locGeo.setAttribute('p', new THREE.InstancedBufferAttribute(lp, 3)); locGeo.setAttribute('col', new THREE.InstancedBufferAttribute(lc, 4, true));
  const locMat = new THREE.ShaderMaterial({ ...additive, vertexShader: LOCAL_VERT, fragmentShader: LOCAL_FRAG, uniforms: { ...shared, ...move, box: u(BOX), boxOff: u(new THREE.Vector3()), camMove: u(new THREE.Vector3()), k: u(1), S: u(S), fade: u(1), maxLen: u(6), dMin: u(0), dMax: u(1e9), high: u(700), clump: u(0) } });
  const locScene = scene(new THREE.Mesh(locGeo, locMat));

  // ---------- stars for the fall home ----------
  const FN = 260000, fp = new Float32Array(FN * 3), fc = new Uint8Array(FN * 4);
  { const R = rng(9107); for (let i = 0; i < FN; i++) {
    const d = 1.5 * Math.pow(26000, R()), z = 2 * R() - 1, a = 2 * Math.PI * R(), s = Math.sqrt(1 - z * z);
    fp.set([d * s * Math.cos(a), d * s * Math.sin(a), d * z * Math.min(1, 420 / d)], i * 3); fc.set(paint(R, Math.min(50, 0.13 * Math.pow(R() + 1e-9, -0.62))), i * 4);
  } }
  const fallGeo = new THREE.BufferGeometry(); fallGeo.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fallGeo.setAttribute('col', new THREE.BufferAttribute(fc, 4, true));
  const fallMat = new THREE.ShaderMaterial({ ...additive, vertexShader: FALL_VERT, fragmentShader: STAR_FRAG, uniforms: { ...move, view: u(new THREE.Matrix3()), sunRel: u(new THREE.Vector3()), sunPrev: u(new THREE.Vector3()), k: u(1), S: u(S), fade: u(1) } });
  const fallScene = scene(new THREE.Points(fallGeo, fallMat));

  // ---------- pink gas over the whole disk ----------
  const nib = new THREE.InstancedInterleavedBuffer(new Float32Array(nebBuf), 6), nebGeo = cards(nib.count);
  nebGeo.setAttribute('p', new THREE.InterleavedBufferAttribute(nib, 4, 0)); nebGeo.setAttribute('s', new THREE.InterleavedBufferAttribute(nib, 2, 4));
  const nebMat = new THREE.ShaderMaterial({ ...additive, vertexShader: NEB_VERT, fragmentShader: NEB_FRAG, uniforms: { ...shared, res: eye.res, S: u(S), k: u(0.5), big: u(1), f: move.f, fade: u(1) } });
  const nebScene = scene(new THREE.Mesh(nebGeo, nebMat));

  // ---------- far galaxies, placed round the edges of the view of the whole Milky Way ----------
  const q89 = state(89).q, th = Math.tan(state(89).fov * DEG / 2);
  // x, y as fractions of the half frame; size px, angle, flatness, seed; colour
  const far = [[0.86, 0.72, 46, 0.6, 0.42, 0.1], [-0.91, 0.14, 24, 2.2, 0.8, 0.35], [0.93, -0.52, 30, 1.3, 0.28, 0.6], [-0.66, -0.56, 17, 0.2, 0.55, 0.8], [0.74, 0.22, 11, 2.7, 0.7, 0.22],
    [-0.34, 0.92, 14, 1.0, 0.35, 0.47], [0.55, -0.90, 13, 0.4, 0.5, 0.91], [-0.95, 0.62, 10, 1.8, 0.6, 0.15], [0.97, 0.40, 8, 0.9, 0.9, 0.7]];
  const farGeo = cards(far.length), inst = (a, n) => new THREE.InstancedBufferAttribute(new Float32Array(a.flat()), n);
  farGeo.setAttribute('dir', inst(far.map(([x, y]) => quatApply(q89, norm([x * th * 16 / 9, y * th, -1]))), 3)); farGeo.setAttribute('g', inst(far.map(v => v.slice(2)), 4)); farGeo.setAttribute('tint', inst(far.map(v => v[5] > 0.5 ? [1.0, 0.82, 0.64] : [0.66, 0.76, 1.0]), 3));
  const farMat = new THREE.ShaderMaterial({ ...additive, vertexShader: FAR_VERT, fragmentShader: FAR_FRAG, uniforms: { noiseTex: shared.noiseTex, S: u(S), res: eye.res, fade: u(1) } });
  const farScene = scene(new THREE.Mesh(farGeo, farMat));

  const clouds = makeClouds(sunG);
  const camG = s => mul(pathRel(s, 'gc'), -1 / LY);

  return {
    render(ctx) {
      // A shorter shutter while the climb is fastest: its blended moments are drawn closer together, so stars stay points and not hairs.
      const mid = ctx.frame / 60, shut = shutter(mid), t = mid + (ctx.t - mid) * shut, now = shut < 1 ? state(t) : ctx.state, rel = a => pathRel(now, a);
      const lens = (near, far) => { const c = ctx.camera(near, far); if (shut < 1) { c.quaternion.set(...now.q); c.updateMatrixWorld(true); } return c; }, draw = s => { r.setRenderTarget(ctx.target); r.render(s, lens(0.5, 4e6)); };
      const inside = t < 72, falling = t > 90.6, P = mul(rel('gc'), -1 / LY), height = Math.abs(P[2]);
      const shift = mul(sub(P, sunG), 1 / SHELL);                                                      // how far we are from the Sun, for the far band
      // The ring sits on the lit edge of the Aquila Rift, just as the far band shows it. The title starts once the camera has turned so far that the ring is clear of it.
      if (inside) { const p = ctx.project(mul(sub(RIFT, mul(shift, SHELL)), LY)) ?? [-99, -99]; ctx.labelPx('orion', p[0], p[1], 0, 1); }
      const arm = inside ? smooth(50.6, 53.0, t) : 1 - smooth(80.8, 82.6, t);                           // things that belong to the view from inside
      const disk = inside ? 0 : smooth(79.7, 81.5, t) * (1 - smooth(91.92, 92.42, t));
      if (arm <= 0 && disk <= 0 && t < 91) return;
      const c = lens(0.5, 4e6), tanH = Math.tan(ctx.fov * DEG / 2), v = vol.uniforms, target = ctx.target;
      // the disk opens up gradually after the dark sky around the Pillars, instead of switching on
      const open = inside || falling ? 1 : lerp(0.4, 1, smooth(81.6, 82.9, t));
      const dt = SHUTTER / 60 / ctx.count * shut, prev = state(Math.max(0, t - dt)), Q = camG(prev);
      shared.camP.value.set(...P); eye.invProj.value.copy(c.projectionMatrixInverse); eye.camRot.value.setFromMatrix4(c.matrixWorld);
      viewMatrix(now.q, move.view.value); viewMatrix(prev.q, move.viewPrev.value); move.f.value = ctx.height / 2 / tanH; camPrev.value.set(...Q);
      v.pixAng.value = 2 * tanH / ctx.height; v.phase.value = ((ctx.sub + 0.5) / ctx.count + ctx.frame * 0.618034) % 1;
      sun.sunDim.value = 0.55 * smooth(84, 87, t) * (1 - smooth(90.9, 91.5, t));

      // the far band: takes over from the sky zone early on, while we have hardly moved
      const bw = inside ? smooth(51.3, 52.6, t) : 1 - smooth(80.3, 82.0, t);
      if (bw > 0) {
        const b = back.uniforms; b.w.value = bw; b.k.value = 1.1 * 1.15; b.shift.value.set(...shift); b.rich.value = inside ? smooth(51.6, 54.8, t) : 1;
        b.lod.value = Math.max(0, Math.log2(ctx.fov / ctx.height / (360 / 8192)) - 0.2); engine.pass(back, target);
      }
      if (disk > 0) { v.fade.value = disk; v.gain.value = open * lerp(0.6, 1.0, smooth(81, 84.8, t)) * (1 - 0.3 * smooth(91.78, 92.2, t)); v.oldK.value = lerp(0.16, 0.9, smooth(1000, 55000, height)); v.low.value = 1 - smooth(3500, 15000, height); v.home.value = falling ? smooth(91.2, 91.7, t) * (1 - smooth(91.88, 92.24, t)) : 0; v.knot.value = falling ? smooth(90.9, 91.6, t) : 0; engine.pass(vol, target);
        specks.uniforms.fade.value = disk; specks.uniforms.k.value = open * lerp(2.4, 0.9, smooth(2500, 14000, height)) * smooth(500, 2200, height); specks.uniforms.clump.value = 1 - 0.8 * smooth(3000, 30000, height); specks.uniforms.trail.value = 1; specks.uniforms.cap.value = falling ? 8 : 5; if (specks.uniforms.k.value > 0) engine.pass(specks, target); }
      if (!inside && t > 82) { const f = farMat.uniforms.fade.value = smooth(83, 86.5, t) * (1 - smooth(90.9, 91.6, t)); if (f > 0) draw(farScene); }

      // stars of the whole galaxy; from inside only those within a few thousand light years
      const s = starMat.uniforms, high = smooth(1000, 26000, height), all = inside ? arm : smooth(78.5, 79.5, t) * (1 - smooth(92.0, 92.45, t));
      if (all > 0) {
        s.fade.value = all; s.k.value = inside ? 1.0 : open * lerp(1.0, 1.2, high); s.hi.value = inside ? 0 : high; s.nearFade.value = inside ? 420 : lerp(150, 90, high); s.farFade.value = inside ? 9000 : lerp(9000, 4e5, smooth(80, 83, t)); s.trail.value = 1; s.cap.value = falling ? 24 : 11;
        draw(starScene);
        if (disk > 0) { nebMat.uniforms.fade.value = disk; nebMat.uniforms.big.value = falling ? 0.5 : 1; nebMat.uniforms.k.value = 0.5 * smooth(1500, 12000, height); if (nebMat.uniforms.k.value > 0) draw(nebScene); }
      }
      const loc = (dMin, dMax, box = BOX, fade = arm, high = 700, clump = 0, k = 4.2) => {
        const l = locMat.uniforms; if (fade <= 0) return;
        l.box.value = box; l.high.value = high; l.clump.value = clump; l.boxOff.value.set(...P.map(x => mod(x, box))); l.camMove.value.set(...sub(P, Q)); l.fade.value = fade; l.k.value = k * open; l.dMin.value = dMin; l.dMax.value = dMax; draw(locScene);
      };
      // on the climb the same stars fill three boxes, one inside the other, so there are always some near and many far
      const climb = inside ? 0 : falling ? smooth(91.2, 91.6, t) * (1 - smooth(91.95, 92.3, t)) : smooth(79.6, 80.6, t), near = climb * (1 - smooth(1100, 2600, height)), middle = climb * (1 - smooth(4500, 11000, height));
      if (inside) loc(650, 1e9); else { loc(near ? 500 : 0, 1e9, BOX, middle, 330, 0.9, 8); loc(0, 1e9, 2000, near, 330, 0.8, 6); loc(0, 1e9, 700, climb * (1 - smooth(420, 1000, height)), 330, 0.6, 5); }

      // single clouds, nearest first, over the stars behind them
      const list = clouds(t, P); 
      if (list.length) {
        const k = cloud.uniforms; k.nBlob.value = list.length; k.toLight.value.set(...norm(mul(P, -1))); k.fade.value = 1;
        list.forEach((b, i) => { k.blobP.value[i].set(...b.rel, b.r); k.blobK.value[i].set(b.kind, b.k, b.seed, b.long); k.blobQ.value[i].set(...b.axis, b.fade); });
        engine.pass(cloud, target);
      }
      if (inside) loc(0, 650);
      if (t > 91) { const g = smooth(91.35, 91.8, t) * (1 - smooth(92.0, 92.42, t)); if (g > 0) { fallMat.uniforms.fade.value = g; viewMatrix(state(mid).q, fallMat.uniforms.view.value); fallMat.uniforms.k.value = 1.7; fallMat.uniforms.sunRel.value.set(...mul(rel('sun'), 1 / LY)); fallMat.uniforms.sunPrev.value.set(...mul(pathRel(prev, 'sun'), 1 / LY)); draw(fallScene); } }
    },
    dispose() { for (const o of [map, base, noiseTex, sky, back, vol, specks, cloud, ...drop]) o.dispose(); },
  };
}
