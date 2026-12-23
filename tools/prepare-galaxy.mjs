// Turns NASA/JPL-Caltech/R. Hurt's Milky Way map (PIA10748) into what the galaxy zone loads.
//   node tools/prepare-galaxy.mjs            (add --show <folder> to write pictures of the layers, --stop to end after the first ones)
// map.bin:   5600 x 5600 x RGBA bytes: young arm light, dust, pink star-forming gas, fine star grain (square-root coded).
// base.bin:  1400 x 1400 x RGBA bytes: smooth old light, arm strength, bar and bulge share, spare (square-root coded).
// noise.bin: 256^3 x RGBA bytes, tiling: soft clouds, ridged threads, billows, fine clouds.
// stars.bin: per star float32 x, y, z (light years from the galaxy's centre, galactic axes) + bytes r, g, b, brightness.
// neb.bin:   per nebula float32 x, y, z, radius, seed, strength.
// The map says where the arms, the bar, the pink gas and the dust lanes are (a lane is where the painting turns redder and dimmer than its
// surroundings). The finest threads and feathers are added here, because the painting only hints at them.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'assets/large/galaxy');
const SHOW = process.argv.includes('--show') ? process.argv[process.argv.indexOf('--show') + 1] : null, ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
const want = k => !ONLY || ONLY.includes(k);
fs.mkdirSync(OUT, { recursive: true });
const N = 5600, M = 1400;
// The map: the galaxy's centre is at pixel 2800,2800 of 5600, the Sun 26,000 ly straight below it (1120 px).
const TEXEL = 26000 / 1120, HALF = N / 2 * TEXEL, T4 = TEXEL * 4, T2 = TEXEL * 2, CB = Math.cos(-52 * Math.PI / 180), SB = Math.sin(-52 * Math.PI / 180);      // CB, SB: the bar's direction
const c01 = x => x < 0 ? 0 : x > 1 ? 1 : x, ss = (a, b, x) => { const s = c01((x - a) / (b - a)); return s * s * (3 - 2 * s); }, mix = (a, b, s) => a + (b - a) * s;
let seed = 20261222;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clock = Date.now(), say = s => console.log(((Date.now() - clock) / 1000).toFixed(1).padStart(6) + ' s', s);

