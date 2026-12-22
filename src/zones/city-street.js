// Street things: waiting cars and taxis (left-hand traffic), lamps, signals, rails, trees, drink machines, the railway bridge.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/math.js';
import { mat, en } from './city-common.js';
import { WALKS, ROADS, kerb, along, segDist } from './city-layout.js';

// part: 0 paint, 1 glass, 2 tyre, 3 head lamp, 4 tail lamp, 5 roof lamp, 6 plate, 7 lit window, 8 dark trim, 9 foliage, 10 red signal, 11 walk signal, 12 street lamp, 13 lit machine, 14 metal
const tag = (g, part) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.setAttribute('part', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(part), 1)); return g; };
const box = (w, h, d, x, y, z, part, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); g.translate(x, y, z); return tag(g, part); };
/** Side outline (z forward, y up) pushed out to the car's width, with rounded edges. */
function slab(outline, width, part, bevel = 0.09) {
  const s = new THREE.Shape(outline.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelOffset: -bevel * 0.8, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -(width - 2 * bevel) / 2); g.rotateY(-Math.PI / 2); return tag(toCreasedNormals(g, 0.9), part);   // rounded, not faceted
}
function car(kind) {
  const P = [], K = {
    taxi: { w: 1.7, body: [[-2.15, .34], [2.1, .34], [2.2, .6], [2.14, .92], [1.35, 1.04], [-2.12, 1.08], [-2.22, .7]], glass: [[-2.02, 1.02], [1.32, 1.0], [.82, 1.66], [-1.82, 1.70]], roof: [[-1.86, 1.66], [.86, 1.62], [.66, 1.76], [-1.7, 1.80]], axle: 1.4, l: 4.4 },
    sedan: { w: 1.76, body: [[-2.3, .32], [2.25, .32], [2.35, .55], [2.2, .78], [1.0, .95], [-1.7, .98], [-2.32, .9]], glass: [[-1.55, .93], [1.02, .92], [.25, 1.38], [-.92, 1.4]], roof: [[-.98, 1.37], [.32, 1.35], [.1, 1.47], [-.8, 1.48]], axle: 1.45, l: 4.65 },
    van: { w: 1.8, body: [[-2.3, .36], [2.25, .36], [2.38, .7], [2.2, 1.0], [1.55, 1.12], [-2.32, 1.14]], glass: [[-2.28, 1.1], [1.55, 1.08], [.95, 1.74], [-2.22, 1.78]], roof: [[-2.24, 1.74], [1.0, 1.7], [.75, 1.88], [-2.16, 1.92]], axle: 1.5, l: 4.7 },
  }[kind];
  if (kind === 'bus') {
    P.push(slab([[-5.2, .4], [5.2, .4], [5.3, .8], [5.28, 1.35], [-5.3, 1.35]], 2.45, 0, 0.14), slab([[-5.24, 1.3], [5.25, 1.3], [5.12, 2.65], [-5.2, 2.65]], 2.4, 7, 0.1), slab([[-5.3, 2.6], [5.2, 2.6], [4.95, 3.05], [-5.15, 3.05]], 2.45, 0, 0.14));
    for (let z = -5; z <= 5; z += 1.25) P.push(box(2.46, 1.4, 0.09, 0, 1.98, z, 8));
    for (const x of [-0.85, 0.85]) P.push(box(0.32, 0.18, 0.06, x, 0.8, 5.33, 3), box(0.16, 0.4, 0.06, x, 1.0, -5.33, 4));
    P.push(box(1.4, 0.24, 0.05, 0, 2.86, 5.1, 5), box(2.1, 0.3, 0.05, 0, 0.55, 5.33, 8));
    for (const x of [-1.12, 1.12]) for (const z of [-3, 3.3]) { const g = new THREE.CylinderGeometry(0.52, 0.52, 0.3, 14); g.rotateZ(Math.PI / 2); g.translate(x, 0.52, z); P.push(tag(g, 2)); }
    return { g: mergeGeometries(P), l: 10.8 };
  }
  P.push(slab(K.body, K.w, 0, 0.16), slab(K.glass, K.w - 0.2, 1, 0.08), slab(K.roof, K.w - 0.24, 0, 0.1));
  const z0 = K.glass[0][0], z1 = K.glass[1][0]; for (const z of [(z0 + z1) / 2 - 0.35]) P.push(box(K.w - 0.17, 0.62, 0.1, 0, (K.glass[1][1] + K.roof[0][1]) / 2, z, 8));
  for (const x of [-K.w / 2 + 0.01, K.w / 2 - 0.01]) for (const z of [-K.axle, K.axle]) { const g = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14); g.rotateZ(Math.PI / 2); g.translate(x * 0.93, 0.34, z); P.push(tag(g, 2)); const h = new THREE.CylinderGeometry(0.2, 0.2, 0.26, 10); h.rotateZ(Math.PI / 2); h.translate(x * 0.93, 0.34, z); P.push(tag(h, 14)); }
  const nose = Math.max(...K.body.map(p => p[0])), tail = Math.min(...K.body.map(p => p[0]));
  for (const x of [-K.w / 2 + 0.3, K.w / 2 - 0.3]) P.push(box(0.36, 0.14, 0.12, x, 0.68, nose + 0.01, 3), box(0.3, 0.2, 0.12, x, 0.82, tail - 0.01, 4));
  P.push(box(0.5, 0.2, 0.04, 0, 0.52, nose + 0.05, 6), box(0.5, 0.2, 0.04, 0, 0.62, tail - 0.05, 6), box(K.w + 0.02, 0.2, 0.16, 0, 0.42, nose - 0.05, 8), box(K.w + 0.02, 0.2, 0.16, 0, 0.42, tail + 0.05, 8), ...[-K.axle, K.axle].map(z => box(K.w + 0.03, 0.34, 0.86, 0, 0.5, z, 8)), box(K.w + 0.015, 0.035, nose - tail - 0.3, 0, 0.92, (nose + tail) / 2, 14));
  for (const x of [-K.w / 2 - 0.06, K.w / 2 + 0.06]) P.push(box(0.18, 0.1, 0.2, x, K.glass[1][1] + 0.08, z1 - 0.1, 0));
  if (kind === 'taxi') P.push(box(0.46, 0.2, 0.24, 0, K.roof[3][1] + 0.12, -0.35, 5));
  return { g: mergeGeometries(P), l: K.l };
}

