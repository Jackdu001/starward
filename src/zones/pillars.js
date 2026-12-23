// The Pillars of Creation, and the Eagle Nebula around them. Unit: one light year, axes as in src/stops/pillars.js.
// Draws into its own buffer: sky behind, far stars, the pillars (ray-marched), near stars, veils; then "develops" it
// into the shared picture. Pieces come from tools/prepare-pillars.mjs.
import * as THREE from 'three';
import { LY, DEG, rng, clamp, smooth, mul, dot, norm, cross, rotate, logCurve } from '../core/math.js';
import { ANCHORS, EQ_NORTH, equatorial } from '../core/space.js';
import { state, rel as pathRel } from '../core/path.js';
import { SHUTTER } from '../core/look.js';
import { FRAME, toWorld } from '../stops/pillars.js';
import { SCREEN_VERT, SKY_FRAG, BAND_FRAG, SOLID_FRAG, FIELD_VERT, FIELD_FRAG, VOLUME_FRAG, VEIL_FRAG, STAR_VERT, STAR_FRAG, DEVELOP_FRAG, PINK_VERT, PINK_FRAG, GLOW_VERT, GLOW_FRAG } from './pillars-shaders.js';

const DIR = '/assets/large/pillars/';
const ref = (u, v, z) => [(u - 767) / 220, (800 - v) / 220, z];
// What the callouts point at (photo px and depth in light years).
const POINTS = { pillars: [ref(905, 440, 0.75), 0], starlight: [ref(666, 241, -0.62), 0], nursery: [ref(890, 491, 0.82), 0], webb: [ref(474, 318, -0.62), 0] };