// ---------- a tiling block of noise ----------
if (want('noise')) {
  const K = 256, hash = (x, y, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(s, 1442695040); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return h >>> 0; };
  const G3 = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]].map(v => v.map(x => x * Math.SQRT1_2 * 1.4));
  /** Tiling gradient noise with `cells` cells a side, added into out through f. */
  const perlin = (cells, s, f) => {
    const g = new Float32Array(cells ** 3 * 3); let q = 0; for (let z = 0; z < cells; z++) for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) { const v = G3[hash(x, y, z, s) % 12]; g[q++] = v[0]; g[q++] = v[1]; g[q++] = v[2]; }
    const i0 = new Int32Array(K), i1 = new Int32Array(K), fr = new Float32Array(K), w = new Float32Array(K);
    for (let i = 0; i < K; i++) { const v = (i + 0.5) / K * cells, a = Math.floor(v), d = v - a; i0[i] = a; i1[i] = (a + 1) % cells; fr[i] = d; w[i] = d * d * d * (d * (d * 6 - 15) + 10); }
    let o = 0;
    for (let z = 0; z < K; z++) for (let y = 0; y < K; y++) {
      const a = (i0[z] * cells + i0[y]) * cells, b = (i0[z] * cells + i1[y]) * cells, c = (i1[z] * cells + i0[y]) * cells, e = (i1[z] * cells + i1[y]) * cells, fy = fr[y], fz = fr[z], wy = w[y], wz = w[z];
      for (let x = 0; x < K; x++) {
        const l = i0[x], h = i1[x], fx = fr[x], wx = w[x], d = (k, dx, dy, dz) => { k *= 3; return g[k] * dx + g[k + 1] * dy + g[k + 2] * dz; };
        const p0 = d(a + l, fx, fy, fz), p1 = d(a + h, fx - 1, fy, fz), q0 = d(b + l, fx, fy - 1, fz), q1 = d(b + h, fx - 1, fy - 1, fz), r0 = d(c + l, fx, fy, fz - 1), r1 = d(c + h, fx - 1, fy, fz - 1), t0 = d(e + l, fx, fy - 1, fz - 1), t1 = d(e + h, fx - 1, fy - 1, fz - 1);
        const p = p0 + (p1 - p0) * wx, qq = q0 + (q1 - q0) * wx, r = r0 + (r1 - r0) * wx, t = t0 + (t1 - t0) * wx, m = p + (qq - p) * wy, n = r + (t - r) * wy;
        f(o++, m + (n - m) * wz);
      }
    }
  };
  const worley = (cells, s, f) => {
    const p = new Float32Array(cells ** 3 * 3); let q = 0; for (let z = 0; z < cells; z++) for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) { p[q++] = (hash(x, y, z, s) % 4096) / 4096; p[q++] = (hash(x, y, z, s + 7) % 4096) / 4096; p[q++] = (hash(x, y, z, s + 13) % 4096) / 4096; }
    let o = 0; const wrap = i => (i + cells) % cells;
    for (let z = 0; z < K; z++) { const vz = (z + 0.5) / K * cells, cz = Math.floor(vz);
      for (let y = 0; y < K; y++) { const vy = (y + 0.5) / K * cells, cy = Math.floor(vy);
        for (let x = 0; x < K; x++) { const vx = (x + 0.5) / K * cells, cx = Math.floor(vx); let best = 9;
          for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const c = ((wrap(cz + k) * cells + wrap(cy + j)) * cells + wrap(cx + i)) * 3, dx = cx + i + p[c] - vx, dy = cy + j + p[c + 1] - vy, dz = cz + k + p[c + 2] - vz, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; }
          f(o++, Math.sqrt(best)); } } }
  };
  const V = K ** 3, out = Buffer.alloc(V * 4);
  const put = (ch, a, mean, spread) => { let m = 0, s = 0; for (const v of a) m += v; m /= V; for (const v of a) s += (v - m) ** 2; s = Math.sqrt(s / V); for (let i = 0; i < V; i++) out[i * 4 + ch] = Math.max(0, Math.min(255, Math.round((mean + (a[i] - m) / s * spread) * 255))); };
  { const a = new Float32Array(V); [4, 8, 16, 32, 64].forEach((c, k) => perlin(c, 11 + k, (i, v) => { a[i] += v * 0.55 ** k; })); put(0, a, 0.5, 0.18); say('noise: clouds'); }
  { const a = new Float32Array(V), w = new Float32Array(V).fill(1); [4, 8, 16, 32, 64].forEach((c, k) => perlin(c, 31 + k, (i, v) => { let r = 1 - Math.min(1, Math.abs(v) * 2.6); r *= r; a[i] += r * w[i] * 0.6 ** k; w[i] = c01(r * 1.7); })); put(1, a, 0.42, 0.2); say('noise: threads'); }
  { const a = new Float32Array(V); [8, 16, 32].forEach((c, k) => worley(c, 51 + k * 20, (i, v) => { a[i] -= v * 0.5 ** k; })); put(2, a, 0.5, 0.18); say('noise: billows'); }
  { const a = new Float32Array(V); [16, 32, 64, 128].forEach((c, k) => perlin(c, 91 + k, (i, v) => { a[i] += v * 0.62 ** k; })); put(3, a, 0.5, 0.18); say('noise: fine'); }
  fs.writeFileSync(path.join(OUT, 'noise.bin'), out);
}
if (!want('map') && !want('stars')) process.exit(0);

