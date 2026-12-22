// The broken cloud deck 1.5 to 2.8 km up, lit from below by the city, marched ray by ray through 3D noise.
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
uniform sampler3D uN; uniform sampler2D uLamp; uniform vec3 uCam; uniform float uSeed, uFade, uT, uWhite; varying vec3 vRay;
const float BASE = 1500., TOP = 2800.;
// A broken deck: wide banks with real gaps between, each built of rounded heads with hard, lumpy edges.
float dens(vec3 p, float fine){
  float hn = (p.y-BASE)/(TOP-BASE); if (hn<=0.||hn>=1.) return 0.;
  vec3 q = p + vec3(uT*9., 0., uT*4.);
  float big = texture(uN, vec3(q.xz/23000. + .13, .37)).r;
  float mid = texture(uN, vec3((mat2(.8,.6,-.6,.8)*q.xz)/7600. + .31, .71)).r;
  float r = length(p.xz);
  float body = (big*.5 + mid*.5 - .49)*8.;
  body -= 2.4*(1.-smoothstep(450.,1700.,r + (texture(uN, vec3(q.xz/3900., .9)).r-.5)*2600.));                                  // open sky over the crossing
  if (body < -.9) return 0.;
  vec3 w = q + (texture(uN, q/2100.).rgb - .5).xyx*420.;
  float a = texture(uN, w/vec3(3100., 2300., 3100.)).r - .5;
  float b = abs(texture(uN, w/1500.).r*2.-1.) - .27;
  float d = min(body, .75) + a*2.2 + b*(fine > .5 ? 1.05 : .5);
  if (fine > .5) d += (abs(texture(uN, w/500.).r*2.-1.) - .27)*.6 + (abs(texture(uN, w/190.).g*2.-1.) - .27)*.3;
  float top = clamp(.34 + body*.3 + a*1.5 + b*.8, .12, 1.);                   // taller where the bank is thick
  d -= max(hn - top*.8, 0.)*5. + (1.-smoothstep(0.,.1,hn))*.7;
  return clamp(d*1.9, 0., 1.) * (1.-smoothstep(38000.,70000.,r));
}
vec4 deck(vec3 o, vec3 d){
  if (abs(d.y) < 1e-4) return vec4(0.);
  float a = (BASE-o.y)/d.y, b = (TOP-o.y)/d.y; float t0 = max(min(a,b), 0.), t1 = max(a,b);
  if (t1 <= 0. || t0 > 70000. || (d.y < 0. && o.y < BASE)) return vec4(0.);
  t1 = min(t1, t0 + 8000.);
  float j = fract(sin(dot(gl_FragCoord.xy + uSeed*17.31, vec2(12.9898,78.233)))*43758.5453);
  const int N = 72; float ds = (t1-t0)/float(N); vec3 col = vec3(0.); float T = 1.;
  const vec3 MOON = vec3(.62,.55,-.56);
  for (int i=0;i<N;i++){
    float t = t0 + (float(i)+j)*ds; vec3 p = o + d*t; float q = dens(p, t < 9000. ? 1. : 0.);
    if (q > .001) {
      float hn = (p.y-BASE)/(TOP-BASE);
      vec2 uv = p.xz/52000.+.5; float inMap = step(abs(uv.x-.5), .48)*step(abs(uv.y-.5), .48);
      float lm = dot(textureLod(uLamp, uv, 5.5).rgb, vec3(.33))*inMap;
      float city = .25 + 9.*lm + .5*exp(-length(p.xz)/9000.);
      // lamp light from below and moonlight from one side of above, each dimmed by the cloud in its way
      float under = dens(p - vec3(0.,130.,0.), 1.) + dens(p - vec3(0.,380.,0.), 0.);
      float over = dens(p + MOON*90., 1.) + dens(p + MOON*260., 0.) + dens(p + MOON*600., 0.);
      vec3 lit = vec3(1.,.54,.24)*city*(.34*exp(-under*1.5 - hn*1.1) + .022*(1.-hn*.6))
               + vec3(.55,.63,.82)*(.23*exp(-over*2.3)*(.15+.85*hn*hn) + .003) + vec3(.004,.005,.010)
               + vec3(1.,.55,.24)*lm*(.32*(1.-q) + .06);           // streets shine up through the thinner parts
      float al = 1. - exp(-q*ds*.014);
      al *= smoothstep(20., 260., t);
      col += T*al*lit; T *= 1.-al; if (T < .02) break;
    }
  }
  col = mix(col, vec3(.030,.021,.022)*(1.-T), smoothstep(8000.,45000.,t0)*.65);
  return vec4(col, 1.-T)*(1.-smoothstep(25000., 70000., t0));
}
void main(){
  vec3 d = normalize(vRay); vec4 c = deck(uCam, d);
  if (uWhite > 0.) {                                          // inside a cloud for a moment: thick, streaked murk
    float n = texture(uN, d*.9 + vec3(0., uCam.y/2600., 0.)).r*.65 + texture(uN, d*2.7 + vec3(.3, uCam.y/900., .1)).r*.35;
    float a = clamp(uWhite*(.35 + 2.2*(n-.36)), 0., .96);
    vec3 m = mix(vec3(.075,.050,.042), vec3(.20,.17,.17), smoothstep(.35,.68,n));
    c = vec4(m*a, a) + c*(1.-a);
  }
  gl_FragColor = c*uFade;
}`;

export function clouds(engine) {
  const N = noise3(), W = engine.width >> 1, H = engine.height >> 1;
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
  const m = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: FS, uniforms: { ...rayUniforms(), uN: { value: N }, uLamp: lampMap, uCam: { value: new THREE.Vector3() }, uSeed: { value: 0 }, uFade: { value: 1 }, uT: { value: 0 }, uWhite: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const comp = new THREE.ShaderMaterial({ uniforms: { a: { value: rt.texture } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D a; varying vec2 vUv; void main(){ gl_FragColor = texture2D(a, vUv); }', depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  return {
    render(ctx) {
      const cam = localCam(ctx.rel('crossing', [0, 0, 0])), alt = cam[1], fade = 1 - smooth(Math.log(14e3), Math.log(110e3), Math.log(Math.max(alt, 1)));
      if (fade <= 0) return;
      const u = m.uniforms;
      const under = smooth(250, 1100, alt); if (under <= 0) return;                  // from the street the sky is only a soft glow
      aimLocal(u, ctx.camera(1, 10)); u.uCam.value.set(...cam); u.uFade.value = fade * under; u.uSeed.value = (ctx.frame % 61) * 8 + ctx.sub; u.uT.value = ctx.t < 50 ? ctx.t : ctx.t - 97;
      const k = Math.log(Math.max(alt, 1) / 2050) / 0.24; u.uWhite.value = Math.exp(-k * k * k * k);
      engine.pass(m, rt); engine.pass(comp, ctx.target);
    },
    dispose() { N.dispose(); rt.dispose(); m.dispose(); comp.dispose(); },
  };
}
