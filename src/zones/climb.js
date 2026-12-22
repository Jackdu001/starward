// The climb from the street to orbit: night sky over the city, Tokyo as lamps and dark blocks, the bay, the cloud deck,
// and NASA's Black Marble far out, in the same colours as the Earth zone draws it. Unit: metres, local city axes.
import * as THREE from 'three';
import { rng, smooth, DEG } from '../core/math.js';
import { LAT, LON } from '../core/space.js';
import { place, localCam } from './city-common.js';
import { QUAD_VS, rayUniforms, aimLocal, HAZE, RE, moments, averager } from './climb-common.js';
import { clouds, lampMap } from './climb-cloud.js';

const KX = 111320 * Math.cos(LAT * DEG), KZ = 110950, L = '/assets/large/city/';
const SPAN = [3200, 26000, 38000];

/** Roads painted as light on dark: warm side streets, whiter main roads. */
function lineMap(roads, half, size, anisotropy, minClass = 0, widths = [6, 9, 15, 20]) {
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size }), g = c.getContext('2d'), k = size / (2 * half), R = rng(half);
  g.fillStyle = '#000'; g.fillRect(0, 0, size, size); g.setTransform(k, 0, 0, k, size / 2, size / 2); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (let i = 0; i < roads.length; i += 6) {
    const x0 = roads[i], z0 = roads[i + 1], x1 = roads[i + 2], z1 = roads[i + 3], cl = roads[i + 4];
    if (Math.min(Math.abs(x0), Math.abs(x1)) > half || Math.min(Math.abs(z0), Math.abs(z1)) > half || cl < minClass) continue;
    const u = R(), w = widths[cl], col = cl === 0 ? (u < 0.5 ? [74, 46, 24] : [52, 50, 48]) : cl === 1 ? [112, 80, 46] : cl === 2 ? [150, 128, 96] : [190, 120, 50];
    g.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.45 + 0.55 * u})`; g.lineWidth = Math.max(w, 0.75 / k);
    g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = anisotropy; t.colorSpace = THREE.SRGBColorSpace; return t;
}

const COMMON = /* glsl */`uniform vec3 uCam; uniform float uT, uFocal; varying vec3 vP; ${HAZE}
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`;
const WVS = `varying vec3 vP; void main(){ vP = position; vP.y -= dot(position.xz, position.xz)/(2.*${RE}.); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;

const GROUND = /* glsl */`
uniform sampler2D uNear, uMid, uFar, uMarble, uWater; uniform vec4 uWbox;
// Scattered lamps of one size of cell: points when near enough to resolve, their average when not.
vec3 sparkle(vec2 xz, float cell, float fp, float density, float seed){
  vec2 q = xz/cell, i = floor(q), f = fract(q); float a = h21(i+seed), b = h21(i+seed+7.7), c = h21(i+seed+19.1);
  vec2 o = vec2(a,b)*.6+.2; float rm = max(1.7, fp*.8); float r = rm/cell; float d = length(f-o);
  float spot = exp(-d*d/(r*r)) * min(9./(rm*rm), 1.) * 3. ;
  spot = max(spot, exp(-d*d/(r*r))*.12);
  float on = step(1.-density, c); float bright = .25 + 3.*pow(h21(i+seed+3.3), 5.);
  vec3 col = b<.5 ? vec3(.78,.92,.86) : b<.82 ? vec3(1.,.80,.52) : vec3(1.,.56,.22);
  float far = smoothstep(.25, .7, fp/cell);
  return mix(col*on*bright*spot, vec3(.86,.82,.66)*density*min(36./(cell*cell)*40.,.12), far);
}
void main(){
  vec2 xz = vP.xz; float r = length(xz);
  float d = length(vP - uCam); float fp = d/uFocal/max(abs(uCam.y-vP.y)/d, .12);
  vec2 deg = vec2(${LON} + xz.x/${KX.toFixed(1)}, ${LAT} - xz.y/${KZ}.);
  vec2 muv = vec2((deg.x-134.)/12., (deg.y-30.5)/10.);
  float inside = step(abs(muv.x-.5), .5)*step(abs(muv.y-.5), .5);
  float v = texture2D(uMarble, muv).r*inside, vb = textureLod(uMarble, muv, 3.6).r*inside;
  vec2 wuv = (xz - uWbox.xy)/(uWbox.zw-uWbox.xy); float water = step(abs(wuv.x-.5),.499)*step(abs(wuv.y-.5),.499)*texture2D(uWater, vec2(wuv.x, 1.-wuv.y), clamp(log2(uCam.y/6000.)*.75, 0., 3.4)).r;
  water = smoothstep(.22 - .14*smoothstep(3.0e4, 1.5e5, uCam.y), .78 + .16*smoothstep(3.0e4, 1.5e5, uCam.y), water);
  // the same lamp curve and colours as the Earth zone
  float e = pow(v, 2.6)*3.4 + pow(vb, 1.7)*.3;
  float cityFine = .55 + .9*vn(xz/8000. + 5.);
  e *= mix(1., .7*cityFine, smoothstep(.55,.75,v));
  vec3 lampCol = mix(vec3(1.,.72,.42), vec3(1.,.9,.74), smoothstep(.15,.65,v));
  float calm = mix(.16, 1., smoothstep(1.0e5, 1.2e6, uCam.y));                  // as the Earth zone does near Tokyo
  vec3 marble = lampCol*e*calm;
  // closer in: the real streets, with blocks of lamps between them
  float dens = clamp(vb*1.25, .04, .95);
  float district = .35 + 1.3*vn(xz/900.+3.)*vn(xz/310.+9.)*1.9;
  float park = smoothstep(.66,.8, vn(xz/520.+71.));
  float lit = dens*district*(1.-.85*park);
  vec3 grain = sparkle(xz, 24., fp, .34*lit+.03, 1.)*.34 + sparkle(xz, 75., fp, .32*lit+.01, 41.)*.55 + sparkle(xz, 420., fp, .22*lit, 83.)*.9;
  vec3 lines = vec3(0.);
  float wn = 1. - smoothstep(.82, .98, max(abs(xz.x),abs(xz.y))/${SPAN[0]}.), wm = 1. - smoothstep(.7, .99, max(abs(xz.x),abs(xz.y))/${SPAN[1]}.);
  vec2 lu0 = xz/${2 * SPAN[0]}. + .5, lu1 = xz/${2 * SPAN[1]}. + .5;
  vec3 ln = texture2D(uNear, lu0).rgb, lm = texture2D(uMid, lu1).rgb;
  lines = mix(lm*1.25*wm, ln*.75, wn);
  float beads = .55 + .9*vn(xz/27.) ; lines *= mix(beads, 1., smoothstep(6., 30., fp));
  vec3 detail = lines*(.2+.42*dens)*(1.-.25*smoothstep(8000.,30000.,uCam.y)) + grain*(.30+.14*smoothstep(3000.,20000.,uCam.y));
  // seen from high up: the fabric of the city, finer than NASA's map (it averages away from further out)
  float k1 = smoothstep(.15, .9, 1700./fp/4.), k2 = smoothstep(.15, .9, 520./fp/4.);
  mat2 T1 = mat2(.8,.6,-.6,.8), T2 = mat2(.36,-.93,.93,.36);
  float n1 = vn(T1*xz/1700.+17.)*.55 + vn(T2*xz/4100.+5.)*.45, n2 = vn(T2*xz/560.+29.)*.6 + vn(T1*xz/930.+11.)*.4, n3 = vn(T1*xz/190.+31.);
  float fabric = mix(1., .62 + 1.15*smoothstep(.25,.8,n1), k1) * mix(1., .6 + 1.3*n2*n2, k2) * mix(1., .8 + .4*n3, smoothstep(.15,.9,190./fp/3.));
  vec2 rq = mat2(.8,.6,-.6,.8)*xz; float hue = vn(rq/7300.+2.)*.5 + vn(xz/2900.+8.)*.3 + vn(rq/1100.+4.)*.2;
  vec3 tint = mix(vec3(1.), mix(vec3(.90,1.04,.97), vec3(1.16,.93,.66), smoothstep(.38,.66,hue)), k1);
  marble *= fabric*tint;
  marble *= mix(1., 1./(.6 + .4*fabric), smoothstep(4.0e4, 1.6e5, uCam.y));              // calmer grain from high up
  // docks and works along the bay burn sodium orange
  float shore = texture2D(uWater, vec2(wuv.x, 1.-wuv.y), 4.).r * step(abs(wuv.x-.5),.49)*step(abs(wuv.y-.5),.49);
  marble += vec3(1.,.55,.18)*smoothstep(.04,.4,shore)*smoothstep(.5,.85,vn(xz/700.+61.))*.45*smoothstep(.1,.4,vb)*(1. - .8*smoothstep(2.5e4, 1.0e5, uCam.y));
  float farK = smoothstep(12000., 110000., max(r*1.1, uCam.y*.9));
  // the trunk roads stay readable as threads of light until the map of lamps takes over
  float wf = 1. - smoothstep(.75, .99, max(abs(xz.x),abs(xz.y))/${SPAN[2]}.);
  vec3 trunk = texture2D(uFar, xz/${2 * SPAN[2]}. + .5).rgb * wf * smoothstep(5000., 16000., max(r, uCam.y)) * (1. - smoothstep(90000., 280000., uCam.y));
  // keep the two layers' overall brightness alike while they cross
  vec3 lights = mix(detail, marble*(.66 + min(grain,vec3(1.5))*.2 + lines*.6) + (grain*.07 + lines*.2)*smoothstep(.08,.5,vb), farK);
  lights += trunk*(.14 + .42*smoothstep(.05,.5,vb))*(1. + 2.4*smoothstep(3.0e4, 1.0e5, uCam.y));
  lights = mix(lights, marble, smoothstep(60000., 200000., uCam.y));
  vec3 land = vec3(.0045,.0062,.012) + vec3(.006,.004,.003)*dens;
  vec3 c = land + lights*(1.-water);
  float sheen = .5 + vn(xz/140.+uT*.1)*vn(xz/900.);
  vec3 sea = vec3(.0032,.0064,.013) + vec3(.022,.015,.009)*textureLod(uMarble, muv, 5.).r*sheen;
  sea += sparkle(xz, 900., fp, .07, 137.)*.5 + marble*.06;                      // ships at anchor, light spilling off the shore
  c = mix(c, sea, water*(1.-smoothstep(1.2e5,3e5,uCam.y)*.35));
  vec4 hz = cityHaze(d, uCam.y, vP.y);
  c = mix(c, hz.rgb + marble*.05, hz.a);
  float a = 1. - smoothstep(3.2e5, 5.9e5, r);
  gl_FragColor = vec4(c*a, a);
}`;

const BLOCK = /* glsl */`
attribute vec3 info; varying vec3 vI;
`;
const BLOCK_VS = BLOCK + 'varying vec3 vP; void main(){ vI = info; vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(vP,1.); }';
const BLOCK_FS = /* glsl */`
varying vec3 vI;
void main(){
  if (uCam.y < 480. && dot(vP.xz,vP.xz) < 430.*430.) discard;
  if (fract(vI.z*7.13) < smoothstep(5000., 17000., uCam.y)) discard;               // building by building into the lamp field
  float u = vI.x, H = vI.y, s = vI.z; float d = length(vP-uCam); vec3 c;
  vec3 n = cross(dFdx(vP), dFdy(vP)); n = dot(n,n) > 1e-12 ? normalize(n) : vec3(0.,1.,0.); if (dot(n, uCam-vP) < 0.) n = -n;
  if (u < -.5) {                                             // roof
    c = vec3(.010,.012,.019)*(.5+1.2*h21(vec2(s*91., 3.))) + vec3(.012,.009,.007)*h21(floor(vP.xz/6.)+s);
    float cell = 7.; vec2 g = vP.xz/cell; float spot = smoothstep(.16,.05,length(fract(g)-.5)); float fw = fwidth(g.x)+fwidth(g.y);
    c += vec3(.8,.85,.8)*.35*step(.94, h21(floor(g)+s*7.))*mix(spot, .06, smoothstep(.2,.8,fw));
  } else {
    vec3 base = vec3(.012,.013,.018)*(.6+h21(vec2(s*13.,1.))) * (.6+.5*abs(n.x));
    vec2 g = vec2(u/2.6, vP.y/3.3); vec2 id = floor(g), f = fract(g); vec2 fw = fwidth(g);
    float win = smoothstep(.16-fw.x,.16+fw.x,f.x)*smoothstep(.84+fw.x,.84-fw.x,f.x)*smoothstep(.28-fw.y,.28+fw.y,f.y)*smoothstep(.78+fw.y,.78-fw.y,f.y);
    float p = .10 + .24*h21(vec2(s*57.,2.));
    float on = step(1.-p, h21(id*vec2(1.,7.3)+s*133.));
    vec3 lc = h21(id+s*31.) < .55 ? vec3(1.,.70,.40) : vec3(.85,.94,1.);
    float far = smoothstep(.3,.8,max(fw.x,fw.y));
    c = base + lc*mix(win*on*(.25+1.1*h21(id+s*5.)), p*.19, far);
    c += vec3(.035,.022,.014)*exp(-vP.y/7.);                 // street glow on the lower floors
  }
  vec4 hz = cityHaze(d, uCam.y, vP.y);
  gl_FragColor = vec4(mix(c, hz.rgb, hz.a), 1.);
}`;

// Lamps, moving cars and roof beacons are all dots that never shrink below a pixel: their light is spread instead.
const DOT_VS = /* glsl */`
uniform vec3 uCam; uniform float uT, uFocal, uBlink; attribute vec4 col; attribute vec3 move; attribute float size; varying vec3 vCol;
${HAZE}
void main(){
  vec3 p = position;
  if (dot(move,move) > 0.) { float len = length(move.xy); p.xz += move.xy*fract(move.z + uT*(9.+4.*fract(move.z*7.))/len); }
  p.y -= dot(p.xz,p.xz)/(2.*${RE}.);
  vec4 mv = modelViewMatrix*vec4(p,1.); float d = length(p-uCam);
  float px = uFocal*size/d; float s = clamp(px, 1.6, 22.); float energy = min(px*px/(s*s), 1.);
  float k = col.a * pow(energy, .72) * (1. - cityHaze(d, uCam.y, p.y).a);
  if (uBlink > 0.) k *= .35 + .65*step(.5, fract(uT*.55 + col.r*13. + move.z));
  if (uCam.y < 480. && dot(p.xz,p.xz) < 470.*470.) k = 0.;
  k *= 1. - smoothstep(6000., 20000., uCam.y);                                   // by then the painted roads carry the light
  vCol = col.rgb*k; gl_PointSize = s*1.5; gl_Position = projectionMatrix*mv;
}`;
const DOT_FS = 'varying vec3 vCol; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; gl_FragColor = vec4(vCol*exp(-r*3.)*1.9, 0.); }';
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

function dots(list, U, blink = 0) {
  const g = new THREE.BufferGeometry(), n = list.pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.pos, 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(list.col, 4)); g.setAttribute('move', new THREE.Float32BufferAttribute(list.move, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(list.size, 1));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: DOT_VS, fragmentShader: DOT_FS, uniforms: { ...U, uBlink: { value: blink } }, ...ADD })); p.frustumCulled = false; p.renderOrder = 3; p.userData.n = n; return p;
}
const bucket = () => ({ pos: [], col: [], move: [], size: [], add(p, c, s, m = [0, 0, 0]) { this.pos.push(...p); this.col.push(...c); this.size.push(s); this.move.push(...m); } });

