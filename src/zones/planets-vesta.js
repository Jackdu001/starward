// Vesta from NASA's shape model, refined here: more triangles, more craters, and real shadows from a hard Sun.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { rng } from '../core/math.js';
import { NOISE } from './earth-ray.js';

const UNIT = 100;                                   // metres per model unit

/** Splits every triangle in four, bulging new points along the smooth surface. */
function refine(pos, nor, uv, idx) {
  const P = Array.from(pos), N = Array.from(nor), U = Array.from(uv), out = new Uint32Array(idx.length * 4), mid = new Map(); let k = 0;
  const half = (a, b) => {
    const key = a < b ? a * 4e6 + b : b * 4e6 + a; let m = mid.get(key); if (m !== undefined) return m;
    m = P.length / 3; const p = [0, 1, 2].map(i => (P[a * 3 + i] + P[b * 3 + i]) / 2);
    const lift = [a, b].map(v => [0, 1, 2].reduce((s, i) => s + (P[v * 3 + i] - p[i]) * N[v * 3 + i], 0));
    const n = [0, 1, 2].map(i => N[a * 3 + i] + N[b * 3 + i]), l = Math.hypot(...n) || 1;
    for (let i = 0; i < 3; i++) { P.push(p[i] + (lift[0] * N[a * 3 + i] + lift[1] * N[b * 3 + i]) * 0.25); N.push(n[i] / l); }
    U.push((U[a * 2] + U[b * 2]) / 2, (U[a * 2 + 1] + U[b * 2 + 1]) / 2); mid.set(key, m); return m;
  };
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2], ab = half(a, b), bc = half(b, c), ca = half(c, a); for (const v of [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca]) out[k++] = v; }
  return [P, N, U, out];
}

/** Pits of many sizes, few large and many small, pushed into the surface. Lengths in model units (100 m). */
function dent(P, N) {
  const R = rng(1807), list = [], nv = P.length / 3;
  const add = (count, lo, hi) => { for (let i = 0; i < count; i++) { let x, y, z, l; do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; l = Math.hypot(x, y, z); } while (l > 1 || l < 0.2);
    // put the centre on a real vertex in that direction, found through a coarse direction table
    list.push({ dir: [x / l, y / l, z / l], r: lo * Math.pow(hi / lo, Math.pow(R(), 2.6)), age: 0.35 + 0.65 * R() }); } };
  add(260, 45, 330); add(2600, 14, 60);
  const G = 16, cells = new Map(), key = (i, j, k) => (i * 100 + j) * 100 + k, size = 6000 / G;
  for (let v = 0; v < nv; v++) { const k = key(Math.floor((P[v * 3] + 3000) / size), Math.floor((P[v * 3 + 1] + 3000) / size), Math.floor((P[v * 3 + 2] + 3000) / size)); (cells.get(k) ?? cells.set(k, []).get(k)).push(v); }
  const centres = []; for (const c of list) { let best = 0, bd = -2; for (let v = 0; v < nv; v += 37) { const d = (P[v * 3] * c.dir[0] + P[v * 3 + 1] * c.dir[1] + P[v * 3 + 2] * c.dir[2]) / Math.hypot(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); if (d > bd) { bd = d; best = v; } } centres.push([P[best * 3], P[best * 3 + 1], P[best * 3 + 2]]); }
  const move = new Float32Array(nv), pit = new Float32Array(nv);
  list.forEach((c, ci) => {
    const [x, y, z] = centres[ci], reach = c.r * 1.6, lo = [x, y, z].map(v => Math.floor((v - reach + 3000) / size)), hi = [x, y, z].map(v => Math.floor((v + reach + 3000) / size));
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) for (const v of cells.get(key(i, j, k)) ?? []) {
      const q = Math.hypot(P[v * 3] - x, P[v * 3 + 1] - y, P[v * 3 + 2] - z) / c.r; if (q > 1.6) continue;
      const bowl = q < 1 ? q * q - 1 : 0, rim = 0.38 * Math.exp(-(((q - 1) / 0.22) ** 2));
      move[v] += (bowl + rim) * c.r * 0.2 * c.age; pit[v] += rim * c.age * 0.35;
    }
  });
  for (let v = 0; v < nv; v++) for (let i = 0; i < 3; i++) P[v * 3 + i] += N[v * 3 + i] * move[v];
  return pit;
}

