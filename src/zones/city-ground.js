// The wet street: asphalt, pavements, painted markings, puddles that mirror the signs, and the baked light map.
import * as THREE from 'three';
import { rng } from '../core/math.js';
import { mat, BOX } from './city-common.js';
import { WALKS, ROADS, BOXROAD, along } from './city-layout.js';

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
  // worn patches in the paint
  g.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 9000; i++) { const x = (R() - 0.5) * 120, z = (R() - 0.5) * 120; g.fillStyle = `rgba(150,255,255,${0.15 + R() * 0.3})`; g.beginPath(); g.ellipse(x, z, 0.1 + R() * 0.8, 0.05 + R() * 0.25, R() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 16; t.flipY = false; return t;
}

/** Sources are [x, z, [r,g,b], radius, nx, nz]; a normal limits the light to the front of a wall or lamp. */
export function lightMap(sources) {
  const W = 640, data = new Float32Array(W * W * 4), s = W / BOX[2];
  for (const [x, z, col, r, nx = 0, nz = 0] of sources) {
    const R = r * 3.2, x0 = Math.max(0, Math.floor((x - R - BOX[0]) * s)), x1 = Math.min(W - 1, Math.ceil((x + R - BOX[0]) * s)), z0 = Math.max(0, Math.floor((z - R - BOX[1]) * s)), z1 = Math.min(W - 1, Math.ceil((z + R - BOX[1]) * s));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const dx = i / s + BOX[0] - x, dz = j / s + BOX[1] - z, d2 = (dx * dx + dz * dz) / (r * r); if (d2 > 10.24) continue;
      let w = 1 / ((1 + d2) * (1 + d2)) - 0.008; if (w <= 0) continue; if (nx || nz) w *= Math.max(0, Math.min(1, (dx * nx + dz * nz) / (Math.hypot(dx, dz) + 0.3) * 1.6 + 0.25));
      const o = (j * W + i) * 4; data[o] += col[0] * w; data[o + 1] += col[1] * w; data[o + 2] += col[2] * w; }
  }
  const half = new Uint16Array(W * W * 4); for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(data[i], 40));
  const t = new THREE.DataTexture(half, W, W, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

export async function ground(engine, U) {
  const load = async (f, srgb) => { const t = await new THREE.TextureLoader().loadAsync('/assets/raw/street/' + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [diff, nor, rough] = await Promise.all([load('asphalt_01_diff_4k.jpg', true), load('asphalt_01_nor_gl_4k.jpg'), load('asphalt_01_rough_4k.jpg')]);
  const own = { uPaint: { value: markings() }, uDiff: { value: diff }, uNor: { value: nor }, uRough: { value: rough }, uRefl: { value: null }, uRes: { value: new THREE.Vector2() } };
  const m = mat(U, 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', /* glsl */`
  uniform sampler2D uPaint, uDiff, uNor, uRough, uRefl; uniform vec2 uRes;
  // rain rings in the standing water
  vec2 rings(vec2 p){ vec2 g = vec2(0.); for(int k=0;k<2;k++){ vec2 q = p*1.7 + float(k)*13.7; vec2 c = floor(q); vec3 h = h23(c); vec2 d = fract(q) - .25 - h.xy*.5; float age = fract(uT*1.3 + h.z); float r = length(d);
      float w = sin((r - age*.42)*55.) * smoothstep(.07,.0,abs(r-age*.42)) * (1.-age); g += d/(r+1e-3)*w; } return g; }
  void main(){
    vec2 xz = vP.xz; if (dot(xz,xz) > 440.*440.) discard;
    vec4 paint = texture2D(uPaint, xz/${2 * HALF}. + .5);
    float walk = smoothstep(.35,.65,paint.g);
    vec2 uv = xz/6.5;
    vec3 alb = texture2D(uDiff, uv).rgb * .55; float big = fbm(xz*.11); alb *= .75 + .5*big;
    vec3 tn = texture2D(uNor, uv).xyz*2.-1.; float rg = texture2D(uRough, uv).g;
    // pavement: square stone slabs
    vec2 slab = xz/.62; vec2 sf = abs(fract(slab)-.5); float fw = fwidth(slab.x)+fwidth(slab.y); float joint = smoothstep(.5-fw, .5, max(sf.x,sf.y)) * clamp(1.2-fw*2., 0., 1.);
    vec3 stone = vec3(.105,.095,.09) * (.72 + .55*h21(floor(slab))) * (1. - .5*joint) * (.8+.4*big);
    float zone = fbm(xz*.035+4.); stone *= mix(vec3(1.), vec3(1.25,.95,.8), smoothstep(.5,.62,zone));
    alb = mix(alb, stone, walk);
    float white = paint.r, yellow = paint.b;
    float wear = .7 + .3*fbm(xz*3.1);
    alb = mix(alb, vec3(.80,.81,.78)*wear, white); alb = mix(alb, vec3(.55,.33,.03)*wear, yellow);
    // water: thin film everywhere, pools where the surface dips
    float pud = fbm(xz*.19 + 11.) + fbm(xz*.83)*.28;
    float pool = smoothstep(.66,.8,pud) * (1.-walk*.4);
    vec3 n = normalize(vec3(tn.x*.55*(1.-pool)*(1.-walk), 1., -tn.y*.55*(1.-pool)*(1.-walk)));
    float dist = length(vP - uCam);
    if (pool > .01 && dist < 160.) n.xz += rings(xz) * .10 * pool * smoothstep(160.,60.,dist);
    n.xz += (vec2(vn(xz*2.3), vn(xz*2.3+9.))-.5) * .03;
    n = normalize(n);
    vec3 V = normalize(uCam - vP); float cosv = clamp(dot(n, V), 0., 1.);
    float rough = mix(clamp(rg*.55 + walk*.12 - .05 + white*.05, .12, .7), .02, pool);
    vec3 L = streetLight(vP, vec3(0,1,0));
    float ao = 1.;
    vec3 c = alb * (L*.62 + skyAmb(vec3(0,1,0))*1.3) * mix(1., .45, pool) * ao;
    // reflection of the city, smeared along the line of sight as wet tarmac does
    vec2 suv = gl_FragCoord.xy / uRes;
    vec2 off = n.xz * vec2(.10, .10) * (1.-pool*.6);
    float spread = rough*rough*.30 + rough*.060 + .004;
    float lod = rough*5.2;
    vec3 refl = vec3(0.); float tw = 0.;
    float j = h21(gl_FragCoord.xy + uT*37.);
    for(int i=0;i<9;i++){ float s = (float(i) + j - 4.5)/4.5; float w = 1. - abs(s)*.7; vec2 q = suv + off + vec2((vn(vec2(xz.x*5., xz.y*5.))-.5)*spread*.35, s*spread*2.2);
      refl += textureLod(uRefl, clamp(q, .001, .999), lod).rgb * w; tw += w; }
    refl /= tw;
    // lamps and signs drag long streaks down the wet grain
    vec3 streak = vec3(0.); for(int i=0;i<16;i++){ float s = (float(i) + j)/16.; vec2 q = suv + off*.6 + vec2((vn(xz*vec2(2.7,2.9))-.5)*.005, (s-.25)*.2);
      streak += max(textureLod(uRefl, clamp(q, .001, .999), 1.3).rgb - .28, 0.)*(1.-s); }
    refl += streak*.23*(1.-pool*.45);
    float F = .035 + .965*pow(1.-cosv, 4.);
    float wet = mix(1. - walk*.35, 1., pool);
    float k = clamp(F*2.4 + .24 + pool*.34, 0., .95) * wet * mix(1., .34, white*(1.-pool*.6)) * (1.-rough*.45);
    c = c*(1.-k*.45) + (refl + max(refl-.5,0.)*.8) * k;
    // glints of lamp light on the gritty surface
    float gl = step(.985, h21(floor(xz*38.))) * (1.-pool) * (1.-walk) * smoothstep(90., 30., dist);
    c += gl * L * .35;
    float steep = smoothstep(.72,.95,V.y) * (1. - smoothstep(30., 70., length(xz)));
    c *= 1. + steep*(.45 + .5*white);
    c += steep*(vec3(.010,.011,.016) + white*vec3(.035));
    float edge = 1. - smoothstep(250., 438., length(xz));   // melts into the climb zone's ground, never a hard disc
    gl_FragColor = vec4(haze(c, vP)*edge, edge);
  }`, {}, own);
  const geo = new THREE.PlaneGeometry(900, 900, 1, 1); geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = -1;
  return { mesh, own };
}
