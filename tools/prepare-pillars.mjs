// Turns the Hubble and Webb pillar photos into the pieces the pillars zone draws:
//   hubble.jpg / webb.jpg  star-free colour of the pillar area      mask.png  where the pillars are
//   bg_hubble.jpg / bg_webb.jpg  the sky behind, pillars painted out  geo.json  depth and thickness of the gas
//   stars.json  every star lifted out of both photos
// Run: node tools/prepare-pillars.mjs        (needs ffmpeg; no packages)
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync, spawnSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), RAW = path.join(ROOT, 'assets/raw/pillars'), OUT = path.join(ROOT, 'assets/large/pillars');
fs.mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), log = s => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), s);

// ---------- images ----------
const read = (file, w, h) => ({ w, h, d: execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(RAW, file), '-vf', `scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 30 }) });
const write = (name, w, h, data, fmt = 'rgb24') => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', fmt, '-s', `${w}x${h}`, '-i', '-', ...(name.endsWith('jpg') ? ['-q:v', '2', '-pix_fmt', 'yuvj444p'] : []), path.join(OUT, name)], { input: data, maxBuffer: 1 << 28 }); if (r.status) throw Error(String(r.stderr)); };
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const smooth = (a, b, x) => { const s = clamp((x - a) / (b - a)); return s * s * (3 - 2 * s); };
/** Bilinear sample of an rgb image with mirrored edges. */
const sample = (im, x, y, o) => {
  const mir = (v, n) => { const p = 2 * (n - 1); v = Math.abs(v) % p; return v > n - 1 ? p - v : v; };
  x = mir(x, im.w); y = mir(y, im.h); const x0 = x | 0, y0 = y | 0, x1 = Math.min(x0 + 1, im.w - 1), y1 = Math.min(y0 + 1, im.h - 1), fx = x - x0, fy = y - y0, d = im.d;
  for (let c = 0; c < 3; c++) o[c] = (d[(y0 * im.w + x0) * 3 + c] * (1 - fx) + d[(y0 * im.w + x1) * 3 + c] * fx) * (1 - fy) + (d[(y1 * im.w + x0) * 3 + c] * (1 - fx) + d[(y1 * im.w + x1) * 3 + c] * fx) * fy;
  return o;
};

// ---------- filters ----------
/** Sliding minimum or maximum, separable. */
function morph(src, w, h, r, max) {
  const out = new Float32Array(w * h), tmp = new Float32Array(w * h), q = new Int32Array(Math.max(w, h) + 1);
  const run = (from, to, base, step, n) => { let head = 0, tail = 0; for (let i = 0; i < n + r; i++) { if (i < n) { const v = from[base + i * step]; while (tail > head && (max ? from[base + q[tail - 1] * step] <= v : from[base + q[tail - 1] * step] >= v)) tail--; q[tail++] = i; } const c = i - r; if (c >= 0) { while (q[head] < c - r) head++; to[base + c * step] = from[base + q[head] * step]; } } };
  for (let y = 0; y < h; y++) run(src, tmp, y * w, 1, w);
  for (let x = 0; x < w; x++) run(tmp, out, x, w, h);
  return out;
}
/** Box average of radius r. */
function box(src, w, h, r) {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h), col = new Float64Array(w);
  for (let y = 0; y < h; y++) { const o = y * w; let s = 0, n = 0; for (let x = 0; x < r && x < w; x++) { s += src[o + x]; n++; } for (let x = 0; x < w; x++) { if (x + r < w) { s += src[o + x + r]; n++; } if (x - r - 1 >= 0) { s -= src[o + x - r - 1]; n--; } tmp[o + x] = s / n; } }
  let n = 0; for (let y = 0; y < r && y < h; y++) { for (let x = 0; x < w; x++) col[x] += tmp[y * w + x]; n++; }
  for (let y = 0; y < h; y++) { if (y + r < h) { for (let x = 0; x < w; x++) col[x] += tmp[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { for (let x = 0; x < w; x++) col[x] -= tmp[(y - r - 1) * w + x]; n--; } for (let x = 0; x < w; x++) out[y * w + x] = col[x] / n; }
  return out;
}
const blur = (a, w, h, r) => box(box(box(a, w, h, r), w, h, r), w, h, r);
/** Push-pull inpainting: fills every pixel whose weight is 0 from its surroundings. img: rgb bytes, changed in place. */
function inpaint(img, w, h, known) {
  const levels = [{ w, h, c: new Float32Array(w * h * 3), a: new Float32Array(w * h) }];
  { const l = levels[0]; for (let i = 0; i < w * h; i++) if (known[i] > 0) { l.a[i] = known[i]; for (let k = 0; k < 3; k++) l.c[i * 3 + k] = img[i * 3 + k]; } }
  while (levels.at(-1).w > 1 || levels.at(-1).h > 1) {
    const p = levels.at(-1), W = Math.max(1, p.w + 1 >> 1), H = Math.max(1, p.h + 1 >> 1), l = { w: W, h: H, c: new Float32Array(W * H * 3), a: new Float32Array(W * H) };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, r = 0, g = 0, b = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const X = Math.min(p.w - 1, x * 2 + i), Y = Math.min(p.h - 1, y * 2 + j), q = Y * p.w + X, a = p.a[q]; s += a; r += p.c[q * 3] * a; g += p.c[q * 3 + 1] * a; b += p.c[q * 3 + 2] * a; } const o = y * W + x; if (s > 0) { l.c[o * 3] = r / s; l.c[o * 3 + 1] = g / s; l.c[o * 3 + 2] = b / s; l.a[o] = Math.min(1, s); } }
    levels.push(l);
  }
  for (let n = levels.length - 2; n >= 0; n--) {
    const l = levels[n], p = levels[n + 1];
    for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) { const o = y * l.w + x, a = l.a[o]; if (a >= 1) continue; const fx = clamp((x - 0.5) / 2, 0, p.w - 1), fy = clamp((y - 0.5) / 2, 0, p.h - 1), x0 = fx | 0, y0 = fy | 0, x1 = Math.min(p.w - 1, x0 + 1), y1 = Math.min(p.h - 1, y0 + 1), u = fx - x0, v = fy - y0;
      for (let k = 0; k < 3; k++) { const up = (p.c[(y0 * p.w + x0) * 3 + k] * (1 - u) + p.c[(y0 * p.w + x1) * 3 + k] * u) * (1 - v) + (p.c[(y1 * p.w + x0) * 3 + k] * (1 - u) + p.c[(y1 * p.w + x1) * 3 + k] * u) * v; l.c[o * 3 + k] = l.c[o * 3 + k] * a + up * (1 - a); } }
  }
  const l = levels[0]; for (let i = 0; i < w * h; i++) if (known[i] < 1) for (let k = 0; k < 3; k++) img[i * 3 + k] = l.c[i * 3 + k] + 0.5;
}

// ---------- stars ----------
/** Finds compact bright points, paints them out of im, and returns them in image pixels. big: hand-listed spiked stars [x,y,core radius,spike length,spike angles]. */
function liftStars(im, { thresh, radius, big = [], halo = 0.75, keep = () => true }) {
  const { w, h, d } = im, L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = (d[i * 3] * 0.35 + d[i * 3 + 1] * 0.45 + d[i * 3 + 2] * 0.2) / 255;
  const open = morph(morph(L, w, h, radius, false), w, h, radius, true), top = new Float32Array(w * h); for (let i = 0; i < w * h; i++) top[i] = L[i] - open[i];
  const seen = new Uint8Array(w * h), known = new Float32Array(w * h).fill(1), stars = [], stack = [];
  const paint = (cx, cy, r) => { for (let y = Math.max(0, cy - r | 0); y <= Math.min(h - 1, cy + r + 1 | 0); y++) for (let x = Math.max(0, cx - r | 0); x <= Math.min(w - 1, cx + r + 1 | 0); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) known[y * w + x] = 0; };
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || top[s] < thresh) continue;
    stack.length = 0; stack.push(s); seen[s] = 1; const px = [];
    while (stack.length) { const i = stack.pop(); px.push(i); if (px.length > 1500) break; const x = i % w, y = i / w | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (!seen[j] && top[j] >= thresh * 0.6) { seen[j] = 1; stack.push(j); } } }
    if (px.length < 2 || px.length > radius * radius * 3.5) continue;
    let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, sx = 0, sy = 0, sw = 0, c = [0, 0, 0], peak = 0;
    for (const i of px) { const x = i % w, y = i / w | 0, v = top[i]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sx += x * v; sy += y * v; sw += v; for (let k = 0; k < 3; k++) c[k] += d[i * 3 + k] * v; peak = Math.max(peak, v); }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1; if (Math.max(bw, bh) / Math.min(bw, bh) > 1.9 || px.length / (bw * bh) < 0.42) continue;
    const m = Math.max(...c) || 1; if (!keep(c.map(v => v / m), sx / sw, sy / sw, peak, px.length / (bw * bh), Math.max(bw, bh) / Math.min(bw, bh))) continue; stars.push({ x: sx / sw, y: sy / sw, c: c.map(v => v / m), f: sw / 1, peak, spike: 0 });
    paint(sx / sw, sy / sw, Math.max(bw, bh) * halo + 3);
  }
  for (const [cx, cy, r, len, angles] of big) {
    let c = [0, 0, 0], n = 0; for (let y = cy - r * 0.6 | 0; y < cy + r * 0.6; y++) for (let x = cx - r * 0.6 | 0; x < cx + r * 0.6; x++) if (x >= 0 && y >= 0 && x < w && y < h) { for (let k = 0; k < 3; k++) c[k] += d[(y * w + x) * 3 + k]; n++; }
    const m = Math.max(...c) || 1; for (let i = stars.length - 1; i >= 0; i--) if (Math.hypot(stars[i].x - cx, stars[i].y - cy) < r * 1.3) stars.splice(i, 1);
    stars.push({ x: cx, y: cy, c: c.map(v => v / m), f: r * r * 0.14, peak: 1, spike: len });
    paint(cx, cy, r);
    for (const a of angles) for (let s = r * 0.7; s < len; s += 1.5) paint(cx + Math.cos(a) * s, cy + Math.sin(a) * s, Math.max(2.2, r * 0.16 * (1 - s / len)));
  }
  inpaint(d, w, h, known);
  return stars;
}

// ---------- the Hubble frame ----------
// All layout is in "ref" pixels: the Hubble photo scaled to 1534 x 1600. 220 ref px = 1 light year.
const RW = 1534, RH = 1600, DEG = Math.PI / 180;
log('reading Hubble');
const HS = 3, hub = read('hubble_heic1501a.jpg', RW * HS, RH * HS);
const spikes4 = [45, 135, 225, 315].map(a => a * DEG);
const hubBig = [[161, 427, 44, 205], [470, 80, 25, 95], [632, 591, 34, 125], [625, 505, 17, 40], [365, 68, 16, 34], [405, 151, 16, 34], [1068, 127, 16, 34], [1013, 194, 18, 40], [112, 262, 12, 26], [245, 462, 15, 30], [293, 437, 15, 30], [800, 1507, 10, 28], [1437, 1397, 10, 30], [1350, 1186, 9, 22], [1491, 1086, 8, 20], [177, 562, 9, 22], [288, 1470, 8, 20]].map(([x, y, r, l]) => [x * HS, y * HS, r * HS, l * HS, spikes4]);
// The red newborn star and the lit knots at the middle pillar's head are gas, not stars to be lifted.
const knot = (x, y) => Math.hypot(x / HS - 892, y / HS - 478) < 48;
// Two passes: mid-sized pink and orange stars first (colour test keeps gas knots), then the pinpoints.
const hubStars = [...liftStars(hub, { thresh: 0.17, radius: 20, big: hubBig, halo: 1.0, keep: (c, x, y, peak, fill, long) => c[0] > 0.95 && c[2] > 0.25 && peak > 0.27 && fill > 0.55 && long < 1.45 && !knot(x, y) }), ...liftStars(hub, { thresh: 0.14, radius: 8, halo: 1.0, keep: (c, x, y) => !knot(x, y) })].map(s => ({ ...s, x: s.x / HS, y: s.y / HS, f: s.f / (HS * HS), spike: s.spike / HS }));
log(`Hubble stars lifted: ${hubStars.length}`);

// ---------- pillar outline ----------
const crop = (ox, oy, list) => list.map(([x, y]) => [ox + x / 2, oy + y / 2]);
const A = crop(350, 150, [[140, 990], [150, 900], [165, 850], [155, 780], [130, 770], [100, 745], [110, 710], [140, 670], [140, 620], [150, 560], [170, 520], [185, 470], [200, 420], [195, 380], [165, 345], [185, 310], [215, 270], [260, 262], [300, 245], [350, 215], [400, 195], [420, 172], [460, 160], [500, 140], [540, 118], [580, 112], [600, 95], [592, 140], [622, 150], [650, 175], [680, 200], [720, 220], [742, 250], [736, 300], [718, 322], [725, 355], [700, 345], [670, 375], [640, 420], [600, 440], [580, 400], [560, 390], [540, 400], [520, 440], [525, 480], [510, 520], [480, 560], [470, 620], [505, 650], [500, 682], [480, 720], [470, 760], [430, 830], [408, 870], [400, 895]]);
const outline = [
  [268, 1915], [322, 1842], [306, 1775], [352, 1712], [338, 1655], [355, 1600], ...crop(300, 1150, [[150, 820], [210, 700], [250, 620], [270, 540], [270, 450], [280, 360], [262, 300], [258, 222], [240, 180], [252, 145], [300, 140], [332, 170], [352, 220], [400, 250], [440, 300], [485, 320], [545, 330], [580, 352]]),
  [578, 1300], [545, 1250], [500, 1200], [430, 1195], [372, 1188],
  [370, 1145], [368, 1100], [352, 1050], [365, 1000], [355, 955], [375, 930], [375, 890], [395, 830], [410, 800], [385, 795], [415, 775], [420, 725], [430, 700], [440, 655],
  ...A,
  [555, 600], [575, 590], [595, 583], [600, 586], [598, 615], [575, 648],
  [550, 705], [590, 690], [610, 668], [625, 662], [637, 672], [634, 690], [652, 716], [648, 750], [625, 772], [605, 806], [596, 836], [620, 848], [660, 866], [675, 900], [700, 930], [725, 934],
  [732, 885], [760, 840], [765, 800],
  ...crop(700, 380, [[150, 800], [140, 680], [110, 592], [150, 522], [180, 498], [208, 478], [214, 430], [200, 400], [232, 350], [250, 300], [292, 228], [340, 180], [372, 130], [410, 94], [450, 88], [482, 100], [478, 140], [497, 170], [495, 240], [527, 300], [505, 352], [480, 420], [450, 470], [430, 520], [424, 600], [430, 720], [437, 782], [520, 800], [560, 778], [600, 788], [640, 750], [660, 680], [666, 580], [700, 553], [736, 560], [746, 600], [800, 610], [812, 660], [790, 720], [760, 782], [730, 850], [726, 900]]),
  [1060, 850], [1080, 885], [1115, 900], [1122, 940], [1100, 942], [1090, 990], [1065, 1010], [1050, 1050], [1045, 1100], [1030, 1140], [1018, 1190],
  [1012, 1192], [1022, 1225], [1050, 1248], [1090, 1256], [1082, 1300], [1070, 1325], [1050, 1360], [1065, 1405], [1046, 1430], [1050, 1500], [1055, 1550], [1080, 1600], [1122, 1668], [1104, 1724], [1158, 1786], [1150, 1850], [1205, 1915],
];
const globules = [
  [[1350, 1406], [1366, 1404], [1372, 1440], [1385, 1455], [1390, 1490], [1370, 1500], [1352, 1515], [1340, 1490], [1345, 1465], [1356, 1445]],
  [[1108, 1425], [1120, 1423], [1120, 1450], [1112, 1488], [1105, 1485], [1114, 1450]],
  [[1192, 1402], [1208, 1368], [1216, 1370], [1200, 1398], [1197, 1418]],
  [[343, 706], [355, 705], [350, 730], [330, 757], [325, 750], [340, 728]],
];
function fillPoly(mask, W, H, poly, s, v = 1) {
  const p = poly.map(([x, y]) => [x * s, y * s]);
  for (let y = 0; y < H; y++) { const xs = []; for (let i = 0; i < p.length; i++) { const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length]; if ((ay <= y + .5) !== (by <= y + .5)) xs.push(ax + (y + .5 - ay) / (by - ay) * (bx - ax)); }
    xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.round(xs[i])); x < Math.min(W, Math.round(xs[i + 1])); x++) mask[y * W + x] = v; }
}

// The pillar area runs 320 ref px below the photo, so the base can fade out instead of stopping at a straight edge.
const CH = 1920, MS = 2560 / RW, MW = 2560, MH = Math.round(CH * MS);
/** Colour of the pillar area at a ref position; below the photo it mirrors upward, gently bent so no mirror line shows. */
const coreRef = (u, v, o) => { if (v > RH - 1) { const k = v - (RH - 1); u += Math.sin(v * 0.017) * Math.min(k, 60) * 0.3; v = RH - 1 - k; } return sample(hub, u * HS, v * HS, o); };
log('matting');
const guide = new Uint8Array(MW * MH * 3); { const o = [0, 0, 0]; for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { coreRef((x + .5) / MS, (y + .5) / MS, o); guide.set(o.map(v => v + 0.5 | 0), (y * MW + x) * 3); } }
const poly = new Float32Array(MW * MH); fillPoly(poly, MW, MH, outline, MS); for (const g of globules) fillPoly(poly, MW, MH, g, MS);
// Guided filter (colour guide): pulls the hand-traced edge onto the true edge in the photo.
function guided(p, r, eps) {
  const n = MW * MH, I = [0, 1, 2].map(k => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = guide[i * 3 + k] / 255; return a; });
  const mul = (a, b) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i] * b[i]; return o; }, mean = a => box(a, MW, MH, r);
  const mI = I.map(mean), mp = mean(p), cov = I.map((c, k) => { const m = mean(mul(c, p)); for (let i = 0; i < n; i++) m[i] -= mI[k][i] * mp[i]; return m; });
  const pairs = [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2], [2, 2]], V = pairs.map(([a, b]) => { const m = mean(mul(I[a], I[b])); for (let i = 0; i < n; i++) m[i] -= mI[a][i] * mI[b][i]; if (a === b) for (let i = 0; i < n; i++) m[i] += eps; return m; });
  const ak = [new Float32Array(n), new Float32Array(n), new Float32Array(n)], bb = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = V[0][i], b = V[1][i], c = V[2][i], d = V[3][i], e = V[4][i], f = V[5][i];
    const A0 = d * f - e * e, B0 = c * e - b * f, C0 = b * e - c * d, D0 = a * f - c * c, E0 = b * c - a * e, F0 = a * d - b * b, det = a * A0 + b * B0 + c * C0 || 1e-9, x = cov[0][i], y = cov[1][i], z = cov[2][i];
    ak[0][i] = (A0 * x + B0 * y + C0 * z) / det; ak[1][i] = (B0 * x + D0 * y + E0 * z) / det; ak[2][i] = (C0 * x + E0 * y + F0 * z) / det; bb[i] = mp[i] - ak[0][i] * mI[0][i] - ak[1][i] * mI[1][i] - ak[2][i] * mI[2][i]; }
  const ma = ak.map(mean), mb = mean(bb), q = new Float32Array(n);
  for (let i = 0; i < n; i++) q[i] = ma[0][i] * I[0][i] + ma[1][i] * I[1][i] + ma[2][i] * I[2][i] + mb[i];
  return q;
}
const q = guided(poly, 16, 6e-4);
const inner = morph(poly, MW, MH, 24, false), outer = morph(poly, MW, MH, 16, true);
const matte = new Float32Array(MW * MH); for (let i = 0; i < MW * MH; i++) matte[i] = inner[i] > 0.5 ? 1 : outer[i] < 0.5 ? 0 : smooth(0.4, 0.8, q[i]);
{ const b = new Uint8Array(MW * MH); for (let i = 0; i < b.length; i++) b[i] = matte[i] * 255 + 0.5; write('mask.png', MW, MH, b, 'gray'); }

// ---------- depth and thickness ----------
log('depth');
const GS = 1024 / RW, GW = 1024, GH = Math.round(CH * GS), n = GW * GH;
const shrink = (a) => { const o = new Float32Array(n); for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let s = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) s += a[Math.min(MH - 1, ((y + (j + .5) / 3) / GH * MH) | 0) * MW + Math.min(MW - 1, ((x + (i + .5) / 3) / GW * MW) | 0)]; o[y * GW + x] = s / 9; } return o; };
const M = shrink(matte);
// Signed distance to the outline, ref px (positive inside).
function dist(inside) {
  const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = inside(i) ? 1e6 : 0;
  const pass = (dir) => { for (let k = 0; k < n; k++) { const i = dir > 0 ? k : n - 1 - k, x = i % GW, y = i / GW | 0; if (!d[i]) continue; for (const [dx, dy, c] of [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.4142], [1, -1, 1.4142]]) { const X = x + dx * dir, Y = y + dy * dir; if (X >= 0 && Y >= 0 && X < GW && Y < GH) d[i] = Math.min(d[i], d[Y * GW + X] + c); } } };
  pass(1); pass(-1); pass(1); return d;
}
const din = dist(i => M[i] > 0.5), dout = dist(i => M[i] <= 0.5), sdf = new Float32Array(n); for (let i = 0; i < n; i++) sdf[i] = (din[i] - dout[i]) / GS;
// Each part of the cloud: outline, depth toward Earth (ly) at its bottom and top, greatest half-thickness (ly), opacity.
// The left and right pillars point away from us and the middle one tips toward us; the base is nearest.
const parts = [
  { p: [[300, 0], [800, 0], [800, 640], [640, 900], [300, 900]], z: [900, -0.1, 200, -0.75], r: 0.42, o: 1 },
  { p: [[300, 790], [520, 760], [700, 900], [760, 1150], [600, 1210], [300, 1200]], z: [1200, 0.3, 790, 0.15], r: 0.6, o: 1 },
  { p: [[800, 400], [990, 400], [1000, 560], [925, 700], [930, 1200], [700, 1200], [720, 850]], z: [1200, 0.2, 420, 0.8], r: 0.4, o: 1 },
  { p: [[960, 640], [1200, 640], [1200, 1010], [1010, 1040], [1000, 820], [925, 800], [925, 750]], z: [1040, -0.2, 660, -0.5], r: 0.24, o: 1 },
  { p: [[925, 790], [1010, 820], [1010, 1040], [1200, 1000], [1100, 1200], [930, 1200]], z: [1200, -0.05, 800, -0.3], r: 0.2, o: 0.72 },
  { p: [[0, 1200], [700, 1190], [1150, 1180], [1200, 1915], [0, 1915]], z: [1800, 0.85, 1200, 0.35], r: 0.75, o: 0.97 },
  { p: [[1200, 1340], [1420, 1340], [1420, 1540], [1090, 1540], [1090, 1340]], z: [1540, 0.6, 1340, 0.6], r: 0.05, o: 1 },
];
const zc = new Float32Array(n), R = new Float32Array(n).fill(0.3), O = new Float32Array(n).fill(1), W = new Float32Array(n);
for (const s of parts) { const m = new Float32Array(n); fillPoly(m, GW, GH, s.p, GS); for (let i = 0; i < n; i++) if (m[i]) { const v = (i / GW | 0) / GS, k = clamp((v - s.z[0]) / (s.z[2] - s.z[0])); zc[i] = s.z[1] + (s.z[3] - s.z[1]) * k; R[i] = s.r; O[i] = s.o; W[i] = 1; } }
// Blend between parts, then spread the values past the outline so the soft edge has a depth too.
const spread = (a, r) => { const num = new Float32Array(n), den = new Float32Array(n); for (let i = 0; i < n; i++) { const k = W[i] * (M[i] > 0.3 ? 1 : 0.001); num[i] = a[i] * k; den[i] = k; } const N = blur(num, GW, GH, r), D = blur(den, GW, GH, r), Nw = blur(num, GW, GH, r * 6), Dw = blur(den, GW, GH, r * 6); return N.map((v, i) => D[i] > 1e-4 ? v / D[i] : Dw[i] > 1e-7 ? Nw[i] / Dw[i] : 0); };
const zs = spread(zc, 9), rs = spread(R, 7), os = spread(O, 6);
// Relief from the photo: lit knots stand forward, dark lanes sit back.
const lum = new Float32Array(n); { const o = [0, 0, 0]; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { coreRef((x + .5) / GS, (y + .5) / GS, o); lum[y * GW + x] = (o[0] * .4 + o[1] * .4 + o[2] * .2) / 255; } }
const l1 = blur(lum, GW, GH, 2), l2 = blur(lum, GW, GH, 14);
const geo = new Float32Array(n * 4);
const T0 = new Float32Array(n); for (let i = 0; i < n; i++) { const d = Math.max(0, sdf[i]) / 220, r = Math.max(0.05, rs[i]), k = Math.min(1, d / r); T0[i] = 0.018 + 0.95 * r * Math.sqrt(1 - (1 - k) ** 2); }
const T = blur(T0, GW, GH, 3);
for (let i = 0; i < n; i++) { geo[i * 4] = zs[i] + clamp((l1[i] - l2[i]) * 0.55, -0.09, 0.11) * clamp(sdf[i] / 24); geo[i * 4 + 1] = T[i]; geo[i * 4 + 2] = os[i]; geo[i * 4 + 3] = sdf[i] / 220; }
fs.writeFileSync(path.join(OUT, 'geo.json'), JSON.stringify({ w: GW, h: GH, data: Buffer.from(geo.buffer).toString('base64') }));

// ---------- Hubble colour and background ----------
log('Hubble colour');
const CW = 4608, CHH = Math.round(CH * CW / RW);
{ const out = Buffer.alloc(CW * CHH * 3), o = [0, 0, 0]; for (let y = 0; y < CHH; y++) for (let x = 0; x < CW; x++) { coreRef((x + .5) * RW / CW, (y + .5) * RW / CW, o); const i = (y * CW + x) * 3; out[i] = o[0] + .5; out[i + 1] = o[1] + .5; out[i + 2] = o[2] + .5; } // the little red knot by the newborn star is painted out: the zone draws the star itself
  { const s = CW / RW, x0 = (892 * s - 130) | 0, y0 = (484 * s - 130) | 0, n = 260, crop = new Uint8Array(n * n * 3), known = new Float32Array(n * n).fill(1);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = ((y + y0) * CW + x + x0) * 3, r = Math.hypot(x - 130, y - 130); crop.set(out.subarray(i, i + 3), (y * n + x) * 3); known[y * n + x] = r < 50 ? 0 : 1; }
    inpaint(crop, n, n, known);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!known[y * n + x]) out.set(crop.subarray((y * n + x) * 3, (y * n + x) * 3 + 3), ((y + y0) * CW + x + x0) * 3); }
  write('hubble.jpg', CW, CHH, out); }
// Background canvas: ref x from -1233 to 2767, y from -500 to 2000.
const BX = -1233, BY = -500, BW = 4096, BH = 2560, BS = BW / 4000;
const matteAt = (u, v) => { const x = (u * MS) | 0, y = (v * MS) | 0; return x < 0 || y < 0 || x >= MW || y >= MH ? 0 : matte[y * MW + x]; };
/** Builds a background: the photo (via get), pillars painted out, carried on past its edges by mirroring into a smooth fill. */
function background(name, get, has) {
  const img = new Uint8Array(BW * BH * 3), known = new Float32Array(BW * BH), o = [0, 0, 0];
  const hole = new Float32Array(BW * BH); for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) hole[y * BW + x] = matteAt((x + .5) / BS + BX, (y + .5) / BS + BY) > 0.06 ? 1 : 0;
  const grown = morph(hole, BW, BH, 9, true);
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = y * BW + x, u = (x + .5) / BS + BX, v = (y + .5) / BS + BY; if (!has(u, v) || grown[i]) continue; get(u, v, o); img.set([o[0] + .5, o[1] + .5, o[2] + .5], i * 3); known[i] = 1; }
  inpaint(img, BW, BH, known);
  // The painted-out places are too smooth: give them the fine texture of real gas taken from open sky nearby.
  const chan = [0, 1, 2].map(c => { const a = new Float32Array(BW * BH); for (let i = 0; i < a.length; i++) a[i] = img[i * 3 + c]; return a; }), low = chan.map(a => blur(a, BW, BH, 11));
  const offs = [[-430, 37], [430, -53], [-650, -170], [650, 190], [-300, -420], [330, 440], [-900, 60], [900, -40]];
  const soft = blur(Float32Array.from(grown), BW, BH, 9);
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = y * BW + x; if (soft[i] < 0.01) continue;
    for (let k = 0; k < offs.length; k++) { const X = x + offs[(k + ((x >> 9) + (y >> 9))) % offs.length][0], Y = y + offs[(k + ((x >> 9) + (y >> 9))) % offs.length][1], j = Y * BW + X; if (X < 0 || Y < 0 || X >= BW || Y >= BH || !known[j]) continue; for (let c = 0; c < 3; c++) img[i * 3 + c] = clamp(img[i * 3 + c] + (chan[c][j] - low[c][j]) * soft[i], 0, 255); break; } }
  return { img, grown };
}
const bgH = background('bg_hubble.jpg', (u, v, o) => sample(hub, u * HS, v * HS, o), (u, v) => u > 2 && u < RW - 2 && v > 2 && v < RH - 2);
{ // past the photo: only a narrow bent mirror, then the smooth fill (the zone draws fresh wisps over it)
  const src = { w: BW, h: BH, d: Uint8Array.from(bgH.img) }, o = [0, 0, 0], x0 = (0 - BX) * BS, x1 = (RW - BX) * BS - 1, y0 = (0 - BY) * BS, y1 = (RH - BY) * BS - 1;
  const fold = (p, a, b) => { const L = b - a, m = ((p - a) % (2 * L) + 2 * L) % (2 * L); return a + (m > L ? 2 * L - m : m); };
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const out = Math.max(x0 - x, x - x1, y0 - y, y - y1, 0); if (!out) continue; const k = Math.min(out, 120) / 120;
    const wx = x + (Math.sin(y * 0.013) * 50 + Math.sin(y * 0.041 + x * 0.017) * 20) * k, wy = y + (Math.sin(x * 0.011) * 50 + Math.sin(x * 0.037 + y * 0.019) * 20) * k;
    sample(src, fold(wx, x0 + 6, x1 - 6), fold(wy, y0 + 6, y1 - 6), o); const f = 1 - smooth(0, 300, out), i = (y * BW + x) * 3; for (let c = 0; c < 3; c++) bgH.img[i + c] = bgH.img[i + c] * (1 - f) + o[c] * f; }
}
{ // soft red discs, spike stubs and dashes that the star pass left in the sky: anything small that is redder than the
  // gas around it, or a thin bright stroke, is filled in from its surroundings and given the grain of open sky
  const N = BW * BH, im = bgH.img, ch = c => { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = im[i * 3 + c]; return a; };
  const R = ch(0), G = ch(1), B = ch(2), red = new Float32Array(N), L = new Float32Array(N);
  for (let i = 0; i < N; i++) { red[i] = R[i] - 0.55 * B[i] - 0.3 * G[i]; L[i] = R[i] * 0.4 + G[i] * 0.4 + B[i] * 0.2; }
  const rs = box(red, BW, BH, 3), Ls = box(L, BW, BH, 1); // smoothed, or the grain itself would count
  const around = morph(morph(rs, BW, BH, 46, false), BW, BH, 46, true), line = morph(morph(Ls, BW, BH, 4, false), BW, BH, 4, true);
  const low = blur(red, BW, BH, 34), bad = new Float32Array(N);
  for (let i = 0; i < N; i++) bad[i] = (rs[i] - around[i] > 8 && rs[i] - low[i] > 7) || (Ls[i] - line[i] > 14 && rs[i] > low[i] + 7) ? 1 : 0;
  const hole = morph(bad, BW, BH, 9, true), known = new Float32Array(N); for (let i = 0; i < N; i++) known[i] = 1 - hole[i];
  const chan = [R, G, B], lo = chan.map(a => blur(a, BW, BH, 9)), soft = blur(hole, BW, BH, 4);
  inpaint(im, BW, BH, known);
  const offs = [[-190, 23], [210, -31], [37, 170], [-55, -200]];
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = y * BW + x; if (soft[i] < 0.01) continue;
    for (const [dx, dy] of offs) { const X = x + dx, Y = y + dy, j = Y * BW + X; if (X < 0 || Y < 0 || X >= BW || Y >= BH || hole[j]) continue; for (let c = 0; c < 3; c++) im[i * 3 + c] = clamp(im[i * 3 + c] + (chan[c][j] - lo[c][j]) * soft[i], 0, 255); break; } }
  log(`  red leftovers filled: ${(hole.reduce((s, v) => s + v, 0) / N * 100).toFixed(2)}% of the sky`);
}
write('bg_hubble.jpg', BW, BH, bgH.img);

// ---------- Webb: line it up with Hubble ----------
log('reading Webb');
const WW = 8423 >> 1, WH = 14589 >> 1, webb = read('webb_nircam_weic2216b.jpg', WW, WH), WS = WH / 1600;          // WS: full px per 'view' px
// Matching features: [Hubble ref, Webb seen at 1600 px tall and turned 40 degrees]. They give the first guess.
const th = 40 * DEG, pairs = [[[890, 490], [890, 385]], [[432, 1232], [617, 895]], [[1365, 1458], [1218, 1012]], [[1052, 664], [1000, 512]]]
  .map(([h, r]) => { const dx = r[0] - 800, dy = r[1] - 800; return [h, [(462 + Math.cos(th) * dx - Math.sin(th) * dy) * WS, (800 + Math.sin(th) * dx + Math.cos(th) * dy) * WS]]; });
/** Least squares similarity Hubble ref -> Webb pixels: [a,b,c,d,e,f] with X = a*u + b*v + c, Y = d*u + e*v + f. */
const fit = () => { const n = pairs.length, mu = [0, 0], mw = [0, 0]; for (const [h, w] of pairs) { mu[0] += h[0] / n; mu[1] += h[1] / n; mw[0] += w[0] / n; mw[1] += w[1] / n; }
  let s = 0, c = 0, d = 0; for (const [h, w] of pairs) { const x = h[0] - mu[0], y = h[1] - mu[1], X = w[0] - mw[0], Y = w[1] - mw[1]; c += x * X + y * Y; s += x * Y - y * X; d += x * x + y * y; }
  const a = c / d, b = s / d; return [a, -b, mw[0] - a * mu[0] + b * mu[1], b, a, mw[1] - b * mu[0] - a * mu[1]]; };
let T2 = fit();
// Refine by sliding the edges of one over the edges of the other (6-number affine, coarse to fine).
const grey = (im) => { const g = new Float32Array(im.w * im.h); for (let i = 0; i < g.length; i++) g[i] = (im.d[i * 3] + im.d[i * 3 + 1] * 0.5) / 380; return g; };
const gw = grey(webb), gh = grey(hub);
for (const [step, soft] of [[8, 8], [4, 4], [2, 2]]) {
  const hw = hub.w, G = blur(gh, hw, hub.h, soft * HS / 2 | 0), Gw = blur(gw, WW, WH, soft);
  const at = (a, w, h, x, y) => { const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * w + x0; return (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + w] * (1 - fx) + a[i + w + 1] * fx) * fy; };
  const pts = []; for (let v = 40; v < RH - 40; v += step) for (let u = 40; u < RW - 40; u += step) { const gx = at(G, hw, hub.h, (u + step / 2) * HS, v * HS) - at(G, hw, hub.h, (u - step / 2) * HS, v * HS), gy = at(G, hw, hub.h, u * HS, (v + step / 2) * HS) - at(G, hw, hub.h, u * HS, (v - step / 2) * HS); if (Math.hypot(gx, gy) > 0.035 && matteAt(u, v) + matteAt(u + 25, v) + matteAt(u - 25, v) + matteAt(u, v - 25) > 0.1) pts.push([u, v, Math.hypot(gx, gy)]); }
  const score = t => { let ab = 0, aa = 0, bb = 0; for (const [u, v, m] of pts) { const P = (du, dv) => { const X = t[0] * (u + du) + t[1] * (v + dv) + t[2], Y = t[3] * (u + du) + t[4] * (v + dv) + t[5]; return X < 1 || Y < 1 || X > WW - 3 || Y > WH - 3 ? 0 : at(Gw, WW, WH, X, Y); }; const g = Math.hypot(P(step / 2, 0) - P(-step / 2, 0), P(0, step / 2) - P(0, -step / 2)), x = Math.min(m, 0.15), y = Math.min(g, 0.15); ab += x * y; aa += x * x; bb += y * y; } return ab / Math.sqrt(aa * bb + 1e-12); };
  const c = [767, 800], apply = (t, p) => [t[0] * p[0] + t[1] * p[1] + t[2], t[3] * p[0] + t[4] * p[1] + t[5]];
  let best = score(T2), d = step * 2.5;
  for (let it = 0; it < 60 && d > step * 0.12; it++) {
    let moved = false;
    // nudge: shift x, y; stretch each axis (measured as motion in px at 700 ref px from the middle)
    for (const [i, j] of [[2, -1], [5, -1], [0, 2], [1, 2], [3, 5], [4, 5]]) for (const s of [1, -1]) {
      const t = T2.slice(); if (j < 0) t[i] += s * d; else { const k = s * d / 700; t[i] += k; t[j] -= k * c[i % 3]; }
      const v = score(t); if (v > best + 1e-6) { best = v; T2 = t; moved = true; break; }
    }
    if (!moved) d *= 0.6;
  }
  log(`  registration step ${step}: match ${best.toFixed(3)} over ${pts.length} edge points`);
}
log(`  Webb = [${T2.map(v => v.toFixed(3))}]`);
const det = T2[0] * T2[4] - T2[1] * T2[3], toRef = (X, Y) => { const x = X - T2[2], y = Y - T2[5]; return [(T2[4] * x - T2[1] * y) / det, (-T2[3] * x + T2[0] * y) / det]; };
const wscale = Math.sqrt(Math.abs(det));                        // Webb half-res px per ref px
const toRefEarly = (X, Y) => { const d = T2[0] * T2[4] - T2[1] * T2[3], x = X - T2[2], y = Y - T2[5]; return [(T2[4] * x - T2[1] * y) / d, (-T2[3] * x + T2[0] * y) / d]; };
const spikesW = [0, 60, 120, 180, 240, 300].map(a => (a + 0.5) * DEG + 30 * DEG);
const webBig = [[438, 230, 17, 135], [746, 33, 12, 55], [856, 1498, 13, 62], [246, 1440, 8, 34], [340, 762, 9, 30], [182, 297, 7, 22], [583, 253, 7, 24], [606, 884, 7, 24], [624, 908, 7, 22], [614, 496, 7, 22], [122, 877, 7, 24]].map(([x, y, r, l]) => [x * WS / 1, y * WS, r * WS, l * WS, spikesW]);
const webStarsRaw = liftStars(webb, { thresh: 0.11, radius: 8, big: webBig, halo: 1.0, keep: (c, x, y, peak, fill, long) => { const [u, v] = toRefEarly(x, y); return Math.hypot(u - 892, v - 478) > 48 && (matteAt(u, v) < 0.5 || (peak > 0.27 && fill > 0.55 && long < 1.45)); } });
const webStars = webStarsRaw.map(s => { const [u, v] = toRef(s.x, s.y); return { ...s, x: u, y: v, f: s.f / (wscale * wscale), spike: s.spike / wscale }; });
log(`Webb stars lifted: ${webStars.length}`);
// Over the pillars, every other point of light comes out of the colour layer too (left in, it smears into dashes in the volume).
for (const [thresh, radius] of [[0.09, 9], [0.055, 6]]) {
  const more = liftStars(webb, { thresh, radius, halo: 1.0, keep: (c, x, y) => { const [u, v] = toRef(x, y); return Math.hypot(u - 892, v - 478) > 48 && matteAt(u, v) > 0.3; } });
  log(`  more stars lifted off the pillars: ${more.length}`);
  if (thresh > 0.08) for (const s of more) { const [u, v] = toRef(s.x, s.y); webStars.push({ ...s, x: u, y: v, f: s.f / (wscale * wscale), spike: 0 }); }
}
const inW = (u, v) => { const X = T2[0] * u + T2[1] * v + T2[2], Y = T2[3] * u + T2[4] * v + T2[5]; return X > 2 && Y > 2 && X < WW - 3 && Y < WH - 3; };
const webAt = (u, v, o) => sample(webb, T2[0] * u + T2[1] * v + T2[2], T2[3] * u + T2[4] * v + T2[5], o);
{ const w = 3072, h = Math.round(CH * w / RW), out = Buffer.alloc(w * h * 3), o = [0, 0, 0]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { webAt((x + .5) * RW / w, (y + .5) * RW / w, o); const i = (y * w + x) * 3; out[i] = o[0] + .5; out[i + 1] = o[1] + .5; out[i + 2] = o[2] + .5; } write('webb.jpg', w, h, out); }
{ // blend check for the eye
  const w = 767, h = 800, out = Buffer.alloc(w * 3 * h * 3), a = [0, 0, 0], b = [0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x * 2, v = y * 2; sample(hub, u * HS, v * HS, a); webAt(u, v, b); for (let c = 0; c < 3; c++) { out[(y * w * 3 + x) * 3 + c] = a[c]; out[(y * w * 3 + w + x) * 3 + c] = b[c]; out[(y * w * 3 + 2 * w + x) * 3 + c] = ((x / 48 | 0) + (y / 48 | 0)) % 2 ? a[c] : b[c]; } }
  write('check_register.jpg', w * 3, h, out);
}
{ const bg = background('bg_webb.jpg', webAt, inW), cover = new Float32Array(BW * BH); for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) cover[y * BW + x] = inW((x + .5) / BS + BX, (y + .5) / BS + BY) ? 1 : 0;
  const near = blur(cover, BW, BH, 170), deep = [12, 18, 40];             // past what Webb saw: deep blue-black sky
  for (let i = 0; i < BW * BH; i++) { const k = smooth(0.08, 0.85, near[i]); for (let c = 0; c < 3; c++) bg.img[i * 3 + c] = bg.img[i * 3 + c] * k + deep[c] * (1 - k); }
  // The sky sheet must carry no stars of its own (they would ride on it as a flat ball of glitter when we pull back):
  // the zone draws every star. Lift what is left, then shave off any thin point or spike.
  for (const [thresh, radius] of [[0.05, 18], [0.03, 10]]) log(`  stars lifted off the Webb sky: ${liftStars({ w: BW, h: BH, d: bg.img }, { thresh, radius, halo: 1.3 }).length}`);
  for (let c = 0; c < 3; c++) {
    const a = new Float32Array(BW * BH); for (let i = 0; i < a.length; i++) a[i] = bg.img[i * 3 + c];
    const open = morph(morph(a, BW, BH, 16, false), BW, BH, 16, true), even = blur(morph(morph(open, BW, BH, 20, true), BW, BH, 20, false), BW, BH, 16);
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = y * BW + x, h = Math.sin((x >> 1) * 12.9898 + (y >> 1) * 78.233) * 43758.5453; bg.img[i * 3 + c] = clamp(even[i] + (h - Math.floor(h) - 0.5) * 5, 0, 255); }
  }
  write('bg_webb.jpg', BW, BH, bg.img); }

// ---------- stars ----------
// [u, v (ref px), r, g, b, brightness, spike length (ref px), set: 0 Hubble, 1 Webb]
const pack = (list, set, max) => list.sort((a, b) => b.f * b.peak - a.f * a.peak).slice(0, max).map(s => [+s.x.toFixed(2), +s.y.toFixed(2), ...s.c.map(v => +v.toFixed(3)), +(s.f * s.peak).toFixed(3), +s.spike.toFixed(1), set]);
fs.writeFileSync(path.join(OUT, 'stars.json'), JSON.stringify([...pack(hubStars, 0, 1500), ...pack(webStars, 1, 12000)]));
log('done');