/** Normals shared by points that sit in the same place, so texture seams never show as creases. */
function normals(P, idx) {
  const nv = P.length / 3, rep = new Int32Array(nv), seen = new Map();
  for (let v = 0; v < nv; v++) { const k = `${Math.round(P[v * 3] * 4)},${Math.round(P[v * 3 + 1] * 4)},${Math.round(P[v * 3 + 2] * 4)}`; let r = seen.get(k); if (r === undefined) seen.set(k, r = v); rep[v] = r; }
  const N = new Float32Array(nv * 3);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (let k = 0; k < 3; k++) { const r = rep[idx[t + k]] * 3; N[r] += n[0]; N[r + 1] += n[1]; N[r + 2] += n[2]; }
  }
  const out = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) { const r = rep[v] * 3, l = Math.hypot(N[r], N[r + 1], N[r + 2]) || 1; for (let i = 0; i < 3; i++) out[v * 3 + i] = N[r + i] / l; }
  return out;
}

const VERT = `out vec3 vP, vN; out vec2 vUv; out vec4 vS; out float vRim; attribute float rim; uniform mat4 uShadow;
void main(){ vP = position; vN = normal; vUv = uv; vRim = rim; vS = uShadow*vec4(position + normal*9.0, 1.); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const FRAG = `precision highp float; ${NOISE}
in vec3 vP, vN; in vec2 vUv; in vec4 vS; in float vRim; out vec4 frag;
uniform sampler2D map, shadow; uniform vec3 uSun, uEye; uniform float uFade;
// height field of small craters; returns (height, gradient) per cell unit. Sizes and depths vary widely, outlines are uneven.
vec4 craters(vec3 p, float seed){
  vec3 i = floor(p - .5); vec4 sum = vec4(0.);
  for (int z=0; z<2; z++) for (int y=0; y<2; y++) for (int x=0; x<2; x++){
    vec3 c = i + vec3(x,y,z); float h = hash13(c + seed); if (h < .45) continue;
    vec3 o = c + .5 + (vec3(hash13(c+seed+1.7), hash13(c+seed+9.2), hash13(c+seed+4.4)) - .5)*.8;
    float rad = .08 + .40*pow(hash13(c+seed+2.9), 3.), age = hash13(c+seed+6.3); vec3 d = p - o; float l = length(d), q = l/rad; if (q > 1.6) continue;
    float depth = .35 + .65*age, bowl = q < 1. ? q*q - 1. : 0., rim = .25*age*exp(-pow((q-1.)/.28, 2.));
    float dh = (q < 1. ? 2.*q : 0.) - rim*2.*(q-1.)/.0784;
    sum += vec4((bowl + rim)*rad*depth, dh*depth*d/max(l,1e-4));
  }
  return sum; }
