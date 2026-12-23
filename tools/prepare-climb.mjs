// Turns a real photograph of Tokyo at night from the Space Station into the lamp field the climb flies through: assets/large/city/.
//   node --max-old-space-size=14000 tools/prepare-climb.mjs           everything, about 2 minutes (after prepare-city.mjs, which makes the road, water and night-light files)
// 1. NASA photo ISS054-E-62910: black level removed, the Station's motion trail taken out, laid flat on the map.
// 2. Millions of separate lamps: placed along the real streets and between them, sharing out exactly the light the photo shows.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { execFileSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), RAW = path.join(ROOT, 'assets/raw'), OUT = path.join(ROOT, 'assets/large/city');
const PW = 5568, PH = 3712, LAT0 = 35.6595, LON0 = 139.7005, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110950;
const N = 5120, CELL = 36, HALF = N * CELL / 2, PEAK = 12, GAMMA = 2.6, RMAX = 32000;   // the map: 5120 squares of 36 m with the crossing in the middle; stored as (light / PEAK) ^ (1 / GAMMA)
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

const sm = (a, b, x) => { const s = Math.min(1, Math.max(0, (x - a) / (b - a))); return s * s * (3 - 2 * s); };
/** Gaussian blur of the photo itself, edges repeated. */
function soft(f, sigma) {
  const r = Math.ceil(sigma * 3), k = Array.from({ length: r + 1 }, (_, i) => Math.exp(-i * i / (2 * sigma * sigma))), s = k[0] + 2 * k.slice(1).reduce((a, b) => a + b, 0); k.forEach((v, i) => k[i] = v / s); const t = new Float32Array(PW * PH), o = new Float32Array(PW * PH);
  for (let y = 0; y < PH; y++) { const q = y * PW; for (let x = 0; x < PW; x++) { let v = f[q + x] * k[0]; if (x >= r && x < PW - r) for (let i = 1; i <= r; i++) v += (f[q + x - i] + f[q + x + i]) * k[i]; else for (let i = 1; i <= r; i++) v += (f[q + Math.max(0, x - i)] + f[q + Math.min(PW - 1, x + i)]) * k[i]; t[q + x] = v; } }
  for (let y = 0; y < PH; y++) { const q = y * PW; for (let x = 0; x < PW; x++) o[q + x] = t[q + x] * k[0]; for (let i = 1; i <= r; i++) { const a = Math.max(0, y - i) * PW, b = Math.min(PH - 1, y + i) * PW, w = k[i]; for (let x = 0; x < PW; x++) o[q + x] += (t[a + x] + t[b + x]) * w; } } return o;
}
/** Film grain out, real lamps and streets kept: each octave of detail is held back where it is no stronger than the grain. */
function clean(f, base, s0, s1, keep) { let c = f, s = 0.8; const n = f.length, out = new Float32Array(n), b0 = soft(f, 2.5); for (const k of keep) { const b = soft(c, s); for (let i = 0; i < n; i++) { const d = c[i] - b[i], a = Math.abs(d), t = k * (s0 + s1 * Math.sqrt(Math.max(b0[i], 0))); if (a > t) out[i] += d * (1 - t * t / (a * a)); } c = b; s *= 2; } for (let i = 0; i < n; i++) out[i] += c[i]; return out; }
/** Undo the trail of the moving Station: Richardson-Lucy with the trail measured on single lamps (13 x 3.7 pixels long, soft by 1.25). */
function sharpen(obs, rounds) {
  const n = obs.length, taps = new Map(); for (let k = 0; k < 40; k++) { const s = (k + 0.5) / 40 * 2 - 1, x = s * 6.4, y = s * 1.75, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; for (const [p, q, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) { const key = (j + q) * PW + i + p; taps.set(key, (taps.get(key) ?? 0) + w / 40); } }
  const T = [...taps].filter(t => t[1] > 0.002), M = 14, trail = f => { const g = soft(f, 1.25), d = Float32Array.from(f); for (let y = M; y < PH - M; y++) d.fill(0, y * PW + M, y * PW + PW - M); for (const [t, w] of T) for (let y = M; y < PH - M; y++) for (let o = y * PW + M, e = y * PW + PW - M; o < e; o++) d[o] += g[o + t] * w; return d; };   // the same both ways round, so one blur serves both steps
  const est = Float32Array.from(obs, v => Math.max(v, 1e-4)), o = est.slice(), q = new Float32Array(n);
  for (let r = 0; r < rounds; r++) { const m = trail(est); for (let i = 0; i < n; i++) q[i] = Math.min(2.5, Math.max(0.4, (o[i] + 0.004) / (m[i] + 0.004))); const b = trail(q); for (let i = 0; i < n; i++) est[i] *= b[i]; } return est;
}
await main();

async function main() {
  const stage = process.argv[2] ?? 'all', cache = path.join(os.tmpdir(), 'starward-iss-clean.f32');
  // ---------- the photo ----------
  const n = PW * PH; let ch;
  if (stage === 'all' || stage === 'photo' || !fs.existsSync(cache)) {
    const rgb = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(RAW, 'night/ISS054-E-62910.jpg'), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1e9 });
    const lin = v => { v /= 255; return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, dark = [8.2, 6.8, 17.6].map(lin);   // the open sea, measured
    const raw = [0, 1, 2].map(k => { const lut = Float32Array.from({ length: 256 }, (_, v) => lin(v) - dark[k]), f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = lut[rgb[i * 3 + k]]; return f; });
    const L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = 0.25 * raw[0][i] + 0.65 * raw[1][i] + 0.10 * raw[2][i];
    const calm = clean(L, L, 0.004, 0.03, [1.6, 1.2, 0.7, 0.35]), S = clean(sharpen(calm, 10), L, 0.006, 0.05, [1.4, 1.2, 0.8, 0.3]);
    // the centres burnt out on the film: how far a place lies inside the white, and how much white there is round it, says how bright it was
    const burnt = Float32Array.from(calm, v => Math.min(1, Math.max(0, (v - 0.62) / 0.33))), b2 = soft(burnt, 2.2), b7 = soft(burnt, 7), tint = raw.map(c => soft(c, 1.6)), W = soft(L, 1.6);
    for (let i = 0; i < n; i++) S[i] = Math.max(0, S[i]) * (1 + 2.2 * b2[i] * burnt[i] + 7 * b7[i] * b2[i]);
    ch = [S, ...tint.map(c => { for (let i = 0; i < n; i++) c[i] = Math.min(4, Math.max(0, (c[i] + 0.004) / (W[i] + 0.004))); return c; })];         // light, then the colour of each spot (light 1)
    fs.writeFileSync(cache, Buffer.concat(ch.map(c => Buffer.from(c.buffer)))); console.log('photo cleaned');
  } else { const b = fs.readFileSync(cache); ch = [0, 1, 2, 3].map(k => new Float32Array(b.buffer, b.byteOffset + k * n * 4, n)); }
  // ---------- laid on the map ----------
  const E = [0, 1, 2].map(() => new Float32Array(N * N)), ok = new Float32Array(N * N), xy = [0, 0], WB = [1.19, 0.925, 0.96];              // the camera's white is a little green
  const l = new Float32Array(N * N), light = () => { for (let q = 0; q < N * N; q++) l[q] = 0.25 * E[0][q] + 0.65 * E[1][q] + 0.10 * E[2][q]; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { inPhoto((i + 0.5) * CELL - HALF, (j + 0.5) * CELL - HALF, xy); const x = xy[0], y = xy[1], edge = Math.min(x - 40, y - 40, PW - 40 - x, PH - 40 - y); if (edge <= 0) continue;
    const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, o = b * PW + a, q = j * N + i, at = c => (c[o] * (1 - u) + c[o + 1] * u) * (1 - v) + (c[o + PW] * (1 - u) + c[o + PW + 1] * u) * v; ok[q] = Math.min(1, edge / 480); l[q] = at(ch[0]); for (let k = 0; k < 3; k++) E[k][q] = at(ch[k + 1]); }
  { // thin haze over the north and light scattered in the lens lie like a veil over the dark places: about the darkest level within 2 km, taken off
    const F = 16, m = N / F, low = new Float32Array(m * m).fill(9), s = blurred(l, 2); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i, o = (j / F | 0) * m + (i / F | 0); if (s[q] < low[o]) low[o] = s[q]; }
    const near = (f, r, pick) => Float32Array.from(f, (_, o) => { const x = o % m, y = o / m | 0; let v = f[o]; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (a * a + b * b <= r * r + 1) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < m && Y < m) v = pick(v, f[Y * m + X]); } return v; }), mean = (f, r) => { const g = near(f, 0, Math.min); for (let o = 0; o < m * m; o++) { const x = o % m, y = o / m | 0; let v = 0, w = 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < m && Y < m) { v += f[Y * m + X]; w++; } } g[o] = v / w; } return g; };
    const veil = mean(near(low, 3, Math.min), 3), sea = water(), b = blurred(l, 1.6);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i, x = Math.min(m - 1.001, Math.max(0, (i + 0.5) / F - 0.5)), y = Math.min(m - 1.001, Math.max(0, (j + 0.5) / F - 0.5)), a = x | 0, c = y | 0, u = x - a, v = y - c, o = c * m + a, h = (veil[o] * (1 - u) + veil[o + 1] * u) * (1 - v) + (veil[o + m] * (1 - u) + veil[o + m + 1] * u) * v;
      let L = Math.max(0, l[q] - Math.min(0.11, h * 0.9)) * (1 - sea[q] * (1 - sm(0.08, 0.2, b[q]))) * sm(0.004, 0.03, b[q]); const t = [E[0][q], E[1][q], E[2][q]], cold = Math.max(0, t[2] - t[0] * 1.05) * (1 - sm(0.25, 0.7, b[q])); t[2] -= cold * 0.8; t[0] += cold * 0.25; const g = Math.max(0, t[1] * WB[1] - (t[0] * WB[0] + t[2] * WB[2]) / 2); t[1] -= g * 0.6; t[0] += g * 0.5; t[2] += g * 0.4;   // the haze is blue and the film a little green, the lamps are not
      const hot = sm(0.5, 2.5, b[q]); for (let k = 0; k < 3; k++) E[k][q] = L * (t[k] * WB[k] * (1 - hot) + [1.07, 0.985, 0.87][k] * hot); } }
  light();
  // ---------- past the edges of the photo ----------
  const marble = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(OUT, 'marble.jpg'), '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1e9 });
  country(E, l, ok, marble); light();
  if (process.env.SHOW) { E.forEach((e, k) => fs.writeFileSync(path.join(process.env.SHOW, `e${k}.f32`), Buffer.from(e.buffer))); }
  picture(E, N, 'night-tokyo.jpg'); console.log('night-tokyo.jpg', N, 'pixels,', CELL, 'm each');
  if (stage !== 'map') lamps(E, l);
}

