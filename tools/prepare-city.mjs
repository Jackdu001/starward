// Turns the raw downloads into what the city and climb zones load: assets/large/city/.
//   node tools/prepare-city.mjs            everything
//   node tools/prepare-city.mjs street     only the detailed city round the crossing (plateau.*, height.bin, tex*.jpg)
// PLATEAU b3dm tiles (Draco + WebP) -> metres east / up / south of the crossing; OSM -> compact binaries; Black Marble crop.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import http from 'node:http';
import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
import { ShapeUtils, Vector2 } from 'three';
const ROOT = path.resolve(import.meta.dirname, '..'), RAW = path.join(ROOT, 'assets/raw'), OUT = path.join(ROOT, 'assets/large/city'), require = createRequire(import.meta.url);
fs.mkdirSync(OUT, { recursive: true });
const LAT0 = 35.6595, LON0 = 139.7005, D = Math.PI / 180;
const rand = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- Earth-centred coordinates to local east / up / south ----------
const A = 6378137, E2 = 0.00669437999014;
const ecef = (lat, lon, h) => { const s = Math.sin(lat * D), N = A / Math.sqrt(1 - E2 * s * s); return [(N + h) * Math.cos(lat * D) * Math.cos(lon * D), (N + h) * Math.cos(lat * D) * Math.sin(lon * D), (N * (1 - E2) + h) * s]; };
const O = ecef(LAT0, LON0, 0), sl = Math.sin(LAT0 * D), cl = Math.cos(LAT0 * D), so = Math.sin(LON0 * D), co = Math.cos(LON0 * D);
const EV = [-so, co, 0], NV = [-sl * co, -sl * so, cl], UV = [cl * co, cl * so, sl];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const local = p => { const d = [p[0] - O[0], p[1] - O[1], p[2] - O[2]]; return [dot(d, EV), dot(d, UV), -dot(d, NV)]; };

// ---------- Draco ----------
const DR = path.join(ROOT, 'node_modules/three/examples/jsm/libs/draco/gltf');
const factory = new Function('module', 'exports', 'require', '__dirname', fs.readFileSync(path.join(DR, 'draco_wasm_wrapper.js'), 'utf8') + '; return DracoDecoderModule;')({ exports: {} }, {}, require, DR);
const draco = await factory({ wasmBinary: fs.readFileSync(path.join(DR, 'draco_decoder.wasm')) });
function decode(bytes, ids) {
  const dec = new draco.Decoder(), mesh = new draco.Mesh(), buf = new draco.DecoderBuffer(); buf.Init(new Int8Array(bytes), bytes.length);
  const st = dec.DecodeBufferToMesh(buf, mesh); if (!st.ok()) throw Error('draco ' + st.error_msg());
  const n = mesh.num_points(), out = {};
  for (const [name, id] of Object.entries(ids)) { const at = dec.GetAttributeByUniqueId(mesh, id), arr = new draco.DracoFloat32Array(); dec.GetAttributeFloatForAllPoints(mesh, at, arr); const v = new Float32Array(arr.size()); for (let i = 0; i < v.length; i++) v[i] = arr.GetValue(i); out[name] = v; draco.destroy(arr); }
  const f = mesh.num_faces(), idx = new Uint32Array(f * 3), ia = new draco.DracoInt32Array();
  for (let i = 0; i < f; i++) { dec.GetFaceFromMesh(mesh, i, ia); for (let k = 0; k < 3; k++) idx[i * 3 + k] = ia.GetValue(k); }
  draco.destroy(ia); draco.destroy(mesh); draco.destroy(dec); draco.destroy(buf); return { ...out, idx, n };
}