// ---------- read the painting ----------
const tmp = path.join(os.tmpdir(), `starward-gal-${process.pid}.raw`);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(ROOT, 'assets/raw/galaxy/PIA10748.jpg'), '-vf', `scale=${N}:${N}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', tmp]);
const raw = fs.readFileSync(tmp); fs.rmSync(tmp);
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

/** Gaussian-like blur of an n x n field: three box passes each way. */
function blur(src, sigma, n) {
  const r = Math.max(1, Math.round(sigma)); let a = Float32Array.from(src), b = new Float32Array(n * n);
  const pass = (from, to, step, line) => {
    for (let l = 0; l < n; l++) {
      const o = l * line; let s = 0;
      for (let k = -r; k <= r; k++) s += from[o + Math.min(n - 1, Math.max(0, k)) * step];
      for (let x = 0; x < n; x++) { to[o + x * step] = s / (2 * r + 1); s += from[o + Math.min(n - 1, x + r + 1) * step] - from[o + Math.max(0, x - r) * step]; }
    }
  };
  for (let k = 0; k < 3; k++) { pass(a, b, 1, n); pass(b, a, n, 1); }
  return a;
}
const at2 = (f, n, x, y) => { x = Math.min(n - 1.001, Math.max(0, x)); y = Math.min(n - 1.001, Math.max(0, y)); const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * n + i; return (f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + n] * (1 - u) + f[k + n + 1] * u) * v; };

// quarter-size copies, in linear light
const r4 = new Float32Array(M * M), g4 = new Float32Array(M * M), b4 = new Float32Array(M * M);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 3, o = (y >> 2) * M + (x >> 2); r4[o] += LIN[raw[i]] / 16; g4[o] += LIN[raw[i + 1]] / 16; b4[o] += LIN[raw[i + 2]] / 16; }
const l4 = r4.map((v, i) => 0.25 * v + 0.6 * g4[i] + 0.15 * b4[i]);
// the smooth disk under the arms: a blurred lower envelope
const rs = blur(r4, 1, M), gs = blur(g4, 1, M), bs = blur(b4, 1, M);
const wide = blur(l4, 9, M); let low = l4.map((v, i) => Math.min(v, wide[i])); low = blur(low, 9, M); low = blur(low.map((v, i) => Math.min(v, low[i], wide[i])), 7, M);
// how yellow: the bar and the bulge
const yellow = blur(r4.map((v, i) => c01((v - b4[i] * 1.02) * 6)), 5, M);
// arms: brighter than the surroundings, evened out along the spiral
const near = blur(l4, 4, M), far = blur(l4, 24, M), PITCH = 0.25;
let arm = near.map((v, i) => c01((v / (far[i] + 0.006) - 1.0) * 1.9) * (1 - ss(0.25, 0.6, yellow[i])));
{
  const src = arm, out = new Float32Array(M * M);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const X = (M / 2 - y - 0.5) * T4, Y = (M / 2 - x - 0.5) * T4, r = Math.hypot(X, Y), th = Math.atan2(Y, X); let s = 0, w = 0;
    for (let k = -8; k <= 8; k++) { const d = k * Math.min(260, r * 0.03) / Math.max(r, 500), rr = r * Math.exp(PITCH * d), a = th + d, g = Math.exp(-k * k / 30); s += g * at2(src, M, M / 2 - rr * Math.sin(a) / T4 - 0.5, M / 2 - rr * Math.cos(a) / T4 - 0.5); w += g; }
    out[y * M + x] = s / w;
  }
  arm = out;
}
say('arms');
// ---------- what the painting shows of dust and pink gas, at half size ----------
// Dust is redder and bluer-poor than the disk just round it, whatever colour that disk has: so the thin lanes in the yellow
// bar count, and the soft change from the yellow bar to the blue disk does not. Stars and pink gas are left out and filled in from beside.
const H2 = N / 2, V2 = H2 * H2, field = () => new Float32Array(V2);
const r2 = field(), g2 = field(), b2 = field();
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 3, o = (y >> 1) * H2 + (x >> 1); r2[o] += LIN[raw[i]] / 4; g2[o] += LIN[raw[i + 1]] / 4; b2[o] += LIN[raw[i + 2]] / 4; }
const lum2 = r2.map((v, i) => 0.25 * v + 0.6 * g2[i] + 0.15 * b2[i]);
const painted = field(), gas = field();                       // optical depth of the painted lanes, light of the pink gas
{
  const about = blur(lum2, 6, H2), starry = lum2.map((v, i) => ss(1.10, 1.40, (v + 0.004) / (about[i] + 0.004)));
  const pinkish = r2.map((v, i) => ss(1.55, 2.5, v / (g2[i] + 0.004)) * ss(0.10, 0.22, v)), nearPink = blur(pinkish, 3, H2);
  const keep = starry.map((v, i) => (1 - v) * (1 - c01(nearPink[i] * 2.5)) + 1e-4);
  const filled = (f, w, s) => { const a = blur(f.map((v, i) => v * w[i]), s, H2), b = blur(w, s, H2); return a.map((v, i) => v / b[i]); };
  const small = [r2, b2].map(f => { const a = filled(f, keep, 1), b = filled(f, keep, 6), c = blur(keep, 1, H2); return a.map((v, i) => mix(b[i], v, ss(0.05, 0.3, c[i]))); });
  const E = 0.006, redder = field(), bluer = field(); let w = keep;
  for (let pass = 0; pass < 2; pass++) {                       // the second time without the lanes themselves
    const R = filled(r2, w, 26), B = filled(b2, w, 26);
    for (let i = 0; i < V2; i++) { redder[i] = Math.log((small[0][i] + E) / (small[1][i] + E)) - Math.log((R[i] + E) / (B[i] + E)); bluer[i] = Math.log((B[i] + E) / (small[1][i] + E)); }
    const yel = i => 1 + 1.0 * c01((R[i] - B[i] * 1.1) * 5);
    for (let i = 0; i < V2; i++) painted[i] = Math.max(0, Math.min(1.5, Math.min((redder[i] - 0.10) * yel(i) / 0.85, (bluer[i] + 0.06) / 0.62)));
    w = keep.map((v, i) => v * (1 - 0.95 * ss(0.10, 0.45, painted[i])) + 1e-5);
  }
  { const by = blur(pinkish, 5, H2).map(v => c01(v * 5)), side = filled(painted, by.map(v => 1 - v + 1e-4), 7); for (let i = 0; i < V2; i++) painted[i] = mix(painted[i], side[i], by[i]); }      // under a pink knot: whatever the lane beside it does
  // pink gas: bright pale hearts that fade softly outward
  const lit = filled(lum2, keep, 20), v0 = lum2.map((v, i) => Math.max(c01(pinkish[i]), c01(nearPink[i] * 1.5 - 0.25)) * Math.max(0, v - 0.55 * lit[i]) * 1.5);
  const v1 = blur(v0, 1, H2), v3 = blur(v0, 3, H2), v9 = blur(v0, 8, H2); for (let i = 0; i < V2; i++) gas[i] = 0.55 * v1[i] + 0.70 * v3[i] + 0.75 * v9[i];
}
say('painted dust and gas');
const quarter = f => { const o = new Float32Array(M * M); for (let y = 0; y < H2; y++) for (let x = 0; x < H2; x++) o[(y >> 1) * M + (x >> 1)] += f[y * H2 + x] / 4; return o; };
const barWide = blur(yellow, 17, M), lane4 = quarter(painted), round = blur(lane4, 16, M);                // round: the neighbourhood of the lanes, where feathers grow
let evened = new Float32Array(M * M);                                       // the lanes drawn out along the arms, to carry on faintly where the painting has a gap
{
  const src = blur(lane4, 1, M);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const X = (M / 2 - y - 0.5) * T4, Y = (M / 2 - x - 0.5) * T4, r = Math.hypot(X, Y), th = Math.atan2(Y, X), on = ss(5500, 9000, r); if (on <= 0 || r > 56000) continue; let s = 0, w = 0;
    for (let k = -12; k <= 12; k++) { const d = k * 120 / r, rr = r * Math.exp(0.21 * d), a = th + d, g = Math.exp(-k * k / 50); s += g * at2(src, M, M / 2 - rr * Math.sin(a) / T4 - 0.5, M / 2 - rr * Math.cos(a) / T4 - 0.5); w += g; }
    evened[y * M + x] = on * s / w;
  }
}
if (SHOW) { fs.mkdirSync(SHOW, { recursive: true }); }
const show = (name, f, n, k = 1) => { if (!SHOW) return; const g = Buffer.alloc(n * n); for (let i = 0; i < n * n; i++) g[i] = c01(f[i] * k) * 255; execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${n}x${n}`, '-i', '-', '-vf', n > 1400 ? 'copy' : 'scale=1400:1400', path.join(SHOW, name + '.png')], { input: g, maxBuffer: 1 << 28 }); };
show('low', low, M, 2.5); show('arm', arm, M); show('painted', painted, H2); show('gas', gas, H2); show('evened', evened, M, 2); show('round', round, M, 3); show('yellow', yellow, M);
if (process.argv.includes('--stop')) process.exit(0);

