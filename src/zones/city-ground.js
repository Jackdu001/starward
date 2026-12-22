// The wet street: asphalt, pavements, painted markings and puddles that mirror the signs.
import * as THREE from 'three';
import { rng } from '../core/math.js';
import { mat } from './city-common.js';
import { WALKS, ROADS, BOXROAD, along, kerb } from './city-layout.js';

const PAINT = 4096, HALF = 256;
function markings() {
  const c = Object.assign(document.createElement('canvas'), { width: PAINT, height: PAINT }), g = c.getContext('2d'), k = PAINT / (2 * HALF);
  g.setTransform(k, 0, 0, k, PAINT / 2, PAINT / 2); g.lineJoin = 'round';
  const line = (pts, w, col, dash = []) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.setLineDash([]); };
  // green channel = pavement
  g.fillStyle = '#0f0'; g.fillRect(-HALF, -HALF, 2 * HALF, 2 * HALF);
  for (const r of ROADS) { g.lineCap = 'round'; line(r.pts, r.hw * 2, '#000'); }
  g.fillStyle = '#000'; g.beginPath(); BOXROAD.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.fill();
  g.globalCompositeOperation = 'lighter'; g.lineCap = 'butt';
  const R = rng(5);
  for (const r of ROADS) {
    let L = 0; for (let i = 1; i < r.pts.length; i++) L += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]);
    if (r.hw > 5 && !r.cross) {
      for (let s = 9; s < Math.min(L, 240); s += 1) { const { p, d } = along(r, s), side = [-d[1], d[0]];
        const mark = (off, w, col) => line([[p[0] + side[0] * off, p[1] + side[1] * off], [p[0] + side[0] * off + d[0] * 1.05, p[1] + side[1] * off + d[1] * 1.05]], w, col);
        mark(0.14, 0.14, '#00f'); mark(-0.14, 0.14, '#00f'); for (const o of [r.hw / 2, -r.hw / 2]) if (s % 10 < 5) mark(o, 0.15, '#d00'); for (const o of [r.hw - 0.35, 0.35 - r.hw]) mark(o, 0.15, '#c00'); }
      const { p, d } = along(r, 6), side = [-d[1], d[0]];                             // stop line across the incoming half (keep left)
      line([p, [p[0] + side[0] * (r.hw - 0.4), p[1] + side[1] * (r.hw - 0.4)]], 0.5, '#f00');
      for (const s of [17, 34]) for (const o of [0.25, 0.75]) { const q = along(r, s), sd = [-q.d[1], q.d[0]], x = q.p[0] + sd[0] * r.hw * o, z = q.p[1] + sd[1] * r.hw * o;   // arrows
        g.save(); g.translate(x, z); g.rotate(Math.atan2(q.d[0], -q.d[1]) + Math.PI); g.fillStyle = '#e00'; g.fillRect(-0.15, -1.6, 0.3, 3.4); g.beginPath(); g.moveTo(0, -3.2); g.lineTo(0.75, -1.5); g.lineTo(-0.75, -1.5); g.fill(); g.restore(); }
    }
  }
  // zebra stripes: run across the walking direction, 0.45 m on, 0.45 m off
  for (const w of WALKS) { const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = Math.hypot(dx, dz), d = [dx / l, dz / l];
    for (let s = 0.3; s < l - 0.3; s += 0.95) { const x = w.a[0] + d[0] * (s + 0.25), z = w.a[1] + d[1] * (s + 0.25); line([[x + d[1] * w.w / 2, z - d[0] * w.w / 2], [x - d[1] * w.w / 2, z + d[0] * w.w / 2]], 0.48, `rgb(${215 + R() * 40 | 0},0,0)`); } }
  // yellow guide blocks for the blind where each crossing meets the pavement
  for (const w of WALKS) { const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = Math.hypot(dx, dz), d = [dx / l, dz / l]; for (const [p, s] of [[w.a, -1], [w.b, 1]]) for (let o = -w.w / 2; o < w.w / 2; o += 0.3) for (let q = -1; q < 9; q += 0.15) { const x = p[0] + d[0] * s * q - d[1] * o, z = p[1] + d[1] * s * q + d[0] * o; if (kerb(x, z) > 0.75) { g.fillStyle = '#009'; g.fillRect(x - 0.24, z - 0.24, 0.48, 0.48); break; } } }
  // worn patches in the paint
  g.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 9000; i++) { const x = (R() - 0.5) * 120, z = (R() - 0.5) * 120; g.fillStyle = `rgba(150,255,255,${0.15 + R() * 0.3})`; g.beginPath(); g.ellipse(x, z, 0.1 + R() * 0.8, 0.05 + R() * 0.25, R() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 16; t.flipY = false; return t;
}

// Close to the crossing: what years of traffic leave on asphalt. Red = tone, green = how glossy when wet (half = unchanged).
const WEAR = 128;
function wear() {
  const S = 2048, c = Object.assign(document.createElement('canvas'), { width: S, height: S }), g = c.getContext('2d'), k = S / WEAR, R = rng(77), col = (r, w, a) => `rgba(${r},${w},0,${a})`;
  g.fillStyle = 'rgb(128,128,0)'; g.fillRect(0, 0, S, S); g.setTransform(k, 0, 0, k, S / 2, S / 2);
  const way = (pts, off) => { g.beginPath(); pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = p[0] - (b[1] - a[1]) / l * off, z = p[1] + (b[0] - a[0]) / l * off; i ? g.lineTo(x, z) : g.moveTo(x, z); }); g.stroke(); };
  // repairs: rectangles of newer, darker asphalt cut square to the road, each with a tarred seam
  for (const r of [...ROADS.slice(0, 4), null, null]) for (let i = 0; i < 9; i++) { const q = r ? along(r, R() * 60 - 8) : { p: [(R() - 0.5) * 44, (R() - 0.5) * 34], d: [Math.cos(0.3), Math.sin(0.3)] }, o = (R() - 0.5) * 1.7 * (r?.hw ?? 1), w = 0.9 + R() * 2.4, l = 2 + R() * R() * 16, t = R();
    g.save(); g.translate(q.p[0] - q.d[1] * o, q.p[1] + q.d[0] * o); g.rotate(Math.atan2(q.d[1], q.d[0]) + (R() < 0.25 ? Math.PI / 2 : 0)); g.fillStyle = t < 0.6 ? col(82 + R() * 26, 150, 0.8) : col(168, 104, 0.6); g.fillRect(-l / 2, -w / 2, l, w); g.strokeStyle = col(46, 196, 0.85); g.lineWidth = 0.09; g.strokeRect(-l / 2, -w / 2, l, w); g.restore(); }
  // wheel tracks: smoother, darker, shinier
  g.lineCap = 'round'; const arms = ROADS.slice(0, 4).map(r => [along(r, 44).p, along(r, 14).p, along(r, 0).p]);
  const turns = [[0, 3], [3, 0], [1, 2], [2, 1], [0, 1], [2, 3], [1, 3], [0, 2]].map(([a, b]) => { const p = arms[a][2], q = arms[b][2], pts = [arms[a][0], arms[a][1]]; for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push([p[0] * (1 - u) ** 2 + q[0] * u * u, p[1] * (1 - u) ** 2 + q[1] * u * u]); } return [...pts, arms[b][1], arms[b][0]]; });
  for (const t of turns) for (const lane of [-5.6, -2.6, 2.6, 5.6]) for (const s of [-0.75, 0.75]) for (const [w, a] of [[0.9, 0.05], [0.5, 0.07], [0.25, 0.06]]) { g.strokeStyle = col(70, 230, a); g.lineWidth = w; way(t, lane + s); }
  // joints between the strips the roller laid, hairline cracks sealed with tar, iron covers
  for (const r of ROADS.slice(0, 4)) for (const o of [-r.hw / 2, 0, r.hw / 2]) { g.strokeStyle = col(60, 170, 0.35); g.lineWidth = 0.05; way([0, 15, 30, 45, 60].map(s => along(r, s).p), o); }
  for (let i = 0; i < 46; i++) { let x = (R() - 0.5) * 100, z = (R() - 0.5) * 80, a = R() * 6.28; g.strokeStyle = col(40, 210, 0.5); g.lineWidth = 0.05 + R() * 0.05; g.beginPath(); g.moveTo(x, z); for (let j = 0; j < 9; j++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 0.7; z += Math.sin(a) * 0.7; g.lineTo(x, z); } g.stroke(); }
  for (let i = 0; i < 40; i++) { const x = (R() - 0.5) * 100, z = (R() - 0.5) * 80; if (kerb(x, z) > -0.8 && kerb(x, z) < 1) continue; g.fillStyle = col(74, 235, 1); g.strokeStyle = col(36, 90, 1); g.lineWidth = 0.07; g.beginPath(); if (R() < 0.75) g.arc(x, z, 0.33, 0, 7); else g.rect(x - 0.3, z - 0.45, 0.6, 0.9); g.fill(); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 12; t.flipY = false; return t;
}