async function texture(renderer, file, srgb = true) {
  const t = await new THREE.TextureLoader().loadAsync(DIR + file);
  Object.assign(t, { flipY: false, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
  renderer.initTexture(t); return t;
}

export async function create(engine) {
  const r = engine.renderer;
  const depth = async file => {                        // width, height, then per pixel: middle depth, half thickness, density, distance inside the outline
    const a = new Float32Array(await (await fetch(DIR + file)).arrayBuffer()), w = a[0], h = a[1], data = a.subarray(2), tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
    return { w, h, data, tex: Object.assign(tex, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true }) };
  };
  const [colH, colW, bgH, bgW, maskTex, gndH, gndW, gndMask, geo, gnd, stars] = await Promise.all([
    texture(r, 'hubble.jpg'), texture(r, 'webb.jpg'), texture(r, 'bg_hubble.jpg'), texture(r, 'bg_webb.jpg'), texture(r, 'mask.png', false),
    texture(r, 'ground_hubble.jpg'), texture(r, 'ground_webb.jpg'), texture(r, 'ground_mask.png', false), depth('geo.bin'), depth('ground_geo.bin'), fetch(DIR + 'stars.json').then(x => x.json())]);
  const geoData = geo.data, geoTex = geo.tex;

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
  const sky = full(SKY_FRAG, { bgH: u(bgH), bgW: u(bgW), face: u(0), backdrop: u(1), enclose: u(0), thinOut: u(0), foot: u(0), rose: u(0), infra: u(0), camDirF: u(new THREE.Vector3()), camRightF: u(new THREE.Vector3()), camUpF: u(new THREE.Vector3()) });
  const volume = full(VOLUME_FRAG, { colH: u(colH), colW: u(colW), maskTex: u(maskTex), geoTex: u(geoTex), gndH: u(gndH), gndW: u(gndW), gndMask: u(gndMask), gndGeo: u(gnd.tex), solidW: u(null), solidG: u(null), away: u(0), solid: u(1), flatK: u(0), pix: u(0.001), jit: u(0), dusk: u(0) }, premult);
  // Webb's dense gas on its own, see solidAt in the shaders
  const solids = [colW, gndW].map(t => { const rt = new THREE.WebGLRenderTarget(t.image.width >> (t === colW ? 1 : 0), t.image.height >> (t === colW ? 1 : 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); const m = new THREE.ShaderMaterial({ vertexShader: SCREEN_VERT, fragmentShader: SOLID_FRAG, uniforms: { src: u(t) }, depthTest: false, depthWrite: false, toneMapped: false }); engine.pass(m, rt); m.dispose(); return rt; });
  volume.uniforms.solidW.value = solids[0].texture; volume.uniforms.solidG.value = solids[1].texture;
  const veils = full(VEIL_FRAG, { banks: u(0) }, premult);
  const develop = new THREE.ShaderMaterial({ vertexShader: SCREEN_VERT, fragmentShader: DEVELOP_FRAG, uniforms: { src: u(null), curveInv: u(curveInv), fade: u(1) }, depthTest: false, depthWrite: false, ...premult });

  // ---------- stars ----------
  // Positions are laid out so that from the reveal point (10.5 ly out) every star sits where the photo has it.
  const mAt = (x, y) => { const i = Math.round(x / 1534 * geo.w), j = Math.round(y / 1920 * geo.h); if (i < 0 || j < 0 || i >= geo.w || j >= geo.h) return null; const k = (j * geo.w + i) * 4; return geoData[k + 3] > -0.03 ? [geoData[k], geoData[k + 1]] : null; };
  const gAt = (x, y) => { const i = Math.round((x + 1500) / 4), j = Math.round((y - 1200) / 4); if (y < 1500 || i < 0 || j < 0 || i >= gnd.w || j >= gnd.h) return null; const k = (j * gnd.w + i) * 4; return gnd.data[k + 3] > 0 ? [gnd.data[k], gnd.data[k + 1]] : null; };
  const S = rng(91), back = [], front = [];
  const push = (list, p, c, info) => list.push([p, c, info]);
  const webbF = stars.filter(s => s[7] === 1 && !s[6]).map(s => s[5]).sort((a, b) => a - b), mostly = webbF[webbF.length * 0.8 | 0] ?? 0, K = rng(4471), CELL = 110, held = new Map();
  const cell = (x, y) => Math.floor(x / CELL) * 1000 + Math.floor(y / CELL), few = (() => { const n = new Map(); for (const s of stars) if (s[7] === 1 && !s[6]) n.set(cell(s[0], s[1]), (n.get(cell(s[0], s[1])) ?? 0) + 1); const v = [...n.values()].sort((a, b) => a - b); return (v[v.length * 0.5 | 0] ?? 0) * 0.42; })();
  for (const [x, y, cr, cg, cb, f, spike, set] of stars) {
    if (set === 1 && !spike && f < mostly && K() < 0.6) continue;           // half the faint ones are enough
    if (set === 1 && !spike) { const c = cell(x + 30 * Math.sin(y * 0.031), y + 30 * Math.sin(x * 0.027)), n = held.get(c) ?? 0; if (n >= few * (0.75 + 0.5 * K())) continue; held.set(c, n + 1); }
    const over = y > 1560 ? gAt(x, y) : mAt(x, y), a = S(), b = S(), big = spike > 0;
    let z = over ? (a < (set ? 0.55 : 0.0) ? over[0] - over[1] - 0.15 - b * 2.2 : over[0] + over[1] + 0.12 + b * 0.7) : big ? -1.8 + b * 2.6 : a < 0.82 ? -3.6 + b * 3.4 : -0.2 + b * 2.8;
    const k = (10.5 - z) / 10.5, p = [(x - 767) / 220 * k, (800 - y) / 220 * k, z];
    // Webb's upper left corner is crowded with bright yellow stars that would read as a clump beside the pillars: calmer there
    const calm = set === 1 && !spike ? Math.max(clamp((230 - x) / 160), 1.3 * clamp((x - 1450) / 300) * clamp((y - 850) / 300)) : 0, white = Math.max(cr, cg, cb), lin = [cr, cg, cb].map(v => (v + (white - v) * 0.55 * calm) ** 2.2);
    push(z < (over ? over[0] : 0.2) ? back : front, p, lin, [Math.hypot(x - 929.5, y - 430.3) < 5 ? 0 : f * (1 - 0.5 * calm), spike, set, S()]);      // one star right in front of the newborn star's pillar head would steal its scene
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
      if (gAt(x, y)) continue; push(back, [(x - 767) / 220 * q, (800 - y) / 220 * q, z], [s[2], s[3], s[4]].map(v => v ** 2.2), [s[5], 0, 1, S()]);
    }
  }
  // The young cluster that lights the nebula, and stars scattered through it, seen on the way in.
  const cluster = [];
  // A few bright ones and ever more faint ones, crowded in two uneven knots and thinning outward without an edge.
  for (let i = 0; i < 1300; i++) {
    const second = S() < 0.3, reach = Math.min(60, (second ? 4.2 : 5.6) / Math.sqrt((S() * 0.985 + 0.015) ** (-2 / 3) - 1 + 1e-6)), z = 2 * S() - 1, a = 2 * Math.PI * S(), h = Math.sqrt(1 - z * z), f = Math.min(9, 0.04 * (S() + 1e-5) ** -0.80);
    push(cluster, [reach * h * Math.cos(a) + (second ? 1.5 : -5), reach * h * Math.sin(a) * 0.8 + (second ? 12.5 : 8.5), reach * z - 8], f > 0.8 || S() < 0.4 ? [0.66, 0.79, 1] : [1, 0.84, 0.66], [f, 0, 3, S()]);
  }
  // ---------- the Milky Way behind, for the way out ----------
  // The part of the sky zone's map that lies round the Eagle Nebula (a quarter of it is enough), with its smaller copies.
  const skyBuf = await (await fetch('/assets/large/sky/sky.bin')).arrayBuffer(), skyMips = [];
  for (let W = 8192, H = 4096, at = 0, w = 4096, h = 3072; ; W = Math.max(1, W >> 1), H = Math.max(1, H >> 1), w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) {
    const all = new Uint32Array(skyBuf, at, W * H), data = new Uint32Array(w * h), x0 = Math.min(W - w, W >> 1), y0 = Math.min(H - h, H >> 2);
    for (let y = 0; y < h; y++) data.set(all.subarray((y0 + y) * W + x0, (y0 + y) * W + x0 + w), y * w);
    skyMips.push({ data, width: w, height: h }); at += W * H * 4; if (w === 1 && h === 1) break;
  }
  const skyTex = new THREE.DataTexture(skyMips[0].data, 4096, 3072, THREE.RGBFormat, THREE.UnsignedInt5999Type);
  Object.assign(skyTex, { mipmaps: skyMips, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true }); r.initTexture(skyTex);
  const E = [equatorial(0, 0), equatorial(90, 0), EQ_NORTH], toSky = new THREE.Matrix3().set(...E.flatMap(e => FRAME.map(a => dot(a, e))));
  const SHELL = 13000, away = mul([ANCHORS.m16[0] - ANCHORS.sun[0], ANCHORS.m16[1] - ANCHORS.sun[1], ANCHORS.m16[2] - ANCHORS.sun[2]], 1 / LY / SHELL), shift = FRAME.map(a => dot(a, away));
  const band = full(BAND_FRAG, { sky: u(skyTex), toSky: u(toSky), shift: u(new THREE.Vector3(...shift)), cover: u(0), level: u(0), lod: u(0) }, premult);
  /** How bright the map is in a direction (frame axes): the stars crowd where its star clouds are and thin out in its dust lanes. */
  const glowAt = d => {
    const md = dot(shift, d), k = Math.sqrt(md * md + 1 - dot(shift, shift)) - md, v = norm(shift.map((s, i) => s + d[i] * k)), q = E.map(e => FRAME.reduce((s, a, i) => s + dot(a, e) * v[i], 0));
    const m = skyMips[4], x = (((0.5 - Math.atan2(q[1], q[0]) / 2 / Math.PI) % 1 + 1) % 1) * 2 - 1, y = (Math.acos(clamp(q[2], -1, 1)) / Math.PI - 0.25) / 0.75; if (x < 0 || y < 0 || y > 1) return 0;
    const c = m.data[Math.min(m.height - 1, y * m.height | 0) * m.width + Math.min(m.width - 1, x * m.width | 0)], e = 2 ** ((c >>> 27) - 24); return (0.25 * (c & 511) + 0.65 * (c >>> 9 & 511) + 0.1 * (c >>> 18 & 511)) * e;
  };
  const field = [], grid = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = x - i, b = y - j, c = z - k, at = (l, m, n) => noise[((k + n & 63) * 64 + (j + m & 63)) * 64 + (i + l & 63)] / 255; let v = 0; for (let q = 0; q < 8; q++) v += at(q & 1, q >> 1 & 1, q >> 2) * (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? c : 1 - c); return v; };
  { const F = rng(6611), hues = [[1, 0.62, 0.36], [1, 0.75, 0.52], [1, 0.88, 0.74], [1, 0.97, 0.93], [0.86, 0.91, 1], [0.68, 0.79, 1]];
    for (let i = 0; i < 420000; i++) {
      const s = 45 * (16000 / 45) ** F(), z = -s * (0.25 + 0.75 * F()), wide = (s - z) * 0.75, x = (2 * F() - 1) * wide, y = (2 * F() - 1) * wide * 0.66, way = norm([x, y, z]), g = glowAt(way);
      const knots = grid(...way.map(v => v * 9 + 20)) * 0.6 + grid(...way.map(v => v * 23 + 7)) * 0.4;                    // real star fields are uneven at every size
      if (F() > (0.30 + 0.70 * smooth(0.004, 0.05, g)) * (0.22 + 1.1 * smooth(0.36, 0.66, knots))) continue;
      field.push([[x, y, z], hues[F() * 6 | 0], [Math.min(45, 0.12 * (F() + 1e-6) ** -0.76), s, F()]]);
    } }
  const starU = { webb: shared.webb, camPos: shared.camPos, gain: u(1), scale: u(engine.height / 1080), res: u(new THREE.Vector2(engine.width, engine.height)), weightH: u(1), weightW: u(0), title: u(0), thin: u(0), mvPrev: u(new THREE.Matrix4()) };
  const starMat = new THREE.ShaderMaterial({ vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, uniforms: starU, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false });
  const basis = new THREE.Matrix4().set(FRAME[0][0], FRAME[1][0], FRAME[2][0], 0, FRAME[0][1], FRAME[1][1], FRAME[2][1], 0, FRAME[0][2], FRAME[1][2], FRAME[2][2], 0, 0, 0, 0, 1);
  const starScene = list => {
    const g = new THREE.BufferGeometry(), attr = (i, n) => new THREE.Float32BufferAttribute(list.flatMap(s => s[i]), n), many = list[0][2].length;
    g.setAttribute('position', attr(0, 3)); g.setAttribute('col', attr(1, 3)); g.setAttribute('info', attr(2, many));
    const pts = new THREE.Points(g, starMat); pts.frustumCulled = false; pts.matrixAutoUpdate = false;
    const scene = new THREE.Scene(); scene.add(pts); return { scene, pts, g };
  };
  const backStars = starScene(back), frontStars = starScene(front);
  const fieldMat = new THREE.ShaderMaterial({ vertexShader: FIELD_VERT, fragmentShader: FIELD_FRAG, uniforms: { gain: u(0), dist: u(1), f: u(1), S: u(engine.height / 1080), res: starU.res, mvPrev: starU.mvPrev }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false });
  const some = field.length * 0.55 | 0, fieldBehind = starScene(field.slice(0, some)), fieldBefore = starScene(field.slice(some)); fieldBehind.pts.material = fieldBefore.pts.material = fieldMat;
  const clusterMat = starMat.clone(); Object.assign(clusterMat.uniforms, { ...starU, gain: u(0), thin: u(0) });
  const clusterStars = starScene(cluster); clusterStars.pts.material = clusterMat;
  const glowMat = new THREE.ShaderMaterial({ vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, uniforms: { size: u(10), k: u(0) }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false });
  const glow = starScene([[[0, 0, 0], [1, 1, 1], [0, 0, 0, 0]]]); glow.pts.material = glowMat;

  const pinkMat = new THREE.ShaderMaterial({ vertexShader: PINK_VERT, fragmentShader: PINK_FRAG, uniforms: { noiseTex: shared.noiseTex, radius: u(1), k: u(0), fine: u(1) }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false });
  const pinkMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pinkMat), pinkScene = new THREE.Scene(); pinkMesh.frustumCulled = false; pinkMesh.matrixAutoUpdate = false; pinkScene.add(pinkMesh);

  const buf = new THREE.WebGLRenderTarget(engine.width, engine.height, { type: THREE.HalfFloatType, depthBuffer: false });
  develop.uniforms.src.value = buf.texture;
  const rot = new THREE.Matrix4(), m3 = new THREE.Matrix3(), inverseBasis = basis.clone().transpose();
  let fade = 0;

  // ---------- where the picture is taken from ----------
  // Arriving, simply where the camera is. Leaving, the road climbs out of the disk and would soon show the pillars from a side
  // no telescope has seen: the whole nebula then turns along with us, so that we never look at it from more than about 34 degrees
  // off the line from Earth. It starts to matter only when the pillars are about 200 pixels tall and shrinking.
  // Its size on screen is staged as well: the real climb races through 5,000 light years in two seconds, so the nebula would be gone
  // in half a second. The picture shrinks it evenly instead and joins the true size again as a small pink cloud (the counter stays true).
  const MOST = 16 * DEG, staged = logCurve([[79.4, 11], [80, 16.5], [80.6, 30], [81.2, 62], [81.7, 125], [82.2, 280], [82.7, 700], [83.2, 1800]]);
  /** Camera in frame light years, its distance, the turn that puts the nebula in place, and the vector to its middle (metres). */
  const view = s => {
    const toM16 = pathRel(s, 'm16'), real = Math.hypot(...toM16) / LY, dist = Math.exp(Math.log(real) + (Math.log(staged(s.t)) - Math.log(real)) * smooth(79.4, 80.2, s.t)), dir = norm(FRAME.map(a => -dot(toM16, a) / LY)), k = smooth(79.3, 80.3, s.t);
    if (k <= 0) return { cam: mul(dir, dist), dist, turn: null, toM16 };
    const off = Math.acos(clamp(dir[2], -1, 1)), angle = (off - MOST * Math.tanh(off / MOST)) * k, axis = norm(cross([0, 0, 1], dir));
    return { cam: mul(rotate(dir, axis, -angle), dist), dist, turn: angle > 1e-6 ? { axis, angle } : null, toM16 };
  };
  const turnM = new THREE.Matrix4(), turned = new THREE.Matrix4(), axisV = new THREE.Vector3(), quatV = new THREE.Quaternion(), prevM = new THREE.Matrix4();
  const place = (v, m) => { if (v.turn) turnM.makeRotationAxis(axisV.set(...v.turn.axis), v.turn.angle); else turnM.identity(); return m.multiplyMatrices(basis, turnM); };
  // The pink cloud it ends as: its radius on screen, in 1080p pixels, until its true size (140 light years) takes over.
  const cloudPx = logCurve([[82.0, 125], [82.5, 72], [83, 36], [83.5, 17], [84, 9.5], [84.6, 5], [85.2, 2.6]]);

  return {
    prerender(ctx) {
      const t = ctx.t;
      // where the picture is taken from, in this zone's own light years
      const now = view(ctx.state), { cam, dist, turn, toM16 } = now, leaving = t > 78, off = Math.acos(clamp(cam[2] / dist, -1, 1)) / DEG;
      shared.camPos.value.set(...cam);
      shared.webb.value = smooth(75.3, 79.0, t);
      fade = smooth(54, 55.6, t) * (leaving ? 1 - smooth(650, 2000, dist) : 1);
      // the photographed sky holds from close by only; the pillars themselves hold for as long as they can be made out
      shared.photo.value = 1 - smooth(30, 120, dist);
      volume.uniforms.solid.value = 1 - (leaving ? smooth(60, 150, dist) : smooth(70, 100, dist));       // on the way out they simply shrink, and are gone when they are too small to make out
      volume.uniforms.flatK.value = leaving ? 0 : smooth(50, 68, dist) * (1 - smooth(260, 520, dist));
      shared.nebula.value = 1;
      sky.uniforms.enclose.value = 1 - (leaving ? smooth(45, 210, dist) : smooth(25, 110, dist));
      sky.uniforms.thinOut.value = leaving ? smooth(90, 420, dist) : 1 - smooth(57.0, 58.6, t);
      sky.uniforms.foot.value = 2 * Math.tan(ctx.fov * DEG / 2) / engine.height * (dist + 7);
      sky.uniforms.rose.value = leaving ? 0.92 * smooth(62, 430, dist) : 0;
      sky.uniforms.infra.value = smooth(75.6, 78.4, t) * (1 - smooth(79.7, 80.9, t));
      volume.uniforms.dusk.value = leaving ? 0.5 * smooth(35, 110, dist) : 0; volume.uniforms.away.value = leaving ? smooth(11.5, 22, dist) : 0;
      // our own deep sky: black close in, then the Milky Way behind the nebula, until the galaxy zone's disk takes over
      const cover = leaving ? 1 - smooth(80.85, 82.25, t) : sky.uniforms.enclose.value, B = band.uniforms;
      B.cover.value = cover * smooth(54, 55.6, t); B.level.value = leaving ? smooth(10.6, 20, dist) * (1 + 0.8 * smooth(26, 60, dist) + 0.55 * smooth(38, 75, dist)) * Math.max(cover, 0.24 * (1 - smooth(82.1, 83.0, t))) : cover * smooth(15, 42, dist) * smooth(54, 55.6, t);       // its light lingers a little over the dim first view of the disk
      B.lod.value = Math.max(0, Math.log2(ctx.fov / engine.height / (360 / 8192)) - 0.2);
      const Q = fieldMat.uniforms; Q.gain.value = leaving ? smooth(10.6, 22, dist) * (3 + 1.3 * smooth(80, 80.35, t) * (1 - smooth(80.5, 81, t)) - 1.6 * smooth(34, 70, dist) + 0.55 * smooth(81.0, 81.3, t)) * (1 - smooth(81.05, 82.3, t)) : 1.3 * smooth(15, 30, dist) * (1 - smooth(45, 140, dist)); Q.dist.value = dist; Q.f.value = engine.height / 2 / Math.tan(ctx.fov * DEG / 2);
      const face = Math.max(smooth(20, 45, off), smooth(150, 700, dist));
      const c = ctx.camera(0.02, 2e5);
      shared.invProj.value.copy(c.projectionMatrixInverse);
      rot.makeRotationFromQuaternion(c.quaternion).premultiply(inverseBasis);
      // turn: takes the side we look from (dirV) to the direction the nebula really lies in
      place(now, turned); shared.viewToFrame.value.setFromMatrix4(rot.premultiply(turnM.transpose()));
      // where everything stood one blended moment ago, for the star streaks
      const before = state(Math.max(54, t - SHUTTER / 60 / ctx.count)), was = view(before);
      place(was, prevM).setPosition(...mul(was.toM16, was.dist / Math.hypot(...was.toM16))); prevM.premultiply(rot.makeRotationFromQuaternion(quatV.set(...before.q).conjugate())); starU.mvPrev.value.copy(prevM);
      const e = shared.viewToFrame.value.elements;
      sky.uniforms.camDirF.value.set(-e[6], -e[7], -e[8]); sky.uniforms.face.value = face;
      volume.uniforms.pix.value = 2 * Math.tan(ctx.fov * DEG / 2) / engine.height; volume.uniforms.jit.value = ((ctx.sub + 0.5) / ctx.count + ctx.frame * 0.618034) % 1;
      // far away the whole nebula is a small glowing patch: lift it so it reads against the stars
      for (const s of [backStars, frontStars, clusterStars, glow, fieldBehind, fieldBefore]) { s.pts.matrix.copy(turned).setPosition(...mul(toM16, dist / Math.hypot(...toM16))); s.pts.matrixWorldNeedsUpdate = true; }
      // the photos' stars wait until the pillars stand solid, and go again as they shrink
      starU.gain.value = leaving ? 1 - smooth(18, 64, dist) : 1 - smooth(22, 40, dist);
      starU.thin.value = smooth(79.9, 80.9, t);                              // the faint crowd goes first
      starU.title.value = smooth(75.6, 76.2, t) * (1 - smooth(79.0, 79.5, t));
      sky.uniforms.backdrop.value = leaving ? 1 - smooth(12, 40, dist) : 1;
      veils.uniforms.banks.value = leaving ? 0 : 1 - smooth(35, 130, dist);
      clusterMat.uniforms.gain.value = (leaving ? 0 : 1) * smooth(14, 45, dist) * (1 - smooth(420, 1100, dist)) * (1 - smooth(35, 55, off));
      glowMat.uniforms.size.value = 26 * engine.height / 1080; glowMat.uniforms.k.value = smooth(1200, 5000, dist);
      if (fade <= 0) return;
      r.setRenderTarget(buf); r.setClearColor(0, 0); r.clear();
      ctx.renderer.setRenderTarget(buf); engine.pass(sky, buf);
      // star positions are relative to the frame's origin, the shader needs the camera in the same terms
      r.setRenderTarget(buf); r.render(backStars.scene, ctx.camera(0.02, 2e5));
      if (clusterMat.uniforms.gain.value > 0) { r.setRenderTarget(buf); r.render(clusterStars.scene, ctx.camera(0.02, 2e5)); }
      if (volume.uniforms.solid.value + volume.uniforms.flatK.value > 0) engine.pass(volume, buf);
      if (dist < 260) engine.pass(veils, buf);
      r.setRenderTarget(buf); r.render(frontStars.scene, ctx.camera(0.02, 2e5));
      if (glowMat.uniforms.k.value > 0) { r.setRenderTarget(buf); r.render(glow.scene, ctx.camera(0.02, 2e5)); }
      r.setClearColor(0, 1);
    },
    render(ctx) {
      if (fade > 0) {
        if (band.uniforms.cover.value > 0 || band.uniforms.level.value > 0) engine.pass(band, ctx.target);
        if (fieldMat.uniforms.gain.value > 0) ctx.draw(fieldBehind.scene, 0.5, 2e5);
        develop.uniforms.fade.value = fade; engine.pass(develop, ctx.target);
        if (fieldMat.uniforms.gain.value > 0) ctx.draw(fieldBefore.scene, 0.5, 2e5);
      }
      const s = ctx.t > 80 ? pathRel(ctx.state, 'm16') : null, dist = s && Math.hypot(...s) / LY, k = s ? smooth(81.9, 82.7, ctx.t) * (1 - smooth(86.2, 87, ctx.t)) : 0;
      if (k > 0) {
        const per = engine.height / 2 / Math.tan(ctx.fov * DEG / 2) / dist, size = Math.max(140, cloudPx(ctx.t) * engine.height / 1080 / per), px = size * per, p = pinkMat.uniforms;
        p.radius.value = size * Math.max(1, 1.25 * engine.height / 1080 / px); p.k.value = k * 0.48 * Math.min(1, px / (1.25 * engine.height / 1080)) ** 2; p.fine.value = smooth(2, 6, px);
        pinkMesh.matrix.makeTranslation(...mul(s, 1 / LY)); pinkMesh.matrixWorldNeedsUpdate = true; ctx.draw(pinkScene, 1, 4e6);
      }
      for (const [name, [p, radius]] of Object.entries(POINTS)) { const at = ctx.rel('m16', toWorld(...p)); ctx.label(name, at, radius * LY); }
    },
    dispose() {
      for (const t of [colH, colW, bgH, bgW, maskTex, geoTex, gndH, gndW, gndMask, gnd.tex, noiseTex, curveInv, skyTex]) t.dispose();
      for (const m of [sky, volume, veils, develop, starMat, clusterMat, glowMat, pinkMat, band, fieldMat]) m.dispose(); pinkMesh.geometry.dispose();
      for (const s of [backStars, frontStars, clusterStars, glow, fieldBehind, fieldBefore]) s.g.dispose(); buf.dispose(); solids.forEach(s => s.dispose());
    },
  };
}
