// Small double-precision vector and quaternion helpers. Vectors are [x,y,z], quaternions [x,y,z,w].
export const AU = 1.495978707e11, LY = 9.4607304725808e15, KM = 1e3, DEG = Math.PI / 180;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const norm = a => mul(a, 1 / (len(a) || 1));
/** x*X + y*Y + z*Z for a basis [X,Y,Z]. */
export const inBasis = (B, x, y, z) => [B[0][0] * x + B[1][0] * y + B[2][0] * z, B[0][1] * x + B[1][1] * y + B[2][1] * z, B[0][2] * x + B[1][2] * y + B[2][2] * z];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, s) => a + (b - a) * s;
export const smooth = (a, b, x) => { const s = clamp((x - a) / (b - a)); return s * s * (3 - 2 * s); };
export const smoother = (a, b, x) => { const s = clamp((x - a) / (b - a)); return s * s * s * (s * (6 * s - 15) + 10); };
/** Rotate direction a toward direction b by fraction s along the great circle. */
export function slerpDir(a, b, s) {
  const c = clamp(dot(a, b), -1, 1), th = Math.acos(c);
  if (th < 1e-9) return a.slice();
  const k = Math.sin(th);
  return norm(add(mul(a, Math.sin((1 - s) * th) / k), mul(b, Math.sin(s * th) / k)));
}
/** Rotate v about unit axis k by angle a. */
export const rotate = (v, k, a) => add(add(mul(v, Math.cos(a)), mul(cross(k, v), Math.sin(a))), mul(k, dot(k, v) * (1 - Math.cos(a))));
/** Smooth curve through [t,value] keys that never overshoots. s0,s1 = end slopes (default: natural). */
export function curve(keys, s0, s1) {
  const x = keys.map(k => k[0]), y = keys.map(k => k[1]), n = x.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
  m[0] = s0 ?? d[0]; m[n - 1] = s1 ?? d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 3 * (x[i + 1] - x[i - 1]) / ((2 * x[i + 1] - x[i] - x[i - 1]) / d[i - 1] + (x[i + 1] + x[i] - 2 * x[i - 1]) / d[i]);
  return t => {
    if (t <= x[0]) return y[0]; if (t >= x[n - 1]) return y[n - 1];
    let i = 0; while (t > x[i + 1]) i++;
    const h = x[i + 1] - x[i], s = (t - x[i]) / h, q = s * s, c = q * s;
    return (2 * c - 3 * q + 1) * y[i] + (c - 2 * q + s) * h * m[i] + (3 * q - 2 * c) * y[i + 1] + (c - q) * h * m[i + 1];
  };
}
/** Same, but the values are distances spanning many powers of ten. */
export const logCurve = (keys, s0, s1) => { const f = curve(keys.map(([t, v]) => [t, Math.log(v)]), s0, s1); return t => Math.exp(f(t)); };
export function quatFromBasis(X, Y, Z) {
  const m00 = X[0], m10 = X[1], m20 = X[2], m01 = Y[0], m11 = Y[1], m21 = Y[2], m02 = Z[0], m12 = Z[1], m22 = Z[2], tr = m00 + m11 + m22; let s;
  if (tr > 0) { s = 0.5 / Math.sqrt(tr + 1); return [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s]; }
  if (m00 > m11 && m00 > m22) { s = 2 * Math.sqrt(1 + m00 - m11 - m22); return [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  if (m11 > m22) { s = 2 * Math.sqrt(1 + m11 - m00 - m22); return [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s]; }
  s = 2 * Math.sqrt(1 + m22 - m00 - m11); return [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s];
}
/** Camera orientation looking along dir (three.js style: -z forward, y up). */
export function lookQuat(dir, up) {
  const z = mul(norm(dir), -1); let x = cross(up, z);
  if (len(x) < 1e-6) x = cross(Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], z);
  x = norm(x); return quatFromBasis(x, cross(z, x), z);
}
export function slerpQuat(a, b, s) {
  let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], k = 1; if (c < 0) { c = -c; k = -1; }
  let p, q; if (c > 0.99999) { p = 1 - s; q = s; } else { const th = Math.acos(c), i = 1 / Math.sin(th); p = Math.sin((1 - s) * th) * i; q = Math.sin(s * th) * i; }
  const r = [0, 1, 2, 3].map(i => a[i] * p + b[i] * q * k), n = Math.hypot(...r); return r.map(v => v / n);
}
export function quatApply(q, v) { const u = [q[0], q[1], q[2]], t = mul(cross(u, v), 2); return add(add(v, mul(t, q[3])), cross(u, t)); }
export const quatInv = q => [-q[0], -q[1], -q[2], q[3]];
/** Seeded random numbers: same seed, same sequence, every render. */
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