const VS = /* glsl */`
uniform float uT; attribute float part; attribute vec3 tint; attribute vec4 aMove; varying vec3 vP, vN, vCol, vO; varying float vPart;
void main(){ vec4 w = instanceMatrix*vec4(position,1.); w.xz += aMove.xy*uT; vP = w.xyz; vO = position; vN = normalize(mat3(instanceMatrix)*normal); vCol = tint; vPart = part; gl_Position = projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;
const FS = /* glsl */`
varying vec3 vN, vCol, vO; varying float vPart;
void main(){
  vec3 n = normalize(vN); vec3 V = normalize(uCam - vP); if (dot(n,V)<0.) n = -n;
  int p = int(vPart+.5);
  vec3 L = streetLight(vP, n); vec3 refl = reflect(-V, n); float fr = .04 + .96*pow(1.-clamp(dot(n,V),0.,1.), 5.);
  vec3 env = refl.y > 0. ? min(envAt(refl, 5.), vec3(1.))*.45 + lightAt(vP.xz + refl.xz*5.)*.12*(1. - smoothstep(.0,.8,refl.y)) : lightAt(vP.xz + refl.xz*4.)*.12;
  vec3 c;
  if (p==0) { c = vCol*(L*.09 + skyAmb(n)*1.1)*(.45+.55*smoothstep(.3,1.05,vO.y)) + env*(fr*.8+.05) + pow(max(dot(refl, normalize(vec3(.3,1.,.2))), 0.), 40.)*.5; float d = step(.93, h21(floor(vP.xz*23.) + floor(vP.y*23.))); c += d*L*.035*step(.6,n.y); }
  else if (p==1) c = vec3(.006,.008,.012) + L*.006 + min(env, vec3(1.4))*(fr*.8+.11);
  else if (p==2) c = vec3(.012)*(L+.6) + env*fr*.05;
  else if (p==3) c = vec3(17.,15.5,12.5)*(.25 + .75*max(dot(n,V),0.));
  else if (p==4) c = vec3(5.,.12,.05);
  else if (p==5) c = vec3(3.2,2.3,.9);
  else if (p==6) c = vec3(.5,.52,.5)*(L+.25);
  else if (p==7) { float seat = step(vO.y, 1.75 + .12*step(.5,fract(vO.z*1.3))); float head = step(length(vec2(fract(vO.z*.9)-.5, (vO.y-1.85)*1.3)), .2)*step(.45, h11(floor(vO.z*.9)+vCol.x*9.)); c = mix(vec3(.75,.82,.72), vec3(.1,.09,.09), max(seat*.75, head)) + env*fr; }
  else if (p==8) c = vec3(.012,.013,.015)*(L+.8) + env*fr*.3;
  else if (p==9) { c = vec3(.030,.062,.022)*(.4+1.3*h21(floor(vO.xy*9.)+floor(vO.z*9.)))*(L*1.6*exp(-max(vP.y-4.,0.)*.1) + skyAmb(n)*2.5) + vec3(.008,.012,.012)*max(n.y,0.); }
  else if (p==10) c = vec3(9.,.25,.12);
  else if (p==11) c = vec3(.15,3.6,2.6);
  else if (p==12) c = vec3(26.,23.,18.)*(.4+.6*max(-n.y,0.)) + 1.;
  else if (p==13) { float row = step(.25, fract(vO.y*3.2))*step(.2, fract(vO.x*9.))*step(.75,vO.y)*step(vO.y,1.7); c = vec3(1.3,1.35,1.4)*(.55+.45*step(vO.y,1.75)); c = mix(c, h23(floor(vec2(vO.x*9., vO.y*3.2)))*1.2, row); c = mix(vCol*(L+.4), c, step(.5,n.z*0.+1.)*step(abs(vO.x),.5)*step(.0,vO.z-.3)); }
  else c = vCol*(L*.7 + skyAmb(n)*2.) + env*(fr*.5+.06);
  gl_FragColor = vec4(haze(c, vP), 1.);
}`;

export function street(U, grid) {
  const R = rng(61), group = new THREE.Group(), splats = [], d = new THREE.Object3D();
  const material = mat(U, VS, FS);
  const place = (geo, list) => {
    if (!list.length) return;
    const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(i => new THREE.Color(i.c ?? '#303238').toArray())), 3));
    g.setAttribute('aMove', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(i => [...(i.v ?? [0, 0]), 0, 0])), 4));
    const m = new THREE.InstancedMesh(g, material, list.length); m.frustumCulled = false;
    list.forEach((i, k) => { d.position.set(i.x, i.y ?? 0, i.z); d.rotation.set(0, i.a ?? 0, 0); d.scale.set(...(i.s ?? [1, 1, 1])); d.updateMatrix(); m.setMatrixAt(k, d.matrix); });
    group.add(m);
  };
  const solid = (x, z) => grid[Math.floor(z + 512) * 1024 + Math.floor(x + 512)] > 0.5;
  const onWalk = (x, z, pad) => WALKS.some(w => segDist(x, z, w.a, w.b) < w.w / 2 + pad);
  const yaw = h => Math.atan2(h[0], h[1]);                        // turns local +z to heading h

  // ---- vehicles
  const kinds = ['taxi', 'sedan', 'van', 'bus'], geo = Object.fromEntries(kinds.map(k => [k, car(k)])), cars = Object.fromEntries(kinds.map(k => [k, []]));
  const PAINT = { taxi: ['#e8a313', '#101114', '#1f5c3a', '#e9e7e0', '#101114'], sedan: ['#c9ccd2', '#0d0e11', '#f1f1ee', '#3b4048', '#6e1417', '#14284a'], van: ['#eceae4', '#15171b', '#8b919a', '#f4f4f2'], bus: ['#d9dcd2', '#2a6a4c'] };
  const put = (kind, x, z, h, v) => { cars[kind].push({ x, z, a: yaw(h), c: PAINT[kind][Math.floor(R() * PAINT[kind].length)], v }); const l = geo[kind].l / 2;
    for (const [dist, p, r] of [[2.2, 0.75, 1.9], [5.2, 0.42, 3.2]]) splats.push([x + h[0] * (l + dist), z + h[1] * (l + dist), [p, p * 0.94, p * 0.8], r]);
    splats.push([x - h[0] * (l + 1.2), z - h[1] * (l + 1.2), [0.35, 0.008, 0.004], 1.6]); };
  ROADS.slice(0, 4).forEach(r => {
    for (const lane of [0.27, 0.74]) {
      let s = 7.4 + R() * 1.2;
      while (s < 330) {
        const u = R(), kind = lane > 0.5 && u < 0.07 ? 'bus' : u < 0.5 ? 'taxi' : u < 0.77 ? 'sedan' : 'van', l = geo[kind].l;
        const q = along(r, s + l / 2), left = [-q.d[1], q.d[0]], x = q.p[0] + left[0] * r.hw * lane, z = q.p[1] + left[1] * r.hw * lane;
        if (!solid(x, z) && !onWalk(x, z, l / 2)) put(kind, x, z, [-q.d[0], -q.d[1]]);
        s += l + 1.1 + R() * 1.4 + (R() < 0.12 ? 9 : 0) + Math.max(0, s - 50) * 0.05;
      }
      // the other side: traffic that got away before the lights changed
      for (let s2 = 48 + R() * 20; s2 < 340; s2 += 22 + R() * 30) { const q = along(r, s2), left = [-q.d[1], q.d[0]], x = q.p[0] - left[0] * r.hw * lane, z = q.p[1] - left[1] * r.hw * lane, v = 7 + R() * 3; if (!solid(x, z) && !onWalk(x, z, 9)) put(R() < 0.5 ? 'taxi' : 'sedan', x, z, q.d, [q.d[0] * v, q.d[1] * v]); }
    }
  });
  for (const k of kinds) place(geo[k].g, cars[k]);

  // ---- street lamps along both kerbs
  const pole = new THREE.CylinderGeometry(0.09, 0.14, 8.2, 8); pole.translate(0, 4.1, 0);
  const lampGeo = mergeGeometries([tag(pole, 8), box(0.09, 0.09, 1.7, 0, 8.15, 0.8, 8), box(0.34, 0.16, 0.7, 0, 8.14, 1.75, 8), box(0.26, 0.07, 0.56, 0, 8.03, 1.75, 12)]), lamps = [];
  ROADS.forEach(r => { for (let s = 8; s < 340; s += r.hw > 5 ? 23 : 17) for (const side of [-1, 1]) {
    if (r.hw <= 5 && side < 0) continue;
    const q = along(r, s + side * 4), n = [-q.d[1] * side, q.d[0] * side], x = q.p[0] + n[0] * (r.hw + 0.7), z = q.p[1] + n[1] * (r.hw + 0.7);
    if (solid(x, z) || kerb(x, z) < 0.3 || onWalk(x, z, 1.5)) continue;
    lamps.push({ x, z, a: yaw([-n[0], -n[1]]), c: '#2a2d33' }); const c = R() < 0.6 ? [0.95, 0.72, 0.46] : [0.72, 0.8, 0.92]; splats.push([x - n[0] * 1.8, z - n[1] * 1.8, c, 6.5]);
  } });
  place(lampGeo, lamps);

  // ---- traffic signals: red to the waiting cars, green walking lights to the crowd
  const sp = new THREE.CylinderGeometry(0.11, 0.14, 5.7, 8); sp.translate(0, 2.85, 0);
  const lens = (x, part) => { const g = new THREE.SphereGeometry(0.15, 10, 8); g.scale(1, 1, 0.45); g.translate(x, 5.45, 0.14); return tag(g, part); };
  const sigGeo = (reach) => mergeGeometries([tag(sp.clone(), 14), box(reach, 0.09, 0.09, reach / 2, 5.5, 0, 14), box(1.2, 0.42, 0.22, reach, 5.45, 0, 8), lens(reach - 0.38, 8), lens(reach, 8), lens(reach + 0.38, 10), box(0.3, 0.55, 0.2, 0, 3.0, 0.14, 8), box(0.22, 0.2, 0.05, 0, 2.9, 0.26, 11)]);
  const sigs = [];
  ROADS.slice(0, 4).forEach(r => { const q = along(r, 5.2), left = [-q.d[1], q.d[0]]; sigs.push({ x: q.p[0] + left[0] * (r.hw + 0.8), z: q.p[1] + left[1] * (r.hw + 0.8), a: yaw(q.d), c: '#6a6e76' }); splats.push([q.p[0] + left[0] * r.hw * 0.5, q.p[1] + left[1] * r.hw * 0.5, [0.14, 0.006, 0.003], 2.5]); });
  place(sigGeo(4.2), sigs.filter(s => !solid(s.x, s.z)));
  const pp = new THREE.CylinderGeometry(0.07, 0.08, 3.1, 6); pp.translate(0, 1.55, 0);
  const pedGeo = mergeGeometries([tag(pp, 14), box(0.34, 0.66, 0.2, 0, 2.95, 0, 8), box(0.24, 0.24, 0.03, 0, 2.82, 0.12, 11), box(0.24, 0.24, 0.03, 0, 3.1, 0.12, 8)]), peds = [];
  WALKS.slice(0, 5).forEach(w => { const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = Math.hypot(dx, dz), u = [dx / l, dz / l];
    for (const [p, s] of [[w.a, -1], [w.b, 1]]) { const x = p[0] + u[0] * s * 1.2 - u[1] * s * (w.w / 2 + 0.3), z = p[1] + u[1] * s * 1.2 + u[0] * s * (w.w / 2 + 0.3); if (!solid(x, z)) peds.push({ x, z, a: yaw([-u[0] * s, -u[1] * s]), c: '#8a8e96' }); splats.push([x - u[0] * s, z - u[1] * s, [0.01, 0.16, 0.11], 1.8]); } });
  place(pedGeo, peds);

  // ---- guard rails on the kerbs
  const rail = mergeGeometries([box(0.07, 0.07, 2.0, 0, 0.82, 0, 14), box(0.05, 0.05, 2.0, 0, 0.45, 0, 14), box(0.09, 0.86, 0.09, 0, 0.43, -0.96, 14), ...[-0.55, -0.15, 0.25, 0.65].map(z => box(0.035, 0.4, 0.035, 0, 0.63, z, 14))]), rails = [];
  ROADS.forEach(r => { for (let s = 4; s < 170; s += 2.15) for (const side of [-1, 1]) { const q = along(r, s), n = [-q.d[1] * side, q.d[0] * side], x = q.p[0] + n[0] * (r.hw + 0.35), z = q.p[1] + n[1] * (r.hw + 0.35);
    if (solid(x, z) || kerb(x, z) < 0.15 || onWalk(x, z, 2.2) || (r.hw <= 5)) continue; rails.push({ x, z, a: yaw(q.d), c: '#b9bec6' }); } });
  place(rail, rails);

  // ---- trees: a trunk and a cloud of small leaf clumps
  const leafR = rng(8), clumps = [tag(new THREE.CylinderGeometry(0.09, 0.17, 3.4, 7).translate(0, 1.7, 0), 8)];
  // some thirty twig clusters of small flat leaves, with gaps of dark between them
  for (let c = 0; c < 34; c++) { let x, y, z; do { x = leafR() * 2 - 1; y = leafR() * 2 - 1; z = leafR() * 2 - 1; } while (x * x + y * y + z * z > 1);
    for (let i = 0; i < 46; i++) { const g = new THREE.CircleGeometry(0.085 + leafR() * 0.065, 6); g.scale(1, 0.42, 1); g.rotateX(leafR() * 3.14 - 1.57); g.rotateY(leafR() * 6.28); g.rotateZ(leafR() * 2 - 1);
      g.translate(x * 1.75 + (leafR() - 0.5) * 0.85, 4.35 + y * 1.3 + (leafR() - 0.5) * 0.55, z * 1.75 + (leafR() - 0.5) * 0.85); clumps.push(tag(g, 9)); }
    const br = new THREE.CylinderGeometry(0.02, 0.05, 1, 4), v = new THREE.Vector3(x * 1.75, 1.35 + y * 1.3, z * 1.75), l = v.length(); br.translate(0, 0.5, 0); br.scale(1, l, 1); br.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); br.translate(0, 3, 0); clumps.push(tag(br, 8)); }
  const trees = [], spot = (x, z, k = 1) => { if (!solid(x, z) && kerb(x, z) > 1.2 && !onWalk(x, z, 2)) { trees.push({ x, z, a: leafR() * 6, s: [k, k * (0.85 + leafR() * 0.35), k] }); splats.push([x + 0.6, z + 0.6, [0.2, 0.17, 0.09], 2]); } };
  for (const [e, n] of [[10, -31], [16, -35], [24, -34], [31, -29], [36, -38], [20, -44], [-27, -30], [40, -24], [34, 13], [44, 15], [56, 14], [-44, 18], [-54, 17], [-64, 16]]) spot(...en(e, n), 1.05);
  ROADS.slice(1, 4).forEach(r => { for (let s = 22; s < 150; s += 11) for (const side of [-1, 1]) { const q = along(r, s), n = [-q.d[1] * side, q.d[0] * side]; spot(q.p[0] + n[0] * (r.hw + 2.2), q.p[1] + n[1] * (r.hw + 2.2), 0.8); } });
  place(mergeGeometries(clumps), trees);

  // ---- drink machines against walls
  const machines = [];
  for (let i = 0; i < 4000 && machines.length < 70; i++) { const x = (R() - 0.5) * 180, z = (R() - 0.5) * 180; if (solid(x, z) || kerb(x, z) < 1) continue;
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => solid(x + a * 1.2, z + b * 1.2)); if (!n) continue;
    machines.push({ x, z, a: yaw([-n[0], -n[1]]), c: R() < 0.5 ? '#c8c8c8' : '#a01820' }); splats.push([x - n[0] * 1.2, z - n[1] * 1.2, [0.4, 0.45, 0.55], 1.6]); }
  place(box(0.95, 1.85, 0.7, 0, 0.93, 0, 13), machines);

  // ---- the railway bridge east of the crossing, with a waiting train
  const line = [[96, -140], [80, -70], [72, -10], [70, 40], [73, 110], [80, 200]].map(p => en(...p)), deck = [], piers = [], trains = [];
  for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    deck.push({ x: mid[0], z: mid[1], y: 6.6, a: yaw(u), s: [15, 1.2, l + 0.5], c: '#4a4a4c' }); for (const side of [-1, 1]) deck.push({ x: mid[0] + u[1] * 7.4 * side, z: mid[1] - u[0] * 7.4 * side, y: 7.8, a: yaw(u), s: [0.3, 1.3, l], c: '#777a7e' });
    for (let s = 6; s < l; s += 14) for (const side of [-1, 1]) piers.push({ x: a[0] + u[0] * s + u[1] * 5 * side, z: a[1] + u[1] * s - u[0] * 5 * side, y: 3, a: yaw(u), s: [1.1, 6.2, 1.1], c: '#55555a' });
    if (i === 3 || i === 2) for (let s = 10; s < l; s += 20) trains.push({ x: a[0] + u[0] * s - u[1] * 3.4, z: a[1] + u[1] * s + u[0] * 3.4, y: 7.3, a: yaw(u), c: '#b8bec4' }); }
  place(box(1, 1, 1, 0, 0, 0, 14), [...deck, ...piers]);
  place(mergeGeometries([slab([[-9.6, .2], [9.6, .2], [9.6, 1.1], [-9.6, 1.1]], 2.9, 14, 0.1), slab([[-9.55, 1.05], [9.55, 1.05], [9.55, 2.4], [-9.55, 2.4]], 2.86, 7, 0.05), slab([[-9.6, 2.35], [9.6, 2.35], [9.3, 3.1], [-9.3, 3.1]], 2.9, 14, 0.2), ...[-9, -5.4, -1.8, 1.8, 5.4, 9].map(z => box(2.94, 1.4, 0.5, 0, 1.75, z, 14)), box(2.93, .22, 19, 0, .95, 0, 9)]), trains);

  return { group, splats, lampHeads: lamps.map(l => [l.x + Math.sin(l.a) * 1.75, 8.0, l.z + Math.cos(l.a) * 1.75]) };
}