// ---------- flat noise on the disk ----------
const P2 = new Float32Array(512); for (let i = 0; i < 256; i++) { const a = rnd() * 2 * Math.PI; P2[2 * i] = Math.cos(a) * 1.45; P2[2 * i + 1] = Math.sin(a) * 1.45; }
const PERM = new Uint8Array(65536); for (let i = 0; i < 65536; i++) PERM[i] = Math.floor(rnd() * 256);
/** Gradient noise, about -1..1. wx, wy: how many cells until it repeats (up to 256). */
function n2(x, y, s, wx = 256, wy = 256) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, X0 = ((xi % wx) + wx) % wx, X1 = (X0 + 1) % wx, Y0 = ((yi % wy) + wy) % wy, Y1 = (Y0 + 1) % wy;
  const h = (a, b) => PERM[((a + s * 37) & 255) << 8 | ((b + s * 91) & 255)] * 2, a = h(X0, Y0), b = h(X1, Y0), c = h(X0, Y1), d = h(X1, Y1), p = u * u * u * (u * (u * 6 - 15) + 10), q = v * v * v * (v * (v * 6 - 15) + 10);
  const m = P2[a] * u + P2[a + 1] * v, n = P2[b] * (u - 1) + P2[b + 1] * v, e = P2[c] * u + P2[c + 1] * (v - 1), f = P2[d] * (u - 1) + P2[d + 1] * (v - 1), g = m + (n - m) * p, k = e + (f - e) * p; return g + (k - g) * q;
}
const TAU = 2 * Math.PI;
/** Threads (0..1, 1 on the crest) in coordinates that follow a spiral of the given pitch; k cells round the galaxy. */
function threads(lr, th, pitch, across, along, s, wx, wy, oct) {
  let sum = 0, amp = 1, tot = 0, w = 1, u = (th - lr / pitch) / TAU, v = th / TAU, a = across, b = along;
  for (let o = 0; o < oct; o++) { let r = 1 - Math.min(1, Math.abs(n2(u * a + wx, v * b + wy, s + o * 5, a, b)) * 2.3); r *= r; sum += r * w * amp; tot += amp; w = c01(r * 1.6); amp *= 0.62; a = Math.min(256, a * 2); b = Math.min(256, b * 2); }
  return sum / tot;
}

