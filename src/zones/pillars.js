// The Pillars of Creation, and the Eagle Nebula around them. Unit: one light year, axes as in src/stops/pillars.js.
// Draws into its own buffer: sky behind, far stars, the pillars (ray-marched), near stars, veils; then "develops" it
// into the shared picture. Pieces come from tools/prepare-pillars.mjs.
import * as THREE from 'three';
import { LY, DEG, rng, clamp, smooth, mul, dot, norm, cross, rotate, curve, logCurve, quatApply, quatInv } from '../core/math.js';
import { state, rel as pathRel } from '../core/path.js';
import { FRAME, toWorld, pillars as stop } from '../stops/pillars.js';
import { SCREEN_VERT, SKY_FRAG, VOLUME_FRAG, VEIL_FRAG, STAR_VERT, STAR_FRAG, DEVELOP_FRAG, GLOW_VERT, GLOW_FRAG } from './pillars-shaders.js';

const DIR = '/assets/large/pillars/';
const ref = (u, v, z) => [(u - 767) / 220, (800 - v) / 220, z];
// What the callouts point at (photo px and depth in light years).
const POINTS = { pillars: [ref(905, 440, 0.75), 0], starlight: [ref(668, 232, -0.55), 0], nursery: [ref(890, 491, 0.82), 0], webb: [ref(598, 345, -0.6), 0] };

