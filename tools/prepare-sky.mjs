// Turns NASA's Deep Star Map and the HYG catalogue into what the sky zone loads.
//   node tools/prepare-sky.mjs
// sky.bin: the map as RGB9E5 with its smaller copies, the catalogue's brighter stars painted out (they are drawn sharp as points).
// stars.bin: float32 x, y, z (light years, galactic axes, from the Sun), absolute magnitude, B-V colour.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'assets/large/sky');
const W = 8192, H = 4096;
fs.mkdirSync(OUT, { recursive: true });
const E2G = [[-0.0548755604, 0.4941094279, -0.8676661490], [-0.8734370902, -0.4448296300, -0.1980763734], [-0.4838350155, 0.7469822445, 0.4559837762]];

// --- catalogue
const rows = zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'assets/raw/stars/hyg_v44.csv.gz'))).toString('utf8').split('\n');
const split = s => { const o = []; let c = '', q = false; for (const ch of s) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
const head = split(rows[0].trim()), col = n => head.indexOf(n);
const iId = col('id'), iRa = col('ra'), iDec = col('dec'), iDist = col('dist'), iMag = col('mag'), iCi = col('ci'), iX = col('x'), iY = col('y'), iZ = col('z'), iName = col('proper');
const stars = [], holes = [];
for (let r = 1; r < rows.length; r++) {
  if (!rows[r]) continue;
  const f = split(rows[r]); if (+f[iId] === 0) continue;
  const mag = +f[iMag], ra = +f[iRa] * 15, dec = +f[iDec]; let d = +f[iDist];
  if (mag < 8.8) holes.push([ra, dec, mag]);
  if (['Rigil Kentaurus', 'Toliman', 'Proxima Centauri'].includes(f[iName])) continue;      // the deep zone draws these three
  let x = +f[iX], y = +f[iY], z = +f[iZ];
  if (!(d > 0) || d >= 9000) {                                                               // distance unknown: put it far off
    d = 900; const a = ra * Math.PI / 180, b = dec * Math.PI / 180; x = d * Math.cos(b) * Math.cos(a); y = d * Math.cos(b) * Math.sin(a); z = d * Math.sin(b);
  }
  if (d < 1.5) continue;
  const k = 3.261563777, g = [0, 1, 2].map(i => (E2G[0][i] * x + E2G[1][i] * y + E2G[2][i] * z) * k);
  stars.push(g[0], g[1], g[2], mag - 5 * Math.log10(d) + 5, f[iCi] === '' ? 0.6 : +f[iCi]);
}
fs.writeFileSync(path.join(OUT, 'stars.bin'), Buffer.from(new Float32Array(stars).buffer));
console.log('stars', stars.length / 5);

// --- map
const tmp = path.join(os.tmpdir(), `starward-sky-${process.pid}.raw`);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(ROOT, 'assets/raw/stars/starmap_2020_8k.exr'), '-f', 'rawvideo', '-pix_fmt', 'gbrpf32le', tmp]);
const raw = fs.readFileSync(tmp); fs.rmSync(tmp);
const P = new Float32Array(raw.buffer, raw.byteOffset, W * H * 3);
const plane = [P.subarray(2 * W * H, 3 * W * H), P.subarray(0, W * H), P.subarray(W * H, 2 * W * H)];   // r, g, b
for (const p of plane) for (let i = 0; i < p.length; i++) if (!(p[i] >= 0)) p[i] = 0;
// Paint out catalogue stars: nothing inside the disc may be brighter than the sky just round it.
holes.sort((a, b) => a[2] - b[2]);
for (const [ra, dec, mag] of holes) {
  const cx = ((0.5 - ra / 360) % 1 + 1) % 1 * W, cy = (90 - dec) / 180 * H, R = mag < 1 ? 11 : mag < 2.5 ? 8 : mag < 4.5 ? 6 : mag < 6.5 ? 4.5 : 3.2;
  const sx = 1 / Math.max(0.05, Math.cos(dec * Math.PI / 180)), ring = [[], [], []], inside = [];
  for (let y = Math.floor(cy - R - 3); y <= cy + R + 3; y++) {
    if (y < 0 || y >= H) continue;
    for (let x = Math.floor(cx - (R + 3) * sx); x <= cx + (R + 3) * sx; x++) {
      const d = Math.hypot((x + 0.5 - cx) / sx, y + 0.5 - cy), i = y * W + ((x % W) + W) % W;
      if (d <= R) inside.push(i); else if (d <= R + 3) for (let c = 0; c < 3; c++) ring[c].push(plane[c][i]);
    }
  }
  for (let c = 0; c < 3; c++) { ring[c].sort((a, b) => a - b); const m = ring[c][Math.floor(ring[c].length * 0.45)] ?? 0; for (const i of inside) if (plane[c][i] > m) plane[c][i] = m * (0.8 + 0.4 * ((i * 2654435761 % 1000) / 1000)); }
}
// Encode, with smaller copies.
const chunks = []; let w = W, h = H, cur = plane;
for (;;) {
  const out = new Uint32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = Math.min(cur[0][i], 65000), g = Math.min(cur[1][i], 65000), b = Math.min(cur[2][i], 65000), mx = Math.max(r, g, b);
    let e = mx > 0 ? Math.max(-15, Math.floor(Math.log2(mx)) + 1) : -15, s = 2 ** (9 - e);
    if (Math.round(mx * s) > 511) { e++; s /= 2; }
    out[i] = (Math.round(r * s) | (Math.round(g * s) << 9) | (Math.round(b * s) << 18) | ((e + 15) << 27)) >>> 0;
  }
  chunks.push(Buffer.from(out.buffer));
  if (w === 1 && h === 1) break;
  const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1);
  cur = cur.map(p => { const q = new Float32Array(nw * nh); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const x0 = Math.min(w - 1, 2 * x), x1 = Math.min(w - 1, 2 * x + 1), y0 = Math.min(h - 1, 2 * y), y1 = Math.min(h - 1, 2 * y + 1); q[y * nw + x] = (p[y0 * w + x0] + p[y0 * w + x1] + p[y1 * w + x0] + p[y1 * w + x1]) / 4; } return q; });
  w = nw; h = nh;
}
fs.writeFileSync(path.join(OUT, 'sky.bin'), Buffer.concat(chunks));
// A few numbers to tune by: brightness in the map at known places.
const at = (l, b) => { const G = [Math.cos(b * Math.PI / 180) * Math.cos(l * Math.PI / 180), Math.cos(b * Math.PI / 180) * Math.sin(l * Math.PI / 180), Math.sin(b * Math.PI / 180)]; const eq = E2G.map(r => r[0] * G[0] + r[1] * G[1] + r[2] * G[2]); const ra = Math.atan2(eq[1], eq[0]) / Math.PI * 180, dec = Math.asin(eq[2]) / Math.PI * 180; const x = Math.floor(((0.5 - ra / 360) % 1 + 1) % 1 * W), y = Math.floor((90 - dec) / 180 * H); const v = []; for (let j = -20; j <= 20; j += 2) for (let i = -20; i <= 20; i += 2) { const k = (y + j) * W + ((x + i + W) % W); v.push(plane[1][k]); } v.sort((a, b) => a - b); return { ra: ra.toFixed(0), dec: dec.toFixed(0), median: v[v.length >> 1].toExponential(2), p90: v[Math.floor(v.length * .9)].toExponential(2) }; };
console.log('galactic centre', at(1, -2), '\nanticentre', at(180, 0), '\nl136', at(136, 1), '\npole', at(0, 85), '\nMW off centre l=30', at(27, -3));
