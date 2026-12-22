// Turns a real photograph of Tokyo at night from the Space Station into the lamp field the climb flies through: assets/large/city/.
//   node tools/prepare-climb.mjs           everything (after prepare-city.mjs, which makes the road, water and night-light files)
// 1. NASA photo ISS054-E-62910: black level removed, the Station's motion trail taken out, laid flat on the map.
// 2. Millions of separate lamps: placed along the real streets and between them, sharing out exactly the light the photo shows.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { execFileSync } from 'node:child_process'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(import.meta.dirname, '..'), RAW = path.join(ROOT, 'assets/raw'), OUT = path.join(ROOT, 'assets/large/city');
const PW = 5568, PH = 3712, LAT0 = 35.6595, LON0 = 139.7005, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110950;
const N = 5120, CELL = 36, HALF = N * CELL / 2, PEAK = 2, RMAX = 32000;          // the map: 5120 squares of 36 m with the crossing in the middle; PEAK = the brightest value stored
// Where a place (east and south of the crossing, in units of 50 km) falls in the photo. Fitted once against the real roads,
// the coastline and NASA's Black Marble: 877 matched patches, typically 1 photo pixel (36 m) off near the city.
const FIT_X = [2982.58448, -1100.23891, 816.56154, -9.69149, 4.01366, -1.76459, 1.1517, -1.65496, -0.85672, -4.18874, -0.31105, -2.09465, -2.37696, -3.18045, -1.5188];
const FIT_Y = [1660.13994, -814.94408, -1103.14904, -2.03366, -8.82559, 3.09083, 0.21165, 0.1159, -2.01699, 1.08126, -0.35341, -2.24578, -2.80277, -2.84874, -0.81697];
function inPhoto(x, z, out) { x /= 5e4; z /= 5e4; const xx = x * x, xz = x * z, zz = z * z, b = [1, x, z, xx, xz, zz, xx * x, xx * z, x * zz, zz * z, xx * xx, xx * xz, xx * zz, xz * zz, zz * zz]; let u = 0, v = 0; for (let i = 0; i < 15; i++) { u += b[i] * FIT_X[i]; v += b[i] * FIT_Y[i]; } out[0] = u; out[1] = v; }
const rand = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rng = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Gaussian blur of an N x N map, sigma in squares. */
function blurred(f, sigma) {
  const r = Math.ceil(sigma * 3), k = Array.from({ length: r + 1 }, (_, i) => Math.exp(-i * i / (2 * sigma * sigma))), s = k[0] + 2 * k.slice(1).reduce((a, b) => a + b, 0); k.forEach((v, i) => k[i] = v / s); const t = new Float32Array(N * N), o = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = r; x < N - r; x++) { const q = y * N + x; let v = f[q] * k[0]; for (let i = 1; i <= r; i++) v += (f[q - i] + f[q + i]) * k[i]; t[q] = v; }
  for (let y = r; y < N - r; y++) for (let x = 0; x < N; x++) { const q = y * N + x; let v = t[q] * k[0]; for (let i = 1; i <= r; i++) v += (t[q - i * N] + t[q + i * N]) * k[i]; o[q] = v; } return o;
}

