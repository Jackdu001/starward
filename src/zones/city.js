// Stop 1 and the landing: Shibuya Crossing on a rainy night. Unit: metres, local axes x east, y up, z south.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { smooth } from '../core/math.js';
import { uniforms, place, localCam, BOX } from './city-common.js';
import { ground, lightMap } from './city-ground.js';
import { buildings } from './city-buildings.js';
import { atlas, signs } from './city-signs.js';
import { crowd } from './city-crowd.js';
import { street } from './city-street.js';
import { air } from './city-air.js';
import { clouds } from './climb-cloud.js';
import { moments, averager } from './climb-common.js';

export async function create(engine) {
  const U = uniforms(), W = engine.width, H = engine.height, r = engine.renderer;
  const env = await new HDRLoader().loadAsync('/assets/raw/street/shanghai_bund_4k.hdr');
  env.mapping = THREE.UVMapping; env.wrapS = THREE.RepeatWrapping; env.generateMipmaps = true; env.minFilter = THREE.LinearMipmapLinearFilter; env.magFilter = THREE.LinearFilter; env.needsUpdate = true; U.uEnv.value = env;
  const grid = new Float32Array(await fetch('/assets/large/city/height.bin').then(q => q.arrayBuffer()));
  const tex = atlas(), B = await buildings(engine, U, tex), G = await ground(engine, U);
  const camStart = [52, 44, 48];
  const S = signs(U, B.walls, grid, tex, camStart), P = crowd(U, grid), T = street(U, grid);
  // spill from the screens and tall lamps over the open middle of the box, so it is never a black hole
  const fill = [[-12, -2, [0.20, 0.30, 0.36]], [0, 7, [0.36, 0.30, 0.30]], [9, -6, [0.34, 0.27, 0.22]], [-2, -12, [0.22, 0.22, 0.30]], [16, 8, [0.30, 0.30, 0.34]]].map(([e, n, c]) => [e, -n, c, 8]);
  U.uLight.value = lightMap([...S.splats, ...T.splats, ...fill]);
  const scene = new THREE.Scene(), world = new THREE.Group(); scene.add(world);
  const roofReds = [...B.lamps, ...B.walls.filter((w, i) => w.y1 > 33 && w.w > 6 && Math.hypot(w.x, w.z) > 60 && i % 9 === 0).map(w => [w.x - w.nx * 0.6, w.y1 + 1.4, w.z - w.nz * 0.6])];
  const A = air(U, H, T.lampHeads, S.screens, roofReds);
  world.add(G.mesh, B.group, S.group, P.group, T.group, A.group);

  const target = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, ...o });
  const main = target(W, H), refl = target(W >> 1, H >> 1, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  G.own.uRefl.value = refl.texture; G.own.uRes.value.set(W, H);
  const C = clouds(engine), acc = averager(engine, W, H);
  const comp = new THREE.ShaderMaterial({ uniforms: { a: { value: main.texture }, k: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D a; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = texture2D(a, vUv)*k; }', transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const clear = new THREE.Color();

  let fade = 1;
  return {
    update(ctx) {
      const alt = Math.max(localCam(ctx.rel('crossing', [0, 0, 0]))[1], 1);
      // the crowd's clock runs on through the loop: the last second joins the first
      U.uT.value = ctx.t < 50 ? ctx.t : ctx.t - 97;
      fade = 1 - smooth(Math.log(500), Math.log(1300), Math.log(alt));
      S.update(U.uT.value);
    },
    prerender(ctx) {
      if (fade <= 0) return;
      const list = moments(engine, ctx, 4);
      if (list.length > 1) acc.clear();
      for (const m of list) {
        const rel = m.rel('crossing', [0, 0, 0]), cam = localCam(rel), alt = Math.max(cam[1], 1);
        U.uT.value = m.t < 50 ? m.t : m.t - 97;
        const c = m.camera(Math.max(0.8, (alt - 260) * 0.5), alt + 4000);
        // the city mirrored in the wet ground
        place(world, rel, true); U.uCam.value.set(cam[0], -cam[1], cam[2]); G.mesh.visible = false; P.shadows.visible = false;
        r.getClearColor(clear); const a = r.getClearAlpha();
        r.setRenderTarget(refl); r.setClearColor(new THREE.Color(0.012, 0.011, 0.017), 1); r.clear(); r.render(scene, c);
        place(world, rel, false); U.uCam.value.set(...cam); G.mesh.visible = true; P.shadows.visible = true;
        r.setRenderTarget(main); r.setClearColor(0x000000, 0); r.clear(); r.render(scene, c);
        r.setClearColor(clear, a);
        if (list.length > 1) acc.add(main.texture, 1 / list.length);
      }
      comp.uniforms.a.value = list.length > 1 ? acc.texture : main.texture;
    },
    render(ctx) {
      if (fade > 0) { comp.uniforms.k.value = fade; engine.pass(comp, ctx.target); }
      C.render(moments(engine, ctx, 1)[0]);
    },
    dispose() {
      main.dispose(); refl.dispose(); acc.dispose(); C.dispose(); env.dispose(); tex.dispose(); B.textures.forEach(t => t.dispose()); U.uLight.value.dispose();
      scene.traverse(o => { o.geometry?.dispose(); if (o.material) { for (const u of Object.values(o.material.uniforms)) if (u.value?.isTexture) u.value.dispose(); o.material.dispose(); } }); comp.dispose();
    },
  };
}
