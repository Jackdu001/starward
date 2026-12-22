// A seeded, tiling block of noise: R and G soft cloud noise, B ridged (thin filaments), A fine grain.
import * as THREE from 'three';
import { rng } from '../core/math.js';

export function noise3(N = 128) {
  const lattice = (cells, seed) => {
    const R = rng(seed), g = new Float32Array(cells ** 3); for (let i = 0; i < g.length; i++) g[i] = R();
    const out = new Float32Array(N ** 3), i0 = new Int32Array(N), i1 = new Int32Array(N), f = new Float32Array(N);
    for (let x = 0; x < N; x++) { const v = x / N * cells, i = Math.floor(v), s = v - i; i0[x] = i; i1[x] = (i + 1) % cells; f[x] = s * s * (3 - 2 * s); }
    let o = 0;
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) {
      const a = (i0[z] * cells + i0[y]) * cells, b = (i0[z] * cells + i1[y]) * cells, c = (i1[z] * cells + i0[y]) * cells, d = (i1[z] * cells + i1[y]) * cells, fy = f[y], fz = f[z];
      for (let x = 0; x < N; x++) {
        const l = i0[x], h = i1[x], s = f[x];
        const p = g[a + l] + (g[a + h] - g[a + l]) * s, q = g[b + l] + (g[b + h] - g[b + l]) * s, r = g[c + l] + (g[c + h] - g[c + l]) * s, t = g[d + l] + (g[d + h] - g[d + l]) * s;
        const m = p + (q - p) * fy, n = r + (t - r) * fy;
        out[o++] = m + (n - m) * fz;
      }
    }
    return out;
  };
  const sum = (seed, ridge) => {
    const out = new Float32Array(N ** 3); let total = 0;
    [8, 16, 32, 64].forEach((cells, k) => {
      const n = lattice(cells, seed + k * 101), w = 0.55 ** k; total += w;
      for (let i = 0; i < out.length; i++) out[i] += w * (ridge ? 1 - Math.abs(n[i] * 2 - 1) : n[i]);
    });
    for (let i = 0; i < out.length; i++) out[i] /= total;
    return out;
  };
  const ch = [sum(11, false), sum(523, false), sum(1009, true), lattice(64, 77)];
  // stretch each to use the full range
  const data = new Uint8Array(N ** 3 * 4);
  ch.forEach((a, c) => {
    let mean = 0, dev = 0; for (const v of a) mean += v; mean /= a.length; for (const v of a) dev += (v - mean) ** 2; dev = Math.sqrt(dev / a.length);
    const centre = c === 2 ? 0.55 : 0.5;
    for (let i = 0; i < a.length; i++) data[i * 4 + c] = Math.max(0, Math.min(255, Math.round((centre + (a[i] - mean) / dev * 0.19) * 255)));
  });
  const tex = new THREE.Data3DTexture(data, N, N, N);
  Object.assign(tex, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, needsUpdate: true });
  return tex;
}
