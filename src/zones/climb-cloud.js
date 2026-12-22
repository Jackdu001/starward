// The broken cloud deck 1.5 to 2.9 km up, lit from below by the city, marched ray by ray through 3D noise.
import * as THREE from 'three';
import { rng, smooth } from '../core/math.js';
import { QUAD_VS, rayUniforms, aimLocal } from './climb-common.js';
import { localCam } from './city-common.js';

/** Tiling noise: R = billows (value noise), G = finer billows. */
function noise3() {
  const N = 96, R = rng(41), data = new Uint8Array(N * N * N * 2), lattice = p => { const a = new Float32Array(p * p * p); for (let i = 0; i < a.length; i++) a[i] = R(); return a; };
  const oct = [4, 8, 16, 32].map(p => ({ p, a: lattice(p) })), f = t => t * t * (3 - 2 * t);
  const sample = ({ p, a }, x, y, z) => { const X = x * p / N, Y = y * p / N, Z = z * p / N, i = X | 0, j = Y | 0, k = Z | 0, u = f(X - i), v = f(Y - j), w = f(Z - k), i1 = (i + 1) % p, j1 = (j + 1) % p, k1 = (k + 1) % p;
    const at = (x, y, z) => a[(z * p + y) * p + x], l = (a, b, s) => a + (b - a) * s;
    return l(l(l(at(i, j, k), at(i1, j, k), u), l(at(i, j1, k), at(i1, j1, k), u), v), l(l(at(i, j, k1), at(i1, j, k1), u), l(at(i, j1, k1), at(i1, j1, k1), u), v), w); };
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o += 2) {
    data[o] = 255 * (sample(oct[0], x, y, z) * 0.55 + sample(oct[1], x, y, z) * 0.3 + sample(oct[2], x, y, z) * 0.15);
    data[o + 1] = 255 * (sample(oct[2], x, y, z) * 0.6 + sample(oct[3], x, y, z) * 0.4); }
  const t = new THREE.Data3DTexture(data, N, N, N); t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

/** The trunk roads round the city (set by the climb zone): the light under the clouds follows them. */
export const lampMap = { value: null };

