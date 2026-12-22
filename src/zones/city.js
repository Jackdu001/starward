// Stop 1 and the landing: Shibuya Crossing on a rainy night. Unit: metres, local axes x east, y up, z south.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { smooth, rng } from '../core/math.js';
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

export async function create(engine) {
  const U = uniforms(), W = engine.width, H = engine.height, r = engine.renderer;
  const env = await new HDRLoader().loadAsync('/assets/raw/street/shanghai_bund_4k.hdr');
  env.mapping = THREE.UVMapping; env.wrapS = THREE.RepeatWrapping; env.generateMipmaps = true; env.minFilter = THREE.LinearMipmapLinearFilter; env.magFilter = THREE.LinearFilter; env.needsUpdate = true; U.uEnv.value = env;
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
  const main = target(W, H, { depthTexture: new THREE.DepthTexture(W, H, THREE.FloatType), generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), refl = target(W >> 1, H >> 1, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), out = target(W, H, { depthBuffer: false });
  G.own.uRefl.value = refl.texture; G.own.uRes.value.set(W, H);
  const C = clouds(engine), acc = averager(engine, W, H), fog = haze(U, main.texture, main.depthTexture);
  const comp = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D a; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = texture2D(a, vUv)*k; }', transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const clear = new THREE.Color(), dim = new THREE.Color(0.012, 0.010, 0.012), black = new THREE.Color(0);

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
      const list = moments(engine, ctx, 8); if (list.length > 1) acc.clear();
      list.forEach((m, i) => {
        const rel = m.rel('crossing', [0, 0, 0]), cam = localCam(rel), alt = Math.max(cam[1], 1);
        U.uT.value = m.t < 50 ? m.t : m.t - 97;
        const near = Math.max(0.8, (alt - 260) * 0.5), far = alt + 4000, c = m.camera(near, far), hide = v => { G.mesh.visible = P.shadows.visible = T.beams.visible = v; };
        r.getClearColor(clear); const a = r.getClearAlpha();
        place(world, rel, true); U.uCam.value.set(cam[0], -cam[1], cam[2]); hide(false);             // the city mirrored in the wet ground
        r.setRenderTarget(refl); r.setClearColor(dim, 1); r.clear(); r.render(scene, c);
        place(world, rel, false); U.uCam.value.set(...cam); hide(true);
        r.setRenderTarget(main); r.setClearColor(black, 0); r.clear(); r.render(scene, c); r.setClearColor(clear, a);
        aimLocal(fog.uniforms, c); fog.uniforms.uNF.value.set(near, far); fog.uniforms.uSeed.value = (m.sub ?? ctx.sub) * 1.618 + i * 3.1 + (ctx.frame % 16); engine.pass(fog, out);
        if (list.length > 1) acc.add(out.texture, 1 / list.length);
      });
      comp.uniforms.a.value = list.length > 1 ? acc.texture : out.texture;
    },
    render(ctx) {
      if (fade > 0) { comp.uniforms.k.value = fade; engine.pass(comp, ctx.target); }
      C.render(moments(engine, ctx, 1)[0]);
    },
    dispose() {
      main.depthTexture.dispose(); main.dispose(); refl.dispose(); out.dispose(); acc.dispose(); C.dispose(); env.dispose(); A.tex.dispose(); show.dispose(); L.dispose(); fog.dispose(); comp.dispose(); B.textures.forEach(t => t.dispose());
      scene.traverse(o => { o.geometry?.dispose(); if (o.material) { for (const [k, u] of Object.entries(o.material.uniforms)) if (u.value?.isTexture && !(k in U)) u.value.dispose(); o.material.dispose(); } });
    },
  };
}