// ---------- PLATEAU tiles ----------
const tileset = JSON.parse(fs.readFileSync(path.join(RAW, 'plateau/tileset.json')));
const leaves = []; (function walk(t) { const u = t.content && (t.content.uri || t.content.url); if (u && fs.existsSync(path.join(RAW, 'plateau', u)) && t.geometricError === 0) leaves.push(u); (t.children || []).forEach(walk); })(tileset.root);
const tris = [], textures = []; let batchBase = 0;
for (const u of leaves) {
  const b = fs.readFileSync(path.join(RAW, 'plateau', u)), ftj = b.readUInt32LE(12), ftb = b.readUInt32LE(16), btj = b.readUInt32LE(20), btb = b.readUInt32LE(24);
  const batches = JSON.parse(b.slice(28, 28 + ftj).toString()).BATCH_LENGTH; const g = b.slice(28 + ftj + ftb + btj + btb), jl = g.readUInt32LE(12), j = JSON.parse(g.slice(20, 20 + jl).toString()), bin = g.slice(20 + jl + 8);
  const view = i => { const v = j.bufferViews[i]; return bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); };
  let tex = -1; if (j.images?.length) { tex = textures.length; const tmp = path.join(os.tmpdir(), `starward-city-${process.pid}.webp`); fs.writeFileSync(tmp, view(j.images[0].bufferView));
    // Daytime photos: kept small and soft, so no advert or logo can be read. Only brightness is used in the zone.
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-vf', "scale='min(1024,iw/4)':-2,gblur=sigma=1.1,format=gray", '-q:v', '4', path.join(OUT, `tex${tex}.jpg`)]); fs.rmSync(tmp); textures.push(`tex${tex}.jpg`); }
  const c = j.extensions.CESIUM_RTC.center;
  for (const prim of j.meshes[0].primitives) {
    const x = prim.extensions.KHR_draco_mesh_compression, m = decode(view(x.bufferView), x.attributes), hasUv = !!m.TEXCOORD_0;
    for (let f = 0; f < m.idx.length; f += 3) {
      const v = [0, 1, 2].map(k => { const i = m.idx[f + k], p = [m.POSITION[i * 3], m.POSITION[i * 3 + 1], m.POSITION[i * 3 + 2]]; return { p: local([p[0] + c[0], -p[2] + c[1], p[1] + c[2]]), uv: hasUv ? [m.TEXCOORD_0[i * 2], m.TEXCOORD_0[i * 2 + 1]] : [0, 0] }; });
      const batch = batchBase + Math.round(m._BATCHID[m.idx[f]]);
      const e1 = v[1].p.map((q, k) => q - v[0].p[k]), e2 = v[2].p.map((q, k) => q - v[0].p[k]);
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n); if (l < 1e-5) continue;
      tris.push({ v, n: n.map(q => q / l), area: l / 2, batch, tex: hasUv ? tex : -1 });
    }
  }
  batchBase += batches;
}
// Each building stands on flat ground.
const lo = new Array(batchBase).fill(1e9), hi = new Array(batchBase).fill(-1e9);
for (const t of tris) for (const v of t.v) { lo[t.batch] = Math.min(lo[t.batch], v.p[1]); hi[t.batch] = Math.max(hi[t.batch], v.p[1]); }
for (const t of tris) for (const v of t.v) v.p = [v.p[0], v.p[1] - lo[t.batch], v.p[2]];
const height = hi.map((h, i) => Math.max(0, h - lo[i]));
// Height grid, 1 m, +-512 m: used to know what is street, what is building, and what hides what.
const G = 1024, grid = new Float32Array(G * G);
for (const t of tris) { if (t.n[1] < 0.3) continue; const [a, b, c] = t.v.map(v => v.p);
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) + 512)), x1 = Math.min(G - 1, Math.ceil(Math.max(a[0], b[0], c[0]) + 512)), z0 = Math.max(0, Math.floor(Math.min(a[2], b[2], c[2]) + 512)), z1 = Math.min(G - 1, Math.ceil(Math.max(a[2], b[2], c[2]) + 512));
  const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-6) continue;
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const px = x + 0.5 - 512, pz = z + 0.5 - 512, w0 = ((b[2] - c[2]) * (px - c[0]) + (c[0] - b[0]) * (pz - c[2])) / d, w1 = ((c[2] - a[2]) * (px - c[0]) + (a[0] - c[0]) * (pz - c[2])) / d, w2 = 1 - w0 - w1;
    if (w0 >= -0.02 && w1 >= -0.02 && w2 >= -0.02) grid[z * G + x] = Math.max(grid[z * G + x], w0 * a[1] + w1 * b[1] + w2 * c[1]); } }
fs.writeFileSync(path.join(OUT, 'height.bin'), Buffer.from(grid.buffer));
const gh = (x, z) => { const i = Math.floor(x + 512), k = Math.floor(z + 512); return i < 0 || k < 0 || i >= G || k >= G ? 0 : grid[k * G + i]; };
// Walls: flat faces grouped, so windows and signs can be laid out on each one.
const faces = new Map();
for (const t of tris) { if (Math.abs(t.n[1]) > 0.35) continue; const h = Math.hypot(t.n[0], t.n[2]), nx = t.n[0] / h, nz = t.n[2] / h, ang = Math.round(Math.atan2(nz, nx) / (4 * D)), off = Math.round((t.v[0].p[0] * nx + t.v[0].p[2] * nz) / 0.6);
  const key = `${t.batch}|${ang}|${off}`; let f = faces.get(key); if (!f) faces.set(key, f = { batch: t.batch, nx: 0, nz: 0, u0: 1e9, u1: -1e9, y0: 1e9, y1: -1e9, off: 0, area: 0, tris: [] });
  f.nx += nx * t.area; f.nz += nz * t.area; f.area += t.area; f.tris.push(t); }
