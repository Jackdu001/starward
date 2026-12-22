// The Orion Arm from inside and the whole Milky Way from above: one model for both.
// A ray-marched disk, bulge and bar laid out from NASA's map (tools/prepare-galaxy.mjs), millions of stars, pink gas,
// a few dark clouds and small nebulae along the way out, and some far galaxies. Unit: one light year, from the centre.
import * as THREE from 'three';
import { state, rel as pathRel } from '../core/path.js';
import { ANCHORS } from '../core/space.js';
import { LY, DEG, rng, smooth, lerp, add, sub, mul, norm, cross, quatApply } from '../core/math.js';
import { SHUTTER } from '../core/look.js';
import { viewMatrix } from './sky.js';
import { VOL_VERT, VOL_FRAG, STAR_VERT, STAR_FRAG, LOCAL_VERT, LOCAL_FRAG, NEB_VERT, NEB_FRAG, FAR_VERT, FAR_FRAG, BACK_FRAG } from './galaxy-shaders.js';
import { noise3 } from './galaxy-noise.js';

const DIR = '/assets/large/galaxy/';
const bin = async f => { const r = await fetch(DIR + f); if (!r.ok) throw Error('missing ' + DIR + f + ' (run node tools/prepare-galaxy.mjs)'); return r.arrayBuffer(); };
const sunG = mul(sub(ANCHORS.sun, ANCHORS.gc), 1 / LY);
const toG = v => mul(v, 1 / LY);                                   // metres from the camera -> light years

/** Dark clouds and little nebulae beside the road out to the Eagle Nebula. */
function makeBlobs() {
  const m16 = mul(sub(ANCHORS.m16, ANCHORS.sun), 1 / LY), fwd = norm(m16), side = norm(cross(fwd, [0, 0, 1])), up = cross(side, fwd), R = rng(17);
  const at = (along, x, y) => add(add(add(sunG, mul(fwd, along)), mul(side, x)), mul(up, y));
  const list = [];
  const push = (along, x, y, r, kind, k) => list.push({ p: at(along, x, y), r: kind ? r * 1.4 : r, kind, k, seed: R() });
  // dust: [distance out, to the right, up, size]
  for (const [a, x, y, r, k] of [[900, -250, -70, 190, 1.0], [1350, 330, 40, 260, 1.1], [1900, -420, 110, 330, 0.9], [2300, 180, -190, 250, 1.2], [2900, -260, -120, 300, 1.1], [3300, 520, 130, 420, 1.0],
    [3900, -600, 20, 480, 1.0], [4400, 300, -240, 360, 1.1], [5200, -520, 260, 420, 0.8], [6600, 250, -60, 650, 0.8], [7600, -700, -120, 800, 0.8], [6200, 900, 240, 620, 0.9], [1700, 60, 330, 210, 0.8], [2600, -90, 260, 170, 0.8]]) push(a, x, y, r, 0, k);
  // pink gas
  for (const [a, x, y, r, k] of [[2900, -520, -110, 75, 1.0], [3900, 390, -130, 85, 1.0], [4900, -330, 190, 80, 0.9], [6100, 560, -40, 110, 0.9], [6900, -230, 90, 130, 1.0], [7400, 700, -220, 170, 0.9]]) push(a, x, y, r, 1, k);
  return list;
}

