// The crowd: small people in winter clothes, four builds, walking with bending legs and arms, most under umbrellas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/math.js';
import { mat, en, hash } from './city-common.js';
import { WALKS, ROADS, kerb } from './city-layout.js';

// part (colour): 0 skin, 1 coat, 2 trousers or skirt, 3 shoes, 4 hair, 5 bag, 6 backpack, 7 tights.
// limb (motion): 0 trunk, 1/3 thighs, 2/4 shins, 5/6 upper arms, 7/8 forearms, 9 coat tails.
// builds: 0 short padded jacket, 1 long coat, 2 skirt and long hair, 3 hood and backpack
function body(build) {
  const parts = [], add = (g, part, limb) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('rig', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [part, limb]).flat(), 2)); parts.push(g); };
  const lathe = (pts, sx, sz, part, limb = 0) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 10); g.scale(sx, 1, sz); add(g, part, limb); };
  if (build === 0) lathe([[0.001, 0.80], [0.18, 0.81], [0.205, 0.92], [0.20, 1.12], [0.215, 1.30], [0.195, 1.42], [0.11, 1.50], [0.07, 1.54]], 1.08, 0.74, 1);
  if (build === 1) { lathe([[0.17, 1.00], [0.195, 1.28], [0.19, 1.41], [0.11, 1.49], [0.075, 1.55]], 1.08, 0.72, 1); lathe([[0.001, 0.50], [0.225, 0.47], [0.205, 0.75], [0.17, 1.01]], 1.05, 0.82, 1, 9); }
  if (build === 2) { lathe([[0.15, 0.96], [0.165, 1.12], [0.18, 1.30], [0.168, 1.40], [0.09, 1.48], [0.06, 1.52]], 1.06, 0.70, 1); lathe([[0.001, 0.56], [0.235, 0.55], [0.20, 0.76], [0.15, 0.98]], 1, 0.88, 2, 9); }
  if (build === 3) { lathe([[0.001, 0.78], [0.19, 0.79], [0.20, 0.92], [0.195, 1.12], [0.21, 1.30], [0.19, 1.42], [0.12, 1.50], [0.10, 1.56]], 1.06, 0.76, 1); const h = new THREE.SphereGeometry(0.138, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.78); h.scale(0.94, 1.08, 1.05); h.rotateX(-0.75); h.translate(0, 1.64, -0.018); add(h, 1, 0);
    const pack = new THREE.CapsuleGeometry(0.13, 0.17, 3, 8); pack.scale(1.05, 1.05, 0.62); pack.translate(0, 1.19, -0.215); add(pack, 6, 0); }
  const head = new THREE.SphereGeometry(0.098, 10, 8); head.scale(0.92, 1.14, 1); head.translate(0, 1.625, 0.012); add(head, 0, 0);
  if (build !== 3) { const hair = new THREE.SphereGeometry(0.112, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.64); hair.scale(0.98, 1.1, 1.06); hair.rotateX(-0.5); hair.translate(0, 1.64, -0.008); add(hair, 4, 0); }
  if (build === 2) { const l = new THREE.CapsuleGeometry(0.088, 0.17, 3, 8); l.scale(1.12, 1, 0.6); l.translate(0, 1.50, -0.062); add(l, 4, 0); }
  const thin = build === 2 ? 0.8 : 1;
  for (const [sx, thigh, arm] of [[-1, 1, 5], [1, 3, 6]]) {
    const a = new THREE.CylinderGeometry(0.092 * thin, 0.066 * thin, 0.46, 7); a.translate(sx * 0.086, 0.70, 0); add(a, build === 2 ? 7 : 2, thigh);
    const b = new THREE.CylinderGeometry(0.068 * thin, 0.052 * thin, 0.44, 7); b.translate(sx * 0.086, 0.285, 0); add(b, build === 2 ? 7 : 2, thigh + 1);
    const f = new THREE.CapsuleGeometry(0.045, 0.15, 2, 6); f.rotateX(Math.PI / 2); f.translate(sx * 0.088, 0.045, 0.045); add(f, 3, thigh + 1);
    const w = build === 0 || build === 3 ? 1.18 : 1, u = new THREE.CylinderGeometry(0.066 * w, 0.054 * w, 0.32, 7); u.rotateZ(sx * 0.10); u.translate(sx * 0.232, 1.27, 0); add(u, 1, arm);
    const v = new THREE.CylinderGeometry(0.053 * w, 0.042 * w, 0.28, 7); v.rotateZ(sx * 0.03); v.translate(sx * 0.252, 0.99, 0); add(v, 1, arm + 2);
    const h = new THREE.SphereGeometry(0.036, 6, 4); h.translate(sx * 0.254, 0.83, 0); add(h, 0, arm + 2);
  }
  const bag = new THREE.BoxGeometry(0.11, 0.24, 0.27); bag.translate(-0.30, 0.74, 0); add(bag, 5, 7);
  return mergeGeometries(parts);
}

