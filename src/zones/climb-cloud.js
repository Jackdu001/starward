// The low cloud deck over Tokyo, 1.45 to 2.6 km up: marched ray by ray, lit from below by the city it really hangs over
// and from above by a weak moon. The camera flies through a bank that sits right over the crossing.
import * as THREE from 'three';
import { smooth } from '../core/math.js';
import { QUAD_VS, rayUniforms, aimLocal } from './climb-common.js';
import { localCam } from './city-common.js';

/** NASA's photo of the city lights, laid on the map (set by the climb zone). The light under the clouds follows it. */
export const cityLight = { value: null };
export const LIGHT_SPAN = 92160;                                 // metres from the crossing to the edge of that map
const BASE = 1450, TOP = 2600, WSPAN = 36000;

const HASH = /* glsl */`
vec3 h33(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float h13(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float grad(vec3 i, vec3 f, float n){ vec3 g = h33(mod(i, n)+.5)*2.-1.; return dot(g, f); }
float perlin(vec3 x, float n){ x *= n; vec3 i = floor(x), f = fract(x), u = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(grad(i,f,n), grad(i+vec3(1,0,0),f-vec3(1,0,0),n), u.x), mix(grad(i+vec3(0,1,0),f-vec3(0,1,0),n), grad(i+vec3(1,1,0),f-vec3(1,1,0),n), u.x), u.y),
             mix(mix(grad(i+vec3(0,0,1),f-vec3(0,0,1),n), grad(i+vec3(1,0,1),f-vec3(1,0,1),n), u.x), mix(grad(i+vec3(0,1,1),f-vec3(0,1,1),n), grad(i+vec3(1,1,1),f-vec3(1,1,1),n), u.x), u.y), u.z); }
float worley(vec3 x, float n){ x *= n; vec3 i = floor(x), f = fract(x); float d = 9.; for (int a=-1;a<=1;a++) for (int b=-1;b<=1;b++) for (int c=-1;c<=1;c++){ vec3 o = vec3(a,b,c), q = o + h33(mod(i+o, n)+7.3) - f; d = min(d, dot(q,q)); } return 1. - clamp(sqrt(d), 0., 1.); }
float remap(float v, float a, float b, float c, float d){ return c + (v-a)/(b-a)*(d-c); }`;