export async function create(engine) {
  const r = engine.renderer;
  const [mapBuf, starBuf, nebBuf, skyBuf] = await Promise.all([bin('map.bin'), bin('stars.bin'), bin('neb.bin'), fetch('/assets/large/sky/sky.bin').then(x => { if (!x.ok) throw Error('missing sky.bin (run node tools/prepare-sky.mjs)'); return x.arrayBuffer(); })]);
  const mips = []; for (let w = 8192, h = 4096, at = 0; ; w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) { mips.push({ data: new Uint32Array(skyBuf, at, w * h), width: w, height: h }); at += w * h * 4; if (w === 1 && h === 1) break; }
  const sky = new THREE.DataTexture(mips[0].data, 8192, 4096, THREE.RGBFormat, THREE.UnsignedInt5999Type);
  Object.assign(sky, { mipmaps: mips, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, needsUpdate: true });
  const map = new THREE.DataTexture(new Uint8Array(mapBuf), 4096, 4096, THREE.RGBAFormat, THREE.UnsignedByteType);
  Object.assign(map, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  r.initTexture(map);
  const noiseTex = noise3();

  const u = v => ({ value: v });
  const shared = { map: u(map), noiseTex: u(noiseTex), camP: u(new THREE.Vector3()) };
  const additive = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const S = engine.height / 1080, res = u(new THREE.Vector2(engine.width, engine.height));

  // ---------- the light of the disk ----------
  const blobs = makeBlobs(), NB = 26;
  const vol = new THREE.ShaderMaterial({ vertexShader: VOL_VERT, fragmentShader: VOL_FRAG, depthTest: false, depthWrite: false, toneMapped: false,
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...shared, res, invProj: u(new THREE.Matrix4()), camRot: u(new THREE.Matrix3()), pixAng: u(0.001), phase: u(0.5), fade: u(1), gain: u(1), clumps: u(0), inAmt: u(0), nBlob: u(0),
      blobP: u(Array.from({ length: NB }, () => new THREE.Vector4())), blobK: u(Array.from({ length: NB }, () => new THREE.Vector4())) } });

  const back = new THREE.ShaderMaterial({ ...additive, vertexShader: VOL_VERT, fragmentShader: BACK_FRAG, uniforms: { sky: u(sky), res, invProj: vol.uniforms.invProj, camRot: vol.uniforms.camRot, k: u(1), lod: u(0), soft: u(1),
    e0: u(new THREE.Vector3(-0.0548755604, 0.4941094279, -0.8676661490)), e1: u(new THREE.Vector3(-0.8734370902, -0.4448296300, -0.1980763734)), e2: u(new THREE.Vector3(-0.4838350155, 0.7469822445, 0.4559837762)) } });

  // ---------- stars ----------
  const sb = new THREE.InterleavedBuffer(new Float32Array(starBuf), 4), sbytes = new THREE.InterleavedBuffer(new Uint8Array(starBuf), 16);
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.InterleavedBufferAttribute(sb, 3, 0));
  starGeo.setAttribute('col', new THREE.InterleavedBufferAttribute(sbytes, 4, 12, true));
  const starMat = new THREE.ShaderMaterial({ ...additive, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, uniforms: { ...shared, k: u(1), S: u(S), nearFade: u(100), fade: u(1), inAmt: u(0) } });
  const starScene = new THREE.Scene(); { const p = new THREE.Points(starGeo, starMat); p.frustumCulled = false; starScene.add(p); }

  // ---------- the near stars ----------
  const LN = 260000, lp = new Float32Array(LN * 3), lc = new Uint8Array(LN * 4), R = rng(2303);
  const cols = [[255, 180, 110], [255, 205, 140], [255, 232, 200], [240, 240, 255], [190, 212, 255], [150, 188, 255]];
  for (let i = 0; i < LN; i++) {
    lp.set([R(), R(), R()], i * 3);
    const L = Math.min(60, 0.16 * Math.pow(R() + 1e-9, -0.8));
    lc.set([...cols[R() * cols.length | 0], Math.round(Math.sqrt(L / 60) * 255)], i * 4);
  }
  const locGeo = new THREE.InstancedBufferGeometry();
  locGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); locGeo.setIndex([0, 1, 2, 0, 2, 3]);
  locGeo.setAttribute('p', new THREE.InstancedBufferAttribute(lp, 3)); locGeo.setAttribute('col', new THREE.InstancedBufferAttribute(lc, 4, true)); locGeo.instanceCount = LN;
  const BOX = 2600;
  const locMat = new THREE.ShaderMaterial({ ...additive, vertexShader: LOCAL_VERT, fragmentShader: LOCAL_FRAG, uniforms: { ...shared, res, box: u(BOX), boxOff: u(new THREE.Vector3()), camMove: u(new THREE.Vector3()), view: u(new THREE.Matrix3()), k: u(1), S: u(S), fade: u(1), maxLen: u(14) } });
  const locScene = new THREE.Scene(); { const m = new THREE.Mesh(locGeo, locMat); m.frustumCulled = false; locScene.add(m); }

  // ---------- pink gas over the whole disk ----------
  const nib = new THREE.InstancedInterleavedBuffer(new Float32Array(nebBuf), 6);
  const nebGeo = new THREE.InstancedBufferGeometry();
  nebGeo.setAttribute('position', locGeo.getAttribute('position')); nebGeo.setIndex([0, 1, 2, 0, 2, 3]);
  nebGeo.setAttribute('p', new THREE.InterleavedBufferAttribute(nib, 4, 0)); nebGeo.setAttribute('s', new THREE.InterleavedBufferAttribute(nib, 2, 4)); nebGeo.instanceCount = nib.count;
  const nebMat = new THREE.ShaderMaterial({ ...additive, vertexShader: NEB_VERT, fragmentShader: NEB_FRAG, uniforms: { ...shared, res, S: u(S), k: u(0.5), f: u(1), fade: u(1) } });
  const nebScene = new THREE.Scene(); { const m = new THREE.Mesh(nebGeo, nebMat); m.frustumCulled = false; nebScene.add(m); }

  // ---------- far galaxies, placed round the edges of the view of the whole Milky Way ----------
  const q89 = state(89).q, th = Math.tan(state(89).fov * DEG / 2);
  // x, y as fractions of the half frame; size px, angle, flatness, seed; colour
  const far = [[0.86, 0.72, 46, 0.6, 0.42, 0.1], [-0.91, 0.14, 24, 2.2, 0.8, 0.35], [0.93, -0.52, 30, 1.3, 0.28, 0.6], [-0.66, -0.56, 17, 0.2, 0.55, 0.8], [0.74, 0.22, 11, 2.7, 0.7, 0.22],
    [-0.34, 0.92, 14, 1.0, 0.35, 0.47], [0.55, -0.90, 13, 0.4, 0.5, 0.91], [-0.95, 0.62, 10, 1.8, 0.6, 0.15], [0.97, 0.40, 8, 0.9, 0.9, 0.7]];
  const fd = [], fg = [], ft = [];
  for (const [x, y, size, ang, flat, seed] of far) {
    fd.push(...quatApply(q89, norm([x * th * 16 / 9, y * th, -1]))); fg.push(size, ang, flat, seed);
    ft.push(...(seed > 0.5 ? [1.0, 0.82, 0.64] : [0.66, 0.76, 1.0]));
  }
  const farGeo = new THREE.InstancedBufferGeometry();
  farGeo.setAttribute('position', locGeo.getAttribute('position')); farGeo.setIndex([0, 1, 2, 0, 2, 3]);
  farGeo.setAttribute('dir', new THREE.InstancedBufferAttribute(new Float32Array(fd), 3)); farGeo.setAttribute('g', new THREE.InstancedBufferAttribute(new Float32Array(fg), 4)); farGeo.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(ft), 3)); farGeo.instanceCount = far.length;
  const farMat = new THREE.ShaderMaterial({ ...additive, vertexShader: FAR_VERT, fragmentShader: FAR_FRAG, uniforms: { noiseTex: u(noiseTex), S: u(S), res, fade: u(1) } });
  const farScene = new THREE.Scene(); { const m = new THREE.Mesh(farGeo, farMat); m.frustumCulled = false; farScene.add(m); }

  const camG = s => toG(sub([0, 0, 0], pathRel(s, 'gc')));
  const mod = (a, b) => ((a % b) + b) % b;

  return {
    render(ctx) {
      const t = ctx.t, inside = t < 72;
      const volFade = inside ? smooth(51.6, 56.6, t) : 1 - smooth(92.15, 92.75, t);
      const starFade = inside ? smooth(50.6, 55.5, t) : 1 - smooth(92.25, 92.8, t);
      const diving = t > 91.3, locFade = inside ? smooth(50.5, 53.5, t) : diving ? smooth(91.6, 92, t) * (1 - smooth(92.45, 92.8, t)) : 1 - smooth(80.6, 83, t);
      const P = toG(sub([0, 0, 0], ctx.rel('gc')));
      shared.camP.value.set(...P);
      // label: the arm ahead of us
      ctx.label('orion', mul([Math.cos(-6 * DEG) * Math.cos(23.5 * DEG), Math.cos(-6 * DEG) * Math.sin(23.5 * DEG), Math.sin(-6 * DEG)], 3000 * LY));
      if (starFade <= 0 && volFade <= 0 && locFade <= 0) return;
      // how far we have climbed out of the disk
      const high = smooth(600, 30000, Math.abs(P[2]));
      const c = ctx.camera(0.5, 4e6), tanH = Math.tan(ctx.fov * DEG / 2);
      const m4 = vol.uniforms;
      m4.invProj.value.copy(c.projectionMatrixInverse); m4.camRot.value.setFromMatrix4(c.matrixWorld);
      m4.pixAng.value = 2 * tanH / ctx.height;
      m4.phase.value = ((ctx.sub + 0.5) / ctx.count + ctx.frame * 0.618034) % 1;
      m4.fade.value = volFade; m4.gain.value = lerp(0.18, 0.85, high); m4.inAmt.value = 1 - smooth(200, 9000, Math.abs(P[2])); m4.clumps.value = 1 - smooth(200, 2500, Math.abs(P[2]));
      // the dark clouds and nebulae, nearest first; only while down in the arm
      const near = Math.abs(P[2]) < 3000 ? blobs.map(b => [Math.hypot(...sub(b.p, P)), b]).sort((a, b) => a[0] - b[0]) : [];
      m4.nBlob.value = near.length;
      near.forEach(([d, b], i) => { m4.blobP.value[i].set(...b.p, b.r); m4.blobK.value[i].set(b.kind, b.k * (inside ? 1 : 1 - smooth(80, 82, t)), b.seed, 0); });
      // the far sky: takes over exactly as the sky zone lets go of it
      const backW = inside ? smooth(52.6, 57.2, t) : 1 - smooth(80, 82.8, t);
      if (backW > 0) { back.uniforms.k.value = backW * 1.1 * 1.15 * (1 + 0.3 * smooth(56.5, 58.5, t)); back.uniforms.lod.value = Math.max(0, Math.log2(ctx.fov / ctx.height / (360 / 8192)) - 0.2); engine.pass(back, ctx.target); }
      if (volFade > 0) engine.pass(vol, ctx.target);

      if (!inside && t > 80) { farMat.uniforms.fade.value = smooth(82.5, 86.5, t) * (1 - smooth(90.9, 91.6, t)); if (farMat.uniforms.fade.value > 0) ctx.draw(farScene, 0.5, 4e6); }

      if (starFade > 0) {
        starMat.uniforms.fade.value = starFade;
        const inAmt = m4.inAmt.value; starMat.uniforms.inAmt.value = inAmt; starMat.uniforms.k.value = lerp(2.2, 0.55, inAmt);
        starMat.uniforms.nearFade.value = lerp(420, 60, high);
        ctx.draw(starScene, 0.5, 4e6);
        nebMat.uniforms.fade.value = starFade; nebMat.uniforms.k.value = 0.75 * high; nebMat.uniforms.f.value = ctx.height / 2 / tanH;
        ctx.draw(nebScene, 0.5, 4e6);
      }
      if (locFade > 0 && Math.abs(P[2]) < 3000) {
        const dt = SHUTTER / 60 / ctx.count, prev = state(Math.max(0, t - dt)), v = locMat.uniforms;
        let A = P, Q = camG(prev);
        if (diving) {       // falling home covers every scale at once: let the stars stream by the same amount for each tenfold step
          const toSun = s => Math.max(0.02, Math.hypot(...sub(camG(s), sunG))), dir = norm(sub(sunG, camG(state(91.8))));
          const flow = s => mul(dir, -Math.log(toSun(s)) * BOX * 0.22);
          A = flow(ctx.state); Q = flow(prev);
        }
        v.boxOff.value.set(mod(A[0], BOX), mod(A[1], BOX), mod(A[2], BOX)); v.camMove.value.set(...sub(A, Q));
        viewMatrix(ctx.state.q, v.view.value); v.fade.value = locFade; v.k.value = diving ? 5.5 : 2.6; v.maxLen.value = diving ? 55 : 14;
        ctx.draw(locScene, 0.5, 4e6);
      }
    },
    dispose() {
      map.dispose(); noiseTex.dispose(); sky.dispose(); back.dispose();
      for (const g of [starGeo, locGeo, nebGeo, farGeo]) g.dispose();
      for (const m of [vol, starMat, locMat, nebMat, farMat]) m.dispose();
    },
  };
}
