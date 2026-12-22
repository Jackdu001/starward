// Turns a real photograph of Tokyo at night from the Space Station into the lamp field the climb flies through: assets/large/city/.
//   node tools/prepare-climb.mjs           everything (after prepare-city.mjs, which makes the road, water and night-light files)
// 1. NASA photo ISS054-E-62910: black level removed, the Station's motion trail taken out, laid flat on the map.
// 2. Millions of separate lamps: placed along the real streets and between them, sharing out exactly the light the photo shows.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { execFileSync } from 'node:child_process'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(import.meta.dirname, '..'), RAW = path.join(ROOT, 'assets/raw'), OUT = path.join(ROOT, 'assets/large/city');
const PW = 5568, PH = 3712;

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
  const { warp } = await import('./x-warp.mjs'); warp(ch, OUT);
}
