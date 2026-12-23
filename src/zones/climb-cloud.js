// The low cloud deck over Tokyo, 1.45 to 2.6 km up: marched ray by ray, lit from below by the city it really hangs over
// and from above by a weak moon. The camera flies through a bank that sits right over the crossing.
import * as THREE from 'three';
import { smooth } from '../core/math.js';
import { QUAD_VS, rayUniforms, aimLocal, DISTRICT } from './climb-common.js';
import { localCam } from './city-common.js';

/** NASA's photo of the city lights, laid on the map (set by the climb zone). The light under the clouds follows it. */
export const cityLight = { value: null, gain: { value: 1 }, local: { value: 0 } };   // gain and local: the climb's exposure, so cloud and ground agree
export const LIGHT_SPAN = 92160;                                 // metres from the crossing to the edge of that map
const BASE = 1130, TOP = 2650, WSPAN = 36000;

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
  const rt = new THREE.WebGL3DRenderTarget(N, N, N, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
  const t = rt.texture; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  const m = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = vec4(position.xy,0.,1.); }', uniforms: { z: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, fragmentShader: `uniform float z; ${HASH}
    void main(){ vec3 p = vec3(gl_FragCoord.xy/${N}., z);
      float pf = perlin(p,4.)*.55 + perlin(p,8.)*.28 + perlin(p,16.)*.13 + perlin(p,32.)*.06; pf = clamp(pf*1.15+.5, 0., 1.);
      float w1 = worley(p,4.)*.625 + worley(p,8.)*.25 + worley(p,16.)*.125, w2 = worley(p,8.)*.625 + worley(p,16.)*.25 + worley(p,32.)*.125, w3 = worley(p,16.)*.65 + worley(p,32.)*.35;
      gl_FragColor = vec4(clamp(remap(pf, 0., 1., w1*.62, 1.), 0., 1.), w1, w2, w3); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(), c = new THREE.Camera(); mesh.frustumCulled = false; s.add(mesh);
  const r = engine.renderer; for (let k = 0; k < N; k++) { m.uniforms.z.value = (k + 0.5) / N; r.setRenderTarget(rt, k); r.render(s, c); } r.setRenderTarget(null); mesh.geometry.dispose(); m.dispose(); return rt;
}
/** Where the clouds are: R = how much cloud, G = how tall it stands. A broken deck of banks and cells that runs right across the crossing. */
function weather(engine) {
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', depthTest: false, depthWrite: false, blending: THREE.NoBlending, fragmentShader: `varying vec2 vUv; ${HASH}
    float fb(vec2 p, float z){ return perlin(vec3(p*.25, z), 4.)*.55 + perlin(vec3(p*.25+.3, z), 8.)*.27 + perlin(vec3(p*.25+.7, z), 16.)*.13; }
    void main(){ vec2 p = (vUv*2.-1.)*${WSPAN}.; float r = length(p);
      vec2 w = p + vec2(fb(p/7000., .13), fb(p/7000.+.5, .37))*2400. + vec2(fb(p/1900., .53), fb(p/1900.+.5, .77))*620.; w = mat2(.82,.57,-.57,.82)*w*vec2(.62, 1.12);                 // the wind draws the banks out into streets
      float big = fb(w/17000.+.21, .61), mid = fb(w/4200.+.4, .27), fine = fb(w/1300.+.2, .45), cell = worley(vec3(w/21000.+.37, .5), 9.), small = worley(vec3(w/8000.+.11, .25), 8.);
      float c = .43 + big*1.35 + mid*.75 + fine*.38 + (cell-.52)*.52 + (small-.5)*.16;
      // enough cloud on the way up through the deck, whatever the noise says, but no bank of its own
      vec2 q = mat2(.80,.60,-.60,.80)*(p - vec2(60., 40.)); float path = 1. - smoothstep(60., 760., length(q*vec2(.42, 1.)) + fb(p/1500.+.3, .8)*1300. + fb(p/520.+.1, .7)*420.); c = mix(c, max(c, .78 + mid*.5 + fine*.7), path*.85);
      c *= 1. - smoothstep(24000., 34000., r + big*9000.);
      gl_FragColor = vec4(clamp(c, 0., 1.), clamp(.50 + mid*.9 + fine*.35 + (cell-.5)*.8, .2, 1.), 0., 1.); }` });
  engine.pass(m, rt); engine.renderer.setRenderTarget(null); m.dispose(); return rt;
}

const FS = /* glsl */`
precision highp sampler3D; ${DISTRICT}
uniform sampler3D uN; uniform sampler2D uW, uLamp; uniform vec3 uCam; uniform float uSeed, uT, uVeil, uThin, uGain, uLocal, uScud; varying vec3 vRay;
const float BASE = ${BASE}., TOP = ${TOP}., SIG = .027;
float sat(float x){ return clamp(x, 0., 1.); }
// How thick the cloud is at a point. far = distance from the eye: lumps too small to see there are left out.
float bank(vec3 p, vec3 q, vec2 w, float c, float far, bool fine);
float dens(vec3 p, float far, bool fine){
  if (p.y <= BASE || p.y >= TOP) return 0.;
  vec3 q = p + vec3(uT*7., 0., uT*3.);
  vec2 w = textureLod(uW, p.xz/${2 * WSPAN}. + .5, 0.).rg; float c = w.r - uThin; if (c <= .02) return 0.;
  float d = bank(p, q, w, c, far, fine), s = uScud*pow(smoothstep(BASE-20., BASE+400., p.y), 1.5)*(1.-smoothstep(1560., 1980., p.y))*smoothstep(.25, .6, c)*(1.-smoothstep(500., 1700., length(p.xz) + 2600.*(texture(uN, vec3(q.xz/3100., .19)).r - .5)));
  // loose scraps drifting under the deck: the first thing to stream past on the way up
  if (s > 0.) { float a = texture(uN, vec3(q.x*.8+q.z*.6, q.y*1.5, (q.z*.8-q.x*.6)*.6)/1050. + .55).r, b = texture(uN, q/300. + .13).g; d = max(d, s*.62*smoothstep(.57, .77, a*.70 + b*.36)); }
  return d;
}
float bank(vec3 p, vec3 q, vec2 w, float c, float far, bool fine){
  // the underside is ragged too: scud hangs down in places, elsewhere it starts higher
  float low = 330. + 330.*smoothstep(.30, .68, texture(uN, vec3(q.xz/2100., .43)).r*.6 + texture(uN, vec3(q.xz/760., .77)).r*.4), h = (p.y-BASE-low)/(TOP-BASE-low); if (h <= 0.) return 0.;
  float top = mix(.40, 1., w.g)*(.5+.5*sat(c*1.5)), hh = h/top; if (hh >= 1.) return 0.;
  float shape = smoothstep(0., .22, hh)*(1. - smoothstep(.35, 1., hh));
  vec3 qs = vec3(q.x*.82-q.z*.57, q.y, q.x*.57+q.z*.82); vec4 n = texture(uN, qs/vec3(4600., 2000., 1950.)); vec4 k = texture(uN, q/vec3(890., 760., 890.) + .37);
  float v = n.r*.52 + n.g*.18 + mix(k.r*.23 + k.g*.13, .19, .8*smoothstep(5000., 17000., far)), d = sat((v*(.35+.65*shape)*shape - (1.-sat(c*1.1))*.55 - .415)*mix(3.6, 2.5, smoothstep(5000., 14000., far)));   // from far up only the large billows
  if (d <= 0.) return 0.;
  // torn open by the wind on its way: long gaps between the wisps, more of them low down
  float gap = texture(uN, vec3(q.x*.8+q.z*.6, q.y*.55, (q.z*.8-q.x*.6)*.62)/540. + .29).r*.62 + texture(uN, q/250. + .71).g*.38;
  d *= mix(smoothstep(.43, .60, gap), 1., min(1., mix(.12, .62, smoothstep(700., 2600., length(p.xz))) + .35*smoothstep(.25, .8, hh) + .75*smoothstep(3500., 9500., far))); if (d <= .004) return 0.;
  if (fine) {
    float a = 1. - smoothstep(6000., 17000., far), b = 1. - smoothstep(1200., 4500., far);
    vec3 e = texture(uN, q/410. + .17).gba; float er = mix(.5, e.r*.5 + e.g*.3 + e.b*.2, a);
    if (b > 0.) er = mix(er, texture(uN, q/137. + .61).g, .34*b);
    d = sat((d - er*.46*(1.-d*.6))/(1. - er*.46*(1.-d*.6)));
  } else d = max(d - .16, 0.)*1.1;
  return d*d*(3.-2.*d)*(1. + 3.*uThin);
}
vec4 deck(vec3 o, vec3 d, float j){
  if (d.y > -1e-3) return vec4(0.);
  float a = max((TOP-o.y)/d.y, 0.), b = (BASE-o.y)/d.y; if (b <= 0.) return vec4(0.);
  float t0 = max(a, 4.), t1 = b;
  // near the eye the steps are short and grow with distance, so wisps stream by at their own speed
  bool inside = a < 200.; int N = inside ? 104 : 76; float g = inside ? pow(t1/t0, 1./float(N)) : 1., ds = (t1-t0)/float(N), t = t0;
  vec3 col = vec3(0.); float T = 1.;
  const vec3 MOON = vec3(.77,.30,-.56);
  for (int i=0;i<N;i++){
    float st = inside ? t*(g-1.) : ds; vec3 p = o + d*(t + st*j); float far = t; t += st;
    float q = dens(p, far, true)*(.12 + .88*smoothstep(10., 320., far));   // a scrap of cloud never lands on the lens from one frame to the next
    if (q <= .002) continue;
    float h = (p.y-BASE)/(TOP-BASE);
    // lamp light from below, spread out by the cloud it has come through: thin cloud glows, thick cloud goes dark
    float u1 = dens(p - vec3(0.,60.,0.), far, false), u2 = dens(p - vec3(40.,190.,30.), far, false), u3 = dens(p - vec3(-60.,430.,-40.), far, false);
    float tb = (u1*100. + u2*190. + u3*300.)*SIG;
    vec2 uv = p.xz/${2 * LIGHT_SPAN}. + .5; vec3 city = textureLod(uLamp, uv, 4.2).rgb*.55 + textureLod(uLamp, uv, 6.).rgb*.45; float cl = dot(city, vec3(.25,.65,.1)); city = mix(city, vec3(cl), .7)*uGain*district(cl, uLocal);
    vec3 below = city*mix(vec3(1.17,.90,.62), vec3(1.42,.80,.40), sat(tb*.4))*(.54*exp(-.95*tb) + .085/(1. + .30*tb));    // even thick cloud lets a good part of a city's light through, spread wide
    // the moon from one side, and a little cool sky
    float m1 = dens(p + MOON*45., far, false), m2 = dens(p + MOON*130., far, false), m3 = dens(p + MOON*300., far, false), m4 = dens(p + MOON*640., far, false);
    float ta = (m1*70. + m2*125. + m3*230. + m4*340.)*SIG;
    vec3 above = vec3(.74,.87,1.)*(.30*exp(-ta*2.3) + .010*exp(-ta*.3)) + vec3(.62,.72,.86)*.005*(.1+.9*h);
    vec3 S = below + above;
    float al = 1. - exp(-q*SIG*st*uVeil); col += T*al*S; T *= 1.-al; if (T < .012) { T = 0.; break; }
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
  const m = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: FS, uniforms: { ...rayUniforms(), uN: { value: shared.vol.texture }, uW: { value: shared.map.texture }, uLamp: cityLight, uCam: { value: new THREE.Vector3() }, uSeed: { value: 0 }, uT: { value: 0 }, uThin: { value: 0 }, uVeil: { value: 1 }, uScud: { value: 1 }, uGain: cityLight.gain, uLocal: cityLight.local }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  // a small tent filter hides the half-size picture and the last of the grain
  const comp = new THREE.ShaderMaterial({ uniforms: { a: { value: rt.texture }, px: { value: new THREE.Vector2(1 / W, 1 / H) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D a; uniform vec2 px; varying vec2 vUv; void main(){ vec4 c = texture2D(a, vUv)*.36; for (int i=0;i<4;i++){ vec2 o = vec2(i<2?-1.:1., (i==0||i==2)?-1.:1.); c += texture2D(a, vUv+px*o*.75)*.16; } gl_FragColor = c; }', depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  return {
    render(ctx) {
      const cam = localCam(ctx.rel('crossing', [0, 0, 0])), alt = cam[1]; if (alt < BASE || !cityLight.value) return;
      const u = m.uniforms; { const k = smooth(Math.log(8e3), Math.log(4.2e4), Math.log(alt)); u.uThin.value = 0.55 * k; u.uVeil.value = (1 - k) ** 2.2; } u.uScud.value = 1 - smooth(Math.log(3.3e3), Math.log(1.1e4), Math.log(alt)); if (u.uVeil.value < 1e-3) return;     // from far up the banks shrink and melt to thin veils
      aimLocal(u, ctx.camera(1, 10)); u.uCam.value.set(...cam); u.uSeed.value = (ctx.frame % 61) * 8 + ctx.sub; u.uT.value = ctx.t < 50 ? ctx.t : ctx.t - 97;
      engine.pass(m, rt); engine.pass(comp, ctx.target);
    },
    dispose() { if (!--shared.n) { shared.vol.dispose(); shared.map.dispose(); } rt.dispose(); m.dispose(); comp.dispose(); },
  };
}
