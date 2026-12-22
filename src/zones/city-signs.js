// Signs, billboards and the big video screens. Every name and picture is invented; the words are everyday Japanese.
import * as THREE from 'three';
import { rng } from '../core/math.js';
import { mat, VERT, en, hash, NSCREEN } from './city-common.js';

const VWORDS = ['カラオケ', '居酒屋', '薬', '本とまんが', 'ラーメン', 'コーヒー', '24時間営業', '寿司処', '焼肉', '喫茶こもれび', '美容室', '歯科', '英会話', '不動産', 'まんが喫茶', '餃子酒場'];
const HWORDS = ['カラオケ ほしぞら', '居酒屋 つきあかり', 'くすり 化粧品', '本・文具', 'らーめん 一番星', '珈琲と軽食', '24時間営業', '寿司 うしお', '炭火焼肉', 'めがね・時計', 'ゲームセンター', '古着と雑貨', 'うどん そば', 'スマホ修理', 'たこ焼き', '旅行センター'];
const STYLE = [['#f4f1ea', '#c4141c'], ['#b81420', '#fff6e8'], ['#f2f6f2', '#12703a'], ['#10429c', '#ffffff'], ['#f7c51e', '#16110a'], ['#12100e', '#ffb04a'], ['#f05a14', '#fff8ee'], ['#f4f1ea', '#14181f'],
  ['#0b0d12', '#6fe8ff'], ['#f7ecd8', '#5a3416'], ['#f6dfe4', '#8a2a50'], ['#f2f6fa', '#1c58b0'], ['#16723f', '#f4fff6'], ['#e8e8e8', '#2a2a2a'], ['#2a1346', '#ffd24a'], ['#d8121a', '#ffe23c']];
const FONT = '"Yu Gothic", Meiryo, "Noto Sans SC", sans-serif';
const AVG = STYLE.map(([bg, fg]) => { const c = new THREE.Color(bg).lerp(new THREE.Color(fg), 0.22); return [c.r, c.g, c.b]; });