const walls = [];
for (const f of faces.values()) {
  const h = Math.hypot(f.nx, f.nz); f.nx /= h; f.nz /= h; const tx = f.nz, tz = -f.nx;   // tangent = up x normal
  for (const t of f.tris) for (const v of t.v) { const u = v.p[0] * tx + v.p[2] * tz; f.u0 = Math.min(f.u0, u); f.u1 = Math.max(f.u1, u); f.y0 = Math.min(f.y0, v.p[1]); f.y1 = Math.max(f.y1, v.p[1]); f.off += (v.p[0] * f.nx + v.p[2] * f.nz) / (3 * f.tris.length); }
  const w = f.u1 - f.u0, um = (f.u0 + f.u1) / 2, cx = tx * um + f.nx * f.off, cz = tz * um + f.nz * f.off;
  let free = 0; for (const s of [-0.35, 0, 0.35]) for (const d of [1.6, 3.2]) free += gh(cx + tx * w * s + f.nx * d, cz + tz * w * s + f.nz * d) < 3 ? 1 : 0;
  f.shop = free >= 4 && f.y0 < 1 ? 1 : 0; f.tx = tx; f.tz = tz; f.w = w;
  if (w > 2.5 && f.y1 - f.y0 > 3) walls.push({ x: +cx.toFixed(2), z: +cz.toFixed(2), nx: +f.nx.toFixed(4), nz: +f.nz.toFixed(4), w: +w.toFixed(2), y0: +f.y0.toFixed(2), y1: +f.y1.toFixed(2), b: f.batch, shop: f.shop, free });
  for (const t of f.tris) t.face = f;
}
// Vertex stream per texture: pos3, uv2, face4 (u on wall, wall width, building height, shop), id1 (building number), span2 (foot and top of this wall).
const STRIDE = 12;
const groups = new Map(); for (const t of tris) { if (!groups.has(t.tex)) groups.set(t.tex, []); groups.get(t.tex).push(t); }
const parts = [], chunks = []; let offset = 0;
for (const [tex, list] of groups) {
  const a = new Float32Array(list.length * 3 * STRIDE); let o = 0;
  for (const t of list) for (const v of t.v) { const f = t.face, wall = !!f; a.set([v.p[0], v.p[1], v.p[2], v.uv[0], v.uv[1], wall ? v.p[0] * f.tx + v.p[2] * f.tz - f.u0 : v.p[0], wall ? f.w : 0, height[t.batch], wall ? f.shop : 0, t.batch, wall ? f.y0 : 0, wall ? f.y1 : 0], o); o += STRIDE; }
  parts.push({ tex: tex < 0 ? null : textures[tex], offset, count: list.length * 3 }); offset += list.length * 3; chunks.push(Buffer.from(a.buffer));
}
fs.writeFileSync(path.join(OUT, 'plateau.bin'), Buffer.concat(chunks));
// Spots on roofs for plant rooms, air conditioners and rails: x, y, z, building number, and which way the building faces.
const turn = new Map(); for (const f of faces.values()) { const o = turn.get(f.batch); if (!o || f.area > o.area) turn.set(f.batch, f); }
const roofs = []; let acc = 0, k = 0;
for (const t of tris) { if (t.n[1] < 0.95) continue; acc += t.area; while (acc > 7) { acc -= 7; k++; let r1 = rand(k * 3 + 1), r2 = rand(k * 7 + 2); if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; } const [a, b, c] = t.v.map(v => v.p); const p = [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * r1 + (c[i] - a[i]) * r2);
  const f = turn.get(t.batch), ok = [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].every(([x, z]) => Math.abs(gh(p[0] + x, p[2] + z) - p[1]) < 1);   // not on an edge
  if (ok && Math.abs(gh(p[0], p[2]) - p[1]) < 1) roofs.push(+p[0].toFixed(2), +p[1].toFixed(2), +p[2].toFixed(2), t.batch, f ? +Math.atan2(f.nx, f.nz).toFixed(3) : 0); } }