export async function ground(engine, U) {
  const load = async (f, srgb) => { const t = await new THREE.TextureLoader().loadAsync('/assets/raw/street/' + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [diff, nor, rough] = await Promise.all([load('asphalt_01_diff_4k.jpg', true), load('asphalt_01_nor_gl_4k.jpg'), load('asphalt_01_rough_4k.jpg')]);
  const own = { uPaint: { value: markings() }, uWear: { value: wear() }, uDiff: { value: diff }, uNor: { value: nor }, uRough: { value: rough }, uRefl: { value: null }, uRes: { value: new THREE.Vector2() } };
  const m = mat(U, 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', /* glsl */`
  uniform sampler2D uPaint, uWear, uDiff, uNor, uRough, uRefl; uniform vec2 uRes;
  // rain rings in the standing water
  vec2 rings(vec2 p){ vec2 g = vec2(0.); for(int k=0;k<2;k++){ vec2 q = p*1.7 + float(k)*13.7; vec2 c = floor(q); vec3 h = h23(c); vec2 d = fract(q) - .25 - h.xy*.5; float age = fract(uT*1.3 + h.z); float r = length(d);
      float w = sin((r - age*.42)*55.) * smoothstep(.07,.0,abs(r-age*.42)) * (1.-age); g += d/(r+1e-3)*w; } return g; }
  void main(){
    vec2 xz = vP.xz; float rad = length(xz); if (rad > 440.) discard;
    vec4 paint = texture2D(uPaint, xz/${2 * HALF}. + .5);
    float walk = smoothstep(.35,.65,paint.g);
    vec2 uv = xz/6.5; float dist = length(vP - uCam);
    vec3 alb = texture2D(uDiff, uv).rgb * .30; float big = fbm(xz*.11); alb *= .88 + .24*big; vec2 wuv = xz/${WEAR}. + .5; vec2 wr = mix(texture2D(uWear, wuv).rg*2., vec2(1.), smoothstep(56., 63., max(abs(xz.x), abs(xz.y))));
    alb *= wr.r;
    vec3 tn = texture2D(uNor, uv).xyz*2.-1.; float rg = texture2D(uRough, uv).g;
    vec2 slab = xz/.62; vec2 sf = abs(fract(slab)-.5); float fw = fwidth(slab.x)+fwidth(slab.y); float joint = smoothstep(.5-fw, .5, max(sf.x,sf.y)) * clamp(1.2-fw*2., 0., 1.);
    vec3 stone = vec3(.100,.097,.094) * mix(1., .70 + .6*h21(floor(slab)), clamp(1.15-fw*1.3,0.,1.)) * (1. - .5*joint) * (.88+.24*big);
    float zone = fbm(xz*.035+4.); stone *= mix(vec3(1.), vec3(1.12,.97,.88), smoothstep(.5,.62,zone));
    float tact = step(abs(fract((xz.x*.6+xz.y*.8)/19.)-.5), .012)*0.; alb = mix(alb, stone, walk);
    alb = mix(alb, vec3(.20,.195,.185), 4.*paint.g*(1.-paint.g)*.8);                 // kerb stones
    float white = paint.r, yellow = paint.b, wear = .62 + .38*fbm(xz*3.1);
    alb = mix(alb, vec3(.62,.63,.61)*wear, white); alb = mix(alb, vec3(.42,.25,.03)*wear, yellow);
    // water: a thin film everywhere, pools where the surface dips
    float pud = fbm(xz*.19 + 11.) + fbm(xz*.83)*.28; float pool = smoothstep(.785,.815,pud) * (1.-walk*.5) * smoothstep(190.,90.,dist);
    vec3 n = normalize(vec3(tn.x*.5*(1.-pool)*(1.-walk*.8), 1., -tn.y*.5*(1.-pool)*(1.-walk*.8)));
    if (pool > .01 && dist < 160.) n.xz += rings(xz) * .10 * pool * smoothstep(160.,60.,dist);
    n.xz += (vec2(vn(xz*2.3), vn(xz*2.3+9.))-.5) * .022; n = normalize(n);
    vec3 V = normalize(uCam - vP); float cosv = clamp(V.y, 0., 1.);
    float rough = mix(clamp(rg*.5 + walk*.10 + .02, .14, .6), .07, pool);
    Lit F = field(vP + vec3(0.,.9,0.)); vec3 L = facing(F, vec3(0.,1.,0.)) + skyLight(vec3(0.,1.,0.))*(.25+.75*F.sky);
    vec3 c = alb * L * mix(mix(.70, .85, max(walk, smoothstep(60., 120., uCam.y))), .55, pool);
    c += shine(F, reflect(-V, n), 26.)*(.035 + .05*pool)*(1.-white*.5);
    // the city mirrored: sharp in the pools, dragged into long streaks down the line of sight on the rough wet tarmac
    vec2 suv = gl_FragCoord.xy / uRes; float graze = 1.-cosv;
    vec2 off = n.xz * vec2(.030, .045);
    vec2 wob = vec2(vn(xz*vec2(4.1,4.3))-.5, vn(xz*3.7+5.)-.5);
    // the film of water is broken: worn wheel tracks and low spots shine, the grain in between does not
    float film = mix(wr.g, 1., walk)*(.92 + .16*vn(xz*.7)), grain = mix(1., .70 + .6*(1.-rg), (1.-pool)*smoothstep(80.,20.,dist)), gw = fwidth(xz.x) + fwidth(xz.y), grit = 1. + (vn(xz*7.3)*.5 + vn(xz*15.)*.5 - .5)*1.5*smoothstep(.22,.05,gw);
    float j = fract(52.9829189*fract(dot(gl_FragCoord.xy + mod(floor(uT*431.),64.)*5.588, vec2(.06711056,.00583715)))), len = mix(.03 + rough*.78, .055, pool)*(.35+graze);
    vec3 refl = vec3(0.); float tw = 0.;
    for (int i=0;i<22;i++){ float s = (float(i) + j)/11. - 1.; float g = exp(-s*s*2.6); float side = (fract(float(i)*.618 + j) - .5)*rough*.11;
      vec2 q = suv + off + vec2(side + wob.x*rough*.02, s*abs(s)*len); vec3 k = textureLod(uRefl, clamp(q, .001, .999), .8 + rough*6.).rgb; refl += k*g; tw += g; }
    refl /= tw;
    // the film on top of the grain is nearly flat, so the signs and screens keep their shape inside the long smear
    vec3 crisp = vec3(0.); for (int i=0;i<6;i++){ float s = (float(i) + j)/3. - 1.; crisp += textureLod(uRefl, clamp(suv + off*.5 + vec2(wob.x*.004, s*len*.20 + wob.y*.010), .001, .999), 1.2).rgb/6.; }
    refl = mix(refl, crisp, .50*(1.-pool)*(1.-walk*.6)*smoothstep(150.,70.,dist));
    float Fr = .028 + .972*pow(1.-cosv, 4.2);
    float k = clamp(mix(Fr*1.7 + .085, Fr*2.2 + .11, pool), 0., .95) * mix(1. - walk*.42, 1., pool) * mix(mix(1., film, .8)*grain*grit, 1., pool) * mix(1., .42, white*(1.-pool*.6));
    c = c*(1.-k*.5)*mix(1., grit, .35) + refl*k;
    // from above, the wet street gives back the light of the lamps beside it: a warm broken glow with pools under each lamp
    float high = smoothstep(90., 240., uCam.y); c += high*(1.-walk*.3)*L*vec3(1.,.80,.56)*(.14 + .15*vn(xz*.6));
    float edge = 1. - smoothstep(250., 438., rad);      // melts into the climb zone's ground, never a hard disc
    gl_FragColor = vec4(c*edge, edge);
  }`, {}, own);
  const geo = new THREE.PlaneGeometry(900, 900, 1, 1); geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = -1;
  return { mesh, own };
}