// a different tilt for every layer, so the cells never line up with each other
const mat3 TILT = mat3(.00,.80,.60, -.80,.36,-.48, -.60,-.48,.64);
void main(){
  vec3 n = normalize(vN), V = normalize(uEye - vP);
  float fp = max(length(fwidth(vP)), 1.);          // model units per pixel
  vec3 g = vec3(0.); float fresh = 0., dark = 0.; float sc = 130.; mat3 M = TILT;
  for (int o=0;o<4;o++){ float vis = smoothstep(2., 6., sc*.3/fp); if (vis > 0.) { vec3 q = M*vP/sc; q += (vec3(vnoise(q*2.7), vnoise(q*2.7+5.), vnoise(q*2.7+11.)) - .5)*.22;
      vec4 c = craters(q, 13.*float(o)); g += (c.yzw*M)*.12*vis; fresh += max(c.x,0.)*vis; dark += min(c.x,0.)*vis; } sc /= 2.7; M = TILT*M; }
  M = TILT;
  for (int o=0;o<3;o++){ float s = o==0 ? 61. : o==1 ? 23. : 8.; float vis = smoothstep(2., 6., s/fp); if (vis <= 0.) continue;
    vec3 q = M*vP/s; float a = vnoise(q); g += (vec3(vnoise(q+vec3(.25,0,0))-a, vnoise(q+vec3(0,.25,0))-a, vnoise(q+vec3(0,0,.25))-a)*M)*.8*vis; M = TILT*M; }
  g -= n*dot(g,n);
  vec3 nb = normalize(n - g);
  // shadow from the whole body
  vec3 s = vS.xyz/vS.w*.5 + .5; float lit = 0.;
  for (int y=-3;y<=3;y++) for (int x=-3;x<=3;x++) { float z = textureLod(shadow, s.xy + vec2(x,y)*1.6/3072., 0.).r; lit += smoothstep(-.0015, .0015, z - (s.z - .003 - .008*(1. - clamp(dot(n,uSun),0.,1.)))); }
  lit /= 49.;
  vec3 tex = texture(map, vUv).rgb; float t = dot(tex, vec3(.3,.6,.1));
  float tone = vnoise(vP/520.)*.6 + vnoise(vP/150.)*.4;
  vec3 alb = vec3(.052,.049,.045) * (.45 + 1.15*t/.42*.6 + .35*tone)
    * mix(.62, 1.22, smoothstep(.28, .72, vnoise(vP/1100. + 3.)*.62 + vnoise(vP/370.)*.26 + vnoise(vP/110.)*.12)) /* broad dark and pale ground */ * mix(vec3(.97,.98,1.0), vec3(1.04,1.0,.95), smoothstep(.3,.7, vnoise(vP/520. + 9.)*.7 + vnoise(vP/170.)*.3))
    * (.74 + .52*smoothstep(.25,.75, vnoise(vP/260. + 21.)*.65 + vnoise(vP/75.)*.35))
    * (1. + fresh*1.1 + dark*.35 + vRim*.35) * (.9 + .2*vnoise(vP/9.));
  float mu0 = max(dot(nb,uSun),0.), mv = max(dot(nb,V), .02);
  float geo = smoothstep(-.02, .34, dot(n,uSun));                   // wide and soft: no torn-looking scraps past the edge of day
  vec3 col = alb*(2.2*mu0/(mu0+mv) + 1.5*mu0)*geo*lit*2.2;
  col += alb*vec3(.030,.036,.052)*(.6 + .4*dot(nb, V));             // faint starlight fill, so the night side keeps its shape
  frag = vec4(col*uFade, 1.);
}`;

/** axes: the model's x, y (pole) and z in world directions. sun: world direction to the Sun. */
export async function vesta(engine, axes, sun) {
  const gltf = await new GLTFLoader().loadAsync('/assets/raw/asteroids/Vesta_1_100.glb');
  let src; gltf.scene.traverse(o => { if (o.isMesh) src = o; });
  const a = src.geometry.attributes, map = src.material.map;
  let data = [a.position.array, a.normal.array, a.uv.array, src.geometry.index.array];
  for (let i = 0; i < 2; i++) data = refine(...data);
  const [P, , U, idx] = data, smoothN = normals(P, idx), rim = dent(P, smoothN), N = normals(P, idx);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geom.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geom.setAttribute('rim', new THREE.BufferAttribute(rim, 1)); geom.setIndex(new THREE.BufferAttribute(idx, 1));
  const basis = new THREE.Matrix4().makeBasis(...axes.map(v => new THREE.Vector3(...v))), sunObj = new THREE.Vector3(...sun).applyMatrix4(basis.clone().transpose()).normalize();
  // One shadow picture is enough: the Sun does not move during the shot.
  const half = 3200, cam = new THREE.OrthographicCamera(-half, half, half, -half, 100, 2 * half + 4000);
  cam.position.copy(sunObj).multiplyScalar(half + 2000); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
  const rt = new THREE.WebGLRenderTarget(3072, 3072, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const depth = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(gl_FragCoord.z); }', side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geom, depth); mesh.frustumCulled = false; const shadowScene = new THREE.Scene(); shadowScene.add(mesh);
  const r = engine.renderer; r.setRenderTarget(rt); r.setClearColor(0xffffff, 1); r.clear(); r.render(shadowScene, cam); r.setClearColor(0, 1); r.setRenderTarget(null);
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { map: { value: map }, shadow: { value: rt.texture }, uSun: { value: sunObj }, uEye: { value: new THREE.Vector3() }, uFade: { value: 1 },
    uShadow: { value: cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse) } } });
  map.anisotropy = 16;
  mesh.material = mat; const scene = new THREE.Scene(); scene.add(mesh);
  const inv = basis.clone().transpose();
  return {
    /** rel: camera-relative centre in metres. */
    /** turn: when staged, the rotation from the place on screen to the view it was lit and seen from. */
    draw(ctx, rel, turn) {
      mesh.position.set(rel[0] / 1e3, rel[1] / 1e3, rel[2] / 1e3); mesh.quaternion.setFromRotationMatrix(basis);
      const back = turn ? new THREE.Quaternion(...turn).invert() : null; if (back) mesh.quaternion.premultiply(back); mesh.scale.setScalar(UNIT / 1e3);
      mat.uniforms.uEye.value.set(-rel[0] / UNIT, -rel[1] / UNIT, -rel[2] / UNIT);
      if (back) mat.uniforms.uEye.value.applyQuaternion(back.invert());
      mat.uniforms.uEye.value.applyMatrix4(inv);
      const d = Math.hypot(...rel) / 1e3; ctx.draw(scene, Math.max(1, d * 0.5 - 300), d + 600);
    },
    dispose() { geom.dispose(); mat.dispose(); depth.dispose(); rt.dispose(); map.dispose(); },
  };
}