export function atlas() {
  const c = Object.assign(document.createElement('canvas'), { width: 2048, height: 2048 }), g = c.getContext('2d'), R = rng(17);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  VWORDS.forEach((w, i) => { const x = i * 128, [bg, fg] = STYLE[(i * 5) % 16]; g.fillStyle = bg; g.fillRect(x, 0, 128, 1024); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 9, 9, 110, 1006);
    const ch = [...w.replace('24', '㉔')], step = Math.min(150, 900 / ch.length); g.fillStyle = fg; g.font = `900 ${Math.min(96, step * 0.9)}px ${FONT}`;
    ch.forEach((l, k) => { const y = 512 + (k - (ch.length - 1) / 2) * step; if (l === 'ー') { g.fillRect(x + 56, y - step * 0.38, 15, step * 0.76); } else g.fillText(l === '㉔' ? '24' : l, x + 64, y); }); });
  HWORDS.forEach((w, i) => { const x = (i % 2) * 1024, y = 1024 + Math.floor(i / 2) * 128, [bg, fg] = STYLE[i]; g.fillStyle = bg; g.fillRect(x, y, 1024, 128);
    g.fillStyle = fg; g.globalAlpha = 0.85; g.beginPath(); g.arc(x + 70, y + 64, 36, 0, 7); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(x + 70 + (R() - 0.5) * 24, y + 64 + (R() - 0.5) * 24, 20, 0, 7); g.fill(); g.globalAlpha = 1;
    g.fillStyle = fg; g.font = `800 80px ${FONT}`; g.fillText(w, x + 560, y + 68, 820); g.fillRect(x + 130, y + 112, 860, 4); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function screenText() {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1536 }), g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  [['しずく炭酸', 'すっきり、夜の一杯'], ['夜空のいろ', '新発売'], ['つや肌', 'うるおう毎日'], ['星降る夜に', 'コーヒーをどうぞ'], ['山の湯めぐり', '冬の旅へ'], ['はしれ！', '今夜の新記録']].forEach(([a, b], i) => {
    g.font = `900 112px ${FONT}`; g.fillText(a, 512, i * 256 + 92, 980); g.font = `700 60px ${FONT}`; g.fillText(b, 512, i * 256 + 200, 980); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}

const SCREEN = /* glsl */`
uniform sampler2D uText; uniform vec2 uSize[${NSCREEN}];
varying vec2 vUv; varying float vId;
float word(vec2 p, float row, float part){ // p in 0..1 inside the word box
  if (p.x<0.||p.x>1.||p.y<0.||p.y>1.) return 0.; float y0 = part<.5 ? 0. : 150.; float hh = part<.5 ? 170. : 100.;
  return texture2D(uText, vec2(p.x, 1. - (row*256. + y0 + (1.-p.y)*hh)/1536.)).a; }
float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.)) + min(max(q.x,q.y),0.) - r; }
vec3 art(float id, vec2 uv, float asp){
  vec2 p = (uv-.5)*vec2(asp,1.); float t = uT; vec3 c;
  if (id < .5) {        // sparkling drink
    c = mix(vec3(.0,.10,.16), vec3(.02,.55,.62), smoothstep(-.6,.7,p.y + .25*sin(p.x*2.+t*.7)));
    for (int i=0;i<26;i++){ float f = float(i); vec2 b = vec2((h11(f*3.1)-.5)*asp, fract(h11(f*7.7) + t*(.08+.12*h11(f)))-.5) - p; float r = .008+.028*h11(f*5.3); float d = length(b); c += vec3(.5,.9,.95)*(smoothstep(.006,.0,abs(d-r))*.9 + smoothstep(r,0.,d)*.12); }
    vec2 q = p - vec2(-asp*.24 + .015*sin(t*.8), -.04); float ca = cos(.18*sin(t*.55)), sa = sin(.18*sin(t*.55)); q = mat2(ca,-sa,sa,ca)*q;
    float body = min(sdBox(q - vec2(0,-.08), vec2(.11,.25), .07), sdBox(q - vec2(0,.24), vec2(.042,.11), .03));
    vec3 g = mix(vec3(.05,.45,.42), vec3(.75,1.,.97), pow(clamp(1.-abs(q.x+.05)/.11,0.,1.),3.)); g = mix(g, vec3(.93,.95,.9), step(abs(q.y+.1),.10)); g = mix(g, vec3(.9,.45,.05), step(abs(q.y+.1),.035));
    g = mix(g, vec3(.85), step(.31,q.y)); c = mix(c, g, smoothstep(.006,-.004,body));
    c += word((p - vec2(asp*.16 - .36, -.02))/vec2(.72,.20), 0., 0.) + .8*word((p - vec2(asp*.16 - .33,-.17))/vec2(.66,.10), 0., 1.);
  } else if (id < 1.5) {  // ribbons of colour
    c = vec3(.03,.01,.07); for (int i=0;i<5;i++){ float f = float(i); float y = .26*sin(p.x*(2.2+f*.4) + t*(.7+f*.13) + f*1.9) + .1*sin(p.x*5.-t*.9+f) - .02*f;
      vec3 col = .5+.5*cos(6.283*(f*.13 + .02*t) + vec3(0,2.1,4.2)); c += col*(.018/(abs(p.y-y)+.022))*.7; }
    c = mix(c, vec3(1.), word((p - vec2(-.45,-.36))/vec2(.9,.22), 1., 0.)*.95);
  } else if (id < 2.5) {  // skin cream
    c = mix(vec3(.93,.66,.62), vec3(1.,.93,.86), smoothstep(-.6,.6,p.x*.4+p.y));
    vec2 q = p - vec2(asp*.22, 0.); float r = length(q); c = mix(c, vec3(1.,.97,.93), smoothstep(.34,.33,r)); c += vec3(.5,.35,.3)*smoothstep(.012,0.,abs(r - .36 - .02*sin(t*1.3)));
    float jar = sdBox(q - vec2(0,-.08), vec2(.17,.12), .05); c = mix(c, mix(vec3(.75,.38,.40), vec3(.98,.75,.72), clamp(1.-abs(q.x+.06)*5.,0.,1.)), smoothstep(.004,-.004,jar));
    c = mix(c, vec3(.85,.66,.4), smoothstep(.004,-.004, sdBox(q - vec2(0,.075), vec2(.175,.035), .02)));
    c = mix(c, vec3(.35,.10,.16), word((p - vec2(-asp*.52, -.03))/vec2(.92,.30), 2., 0.) + word((p - vec2(-asp*.47,-.21))/vec2(.74,.13), 2., 1.));
    c += .6*smoothstep(.09,0.,abs(p.x + p.y*.5 - (fract(t*.22)*3.-1.5)))*.25;
  } else if (id < 3.5) {  // coffee under the stars
    c = mix(vec3(.16,.07,.03), vec3(.03,.02,.07), smoothstep(-.3,.5,p.y));
    vec2 g = floor(p*38.); c += step(.975,h21(g))*(.5+.5*sin(t*3.+h21(g+3.)*9.))*step(0.,p.y);
    vec2 q = p - vec2(0.,-.2); float cup = sdBox(q, vec2(.14,.11), .08); c = mix(c, vec3(.92,.86,.76)*(.7+.3*smoothstep(-.14,.1,q.x)), smoothstep(.004,-.004,cup));
    c = mix(c, vec3(.92,.86,.76), smoothstep(.006,-.002, abs(length(q - vec2(.16,0.))-.06)-.016));
    for (int i=0;i<3;i++){ float f = float(i); float x = q.x - (f-1.)*.06 - .025*sin(q.y*22. - t*2.4 + f*2.); c += vec3(.5,.42,.36)*smoothstep(.018,0.,abs(x))*smoothstep(.11,.16,q.y)*smoothstep(.42,.2,q.y); }
    c = mix(c, vec3(1.,.9,.7), word((p - vec2(-.42,.22))/vec2(.84,.22), 3., 0.) + .8*word((p - vec2(-.36,.13))/vec2(.72,.09), 3., 1.));
  } else if (id < 4.5) {  // mountain hot springs
    c = mix(vec3(1.,.55,.28), vec3(.08,.16,.45), smoothstep(-.25,.45,p.y));
    c = mix(c, vec3(1.,.92,.7), smoothstep(.085,.08,length(p-vec2(.22*asp,.14))));
    for (int i=0;i<3;i++){ float f = float(i); float y = -.06 - f*.11 + (.16-.04*f)*(fbm(vec2(p.x*2.2 + f*9. + t*(.02+.025*f), f))-.4)*1.8; c = mix(c, mix(vec3(.28,.25,.45), vec3(.015,.035,.07), f*.5), smoothstep(.004,-.004,p.y-y)); }
    c = mix(c, vec3(1.), word((p - vec2(-asp*.46,.22))/vec2(.8,.2), 4., 0.) + word((p - vec2(-asp*.46,.13))/vec2(.5,.09), 4., 1.));
  } else {               // speed
    float k = p.x*1.2 + p.y*.8 - t*.55; float band = step(.5, fract(k*2.3)); c = mix(vec3(.01,.05,.28), vec3(.03,.28,.85), band*(.4+.6*h11(floor(k*2.3))));
    c += vec3(1.,.8,.1)*step(.92, fract(k*.9));
    c = mix(c, vec3(1.), word((p - vec2(-.5,-.04))/vec2(1.0,.28), 5., 0.) + word((p - vec2(-.3,-.2))/vec2(.6,.11), 5., 1.));
  }
  return clamp(c, 0., 1.);
}
void main(){
  int i = int(vId+.5); vec2 sz = uSize[i]; float asp = sz.x/sz.y;
  vec2 px = vUv*sz/.16; vec2 q = (floor(px)+.5)*.16/sz;              // one lamp of the screen every 16 cm
  float fw = fwidth(px.x); vec2 uv = mix(q, vUv, clamp(fw*1.4-.2, 0., 1.));
  vec3 c = art(vId, uv, asp); c = pow(c, vec3(2.2));
  float dots = smoothstep(.55,.35, max(abs(fract(px.x)-.5), abs(fract(px.y)-.5)));
  c *= mix(.72 + .5*dots, 1., clamp(fw*1.6-.2,0.,1.));
  c *= .93 + .07*step(.02, fract(vUv.x*sz.x/2.));                     // panel seams
  c = c*(vId > 1.5 && vId < 2.5 ? .95 : 1.55) + .004;
  gl_FragColor = vec4(haze(c, vP), 1.);
}`;

/** Quads collected into one mesh. */
class Quads {
  constructor() { this.p = []; this.uv = []; this.c = []; this.id = []; }
  add(o, ax, ay, uv, col, id = 0) { const P = (i, j) => [o[0] + ax[0] * i + ay[0] * j, o[1] + ax[1] * i + ay[1] * j, o[2] + ax[2] * i + ay[2] * j];
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { this.p.push(...P(i, j)); this.uv.push(uv[0] + (uv[2] - uv[0]) * i, uv[1] + (uv[3] - uv[1]) * j); this.c.push(...col); this.id.push(id); } }
  mesh(m) { const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', this.p, 3], ['uv', this.uv, 2], ['tint', this.c, 3], ['id', this.id, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); const q = new THREE.Mesh(g, m); q.frustumCulled = false; return q; }
}

export function signs(U, walls, grid, tex, cam) {
  const gh = (x, z) => { const i = Math.floor(x + 512), k = Math.floor(z + 512); return i < 0 || k < 0 || i > 1023 || k > 1023 ? 0 : grid[k * 1024 + i]; };
  const seen = (x, y, z) => { const dx = x - cam[0], dy = y - cam[1], dz = z - cam[2], l = Math.hypot(dx, dz), n = Math.ceil(l); for (let i = 3; i < n - 1; i++) { const k = i / n; if (gh(cam[0] + dx * k, cam[2] + dz * k) > cam[1] + dy * k) return false; } return true; };
  const group = new THREE.Group(), flat = new Quads(), dark = new Quads(), scr = new Quads(), splats = [], R = rng(23), screens = [];
  const facing = w => ((cam[0] - w.x) * w.nx + (cam[2] - w.z) * w.nz) / Math.hypot(cam[0] - w.x, cam[2] - w.z);
  const open = (w, s, y) => { const tx = w.nz, tz = -w.nx; return seen(w.x + tx * s + w.nx * 0.8, y, w.z + tz * s + w.nz * 0.8) && gh(w.x + tx * s + w.nx * 2.5, w.z + tz * s + w.nz * 2.5) < y; };
  // ---- big screens: the best walls in each direction round the crossing
  const wanted = [{ e: -14, n: 30, wt: 2.2 }, { e: -48, n: 8, wt: 1.3 }, { e: 30, n: 34, wt: 1.2 }, { e: -36, n: -26, wt: 1.0 }, { e: -36, n: 52, wt: 1.0 }, { e: 6, n: 66, wt: 1.1 }];
  wanted.forEach((want, id) => {
    const [wx, wz] = en(want.e, want.n); let best = null, score = 0;
    for (const w of walls) { if (w.w < 7 || w.y1 < 12) continue; const d = Math.hypot(w.x - wx, w.z - wz); if (d > 34) continue; const f = facing(w); if (f < 0.18) continue;
      if (screens.some(s => Math.hypot(s.x - w.x, s.z - w.z) < 17)) continue;
      const sw = Math.min(w.w - 0.8, id === 0 ? 21 : 13), y0 = Math.max(w.y0, 7.5), sh = Math.min(w.y1 - y0 - 1, sw * 0.66, id === 0 ? 14 : 9); if (sh < 4) continue;
      let v = 0; for (const a of [-0.4, 0, 0.4]) for (const b of [0.2, 0.5, 0.85]) v += open(w, a * sw, y0 + sh * b) ? 1 : 0;
      const sc = (v / 9) ** 3 * sw * sh * (0.4 + f) / (1 + (d / 18) ** 2); if (sc > score) { score = sc; best = { ...w, sw, sh, sy: y0 + (w.y1 - y0 - sh > 6 ? 2 : 0), v: v / 9 }; } }
    if (best) screens.push({ ...best, id });
  });
  const uSize = Array.from({ length: NSCREEN }, () => new THREE.Vector2(1, 1));
  screens.forEach((s, k) => {
    const t = [s.nz, 0, -s.nx], n = [s.nx, 0, s.nz], o = [s.x - t[0] * s.sw / 2 + n[0] * 0.45, s.sy, s.z - t[2] * s.sw / 2 + n[2] * 0.45];
    scr.add(o, [t[0] * s.sw, 0, t[2] * s.sw], [0, s.sh, 0], [0, 0, 1, 1], [1, 1, 1], s.id); uSize[s.id].set(s.sw, s.sh);
    dark.add([o[0] - t[0] * 0.35 - n[0] * 0.08, o[1] - 0.35, o[2] - t[2] * 0.35 - n[2] * 0.08], [t[0] * (s.sw + 0.7), 0, t[2] * (s.sw + 0.7)], [0, s.sh + 0.7, 0], [0, 0, 1, 1], [0.012, 0.012, 0.014]);
    U.uScrP.value[s.id].set(s.x + n[0] * 1.2, s.sy + s.sh / 2, s.z + n[2] * 1.2, Math.max(30, s.sw * s.sh * 0.55)); U.uScrN.value[s.id].set(s.nx, 0, s.nz);
    s.o = o;
  });
  const clear = (x, y, z) => !screens.some(s => Math.abs((x - s.x) * s.nx + (z - s.z) * s.nz) < 2.5 && Math.abs((x - s.x) * s.nz - (z - s.z) * s.nx) < s.sw / 2 + 0.6 && y > s.sy - 3.5 && y < s.sy + s.sh + 0.8);
  // ---- signs on every wall that looks onto open ground
  const vuv = i => [i / 16 + 0.004, 0.502, (i + 1) / 16 - 0.004, 0.998];
  const huv = k => [(k % 2) * 0.5 + 0.002, 0.5 - (Math.floor(k / 2) + 1) / 16 + 0.002, (k % 2) * 0.5 + 0.498, 0.5 - Math.floor(k / 2) / 16 - 0.002];
  const near = walls.filter(w => Math.hypot(w.x, w.z) < 330 && w.y1 > 8 && w.w > 2.6 && w.y0 < 5);
  for (const w of near) {
    const d = Math.hypot(w.x, w.z), t = [w.nz, 0, -w.nx], n = [w.nx, 0, w.nz];
    if (!w.shop && w.free < 3) continue;
    const at = (s, y, out) => [w.x + t[0] * s + n[0] * out, y, w.z + t[2] * s + n[2] * out];
    if (w.shop) for (let s = -w.w / 2 + 2; s < w.w / 2; s += 3.5) { const p = at(s, 0, 1.3); splats.push([p[0], p[2], R() < 0.5 ? [0.62, 0.43, 0.24] : [0.5, 0.52, 0.55], 3.4, w.nx, w.nz]); }
    const busy = d < 90 ? 0.8 : d < 150 ? 0.55 : 0.35;
    // projecting blade signs, stacked up the corner of a building
    if (R() < busy) {
      const s = (R() < 0.5 ? -1 : 1) * (w.w / 2 - 0.35 - R() * 0.4); let y = 4.6 + R() * 2; const top = Math.min(w.y1 - 0.5, 24);
      while (y < top - 2.5) {
        const h = Math.min(top - y, 2.6 + R() * 5), wd = 0.75 + R() * 0.5, i = Math.floor(R() * 16), p = at(s, y, 0.25);
        if (clear(p[0], y + h / 2, p[2]) && gh(...[at(s, y, 1.6)[0], at(s, y, 1.6)[2]]) < y) {
          const g = 1.1 + R() * 1.3, col = [g, g, g], crop = vuv(i);
          for (const side of [1, -1]) { const o = [p[0] + t[0] * 0.09 * side + (side < 0 ? n[0] * wd : 0), y, p[2] + t[2] * 0.09 * side + (side < 0 ? n[2] * wd : 0)]; flat.add(o, [n[0] * wd * side, 0, n[2] * wd * side], [0, h, 0], crop, col); }
          flat.add([p[0] + n[0] * wd - t[0] * 0.09, y, p[2] + n[2] * wd - t[2] * 0.09], [t[0] * 0.18, 0, t[2] * 0.18], [0, h, 0], [crop[0], crop[1], crop[0] + 0.004, crop[3]], [g * 0.7, g * 0.7, g * 0.7]);
          const a = AVG[(i * 5) % 16]; splats.push([p[0] + n[0], p[2] + n[2], a.map(v => v * g * 0.22 * Math.exp(-y / 14)), 4.5, w.nx, w.nz]);
        }
        y += h + 0.3 + R() * 1.2;
      }
    }
    // flat fascia boards, one per floor, and the odd big lit poster
    if (R() < busy && w.w > 4) {
      const wd = Math.min(w.w - 0.5, 3 + R() * 6), s = (R() - 0.5) * (w.w - wd - 0.4); let y = 4.5 + 3.3 * Math.floor(R() * 2);
      const floors = 1 + Math.floor(R() * 4);
      for (let f = 0; f < floors && y + 1 < w.y1 - 0.4; f++, y += 3.3) { const i = Math.floor(R() * 16), h = 0.65 + R() * 0.35, p = at(s - wd / 2, y, 0.16 + R() * 0.05); if (!clear(w.x + t[0] * s, y, w.z + t[2] * s)) continue;
        const g = 0.8 + R() * 1.2; flat.add(p, [t[0] * wd, 0, t[2] * wd], [0, h, 0], huv(i), [g, g, g]); const a = AVG[i]; splats.push([w.x + t[0] * s + n[0] * 1.5, w.z + t[2] * s + n[2] * 1.5, a.map(v => v * g * 0.16 * Math.exp(-y / 14)), 4, w.nx, w.nz]); }
    } else if (R() < 0.2 && w.w > 6 && w.y1 > 16) {
      const wd = Math.min(w.w - 1, 5 + R() * 5), h = Math.min(w.y1 - 9, wd * (0.9 + R() * 0.6)), y = 7 + R() * Math.max(0, w.y1 - 8 - h), i = Math.floor(R() * 16), crop = vuv(i);
      if (clear(w.x, y + h / 2, w.z) && h > 3) { flat.add(at(-wd / 2, y, 0.2), [t[0] * wd, 0, t[2] * wd], [0, h, 0], huv(i).map((v, k) => k === 0 ? v + 0.06 : k === 2 ? v - 0.06 : v), [1.1, 1.1, 1.1]); const a = AVG[i]; splats.push([w.x + n[0] * 3, w.z + n[2] * 3, a.map(v => v * 0.25), 7, w.nx, w.nz]); }
    }
    // a lit hoarding on the roof edge
    if (R() < 0.09 && w.w > 7 && w.y1 > 14 && w.y1 < 45 && facing(w) > 0.3) {
      const wd = Math.min(w.w - 0.6, 9 + R() * 5), h = wd * 0.26, i = Math.floor(R() * 16), p = at(-wd / 2, w.y1 + 0.9, -0.5);
      flat.add(p, [t[0] * wd, 0, t[2] * wd], [0, h, 0], huv(i), [1.3, 1.3, 1.3]);
      for (let k = 0; k <= 3; k++) { const q = at(-wd / 2 + wd * k / 3, w.y1, -0.65); dark.add(q, [t[0] * 0.14, 0, t[2] * 0.14], [0, h + 1.1, 0], [0, 0, 1, 1], [0.01, 0.01, 0.012]); }
    }
  }
  // the tall dark block on the right of the rooftop view carries two stacks of blade signs high up
  for (const [x, z, y, words] of [[30.6, -11.9, 22, [2, 9, 5]], [42.6, -10.5, 27, [7, 12]]]) {
    let h = y; for (const i of words) { const tall = 4.2, wd = 1.5, t = [0.975, 0, 0.222], n = [-0.222, 0, 0.975];
      for (const side of [1, -1]) flat.add([x + t[0] * 0.1 * side + (side < 0 ? n[0] * wd : 0), h, z + t[2] * 0.1 * side + (side < 0 ? n[2] * wd : 0)], [n[0] * wd * side, 0, n[2] * wd * side], [0, tall, 0], vuv(i), [1.5, 1.5, 1.5]);
      h += tall + 0.5; }
  }
  const FS = `uniform sampler2D uAtlas; varying vec2 vUv; varying vec3 vT; void main(){ vec3 c = texture2D(uAtlas, vUv).rgb * vT; c *= .82 + .18*fbm(vec2(vP.x+vP.z, vP.y)*1.7); gl_FragColor = vec4(haze(c*.95 + .002, vP), 1.); }`;
  const VS = 'attribute vec3 tint; varying vec3 vP, vT; varying vec2 vUv; void main(){ vP = position; vUv = uv; vT = tint; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';
  group.add(flat.mesh(mat(U, VS, FS, {}, { uAtlas: { value: tex } })));
  group.add(dark.mesh(mat(U, VS, 'varying vec3 vT; varying vec2 vUv; void main(){ gl_FragColor = vec4(haze(vT + streetLight(vP, vec3(0,0,1))*.01, vP), 1.); }')));
  group.add(scr.mesh(mat(U, 'attribute float id; varying vec3 vP; varying vec2 vUv; varying float vId; void main(){ vP = position; vUv = uv; vId = id; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', SCREEN, {}, { uText: { value: screenText() }, uSize: { value: uSize } })));
  for (const s of screens) { const col = [[0.05, 0.4, 0.45], [0.35, 0.12, 0.42], [0.75, 0.48, 0.42], [0.2, 0.11, 0.07], [0.5, 0.28, 0.25], [0.05, 0.15, 0.6]][s.id]; splats.push([s.x + s.nx * 7, s.z + s.nz * 7, col.map(v => v * 0.55), 9, s.nx, s.nz]); }
  /** The screens' light follows what they show. */
  const AV = [[0.04, 0.3, 0.34], [0.22, 0.1, 0.3], [0.7, 0.45, 0.4], [0.14, 0.08, 0.06], [0.4, 0.22, 0.2], [0.04, 0.12, 0.5]];
  const update = t => { for (const s of screens) { const k = 0.9 + 0.1 * Math.sin(t * 2.3 + s.id * 2) + 0.06 * Math.sin(t * 7.1 + s.id); U.uScrC.value[s.id].set(...AV[s.id]).multiplyScalar(k * 0.75); } };
  return { group, splats, update, screens };
}
