// Stop 1 and the landing: Shibuya Crossing on a rainy night. Unit: metres, local axes x east, y up, z south.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { smooth, rng } from '../core/math.js';
import { CITY } from '../core/space.js';
import { SHUTTER } from '../core/look.js';
import { uniforms, place, localCam } from './city-common.js';
import { bake } from './city-light.js';
import { ground } from './city-ground.js';
import { buildings } from './city-buildings.js';
import { shops } from './city-shops.js';
import { detail } from './city-detail.js';
import { screens } from './city-screens.js';
import { atlas, signs, chooser } from './city-signs.js';
import { crowd } from './city-crowd.js';
import { street } from './city-street.js';
import { air, haze } from './city-air.js';
import { clouds } from './climb-cloud.js';
import { moments, averager, aimLocal } from './climb-common.js';

/** Roofs, signs and the viaduct are nearer than the ground, so they sweep across more pixels. Adds moments between the shared
 *  ones, without changing the length of the smear, until nothing up to 80 m high moves more than about a pixel per step. */
function finer(engine, ctx, list, most) {
  if (ctx.t < 4 || ctx.t > 96.2 || ctx.count < 2) return list;
  const mid = ctx.frame / 60, K = list.length, width = K > 1 ? list[1].t - list[0].t : Math.abs(ctx.t - mid) < 1e-7 ? SHUTTER / 60 / ctx.count : SHUTTER / 60 / ctx.count * (list[0].t - mid) / (ctx.t - mid);
  const at = (t, k, n) => engine.context(Math.min(Math.max(t, 0), 96.9999), ctx.frame, k, n), a = at(ctx.t - width / 2, 0, 1), b = at(ctx.t + width / 2, 0, 1), ra = a.rel('crossing', [0, 0, 0]), rb = b.rel('crossing', [0, 0, 0]), [E, Y, S] = CITY, cam = localCam(ra), step = Math.max(cam[1] * 0.5, 40);
  let px = 0; for (const h of [0, 35, 80]) if (h < cam[1] - 25) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = cam[0] + i * step, z = cam[2] + j * step, w = r => [0, 1, 2].map(k => r[k] + E[k] * x + Y[k] * h + S[k] * z), p = a.project(w(ra)), q = b.project(w(rb)); if (p && q && Math.abs(p[0] - 960) < 980 && Math.abs(p[1] - 540) < 560) px = Math.max(px, Math.hypot(q[0] - p[0], q[1] - p[1])); }
  const M = Math.min(Math.max(1, Math.floor(most / K)), Math.ceil(px / 1.1)); if (M < 2) return list;
  return list.flatMap((m, i) => Array.from({ length: M }, (_, k) => at(m.t + ((k + 0.5) / M - 0.5) * width, (ctx.sub * K + i) * M + k, ctx.count * K * M)));
}

