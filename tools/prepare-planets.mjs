// Makes the Earth, Moon and Pluto pictures in assets/large/planets/ from the raw downloads. Needs only Node and ffmpeg.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), R = p => path.join(ROOT, 'assets/raw', p), OUT = path.join(ROOT, 'assets/large/planets'); fs.mkdirSync(OUT, { recursive: true });
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { maxBuffer: 1 << 30 });
const rawRead = (src, pix, vf) => ff('-i', src, ...(vf ? ['-vf', vf] : []), '-f', 'rawvideo', '-pix_fmt', pix, 'pipe:1');
const rawWrite = (buf, w, h, pix, name, extra = []) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', pix, '-s', `${w}x${h}`, '-i', 'pipe:0', ...extra, '-frames:v', '1', path.join(OUT, name)], { input: buf, maxBuffer: 1 << 30 });

/** Baseline JPEG, one window of it, as RGB. The 21600 px night tile is larger than ffmpeg will decode. */
function jpegCrop(file, x0, y0, w, h) {
  const d = fs.readFileSync(file), Q = [], HD = [], HA = []; let i = 2, frame, restart = 0, scan;
  const ZZ = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
  const huff = (counts, syms) => { const look = new Int32Array(65536); let code = 0, k = 0; for (let l = 1; l <= 16; l++) { for (let n = 0; n < counts[l - 1]; n++, k++, code++) look.fill((l << 8) | syms[k], code << (16 - l), (code + 1) << (16 - l)); code <<= 1; } return look; };
  for (;;) {
    while (d[i] === 255 && d[i + 1] === 255) i++; const m = d[i + 1], L = d.readUInt16BE(i + 2); let p = i + 4; const end = i + 2 + L;
    if (m === 0xDB) while (p < end) { const pq = d[p] >> 4, id = d[p] & 15; p++; const t = new Float64Array(64); for (let k = 0; k < 64; k++) { t[ZZ[k]] = pq ? d.readUInt16BE(p) : d[p]; p += pq ? 2 : 1; } Q[id] = t; }
    else if (m === 0xC4) while (p < end) { const tc = d[p] >> 4, id = d[p] & 15; p++; const c = d.subarray(p, p + 16); p += 16; const n = c.reduce((a, b) => a + b, 0); (tc ? HA : HD)[id] = huff(c, d.subarray(p, p + n)); p += n; }
    else if (m === 0xC0 || m === 0xC1) frame = { H: d.readUInt16BE(p + 1), W: d.readUInt16BE(p + 3), comps: Array.from({ length: d[p + 5] }, (_, k) => ({ id: d[p + 6 + k * 3], s: d[p + 7 + k * 3], q: d[p + 8 + k * 3] })) };
    else if (m === 0xDD) restart = d.readUInt16BE(p);
    else if (m === 0xDA) { scan = Array.from({ length: d[p] }, (_, k) => ({ td: d[p + 2 + k * 2] >> 4, ta: d[p + 2 + k * 2] & 15 })); i = end; break; }
    else if (m === 0xC2) throw Error('progressive JPEG');
    i = end;
  }
  if (frame.comps.length !== 3 || frame.comps.some(c => c.s !== 0x11)) throw Error('expected 4:4:4');
  let bits = 0, cnt = 0;
  const fill = () => { while (cnt <= 16) { let b = 0; if (i < d.length) { b = d[i]; if (b === 255) { if (d[i + 1] === 0) i += 2; else b = 0; } else i++; } bits = (bits << 8) | b; cnt += 8; } };
  const sym = t => { fill(); const e = t[(bits >>> (cnt - 16)) & 0xFFFF]; cnt -= e >> 8; return e & 255; };
  const receive = n => { if (!n) return 0; fill(); cnt -= n; const v = (bits >>> cnt) & ((1 << n) - 1); return v < (1 << (n - 1)) ? v - (1 << n) + 1 : v; };
  const cos = new Float64Array(64); for (let x = 0; x < 8; x++) for (let u = 0; u < 8; u++) cos[x * 8 + u] = Math.cos((2 * x + 1) * u * Math.PI / 16) * (u ? 0.5 : Math.SQRT1_2 / 2);
  const planes = [0, 1, 2].map(() => new Uint8Array(w * h)), blk = new Float64Array(64), tmp = new Float64Array(64), dc = [0, 0, 0];
  const bw = Math.ceil(frame.W / 8), lastRow = Math.ceil((y0 + h) / 8), cx0 = x0 >> 3, cx1 = Math.ceil((x0 + w) / 8), cy0 = y0 >> 3; let left = restart;
  for (let by = 0; by < lastRow; by++) for (let bx = 0; bx < bw; bx++) {
    if (restart) { if (!left) { cnt = 0; bits = 0; while (!(d[i] === 255 && d[i + 1] >= 0xD0 && d[i + 1] <= 0xD7)) i++; i += 2; dc.fill(0); left = restart; } left--; }
    const want = by >= cy0 && bx >= cx0 && bx < cx1;
    for (let c = 0; c < 3; c++) {
      const q = Q[frame.comps[c].q], s = sym(HD[scan[c].td]); dc[c] += receive(s); if (want) { blk.fill(0); blk[0] = dc[c] * q[0]; }
      let flat = true; const ac = HA[scan[c].ta];
      for (let k = 1; k < 64; k++) { const rs = sym(ac), n = rs & 15, r = rs >> 4; if (!n) { if (r !== 15) break; k += 15; continue; } k += r; const v = receive(n); if (want) { blk[ZZ[k]] = v * q[ZZ[k]]; flat = false; } }
      if (!want) continue;
      if (!flat) for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) { let a = 0; for (let v = 0; v < 8; v++) a += cos[y * 8 + v] * blk[v * 8 + u]; tmp[y * 8 + u] = a; }
      const P = planes[c];
      for (let y = 0; y < 8; y++) { const oy = by * 8 + y - y0; if (oy < 0 || oy >= h) continue; for (let x = 0; x < 8; x++) { const ox = bx * 8 + x - x0; if (ox < 0 || ox >= w) continue; let a; if (flat) a = blk[0] / 8; else { a = 0; for (let u = 0; u < 8; u++) a += cos[x * 8 + u] * tmp[y * 8 + u]; } a += 128; P[oy * w + ox] = a < 0 ? 0 : a > 255 ? 255 : a + 0.5; } }
    }
  }
  const rgb = Buffer.alloc(w * h * 3);
  for (let k = 0; k < w * h; k++) { const Y = planes[0][k], cb = planes[1][k] - 128, cr = planes[2][k] - 128, c = (v, o) => rgb[k * 3 + o] = v < 0 ? 0 : v > 255 ? 255 : v + 0.5; c(Y + 1.402 * cr, 0); c(Y - 0.344136 * cb - 0.714136 * cr, 1); c(Y + 1.772 * cb, 2); }
  return rgb;
}
/** Black Marble is a colour picture: dark blue land and sea with yellow-white lamps on top. Keep only the lamps. */
function lamps(rgb, n) { const out = Buffer.alloc(n); for (let k = 0; k < n; k++) { const r = rgb[k * 3], g = rgb[k * 3 + 1], b = rgb[k * 3 + 2]; const v = (r * 0.55 + g * 0.45) - 0.42 * b - 9; out[k] = v <= 0 ? 0 : Math.min(255, v * 1.45); } return out; }
const only = process.argv[2], step = (name, f) => { if (only && !name.startsWith(only)) return; const t = Date.now(); f(); console.log(name, ((Date.now() - t) / 1000).toFixed(1), 's'); };

