// Lit signs, shop boards and posters, and where the big screens hang. Every name and picture is invented; the words are
// everyday Japanese. Each sign is a real lamp: it goes into the list that lights the street.
import * as THREE from 'three';
import { rng } from '../core/math.js';
import { mat, en, NSCREEN } from './city-common.js';

// [word, what kind of shop]: two boards of the same kind never hang near each other
const V = [['カラオケ', 'k'], ['居酒屋', 'i'], ['薬', 'd'], ['本とまんが', 'b'], ['ラーメン', 'r'], ['コーヒー', 'c'], ['24時間営業', 'h'], ['寿司処', 's'], ['焼肉', 'y'], ['喫茶こもれび', 'c'], ['美容室', 'm'], ['歯科', 't'], ['英会話', 'e'], ['不動産', 'f'], ['まんが喫茶', 'n'], ['餃子酒場', 'g'],
  ['天ぷら', 'p'], ['占いの館', 'u'], ['眼科', 'o'], ['整体院', 'q'], ['串かつ', 'x'], ['もつ鍋', 'z'], ['楽器', 'a'], ['古書店', 'j'], ['鉄板焼', 'l'], ['立ち飲み', 'v'], ['内科', 'w'], ['洋食', 'A'], ['質屋', 'B'], ['酒場', 'C'], ['囲碁将棋', 'D'], ['写真館', 'E']];
const H = [['カラオケ ほしぞら', 'k'], ['居酒屋 つきあかり', 'i'], ['くすり 化粧品', 'd'], ['本・文具', 'b'], ['らーめん 一番星', 'r'], ['珈琲と軽食', 'c'], ['24時間営業', 'h'], ['寿司 うしお', 's'], ['炭火焼肉', 'y'], ['めがね・時計', 'o'], ['ゲームセンター', 'F'], ['古着と雑貨', 'G'], ['うどん そば', 'H'], ['スマホ修理', 'I'], ['たこ焼き', 'J'], ['旅行案内', 'K'],
  ['靴と鞄', 'L'], ['花屋 はなうた', 'M'], ['中古カメラ', 'E'], ['焼きたてパン', 'N'], ['帽子と傘', 'O'], ['天丼 あさひ', 'p'], ['レコード', 'a'], ['文房具', 'P'], ['和菓子 みずき', 'Q'], ['両替', 'R'], ['紳士服', 'S'], ['おもちゃ', 'T'], ['ネイルサロン', 'm'], ['海鮮丼', 'U'], ['ドーナツ', 'V'], ['家電と電池', 'W']];
// ground, letters, neon (dark board with glowing tubes)
const STYLE = [['#f6f2e6', '#c80a14'], ['#d00a18', '#fff4e0'], ['#e9f7ee', '#006a30'], ['#0a3cc8', '#ffffff'], ['#ffc400', '#1a0e00'], ['#0a0608', '#ff7a1a', 1], ['#ff5a00', '#fff8ee'], ['#07080c', '#ff2a6a', 1], ['#04070c', '#2ad8ff', 1], ['#fbe6c0', '#6a3006'], ['#d81a6a', '#fff0f6'], ['#eef6ff', '#0a48b8'],
  ['#0a8a3a', '#f4fff6'], ['#0b0a08', '#ffe9b8', 1], ['#5a0ab0', '#ffe04a'], ['#c8000c', '#ffe23c'], ['#0a0506', '#ff3018', 1], ['#00a0a8', '#ffffff'], ['#fff6da', '#181410'], ['#060a06', '#5aff7a', 1]];
const FONT = '"Yu Gothic", Meiryo, "Noto Sans SC", sans-serif', S = 4096;
const vStyle = i => (i * 7 + 1) % 20, hStyle = i => (i * 3 + (i >> 3) * 2 + 4) % 20;
export const vuv = i => { const x = i % 16, y = i >> 4; return [x / 16 + 0.0012, 1 - (y + 1) / 4 + 0.0012, (x + 1) / 16 - 0.0012, 1 - y / 4 - 0.0012]; };
export const huv = i => { const x = i % 4, y = i >> 2; return [x / 4 + 0.0012, 0.5 - (y + 1) / 32 + 0.0012, (x + 1) / 4 - 0.0012, 0.5 - y / 32 - 0.0012]; };
const puv = i => { const x = i % 8, y = i >> 3; return [x / 8 + 0.001, 0.25 - (y + 1) / 8 + 0.001, (x + 1) / 8 - 0.001, 0.25 - y / 8 - 0.001]; };