// aWay: start x,z, heading x,z. aGait: speed, phase, height, bits (1 umbrella, 4 bag, 8 looking at a phone).
const MOVE = /* glsl */`
attribute vec4 aWay; attribute vec4 aGait;
uniform float uT; varying vec3 vP, vN;
void turn(inout vec3 q, inout vec3 m, float a, float y0){ float c = cos(a), s = sin(a); vec2 d = q.zy - vec2(0., y0); q.z = d.x*c - d.y*s; q.y = y0 + d.y*c + d.x*s; m.zy = vec2(m.z*c - m.y*s, m.y*c + m.z*s); }
void walkTo(vec3 p, vec3 n, float limb){
  float spd = aGait.x, ph = spd*uT*4.3/aGait.z + aGait.y; float go = step(.05, spd);
  vec3 q = p, m = n;
  float v1 = fract(aGait.y*7.13), v2 = fract(aGait.y*13.7), umb = mod(aGait.w, 2.), phone = step(8., mod(aGait.w, 16.));
  float stride = (.40 + .22*v1)*(.55 + .45*spd/1.3);
  if (limb > .5 && limb < 4.5) { float a = ph + (limb < 2.5 ? 0. : 3.14159);
    if (limb==2. || limb==4.) turn(q, m, -(.08 + .80*max(0.,cos(a)))*go, .50);
    turn(q, m, (sin(a)*stride + .02)*go + (1.-go)*(limb < 2.5 ? .05 : -.04), .92);
  } else if (limb > 4.5 && limb < 8.5) { bool right = limb==6. || limb==8.; float swing = .55*sin(ph + (right ? 0. : 3.14159))*(.35 + .9*v2)*go;
    float bend = .30 + .35*v2, lift = swing;
    if (right && umb > .5) { lift = .42 + .05*sin(ph); bend = 1.75; } else if ((right || v1 > .6) && phone > .5) { lift = .50; bend = 1.75; }
    if (limb > 6.5) turn(q, m, bend, 1.125);
    turn(q, m, lift, 1.41); if (right && umb > .5) q.x -= .09*smoothstep(1.35,1.05,p.y);
  } else if (limb > 8.5) { float k = smoothstep(1.02, .5, q.y); q.z += k*(.05*sin(ph*2.) - .03)*go; q.z *= 1. + k*.30*go*stride*abs(sin(ph)); }
  q.y += (abs(cos(ph))*.030 - .018)*go;
  float lean = smoothstep(.85, 1.55, q.y);
  q.z += lean*(go*(.02 + .07*v2) + phone*.05);
  q.x += lean*(v1 - .5)*.05 + q.x*(v2 - .5)*.20;
  q *= aGait.z;
  vec2 f = aWay.zw; if (go < .5) { float sw = .10*sin(uT*.6 + aGait.y*3.); f = vec2(f.x*cos(sw) - f.y*sin(sw), f.x*sin(sw) + f.y*cos(sw)); }
  vec2 at = aWay.xy + aWay.zw*spd*uT;
  vP = vec3(at.x + f.y*q.x + f.x*q.z, q.y, at.y - f.x*q.x + f.y*q.z);
  vN = normalize(vec3(f.y*m.x + f.x*m.z, m.y, -f.x*m.x + f.y*m.z));
  gl_Position = projectionMatrix*modelViewMatrix*vec4(vP,1.);
}`;