// Japan and its seas at the full 500 m: 122E to 152E, 22N to 50N.
step('japan', () => { const w = 7200, h = 6720, rgb = jpegCrop(R('night/BlackMarble_2016_D1.jpg'), (122 - 90) * 240, (90 - 50) * 240, w, h); rawWrite(lamps(rgb, w * h), w, h, 'gray', 'night-japan.jpg', ['-q:v', '2']); });
step('world', () => { const w = 8192, h = 4096, rgb = rawRead(R('night/BlackMarble_2016_3km.jpg'), 'rgb24', `scale=${w}:${h}:flags=area`); rawWrite(lamps(rgb, w * h), w, h, 'gray', 'night-world.jpg', ['-q:v', '2']); });
step('water', () => ff('-i', R('planets/8k_earth_specular_map.tif'), '-vf', 'scale=4096:2048:flags=area,format=gray', '-q:v', '2', path.join(OUT, 'water.jpg')));
step('clouds', () => ff('-i', R('planets/8k_earth_clouds.jpg'), '-vf', 'format=gray', '-q:v', '2', path.join(OUT, 'clouds.jpg')));
step('moon', () => { ff('-i', R('moon/lroc_color_16bit_srgb_4k.tif'), '-vf', 'scale=2048:1024:flags=area,format=rgb24', '-q:v', '2', path.join(OUT, 'moon.jpg')); ff('-i', R('moon/ldem_16_uint.tif'), '-vf', 'scale=2048:1024:flags=area', '-f', 'rawvideo', '-pix_fmt', 'gray16le', path.join(OUT, 'moon-height.bin')); });
// Pluto: New Horizons never saw the far south (black in the map). Fill it with the colour of nearby latitudes and a soft, mottled grain.
step('pluto', () => {
  const w = 4096, h = 2048, a = Buffer.from(rawRead(R('pluto/PIA11707.jpg'), 'rgb24', `scale=${w}:${h}:flags=area`));
  // How much of the neighbourhood really was photographed (box blur of the mask), so the join is feathered.
  const S = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { const k = (y * w + x) * 3; row += a[k] + a[k + 1] + a[k + 2] >= 36 ? 1 : 0; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row; } }
  const cover = (x, y, r) => { const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1), W = w + 1; return (S[y1 * W + x1] - S[y0 * W + x1] - S[y1 * W + x0] + S[y0 * W + x0]) / ((x1 - x0) * (y1 - y0)); };
  const mean = [[], [], []];
  { const m = [0, 1, 2].map(() => new Float64Array(w)); for (let x = 0; x < w; x++) { const s = [0, 0, 0]; let n = 0; for (let y = Math.floor(h * 0.5); y < h * 0.66; y += 3) { const k = (y * w + x) * 3; if (a[k] + a[k + 1] + a[k + 2] < 36) continue; n++; for (let c = 0; c < 3; c++) s[c] += a[k + c]; } for (let c = 0; c < 3; c++) m[c][x] = n ? s[c] / n : 100; }
    for (let c = 0; c < 3; c++) { const o = new Float64Array(w), r = 420; for (let x = 0; x < w; x++) { let s = 0, t = 0; for (let k = -r; k <= r; k += 6) { const g = 1 - Math.abs(k) / (r + 1); s += m[c][(x + k + w) % w] * g; t += g; } o[x] = s / t; } mean[c] = o; } }
  const hash = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), s = f(z - k), m = (p, q, t) => p + (q - p) * t; return m(m(m(hash(i, j, k), hash(i + 1, j, k), u), m(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), m(m(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), m(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), s); };
  for (let y = Math.floor(h * 0.55); y < h; y++) { const la = Math.PI * (0.5 - (y + 0.5) / h); for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 3, c0 = cover(x, y, 70), t0 = Math.max(0, Math.min(1, (c0 - 0.62) / 0.36)), alpha = a[k] + a[k + 1] + a[k + 2] < 36 ? 0 : t0 * t0 * (3 - 2 * t0); if (alpha >= 1) continue;
    const lo = 2 * Math.PI * x / w, X = Math.cos(la) * Math.cos(lo), Y = Math.cos(la) * Math.sin(lo), Z = Math.sin(la);
    let n = 0, amp = 0.5, f = 5; for (let o = 0; o < 6; o++, f *= 2.3, amp *= 0.62) n += (noise(X * f + 11, Y * f + 5, Z * f + 3) - 0.5) * amp;
    const deep = Math.max(0, Math.min(1, (-la - 0.5) * 1.6)), grey = (mean[0][x] + mean[1][x] + mean[2][x]) / 3;
    for (let c = 0; c < 3; c++) { const fill = (mean[c][x] * (1 - 0.5 * deep) + grey * 0.5 * deep) * (1 + n * 0.85) * (1 - 0.18 * deep); a[k + c] = Math.max(0, Math.min(255, a[k + c] * alpha + fill * (1 - alpha))); }
  } }
  rawWrite(a, w, h, 'rgb24', 'pluto.jpg', ['-q:v', '2']);
});