/** Clouds (about 0..1) stretched along the spiral. */
function drift(lr, th, pitch, across, along, s, oct) {
  let sum = 0, amp = 1, tot = 0, a = across, b = along; const u = (th - lr / pitch) / TAU, v = th / TAU;
  for (let o = 0; o < oct; o++) { sum += n2(u * a, v * b, s + o * 5, a, b) * amp; tot += amp; amp *= 0.6; a = Math.min(256, a * 2); b = Math.min(256, b * 2); }
  return 0.5 + 0.85 * sum / tot;
}

/** Soft tangled wisps (about 0..1), the same in every direction: folds of a folded field, with no hard crest. */
function wisps(X, Y, L = 560, s = 0) {
  const a = n2(X / 1100, Y / 1100, 61) * 260, b = n2(X / 1100, Y / 1100, 62) * 260; let sum = 0, amp = 1, tot = 0, px = X + a, py = Y + b;
  for (let o = 0; o < 4; o++) { const v = n2(px / L, py / L, 63 + o + s), w = Math.sqrt(v * v + 0.006); sum += Math.max(0, 1 - w * 1.9) * amp; tot += amp; amp *= 0.66; px += n2(py / L, px / L, 71 + o) * L * 0.35; L *= 0.48; }
  return c01((sum / tot - 0.12) * 1.25);
}