export async function create(engine) {
  const U = uniforms(), W = engine.width, H = engine.height, r = engine.renderer;
  // the far skyline is only ever seen blurred in glass, so an eighth of the photo is enough
  const raw = await new HDRLoader().setDataType(THREE.FloatType).loadAsync('/assets/raw/street/shanghai_bund_4k.hdr'), iw = raw.image.width, kd = iw / 512, ew = 512, eh = raw.image.height / kd, half = new Uint16Array(ew * eh * 4);
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) for (let c = 0; c < 4; c++) { let v = 0; for (let j = 0; j < kd; j++) for (let i = 0; i < kd; i++) v += raw.image.data[((y * kd + j) * iw + x * kd + i) * 4 + c]; half[(y * ew + x) * 4 + c] = THREE.DataUtils.toHalfFloat(Math.min(v / (kd * kd), 65000)); }
  const env = new THREE.DataTexture(half, ew, eh, THREE.RGBAFormat, THREE.HalfFloatType); env.colorSpace = raw.colorSpace; env.flipY = raw.flipY; raw.dispose();
  env.wrapS = THREE.RepeatWrapping; env.generateMipmaps = true; env.minFilter = THREE.LinearMipmapLinearFilter; env.magFilter = THREE.LinearFilter; env.needsUpdate = true; U.uEnv.value = env;
  const grid = new Float32Array(await fetch('/assets/large/city/height.bin').then(q => q.arrayBuffer())), cam0 = [52, 44, 48];
  const A = await atlas(), show = await screens(engine, U), B = await buildings(U), G = await ground(engine, U), word = chooser(rng(29));
  const S = signs(U, B.walls, grid, A, cam0, show, word), F = shops(U, B.walls, S, word), P = crowd(U, grid), T = street(U, grid, B.walls), D = detail(U, B, grid, cam0, F.boxes);
  const L = bake(engine, U, grid, [...S.lights, ...F.lights, ...T.lights, ...D.lights]);
  const scene = new THREE.Scene(), world = new THREE.Group(); scene.add(world);
  const roofReds = [...D.beacons, ...B.walls.filter((w, i) => w.y1 > 38 && w.y1 > B.meta.buildings[w.b][0] - 3 && w.w > 6 && Math.hypot(w.x, w.z) > 60 && i % 13 === 0).map(w => [w.x - w.nx * 0.6, w.y1 + 1.4, w.z - w.nz * 0.6])].filter((p, i, all) => !all.slice(0, i).some(q => Math.hypot(q[0] - p[0], q[2] - p[2]) < 24));
  const X = air(U, H, T.lampHeads, roofReds, T.spots);
  // the board shapes are made last by signs(), after the shops have hung theirs
  world.add(G.mesh, B.group, S.build(), F.mesh, D.mesh, P.group, T.group, X.group);

  const target = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, ...o });
  const main = target(W, H, { depthTexture: new THREE.DepthTexture(W, H, THREE.FloatType), generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), refl = target(W >> 1, H >> 1, { depthTexture: new THREE.DepthTexture(W >> 1, H >> 1, THREE.FloatType), generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), out = target(W, H, { depthBuffer: false });
  G.own.uRefl.value = refl.texture; G.own.uReflD.value = refl.depthTexture; G.own.uRes.value.set(W, H);
  const C = clouds(engine), acc = averager(engine, W, H), fog = haze(U, main.texture, main.depthTexture);
  const comp = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D a; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = texture2D(a, vUv)*k; }', transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const clear = new THREE.Color(), dim = new THREE.Color(0.034, 0.025, 0.027), black = new THREE.Color(0);

  let fade = 1;
  return {
    update(ctx) {
      const alt = Math.max(localCam(ctx.rel('crossing', [0, 0, 0]))[1], 1);
      U.uT.value = ctx.t < 50 ? ctx.t : ctx.t - 97;                          // the crowd's clock runs on through the loop: the last second joins the first
      fade = 1 - smooth(Math.log(500), Math.log(1300), Math.log(alt));
      if (fade > 0 && ctx.sub === 0) show.draw();
    },
    prerender(ctx) {
      if (fade <= 0) return;
      const list = finer(engine, ctx, moments(engine, ctx, 8), 32 / ctx.count); if (list.length > 1) acc.clear();
      list.forEach((m, i) => {
        const rel = m.rel('crossing', [0, 0, 0]), cam = localCam(rel), alt = Math.max(cam[1], 1);
        U.uT.value = m.t < 50 ? m.t : m.t - 97;
        const near = Math.max(0.8, (alt - 260) * 0.5), far = alt + 4000, c = m.camera(near, far), hide = v => { G.mesh.visible = P.shadows.visible = T.beams.visible = v; };
        r.getClearColor(clear); const a = r.getClearAlpha();
        const seed = ((m.sub + ctx.frame * 8) * 0.61803399) % 1; G.own.uSeed.value = seed; G.own.uLens.value.set(near, far, c.projectionMatrix.elements[5] / 2, engine.aspect);
        place(world, rel, true); U.uCam.value.set(cam[0], -cam[1], cam[2]); hide(false);             // the city mirrored in the wet ground
        r.setRenderTarget(refl); r.setClearColor(dim, 1); r.clear(); r.render(scene, c);
        place(world, rel, false); U.uCam.value.set(...cam); hide(true);
        r.setRenderTarget(main); r.setClearColor(black, 0); r.clear(); r.render(scene, c); r.setClearColor(clear, a);
        aimLocal(fog.uniforms, c); fog.uniforms.uNF.value.set(near, far); fog.uniforms.uSeed.value = seed; engine.pass(fog, out);
        if (list.length > 1) acc.add(out.texture, 1 / list.length);
      });
      comp.uniforms.a.value = list.length > 1 ? acc.texture : out.texture;
    },
    render(ctx) {
      if (fade > 0) { comp.uniforms.k.value = fade; engine.pass(comp, ctx.target); }
      C.render(moments(engine, ctx, 1)[0]);
    },
    dispose() {
      main.depthTexture.dispose(); main.dispose(); refl.depthTexture.dispose(); refl.dispose(); out.dispose(); acc.dispose(); C.dispose(); env.dispose(); A.tex.dispose(); show.dispose(); L.dispose(); fog.dispose(); comp.dispose(); B.textures.forEach(t => t.dispose());
      scene.traverse(o => { o.geometry?.dispose(); if (o.material) { for (const [k, u] of Object.entries(o.material.uniforms)) if (u.value?.isTexture && !(k in U)) u.value.dispose(); o.material.dispose(); } });
    },
  };
}