/** Undo the trail: Richardson-Lucy with the trail measured on single lamps (13 x 3.7 pixels long, soft by 1.3). */
function sharpen({ src, out, rounds }) {
  const n = PW * PH, obs = new Float32Array(src), est = new Float32Array(out); let tmp = new Float32Array(n), a = new Float32Array(n), b = new Float32Array(n);
  const g = [-3, -2, -1, 0, 1, 2, 3].map(i => Math.exp(-i * i / (2 * 1.25 ** 2))), gs = g.reduce((s, v) => s + v); g.forEach((v, i) => g[i] = v / gs);
  const taps = new Map(); for (let k = 0; k < 40; k++) { const s = (k + 0.5) / 40 * 2 - 1, x = s * 6.4, y = s * 1.75, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; for (const [p, q, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) { const key = (j + q) * PW + i + p; taps.set(key, (taps.get(key) ?? 0) + w / 40); } }
  const T = [...taps].filter(t => t[1] > 0.002), M = 14;
  const blur = (s, d) => {                                                  // the trail is the same both ways round, so one blur serves both steps
    for (let y = 0; y < PH; y++) for (let x = 3; x < PW - 3; x++) { const o = y * PW + x; a[o] = s[o] * g[3] + (s[o - 1] + s[o + 1]) * g[2] + (s[o - 2] + s[o + 2]) * g[1] + (s[o - 3] + s[o + 3]) * g[0]; }
    for (let y = 3; y < PH - 3; y++) for (let x = 0; x < PW; x++) { const o = y * PW + x; b[o] = a[o] * g[3] + (a[o - PW] + a[o + PW]) * g[2] + (a[o - 2 * PW] + a[o + 2 * PW]) * g[1] + (a[o - 3 * PW] + a[o + 3 * PW]) * g[0]; }
    d.fill(0); for (const [t, w] of T) for (let y = M; y < PH - M; y++) for (let o = y * PW + M, e = y * PW + PW - M; o < e; o++) d[o] += b[o + t] * w;
  };
  const q = new Float32Array(n); est.set(obs);
  for (let r = 0; r < rounds; r++) {
    blur(est, tmp);
    for (let i = 0; i < n; i++) { const e = 0.004; let v = (obs[i] + e) / (tmp[i] + e); q[i] = v > 2.5 ? 2.5 : v < 0.4 ? 0.4 : v; }
    blur(q, tmp); for (let i = 0; i < n; i++) est[i] *= tmp[i] || 1;
  }
}
if (!isMainThread) { sharpen(workerData); parentPort.postMessage('ok'); }
else await main();

async function main() {
  const stage = process.argv[2] ?? 'all', cache = path.join(os.tmpdir(), 'starward-iss-sharp.f32');
  // ---------- the photo ----------
  const n = PW * PH; let ch;
  if (stage === 'all' || stage === 'photo' || !fs.existsSync(cache)) {
    const rgb = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(RAW, 'night/ISS054-E-62910.jpg'), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1e9 });
    const lin = v => { v /= 255; return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, dark = [8.2, 6.8, 17.6].map(lin);   // the open sea, measured
    ch = [0, 1, 2].map(k => { const s = new SharedArrayBuffer(n * 4), f = new Float32Array(s), lut = Float32Array.from({ length: 256 }, (_, v) => Math.max(0, lin(v) - dark[k])); for (let i = 0; i < n; i++) f[i] = lut[rgb[i * 3 + k]]; return s; });
    const outs = ch.map(() => new SharedArrayBuffer(n * 4));
    await Promise.all(ch.map((src, k) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { src, out: outs[k], rounds: 14 } }); w.on('message', ok); w.on('error', no); })));
    ch = outs.map(o => new Float32Array(o)); fs.writeFileSync(cache, Buffer.concat(ch.map(c => Buffer.from(c.buffer)))); console.log('photo sharpened');
  } else { const b = fs.readFileSync(cache); ch = [0, 1, 2].map(k => new Float32Array(b.buffer, b.byteOffset + k * n * 4, n)); }
  // ---------- laid on the map ----------
  const E = [0, 1, 2].map(() => new Float32Array(N * N)), ok = new Float32Array(N * N), xy = [0, 0];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { inPhoto((i + 0.5) * CELL - HALF, (j + 0.5) * CELL - HALF, xy); const x = xy[0], y = xy[1], edge = Math.min(x - 40, y - 40, PW - 40 - x, PH - 40 - y); if (edge <= 0) continue;
    const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, o = b * PW + a, q = j * N + i; ok[q] = Math.min(1, edge / 160); for (let k = 0; k < 3; k++) { const c = ch[k]; E[k][q] = (c[o] * (1 - u) + c[o + 1] * u) * (1 - v) + (c[o + PW] * (1 - u) + c[o + PW + 1] * u) * v; } }
  const sm = (a, b, x) => { const s = Math.min(1, Math.max(0, (x - a) / (b - a))); return s * s * (3 - 2 * s); }, l = new Float32Array(N * N), light = () => { for (let q = 0; q < N * N; q++) l[q] = 0.25 * E[0][q] + 0.65 * E[1][q] + 0.10 * E[2][q]; };
  light();
  { // film grain out of the dark; the glare of the brightest centres held back; a warmer white, but every district keeps its own tint
    { const soft = blurred(l, 1.5); for (let q = 0; q < N * N; q++) { const k = 0.25 + 0.75 * sm(0.10, 0.40, soft[q]), v = soft[q] + (l[q] - soft[q]) * k, f = l[q] > 1e-6 ? v / l[q] : 0; for (let i = 0; i < 3; i++) E[i][q] = f > 6 || f === 0 ? v : E[i][q] * f; l[q] = v; } }   // dim quarters: less of the grain that sharpening brings up
    const s = blurred(l, 1.6), wide = blurred(l, 14), W3 = [1.24, 0.955, 0.66], sea = water();
    for (let q = 0; q < N * N; q++) { const dry = 1 - sea[q] * (1 - sm(0.03, 0.09, s[q])), crisp = Math.min(3, Math.max(0.25, ((l[q] * 0.5 + s[q] * 0.5 + 0.002) / (wide[q] + 0.004)) ** 0.55)), L = l[q] * crisp * dry * sm(0.005, 0.022, s[q]) * sm(0.002, 0.012, l[q] + s[q] * 0.5), T = L / (1 + 0.45 * L) * 1.15, r = E[0][q] * 1.16, g = E[1][q], b = E[2][q] * 0.72, m = 0.25 * r + 0.65 * g + 0.10 * b || 1, mix = L > 0.01 ? 0.32 : 0.15;
      E[0][q] = Math.max(0, T * (W3[0] + (r / m - W3[0]) * mix)); E[1][q] = Math.max(0, T * (W3[1] + (g / m - W3[1]) * mix)); E[2][q] = Math.max(0, T * (W3[2] + (b / m - W3[2]) * mix)); } }
  // past the edges of the photo: NASA's Black Marble, turned into the same brightness by comparing the two where both exist
  const marble = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(OUT, 'marble.jpg'), '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1e9 });
  const mb = (x, z) => { const u = (LON0 + x / KX - 134) / 12 * 2880 - 0.5, v = (40.5 - LAT0 + z / KZ) / 10 * 2400 - 0.5, i = Math.max(0, Math.min(2878, Math.floor(u))), j = Math.max(0, Math.min(2398, Math.floor(v))), a = u - i, b = v - j, o = j * 2880 + i; return ((marble[o] * (1 - a) + marble[o + 1] * a) * (1 - b) + (marble[o + 2880] * (1 - a) + marble[o + 2881] * a) * b) / 255; };
  { light(); const fill = new Float32Array(N * N), sum = new Float64Array(22), cnt = new Float64Array(22), s = blurred(l, 8);
    for (let j = 0; j < N; j += 5) for (let i = 0; i < N; i += 5) { const q = j * N + i; if (ok[q] < 1) continue; const v = mb((i + 0.5) * CELL - HALF, (j + 0.5) * CELL - HALF) * 20, k = Math.floor(v), f = v - k; sum[k] += s[q] * (1 - f); cnt[k] += 1 - f; sum[k + 1] += s[q] * f; cnt[k + 1] += f; }
    const lut = Array.from({ length: 21 }, (_, k) => cnt[k] > 5 ? sum[k] / cnt[k] : NaN); for (let k = 1; k < 21; k++) if (!(lut[k] >= lut[k - 1])) lut[k] = lut[k - 1]; lut[0] = 0; lut[1] = Math.min(lut[1], 0.004); console.log('photo light per Black Marble step:', lut.map(v => v.toFixed(3)).join(' '));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = mb((i + 0.5) * CELL - HALF, (j + 0.5) * CELL - HALF) * 20, k = Math.min(19, Math.floor(v)); fill[j * N + i] = lut[k] + (lut[k + 1] - lut[k]) * (v - k); }
    const soft = blurred(fill, 9);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i, w = ok[q]; if (w >= 1) continue; const L = soft[q] * 0.5 * (0.2 + 2.4 * rand(q) ** 3 + 0.6 * rand((q >> 1) * 3.7)); E[0][q] = E[0][q] * w + L * 1.24 * (1 - w); E[1][q] = E[1][q] * w + L * 0.955 * (1 - w); E[2][q] = E[2][q] * w + L * 0.66 * (1 - w); } }
  { const px = Buffer.alloc(N * N * 3), enc = v => { v = Math.min(1, v / PEAK); return Math.round(255 * (v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); }; for (let q = 0; q < N * N; q++) for (let k = 0; k < 3; k++) px[q * 3 + k] = enc(E[k][q]);
    const raw = path.join(os.tmpdir(), `starward-tokyo-${process.pid}.raw`); fs.writeFileSync(raw, px); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${N}x${N}`, '-i', raw, '-pix_fmt', 'yuvj444p', '-q:v', '2', path.join(OUT, 'tokyo.jpg')]); fs.rmSync(raw); console.log('tokyo.jpg', N, 'pixels,', CELL, 'm each'); }
  light(); lamps(E, l);
}

/** Tokyo Bay on the same map, from the coastline: 1 = open water, soft at the shore. */
function water() {
  const f = new Float32Array(N * N), W = 2048, [x0, z0, x1, z1] = JSON.parse(fs.readFileSync(path.join(OUT, 'water.json'))).box, px = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(OUT, 'water.png'), '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1e8 });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = Math.floor(((i + 0.5) * CELL - HALF - x0) / (x1 - x0) * W), v = Math.floor(((j + 0.5) * CELL - HALF - z0) / (z1 - z0) * W); if (u >= 0 && v >= 0 && u < W && v < W) f[j * N + i] = px[v * W + u] / 255; }
  return blurred(f, 1.2);
}

/** Every lamp: where it stands, its colour, and its share of the light the photo shows for that spot. */
function lamps(E, L) {
  const R = rng(20160101), S = blurred(L, 1.0), smp = (f, x, z) => { x = (x + HALF) / CELL - 0.5; z = (z + HALF) / CELL - 0.5; const i = Math.floor(x), j = Math.floor(z); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 0; const u = x - i, v = z - j, o = j * N + i; return (f[o] * (1 - u) + f[o + 1] * u) * (1 - v) + (f[o + N] * (1 - u) + f[o + N + 1] * u) * v; };
  const out = [];                                                              // x, z, weight, height, pool, kind
  const add = (x, z, w, h, pool, kind) => { if (x * x + z * z < RMAX * RMAX) out.push(x, z, w, h, pool, kind); };
  const roads = new Float32Array(fs.readFileSync(path.join(OUT, 'roads.bin')).buffer.slice(0));
  for (let i = 0; i < roads.length; i += 6) {
    const x0 = roads[i], z0 = roads[i + 1], dx = roads[i + 2] - x0, dz = roads[i + 3] - z0, c = roads[i + 4], run = roads[i + 5], len = Math.hypot(dx, dz); if (len < 0.5 || Math.hypot(x0 + dx / 2, z0 + dz / 2) > RMAX) continue;
    const gap = [26, 21, 17, 22][c], off = [2.2, 4, 7, 8][c];
    for (let k = Math.ceil(run / gap); k * gap < run + len; k++) { const s = (k * gap - run + (R() - 0.5) * gap * 0.35) / len; if (s < 0 || s > 1 || R() < [0.12, 0.08, 0.05, 0.1][c]) continue; const o = off * ((k & 1) ? 1 : -1) * (0.8 + 0.4 * R());
      add(x0 + dx * s - dz / len * o, z0 + dz * s + dx / len * o, [0.8, 1.2, 2.3, 1.9][c] * (0.35 + 1.5 * R() * R()), c > 1 ? 10 : 6, [8, 10, 14, 13][c], c); }
    if (c > 0 && R() < len / [0, 60, 26, 34][c]) { const s = R(); add(x0 + dx * s, z0 + dz * s, 0.8 + R(), 1, 7, R() < 0.55 ? 6 : 7); }      // headlights and tail lights
  }
  const nRoad = out.length / 6;
  { // shop fronts, signs, doorways and lit windows on the real buildings round the crossing
    const b = new Float32Array(fs.readFileSync(path.join(OUT, 'blocks.bin')).buffer.slice(0));
    for (let i = 0; i < b.length;) { if (b[i + 3] < -0.5) { i += 18; continue; } const x0 = b[i], z0 = b[i + 2], x1 = b[i + 24], z1 = b[i + 26], H = b[i + 4], len = Math.hypot(x1 - x0, z1 - z0); i += 36; if (len < 1.5) continue;
      const e = smp(S, (x0 + x1) / 2, (z0 + z1) / 2), want = len / 11 * (0.10 + 1.5 * Math.min(e, 1.2)) * (0.6 + H / 28); let n = Math.floor(want + R());
      while (n-- > 0) { const s = R(), nx = (z1 - z0) / len, nz = -(x1 - x0) / len, low = R() < 0.72, h = low ? 2.5 + R() * 2.5 : Math.min(H - 0.5, 4 + R() * H); add(x0 + (x1 - x0) * s + nx * 0.7, z0 + (z1 - z0) * s + nz * 0.7, (low ? 0.9 : 0.55) * (0.15 + 2.6 * R() ** 4) * (0.6 + 1.5 * Math.min(e, 1)), h, low ? 7 : 11, 4); } } }
  const nWall = out.length / 6 - nRoad;
  // everything else: homes, yards, car parks, small streets. Thick where the photo is bright, in rows as Tokyo's lanes are.
  const G = 620, home = (i, j) => { const a = rand(i * 157.3 + j * 311.9 + 5), b = rand(i * 269.5 + j * 183.3 + 9); return [(i + 0.15 + a * 0.7) * G, (j + 0.15 + b * 0.7) * G]; };
  const snap = (x, z) => { let best = 1e18, c; const gi = Math.floor(x / G), gj = Math.floor(z / G); for (let j = gj - 1; j <= gj + 1; j++) for (let i = gi - 1; i <= gi + 1; i++) { const h = home(i, j), d = (h[0] - x) ** 2 + (h[1] - z) ** 2; if (d < best) { best = d; c = [i, j, h]; } }
    const s = c[0] * 71.7 + c[1] * 37.3, th = rand(s) * Math.PI, co = Math.cos(th), si = Math.sin(th), A = 34 + 16 * rand(s + 1), B = 70 + 50 * rand(s + 2); let u = (x - c[2][0]) * co + (z - c[2][1]) * si, v = -(x - c[2][0]) * si + (z - c[2][1]) * co; const bend = 9 * Math.sin(u / 90 + s);
    if (R() < 0.66) { v = Math.round((v + bend) / A) * A - bend; u = Math.round(u / 24) * 24 + (R() - 0.5) * 9; } else { u = Math.round(u / B) * B; v = Math.round(v / 24) * 24 + (R() - 0.5) * 9; } return [c[2][0] + u * co - v * si + (R() - 0.5) * 4, c[2][1] + u * si + v * co + (R() - 0.5) * 4]; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const e = S[j * N + i]; if (e < 0.003) continue; const x = (i + 0.5) * CELL - HALF, z = (j + 0.5) * CELL - HALF, r = Math.hypot(x, z); if (r > RMAX) continue;
    let n = Math.floor((r < 2600 ? 500 : r < 5000 ? 1300 : r < 14000 ? 2100 : 1000) * (e / 0.2) ** 0.75 * CELL * CELL / 1e6 + R());
    while (n-- > 0) { let px = x + (R() - 0.5) * CELL, pz = z + (R() - 0.5) * CELL; if (r > 4300 && R() < 0.8) [px, pz] = snap(px, pz); add(px, pz, 0.12 + 1.6 * R() ** 4 + (R() < 0.04 ? 6 * R() : 0), 5, 9, 5); }
  }
  // share out the light: each lamp gets its weight's part of what the photo shows there
  const W = new Float32Array(N * N), n = out.length / 6;
  for (let k = 0; k < n; k++) { const x = (out[k * 6] + HALF) / CELL - 0.5, z = (out[k * 6 + 1] + HALF) / CELL - 0.5, i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, o = j * N + i, w = out[k * 6 + 2]; W[o] += w * (1 - u) * (1 - v); W[o + 1] += w * u * (1 - v); W[o + N] += w * (1 - u) * v; W[o + N + 1] += w * u * v; }
  const D = blurred(W, 1.7), rr = Float32Array.from({ length: n }, (_, k) => Math.hypot(out[k * 6], out[k * 6 + 1])), order = Uint32Array.from({ length: n }, (_, k) => k).sort((a, b) => rr[a] - rr[b]);   // nearest the crossing first
  const T = { white: [0.93, 1.0, 1.0], green: [0.80, 1.0, 0.82], warm: [1.0, 0.80, 0.52], amber: [1.0, 0.62, 0.26], red: [1.0, 0.12, 0.05], blue: [0.35, 0.6, 1.0], pink: [1.0, 0.45, 0.6], cyan: [0.4, 1.0, 0.95] };
  const pick = k => { const u = R(), v = R(); if (k === 3) return u < 0.55 ? T.amber : u < 0.8 ? T.warm : T.white; if (k === 2) return u < 0.42 ? T.white : u < 0.78 ? T.warm : T.amber; if (k === 6) return v < 0.6 ? T.white : T.warm; if (k === 7) return T.red;
    if (k === 4 && u < 0.2) return [T.red, T.blue, T.pink, T.cyan, T.amber][Math.floor(v * 5)]; return u < 0.40 ? T.white : u < 0.58 ? T.green : u < 0.90 ? T.warm : T.amber; };
  const buf = Buffer.alloc(n * 16), pc = [0, 0, 0], t = [0, 0, 0]; let kept = 0, total = 0, cap = 0;
  for (const k of order) {
    const x = out[k * 6], z = out[k * 6 + 1], kind = out[k * 6 + 5], e = smp(S, x, z); if (e < 0.0025) continue;
    let P = out[k * 6 + 2] * e * CELL * CELL / Math.max(smp(D, x, z), 0.02); const top = kind === 5 ? 900 : 700; if (P > top) { P = top; cap++; }
    const c = pick(kind); for (let i = 0; i < 3; i++) t[i] = c[i] * Math.max(0.15, smp(E[i], x, z) / e / [1.13, 0.95, 0.70][i]) ** 0.8; const m = 0.25 * t[0] + 0.65 * t[1] + 0.10 * t[2], mx = Math.max(...t);
    P *= mx / m * (kind === 7 ? 0.35 : 1); total += P;                         // P goes with the colour scaled to a peak of 1
    const o = kept * 16; buf.writeFloatLE(x, o); buf.writeFloatLE(z, o + 4); for (let i = 0; i < 3; i++) buf[o + 8 + i] = Math.round(255 * Math.sqrt(t[i] / mx)); buf[o + 11] = Math.max(0, Math.min(255, Math.round((Math.log2(P) + 4) * 16)));
    buf[o + 12] = Math.min(255, Math.round(out[k * 6 + 3] * 2)); buf[o + 13] = out[k * 6 + 4]; buf[o + 14] = kind; buf[o + 15] = Math.floor(R() * 256); kept++;
  }
  fs.writeFileSync(path.join(OUT, 'lamps.bin'), buf.subarray(0, kept * 16)); console.log('lamps:', kept, '(road', nRoad, 'wall', nWall, ') capped', cap, 'mean power', (total / kept).toFixed(1));
  const c = [500, 1000, 2600, 5000, 14000, 32000].map(q => { let a = 0; for (let k = 0; k < n; k++) if (rr[k] < q) a++; return `${q} m: ${a}`; }); console.log('within', c.join(', '));
}