/** A colour map as a file: light / PEAK to the power 1 / GAMMA, so the darkest suburbs keep their steps. */
function picture(E, n, name) {
  const px = Buffer.alloc(n * n * 3), enc = v => Math.round(255 * Math.min(1, Math.max(0, v) / PEAK) ** (1 / GAMMA)); for (let q = 0; q < n * n; q++) for (let k = 0; k < 3; k++) px[q * 3 + k] = enc(E[k][q]);
  const raw = path.join(os.tmpdir(), `starward-${name}-${process.pid}.raw`); fs.writeFileSync(raw, px); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${n}x${n}`, '-i', raw, '-pix_fmt', 'yuvj444p', '-q:v', '2', path.join(OUT, name)]); fs.rmSync(raw);
}

/** The country round Tokyo, 150 m a square, 614 km across. NASA's Black Marble says how much light there is; it is three times too coarse
 *  to stand beside the photo, so its towns are made of pieces of the photo itself: for every spot, a piece from Tokyo's surroundings where
 *  the Black Marble looks the same, chosen so it also continues its neighbours. Real streets, one sharpness and one colour, and no border. */
function country(E, l, ok, marble) {
  const M = 4096, C = 150, H2 = M * C / 2, OX = -150000, OZ = -40200,          // its middle lies to the north-west: the other way is open sea
     RE = 6371e3, sl = Math.sin(LAT0 * Math.PI / 180), cl = Math.cos(LAT0 * Math.PI / 180), R = rng(77);
  const mb = (x, z) => { const h = RE - (x * x + z * z) / (2 * RE), y = -z, d = Math.hypot(x, h, y), lon = LON0 + Math.atan2(x, h * cl - y * sl) * 180 / Math.PI, lat = Math.asin((y * cl + h * sl) / d) * 180 / Math.PI, u = (lon - 134) / 12 * 2880 - 0.5, v = (40.5 - lat) / 10 * 2400 - 0.5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > 2878 || j > 2398) return 0; const a = u - i, b = v - j, o = j * 2880 + i; return ((marble[o] * (1 - a) + marble[o + 1] * a) * (1 - b) + (marble[o + 2880] * (1 - a) + marble[o + 2881] * a) * b) / 255; };
  const G = new Float32Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) G[j * M + i] = mb((i + 0.5) * C - H2 + OX, (j + 0.5) * C - H2 + OZ);
  const box = (f, r) => { let a = f; for (let pass = 0; pass < 2; pass++) { const t = new Float32Array(M * M), o = new Float32Array(M * M), w = 1 / (2 * r + 1); for (let y = 0; y < M; y++) { let s = 0; for (let x = -r; x < M; x++) { if (x + r < M) s += a[y * M + x + r]; if (x - r - 1 >= 0) s -= a[y * M + x - r - 1]; if (x >= 0) t[y * M + x] = s * w; } } const c = new Float64Array(M); for (let y = -r; y < M; y++) { for (let x = 0; x < M; x++) { if (y + r < M) c[x] += t[(y + r) * M + x]; if (y - r - 1 >= 0) c[x] -= t[(y - r - 1) * M + x]; if (y >= 0) o[y * M + x] = c[x] * w; } } a = o; } return a; };
  // the photo at this size, with its own share known (1 = well inside)
  const B = [0, 1, 2].map(() => new Float32Array(M * M)), K = new Float32Array(M * M), s3 = E.map(e => blurred(e, 1.7)), off = (H2 - HALF) / C;
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = ((i + 0.5) * C - H2 + OX + HALF) / CELL - 0.5, y = ((j + 0.5) * C - H2 + OZ + HALF) / CELL - 0.5, a = Math.floor(x), b = Math.floor(y); if (a < 0 || b < 0 || a >= N - 1 || b >= N - 1) continue; const u = x - a, v = y - b, o = b * N + a, q = j * M + i, k = Math.min(ok[o], ok[o + 1], ok[o + N], ok[o + N + 1], (Math.min(a, b, N - a, N - b) - 8) / 400); if (k <= 0.03) continue; K[q] = k; for (let c = 0; c < 3; c++) B[c][q] = (s3[c][o] * (1 - u) + s3[c][o + 1] * u) * (1 - v) + (s3[c][o + N] * (1 - u) + s3[c][o + N + 1] * u) * v; }
  const lum = () => { const f = new Float32Array(M * M); for (let q = 0; q < M * M; q++) f[q] = 0.25 * B[0][q] + 0.65 * B[1][q] + 0.10 * B[2][q]; return f; };
  // photo light for each step of the Black Marble, away from Tokyo's own centre
  let Lw = lum(); const cx = q => (q % M + 0.5) * C - H2 + OX, cz = q => ((q / M | 0) + 0.5) * C - H2 + OZ, fromCentre = q => Math.hypot(cx(q) - 4500, cz(q) + 2500), wide = box(Lw, 5), sum = new Float64Array(22), cnt = new Float64Array(22);
  for (let q = 0; q < M * M; q += 3) { if (K[q] < 0.5 || fromCentre(q) < 9000) continue; const v = G[q] * 20, k = Math.min(19, Math.floor(v)), f = v - k; sum[k] += wide[q] * (1 - f); cnt[k] += 1 - f; sum[k + 1] += wide[q] * f; cnt[k + 1] += f; }
  const lut = Array.from({ length: 21 }, (_, k) => cnt[k] > 5 ? sum[k] / cnt[k] : 0); for (let k = 1; k < 21; k++) lut[k] = Math.max(lut[k], lut[k - 1]); lut[0] = 0; lut[1] = Math.min(lut[1], 0.004); console.log('photo light per Black Marble step:', lut.map(v => v.toFixed(3)).join(' '));
  const deep = box(G, 24), want = Float32Array.from(G, (g, q) => { const v = g * 20, k = Math.min(19, Math.floor(v)); return (lut[k] + (lut[k + 1] - lut[k]) * (v - k)) * (1 + 0.5 * sm(0.72, 0.99, deep[q])); });
  for (const [lon, lat, r, k] of [[136.895, 35.170, 3600, 2.4], [136.90, 35.12, 8000, 0.6]]) { const x0 = (lon - LON0) * KX, z0 = (LAT0 - lat) * KZ; for (let q = 0; q < M * M; q++) { const d = ((cx(q) - x0) ** 2 + (cz(q) - z0) ** 2) / (r * r); if (d < 9) want[q] *= 1 + k * Math.exp(-d); } }   // Nagoya's centre, burnt out flat in the Black Marble
  // ---- pieces: 20 squares wide, laid every 14, looked for in the photo in 4 orientations
  const P = 20, ST = 14, F = 5, enc = v => Math.min(v, 2.5) ** 0.45, feat = [], at = [], buckets = Array.from({ length: 41 }, () => []);
  const turn = (o, i, j) => o === 0 ? [i, j] : o === 1 ? [P - 1 - i, j] : o === 2 ? [j, i] : [P - 1 - j, i];
  const e = Float32Array.from(Lw, enc), used = new Map();
  { const r = 640; const mi = M / 2 - OX / C, mj = M / 2 - OZ / C; for (let j = mj - r; j < mj + r - P; j += 3) for (let i = mi - r; i < mi + r - P; i += 3) { const c = (j + P / 2) * M + i + P / 2; if (K[j * M + i] < 0.12 || K[(j + P - 1) * M + i + P - 1] < 0.12 || K[j * M + i + P - 1] < 0.12 || K[(j + P - 1) * M + i] < 0.12 || fromCentre(c) < 9000) continue;
      for (let o = 0; o < 4; o++) { if (R() > 0.6) continue; const f = new Float32Array(F * F + 1); let m = 0; for (let b = 0; b < F; b++) for (let a = 0; a < F; a++) { const [x, y] = turn(o, 2 + a * 4, 2 + b * 4), v = G[(j + y) * M + i + x]; f[b * F + a] = v; m += v; } f[F * F] = deep[c]; m /= F * F; const id = feat.length; feat.push(f); at.push([i, j, o]); buckets[Math.round(m * 40)].push(id); } } }
  console.log('pieces to choose from:', feat.length); let laid = 0;
  const known = new Uint8Array(M * M); for (let q = 0; q < M * M; q++) known[q] = K[q] > 0.03 ? 1 : 0;
  const tf = new Float32Array(F * F + 1), best = 48, bid = new Int32Array(best), bc = new Float32Array(best);
  for (let j = 0; j + P <= M; j += ST) for (let i = Math.floor(R() * ST); i + P <= M; i += ST) {
    let m = 0, mx = 0, all = 1; for (let b = 0; b < F; b++) for (let a = 0; a < F; a++) { const v = G[(j + 2 + b * 4) * M + i + 2 + a * 4]; tf[b * F + a] = v; m += v; mx = Math.max(mx, v); } m /= F * F; tf[F * F] = deep[(j + P / 2) * M + i + P / 2]; if (mx < 0.03) continue;
    for (let b = 0; b < P && all; b++) for (let a = 0; a < P; a++) if (!known[(j + b) * M + i + a]) { all = 0; break; } if (all) continue;
    bc.fill(1e9); let worst = 0, seen = 0; const k0 = Math.round(m * 40);
    for (let d = 0; d < 12 && (seen < 9000 || d < 2); d++) for (const k of d ? [k0 - d, k0 + d] : [k0]) { const list = buckets[k]; if (!list) continue; const step = Math.max(1, Math.floor(list.length / 6000)); for (let n = Math.floor(R() * step); n < list.length; n += step) { const id = list[n], f = feat[id]; let c = (used.get(id >> 3) ?? 0) * 0.03; seen++; for (let q = 0; q < F * F && c < bc[worst]; q++) { const t = f[q] - tf[q]; c += t * t; } { const t = f[F * F] - tf[F * F]; c += t * t * 3; } if (c < bc[worst]) { bc[worst] = c; bid[worst] = id; for (let q = 0; q < best; q++) if (bc[q] > bc[worst]) worst = q; } } }
    let pick = -1, low = 1e9; for (let n = 0; n < best; n++) { if (bc[n] >= 1e9) continue; const [x0, y0, o] = at[bid[n]]; let c = bc[n] * 1.5, s = 0, w = 0; for (let b = 0; b < P; b++) for (let a = 0; a < P; a++) { const q = (j + b) * M + i + a; if (!known[q]) continue; const [x, y] = turn(o, a, b), t = e[(y0 + y) * M + x0 + x] - e[q]; s += t * t; w++; } c += w ? s / w * 6 : 0; if (c < low) { low = c; pick = bid[n]; } }
    if (pick < 0) continue; used.set(pick >> 3, (used.get(pick >> 3) ?? 0) + 1); laid++; const [x0, y0, o] = at[pick];
    // the join with what lies there already runs where the two agree best, so no lamp is cut or doubled
    const px = (a, b) => { const [x, y] = turn(o, a, b); return (y0 + y) * M + x0 + x; }, err = (a, b) => { const q = (j + b) * M + i + a; return known[q] ? (e[px(a, b)] - e[q]) ** 2 + 1e-4 : 0; }, V = P - ST;
    const seam = side => { const cost = [], from = []; for (let s = 0; s < P; s++) { cost.push([]); from.push([]); for (let w = 0; w < V; w++) { let m = 0, f = w; if (s) { m = 1e9; for (const g of [w - 1, w, w + 1]) if (g >= 0 && g < V && cost[s - 1][g] < m) { m = cost[s - 1][g]; f = g; } } cost[s].push(m + (side ? err(s, w) : err(w, s))); from[s].push(f); } } let w = cost[P - 1].indexOf(Math.min(...cost[P - 1])); const path = []; for (let s = P - 1; s >= 0; s--) { path[s] = w; w = from[s][w]; } return path; };
    const left = seam(0), top = seam(1), put = []; for (let b = 0; b < P; b++) for (let a = 0; a < P; a++) { const q = (j + b) * M + i + a; if (known[q] && (K[q] > 0.03 || a < left[b] || b < top[a])) continue; put.push([q, px(a, b)]); }
    const col = put.map(([, p]) => [B[0][p], B[1][p], B[2][p]]); put.forEach(([q], n) => { const c = col[n]; for (let k = 0; k < 3; k++) B[k][q] = c[k]; Lw[q] = 0.25 * c[0] + 0.65 * c[1] + 0.10 * c[2]; e[q] = enc(Lw[q]); known[q] = 1; });
  }
  console.log('pieces laid:', laid);
  // the light of every district is the Black Marble's; well inside the photo it is the photo's own
  { Lw = lum(); const have = box(Lw, 6), wish = box(want, 3); for (let q = 0; q < M * M; q++) { const k = sm(0, 1, K[q]), r = (Math.min(4, Math.max(0.1, (wish[q] + 0.002) / (have[q] + 0.002))) * sm(0.012, 0.06, G[q])) ** (1 - k); for (let c = 0; c < 3; c++) B[c][q] *= r; have[q] = r; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i; if (ok[q] >= 1) continue; const x = ((i + 0.5) * CELL - HALF + H2 - OX) / C - 0.5, y = ((j + 0.5) * CELL - HALF + H2 - OZ) / C - 0.5, a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, o = b * M + a, f = g => (g[o] * (1 - u) + g[o + 1] * u) * (1 - v) + (g[o + M] * (1 - u) + g[o + M + 1] * u) * v, w = sm(0.03, 0.2, ok[q]), r = f(have); for (let c = 0; c < 3; c++) E[c][q] = E[c][q] * r * w + f(B[c]) * (1 - w); } }
  picture(B, M, 'night-country.jpg'); console.log('night-country.jpg', M, 'pixels,', C, 'm each');
}

/** Tokyo Bay on the same map, from the coastline: 1 = open water, soft at the shore. */
function water() {
  const f = new Float32Array(N * N), W = 2048, [x0, z0, x1, z1] = JSON.parse(fs.readFileSync(path.join(OUT, 'water.json'))).box, px = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(OUT, 'water.png'), '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1e8 });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = Math.floor(((i + 0.5) * CELL - HALF - x0) / (x1 - x0) * W), v = Math.floor(((j + 0.5) * CELL - HALF - z0) / (z1 - z0) * W); if (u >= 0 && v >= 0 && u < W && v < W) f[j * N + i] = px[v * W + u] / 255; }
  return blurred(f, 1.2);
}

/** Every lamp: where it stands, its colour, and its share of the light the photo shows for that spot. */
function lamps(E, L) {
  const tone = e => 1.2 * e / (1 + 1.2 * e), R = rng(20160101), S = blurred(L, 1.0), smp = (f, x, z) => { x = (x + HALF) / CELL - 0.5; z = (z + HALF) / CELL - 0.5; const i = Math.floor(x), j = Math.floor(z); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 0; const u = x - i, v = z - j, o = j * N + i; return (f[o] * (1 - u) + f[o + 1] * u) * (1 - v) + (f[o + N] * (1 - u) + f[o + N + 1] * u) * v; };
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
      const e = tone(smp(S, (x0 + x1) / 2, (z0 + z1) / 2)), want = len / 11 * (0.10 + 1.5 * Math.min(e, 1.2)) * (0.6 + H / 28); let n = Math.floor(want + R());
      while (n-- > 0) { const s = R(), nx = (z1 - z0) / len, nz = -(x1 - x0) / len, low = R() < 0.72, h = low ? 2.5 + R() * 2.5 : Math.min(H - 0.5, 4 + R() * H); add(x0 + (x1 - x0) * s + nx * 0.7, z0 + (z1 - z0) * s + nz * 0.7, (low ? 0.9 : 0.55) * (0.15 + 2.6 * R() ** 4) * (0.6 + 1.5 * Math.min(e, 1)), h, low ? 7 : 11, 4); } } }
  const nWall = out.length / 6 - nRoad;
  // everything else: homes, yards, car parks, small streets. Thick where the photo is bright, in rows as Tokyo's lanes are.
  const G = 620, home = (i, j) => { const a = rand(i * 157.3 + j * 311.9 + 5), b = rand(i * 269.5 + j * 183.3 + 9); return [(i + 0.15 + a * 0.7) * G, (j + 0.15 + b * 0.7) * G]; };
  const snap = (x, z) => { let best = 1e18, c; const gi = Math.floor(x / G), gj = Math.floor(z / G); for (let j = gj - 1; j <= gj + 1; j++) for (let i = gi - 1; i <= gi + 1; i++) { const h = home(i, j), d = (h[0] - x) ** 2 + (h[1] - z) ** 2; if (d < best) { best = d; c = [i, j, h]; } }
    const s = c[0] * 71.7 + c[1] * 37.3, th = rand(s) * Math.PI, co = Math.cos(th), si = Math.sin(th), A = 34 + 16 * rand(s + 1), B = 70 + 50 * rand(s + 2); let u = (x - c[2][0]) * co + (z - c[2][1]) * si, v = -(x - c[2][0]) * si + (z - c[2][1]) * co; const bend = 9 * Math.sin(u / 90 + s);
    if (R() < 0.66) { v = Math.round((v + bend) / A) * A - bend; u = Math.round(u / 24) * 24 + (R() - 0.5) * 9; } else { u = Math.round(u / B) * B; v = Math.round(v / 24) * 24 + (R() - 0.5) * 9; } return [c[2][0] + u * co - v * si + (R() - 0.5) * 4, c[2][1] + u * si + v * co + (R() - 0.5) * 4]; };
  // Close to the crossing you can see where each lamp stands, and lamps stand along streets and paths, not out on the grass. So a lamp far
  // from any mapped street moves to the nearest one or goes; parks keep a thin line along their paths.
  const Q = 64, NEAR = 4600, near = new Map(); for (let i = 0; i < roads.length; i += 6) { const x = roads[i], z = roads[i + 1], a = roads[i + 2], b = roads[i + 3]; if (Math.min(Math.hypot(x, z), Math.hypot(a, b)) > NEAR) continue;
    const L = Math.hypot(a - x, b - z), q = Math.ceil(L / 30) || 1, seen = new Set(); for (let s = 0; s <= q; s++) { const key = Math.floor((x + (a - x) * s / q) / Q) * 4096 + Math.floor((z + (b - z) * s / q) / Q); if (seen.has(key)) continue; seen.add(key); if (!near.has(key)) near.set(key, []); near.get(key).push(i); } }
  const street = (x, z) => { let best = 1e9, bx = 0, bz = 0; const gi = Math.floor(x / Q), gj = Math.floor(z / Q); for (let a = gi - 1; a <= gi + 1; a++) for (let b = gj - 1; b <= gj + 1; b++) for (const i of near.get(a * 4096 + b) || []) { const x0 = roads[i], z0 = roads[i + 1], dx = roads[i + 2] - x0, dz = roads[i + 3] - z0, s = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))), px = x0 + dx * s, pz = z0 + dz * s, d = Math.hypot(x - px, z - pz); if (d < best) { best = d; bx = px; bz = pz; } } return [best, bx, bz]; };
  let moved = 0, gone = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const e = tone(S[j * N + i]); if (e < 0.003) continue; const x = (i + 0.5) * CELL - HALF, z = (j + 0.5) * CELL - HALF, r = Math.hypot(x, z); if (r > RMAX) continue;
    let n = Math.floor((r < 2600 ? 500 : r < 5000 ? 1300 : r < 14000 ? 2100 : 1000) * (e / 0.2) ** 0.75 * CELL * CELL / 1e6 + R());
    while (n-- > 0) { let px = x + (R() - 0.5) * CELL, pz = z + (R() - 0.5) * CELL; if (r > 4300 && R() < 0.8) [px, pz] = snap(px, pz);
      if (r < 4300) { const [d, bx, bz] = street(px, pz), yard = d < 40 && R() < 0.95 * sm(1900, 3900, r); if (d > 11 && !yard) { if (d > 62 || R() < (r < 2250 ? 0.65 : 0.35)) { gone++; continue; } const o = 2.5 + 2 * R(); px = bx + (px - bx) / d * o; pz = bz + (pz - bz) / d * o; moved++; } }
      add(px, pz, 0.12 + 1.6 * R() ** 4 + (R() < 0.04 ? 6 * R() : 0), 5, 9, 5); }
  }
  // share out the light: each lamp gets its weight's part of what the photo shows there
  const W = new Float32Array(N * N), n = out.length / 6;
  for (let k = 0; k < n; k++) { const x = (out[k * 6] + HALF) / CELL - 0.5, z = (out[k * 6 + 1] + HALF) / CELL - 0.5, i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, o = j * N + i, w = out[k * 6 + 2]; W[o] += w * (1 - u) * (1 - v); W[o + 1] += w * u * (1 - v); W[o + N] += w * (1 - u) * v; W[o + N + 1] += w * u * v; }
  const D = blurred(W, 1.7), rr = Float32Array.from({ length: n }, (_, k) => Math.hypot(out[k * 6], out[k * 6 + 1])), order = Uint32Array.from({ length: n }, (_, k) => k).sort((a, b) => rr[a] - rr[b]);   // nearest the crossing first
  const T = { white: [0.90, 0.95, 1.0], green: [0.91, 1.0, 0.86], warm: [1.0, 0.80, 0.52], amber: [1.0, 0.62, 0.26], red: [1.0, 0.12, 0.05], blue: [0.35, 0.6, 1.0], pink: [1.0, 0.45, 0.6], cyan: [0.5, 0.92, 1.0] };
  const pick = k => { const u = R(), v = R(); if (k === 3) return u < 0.55 ? T.amber : u < 0.8 ? T.warm : T.white; if (k === 2) return u < 0.42 ? T.white : u < 0.78 ? T.warm : T.amber; if (k === 6) return v < 0.6 ? T.white : T.warm; if (k === 7) return T.red;
    if (k === 4 && u < 0.2) return [T.red, T.blue, T.pink, T.cyan, T.amber][Math.floor(v * 5)]; return u < 0.40 ? T.white : u < 0.58 ? T.green : u < 0.90 ? T.warm : T.amber; };
  const buf = Buffer.alloc(n * 16), pc = [0, 0, 0], t = [0, 0, 0]; let kept = 0, total = 0, cap = 0;
  for (const k of order) {
    const x = out[k * 6], z = out[k * 6 + 1], kind = out[k * 6 + 5], e = smp(S, x, z); if (e < 0.0025) continue;
    let P = out[k * 6 + 2] * e * CELL * CELL / Math.max(smp(D, x, z), 0.02); const top = kind === 5 ? 3800 : 3000; if (P > top) { P = top; cap++; }
    const c = pick(kind); if (kind === 7) P = Math.min(P, 220); else if (Math.min(...c) < 0.5) P = Math.min(P, c === T.red ? 130 : 450);      // coloured signs and tail lights stay small points
    for (let i = 0; i < 3; i++) t[i] = c[i] * Math.max(0.15, smp(E[i], x, z) / e / [1.08, 0.97, 0.89][i]) ** 0.8; const m = 0.25 * t[0] + 0.65 * t[1] + 0.10 * t[2], mx = Math.max(...t);
    P *= mx / m * (kind === 7 ? 0.35 : 1); total += P;                         // P goes with the colour scaled to a peak of 1
    const o = kept * 16; buf.writeFloatLE(x, o); buf.writeFloatLE(z, o + 4); for (let i = 0; i < 3; i++) buf[o + 8 + i] = Math.round(255 * Math.sqrt(t[i] / mx)); buf[o + 11] = Math.max(0, Math.min(255, Math.round((Math.log2(P) + 4) * 16)));
    buf[o + 12] = Math.min(255, Math.round(out[k * 6 + 3] * 2)); buf[o + 13] = out[k * 6 + 4]; buf[o + 14] = kind; buf[o + 15] = Math.floor(R() * 256); kept++;
  }
  fs.writeFileSync(path.join(OUT, 'night-lamps.bin'), buf.subarray(0, kept * 16)); console.log('lamps:', kept, 'moved to a street', moved, 'left out', gone, '(road', nRoad, 'wall', nWall, ') capped', cap, 'mean power', (total / kept).toFixed(1));
  const c = [500, 1000, 2600, 5000, 14000, 32000].map(q => { let a = 0; for (let k = 0; k < n; k++) if (rr[k] < q) a++; return `${q} m: ${a}`; }); console.log('within', c.join(', '));
}