export async function create(engine) {
  const loader = new THREE.TextureLoader(), bin = f => fetch(L + f).then(q => q.arrayBuffer()).then(b => new Float32Array(b));
  const [marble, water, meta, roads, blocks] = await Promise.all([loader.loadAsync(L + 'marble.jpg'), loader.loadAsync(L + 'water.png'), fetch(L + 'water.json').then(q => q.json()), bin('roads.bin'), bin('blocks.bin')]);
  marble.anisotropy = 8; water.anisotropy = 8;
  const U = { uCam: { value: new THREE.Vector3() }, uT: { value: 0 }, uFocal: { value: 1300 } };
  const near = lineMap(roads, SPAN[0], 4096, 16), mid = lineMap(roads, SPAN[1], 4096, 16);
  const far = lineMap(roads, SPAN[2], 4096, 16, 2, [0, 0, 32, 46]);
  lampMap.value = far;
  const scene = new THREE.Scene(), world = new THREE.Group(); scene.add(world);

  // ---- the ground: a round sheet bent to the Earth's curve, finest under the camera
  { const rings = [0]; for (let r = 60; r < 6.2e5; r *= 1.085) rings.push(r); const S = 180, pos = [], idx = [];
    for (const r of rings) for (let s = 0; s < S; s++) { const a = s / S * 2 * Math.PI; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
    for (let i = 0; i < rings.length - 1; i++) for (let s = 0; s < S; s++) { const a = i * S + s, b = i * S + (s + 1) % S; idx.push(a, b, a + S, b, b + S, a + S); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ vertexShader: WVS, fragmentShader: COMMON + GROUND, uniforms: { ...U, uNear: { value: near }, uMid: { value: mid }, uFar: { value: far }, uMarble: { value: marble }, uWater: { value: water }, uWbox: { value: new THREE.Vector4(...meta.box) } }, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, transparent: true });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1; world.add(mesh); }

  // ---- blocks to 2.6 km
  const red = bucket();
  { const ib = new THREE.InterleavedBuffer(blocks, 6), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('info', new THREE.InterleavedBufferAttribute(ib, 3, 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: BLOCK_VS, fragmentShader: COMMON + BLOCK_FS, uniforms: U, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 2; world.add(m);
    let last = -1; for (let i = 0; i < blocks.length; i += 6) if (blocks[i + 3] < 0 && blocks[i + 4] > 40 && blocks[i + 5] !== last) { last = blocks[i + 5]; if (Math.hypot(blocks[i], blocks[i + 2]) > 430) red.add([blocks[i], blocks[i + 1] + 1.5, blocks[i + 2]], [1, 0.05, 0.03, 7], 2.2); } }

  // ---- street lamps as beads along the roads, and cars flowing on the bigger ones
  const lamps = bucket(), cars = bucket(), R = rng(9);
  for (let i = 0; i < roads.length; i += 6) {
    const x0 = roads[i], z0 = roads[i + 1], x1 = roads[i + 2], z1 = roads[i + 3], cl = roads[i + 4], run = roads[i + 5];
    const dist = Math.hypot((x0 + x1) / 2, (z0 + z1) / 2); if (dist > (cl === 0 ? 4500 : 15000)) continue;
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz); if (len < 0.5) continue;
    const gap = cl === 0 ? 34 : dist < 6000 ? 30 : 55;
    for (let s = gap - (run % gap); s < len; s += gap) { const u = R(), c = cl >= 3 ? [1, 0.55, 0.18] : u < 0.55 ? [0.82, 0.92, 0.86] : u < 0.85 ? [1, 0.76, 0.48] : [1, 0.55, 0.22];
      lamps.add([x0 + dx * s / len + (R() - 0.5) * 3, 7, z0 + dz * s / len + (R() - 0.5) * 3], [...c, (cl === 0 ? 2.2 : 4.5) * (0.4 + 1.2 * R() * R())], 1.5); }
    if (cl >= 1 && len > 12 && dist < 12000) for (let k = 0, n = Math.floor(len / 45 + R()); k < n; k++) { const dir = R() < 0.5 ? 1 : -1, off = 3.5 * dir, ph = R();
      const ax = dir > 0 ? x0 : x1, az = dir > 0 ? z0 : z1, mx = dx * dir, mz = dz * dir;
      cars.add([ax + mz / len * off, 1.2, az - mx / len * off], R() < 0.5 ? [1, 0.93, 0.8, 9] : [1, 0.08, 0.03, 6], 1.3, [mx, mz, ph]); }
  }
  world.add(dots(lamps, U), dots(cars, U), dots(red, U, 1));

  // ---- the night sky, glowing at the horizon
  const sky = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, uniforms: { ...rayUniforms(), uCam: U.uCam, uA: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    fragmentShader: `uniform vec3 uCam; uniform float uA; varying vec3 vRay;
    float h(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
    float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x), mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y), mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x), mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void main(){ vec3 d = normalize(vRay); float H = max(uCam.y, 1.); float dip = acos(${RE}./(${RE}.+H)); float el = asin(clamp(d.y,-1.,1.)) + dip;
      float x = max(el, 0.);
      vec3 c = mix(vec3(.060,.041,.040), vec3(.016,.020,.038), smoothstep(0., .22, x)); c = mix(c, vec3(.004,.006,.016), smoothstep(.2,.9,x));
      float cl = vn(d*vec3(6.,22.,6.))*.6 + vn(d*vec3(15.,48.,15.))*.3 + vn(d*vec3(40.,110.,40.))*.1;
      c += vec3(.055,.035,.028)*smoothstep(.45,.8,cl)*exp(-x*5.)*(1.-smoothstep(1000.,4000.,H));
      c *= mix(1., .35, smoothstep(2000., 12000., H));
      float a = uA * (el > -.03 ? 1. : 0.);
      gl_FragColor = vec4(c*a, a); }` });
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sky); skyMesh.frustumCulled = false; skyMesh.renderOrder = 0; const skyScene = new THREE.Scene(); skyScene.add(skyMesh);

  const rt = new THREE.WebGLRenderTarget(engine.width, engine.height, { type: THREE.HalfFloatType });
  const comp = new THREE.ShaderMaterial({ uniforms: { a: { value: rt.texture }, k: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D a; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = texture2D(a, vUv)*k; }', depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const C = clouds(engine), acc = averager(engine, engine.width, engine.height), old = new THREE.Color(), r = engine.renderer;
  return {
    render(ctx) {
      const altOf = c => Math.max(localCam(c.rel('crossing', [0, 0, 0]))[1], 1);
      const fade = 1 - smooth(Math.log(3.5e5), Math.log(1.4e6), Math.log(altOf(ctx)));
      const cityOn = engine.loaded.has('city') && engine.active(ctx.t).some(z => z.name === 'city');
      if (fade > 0) {
        const list = moments(engine, ctx, 6);
        if (list.length > 1) acc.clear();
        for (const m of list) {
          const rel = m.rel('crossing', [0, 0, 0]), cam = localCam(rel), alt = Math.max(cam[1], 1);
          const c = m.camera(Math.max(2, (alt - 400) * 0.4), alt * 2 + 8e5);
          U.uCam.value.set(...cam); U.uT.value = m.t < 50 ? m.t : m.t - 97; U.uFocal.value = 0.5 * m.height / Math.tan(m.fov * DEG / 2);
          place(world, rel, false); aimLocal(sky.uniforms, c); sky.uniforms.uA.value = 1 - smooth(Math.log(1.2e4), Math.log(9e4), Math.log(alt));
          r.getClearColor(old); const a = r.getClearAlpha();
          r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(skyScene, c); r.clearDepth(); r.render(scene, c); r.setClearColor(old, a);
          if (list.length > 1) acc.add(rt.texture, 1 / list.length);
        }
        comp.uniforms.a.value = list.length > 1 ? acc.texture : rt.texture; comp.uniforms.k.value = fade; engine.pass(comp, ctx.target);
        if (!cityOn) C.render(list[0]);
      } else if (!cityOn) C.render(ctx);
    },
    dispose() { rt.dispose(); acc.dispose(); C.dispose(); for (const t of [marble, water, near, mid, far]) t.dispose(); for (const s of [scene, skyScene]) s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); comp.dispose(); },
  };
}