const BODY_VS = MOVE + /* glsl */`
float h11(float p){ p = fract(p*.1031); p *= p+33.33; return fract(p*(p+p)); }
attribute vec2 rig; attribute vec3 aTop, aLow; varying vec3 vCol; varying float vPart, vUmb;
void main(){
  float kind = aGait.w; vec3 p = position; vUmb = mod(kind, 2.);
  if (rig.x == 5. && mod(floor(kind/4.), 2.) < 1.) p = vec3(-.25,.9,0.);
  float v = h11(aGait.y*31.7), w = h11(aGait.y*57.1);
  vCol = rig.x<.5 ? mix(vec3(.42,.26,.18), vec3(.58,.40,.30), v) : rig.x<1.5 ? aTop : rig.x<2.5 ? aLow : rig.x<3.5 ? vec3(.018) + .30*step(.90,v) : rig.x<4.5 ? mix(vec3(.010,.008,.007), vec3(.07,.04,.022), step(.78,v)) : rig.x<5.5 ? mix(vec3(.018), vec3(.17,.10,.055), step(.6,w)) : rig.x<6.5 ? mix(vec3(.016,.017,.020), vec3(.05,.055,.07), w) : mix(vec3(.014), vec3(.40,.26,.19), step(.72,w));
  vPart = rig.x; walkTo(p, normal, rig.y);
}`;
const BODY_FS = /* glsl */`
varying vec3 vN; varying vec3 vCol; varying float vPart, vUmb;
void main(){
  vec3 n = normalize(vN); vec3 V = normalize(uCam - vP);
  vec3 L = light(vP, n); vec3 back = glowAt(vP - V*5.);
  float ao = .50 + .50*smoothstep(0., 1.2, vP.y); ao *= 1. - vUmb*.50*smoothstep(.0,.9,n.y)*smoothstep(.9,1.4,vP.y);
  vec3 c = vCol*L*ao;
  float rim = pow(1. - clamp(dot(n,V), 0., 1.), 3.);
  c += rim*back*(vPart>.5 && vPart<1.5 ? .07 : .03); gl_FragColor = vec4(c, 1.);
}`;

const UMB_VS = MOVE + /* glsl */`
attribute vec3 aTop; attribute float rib; varying vec3 vCol; varying vec3 vQ;
void main(){ vCol = aTop; vec3 p = position, m = normal; vQ = vec3(length(p.xz)/.60, rib, step(p.y, 1.7)); float v = fract(aGait.y*5.31), w = fract(aGait.y*9.7);
  p.xz *= .92 + .16*v; turn(p, m, -(.03 + .20*w), 1.35); p += vec3(.13, .02, .13); float go = step(.05, aGait.x); walkTo(p, m, 0.); }`;
