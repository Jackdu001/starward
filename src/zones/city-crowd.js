// The crowd: small people built from rounded parts, walking with bending legs, some under umbrellas, each with a soft shadow.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/math.js';
import { mat, en } from './city-common.js';
import { WALKS, ROADS, kerb } from './city-layout.js';

// part (colour): 0 skin, 1 coat, 2 trousers, 3 shoes, 4 hair, 5 bag. limb (motion): 0 trunk, 1/3 thighs, 2/4 shins, 5/6 arms.
function body() {
  const parts = [], add = (g, part, limb) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('rig', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [part, limb]).flat(), 2)); parts.push(g); };
  const torso = new THREE.LatheGeometry([[0.001, 0.80], [0.165, 0.81], [0.165, 0.95], [0.148, 1.08], [0.19, 1.30], [0.2, 1.40], [0.14, 1.48], [0.055, 1.51], [0.001, 1.52]].map(p => new THREE.Vector2(...p)), 10); torso.scale(1.08, 1, 0.66); add(torso, 1, 0);
  const head = new THREE.SphereGeometry(0.108, 10, 8); head.scale(0.95, 1.13, 1); head.translate(0, 1.63, 0.005); add(head, 0, 0);
  const hair = new THREE.SphereGeometry(0.12, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.62); hair.scale(0.98, 1.1, 1.05); hair.rotateX(-0.45); hair.translate(0, 1.645, -0.012); add(hair, 4, 0);
  for (const [sx, thigh, arm] of [[-1, 1, 5], [1, 3, 6]]) {
    const a = new THREE.CylinderGeometry(0.087, 0.062, 0.46, 7); a.translate(sx * 0.09, 0.70, 0); add(a, 2, thigh);
    const b = new THREE.CylinderGeometry(0.062, 0.046, 0.44, 7); b.translate(sx * 0.09, 0.285, 0); add(b, 2, thigh + 1);
    const f = new THREE.BoxGeometry(0.1, 0.075, 0.24); f.translate(sx * 0.09, 0.04, 0.05); add(f, 3, thigh + 1);
    const u = new THREE.CylinderGeometry(0.058, 0.036, 0.62, 6); u.rotateZ(sx * 0.07); u.translate(sx * 0.247, 1.11, 0); add(u, 1, arm);
    const h = new THREE.SphereGeometry(0.038, 6, 4); h.translate(sx * 0.27, 0.775, 0); add(h, 0, arm);
  }
  const bag = new THREE.BoxGeometry(0.12, 0.26, 0.28); bag.translate(0.32, 0.82, 0); add(bag, 5, 6);
  const pack = new THREE.BoxGeometry(0.23, 0.33, 0.11); pack.translate(0, 1.19, -0.16); add(pack, 6, 0);
  return mergeGeometries(parts);
}

const MOVE = /* glsl */`
attribute vec4 aWay; attribute vec4 aGait;    // start x,z, heading x,z ; speed, phase, height, kind bits
uniform float uT; varying vec3 vP, vN;
void walkTo(vec3 p, vec3 n, float limb){
  float spd = aGait.x, ph = spd*uT*4.4/aGait.z + aGait.y; float go = step(.05, spd);
  vec3 q = p, m = n;
  float v1 = fract(aGait.y*7.13), v2 = fract(aGait.y*13.7);
  float stride = .65 + .6*v1;
  if (limb > .5 && limb < 4.5) { float side = limb < 2.5 ? 0. : 3.14159; float a = ph + side;
    if (limb==2. || limb==4.) { float k = -(.12 + .85*max(0.,cos(a)))*go; float c = cos(k), s = sin(k); vec2 d = q.zy - vec2(0., .50); q.z = d.x*c - d.y*s; q.y = .50 + d.y*c + d.x*s; m.zy = vec2(m.z*c - m.y*s, m.y*c + m.z*s); }
    float h = (.46*sin(a)*stride + .03)*go; float c = cos(h), s = sin(h); vec2 d = q.zy - vec2(0., .92); q.z = d.x*c - d.y*s; q.y = .92 + d.y*c + d.x*s; m.zy = vec2(m.z*c - m.y*s, m.y*c + m.z*s);
  } else if (limb > 4.5) { float side = limb < 5.5 ? 3.14159 : 0.; float h = .34*sin(ph+side)*(.3 + 1.3*v2)*go; if (limb > 5.5 && mod(aGait.w, 2.) >= 1.) h = 1.05;
    float c = cos(h), s = sin(h); vec2 d = q.zy - vec2(0., 1.42); q.z = d.x*c - d.y*s; q.y = 1.42 + d.y*c + d.x*s; m.zy = vec2(m.z*c - m.y*s, m.y*c + m.z*s); }
  q.y += (abs(cos(ph))*.035 - .02)*go;
  float lean = smoothstep(.85, 1.5, q.y);
  q.z += lean*(go*(.02 + .1*v2) + (1.-go)*step(.5,v1)*.07);                 // hurrying, or bent over a phone
  q.x += lean*(v1 - .5)*.09 + q.x*(v2 - .5)*.22;
  q *= aGait.z;
  vec2 f = aWay.zw; if (go < .5) { float sw = .12*sin(uT*.6 + aGait.y*3.); f = vec2(f.x*cos(sw) - f.y*sin(sw), f.x*sin(sw) + f.y*cos(sw)); }
  vec2 at = aWay.xy + aWay.zw*spd*uT;
  vP = vec3(at.x + f.y*q.x + f.x*q.z, q.y, at.y - f.x*q.x + f.y*q.z);
  vN = normalize(vec3(f.y*m.x + f.x*m.z, m.y, -f.x*m.x + f.y*m.z));
  gl_Position = projectionMatrix*modelViewMatrix*vec4(vP,1.);
}`;