/** One sheet holds every board: 32 upright, 32 flat, 16 posters. */
export function atlas() {
  const c = Object.assign(document.createElement('canvas'), { width: S, height: S }), g = c.getContext('2d', { willReadFrequently: true }), R = rng(17);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const board = (x, y, w, h, [bg, fg, neon]) => {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h);
    if (!neon) { const q = g.createLinearGradient(x, y, x + (w > h ? 0 : w), y + (w > h ? h : 0)); q.addColorStop(0, 'rgba(0,0,0,.30)'); q.addColorStop(0.3, 'rgba(0,0,0,0)'); q.addColorStop(0.7, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = q; g.fillRect(x, y, w, h); }   // tubes inside sit along the middle
  };
  const text = (t, x, y, max, [, fg, neon]) => { g.fillStyle = fg; if (neon) { g.shadowColor = fg; g.shadowBlur = 34; g.fillText(t, x, y, max); g.shadowBlur = 14; g.fillText(t, x, y, max); g.shadowBlur = 0; g.fillStyle = '#ffffff'; g.globalAlpha = 0.55; g.fillText(t, x, y, max); g.globalAlpha = 1; } else g.fillText(t, x, y, max); };
  V.forEach(([w], i) => { const x = (i % 16) * 256, y = (i >> 4) * 1024, st = STYLE[vStyle(i)]; board(x, y, 256, 1024, st);
    if (st[2]) { g.strokeStyle = st[1]; g.lineWidth = 7; g.shadowColor = st[1]; g.shadowBlur = 26; g.strokeRect(x + 20, y + 20, 216, 984); g.shadowBlur = 0; } else if (i % 3 === 0) { g.fillStyle = st[1]; g.fillRect(x, y, 256, 96); g.fillRect(x, y + 928, 256, 96); } else if (i % 3 === 1) { g.strokeStyle = st[1]; g.lineWidth = 9; g.strokeRect(x + 16, y + 16, 224, 992); }
    const ch = [...w.replace('24', '㉔')], room = i % 3 === 0 && !st[2] ? 780 : 930, step = Math.min(236, room / ch.length); g.font = `900 ${Math.min(196, step * 0.92)}px ${FONT}`;
    ch.forEach((l, k) => { const cy = y + 512 + (k - (ch.length - 1) / 2) * step; if (l === 'ー') { g.save(); g.translate(x + 128, cy); g.rotate(Math.PI / 2); g.scale(1, -1); text('ー', 0, 0, 240, st); g.restore(); } else text(l === '㉔' ? '24' : l, x + 128, cy, 236, st); }); g.restore(); });
  H.forEach(([w], i) => { const x = (i % 4) * 1024, y = 2048 + (i >> 2) * 128, st = STYLE[hStyle(i)]; board(x, y, 1024, 128, st); if (!st[2] && i % 2) { g.fillStyle = st[1]; g.fillRect(x, y + 114, 1024, 14); }
    const mark = R(); g.fillStyle = st[1]; g.beginPath(); if (mark < 0.4) g.arc(x + 74, y + 62, 36, 0, 7); else if (mark < 0.7) g.rect(x + 40, y + 28, 68, 68); else { g.moveTo(x + 74, y + 24); g.lineTo(x + 112, y + 98); g.lineTo(x + 36, y + 98); } g.fill(); g.fillStyle = st[0]; g.beginPath(); g.arc(x + 74 + (R() - 0.5) * 14, y + 64, 16, 0, 7); g.fill();
    g.font = `800 92px ${FONT}`; text(w, x + 570, y + 64, 820, st); g.restore(); });
  // posters: simple printed pictures, lit from behind
  for (let i = 0; i < 16; i++) { const x = (i % 8) * 512, y = 3072 + (i >> 3) * 512, h = R() * 360, W = 512; g.save(); g.beginPath(); g.rect(x, y, W, W); g.clip();
    const q = g.createLinearGradient(x, y, x + W * R(), y + W); q.addColorStop(0, `hsl(${h},85%,${38 + R() * 25}%)`); q.addColorStop(1, `hsl(${h + 40 + R() * 60},80%,${14 + R() * 20}%)`); g.fillStyle = q; g.fillRect(x, y, W, W);
    for (let k = 0; k < 5; k++) { g.fillStyle = `hsla(${h + 160 + R() * 80},90%,${55 + R() * 30}%,${0.25 + R() * 0.4})`; g.beginPath(); if (i % 3 === 0) g.arc(x + R() * W, y + R() * W, 30 + R() * 130, 0, 7); else if (i % 3 === 1) { const a = x + R() * W; g.moveTo(a, y); g.lineTo(a + 60 + R() * 70, y); g.lineTo(a - 160, y + W); g.lineTo(a - 260, y + W); } else g.ellipse(x + R() * W, y + W * (0.5 + R() * 0.6), 90 + R() * 160, 40 + R() * 90, R(), 0, 7); g.fill(); }
    g.fillStyle = '#fff'; g.font = `900 ${96}px ${FONT}`; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 16; g.fillText(['新作', '秋冬', '開店', '半額', '限定', '入荷', '音楽', '旅へ'][i % 8], x + 170 + R() * 170, y + 110 + R() * 260); g.shadowBlur = 0; g.fillRect(x + 40, y + W - 78, 250 + R() * 160, 12); g.fillRect(x + 40, y + W - 48, 150 + R() * 120, 8); g.restore(); }
  // average light of every board, measured from the picture itself
  const s = Object.assign(document.createElement('canvas'), { width: 64, height: 128 }), k = s.getContext('2d', { willReadFrequently: true }); k.imageSmoothingQuality = 'high';
  const mean = (x, y, w, h) => { k.drawImage(c, x, y, w, h, 0, 0, 16, 16); const d = k.getImageData(0, 0, 16, 16).data, o = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) o[j] += ((d[i + j] / 255) ** 2.2) / 256; return o; };
  const avg = { v: V.map((_, i) => mean((i % 16) * 256, (i >> 4) * 1024, 256, 1024)), h: H.map((_, i) => mean((i % 4) * 1024, 2048 + (i >> 2) * 128, 1024, 128)), p: Array.from({ length: 16 }, (_, i) => mean((i % 8) * 512, 3072 + (i >> 3) * 512, 512, 512)) };
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { tex: t, avg };
}