// Vesta: the model file carries a real picture mosaic from the Dawn spacecraft with the sunlight still in it. In every part of it
// the Sun stood in the east at about 27 degrees south, so the shading can be turned back into heights (linear shape from shading),
// and what the relief does not explain is kept as surface tone. Out: heights (16-bit, 2 m steps) and tone.
step('vesta', () => {
  const b = fs.readFileSync(R('asteroids/Vesta_1_100.glb')), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl).toString()), v = j.bufferViews[j.images[1].bufferView], at = 28 + jl + (v.byteOffset ?? 0);
  const w = 2048, h = 1024, png = path.join(OUT, 'vesta.tmp.png'); fs.writeFileSync(png, b.subarray(at, at + v.byteLength)); const I = rawRead(png, 'gray', `scale=${w}:${h}:flags=area`); fs.rmSync(png);
  const D = Math.PI / 180, lat = y => 90 - (y + 0.5) / h * 180, sm = (a, b, x) => { const s = Math.max(0, Math.min(1, (x - a) / (b - a))); return s * s * (3 - 2 * s); };
  // Local mean (box blur twice, round on the globe) -> shading as a fraction of it.
  const blur = (src, rad) => { let a = Float64Array.from(src); for (let k = 0; k < 2; k++) { const S = new Float64Array((w * 3 + 1)), o = new Float64Array(w * h);
      for (let y = 0; y < h; y++) { const r = Math.min(900, Math.round(rad / Math.max(Math.cos(lat(y) * D), 0.05))); for (let x = 0; x < w * 3; x++) S[x + 1] = S[x] + a[y * w + x % w]; for (let x = 0; x < w; x++) o[y * w + x] = (S[x + w + r + 1] - S[x + w - r]) / (2 * r + 1); }
      for (let x = 0; x < w; x++) { const C = new Float64Array(h + 1); for (let y = 0; y < h; y++) C[y + 1] = C[y] + o[y * w + x]; for (let y = 0; y < h; y++) { const p = Math.max(0, y - rad), q = Math.min(h, y + rad + 1); a[y * w + x] = (C[q] - C[p]) / (q - p); } } } return a; };
  const mean = blur(I, 26), d = new Float64Array(w * h); for (let k = 0; k < w * h; k++) d[k] = Math.max(-0.85, Math.min(1.1, I[k] / Math.max(mean[k], 12) - 1));
  const fft = (re, im, n, inv) => { for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let L = 2; L <= n; L <<= 1) { const a = (inv ? 2 : -2) * Math.PI / L; for (let k = 0; k < L / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k); for (let i = k; i < n; i += L) { const m = i + L / 2, x = re[m] * c - im[m] * s, y = re[m] * s + im[m] * c; re[m] = re[i] - x; im[m] = im[i] - y; re[i] += x; im[i] += y; } } } };
  const fft2 = (re, im, inv) => { for (let y = 0; y < h; y++) fft(re.subarray(y * w, y * w + w), im.subarray(y * w, y * w + w), w, inv); const a = new Float64Array(h), c = new Float64Array(h); for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) { a[y] = re[y * w + x]; c[y] = im[y * w + x]; } fft(a, c, h, inv); for (let y = 0; y < h; y++) { re[y * w + x] = a[y]; im[y * w + x] = c[y]; } } };
  const Fr = Float64Array.from(d), Fi = new Float64Array(w * h); fft2(Fr, Fi, false);
  const H = new Float64Array(w * h), E = new Float64Array(w * h), KMPX = 2 * Math.PI * 262 / w, STEP = 9, dec = -27 * D, hour = 50 * D;
  for (let c = -76.5; c < 80; c += STEP) {                                   // one pass per belt of latitude, blended
    const p = c * D, se = Math.cos(dec) * Math.sin(hour), sn = Math.sin(dec) * Math.cos(p) - Math.cos(dec) * Math.sin(p) * Math.cos(hour), sz = Math.max(0.3, Math.sin(dec) * Math.sin(p) + Math.cos(dec) * Math.cos(p) * Math.cos(hour)), g = 0.8 / sz, cp = Math.max(Math.cos(p), 0.15);
    const hr = new Float64Array(w * h), hi = new Float64Array(w * h), er = new Float64Array(w * h), ei = new Float64Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fx = 2 * Math.PI * (x < w / 2 ? x : x - w) / w / (KMPX * cp), fy = -2 * Math.PI * (y < h / 2 ? y : y - h) / h / KMPX, D0 = -g * (se * fx + sn * fy), k2 = fx * fx + fy * fy;       // shading = i * D0 * height
      const n = D0 * D0 + 0.10 * g * g * k2 * (se * se + sn * sn) + 1e-4, k = y * w + x, a = Fr[k], b2 = Fi[k]; if (!k) continue;
      hr[k] = D0 * b2 / n; hi[k] = -D0 * a / n; er[k] = a * (1 - D0 * D0 / n); ei[k] = b2 * (1 - D0 * D0 / n); }
    fft2(hr, hi, true); fft2(er, ei, true);
    for (let y = 0; y < h; y++) { const wt = Math.max(0, 1 - Math.abs(lat(y) - c) / STEP); if (wt) for (let x = 0; x < w; x++) { H[y * w + x] += wt * hr[y * w + x] / (w * h); E[y * w + x] += wt * er[y * w + x] / (w * h); } }
  }
  // The far north lay in winter darkness, and the pole rows are badly stretched: fade the relief out there.
  const row = new Float64Array(h); for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) s += mean[y * w + x]; row[y] = s / w; }
  const out = Buffer.alloc(w * h * 2), tone = Buffer.alloc(w * h); let lo = 0, hi = 0, s2 = 0;
  for (let y = 0; y < h; y++) { const l = lat(y), ok = sm(56, 40, l) * sm(-84, -72, l); for (let x = 0; x < w; x++) { const k = y * w + x, z = H[k] * ok; lo = Math.min(lo, z); hi = Math.max(hi, z); s2 += z * z;
    out.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(z * 500))), k * 2);
    const big = Math.max(-0.25, Math.min(0.25, (mean[k] / row[y] - 1) * sm(45, 10, l) * sm(-75, -50, l))), fine = Math.max(-0.35, Math.min(0.35, E[k])) * ok; tone[k] = Math.max(0, Math.min(255, Math.round(128 * (1 + big) * (1 + fine)))); } }
  console.log('  relief km', lo.toFixed(2), hi.toFixed(2), 'rms', Math.sqrt(s2 / w / h).toFixed(3));
  fs.writeFileSync(path.join(OUT, 'vesta-height.bin'), out); rawWrite(tone, w, h, 'gray', 'vesta-tone.jpg', ['-q:v', '2']);
});