const stats = height.map((h, i) => [+h.toFixed(1), rand(i + 1)]);
fs.writeFileSync(path.join(OUT, 'plateau.json'), JSON.stringify({ stride: STRIDE, parts, walls, roofs, buildings: stats }));
console.log('plateau:', tris.length, 'triangles,', walls.length, 'walls,', textures.length, 'textures,', roofs.length / 5, 'roof spots');
if (process.argv[2] === 'street') process.exit(0);

// ---------- OSM for the climb ----------
const osm = n => JSON.parse(fs.readFileSync(path.join(RAW, 'osm', n + '.json'))).elements;
const KX = 111320 * Math.cos(LAT0 * D), KZ = 110950, xz = p => [(p.lon - LON0) * KX, -(p.lat - LAT0) * KZ];
{ // Buildings out to 2.6 km as simple blocks: pos3, attr3 (metres along wall or -1 for roof, height, seed).
  const v = []; let count = 0;
  for (const e of osm('buildings')) {
    if (!e.geometry || e.geometry.length < 4) continue; let pts = e.geometry.map(xz); pts.pop();
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length, r = Math.hypot(cx, cz); if (r > 2600) continue;
    const tg = e.tags || {}, seed = rand(e.id % 100000), h = +parseFloat(tg.height) || (+tg['building:levels'] || 0) * 3.3 || 6 + seed * seed * 18 + (rand(e.id % 9973) > 0.96 ? 25 + 45 * rand(e.id % 877) : 0) * Math.exp(-r / 1400);
    let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; } if (area < 0) pts.reverse(); count++;
    let run = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const q = (p, y, u) => v.push(p[0], y, p[1], u, h, seed); q(a, 0, run); q(a, h, run); q(b, h, run + l); q(a, 0, run); q(b, h, run + l); q(b, 0, run + l); run += l + 2; }
    for (const f of ShapeUtils.triangulateShape(pts.map(p => new Vector2(p[0], p[1])), [])) { const o = f.map(i => pts[i]); const c = (o[1][0] - o[0][0]) * (o[2][1] - o[0][1]) - (o[1][1] - o[0][1]) * (o[2][0] - o[0][0]); if (c > 0) [o[1], o[2]] = [o[2], o[1]]; for (const p of o) v.push(p[0], h, p[1], -1, h, seed); }
  }
  fs.writeFileSync(path.join(OUT, 'blocks.bin'), Buffer.from(new Float32Array(v).buffer)); console.log('blocks:', count, 'buildings,', v.length / 18, 'triangles');
}
{ // Roads as line segments: x0, z0, x1, z1, class (0 lane, 1 street, 2 main road, 3 motorway), metres along the road.
  const v = [], cls = { residential: 0, unclassified: 0, tertiary: 1, secondary: 2, primary: 2, trunk: 3, motorway: 3 };
  for (const name of ['streets', 'roads']) for (const e of osm(name)) { const c = cls[e.tags?.highway] ?? 0; let run = rand(e.id % 7919) * 500; const g = e.geometry || [];
    for (let i = 1; i < g.length; i++) { const a = xz(g[i - 1]), b = xz(g[i]), l = Math.hypot(b[0] - a[0], b[1] - a[1]); v.push(a[0], a[1], b[0], b[1], c, run); run += l; } }
  fs.writeFileSync(path.join(OUT, 'roads.bin'), Buffer.from(new Float32Array(v).buffer)); console.log('roads:', v.length / 6, 'segments');
}
{ // Tokyo Bay: coastline drawn as walls, then water flooded out from points in the bay.
  const W = 2048, lon = [139.35, 140.15], lat = [35.19, 35.72], wall = new Uint8Array(W * W), px = p => [(p.lon - lon[0]) / (lon[1] - lon[0]) * W, (lat[1] - p.lat) / (lat[1] - lat[0]) * W];
  for (const e of osm('coast')) { if (e.tags?.natural !== 'coastline') continue; const g = e.geometry; for (let i = 1; i < g.length; i++) { const a = px(g[i - 1]), b = px(g[i]), n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * 2) + 1; for (let s = 0; s <= n; s++) { const x = Math.round(a[0] + (b[0] - a[0]) * s / n), y = Math.round(a[1] + (b[1] - a[1]) * s / n); if (x >= 0 && y >= 0 && x < W && y < W) { wall[y * W + x] = 1; if (x + 1 < W) wall[y * W + x + 1] = 1; } } } }
  // OSM coastlines keep water on their right: seed both sides of every piece and let the two spread, so a gap only bleeds locally.
  const side = new Uint8Array(W * W); let front = [];
  const seed = (x, y, v) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < W && !wall[y * W + x] && !side[y * W + x]) { side[y * W + x] = v; front.push(y * W + x); } };
  for (const e of osm('coast')) { if (e.tags?.natural !== 'coastline') continue; const g = e.geometry; for (let i = 1; i < g.length; i++) { const a = px(g[i - 1]), b = px(g[i]), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1e-6) continue; const rx = -dy / l * 2.2, ry = dx / l * 2.2, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; seed(mx + rx, my + ry, 1); seed(mx - rx, my - ry, 2); } }
  while (front.length) { const next = []; for (const i of front) { const x = i % W, v = side[i]; for (const k of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (k >= 0 && k < W * W && !wall[k] && !side[k]) { side[k] = v; next.push(k); } } front = next; }
  // Where the two spread into each other they leave straight seams. So two more opinions are taken, along every row and every
  // column (crossing a coastline says which side you are now on), and each pixel goes with two out of three.
  const segs = []; for (const e of osm('coast')) { if (e.tags?.natural !== 'coastline') continue; const g = e.geometry; for (let i = 1; i < g.length; i++) segs.push([px(g[i - 1]), px(g[i])]); }
  const scan = axis => {                                                      // axis 0: along rows, 1: down columns
    const cross = Array.from({ length: W }, () => []), o = 1 - axis, out = new Uint8Array(W * W);
    for (const [a, b] of segs) { const lo = Math.min(a[o], b[o]), hi = Math.max(a[o], b[o]); if (hi - lo < 1e-9) continue;
      const wet = axis === 0 ? b[1] < a[1] : b[0] > a[0];                     // water lies on the right of the way
      for (let n = Math.max(0, Math.ceil(lo - 0.5)); n < W && n + 0.5 < hi; n++) cross[n].push([a[axis] + (b[axis] - a[axis]) * (n + 0.5 - a[o]) / (b[o] - a[o]), wet ? 1 : 0]); }
    for (let n = 0; n < W; n++) { const c = cross[n].sort((p, q) => p[0] - q[0]); let k = 0, state = c.length ? 1 - c[0][1] : 2;
      for (let m = 0; m < W; m++) { while (k < c.length && c[k][0] <= m + 0.5) state = c[k++][1]; out[axis === 0 ? n * W + m : m * W + n] = state; } }
    return out;                                                               // 2 = this line never meets a coast
  };
  const rows = scan(0), cols = scan(1);
  const water = Uint8Array.from(side, (q, i) => { const v = [q === 1 ? 1 : 0, rows[i], cols[i]].filter(x => x < 2); return v.reduce((s, x) => s + x, 0) * 2 > v.length ? 255 : 0; });
  const raw = path.join(os.tmpdir(), `starward-water-${process.pid}.raw`); fs.writeFileSync(raw, water);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${W}x${W}`, '-i', raw, '-vf', 'median=radius=5', path.join(OUT, 'water.png')]); fs.rmSync(raw);
  const box = [(lon[0] - LON0) * KX, -(lat[1] - LAT0) * KZ, (lon[1] - LON0) * KX, -(lat[0] - LAT0) * KZ];
  fs.writeFileSync(path.join(OUT, 'water.json'), JSON.stringify({ box, share: water.reduce((s, q) => s + (q > 0), 0) / water.length }));
}
{ // NASA Black Marble tile D1 is too big for ffmpeg, so the installed Chrome cuts out central Japan (134-146 E, 30.5-40.5 N).
  const puppeteer = require('puppeteer-core'), src = path.join(RAW, 'night/BlackMarble_2016_D1.jpg');
  const srv = http.createServer((q, s) => { if (q.url === '/a.jpg') { s.writeHead(200, { 'content-type': 'image/jpeg' }); fs.createReadStream(src).pipe(s); } else { s.writeHead(200, { 'content-type': 'text/html' }); s.end('<body>'); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 600000 }), p = await b.newPage(); await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  const url = await p.evaluate(async () => { const bm = await createImageBitmap(await (await fetch('/a.jpg')).blob(), 10560, 11880, 2880, 2400); const c = document.createElement('canvas'); c.width = 2880; c.height = 2400; c.getContext('2d').drawImage(bm, 0, 0); return c.toDataURL('image/jpeg', 0.95); });
  fs.writeFileSync(path.join(OUT, 'marble.jpg'), Buffer.from(url.split(',')[1], 'base64')); await b.close(); srv.close();
}
console.log('done', OUT);