/** Quads collected into one mesh. ax by ay must point out of the front. */
export class Quads {
  constructor() { this.p = []; this.uv = []; this.c = []; this.id = []; }
  add(o, ax, ay, uv, col, id = 0) { const P = (i, j) => [o[0] + ax[0] * i + ay[0] * j, o[1] + ax[1] * i + ay[1] * j, o[2] + ax[2] * i + ay[2] * j];
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { this.p.push(...P(i, j)); this.uv.push(uv[0] + (uv[2] - uv[0]) * i, uv[1] + (uv[3] - uv[1]) * j); this.c.push(...col); this.id.push(id); } }
  mesh(m) { const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', this.p, 3], ['uv', this.uv, 2], ['tint', this.c, 3], ['id', this.id, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); const q = new THREE.Mesh(g, m); q.frustumCulled = false; return q; }
}
const mul = (a, k) => a.map(v => v * k);

/** Hands out words so that the same kind of shop never repeats within `gap` metres. */
export function chooser(R) {
  const used = []; const pick = (list, x, z, y, gap, ok = () => true) => { const start = Math.floor(R() * list.length); let best = start, far = -1;
    for (let k = 0; k < list.length; k++) { const i = (start + k) % list.length; if (!ok(i)) continue; let d = 1e9; for (const u of used) if (u.w === list[i][1]) d = Math.min(d, Math.hypot(u.x - x, u.z - z, (u.y - y) * 0.7)); if (d > gap) { best = i; far = 1e9; break; } if (d > far) { far = d; best = i; } }
    used.push({ w: list[best][1], x, z, y }); return best; };
  return { v: (x, y, z, gap = 60) => pick(V, x, z, y, gap), h: (x, y, z, gap = 55, ok) => pick(H, x, z, y, gap, ok) };
}

export function signs(U, walls, grid, A, cam, show, word) {
  const gh = (x, z) => { const i = Math.floor(x + 512), k = Math.floor(z + 512); return i < 0 || k < 0 || i > 1023 || k > 1023 ? 0 : grid[k * 1024 + i]; };
  const seen = (x, y, z) => { const dx = x - cam[0], dy = y - cam[1], dz = z - cam[2], l = Math.hypot(dx, dz), n = Math.ceil(l); for (let i = 3; i < n - 1; i++) { const k = i / n; if (gh(cam[0] + dx * k, cam[2] + dz * k) > cam[1] + dy * k) return false; } return true; };
  const group = new THREE.Group(), flat = new Quads(), dark = new Quads(), scr = new Quads(), R = rng(23), list = [], lights = [], tubes = [];
  const facing = w => ((cam[0] - w.x) * w.nx + (cam[2] - w.z) * w.nz) / Math.hypot(cam[0] - w.x, cam[2] - w.z);
  const open = (w, s, y) => { const tx = w.nz, tz = -w.nx; return seen(w.x + tx * s + w.nx * 0.8, y, w.z + tz * s + w.nz * 0.8) && gh(w.x + tx * s + w.nx * 2.5, w.z + tz * s + w.nz * 2.5) < y; };
  // ---- big screens. The landmark's one wraps round the corner of the glass tower facing the crossing.
  const hang = (id, w, sw, sh, sy, off = 0) => list.push({ ...w, x: w.x + w.nz * off, z: w.z - w.nx * off, id, sw, sh, sy });
  hang(0, { x: -7.14, z: -29.3, nx: 0.1193, nz: 0.9929 }, 16.3, 19.5, 8.2, 0.36); hang(1, { x: 3.29, z: -39.71, nx: 0.9786, nz: 0.2056 }, 17.6, 19.5, 8.2, -0.79);
  [null, null, { e: -48, n: 8, wt: 1.3, max: 15 }, { e: 30, n: 34, max: 14 }, { e: -36, n: -26, max: 13 }, { e: -36, n: 52, max: 13 }, { e: 6, n: 66, max: 14 }].forEach((want, id) => { if (!want) return;
    const [wx, wz] = en(want.e, want.n); let best = null, score = 0;
    for (const w of walls) { if (w.w < 7 || w.y1 < 12) continue; const d = Math.hypot(w.x - wx, w.z - wz); if (d > 34) continue; const f = facing(w); if (f < 0.18) continue;
      if (list.some(s => Math.hypot(s.x - w.x, s.z - w.z) < 17)) continue;
      const sw = Math.min(w.w - 0.8, want.max), y0 = Math.max(w.y0, 7.5), sh = Math.min(w.y1 - y0 - 1, sw * 0.64, 9.5); if (sh < 4) continue;
      let v = 0; for (const a of [-0.4, 0, 0.4]) for (const b of [0.2, 0.5, 0.85]) v += open(w, a * sw, y0 + sh * b) ? 1 : 0;
      const sc = (v / 9) ** 3 * sw * sh * (0.4 + f) / (1 + (d / 18) ** 2); if (sc > score) { score = sc; best = { ...w, sw, sh, sy: y0 + (w.y1 - y0 - sh > 6 ? 2 : 0) }; } }
    if (best) list.push({ ...best, id }); });
  const frame = (o, ax, ay, n, w, h) => { const b = 0.4, d = 0.42; dark.add([o[0] - ax[0] * b - n[0] * 0.05, o[1] - b, o[2] - ax[2] * b - n[2] * 0.05], mul(ax, w + 2 * b), [0, h + 2 * b, 0], [0, 0, 1, 1], [0.03, 0.03, 0.033]);
    for (const [dx, dy, lx, ly] of [[-b, -b, w + 2 * b, 0], [-b, h + b, w + 2 * b, 0]]) dark.add([o[0] + ax[0] * dx - n[0] * d, o[1] + dy, o[2] + ax[2] * dx - n[2] * d], mul(ax, lx), mul(n, d), [0, 0, 1, 1], [0.05, 0.05, 0.055]); };
  list.forEach(s => { const t = [s.nz, 0, -s.nx], n = [s.nx, 0, s.nz], o = [s.x - t[0] * s.sw / 2 + n[0] * 0.5, s.sy, s.z - t[2] * s.sw / 2 + n[2] * 0.5];
    scr.add(o, mul(t, s.sw), [0, s.sh, 0], [0, 0, 1, 1], [1, 1, 1], s.id); show.size[s.id].set(s.sw, s.sh); frame(o, t, [0, 1, 0], n, s.sw, s.sh);
    U.uScrP.value[s.id].set(s.x + n[0] * 0.5, s.sy + s.sh / 2, s.z + n[2] * 0.5, s.sw); U.uScrN.value[s.id].set(s.nx, 0, s.nz, s.sh); });
  const px = show.measure();
  list.forEach(s => { const a = s.sw * s.sh / 16 / Math.PI; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const u = ((i + 0.5) / 4 - 0.5) * s.sw; lights.push({ p: [s.x + s.nz * u + s.nx * 0.9, s.sy + s.sh * (j + 0.5) / 4, s.z - s.nx * u + s.nz * 0.9], n: [s.nx, 0, s.nz], c: mul(px(s.id, i, j), a), r: s.sw / 5 }); } });
  const clear = (x, y, z, pad = 0.6) => !list.some(s => Math.abs((x - s.x) * s.nx + (z - s.z) * s.nz) < 2.8 && Math.abs((x - s.x) * s.nz - (z - s.z) * s.nx) < s.sw / 2 + pad && y > s.sy - 3 && y < s.sy + s.sh + 1.2);
  // ---- blade signs: slim lit boxes standing out from the wall, with a frame and brackets
  const blade = (p, t, n, y, h, wd, i, g) => { const th = 0.13, e = [p[0] + n[0] * 0.3, y, p[2] + n[2] * 0.3], out = mul(n, wd), up = [0, h, 0], uv = vuv(i), col = [g, g, g];
    flat.add([e[0] + out[0] + t[0] * th, y, e[2] + out[2] + t[2] * th], mul(out, -1), up, uv, col); flat.add([e[0] - t[0] * th, y, e[2] - t[2] * th], out, up, uv, col);
    dark.add([e[0] + out[0] - t[0] * th, y, e[2] + out[2] - t[2] * th], mul(t, 2 * th), up, [0, 0, 1, 1], [0.05, 0.05, 0.055]); dark.add([e[0] + t[0] * th, y + h, e[2] + t[2] * th], out, mul(t, -2 * th), [0, 0, 1, 1], [0.05, 0.05, 0.055]);
    for (const b of [0.12, 0.88]) dark.add([p[0], y + h * b, p[2]], mul(n, 0.32), [0, 0.09, 0], [0, 0, 1, 1], [0.03, 0.03, 0.03]);
    const a = A.avg.v[i], n2 = Math.max(1, Math.round(h / 3)); for (const s of [1, -1]) for (let k = 0; k < n2; k++) lights.push({ p: [e[0] + out[0] * 0.5 + t[0] * 0.3 * s, y + h * (k + 0.5) / n2, e[2] + out[2] * 0.5 + t[2] * 0.3 * s], n: mul(t, s), c: mul(a, g * wd * h / n2 / Math.PI * 1.25), r: 0.9, k: 0.8 }); };
  const panel = (w, s, y, wd, h, uv, g, avg, out = 0.22) => { const t = [w.nz, 0, -w.nx], n = [w.nx, 0, w.nz], p = [w.x + t[0] * (s - wd / 2) + n[0] * out, y, w.z + t[2] * (s - wd / 2) + n[2] * out];
    flat.add(p, mul(t, wd), [0, h, 0], uv, [g, g, g]); for (const [yy, d] of [[y + h, -1], [y, 1]]) dark.add([p[0] - (d > 0 ? n[0] * out : 0), yy, p[2] - (d > 0 ? n[2] * out : 0)], mul(t, wd), mul(n, d * out), [0, 0, 1, 1], [0.05, 0.05, 0.055]);
    const m = Math.max(1, Math.round(wd / 4)); for (let k = 0; k < m; k++) { const u = s + ((k + 0.5) / m - 0.5) * wd; lights.push({ p: [w.x + t[0] * u + n[0] * (out + 0.35), y + h / 2, w.z + t[2] * u + n[2] * (out + 0.35)], n, c: mul(avg, g * wd * h / m / Math.PI * 1.2), r: 0.8 }); } };
  const near = walls.filter(w => Math.hypot(w.x, w.z) < 340 && w.y1 > 8 && w.w > 2.6 && w.y0 < 5 && (w.shop || w.free >= 3) && !(w.b === 543 && w.nz > 0.5));
  for (const w of near) {
    const d = Math.hypot(w.x, w.z), t = [w.nz, 0, -w.nx], n = [w.nx, 0, w.nz], at = s => [w.x + t[0] * s, 0, w.z + t[2] * s], busy = d < 100 ? 0.86 : d < 170 ? 0.6 : 0.36;
    if (R() < busy) { const s = (R() < 0.5 ? -1 : 1) * (w.w / 2 - 0.4 - R() * 0.4), p = at(s); let y = 4.9 + R() * 1.6; const top = Math.min(w.y1 - 0.5, 14 + R() * 16);
      if (gh(p[0] + n[0] * 1.6, p[2] + n[2] * 1.6) < y) while (y < top - 2.4) { const h = Math.min(top - y, 2.4 + R() * R() * 7), wd = 0.8 + h * 0.07 + R() * 0.35; if (clear(p[0], y + h / 2, p[2], 1.2)) blade(p, t, n, y, h, wd, word.v(p[0], y, p[2]), 2.1 + R() * 2.4); y += h + 0.25 + R() * 0.9; } }
    if (R() < busy * 0.8 && w.w > 4) { const wd = Math.min(w.w - 0.6, 3 + R() * 6), s = (R() - 0.5) * (w.w - wd - 0.5); let y = 8.1 + 3.4 * Math.floor(R() * 2); const floors = 1 + Math.floor(R() * 3), p = at(s);
      for (let f = 0; f < floors && y + 1.2 < w.y1 - 0.4; f++, y += 3.4 + (R() < 0.3 ? 3.4 : 0)) if (clear(p[0], y, p[2], wd / 2)) { const i = word.h(p[0], y, p[2]); panel(w, s, y, wd, 0.7 + R() * 0.4, huv(i), 1.7 + R() * 2, A.avg.h[i]); } }
    if (R() < 0.30 && w.w > 5 && w.y1 > 13) { const h = Math.min(w.y1 - 9, 3.4 + R() * 5), wd = Math.min(w.w - 0.8, h * (0.7 + R() * 0.5)), y = 8 + R() * Math.max(0, w.y1 - 9.5 - h), s = (R() - 0.5) * (w.w - wd - 0.6), i = Math.floor(R() * 16), p = at(s); if (h > 3 && clear(p[0], y + h / 2, p[2], wd / 2)) panel(w, s, y, wd, h, puv(i), 2.0 + R() * 1.4, A.avg.p[i], 0.3); }
    // a line of light up a corner or along a floor
    if (R() < 0.16 * busy && w.y1 > 14) { const c = [[5, 0.5, 1.6], [0.5, 3.2, 5.5], [5.5, 3.2, 1.4], [4.5, 4.8, 5.2]][Math.floor(R() * 4)], s = (R() < 0.5 ? -1 : 1) * (w.w / 2 - 0.12), p = at(s), top = w.y1 - 0.4; tubes.push({ a: [p[0] + n[0] * 0.12, 6, p[2] + n[2] * 0.12], h: top - 6, c }); for (let y = 8; y < top; y += 5) lights.push({ p: [p[0] + n[0] * 0.6, y, p[2] + n[2] * 0.6], n, c: mul(c, 0.12), r: 0.6 }); }
    // a lit hoarding on the roof edge
    if (R() < 0.10 && w.w > 7 && w.y1 > 14 && w.y1 < 45 && facing(w) > 0.3 && w.b !== 543) { const wd = Math.min(w.w - 0.6, 9 + R() * 4), i = word.h(w.x, w.y1, w.z), h = wd * 0.17; panel({ ...w, x: w.x - n[0] * 0.8, z: w.z - n[2] * 0.8 }, 0, w.y1 + 1.0, wd, h, huv(i), 2.6, A.avg.h[i], 0.3); for (let k = 0; k <= 4; k++) { const p = at((k / 4 - 0.5) * wd); dark.add([p[0] - n[0] * 0.9, w.y1, p[2] - n[2] * 0.9], mul(t, 0.12), [0, h + 1.1, 0], [0, 0, 1, 1], [0.03, 0.03, 0.03]); } }
  }
  // the dark block on the right of the rooftop view carries a stack of blade signs high up
  for (const [x, z, y, hs] of [[42.6, -10.5, 26, [5.2, 3.6]]]) { let q = y; for (const h of hs) { blade([x, 0, z], [0.975, 0, 0.222], [-0.222, 0, 0.975], q, h, 1.5, word.v(x, q, z), 3); q += h + 0.5; } }
  const build = () => {
  const VS = 'attribute vec3 tint; varying vec3 vP, vT; varying vec2 vUv; void main(){ vP = position; vUv = uv; vT = tint; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';
  group.add(flat.mesh(mat(U, VS, 'uniform sampler2D uAtlas; varying vec2 vUv; varying vec3 vT; void main(){ vec3 c = texture2D(uAtlas, vUv).rgb*vT; c *= .86 + .28*(vn(vec2(vP.x+vP.z, vP.y)*.9)-.3); gl_FragColor = vec4(c + .003, 1.); }', { side: THREE.FrontSide }, { uAtlas: { value: A.tex } })));
  group.add(dark.mesh(mat(U, VS, 'varying vec3 vT; varying vec2 vUv; void main(){ vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(n, vP-uCam) > 0.) n = -n; gl_FragColor = vec4(vT*light(vP, n), 1.); }')));
  group.add(scr.mesh(mat(U, 'attribute float id; varying vec3 vP; varying vec2 vUv; varying float vId; void main(){ vP = position; vUv = uv; vId = id; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', /* glsl */`
    uniform vec2 uSize[${NSCREEN}]; varying vec2 vUv; varying float vId;
    void main(){ int i = int(vId+.5); vec2 sz = uSize[i]; vec2 px = vUv*sz/.10; float fw = fwidth(px.x)+fwidth(px.y); vec2 k = fwidth(vUv);
      vec3 c = texture2D(uShow, sheet(float(i), vUv)).rgb; vec2 q = abs(fract(px)-.5); c *= mix(.55 + .9*smoothstep(.5,.3,max(q.x,q.y)), 1., clamp(fw*1.1-.1, 0., 1.));      // lamps 10 cm apart, when close enough to see
      vec2 s = vUv*sz/vec2(1.92,1.08); vec2 cell = floor(s); c *= .965 + .07*h21(cell+vId*7.); vec2 sf = fract(s); c *= 1. - .16*clamp(1.-max(k.x*sz.x,k.y*sz.y)*7.,0.,1.)*(step(sf.x,.012)+step(sf.y,.02));      // cabinets
      vec3 V = normalize(uCam-vP); float a = abs(dot(V, vec3(uScrN[i].x,0.,uScrN[i].z))); gl_FragColor = vec4(c*(.62+.38*smoothstep(.05,.6,a)) + .01, 1.); }`, {}, { uSize: { value: show.size } })));
  if (tubes.length) { const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0); const m = new THREE.InstancedMesh(box, mat(U, 'attribute vec3 tint; varying vec3 vP, vT; void main(){ vec4 w = instanceMatrix*vec4(position,1.); vP = w.xyz; vT = tint; gl_Position = projectionMatrix*modelViewMatrix*w; }', 'varying vec3 vT; void main(){ gl_FragColor = vec4(vT*1.6, 1.); }'), tubes.length), d = new THREE.Object3D();
    box.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(tubes.flatMap(q => q.c)), 3)); tubes.forEach((q, i) => { d.position.set(...q.a); d.scale.set(0.1, q.h, 0.1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.frustumCulled = false; group.add(m); }
  return group; };
  return { build, lights, screens: list, clear, panel, atlas: A };
}