/** Tiling noise, drawn once by the graphics card: R = billowy clumps, G, B, A = round lumps, each finer than the last. */
function volume(engine, N = 128) {
  const rt = new THREE.WebGL3DRenderTarget(N, N, N, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping });
  const t = rt.texture; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  const m = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = vec4(position.xy,0.,1.); }', uniforms: { z: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, fragmentShader: `uniform float z; ${HASH}
    void main(){ vec3 p = vec3(gl_FragCoord.xy/${N}., z);
      float pf = perlin(p,4.)*.55 + perlin(p,8.)*.28 + perlin(p,16.)*.13 + perlin(p,32.)*.06; pf = clamp(pf*1.15+.5, 0., 1.);
      float w1 = worley(p,4.)*.625 + worley(p,8.)*.25 + worley(p,16.)*.125, w2 = worley(p,8.)*.625 + worley(p,16.)*.25 + worley(p,32.)*.125, w3 = worley(p,16.)*.65 + worley(p,32.)*.35;
      gl_FragColor = vec4(clamp(remap(pf, 0., 1., w1*.62, 1.), 0., 1.), w1, w2, w3); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(), c = new THREE.Camera(); mesh.frustumCulled = false; s.add(mesh);
  const r = engine.renderer; for (let k = 0; k < N; k++) { m.uniforms.z.value = (k + 0.5) / N; r.setRenderTarget(rt, k); r.render(s, c); } r.setRenderTarget(null); mesh.geometry.dispose(); m.dispose(); return rt;
}
/** Where the clouds are: R = how much cloud, G = how tall it stands. A broken deck of banks and cells, with one small bank over the crossing. */
function weather(engine) {
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', depthTest: false, depthWrite: false, blending: THREE.NoBlending, fragmentShader: `varying vec2 vUv; ${HASH}
    float fb(vec2 p, float z){ return perlin(vec3(p*.25, z), 4.)*.55 + perlin(vec3(p*.25+.3, z), 8.)*.27 + perlin(vec3(p*.25+.7, z), 16.)*.13; }
    void main(){ vec2 p = (vUv*2.-1.)*${WSPAN}.; float r = length(p);
      vec2 w = p + vec2(fb(p/9000., .13), fb(p/9000.+.5, .37))*2600.;
      float big = fb(w/17000.+.21, .61), mid = fb(w/5200.+.4, .27), cell = worley(vec3(w/23000.+.37, .5), 9.), small = worley(vec3(w/9000.+.11, .25), 8.);
      float c = .40 + big*1.25 + mid*.55 + (cell-.52)*.85 + (small-.5)*.30;
      // the bank over the crossing, with open sky round it
      vec2 q = p - vec2(35., 20.); float a = atan(q.y, q.x), lump = fb(p/700.+.3, .8)*420. + 60.*sin(a*2.+.8);
      float ring = smoothstep(520., 1500., r + fb(p/2600.+.6, .45)*1500.);
      c *= mix(.05, 1., ring); c = max(c, .86*(1.-smoothstep(170., 560., length(q)+lump)));
      c *= 1. - smoothstep(24000., 34000., r + big*9000.);
      gl_FragColor = vec4(clamp(c, 0., 1.), clamp(.45 + mid*.9 + (cell-.5)*.8 + .3*(1.-ring), .2, 1.), 0., 1.); }` });
  engine.pass(m, rt); engine.renderer.setRenderTarget(null); m.dispose(); return rt;
}

const FS = /* glsl */`
precision highp sampler3D;
uniform sampler3D uN; uniform sampler2D uW, uLamp; uniform vec3 uCam; uniform float uSeed, uT, uThin, uGain; varying vec3 vRay;
const float BASE = ${BASE}., TOP = ${TOP}., SIG = .021;
float sat(float x){ return clamp(x, 0., 1.); }
// How thick the cloud is at a point. far = distance from the eye: lumps too small to see there are left out.
float dens(vec3 p, float far, bool fine){
  float h = (p.y-BASE)/(TOP-BASE); if (h <= 0. || h >= 1.) return 0.;
  vec3 q = p + vec3(uT*7., 0., uT*3.);
  vec2 w = textureLod(uW, p.xz/${2 * WSPAN}. + .5, 0.).rg; float c = w.r - uThin; if (c <= .02) return 0.;
  float top = mix(.30, 1., w.g)*(.55+.45*sat(c*1.6)), hh = h/top; if (hh >= 1.) return 0.;
  float shape = smoothstep(0., .16, hh)*(1. - smoothstep(.45, 1., hh));
  vec4 n = texture(uN, q/vec3(2900., 2300., 2900.));
  float d = sat((n.r*.72 + n.g*.36)*shape - (1.-sat(c*1.05))*.80);
  if (d <= 0.) return 0.;
  if (fine) {
    float a = 1. - smoothstep(9000., 26000., far), b = 1. - smoothstep(1500., 5000., far);
    vec3 e = texture(uN, q/780. + .17).gba; float er = mix(e.r*.55 + e.g*.3 + e.b*.15, .5, 1.-a); er = mix(1.-er, er, sat(hh*3.));
    if (b > 0.) er = mix(er, texture(uN, q/210. + .61).g, .32*b);
    d = sat((d - er*.34*(1.-d))/(1. - er*.34*(1.-d)) );
  } else d = max(d - .10, 0.);
  return sat(d*2.3);
}
vec4 deck(vec3 o, vec3 d, float j){
  if (d.y > -1e-3) return vec4(0.);
  float a = max((TOP-o.y)/d.y, 0.), b = (BASE-o.y)/d.y; if (b <= 0.) return vec4(0.);
  float t0 = max(a, 4.), t1 = b;
  // near the eye the steps are short and grow with distance, so wisps stream by at their own speed
  bool inside = a < 200.; int N = inside ? 104 : 76; float g = inside ? pow(t1/t0, 1./float(N)) : 1., ds = (t1-t0)/float(N), t = t0;
  vec3 col = vec3(0.); float T = 1.;
  const vec3 MOON = vec3(.70,.50,-.51);
  for (int i=0;i<N;i++){
    float st = inside ? t*(g-1.) : ds; vec3 p = o + d*(t + st*j); float far = t; t += st;
    float q = dens(p, far, true); if (q <= .002) continue;
    float h = (p.y-BASE)/(TOP-BASE);
    // lamp light from below, thinned by the cloud it has come through; it wanders, so some always gets round
    float u1 = dens(p - vec3(0.,70.,0.), far, false), u2 = dens(p - vec3(40.,220.,30.), far, false), u3 = dens(p - vec3(-60.,520.,-40.), far, false);
    float tb = (u1*110. + u2*220. + u3*360.)*SIG*min(1., (p.y-BASE)/500.);
    vec2 uv = p.xz/${2 * LIGHT_SPAN}. + .5; vec3 city = textureLod(uLamp, uv, 4.6).rgb*.7 + textureLod(uLamp, uv, 6.2).rgb*.5;
    vec3 below = city*vec3(1.05,.90,.66)*(exp(-tb)*.42 + exp(-tb*.22)*.26);
    // the moon from one side, and a little cool sky
    float m1 = dens(p + MOON*60., far, false), m2 = dens(p + MOON*170., far, false), m3 = dens(p + MOON*380., far, false), m4 = dens(p + MOON*800., far, false);
    float ta = (m1*90. + m2*160. + m3*290. + m4*420.)*SIG;
    vec3 above = vec3(.60,.72,1.)*(.150*exp(-ta) + .050*exp(-ta*.25)) + vec3(.40,.52,.80)*.030*(.25+.75*h);
    vec3 S = below*uGain + above;
    float al = 1. - exp(-q*SIG*st); col += T*al*S; T *= 1.-al; if (T < .012) { T = 0.; break; }
  }
  // the air between: a trace of the city's own glow
  return vec4(col, 1.-T);
}
void main(){
  float j = fract(52.9829189*fract(dot(gl_FragCoord.xy + uSeed*vec2(5.588238, 3.2471), vec2(.06711056,.00583715))));
  gl_FragColor = deck(uCam, normalize(vRay), j);
}`;

const shared = { n: 0 };
export function clouds(engine) {
  if (!shared.n++) { shared.vol = volume(engine); shared.map = weather(engine); }
  const W = Math.round(engine.width * 0.5), H = Math.round(engine.height * 0.5);
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
  const m = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: FS, uniforms: { ...rayUniforms(), uN: { value: shared.vol.texture }, uW: { value: shared.map.texture }, uLamp: cityLight, uCam: { value: new THREE.Vector3() }, uSeed: { value: 0 }, uT: { value: 0 }, uThin: { value: 0 }, uGain: { value: 1 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  // a small tent filter hides the half-size picture and the last of the grain
  const comp = new THREE.ShaderMaterial({ uniforms: { a: { value: rt.texture }, px: { value: new THREE.Vector2(1 / W, 1 / H) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D a; uniform vec2 px; varying vec2 vUv; void main(){ vec4 c = texture2D(a, vUv)*.36; for (int i=0;i<4;i++){ vec2 o = vec2(i<2?-1.:1., (i==0||i==2)?-1.:1.); c += texture2D(a, vUv+px*o*.75)*.16; } gl_FragColor = c; }', depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  return {
    render(ctx) {
      const cam = localCam(ctx.rel('crossing', [0, 0, 0])), alt = cam[1]; if (alt < BASE || !cityLight.value) return;
      const u = m.uniforms; u.uThin.value = 1.02 * smooth(Math.log(9e3), Math.log(7.5e4), Math.log(alt)); if (u.uThin.value >= 1) return;     // from far up the banks shrink away, their hearts last
      aimLocal(u, ctx.camera(1, 10)); u.uCam.value.set(...cam); u.uSeed.value = (ctx.frame % 61) * 8 + ctx.sub; u.uT.value = ctx.t < 50 ? ctx.t : ctx.t - 97;
      engine.pass(m, rt); engine.pass(comp, ctx.target);
    },
    dispose() { if (!--shared.n) { shared.vol.dispose(); shared.map.dispose(); } rt.dispose(); m.dispose(); comp.dispose(); },
  };
}