async function texture(renderer, file, srgb = true) {
  const t = await new THREE.TextureLoader().loadAsync(DIR + file);
  Object.assign(t, { flipY: false, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
  renderer.initTexture(t); return t;
}

export async function create(engine) {
  const r = engine.renderer;
  const [colH, colW, bgH, bgW, maskTex, geo, stars] = await Promise.all([
    texture(r, 'hubble.jpg'), texture(r, 'webb.jpg'), texture(r, 'bg_hubble.jpg'), texture(r, 'bg_webb.jpg'), texture(r, 'mask.png', false),
    fetch(DIR + 'geo.json').then(x => x.json()), fetch(DIR + 'stars.json').then(x => x.json())]);
  const bytes = Uint8Array.from(atob(geo.data), c => c.charCodeAt(0)), geoData = new Float32Array(bytes.buffer);
  const geoTex = new THREE.DataTexture(geoData, geo.w, geo.h, THREE.RGBAFormat, THREE.FloatType);
  Object.assign(geoTex, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });

  { const i = Math.round(890 / 1534 * geo.w), j = Math.round(491 / 1920 * geo.h), k = (j * geo.w + i) * 4, z = geoData[k] + geoData[k + 1] - 0.06; POINTS.nursery[0] = ref(890, 491, z); }

  // Seeded 3D noise.
  const R = rng(5815), noise = new Uint8Array(64 ** 3); for (let i = 0; i < noise.length; i++) noise[i] = R() * 256;
  const noiseTex = new THREE.Data3DTexture(noise, 64, 64, 64);
  Object.assign(noiseTex, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });

  // The film curve's polynomial, inverted once, for the develop pass.
  const poly = x => { const x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; };
  const inv = new Float32Array(256); for (let i = 0; i < 256; i++) { const y = i / 255; let lo = 0, hi = 1; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; poly(m) < y ? lo = m : hi = m; } inv[i] = lo; }
  const curveInv = new THREE.DataTexture(inv, 256, 1, THREE.RedFormat, THREE.FloatType); Object.assign(curveInv, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });

  const u = v => ({ value: v });
  const shared = { noiseTex: u(noiseTex), invProj: u(new THREE.Matrix4()), viewToFrame: u(new THREE.Matrix3()), camPos: u(new THREE.Vector3()), webb: u(0), photo: u(0), nebula: u(0) };
  const premult = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
  const full = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: SCREEN_VERT, fragmentShader: frag, uniforms: { ...shared, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
  const sky = full(SKY_FRAG, { bgH: u(bgH), bgW: u(bgW), maskTex: u(maskTex), colH: u(colH), colW: u(colW), face: u(0), backdrop: u(1), enclose: u(0), thinOut: u(0), camDirF: u(new THREE.Vector3()), camRightF: u(new THREE.Vector3()), camUpF: u(new THREE.Vector3()) });
  const volume = full(VOLUME_FRAG, { colH: u(colH), colW: u(colW), maskTex: u(maskTex), geoTex: u(geoTex), pix: u(0.001), jit: u(0) }, premult);
  const veils = full(VEIL_FRAG, { banks: u(0) }, premult);
  const develop = new THREE.ShaderMaterial({ vertexShader: SCREEN_VERT, fragmentShader: DEVELOP_FRAG, uniforms: { src: u(null), curveInv: u(curveInv), fade: u(1) }, depthTest: false, depthWrite: false, ...premult });

  // ---------- stars ----------
  // Positions are laid out so that from the reveal point (10.5 ly out) every star sits where the photo has it.
  const mAt = (x, y) => { const i = Math.round(x / 1534 * geo.w), j = Math.round(y / 1920 * geo.h); if (i < 0 || j < 0 || i >= geo.w || j >= geo.h) return null; const k = (j * geo.w + i) * 4; return geoData[k + 3] > -0.03 ? [geoData[k], geoData[k + 1]] : null; };
  const S = rng(91), back = [], front = [];
  const push = (list, p, c, info) => list.push([p, c, info]);
  const webbF = stars.filter(s => s[7] === 1 && !s[6]).map(s => s[5]).sort((a, b) => a - b), mostly = webbF[webbF.length * 0.8 | 0] ?? 0, K = rng(4471);
  for (const [x, y, cr, cg, cb, f, spike, set] of stars) {
    if (set === 1 && !spike && f < mostly && K() < 0.6) continue;           // half the faint ones are enough
    const over = mAt(x, y), a = S(), b = S(), big = spike > 0;
    let z = over ? (a < (set ? 0.55 : 0.0) ? over[0] - over[1] - 0.15 - b * 2.2 : over[0] + over[1] + 0.12 + b * 0.7) : big ? -1.8 + b * 2.6 : a < 0.82 ? -3.6 + b * 3.4 : -0.2 + b * 2.8;
    const k = (10.5 - z) / 10.5, p = [(x - 767) / 220 * k, (800 - y) / 220 * k, z];
    const lin = [cr, cg, cb].map(v => v ** 2.2);
    push(z < (over ? over[0] : 0.2) ? back : front, p, lin, [f, spike, set, S()]);
  }
  // A field of faint stars far behind and all around, for depth as the camera moves.
  for (let i = 0; i < 17000; i++) {
    const z = -40 + 36 * S() ** 0.5, span = (12 - z) * 0.95;
    const p = [(S() - 0.5) * 2 * span, (S() - 0.5) * 1.25 * span, z], t = S(), f = 0.05 + 3 * S() ** 9;
    push(back, p, t < 0.3 ? [0.55, 0.68, 1] : t < 0.72 ? [1, 0.95, 0.86] : [1, 0.66, 0.42], [f, 0, 2, S()]);
  }
  // A few in the space between, near enough to stream past.
  for (let i = 0; i < 2200; i++) {
    const p = [(S() - 0.5) * 34, (S() - 0.5) * 22, 2.4 + 55 * S() ** 1.6], f = 0.06 + 1.5 * S() ** 8;
    if (Math.hypot(p[0], p[1]) < 2.2 && p[2] < 14) continue;
    push(front, p, S() < 0.5 ? [0.7, 0.8, 1] : [1, 0.85, 0.65], [f, 0, 2, S()]);
  }
  // Webb saw only a tilted patch of sky: carry its crowd of stars on past the patch, or its edge would show.
  {
    const C = 110, X0 = -1100, Y0 = -600, NX = 32, NY = 25, count = new Int32Array(NX * NY), webb = stars.filter(s => s[7] === 1 && !s[6]);
    for (const s of webb) { const i = Math.floor((s[0] - X0) / C), j = Math.floor((s[1] - Y0) / C); if (i >= 0 && j >= 0 && i < NX && j < NY) count[j * NX + i]++; }
    const full = [...count].filter(n => n > 0).sort((a, b) => a - b), typical = full[full.length * 0.6 | 0] ?? 0;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) for (let k = count[j * NX + i]; k < typical; k++) {
      if (S() < 0.72) continue;
      const s = webb[S() * webb.length | 0], z = -3.6 + S() * 3.4, q = (10.5 - z) / 10.5, x = X0 + (i + S()) * C, y = Y0 + (j + S()) * C;
      push(back, [(x - 767) / 220 * q, (800 - y) / 220 * q, z], [s[2], s[3], s[4]].map(v => v ** 2.2), [s[5], 0, 1, S()]);
    }
  }
  // The young cluster that lights the nebula, and stars scattered through it, seen on the way in.
  const cluster = [];
  for (let i = 0; i < 2600; i++) {
    const hot = i < 260, g = () => (S() + S() + S() - 1.5) * (hot ? 5 : 24), p = [g() + (hot ? -5 : 0), g() + (hot ? 9 : 0), g() * 0.8 - 8];
    push(cluster, p, hot || S() < 0.35 ? [0.6, 0.75, 1] : [1, 0.82, 0.62], [hot ? 0.5 + 6 * S() ** 5 : 0.1 + 1.5 * S() ** 6, 0, 2, S()]);
  }
  const starU = { webb: shared.webb, camPos: shared.camPos, gain: u(1), scale: u(engine.height / 1080), res: u(new THREE.Vector2(engine.width, engine.height)), weightH: u(1), weightW: u(0), title: u(0), thin: u(0) };
  const starMat = new THREE.ShaderMaterial({ vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, uniforms: starU, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false });
  const basis = new THREE.Matrix4().set(FRAME[0][0], FRAME[1][0], FRAME[2][0], 0, FRAME[0][1], FRAME[1][1], FRAME[2][1], 0, FRAME[0][2], FRAME[1][2], FRAME[2][2], 0, 0, 0, 0, 1);
  const starScene = list => {
    const g = new THREE.BufferGeometry(), attr = (i, n) => new THREE.Float32BufferAttribute(list.flatMap(s => s[i]), n);
    g.setAttribute('position', attr(0, 3)); g.setAttribute('col', attr(1, 3)); g.setAttribute('info', attr(2, 4));
    const pts = new THREE.Points(g, starMat); pts.frustumCulled = false; pts.matrixAutoUpdate = false;
    const scene = new THREE.Scene(); scene.add(pts); return { scene, pts, g };
  };
  const backStars = starScene(back), frontStars = starScene(front);
  const clusterMat = starMat.clone(); Object.assign(clusterMat.uniforms, { ...starU, gain: u(0), thin: u(0) });
  const clusterStars = starScene(cluster); clusterStars.pts.material = clusterMat;
  const glowMat = new THREE.ShaderMaterial({ vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, uniforms: { size: u(10), k: u(0) }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false });
  const glow = starScene([[[0, 0, 0], [1, 1, 1], [0, 0, 0, 0]]]); glow.pts.material = glowMat;

  const buf = new THREE.WebGLRenderTarget(engine.width, engine.height, { type: THREE.HalfFloatType, depthBuffer: false });
  develop.uniforms.src.value = buf.texture;
  const rot = new THREE.Matrix4(), m3 = new THREE.Matrix3(), inverseBasis = basis.clone().transpose();
  let fade = 0;

  // ---------- the way out ----------
  // The camera's real leg to the galaxy crosses thousands of light years in three seconds, so the nebula would vanish in one.
  // For the picture only (the counter stays true) this zone shrinks it evenly instead: its own distance, seen from about
  // the side we photographed it from, at a place on screen that drifts smoothly to where it really is at 86 s.
  const shrinkTo = logCurve([[79.3, 10.4], [80, 13], [81, 24], [82, 55], [83, 140], [84, 360], [85, 760], [86, 1200], [87, 1500]]);
  const screenAt = t => { const s = state(t), c = quatApply(quatInv(s.q), pathRel(s, 'm16')); return [c[0] / -c[2], c[1] / -c[2]]; };
  const from = screenAt(81), to = screenAt(86), along = curve([[81, 0], [86, 1]], 0, 0);
  /** Where this zone's picture is taken from: camera in frame light years, the turn that puts it in place, and the vector to the middle. */
  const view = ctx => {
    const t = ctx.t; let toM16 = ctx.rel('m16');
    const distT = Math.hypot(...toM16) / LY, w = smooth(81, 82, t) * (1 - smooth(85, 86, t));
    if (w > 0) {                                       // the real line dips out of frame for two seconds: hold it up
      const q = ctx.state.q, c = quatApply(quatInv(q), toM16), k = along(t), x = c[0] / -c[2], y = c[1] / -c[2];
      const v = norm([x + (from[0] + (to[0] - from[0]) * k - x) * w, y + (from[1] + (to[1] - from[1]) * k - y) * w, -1]);
      toM16 = mul(quatApply(q, v), distT * LY);
    }
    const dirT = norm(FRAME.map(a => -dot(toM16, a) / LY));
    if (t <= 79.2) return { cam: mul(dirT, distT), dist: distT, turn: null, toM16 };
    const own = FRAME.map(a => dot(stop.offset(t), a) / LY); own[1] += 3 * smooth(80, 85, t);
    const dirV = norm(own), m = smooth(79.4, 80.3, t), dist = distT * (1 - m) + shrinkTo(t) * m;
    const axis = cross(dirV, dirT), sn = Math.hypot(...axis), turn = sn > 1e-6 ? { axis: norm(axis), angle: Math.atan2(sn, dot(dirV, dirT)) } : null;
    return { cam: mul(dirV, dist), dist, turn, toM16 };
  };
  const turnM = new THREE.Matrix4(), turned = new THREE.Matrix4();

  return {
    prerender(ctx) {
      const t = ctx.t;
      fade = smooth(54, 55.6, t) * (1 - smooth(86, 87, t));
      // where the picture is taken from, in this zone's own light years
      const { cam, dist, turn, toM16 } = view(ctx), off = Math.acos(clamp(cam[2] / dist, -1, 1)) / DEG;
      shared.camPos.value.set(...cam);
      shared.webb.value = smooth(75.3, 79.0, t);
      // photographs only hold from near Earth's side and from close by
      // (the angle only matters once well away: close in, the camera swings wide of the frame's origin but still looks along the photo)
      shared.photo.value = (1 - smooth(30, 120, dist)) * (1 - smooth(42, 62, off) * smooth(7, 14, dist));
      shared.nebula.value = 1;
      sky.uniforms.enclose.value = 1 - smooth(25, 110, dist);
      sky.uniforms.thinOut.value = Math.max(1 - smooth(57.0, 58.6, t), smooth(81.3, 82.8, t));
      const face = Math.max(smooth(20, 45, off), smooth(150, 700, dist));
      const c = ctx.camera(0.02, 2e5);
      shared.invProj.value.copy(c.projectionMatrixInverse);
      rot.makeRotationFromQuaternion(c.quaternion).premultiply(inverseBasis);
      // turn: takes the side we look from (dirV) to the direction the nebula really lies in
      if (turn) turnM.makeRotationAxis(new THREE.Vector3(...turn.axis), turn.angle); else turnM.identity();
      turned.copy(turnM).transpose(); rot.premultiply(turned); shared.viewToFrame.value.setFromMatrix4(rot);
      turned.multiplyMatrices(basis, turnM);
      const k = dist / Math.hypot(...toM16);             // staged distance over true distance, per metre
      const e = shared.viewToFrame.value.elements;
      sky.uniforms.camDirF.value.set(-e[6], -e[7], -e[8]); sky.uniforms.face.value = face;
      volume.uniforms.pix.value = 2 * Math.tan(ctx.fov * DEG / 2) / engine.height; volume.uniforms.jit.value = ((ctx.sub + 0.5) / ctx.count + ctx.frame * 0.618034) % 1;
      // far away the whole nebula is a small glowing patch: lift it so it reads against the stars
      for (const s of [backStars, frontStars, clusterStars, glow]) { s.pts.matrix.copy(turned).setPosition(toM16[0] * k, toM16[1] * k, toM16[2] * k); s.pts.matrixWorldNeedsUpdate = true; }
      const leaving = t > 78;
      starU.gain.value = 1 - (leaving ? smooth(11, 36, dist) : smooth(40, 200, dist));
      starU.thin.value = smooth(79.3, 80.6, t);                              // the faint crowd goes first
      starU.title.value = smooth(75.6, 76.2, t) * (1 - smooth(79.0, 79.5, t));
      sky.uniforms.backdrop.value = leaving ? 1 - smooth(14, 110, dist) : 1;
      veils.uniforms.banks.value = leaving ? 0 : 1 - smooth(35, 130, dist);
      clusterMat.uniforms.gain.value = (leaving ? 0 : 1) * smooth(14, 45, dist) * (1 - smooth(250, 1100, dist)) * (1 - smooth(35, 55, off));
      glowMat.uniforms.size.value = 26 * engine.height / 1080; glowMat.uniforms.k.value = smooth(1200, 5000, dist);
      if (fade <= 0) return;
      r.setRenderTarget(buf); r.setClearColor(0, 0); r.clear();
      ctx.renderer.setRenderTarget(buf); engine.pass(sky, buf);
      // star positions are relative to the frame's origin, the shader needs the camera in the same terms
      r.setRenderTarget(buf); r.render(backStars.scene, ctx.camera(0.02, 2e5));
      if (clusterMat.uniforms.gain.value > 0) { r.setRenderTarget(buf); r.render(clusterStars.scene, ctx.camera(0.02, 2e5)); }
      if (shared.photo.value > 0) engine.pass(volume, buf);
      if (dist < 260) engine.pass(veils, buf);
      r.setRenderTarget(buf); r.render(frontStars.scene, ctx.camera(0.02, 2e5));
      if (glowMat.uniforms.k.value > 0) { r.setRenderTarget(buf); r.render(glow.scene, ctx.camera(0.02, 2e5)); }
      r.setClearColor(0, 1);
    },
    render(ctx) {
      if (fade > 0) { develop.uniforms.fade.value = fade; engine.pass(develop, ctx.target); }
      for (const [name, [p, radius]] of Object.entries(POINTS)) { const at = ctx.rel('m16', toWorld(...p)); ctx.label(name, at, radius * LY); }
    },
    dispose() {
      for (const t of [colH, colW, bgH, bgW, maskTex, geoTex, noiseTex, curveInv]) t.dispose();
      for (const m of [sky, volume, veils, develop, starMat, clusterMat, glowMat]) m.dispose();
      for (const s of [backStars, frontStars, clusterStars, glow]) s.g.dispose(); buf.dispose();
    },
  };
}