// ---------- the fine map ----------
const mottled = low.slice();                        // the old light, a little uneven in long soft patches, as every real disk is
for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
  const X = (M / 2 - y - 0.5) * T4, Y = (M / 2 - x - 0.5) * T4, r = Math.hypot(X, Y), on = ss(6500, 10000, r); if (on <= 0 || r > 60000) continue;
  const lr = Math.log(r), w = n2(X / 3000, Y / 3000, 81), th = Math.atan2(Y, X) + w * 500 / r;
  mottled[y * M + x] *= 1 + on * ((drift(lr, th, 0.30, 46, 46, 210, 2) - 0.5) * 0.50 + n2(X / 1700 + w, Y / 1700, 82) * 0.13 + n2(X / 780, Y / 780 + w, 83) * 0.10);
}
show('mottled', mottled, M, 2.5);
if (want('map')) {
  const map = Buffer.alloc(N * N * 4), base = Buffer.alloc(M * M * 4);
  for (let i = 0; i < M * M; i++) { base[4 * i] = Math.sqrt(c01(mottled[i])) * 255; base[4 * i + 1] = Math.sqrt(arm[i]) * 255; base[4 * i + 2] = Math.sqrt(ss(0.2, 0.7, yellow[i])) * 255; base[4 * i + 3] = 255; }
  fs.writeFileSync(path.join(OUT, 'base.bin'), base);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, X = (N / 2 - y - 0.5) * TEXEL, Y = (N / 2 - x - 0.5) * TEXEL, r = Math.hypot(X, Y); if (r > 62000) continue;
    const th = Math.atan2(Y, X), lr = Math.log(Math.max(r, 600)), x4 = (x + 0.5) / 4 - 0.5, y4 = (y + 0.5) / 4 - 0.5;
    const R = LIN[raw[3 * i]], G = LIN[raw[3 * i + 1]], B = LIN[raw[3 * i + 2]], L = 0.25 * R + 0.6 * G + 0.15 * B;
    const lo = at2(low, M, x4, y4), ar = at2(arm, M, x4, y4), ye = ss(0.2, 0.7, at2(yellow, M, x4, y4)), soft = c01(at2(barWide, M, x4, y4) * 1.15);
    const ux = X / Math.max(r, 1), uy = Y / Math.max(r, 1), rim = 1 - ss(42500, 51500, r + 3800 * n2(X / 7000, Y / 7000, 3) + 1600 * n2(X / 1900, Y / 1900, 13));
        // wander: how far the threads are pushed about, so that nothing is a clean curve
    const w1 = n2(X / 2600, Y / 2600, 1), w2 = n2(X / 2600, Y / 2600, 2), w3 = n2(X / 620, Y / 620, 4), w4 = n2(X / 620, Y / 620, 5), w5 = n2(X / 170, Y / 170, 6);
    const lrw = lr + (w1 * 520 + w3 * 170 + w5 * 45) / Math.max(r, 2500), thw = th + (w2 * 700 + w4 * 190) / Math.max(r, 2500);
    const wx = (w2 * 420 + w4 * 200 + w5 * 60) / T4, wy = (w1 * 420 + w3 * 200 - w5 * 60) / T4;
    const patch = 0.5 + 0.5 * n2(X / 4300, Y / 4300, 7), patch2 = 0.5 + 0.5 * n2(X / 1500, Y / 1500, 8);
    // dust, as optical depth: 1 is a lane that hides about half of what lies behind it
    const x2 = (x + 0.5) / 2 - 0.5, y2 = (y + 0.5) / 2 - 0.5, disk = ss(2600, 7000, r) * (1 - ss(40000, 53000, r));
    const fine = 0.5 + 0.5 * (n2(X / 240, Y / 240, 31) * 0.6 + n2(X / 110, Y / 110, 32) * 0.5 + n2(X / 55, Y / 55, 33) * 0.4), wis = wisps(X + w4 * 90, Y + w3 * 90), grainy = wis * 0.62 + fine * 0.38;
    const lane = threads(lrw, thw, PITCH, 108, 44, 10, 0, 0, 4), slow = 0.5 + 0.5 * n2(X / 5200, Y / 5200, 17), swell = ss(0.28, 0.72, 0.5 + 0.8 * n2(X / 2100, Y / 2100, 18));
    // the lanes of the painting, their borders frayed and their bodies teased into threads
    const P = at2(painted, H2, x2 + (w3 * 46 + w5 * 34) / T2, y2 + (w4 * 46 - w5 * 34) / T2) ** 0.8, main = Math.min(1.6, P * (1 + 1.9 * ye)) * mix(0.22, 1.30, ss(0.26, 0.74, grainy)) * mix(0.75, 1.15, swell);
    // between them a lane runs on as a thin, uneven trail, and sometimes stops
    const run = Math.max(0, at2(evened, M, x4 + wx * 0.6, y4 + wy * 0.6) - 0.02) * 1.5, trail = c01(run) * ss(0.30, 0.80, lane) * ss(0.34, 0.70, slow) * mix(0.3, 1.2, grainy) * 1.25;
    // feathers: thin brown threads that leave the lanes at a steep angle and thin out into the gaps
    const home = c01(at2(round, M, x4, y4) * 5.5), feather = threads(lrw, thw, 0.62, 46, 72, 170, 0, 0, 4), spur = threads(lrw, thw, 1.3, 38, 110, 40, 0, 0, 4);
    const thin = (ss(0.40, 0.92, feather) * ss(0.35, 0.75, patch) * 0.55 + ss(0.42, 0.92, spur) * ss(0.40, 0.75, patch2) * 0.45) * home * mix(0.25, 1.15, grainy);
    // and everywhere in the disk a faint, broken web
    const web = threads(lrw, thw, 0.42, 100, 120, 70, 0, 0, 4), veil = ss(0.40, 0.92, web) * ss(0.42, 0.78, patch) * 0.16 * mix(0.3, 1.1, grainy);
    // the bar: soft tangled threads, drawn out along it
    const u = (X * CB + Y * SB) / 2, v = -X * SB + Y * CB, big = wisps(u + w1 * 260 + 3000, v + w2 * 260), small = wisps(u * 1.3 + w4 * 120, v * 1.1 + w3 * 120, 250, 9), mist = 0.5 + 0.5 * (n2(u / 900, v / 900, 91) + 0.6 * n2(u / 420, v / 420, 92));
    const barDust = 0.80 * soft * ss(300, 1900, r) * (0.10 * ss(0.35, 0.8, mist) + (0.13 * ss(0.10, 0.95, big) + 0.24 * ss(0.12, 0.90, small)) * (0.25 + 1.0 * ss(0.30, 0.75, 0.55 * mist + 0.45 * patch2))) * mix(0.55, 1.2, fine);
    const rose = c01(at2(gas, H2, x2, y2) * 1.6);
    const dust = c01((main + (trail + thin + veil) * disk + barDust) * (1 - 0.65 * rose) / 1.6) * rim;
    // young light: what the painting has above its smooth disk, broken up further along the arms
    const Rs = at2(rs, M, x4, y4), Gs = at2(gs, M, x4, y4), Bs = at2(bs, M, x4, y4), Ls = 0.25 * Rs + 0.6 * Gs + 0.15 * Bs, nearL = at2(near, M, x4, y4);
    const pink = c01((Rs - Gs * 1.2) / (Ls + 0.02) * 2.2) * c01((Bs - Gs * 0.72) / (Ls + 0.02) * 2.5) * (1 - ye);
    const glow = at2(gas, H2, x2 + (w3 * 30 + w5 * 30) / T2, y2 + (w4 * 30 - w5 * 30) / T2) * mix(0.45, 1.45, ss(0.3, 0.72, wis * 0.5 + fine * 0.5)) * mix(0.55, 1.15, ss(0.02, 0.2, ar)) * mix(0.7, 1.25, patch2);
    const cloud = 0.5 + 0.5 * (n2(X / 900, Y / 900, 21) * 0.6 + n2(X / 380, Y / 380, 22) * 0.45 + n2(X / 160, Y / 160, 23) * 0.35 + n2(X / 70, Y / 70, 24) * 0.25), fl = threads(lrw + 0.02, thw + 0.03, 0.3, 90, 74, 120, 0, 0, 3);
    const calm = L > nearL ? nearL + (L - nearL) * mix(0.16, 0.5, ss(0.02, 0.16, ar)) : L;          // the painting's single bright dots come back as real points of light
    let young = Math.max(0, calm - lo * 1.04) * 2.1 * (1 - 0.7 * pink);
    young = young * (0.66 + 0.68 * ss(0.3, 0.75, cloud)) + ar * (0.022 + 0.062 * ss(0.38, 0.85, cloud)) + (0.006 + 0.05 * ar) * ss(0.25, 0.7, fl) * ss(0.35, 0.7, cloud) * disk + 0.050 * ss(0.52, 0.95, drift(lrw, thw, 0.38, 60, 44, 250, 4)) * (0.3 + 0.7 * ss(0.35, 0.8, cloud)) * disk * c01(lo * 8);
    young *= (1 - 0.85 * ye) * rim;
    map[4 * i] = Math.sqrt(c01(young)) * 255; map[4 * i + 1] = Math.sqrt(dust) * 255; map[4 * i + 2] = Math.sqrt(c01(glow * 0.8) * rim) * 255;
    map[4 * i + 3] = Math.sqrt(c01(Math.max(0, L - nearL * 1.25) * 2.2) * rim) * 255;
  }
  say('fine map');
  fs.writeFileSync(path.join(OUT, 'map.bin'), map);
  if (SHOW) {
    for (const [name, k] of [['young', 0], ['dust', 1], ['hii', 2], ['grain', 3]]) { const g = Buffer.alloc(N * N); for (let i = 0; i < N * N; i++) g[i] = map[4 * i + k]; execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${N}x${N}`, '-i', '-', '-vf', 'scale=1400:1400', path.join(SHOW, name + '.png')], { input: g, maxBuffer: 1 << 28 }); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${N}x${N}`, '-i', '-', '-vf', 'crop=1400:1000:2100:3400', path.join(SHOW, name + '-sun.png')], { input: g, maxBuffer: 1 << 28 }); }
  }
}

