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
// Far-off lamps as points whose average is exactly 1, so they can carry any brightness map without changing its mean.
float pts(vec2 xz, float cell, float fp, float seed){
  float far = smoothstep(.22, .55, fp/cell); if (far >= 1.) return 1.;
  vec2 q = xz/cell, i = floor(q), f = fract(q); float a = h21(i+seed), b = h21(i+seed+7.7), c = h21(i+seed+19.1), e = h21(i+seed+3.3);
  float rc = clamp(fp*.95/cell, .07, .3); float d = length(f - (vec2(a,b)*.4+.3));
  float v = step(c, .42)/.42 * (.3 + 3.5*e*e*e*e)/1.0 * exp(-d*d/(rc*rc)) / (3.14159*rc*rc);
  return mix(min(v, 14.), 1., far);
}
void main(){
  vec2 xz = vP.xz; float r = length(xz);
  float d = length(vP - uCam); float fp = d/uFocal/max(abs(uCam.y-vP.y)/d, .12);
  vec2 deg = vec2(${LON} + xz.x/${KX.toFixed(1)}, ${LAT} - xz.y/${KZ}.);
  vec2 muv = vec2((deg.x-134.)/12., (deg.y-30.5)/10.);
  float inside = step(abs(muv.x-.5), .5)*step(abs(muv.y-.5), .5);
  float v = texture2D(uMarble, muv).r*inside, vb = textureLod(uMarble, muv, 3.6).r*inside;
  vec2 wuv = (xz - uWbox.xy)/(uWbox.zw-uWbox.xy); vec2 wt = vec2(wuv.x, 1.-wuv.y); float wl = clamp(log2(fp/70.), 0., 3.); vec2 wo = vec2(.55, .2)*exp2(wl)/2048.;
  float water = step(abs(wuv.x-.5),.499)*step(abs(wuv.y-.5),.499)*.25*(textureLod(uWater, wt+wo, wl).r + textureLod(uWater, wt-wo, wl).r + textureLod(uWater, wt+vec2(-wo.y,wo.x), wl).r + textureLod(uWater, wt-vec2(-wo.y,wo.x), wl).r);
  water = smoothstep(.36, .64, water);
  // the same lamp curve and colours as the Earth zone
  float e = pow(v, 2.6)*3.4 + pow(vb, 1.7)*.3;
  float cityFine = .55 + .9*vn(xz/8000. + 5.);
  e *= mix(1., .7*cityFine, smoothstep(.55,.75,v));
  e = mix(e/(1. + .45*e), e, smoothstep(5.0e5, 1.3e6, uCam.y));                  // keep the dense core from burning to one flat cream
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
  // streets as warm light between the blocks, and the glow that collects round them
  float inMid = 1. - smoothstep(.8, 1., max(abs(xz.x),abs(xz.y))/${SPAN[1]}.);
  vec3 canyon = mix(textureLod(uMid, lu1, 3.).rgb*inMid, textureLod(uNear, lu0, 3.5).rgb, wn);
  float roadDens = dot(textureLod(uMid, lu1, 5.).rgb, vec3(.33));
  // seen from high up: points of light on near-black ground, thick where NASA's map and the road map are bright
  float P = pts(xz, 90., fp, 1.)*.42 + pts(mat2(.8,.6,-.6,.8)*xz, 330., fp, 41.)*.34 + pts(mat2(.36,-.93,.93,.36)*xz, 1300., fp, 83.)*.24;
  float follow = mix(1., .4 + 7.*roadDens, inMid*(1. - smoothstep(5.0e4, 2.0e5, uCam.y)));
  float thread = dot(lines, vec3(.33));
  float solid = smoothstep(5.0e5, 1.3e6, uCam.y);
  float patchy = vn(mat2(.8,.6,-.6,.8)*xz/2100.+3.)*.62 + vn(xz/760.+19.)*.38;
  patchy = mix(.18 + 1.75*smoothstep(.32,.68,patchy), 1., max(solid, smoothstep(500., 1400., fp)));
  vec3 lampK = mix(vec3(1.18,.92,.62), vec3(1.), solid);
  vec3 farL = marble*lampK*follow*patchy*mix(.04 + 1.45*P, 1., solid) + vec3(1.,.62,.28)*(thread*.5 + dot(canyon, vec3(.33))*.9)*smoothstep(.03,.4,vb)*(1. - smoothstep(6.0e4, 2.0e5, uCam.y));
  // docks and works along the bay burn sodium orange
  float shore = texture2D(uWater, vec2(wuv.x, 1.-wuv.y), 4.).r * step(abs(wuv.x-.5),.49)*step(abs(wuv.y-.5),.49);
  marble += vec3(1.,.55,.18)*smoothstep(.04,.4,shore)*smoothstep(.5,.85,vn(xz/700.+61.))*.45*smoothstep(.1,.4,vb)*(1. - .8*smoothstep(2.5e4, 1.0e5, uCam.y));
  float farK = smoothstep(12000., 110000., max(r*1.1, uCam.y*.9));
  // the trunk roads stay readable as threads of light until the map of lamps takes over
  float wf = 1. - smoothstep(.75, .99, max(abs(xz.x),abs(xz.y))/${SPAN[2]}.);
  vec3 trunk = texture2D(uFar, xz/${2 * SPAN[2]}. + .5).rgb * wf * smoothstep(5000., 16000., max(r, uCam.y)) * (1. - smoothstep(90000., 280000., uCam.y));
  vec3 lights = mix(detail + canyon*vec3(1.,.72,.45)*.55*(1. - smoothstep(9000., 30000., uCam.y)), farL, farK);
  lights += trunk*(.14 + .42*smoothstep(.05,.5,vb))*(1. + 1.4*smoothstep(3.0e4, 1.0e5, uCam.y))*(.5 + .5*min(pts(xz, 140., fp, 211.), 3.));
  lights = mix(lights, marble*lampK*patchy*mix(.04 + 1.3*P, 1., solid), smoothstep(60000., 200000., uCam.y));
  vec3 land = vec3(.0022,.0030,.0062) + vec3(.004,.0026,.0018)*dens;
  vec3 c = land + lights*(1.-water);
  float sheen = .5 + vn(xz/140.+uT*.1)*vn(xz/900.);
  vec3 sea = vec3(.0016,.0036,.0085) + vec3(.022,.015,.009)*textureLod(uMarble, muv, 5.).r*sheen;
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
varying vec3 vI; uniform sampler2D uMid;
void main(){
  if (uCam.y < 480. && dot(vP.xz,vP.xz) < 430.*430.) discard;
  if (fract(vI.z*7.13) < smoothstep(5000., 17000., uCam.y)) discard;               // building by building into the lamp field
  float u = vI.x, H = vI.y, s = vI.z; float d = length(vP-uCam); vec3 c;
  vec3 n = cross(dFdx(vP), dFdy(vP)); n = dot(n,n) > 1e-12 ? normalize(n) : vec3(0.,1.,0.); if (dot(n, uCam-vP) < 0.) n = -n;
  // how much lit street lies round this block: the glow that rises between buildings
  float busy = clamp(dot(textureLod(uMid, vP.xz/${2 * SPAN[1]}. + .5, 3.5).rgb, vec3(.33))*7., 0., 1.);
  vec3 warm = vec3(1.,.55,.24);
  if (u < -.5) {                                             // roof
    c = vec3(.006,.008,.014)*(.5+1.2*h21(vec2(s*91., 3.)));
    vec2 rg = vec2(vP.x*.94+vP.z*.34, vP.z*.94-vP.x*.34)/vec2(5.5,4.) + s*13.; vec2 ri = floor(rg), rf = abs(fract(rg)-.5); vec2 rw = fwidth(rg);
    float plant = step(.62, h21(ri)) * smoothstep(.34+rw.x, .34-rw.x, rf.x) * smoothstep(.3+rw.y, .3-rw.y, rf.y);
    float res = 1. - smoothstep(.25, .7, max(rw.x,rw.y));
    c += mix(vec3(.006), vec3(.016,.017,.022)*(.4+h21(ri+3.)), res)*mix(.38, plant, res);
    float cell = 11.; vec2 g = vP.xz/cell; float spot = smoothstep(.12,.03,length(fract(g)-.5)); float fw = fwidth(g.x)+fwidth(g.y);
    c += vec3(.8,.85,.8)*.5*step(.9, h21(floor(g)+s*7.))*mix(spot, .02, smoothstep(.15,.6,fw));
    c += warm*.012*busy*(.4+h21(vec2(s*7.,4.)));             // glow off the streets and signs next door
    c += warm*(.05+.10*busy)*exp(-H/9.);                     // low roofs sit inside the street light
  } else {
    float side = .45 + .75*abs(n.x*.87+n.z*.5);
    vec3 base = vec3(.010,.011,.016)*(.6+h21(vec2(s*13.,1.))) * side;
    vec2 g = vec2(u/2.9, vP.y/3.3); vec2 id = floor(g), f = fract(g); vec2 fw = fwidth(g);
    float win = smoothstep(.14-fw.x,.14+fw.x,f.x)*smoothstep(.86+fw.x,.86-fw.x,f.x)*smoothstep(.28-fw.y,.28+fw.y,f.y)*smoothstep(.78+fw.y,.78-fw.y,f.y);
    float floorLit = step(.9, h21(vec2(id.y, s*41.)));
    float p = .05 + .2*h21(vec2(s*57.,2.));
    float on = max(step(1.-p, h21(vec2(floor(id.x/2.), id.y*7.3)+s*133.)), floorLit);
    vec3 lc = h21(vec2(id.y, s*31.)) < .58 ? vec3(1.,.66,.34) : vec3(.82,.92,1.);
    float far = smoothstep(.14,.5,max(fw.x,fw.y));
    vec3 one = h21(vec2(s*31.,5.)) < .6 ? vec3(1.,.70,.42) : vec3(.86,.92,1.);
    c = base + mix(lc*win*on*(.3+.9*h21(id+s*5.)), one*(p*.9+.1)*.17, far);
    c += warm*(.03+.20*busy)*exp(-vP.y/11.)*side + warm*.006*busy;     // street glow up the walls
    c += vec3(.030,.034,.048)*smoothstep(H-1.1-fwidth(vP.y), H-.3, vP.y)*(.5+side);   // parapet catching the sky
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
  lampMap.value = mid;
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
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: BLOCK_VS, fragmentShader: COMMON + BLOCK_FS, uniforms: { ...U, uMid: { value: mid } }, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 2; world.add(m);
    let last = -1; const R0 = rng(23); for (let i = 0; i < blocks.length; i += 6) if (blocks[i + 3] < 0 && blocks[i + 4] > 40 && blocks[i + 5] !== last) { last = blocks[i + 5]; if (Math.hypot(blocks[i], blocks[i + 2]) > 430) { if (R0() < 0.55) red.add([blocks[i], blocks[i + 1] + 1.5, blocks[i + 2]], [1, 0.05, 0.03, 4.5], 2.2); } } }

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
      vec3 c = mix(mix(vec3(.060,.041,.040), vec3(.115,.072,.058), 1.-smoothstep(300.,3000.,H)), vec3(.016,.020,.038), smoothstep(0., .22, x)); c = mix(c, vec3(.004,.006,.016), smoothstep(.2,.9,x));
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
