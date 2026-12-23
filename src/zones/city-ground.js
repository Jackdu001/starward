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

// How far each spot near the crossing is from the nearest kerb: -4 m (roadway) to +4 m (pavement). Rain gathers along it.
function edges() {
  const S = 512, d = new Uint8Array(S * S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) d[j * S + i] = Math.round(Math.max(0, Math.min(1, kerb((i + 0.5) * WEAR / S - WEAR / 2, (j + 0.5) * WEAR / S - WEAR / 2) / 8 + 0.5)) * 255);
  const t = new THREE.DataTexture(d, S, S, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export async function ground(engine, U) {
  // nobody comes nearer than forty metres, so a quarter of the photo's size is already finer than a pixel
  const load = async (f, srgb) => { const t = new THREE.Texture(await createImageBitmap(await (await fetch('/assets/raw/street/' + f)).blob(), { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high', imageOrientation: 'flipY', colorSpaceConversion: 'none' })); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const [diff, nor, rough] = await Promise.all([load('asphalt_01_diff_4k.jpg', true), load('asphalt_01_nor_gl_4k.jpg'), load('asphalt_01_rough_4k.jpg')]);
  const own = { uPaint: { value: markings() }, uWear: { value: wear() }, uDiff: { value: diff }, uNor: { value: nor }, uRough: { value: rough }, uEdge: { value: edges() }, uRefl: { value: null }, uReflD: { value: null }, uRes: { value: new THREE.Vector2() }, uLens: { value: new THREE.Vector4(1, 1000, 1, 1.78) }, uSeed: { value: 0 } };
  const m = mat(U, 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', /* glsl */`
  uniform sampler2D uPaint, uWear, uDiff, uNor, uRough, uEdge, uRefl, uReflD; uniform vec2 uRes; uniform vec4 uLens; uniform float uSeed;
  // how far behind the ground the mirrored thing is, as a share of the whole way: 0 at someone's feet, near 1 for a far tower
  float depthShare(vec2 q, float here){ float z = textureLod(uReflD, clamp(q, .001, .999), 0.).r, d = uLens.x*uLens.y/(uLens.y - z*(uLens.y-uLens.x)); return clamp(1. - here/d, .015, 1.); }
  vec2 vn2(vec2 p){ return vec2(vn(p), vn(p.yx*1.03 + 31.7)) - .5; }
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
    // water: a thin film everywhere, standing water along the kerbs, in the wheel tracks and where the surface dips
    float kd = mix(3., texture2D(uEdge, wuv).r*8.-4., 1.-smoothstep(56., 63., max(abs(xz.x), abs(xz.y)))), graze = 0.;
    float gutter = exp(-pow((kd+.55)/.62, 2.)), dips = fbm(xz*.17 + 11.) + (vn(xz*.9)-.5)*.22 + (vn(xz*3.3)-.5)*.07;
    float pool = .80*smoothstep(.58, .90, dips + gutter*(.14 + .40*vn(xz*.21+3.)) + (wr.g-1.)*.16*(1.-walk) - walk*.10) * smoothstep(190.,90.,dist);
    float gw = fwidth(xz.x) + fwidth(xz.y), fine = 1.-smoothstep(.10,.45,gw), mid = 1.-smoothstep(.4,1.6,gw);
    vec3 V = normalize(uCam - vP); float cosv = clamp(V.y, 0., 1.);
    Lit F = field(vP + vec3(0.,.9,0.)); vec3 L = facing(F, vec3(0.,1.,0.)) + skyLight(vec3(0.,1.,0.))*(.25+.75*F.sky);
    vec3 c = alb * L * mix(mix(mix(.52, .62, white), .85, max(walk*.6, smoothstep(60., 120., uCam.y))), .6, pool);
    // The city mirrored in the water. Every grain of the road tips the film a little, so each spot shows a slightly different
    // height of the picture: that is what draws a lamp out into a long broken streak. What stands close keeps its shape.
    float film = clamp(.50 + (wr.g-1.)*.55*(1.-walk) + (vn(xz*.7)-.5)*.7 + (vn(xz*2.3+4.)-.5)*.35, 0., 1.);
    float sig = mix(mix(.066, .024, film) * (1. + walk*.15), .005, pool);
    vec2 tilt = (vn2(xz*1.3)*.40*mid + vn2(xz*4.7)*1.1*fine + vn2(xz*12.)*1.7*fine*fine*(1.-walk*.6)) * sig * 2.4 + tn.xy*vec2(.05,-.05)*(1.-pool)*fine*(1.-walk);
    tilt += (h23(floor(slab)).xy-.5)*.075*walk*(1.-pool)*clamp(1.15-fw*1.3,0.,1.);                  // every paving stone lies a little differently
    // seen from the rooftop the grain lines up into streaks that run towards the eye; fixed to the road, so they never swim
    vec2 eye = xz - vec2(52.,48.); float er = length(eye), ea = atan(eye.y, eye.x)*58.; float str = (vn(vec2(ea*2.6, er*.42))*.6 + vn(vec2(ea*7.1, er*.9+5.))*.4 - .5)*(1.-pool)*fine*(1.-walk*.6)*(1.-smoothstep(60.,110.,uCam.y));
    tilt += vec2(str*.10, str*.26)*(.35+.65*(1.-film));
    if (pool > .01 && dist < 160.) tilt += rings(xz) * .018 * pool * smoothstep(160.,60.,dist);
    float here = 1./gl_FragCoord.w, j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))) + uSeed), j2 = fract(j*7.31 + uSeed*1.7);
    vec2 suv = gl_FragCoord.xy / uRes, K = 2.*uLens.z*vec2((.12+.30*cosv)/uLens.w, 1.); vec3 refl = vec3(0.); float tw = 0., r0 = depthShare(suv, here);
    for (int i=0;i<18;i++){ float s = (float(i)+j)/9. - 1.; vec2 a = (tilt + sig*vec2((fract(float(i)*.618 + j2)-.5)*2.4, sign(s)*pow(abs(s),1.5)*3.4))*K;
      float r = i%3==0 ? depthShare(suv + a*.25, here) : r0; r = min(r, depthShare(suv + a*r, here)*1.3); vec2 q = suv + a*r; if (q.y < 0.) q.y = -q.y;
      float w = exp(-s*s*1.5), lod = clamp(log2(1. + sig*r*uLens.z*uRes.y*.10), 0., 4.); vec3 m = min(textureLod(uRefl, clamp(q, .001, .999), lod).rgb, vec3(16.)); float mx = max(m.r, max(m.g, m.b)); m = max(mix(vec3(dot(m, vec3(.3,.6,.1))), m, 1.25), 0.)*mix(.28, 1.2, smoothstep(.05, 1.7, mx))/(1. + mx*.17); refl += m*w; tw += w; }
    refl /= tw;
    float Fr = .02 + .98*pow(1.-cosv, 5.), grain = 1. + ((vn(xz*7.3)*.5 + vn(xz*17.)*.5 - .5)*1.5*fine*(1.-walk*.6) + (rg-.5)*-.6)*(1.-pool)*(1.-.35*joint*walk);
    float k = clamp(Fr*4.2 + .21, 0., .92) * (1. + 1.1*str) * mix(mix(.72, 1.1, film)*grain, 1.25, pool) * mix(1., .55, walk*(1.-pool)) * mix(1., .40, white*(1.-pool*.6));
    c = c*(1.-k*.5) + refl*k;
    // from above, the wet street gives back the light of the lamps beside it: a warm broken glow with pools under each lamp
    float high = smoothstep(90., 240., uCam.y); c += high*(1.-walk*.3)*L*vec3(1.,.80,.56)*(.14 + .15*vn(xz*.6));
    float edge = 1. - smoothstep(250., 438., rad);      // melts into the climb zone's ground, never a hard disc
    gl_FragColor = vec4(c*edge, edge);
  }`, {}, own);
  const geo = new THREE.PlaneGeometry(900, 900, 1, 1); geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = -1;
  return { mesh, own };
}