if (!want('stars')) process.exit(0);

// ---------- stars ----------
const map = fs.readFileSync(path.join(OUT, 'map.bin')), sq = v => v * v / 65025;
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const sech2 = h => h * Math.atanh(Math.max(-0.999999, Math.min(0.999999, 2 * rnd() - 1)));
/** Draw places from an n x n field with the given weight per cell. */
function sampler(n, weight) {
  const cdf = new Float64Array(n * n), T = 2 * HALF / n; let s = 0; for (let i = 0; i < n * n; i++) { s += weight(i); cdf[i] = s; }
  return () => {
    const v = rnd() * s; let lo = 0, hi = n * n - 1; while (lo < hi) { const m = (lo + hi) >> 1; cdf[m] < v ? lo = m + 1 : hi = m; }
    // up on the map is toward +x (from the Sun to the centre), left is toward longitude 90 (+y)
    return { i: lo, x: (n / 2 - Math.floor(lo / n) - rnd()) * T, y: (n / 2 - lo % n - rnd()) * T };
  };
}
const MAX = 4_800_000, buf = Buffer.alloc(MAX * 16); let n = 0;
/** brightness: a long-tailed draw, mostly faint; a smaller power means fewer bright ones */
const bright = (k, pow, max = 60) => Math.min(max, 0.22 * k * Math.pow(rnd() + 1e-9, -pow));
function star(x, y, z, col, L) {
  if (n >= MAX) return;
  const o = n * 16; buf.writeFloatLE(x, o); buf.writeFloatLE(y, o + 4); buf.writeFloatLE(z, o + 8);
  buf[o + 12] = col[0]; buf[o + 13] = col[1]; buf[o + 14] = col[2]; buf[o + 15] = Math.round(c01(Math.sqrt(L / 60)) * 255); n++;
}
const pick = list => list[Math.floor(rnd() * list.length)];
// colours are linear light, scaled 0..255
const WARM = [[255, 176, 96], [255, 200, 128], [255, 220, 165], [255, 150, 80]], FIELD = [[255, 190, 120], [255, 225, 185], [240, 238, 255], [200, 215, 255]], BLUE = [[120, 165, 255], [150, 195, 255], [190, 220, 255], [235, 242, 255]];
{ // old stars all through the disk: fine, even grain, none of them bright
  const at = sampler(M, i => Math.max(0, mottled[i] - 0.004) ** 0.8);
  for (let k = 0; k < 1_400_000; k++) { const p = at(); star(p.x, p.y, sech2(rnd() < 0.18 ? 1800 : 600), yellow[p.i] > 0.3 ? pick(WARM) : pick(FIELD), bright(0.7, 0.42, 5)); }
  say('old stars ' + n);
}
{ // young stars, thickest where the arms are
  const at = sampler(N, i => sq(map[4 * i]) ** 1.15);
  for (let k = 0; k < 1_700_000; k++) { const p = at(); star(p.x, p.y, sech2(170), pick(BLUE), bright(0.9, 0.6, 30)); }
  say('young stars ' + n);
}
{ // a thin scatter of faint stars beyond the rim, so that the disk has no edge
  for (let k = 0; k < 26_000; k++) { const r = 41000 + 5200 * -Math.log(1 - rnd() * 0.96), a = 2 * Math.PI * rnd(); star(r * Math.cos(a), r * Math.sin(a), sech2(420), pick(FIELD), bright(0.8, 0.5, 6)); }
}
{ // bar and bulge: the bar runs from near the Sun on the +y side to the far side on the -y side
  const a = -52 * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a);
  for (let k = 0; k < 600_000; k++) {
    const round = rnd() < 0.4, u = gauss() * (round ? 2100 : 5600), v = gauss() * (round ? 1900 : 1900), w = gauss() * (round ? 1300 : 850);
    star(u * ux - v * uy, u * uy + v * ux, w, pick(WARM), bright(0.6, 0.45, 5));
  }
}
{ // clusters: one at every bright speck of the painting
  let c = 0;
  for (let y = 3; y < N - 3; y++) for (let x = 3; x < N - 3; x++) {
    const i = y * N + x, v = map[4 * i + 3]; if (v < 70) continue;
    let top = true; for (let k = -2; k < 3 && top; k++) for (let j = -2; j < 3; j++) { const q = map[4 * (i + k * N + j) + 3]; if (q > v || (q === v && k * N + j < 0)) { top = false; break; } } if (!top) continue;
    const inArm = ss(0.02, 0.16, arm[(y >> 2) * M + (x >> 2)]); if (rnd() > 0.25 + 0.75 * inArm) continue;
    const s = sq(v) * (0.35 + 0.65 * inArm), X = (N / 2 - y - rnd()) * TEXEL, Y = (N / 2 - x - rnd()) * TEXEL, m = 6 + Math.floor(55 * s + 10 * rnd()), size = 6 + 34 * rnd() ** 2 + 26 * s, z = sech2(140), col = rnd() < 0.86 ? pick(BLUE) : pick(FIELD); c++;
    for (let k = 0; k < m; k++) star(X + gauss() * size, Y + gauss() * size, z + gauss() * size * 0.7, rnd() < 0.8 ? col : pick(BLUE), bright(0.7 + 2.6 * s, 0.8, 40));
  }
  say(`clusters ${c}, stars ${n}`);
}
fs.writeFileSync(path.join(OUT, 'stars.bin'), buf.subarray(0, n * 16));

// ---------- pink gas ----------
{
  const at = sampler(N, i => sq(map[4 * i + 2]) ** 1.3), arms = sampler(M, i => arm[i] ** 2), out = [], M16 = [-20548, 1690], SUN = [-26000, 0];
  for (let c = 0; c < 5600; c++) {
    const painted = c < 3800, p = painted ? at() : arms(), r = Math.hypot(p.x, p.y), push = 120 + 160 * rnd();   // a little outside the dust lane
    const X = p.x * (1 + push / r), Y = p.y * (1 + push / r); if (r > 46500 || Math.hypot(X - M16[0], Y - M16[1]) < 1600 || Math.hypot(X - SUN[0], Y - SUN[1]) < 900) continue;
    out.push(X, Y, sech2(90), (painted ? 26 : 18) + 130 * rnd() ** 3, rnd(), (painted ? 0.4 : 0.25) + 0.6 * rnd() ** 2);
  }
  fs.writeFileSync(path.join(OUT, 'neb.bin'), Buffer.from(new Float32Array(out).buffer));
  say('nebulae ' + out.length / 6);
}