const UMB_FS = /* glsl */`
uniform float uClear; varying vec3 vN, vCol, vQ;
void main(){
  vec3 n = normalize(vN); vec3 V = normalize(uCam - vP); bool under = dot(n,V) < 0.; if (under) n = -n;
  float fw = fwidth(vQ.y) + 1e-4, ribs = 1. - smoothstep(.03, .03 + fw*1.5, .5 - abs(vQ.y - .5)); ribs *= .8*(1.-smoothstep(.15,.6,fw)); float r = vQ.x, hem = smoothstep(.93, .97, r);
  vec3 L = light(vP, n); float grey = dot(L, vec3(.3,.6,.1)); vec3 refl = reflect(-V, n);
  float fr = pow(1. - clamp(dot(n,V),0.,1.), 4.); vec3 sheen = glowAt(vP + refl*6.);
  // drops caught on the cloth
  float drop = step(.90, h21(floor(vP.xz*31.) + floor(vP.y*31.))) * smoothstep(.05,.02,fwidth(vP.x));
  if (uClear > .5) { vec3 film = mix(L, vec3(grey), .45); vec3 c = film*(.10 + .10*hem + .06*drop) + mix(sheen, vec3(dot(sheen,vec3(.33))), .5)*(.05 + .5*fr); float a = .13 + fr*.30 + ribs*.20 + hem*.22 + drop*.08; c += film*ribs*.10; gl_FragColor = vec4(c, a); return; }
  vec3 c = vCol*L*(under ? .30 : .75)*(1. - .25*ribs)*(1. - .2*hem) + sheen*(.012 + .10*fr) + drop*L*.02; if (vQ.z > .5) c = vec3(.05)*L; gl_FragColor = vec4(c, 1.);
}`;
/** Eight panels stretched between ribs, the hem curving in between them. */
function umbrella() {
  const p = [], rib = [], ix = [], R = 0.60;
  for (let k = 0; k < 8; k++) { const b = p.length / 3; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 2; i++) { const a = (k + i / 2) * Math.PI / 4, t = j / 4, sag = i === 1 ? 1 : 0, r = R * Math.sin(t * 1.12) / Math.sin(1.12) * (1 - 0.055 * sag * t), y = 1.80 + 0.30 * (Math.cos(t * 1.12) - Math.cos(1.12)) / (1 - Math.cos(1.12)) - 0.012 * sag * t; p.push(Math.cos(a) * r, y, Math.sin(a) * r); rib.push(i / 2); }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const q = b + j * 3 + i; ix.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('rib', new THREE.Float32BufferAttribute(rib, 1)); g.setIndex(ix); g.computeVertexNormals();
  const s = new THREE.CylinderGeometry(0.011, 0.011, 1.0, 4).toNonIndexed(); s.deleteAttribute('uv'); s.translate(0, 1.62, 0); s.setAttribute('rib', new THREE.Float32BufferAttribute(new Array(s.attributes.position.count).fill(0.5), 1));
  return mergeGeometries([g.toNonIndexed(), s]);
}
const SHADOW_VS = /* glsl */`
uniform float uT; attribute vec4 aWay; attribute vec4 aGait; varying vec3 vP; varying vec2 vQ;
void main(){ vec2 at = aWay.xy + aWay.zw*aGait.x*uT; vQ = position.xz; vP = vec3(at.x + position.x, .012, at.y + position.z); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;

export function crowd(U, grid) {
  const R = rng(101), people = [], cells = new Map();
  const solid = (x, z) => grid[Math.floor(z + 512) * 1024 + Math.floor(x + 512)] > 0.5;
  // night-out clothes: mostly black, charcoal, navy, brown and grey; a few pale coats; one in ten a muted colour
  const DARK = ['#0d0e11', '#15171c', '#1a1c22', '#23252b', '#101626', '#1a2236', '#2b2723', '#241c17', '#33312f', '#1f241f', '#0f0f11', '#3a3b40'], MID = ['#57534d', '#6a665f', '#6d5a43', '#7d7468', '#4c5260', '#8a857b'], PALE = ['#c4bdb0', '#b5a78e', '#d2cfc8'], ACCENT = ['#6b1f24', '#2c4a3e', '#2d466e', '#8a4a2a', '#8f7a34', '#7d4a5a', '#a8362c'];
  const LOWS = ['#0e0f13', '#14151a', '#101218', '#1a2438', '#25324a', '#2f2c29', '#1b1b1e', '#5d564b'], UMB = ['#0b0c0f', '#0d0e11', '#0b0c0f', '#111a30', '#101114', '#1f2023', '#3a1216', '#24382f', '#6a6458', '#8c8a86'];
  const lin = h => new THREE.Color(h).toArray(), one = l => l[Math.floor(R() * l.length)];
  const coat = () => { const u = R(); return lin(one(u < 0.66 ? DARK : u < 0.86 ? MID : u < 0.93 ? PALE : ACCENT)); };
  // nobody stands inside somebody else at the moment the film opens
  const free = (x, z, gap) => { const i = Math.floor(x), k = Math.floor(z); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of cells.get((i + a) * 4096 + k + b) ?? []) if (Math.hypot(q[0] - x, q[1] - z) < Math.min(gap, q[2])) return false; return true; };
  const add = (x, z, dx, dz, speed, o = {}) => {
    const umb = R() < (o.umb ?? 0.62), gap = umb ? 0.95 : 0.6, mx = x + dx * speed * 2, mz = z + dz * speed * 2; if (!o.pair && !free(mx, mz, gap)) return false;
    const key = Math.floor(mx) * 4096 + Math.floor(mz); cells.set(key, [...(cells.get(key) ?? []), [mx, mz, gap]]);
    const u = R(), build = u < 0.34 ? 0 : u < 0.62 ? 1 : u < 0.84 ? 2 : 3, kind = (umb ? 1 : 0) + (R() < 0.42 ? 4 : 0) + (R() < (speed ? 0.10 : 0.5) ? 8 : 0), tall = build === 2 ? 0.86 + R() * 0.10 : 0.90 + R() * 0.16;
    people.push({ way: [x, z, dx, dz], gait: [speed, R() * 6.28, tall, kind], build, top: coat(), low: lin(one(LOWS)), umb, umbClear: R() < 0.66, umbCol: lin(one(UMB)) }); return true;
  };
  // walkers come in ones, twos and threes, side by side at one speed
  const party = (x, z, dx, dz, v) => { const n = R() < 0.56 ? 1 : R() < 0.75 ? 2 : 3; let c = 0; if (!add(x, z, dx, dz, v)) return 0; c++; for (let i = 1; i < n; i++) { const s = (0.78 + R() * 0.2) * i, b = (R() - 0.5) * 0.5; if (add(x - dz * s - dx * b, z + dx * s - dz * b, dx, dz, v, { umb: 0.45 })) c++; } return c; };
  const clump = (x, z) => { const v = (a, b) => { const i = Math.floor(a), k = Math.floor(b), f = a - i, g = b - k, h = (p, q) => hash(p * 1.37 + q * 7.91); return (h(i, k) * (1 - f) + h(i + 1, k) * f) * (1 - g) + (h(i, k + 1) * (1 - f) + h(i + 1, k + 1) * f) * g; }; return v(x / 4.6 + 31, z / 4.6 + 17) * 0.65 + v(x / 2.1 + 5, z / 2.1 + 9) * 0.35; };
  WALKS.forEach((w, k) => {
    const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = Math.hypot(dx, dz), d = [dx / l, dz / l], n = Math.round(l * w.w * (k === 5 ? 0.42 : 0.36));
    for (let i = 0, tries = 0; i < n && tries < n * 14; tries++) {
      const s = -5 + R() * (l + 10), off = (R() - 0.5) * (w.w + 1.4), dir = (R() < 0.5 + 0.32 * Math.sign(off) ? 1 : -1), px = w.a[0] + d[0] * s - d[1] * off, pz = w.a[1] + d[1] * s + d[0] * off; if (clump(px, pz) < 0.40 + R() * 0.16) continue;
      const v = 1.0 + R() * 0.5, wob = (R() - 0.5) * 0.12, hx = d[0] * dir - d[1] * wob, hz = d[1] * dir + d[0] * wob; i += party(px - hx * v * 2, pz - hz * v * 2, hx, hz, v);
    }
  });
  // people cutting across the middle of the box, fewer and faster
  const corners = [[-26, 13], [-30, -12], [-14, -18], [14, -22], [27, -15], [27, 6], [19, 17], [2, 20], [-12, 17]].map(p => en(p[0], -(-p[1])));
  for (let i = 0, tries = 0; i < 170 && tries < 4000; tries++) {
    const a = one(corners), b = one(corners), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 22) continue;
    const u = R(), v = 1.1 + R() * 0.55, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], px = a[0] + (b[0] - a[0]) * u + (R() - 0.5) * 3, pz = a[1] + (b[1] - a[1]) * u + (R() - 0.5) * 3; if (clump(px, pz) < 0.46) continue; i += party(px - d[0] * v * 2, pz - d[1] * v * 2, d[0], d[1], v);
  }
  // pavements: strolling along, waiting, looking at phones
  const scatter = (count, x0, z0, x1, z1, still) => {
    for (let i = 0, tries = 0; i < count && tries < count * 40; tries++) {
      const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (kerb(x, z) < 0.9 || solid(x, z) || solid(x + 1.2, z) || solid(x - 1.2, z) || solid(x, z + 1.2) || solid(x, z - 1.2) || clump(x, z) < 0.36 + R() * 0.2) continue;
      const gx = kerb(x + 0.5, z) - kerb(x - 0.5, z), gz = kerb(x, z + 0.5) - kerb(x, z - 0.5), gl = Math.hypot(gx, gz) || 1, flip = R() < 0.5 ? 1 : -1;
      if (R() < still) { const a = R() * 6.28; if (add(x, z, Math.cos(a), Math.sin(a), 0)) { i++; if (R() < 0.5) { const b = a + 0.6 * (R() - 0.5); if (add(x + Math.cos(a) * 0.95, z + Math.sin(a) * 0.95, -Math.cos(b), -Math.sin(b), 0, { umb: 0.3 })) i++; } } }
      else { const v = 0.8 + R() * 0.6; i += party(x + gz / gl * flip * v * 2, z - gx / gl * flip * v * 2, -gz / gl * flip, gx / gl * flip, v); }
    }
  };
  scatter(560, -48, -42, 48, 36, 0.4); scatter(420, -90, -90, 80, 90, 0.3); scatter(260, -12, 12, 60, 48, 0.55);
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
  const skin = mat(U, BODY_VS, BODY_FS); for (let b = 0; b < 4; b++) mk(inst(body(b), people.filter(p => p.build === b), [...WG, ['aTop', 3, p => p.top], ['aLow', 3, p => p.low]]), skin);
  const umbGeo = umbrella(), attrs = [...WG, ['aTop', 3, p => p.umbCol]];
  mk(inst(umbGeo, people.filter(p => p.umb && !p.umbClear), attrs), mat(U, UMB_VS, UMB_FS, {}, { uClear: { value: 0 } }));
  mk(inst(umbGeo, people.filter(p => p.umb && p.umbClear), attrs), mat(U, UMB_VS, UMB_FS, { transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, { uClear: { value: 1 } }), 3);
  const quad = new THREE.PlaneGeometry(1.35, 1.35); quad.rotateX(-Math.PI / 2);
  const shadows = mk(inst(quad, people, WG), mat(U, SHADOW_VS, 'varying vec2 vQ; void main(){ float r = length(vQ)/.62; float a = .62*exp(-r*r*5.) + .22*smoothstep(1.,.2,r); gl_FragColor = vec4(0.,0.,0.,a); }', { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 1);
  return { group, shadows, count: people.length, umbrellas: people.filter(p => p.umb).length, clear: people.filter(p => p.umb && p.umbClear).length };
}
