// The wet air: soft halos round lamps and screens, and fine rain that shows where light passes through it.
import * as THREE from 'three';
import { rng } from '../core/math.js';
import { mat } from './city-common.js';

// light is added, coverage is left alone: the city is laid over the climb zone by its alpha
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

export function air(U, height, lamps, screens, beacons) {
  const R = rng(77), group = new THREE.Group(), uH = { value: height };
  const pos = [], col = [], size = [];
  const halo = (p, c, s) => { pos.push(...p); col.push(...c); size.push(s); };
  for (const p of lamps) { if (Math.hypot(p[0], p[2]) > 240) continue; const c = R() < 0.6 ? [1, 0.74, 0.46] : [0.74, 0.84, 1]; halo(p, c.map(v => v * 0.75), 4.8); }
  const AV = [[0.03, 0.22, 0.26], [0.16, 0.07, 0.22], [0.34, 0.22, 0.2], [0.09, 0.05, 0.03], [0.2, 0.11, 0.1], [0.02, 0.07, 0.3]];
  for (const s of screens) for (const k of [-0.28, 0.28]) halo([s.x + s.nz * s.sw * k + s.nx * 1.5, s.sy + s.sh / 2, s.z - s.nx * s.sw * k + s.nz * 1.5], AV[s.id].map(v => v * 0.55), s.sw * 1.25);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
  const halos = new THREE.Points(g, mat(U, 'uniform float uH; attribute vec3 col; attribute float size; varying vec3 vP, vC; void main(){ vP = position; vC = col; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = min(projectionMatrix[1][1]*uH*.5*size/max(-mv.z, 1.), 900.); gl_Position = projectionMatrix*mv; }',
    'varying vec3 vC; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; gl_FragColor = vec4(vC*(exp(-r*5.)-.0067)*(.5 + .5*exp(-r*30.))*(1. - .72*smoothstep(55., 180., uCam.y)), 1.); }', ADD, { uH }));
  halos.frustumCulled = false; halos.renderOrder = 5; group.add(halos);

  // red warning lamps on the tall roofs, blinking slowly: they are what you notice first from above
  const bp = []; beacons.forEach(p => bp.push(...p));
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  const red = new THREE.Points(bg, mat(U, 'uniform float uH, uT; varying vec3 vP; varying float vK; void main(){ vP = position; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = clamp(projectionMatrix[1][1]*uH*.5*1.1/max(-mv.z, 1.), 3., 40.); vK = step(.45, fract(uT*.55 + fract(position.x*.137))); gl_Position = projectionMatrix*mv; }',
    'varying float vK; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; gl_FragColor = vec4(vec3(5.,.12,.05)*exp(-r*5.)*(.25 + .75*vK), 1.); }', ADD, { uH }));
  red.frustumCulled = false; red.renderOrder = 5; group.add(red);

  // rain: short falling strokes between the rooftop and the street
  const N = 9000, drop = new Float32Array(N * 6), end = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { const x = -55 + R() * 120, z = -55 + R() * 115, y = R() * 40; for (let k = 0; k < 2; k++) { drop.set([x, y, z], i * 6 + k * 3); end[i * 2 + k] = k; } }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(drop, 3)); rg.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const rain = new THREE.LineSegments(rg, mat(U, 'uniform float uT; attribute float end; varying vec3 vP; varying float vE; void main(){ vec3 p = position; p.y = mod(p.y - uT*9., 40.) + end*.55; p.x += end*.035; vP = p; vE = end; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    'varying float vE; void main(){ float near = smoothstep(9., 22., length(vP-uCam)); vec3 L = lightAt(vP.xz)*exp(-vP.y/22.) + vec3(.045,.05,.07); gl_FragColor = vec4(L*.2*near*(.35+.65*vE), 1.); }', ADD));
  rain.frustumCulled = false; rain.renderOrder = 6; group.add(rain);
  return { group };
}