const BODY_VS = MOVE + /* glsl */`
float h11(float p){ p = fract(p*.1031); p *= p+33.33; return fract(p*(p+p)); }
attribute vec2 rig; attribute vec3 aTop, aLow; varying vec3 vCol; varying float vPart;
void main(){
  float kind = aGait.w; vec3 p = position;
  if (rig.x == 1. && p.y < .86 && mod(floor(kind/2.), 2.) >= 1.) p.y -= .26;           // long coat
  if (rig.x == 5. && mod(floor(kind/4.), 2.) < 1.) p *= 0.;
  if (rig.x == 6. && mod(floor(kind/8.), 2.) < 1.) p = vec3(0.,1.2,0.);
  float v = h11(aGait.y*31.7);
  vCol = rig.x<.5 ? mix(vec3(.52,.33,.23), vec3(.68,.47,.36), v) : rig.x<1.5 ? aTop : rig.x<2.5 ? aLow : rig.x<3.5 ? vec3(.025) + .4*step(.86,v) : rig.x<4.5 ? mix(vec3(.010,.008,.007), vec3(.09,.05,.025), step(.8,v)) : rig.x<5.5 ? mix(vec3(.02), vec3(.3,.16,.08), step(.6,v)) : mix(aTop*.55 + vec3(.012), aTop*.8, step(.5,v));
  vPart = rig.x; walkTo(p, normal, rig.y);
}`;
const BODY_FS = /* glsl */`
varying vec3 vN; varying vec3 vCol; varying float vPart;
void main(){
  vec3 n = normalize(vN); vec3 V = normalize(uCam - vP);
  vec3 L = streetLight(vP, n); vec3 back = lightAt(vP.xz - V.xz*7.);
  float ao = .55 + .45*smoothstep(0., 1.3, vP.y);
  vec3 c = vCol*(L*.9 + skyAmb(n)*2.1 + vec3(.022,.020,.022))*ao;
  float rim = pow(1. - clamp(dot(n,V), 0., 1.), 2.5);
  c += rim*(back*.16 + vec3(.008,.011,.018)) * (vPart==1.||vPart==4. ? 1. : .6) + pow(max(n.y,0.),6.)*vec3(.012,.015,.024);
  gl_FragColor = vec4(haze(c, vP), 1.);
}`;

const UMB_VS = MOVE + /* glsl */`
attribute vec3 aTop; varying vec3 vCol; varying vec2 vQ;
void main(){ vCol = aTop; vQ = position.xz; vec3 p = position; float go = step(.05, aGait.x);
  p += vec3(.1, 0., .12); walkTo(p, normal, 0.); }`;