const FS = /* glsl */`
precision highp sampler3D;
uniform sampler3D uN; uniform sampler2D uLamp; uniform vec3 uCam; uniform float uSeed, uFade, uT; varying vec3 vRay;
const float BASE = 1500., TOP = 2900.;
// Separate heaps with flat bases and rounded heads, clear air between them.
float dens(vec3 p, float fine){
  float hn = (p.y-BASE)/(TOP-BASE); if (hn<=0.||hn>=1.) return 0.;
  vec3 q = p + vec3(uT*9., 0., uT*4.);
  float cover = texture(uN, vec3(q.xz/12500., .37)).r;                       // where the heaps are
  float n = texture(uN, q/vec3(2500., 1900., 2500.)).r;
  float r = length(p.xz);
  float d = (cover-.53)*3.4 + (n-.5)*1.9 - .04;
  d -= .45*(1.-smoothstep(600.,1500.,r));                                     // thinner air over the city centre ...
  // ... with a ring of heaps to fly up between, the nearest one brushing the lens
  vec4 heap[5]; heap[0] = vec4(210.,2050.,-120.,430.); heap[1] = vec4(-760.,1850.,-260.,520.); heap[2] = vec4(120.,2150.,820.,470.); heap[3] = vec4(-380.,2350.,-980.,400.); heap[4] = vec4(1050.,1800.,380.,560.);
  for (int i=0;i<5;i++){ vec3 tq = (q - heap[i].xyz)/vec3(heap[i].w, heap[i].w*.7, heap[i].w); d += 1.35*max(1. - dot(tq,tq), 0.); }
  d -= pow(max(hn-.22,0.)*1.5, 2.)*1.15 + (1.-smoothstep(0.,.16,hn))*.5;
  if (d < -.3) return 0.;
  if (fine > .5) { vec3 w = q + (texture(uN, q/1900.).rgb - .5).xyx*520.; float b1 = abs(texture(uN, w/1250.).r*2.-1.), b2 = abs(texture(uN, w/470.).r*2.-1.), b3 = abs(texture(uN, w/190.).g*2.-1.);
    d += (b1-.27)*1.25 + (b2-.27)*.95 + (b3-.27)*.55; }                        // folded noise: rounded heads with creases between
  return clamp(d*3.6, 0., 1.) * (1.-smoothstep(38000.,70000.,r));
}
void main(){
  vec3 d = normalize(vRay); vec3 o = uCam;
  float t0, t1;
  if (abs(d.y) < 1e-4) { gl_FragColor = vec4(0.); return; }
  float a = (BASE-o.y)/d.y, b = (TOP-o.y)/d.y; t0 = max(min(a,b), 0.); t1 = max(a,b);
  if (t1 <= 0.) { gl_FragColor = vec4(0.); return; }
  if (d.y < 0. && o.y < BASE) { gl_FragColor = vec4(0.); return; }
  t1 = min(t1, t0 + 9000.); if (t0 > 70000.) { gl_FragColor = vec4(0.); return; }
  float j = fract(sin(dot(gl_FragCoord.xy + uSeed*17.31, vec2(12.9898,78.233)))*43758.5453);
  const int N = 64; float ds = (t1-t0)/float(N); vec3 col = vec3(0.); float T = 1.;
  const vec3 MOON = vec3(.52,.66,-.54);
  for (int i=0;i<N;i++){
    float t = t0 + (float(i)+j)*ds; vec3 p = o + d*t; float q = dens(p, 1.);
    if (q > .001) {
      float hn = (p.y-BASE)/(TOP-BASE); float r = length(p.xz);
      vec3 lm = textureLod(uLamp, p.xz/76000.+.5, 4.5).rgb;
      float city = .45 + 1.1*exp(-r/7000.) + 9.*dot(lm, vec3(.33));
      // lamp light from below and moonlight from one side of above, each dimmed by the cloud in its way
      float under = dens(p - vec3(0.,110.,0.), 1.) + .7*dens(p - vec3(0.,330.,0.), 0.);
      float over = dens(p + MOON*110., 1.) + dens(p + MOON*330., 0.);
      vec3 lit = vec3(1.,.60,.34)*city*(.30*exp(-under*1.7 - hn*1.6) + .012)
               + vec3(.42,.55,.85)*(.46*exp(-over*2.8)*(.3+.7*hn) + .010) + vec3(.004,.006,.012);
      float al = 1. - exp(-q*q*ds*.011);
      al *= smoothstep(2., 90., t);
      col += T*al*lit; T *= 1.-al; if (T < .02) break;
    }
  }
  float far = smoothstep(25000., 70000., t0); col = mix(col, vec3(.030,.021,.022)*(1.-T), smoothstep(6000.,45000.,t0)*.6);
  gl_FragColor = vec4(col, 1.-T)*uFade*(1.-far);
}`;

export function clouds(engine) {
  const N = noise3(), W = engine.width >> 1, H = engine.height >> 1;
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
  const m = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: FS, uniforms: { ...rayUniforms(), uN: { value: N }, uLamp: lampMap, uCam: { value: new THREE.Vector3() }, uSeed: { value: 0 }, uFade: { value: 1 }, uT: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const comp = new THREE.ShaderMaterial({ uniforms: { a: { value: rt.texture } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D a; varying vec2 vUv; void main(){ gl_FragColor = texture2D(a, vUv); }', depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  return {
    render(ctx) {
      const cam = localCam(ctx.rel('crossing', [0, 0, 0])), alt = cam[1], fade = 1 - smooth(Math.log(14e3), Math.log(110e3), Math.log(Math.max(alt, 1)));
      if (fade <= 0) return;
      const u = m.uniforms; aimLocal(u, ctx.camera(1, 10)); u.uCam.value.set(...cam); u.uFade.value = fade; u.uSeed.value = (ctx.frame % 61) * 8 + ctx.sub; u.uT.value = ctx.t < 50 ? ctx.t : ctx.t - 97;
      engine.pass(m, rt); engine.pass(comp, ctx.target);
    },
    dispose() { N.dispose(); rt.dispose(); m.dispose(); comp.dispose(); },
  };
}
