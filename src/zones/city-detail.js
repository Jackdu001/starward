// The small solid things that stop a tower looking like a block: roof kerbs, floor ledges, fins, gutters, balconies, outside
// stairs with their lamps, air conditioners, tanks, ducts, rails and masts. All one mesh of boxes, lit like everything else.
import * as THREE from 'three';
import { rng } from '../core/math.js';
import { mat } from './city-common.js';

export function detail(U, B, grid, cam, given) {
  const R = rng(911), list = [...given], lights = [], walls = B.walls, beacons = [];
  const gh = (x, z) => { const i = Math.floor(x + 512), k = Math.floor(z + 512); return i < 0 || k < 0 || i > 1023 || k > 1023 ? 0 : grid[k * 1024 + i]; };
  const box = (w, s, y, off, size, c, e = 0) => list.push({ p: [w.x + w.nz * s, 0, w.z - w.nx * s], y, off, s: size, n: [w.nx, 0, w.nz], c, e });
  // the parts of a wall's top edge that really have a roof at that height behind them
  const runs = w => { const out = []; let a = null; const n = Math.max(1, Math.ceil(w.w / 1.5)), step = w.w / n; for (let i = 0; i <= n; i++) { let ok = false; if (i < n) { const s = -w.w / 2 + step * (i + 0.5); for (const back of [0.9, 1.8, 2.8]) if (Math.abs(gh(w.x + w.nz * s - w.nx * back, w.z - w.nx * s - w.nz * back) - w.y1) < 1.3) ok = true; } if (ok && a === null) a = i; if (!ok && a !== null) { out.push([(-w.w / 2 + a * step + -w.w / 2 + i * step) / 2, (i - a) * step]); a = null; } } return out; };
  // where a wall face really stands at height y: solid just behind it, open air in front
  const isFace = (w, s, y) => { const x = w.x + w.nz * s, z = w.z - w.nx * s; return gh(x - w.nx * 0.8, z - w.nz * 0.8) > y - 0.7 && gh(x + w.nx * 1.3, z + w.nz * 1.3) < y - 0.3; };
  const ledge = (w, y, off, h, d, c) => { const n = Math.max(1, Math.ceil(w.w / 1.2)), step = w.w / n; let a = null; for (let i = 0; i <= n; i++) { const ok = i < n && isFace(w, -w.w / 2 + step * (i + 0.5), y); if (ok && a === null) a = i; if (!ok && a !== null) { if ((i - a) * step > 2.6) box(w, -w.w / 2 + (a + i) / 2 * step, y, off, [(i - a) * step, h, d], c); a = null; } } };
  const fin = (w, s, y0, y1, off, sw, d, c) => { const q = Math.max(-w.w / 2 + 0.4, Math.min(w.w / 2 - 0.4, s)); let a = null; for (let y = y0; y <= y1 + 1; y += 1) { const ok = y <= y1 && isFace(w, q, y); if (ok && a === null) a = y; if (!ok && a !== null) { if (y - a > 1.5) box(w, s, (a + Math.min(y, y1)) / 2, off, [sw, Math.min(y, y1) - a, d], c); a = null; } } };
  const PAINT = [[0.30, 0.29, 0.27], [0.05, 0.055, 0.065], [0.24, 0.18, 0.13], [0.42, 0.41, 0.39], [0.18, 0.15, 0.13], [0.36, 0.34, 0.32], [0.06, 0.065, 0.075], [0.46, 0.45, 0.43], [0.13, 0.13, 0.13]];
  for (const w of walls) {
    const d = Math.hypot(w.x, w.z), H = w.y1 - w.y0, m = B.make[w.b], c = PAINT[m]; if (d > 330 || w.w < 2.5 || H < 3) continue;
    const toCam = (cam[0] - w.x) * w.nx + (cam[2] - w.z) * w.nz > 0, inner = w.y0 > 6 && H < 5.5;
    if (!inner) for (const [s, l] of runs(w)) box(w, s, w.y1 - 0.12, 0.02, [l + 0.1, 0.26, 0.34], c.map(v => v * 1.1));                                  // roof kerb
    if (inner || H < 7) continue;
    const base = w.y0 > 6 ? w.y0 : 4.7, near = d < 135 && toCam;
    if (near && (m === 0 || m === 3 || m === 7)) { const fh = m === 0 ? 3.7 : m === 3 ? 3.5 : 3.68; for (let y = base + fh; y < w.y1 - 1.5; y += fh) ledge(w, y + (m === 7 ? 0.55 : 0.0), m === 7 ? 0.10 : 0.06, m === 7 ? 1.05 : 0.16, m === 7 ? 0.26 : 0.2, c); }
    if (near && m === 6) { const nb = Math.max(1, Math.floor((w.w - 0.1) / 1.42 + 0.5)); for (let i = 0; i <= nb; i += 1) fin(w, -w.w / 2 + 0.05 + (w.w - 0.1) * i / nb, base + 25, w.y1 - 1, 0.12, 0.07, 0.24, [0.16, 0.17, 0.19]); for (let y = base + 4.15 * 6; y < w.y1; y += 4.15) ledge(w, y, 0.10, 0.22, 0.2, [0.13, 0.14, 0.16]); }
    if (near && m === 8) { const nb = Math.max(1, Math.floor((w.w - 0.56) / 3.35 + 0.5)); for (let i = 0; i <= nb; i++) fin(w, -w.w / 2 + 0.28 + (w.w - 0.56) * i / nb, base + 0.3, w.y1 - 0.3, 0.14, 0.22, 0.3, c); for (let y = 4.7 + 4.457; y < w.y1 - 1; y += 4.457) if (y > base + 0.5) ledge(w, y + 0.1, 0.1, 0.5, 0.24, c.map(v => v * 0.8)); }
    if (d < 170 && (m === 2 || m === 4)) {
      if (R() < 0.7) for (const e of [-1, 1]) if (R() < 0.6) box(w, e * (w.w / 2 - 0.3 - R() * 0.5), (base + w.y1) / 2, 0.08, [0.13, w.y1 - base, 0.14], [0.22, 0.22, 0.21]);                 // down pipes
      const fh = m === 2 ? 3.15 : 3.6; if (R() < (m === 2 ? 0.55 : 0.3) && w.w < 16) for (let y = base; y < w.y1 - 3; y += fh) { box(w, 0, y + 0.02, 0.55, [w.w - 0.5, 0.16, 1.1], c); box(w, 0, y + 0.62, 1.06, [w.w - 0.5, 1.0, 0.07], R() < 0.5 ? c : [0.32, 0.33, 0.34]); }   // balconies
      else for (let k = 0; k < w.w * H * 0.03; k++) { const y = base + R() * (H - base - 1), s = (R() - 0.5) * (w.w - 1); box(w, s, y, 0.22, [0.78, 0.56, 0.32], [0.38, 0.38, 0.37]); }                      // wall units
    }
    // an outside stair, lit on every landing
    if (d < 230 && H > 12 && w.w > 5 && w.w < 24 && (m === 4 || m === 2 || m === 0) && R() < (w.shop ? 0.12 : 0.34)) { const s = (R() < 0.5 ? -1 : 1) * (w.w / 2 - 1.7), x = w.x + w.nz * s + w.nx * 1.2, z = w.z - w.nx * s + w.nz * 1.2; if (gh(x, z) > 3) continue;
      const cool = R() < 0.6 ? [0.75, 1, 0.86] : [1, 0.85, 0.62]; for (let y = 1.6, k = 0; y < w.y1 - 1.5; y += 1.8, k++) { box(w, s + (k % 2 ? 1.1 : -1.1), y, 0.75, [0.95, 0.12, 1.4], [0.25, 0.26, 0.26]); list.push({ p: [w.x + w.nz * s, 0, w.z - w.nx * s], y: y + 0.9, off: k % 2 ? 0.4 : 1.1, s: [2.1, 0.12, 0.62], n: [w.nx, 0, w.nz], c: [0.22, 0.23, 0.23], roll: k % 2 ? 0.72 : -0.72 }); box(w, s, y + 0.55, 1.46, [3.0, 0.06, 0.05], [0.4, 0.4, 0.4]); box(w, s, y + 1.05, 1.46, [3.0, 0.06, 0.05], [0.4, 0.4, 0.4]);
        if (k % 2 === 0) { box(w, s - 1.1, y + 1.62, 0.6, [0.5, 0.08, 0.14], cool, 7); if (d < 170) lights.push({ p: [x - w.nz * 1.1, y + 1.4, z + w.nx * 1.1], n: null, c: cool.map(v => v * 0.9), r: 0.6 }); } } for (const e of [-1.6, 1.6]) box(w, s + e, w.y1 / 2, 1.44, [0.12, w.y1, 0.12], [0.3, 0.3, 0.3]); }
  }
  // ---- roofs
  const Q = B.meta.roofs, stats = B.meta.buildings, rail = new Map();
  for (let i = 0; i < Q.length; i += 5) { const [x, y, z, b, a] = Q.slice(i, i + 5), d = Math.hypot(x, z), h = R(), n = [Math.sin(a), 0, Math.cos(a)], t = [n[2], 0, -n[0]], put = (dx, dz, yy, s, c, e = 0) => list.push({ p: [x + t[0] * dx + n[0] * dz, 0, z + t[2] * dx + n[2] * dz], y: y + yy, off: 0, s, n, c, e });
    if (y < 5 || d > 430) continue; const grey = 0.16 + R() * 0.24, C = [grey, grey * 1.01, grey * 1.02];
    if (h < 0.34) { const cols = 1 + Math.floor(R() * 3), rows = 1 + Math.floor(R() * 2); for (let k = 0; k < cols; k++) for (let j = 0; j < rows; j++) if (Math.abs(gh(x + t[0] * k * 1.15 + n[0] * j * 1.3, z + t[2] * k * 1.15 + n[2] * j * 1.3) - y) < 0.8) { put(k * 1.15, j * 1.3, 0.72, [0.95, 1.25, 0.8], C); put(k * 1.15, j * 1.3, 1.36, [0.62, 0.05, 0.62], [0.03, 0.03, 0.03]); } }   // rows of condensers
    else if (h < 0.44) { put(0, 0, 0.45, [3 + R() * 4, 0.45, 0.55], C); put(0.6, 0.8, 0.35, [0.3, 0.3, 2 + R() * 2], C); }                                                                                       // ducts
    else if (h < 0.50 && y > 12) { put(0, 0, 1.45, [2.6, 2.9, 3.2], [0.2, 0.19, 0.18]); put(0, 1.62, 1.1, [0.9, 1.95, 0.05], [0.12, 0.13, 0.14]); if (R() < 0.75 && d < 300) { put(0.8, 1.68, 2.35, [0.28, 0.14, 0.1], R() < 0.7 ? [1, 0.8, 0.52] : [0.8, 1, 0.92], 12); lights.push({ p: [x + t[0] * 0.8 + n[0] * 2.2, y + 2.3, z + t[2] * 0.8 + n[2] * 2.2], n: null, c: [1.5, 1.15, 0.72], r: 0.7 }); } }          // stair head with a lamp over the door
    else if (h < 0.525 && y > 9) { put(0, 0, 1.0, [0.16, 2.0, 0.16], C); put(0, 0, 2.7, [2.0, 1.7, 2.0], [0.42, 0.41, 0.38]); }                                                                                    // water tank
    else if (h < 0.533 && y > 15) put(0, 0, 1.9, [0.06, 3.8, 0.06], [0.12, 0.12, 0.13]);
    else if (h < 0.60) put(0, 0, 0.18, [1.2 + R() * 2, 0.35, 1 + R()], C);
    if (stats[b][0] > 50 && y > stats[b][0] - 6 && h > 0.955) { put(0, 0, 3, [0.1, 6, 0.1], C); beacons.push([x, y + 6.1, z]); }
  }
  for (const w of walls) { const d = Math.hypot(w.x, w.z); if (d > 200 || w.y0 > 6 || w.w < 4 || w.y1 < 9 || w.y1 - w.y0 < 7 || R() < 0.45) continue; for (const [m, l] of runs(w)) { if (l < 3) continue;      // roof rails
    for (const y of [0.55, 1.05]) box(w, m, w.y1 + y, -0.45, [l - 0.4, 0.045, 0.045], [0.2, 0.2, 0.21]); for (let s = -l / 2 + 0.3; s < l / 2; s += 1.6) box(w, m + s, w.y1 + 0.55, -0.45, [0.045, 1.1, 0.045], [0.2, 0.2, 0.21]); } }

  const unit = new THREE.BoxGeometry(1, 1, 1), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', unit.attributes.position); g.setAttribute('normal', unit.attributes.normal); g.setIndex(unit.index);
  const mats = new Float32Array(list.length * 16), tint = new Float32Array(list.length * 4), M = new THREE.Matrix4(), X = new THREE.Matrix4(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  list.forEach((b, i) => { const off = b.off ?? 0, n = new THREE.Vector3(...b.n), t = new THREE.Vector3(b.n[2], 0, -b.n[0]); M.makeBasis(t, Y, n); if (b.tilt) M.multiply(X.makeRotationX(b.tilt)); if (b.roll) M.multiply(X.makeRotationZ(b.roll)); M.scale(v.set(...b.s)); M.setPosition(b.p[0] + b.n[0] * off, b.y, b.p[2] + b.n[2] * off); M.toArray(mats, i * 16); tint.set([...b.c, b.e ?? 0], i * 4); });
  g.setAttribute('m0', new THREE.InstancedBufferAttribute(mats.filter((_, i) => i % 16 < 4), 4)); g.setAttribute('m1', new THREE.InstancedBufferAttribute(mats.filter((_, i) => i % 16 >= 4 && i % 16 < 8), 4)); g.setAttribute('m2', new THREE.InstancedBufferAttribute(mats.filter((_, i) => i % 16 >= 8 && i % 16 < 12), 4)); g.setAttribute('m3', new THREE.InstancedBufferAttribute(mats.filter((_, i) => i % 16 >= 12), 4)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 4)); g.instanceCount = list.length;
  const mesh = new THREE.Mesh(g, mat(U, 'attribute vec4 m0, m1, m2, m3, tint; varying vec3 vP, vN, vO; varying vec4 vT; void main(){ mat4 M = mat4(m0,m1,m2,m3); vec3 grow = vec3(1.); if (tint.a > 0.) { float pm = max(-(modelViewMatrix*m3).z, 1.)/(projectionMatrix[1][1]*540.); grow = max(vec3(1.), 2.6*pm/vec3(length(m0.xyz),length(m1.xyz),length(m2.xyz))); } vP = (M*vec4(position*grow,1.)).xyz; vN = normalize(mat3(M)*(normal/vec3(dot(m0,m0),dot(m1,m1),dot(m2,m2)))); vO = position; vT = tint; vT.a *= pow(max(grow.x*grow.y, max(grow.y*grow.z, grow.x*grow.z)), -.75); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP,1.); }', /* glsl */`
    varying vec3 vN, vO; varying vec4 vT;
    void main(){ vec3 n = normalize(vN), V = normalize(vP-uCam); Lit F = field(vP + n*.8); vec3 L = facing(F, n) + skyLight(n)*(.25+.75*F.sky); if (vT.a > 0.) { gl_FragColor = vec4(vT.rgb*vT.a, 1.); return; }
      vec3 r = reflect(V,n); float fr = pow(1.-clamp(dot(-V,n),0.,1.),4.); vec3 c = vT.rgb*L*(.75+.4*vn(vP.xz*1.7+vP.y)) + shine(F, r, 14.)*.05 + skyLight(r)*fr*.25;
      float foot = smoothstep(-.5,-.2,vO.y); c *= mix(.6,1.,foot); gl_FragColor = vec4(c, 1.); }`)); mesh.frustumCulled = false;
  return { mesh, lights, beacons, count: list.length };
}