const UMB_FS = /* glsl */`
uniform float uClear; varying vec3 vN, vCol; varying vec2 vQ;
void main(){
  vec3 n = normalize(vN); vec3 V = normalize(uCam - vP); if (dot(n,V) < 0.) n = -n;
  float ang = atan(vQ.y, vQ.x); float rib = 1. - smoothstep(.0, .09, abs(fract(ang*8./6.2832)-.5)*-1.+.5); float r = length(vQ)/.56;
  vec3 L = streetLight(vP, n) + skyAmb(n)*3.; vec3 refl = reflect(-V, n);
  float fr = pow(1. - clamp(dot(n,V),0.,1.), 3.);
  vec3 c; float a = 1.;
  if (uClear > .5) { c = L*.22 + envAt(refl, 2.)*(.08+fr*.6); a = .26 + fr*.4 + rib*.25 + smoothstep(.92,1.,r)*.35; c += rib*L*.3; }
  else { c = vCol*L*.62 + envAt(refl, 3.)*(.012+fr*.04); c *= (1. - rib*.35) * (1. - .35*smoothstep(.82,1.,r)); c += rib*.008; }
  gl_FragColor = vec4(haze(c, vP), a);
}`;

const SHADOW_VS = /* glsl */`
uniform float uT; attribute vec4 aWay; attribute vec4 aGait; varying vec3 vP; varying vec2 vQ;
void main(){ vec2 at = aWay.xy + aWay.zw*aGait.x*uT; vQ = position.xz; vP = vec3(at.x + position.x, .012, at.y + position.z); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;

export function crowd(U, grid) {
  const R = rng(101), people = [];
  const solid = (x, z) => grid[Math.floor(z + 512) * 1024 + Math.floor(x + 512)] > 0.5;
  const TOPS = ['#15171c', '#1d2130', '#0e0f12', '#3a3b40', '#6b6660', '#cfc8ba', '#8d7c64', '#4a3a2c', '#20304f', '#6e1f22', '#2f4a3c', '#e6e3dc', '#7b8794', '#b9512a', '#c9a227', '#d8a0a8', '#2b2b30', '#121318'];
  const LOWS = ['#101117', '#15161b', '#1f2a40', '#2e3f5c', '#4b4640', '#8a8070', '#222226', '#0c0c10'];
  const UMB = ['#0c0d10', '#14203a', '#0c0d10', '#8a1a22', '#d8b21a', '#2a5a4a', '#c8ccd4'];
  const lin = h => new THREE.Color(h).toArray();
  const add = (x, z, dx, dz, speed, extra = {}) => {
    const u = R(), umb = R() < (extra.umb ?? 0.2), kind = (umb ? 1 : 0) + (R() < 0.35 ? 2 : 0) + (R() < 0.3 ? 4 : 0) + (R() < 0.22 ? 8 : 0);
    people.push({ way: [x, z, dx, dz], gait: [speed, R() * 6.28, 0.89 + u * 0.19, kind], top: lin(TOPS[Math.floor(R() * TOPS.length)]), low: lin(LOWS[Math.floor(R() * LOWS.length)]), umb, umbClear: R() < 0.55, umbCol: lin(UMB[Math.floor(R() * UMB.length)]) });
  };
  // people on the painted crossings, both ways, often in pairs
  WALKS.forEach((w, k) => {
    const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = Math.hypot(dx, dz), d = [dx / l, dz / l], n = Math.round(l * w.w * (k === 5 ? 0.55 : 0.46));
    for (let i = 0; i < n; i++) {
      const dir = R() < 0.5 ? 1 : -1, s0 = -5 + R() * (l + 8), off = (R() - 0.5) * (w.w + 1.6) + (R() - 0.5), v = 0.95 + R() * 0.6, wob = (R() - 0.5) * 0.12;
      const hx = d[0] * dir - d[1] * wob, hz = d[1] * dir + d[0] * wob, x = w.a[0] + d[0] * (dir > 0 ? s0 : l - s0) - d[1] * off - hx * v * 2, z = w.a[1] + d[1] * (dir > 0 ? s0 : l - s0) + d[0] * off - hz * v * 2;
      add(x, z, hx, hz, v); if (R() < 0.3) { add(x - hz * 0.62, z + hx * 0.62, hx, hz, v); i++; }
    }
  });
  // people cutting across the middle of the box
  const corners = [[-26, 13], [-30, -12], [-14, -18], [14, -22], [27, -15], [27, 6], [19, 17], [2, 20], [-12, 17]].map(p => en(p[0], -(-p[1])));
  for (let i = 0; i < 230;) {
    const a = corners[Math.floor(R() * corners.length)], b = corners[Math.floor(R() * corners.length)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 22) continue;
    const u = R(), v = 0.9 + R() * 0.65, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; add(a[0] + (b[0] - a[0]) * u + (R() - 0.5) * 3 - d[0] * v * 2, a[1] + (b[1] - a[1]) * u + (R() - 0.5) * 3 - d[1] * v * 2, d[0], d[1], v); i++;
  }
  // pavements: strolling along, waiting, looking at phones
  const scatter = (count, x0, z0, x1, z1, still) => {
    for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
      const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (kerb(x, z) < 0.9 || solid(x, z) || solid(x + 1.2, z) || solid(x - 1.2, z) || solid(x, z + 1.2) || solid(x, z - 1.2)) continue;
      // face along the kerb
      const gx = kerb(x + 0.5, z) - kerb(x - 0.5, z), gz = kerb(x, z + 0.5) - kerb(x, z - 0.5), gl = Math.hypot(gx, gz) || 1, flip = R() < 0.5 ? 1 : -1;
      if (R() < still) { const a = R() * 6.28; add(x, z, Math.cos(a), Math.sin(a), 0); if (R() < 0.45) add(x + 0.6, z + 0.25, -Math.cos(a), -Math.sin(a), 0); }
      else add(x, z, -gz / gl * flip, gx / gl * flip, 0.7 + R() * 0.7);
      i++;
    }
  };
  scatter(520, -48, -42, 48, 36, 0.4); scatter(420, -90, -90, 80, 90, 0.3); scatter(260, -12, 12, 60, 48, 0.55);
  scatter(150, -150, -20, -40, 25, 0.2); scatter(220, -300, -100, -60, 100, 0.2); scatter(120, 0, 40, 45, 170, 0.2);
  // and some on the far parts of the roadway arms' crossings
  for (const r of ROADS.slice(0, 3)) { const a = r.pts[2], b = r.pts[1], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), s = [-d[1] / l, d[0] / l]; for (let i = 0; i < 40; i++) { const o = (R() - 0.5) * 2 * r.hw, dir = R() < 0.5 ? 1 : -1; add(a[0] + s[0] * o + (R() - 0.5) * 4 * -s[1], a[1] + s[1] * o + (R() - 0.5) * 4 * s[0], s[0] * dir, s[1] * dir, 1 + R() * 0.4); } }

  const inst = (base, list, attrs) => {
    const g = new THREE.InstancedBufferGeometry(); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); if (base.index) g.setIndex(base.index);
    for (const [name, size, get] of attrs) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(get)), size));
    g.instanceCount = list.length; return g;
  };
  const WG = [['aWay', 4, p => p.way], ['aGait', 4, p => p.gait]];
  const group = new THREE.Group(), mk = (g, m, order = 0) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = order; group.add(q); return q; };
  mk(inst(body(), people, [...WG, ['aTop', 3, p => p.top], ['aLow', 3, p => p.low]]), mat(U, BODY_VS, BODY_FS));
  const dome = new THREE.SphereGeometry(0.72, 16, 5, 0, Math.PI * 2, 0, 0.9); dome.translate(0, 1.55, 0); dome.computeVertexNormals();
  const stick = new THREE.CylinderGeometry(0.012, 0.012, 0.85, 4); stick.translate(0, 1.82, 0); const umbGeo = mergeGeometries([dome, stick]);
  const attrs = [...WG, ['aTop', 3, p => p.umbCol]];
  mk(inst(umbGeo, people.filter(p => p.umb && !p.umbClear), attrs), mat(U, UMB_VS, UMB_FS, {}, { uClear: { value: 0 } }));
  mk(inst(umbGeo, people.filter(p => p.umb && p.umbClear), attrs), mat(U, UMB_VS, UMB_FS, { transparent: true, depthWrite: false }, { uClear: { value: 1 } }), 3);
  const quad = new THREE.PlaneGeometry(1.35, 1.35); quad.rotateX(-Math.PI / 2);
  const shadows = mk(inst(quad, people, WG), mat(U, SHADOW_VS, 'varying vec2 vQ; void main(){ float r = length(vQ)/.62; float a = .62*exp(-r*r*5.) + .22*smoothstep(1.,.2,r); gl_FragColor = vec4(0.,0.,0.,a); }', { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 1);
  return { group, shadows, count: people.length };
}
