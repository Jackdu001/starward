// Vesta. NASA's shape model gives the big form. Its picture mosaic, taken by the Dawn spacecraft, was turned back into heights
// (tools/prepare-planets.mjs, step vesta), so the middle-sized craters and ridges are real. Craters and boulders finer than the
// mosaic are made here. It is all baked once into a cube of heights and a cube of slopes; the picture is then traced per pixel
// with a real cast shadow, so nothing is ever stretched, however steeply a slope is seen.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { NOISE, rayMaterial, aim, texture } from './earth-ray.js';

const HI = 2048, LO = 512, MEAN = 262, TOP = 300;            // cube face sizes, mean and greatest radius in km
// Cube faces: the directions of s, t and the axis, as the graphics card lays them out.
const FACES = [[[0, 0, -1], [0, -1, 0], [1, 0, 0]], [[0, 0, 1], [0, -1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, 1]], [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]];

const QUAD = 'uniform mat3 uF; out vec3 vDir; void main(){ vDir = uF*vec3(position.xy, 1.); gl_Position = vec4(position.xy, 0., 1.); }';
const BASE_V = 'uniform mat3 uF; in vec2 off; out vec3 vP; out vec2 vO; void main(){ vP = position/10.; vO = off; vec3 c = transpose(uF)*position; gl_Position = vec4(c.xy, 0., c.z); }';
const BASE_F = 'precision highp float; in vec3 vP; in vec2 vO; out vec4 frag; void main(){ frag = vec4(length(vP), vO, 1.); }';
const COMMON = `precision highp float; precision highp samplerCube; ${NOISE} const float PI = 3.14159265;`;

const HEIGHT = `${COMMON}
in vec3 vDir; out vec4 frag; uniform samplerCube base; uniform sampler2D relief, tone;
const mat3 TILT = mat3(.00,.80,.60, -.80,.36,-.48, -.60,-.48,.64);
// One layer of craters on the globe. cell = spacing in km. Returns height in km; fresh gathers bright young rims and rays.
float pits(vec3 dir, float cell, float seed, float keep, float lo, float hi, inout float fresh){
  float R0 = ${MEAN}./cell, sum = 0.; vec3 P = dir*R0, i = floor(P);
  for (int z=-1; z<=1; z++) for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++){
    vec3 c = i + vec3(x,y,z); float h = hash13(c + seed); if (h > keep) continue;
    vec3 o = c + .5 + (vec3(hash13(c+seed+1.7), hash13(c+seed+9.2), hash13(c+seed+4.4)) - .5)*.8;
    float ro = length(o); if (abs(ro - R0) > .5) continue;                       // only pits whose centre lies on the ground
    o *= R0/ro; float rad = mix(lo, hi, pow(hash13(c+seed+2.9), 3.)), l = length(P - o)/rad; if (l > 2.1) continue;
    float q = l*(1. + .16*(vnoise(P/rad*1.3 + seed) - .5)), age = hash13(c+seed+6.3), young = smoothstep(.86, .99, age);
    float dep = 2.*rad*mix(.045, .19, age*age), rim = 2.*rad*mix(.010, .042, age), out_ = smoothstep(2.05, 1.2, q);
    float sharp = mix(1.6, 2.7, age), in_ = -dep + (dep + rim)*pow(min(q,1.), sharp);
    sum += (q < 1. ? in_ : rim*pow(q, -3.4)*out_)*cell;
    fresh += young*.6*(q < 1. ? .75 + .25*q : pow(q, -2.6)*out_*(.5 + 1.*vnoise((P-o)/rad*3.6 + seed)));
  }
  return sum; }
// Boulders: small rounded blocks, gathered in patches.
float blocks(vec3 dir, float cell, float seed, float keep){
  float R0 = ${MEAN}./cell, sum = 0.; vec3 P = dir*R0, i = floor(P);
  for (int z=-1; z<=1; z++) for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++){
    vec3 c = i + vec3(x,y,z); if (hash13(c + seed) > keep) continue;
    vec3 o = c + .5 + (vec3(hash13(c+seed+1.7), hash13(c+seed+9.2), hash13(c+seed+4.4)) - .5)*.8; float ro = length(o); if (abs(ro - R0) > .5) continue;
    o *= R0/ro; float rad = mix(.12, .30, pow(hash13(c+seed+2.9), 2.)); vec3 e = P - o; e += .25*rad*(vec3(hash13(c+3.), hash13(c+5.), hash13(c+7.))-.5); float q = length(e)/rad; if (q > 1.) continue;
    sum = max(sum, sqrt(1. - q*q)*rad*.85*cell); }
  return sum; }
void main(){
  vec3 d = normalize(vDir), a = normalize(cross(d, abs(d.y) < .9 ? vec3(0,1,0) : vec3(1,0,0))), b = cross(d, a);
  // The model's triangles are 8 km across: smooth them away.
  vec3 s = vec3(0.); float w = 0.;
  for (int y=-4;y<=4;y++) for (int x=-4;x<=4;x++){ vec2 q = vec2(x,y)/4.; float k = exp(-dot(q,q)*2.2); s += textureLod(base, d + (a*q.x + b*q.y)*.036, 0.).rgb*k; w += k; } s /= w;
  float lat = asin(clamp(d.y,-1.,1.)), lon = atan(d.x, d.z); vec2 uv = vec2(lon/(2.*PI) + .8492 + s.y, .5 - lat/PI + s.z); uv.y = clamp(uv.y, 0., 1.);
  // Real relief, cubic filtered so its pixels never show as facets.
  vec2 S = vec2(2048.,1024.), p = uv*S - .5, i = floor(p), f = p - i, f2 = f*f, f3 = f2*f, w0 = (1.-f)*(1.-f)*(1.-f)/6., w1 = (3.*f3-6.*f2+4.)/6., w3 = f3/6., g0 = w0+w1, g1 = 1.-g0, h0 = (i-.5+w1/g0)/S, h1 = (i+1.5+w3/g1)/S;
  #define CUBIC(t) (g0.y*(g0.x*textureLod(t,h0,0.).r + g1.x*textureLod(t,vec2(h1.x,h0.y),0.).r) + g1.y*(g0.x*textureLod(t,vec2(h0.x,h1.y),0.).r + g1.x*textureLod(t,h1,0.).r))
  float real = CUBIC(relief), tn = CUBIC(tone)*2.;
  float known = smoothstep(.93, .70, lat)*smoothstep(-1.44, -1.26, lat);          // where Dawn's picture gives relief
  float fresh = 0., h = s.x + real*mix(.55, 1.5, smoothstep(-1.05, -.55, lat)); vec3 q = d;
  float wide = mix(1., .35, known);                                              // the large ones are only invented where the map is blank
  float dummy = 0.;
  h += pits(q, 34., 3., .55, .07, .24, dummy)*(1.-known);
  q = TILT*q; h += pits(q, 15., 11., .55, .06, .23, fresh)*wide;
  q = TILT*q; h += pits(q, 7.2, 23., .45, .06, .22, fresh)*mix(1., .8, known);
  q = TILT*q; h += .5*pits(q, 3.9, 37., .55, .08, .22, fresh);          // the finest two are worn shallow: deep ones only make black specks
  q = TILT*q; h += .5*pits(q, 2.2, 51., .55, .10, .22, fresh);
  float patchy = smoothstep(.50, .74, vnoise(d*17. + 4.)*.7 + vnoise(d*49.)*.3);
  h += .3*(blocks(q, 3.4, 71., .05 + .30*patchy) + blocks(TILT*q, 2.0, 83., .04 + .40*patchy));      // low humps: standing boulders show only as black and white dots
  // Lumpy ground: gentle at every size.
  vec3 k = d*${MEAN}.; h += (vnoise(k/11.)-.5)*.55 + (vnoise(TILT*k/4.3)-.5)*.24 + (vnoise(k/1.7)-.5)*.115 + (vnoise(TILT*k/.75)-.5)*.055;
  float t = tn*(.86 + .28*vnoise(k/60. + 3.))*(.90 + .20*vnoise(TILT*k/19.))*(.93 + .14*vnoise(k/3.1))*(.94 + .12*vnoise(TILT*k/.8))*(1. + .55*min(fresh, 1.2));
  t *= mix(1., .76, smoothstep(.50, .70, vnoise(k/38. + 11.)*.5 + vnoise(TILT*k/13.)*.28 + vnoise(k/4.5)*.22)) * mix(1., 1.16, smoothstep(.55, .75, vnoise(TILT*k/46. + 5.)*.6 + vnoise(k/12.)*.4));   // dark and pale ground, as Dawn saw
  frag = vec4(h, t, fresh, 1.);
}`;

const SLOPE = `${COMMON}
in vec3 vDir; out vec4 frag; uniform samplerCube height;
void main(){ vec3 d = normalize(vDir), a = normalize(cross(d, abs(d.y) < .9 ? vec3(0,1,0) : vec3(1,0,0))), b = cross(d, a); float e = 1.1/${HI / 2}.*dot(d, vDir)/dot(vDir, vDir);
  vec3 p1 = normalize(d + a*e), p2 = normalize(d - a*e), p3 = normalize(d + b*e), p4 = normalize(d - b*e);
  p1 *= textureLod(height, p1, 0.).r; p2 *= textureLod(height, p2, 0.).r; p3 *= textureLod(height, p3, 0.).r; p4 *= textureLod(height, p4, 0.).r;
  vec3 n = normalize(cross(p1 - p2, p3 - p4)); frag = vec4(n*sign(dot(n, d)), textureLod(height, d, 0.).g); }`;

const LOOK = `precision highp samplerCube; ${NOISE}
uniform samplerCube height, slope; uniform vec3 uO, uSun; uniform float uPix, uFade;
float alt(vec3 p){ return length(p) - textureLod(height, p, 0.).r; }
void main(){
  vec3 d = normalize(vRay), o = uO; float b = dot(o, d), c = dot(o, o) - ${TOP * TOP}.; float disc = b*b - c; frag = vec4(0.); if (disc <= 0. || b > 0.) return;
  float q = sqrt(disc), t = max(-b - q, 0.), t1 = -b + q, near = 1e9, at = 0.; bool hit = false; float before = t, h = 0.;
  for (int i=0;i<150;i++){
    h = alt(o + d*t); float fp = t*uPix; if (h < .02*fp) { hit = true; break; }
    if (h/fp < near) { near = h/fp; at = t; }
    before = t; t += max(h*.55, .35*fp); if (t > t1) break; }
  float cov = 1.;
  if (hit) { float lo = before, hi = t; for (int i=0;i<7;i++){ float m = (lo+hi)*.5; if (alt(o + d*m) < 0.) hi = m; else lo = m; } t = hi; }
  else { cov = clamp(1. - near*1.4, 0., 1.); if (cov <= 0.) return; t = at; }        // the last sliver of the outline, softened
  vec3 p = o + d*t, up = normalize(p), V = -d; float fp = t*uPix;
  float lod = log2(max(fp/(2.*${MEAN}./${HI}.), 1.)) + .12;
  vec4 g = textureLod(slope, p, lod); vec3 n = normalize(g.xyz); float ragged = clamp(1. - length(g.xyz), 0., 1.);
  // What throws a shadow only a pixel or two long is too small to show a black one: it only darkens.
  // Shadow: walk toward the Sun over the real heights. The Sun is a small disc, so edges are crisp close by and soften with distance.
  float lit = 1.; vec3 s = up*textureLod(height, p, 0.).r + n*(.10 + .30*fp); float r = .35*fp + .15, step_ = r;
  if (dot(up, uSun) < -.55) lit = 0.; else
  for (int i=0;i<72;i++){ vec3 x = s + uSun*r; float a = alt(x); lit = min(lit, max(.5 + a/(.10*fp + .012*r + .05), .5 - .5*smoothstep(1.5*fp, 5.*fp, r))); if (lit <= 0. || length(x) > ${TOP}.) break; step_ *= 1.055; r += max(step_, a*.6); }
  lit = clamp(lit, 0., 1.); lit *= lit*(3. - 2.*lit);
  lit *= smoothstep(-.05, .17, dot(normalize(textureLod(slope, p, 6.5).xyz), uSun));      // where the ground as a whole faces away, no stray lit scraps
  // Under a high Sun relief hardly shows: there the slopes are read a little steeper than they are.
  n = normalize(n + (n - normalize(textureLod(slope, p, 5.).xyz))*1.8*smoothstep(.25, .75, dot(n, uSun)));
  float mu0 = max(dot(n, uSun), 0.), mv = max(dot(n, V), 0.);
  // Dark dusty ground, as the Moon reflects light: hardly any fall-off toward the outline, fast fall-off toward the shadow edge.
  float shade = .95*mu0/(mu0 + mv + .06) + 1.05*mu0; shade *= mix(1., .86, ragged);
  float grain = (vnoise(p*1.9) - .5)*.10*smoothstep(1.0, .45, fp) + (vnoise(p*.95 + 7.) - .5)*.08*smoothstep(2.1, .9, fp);
  float tone = max(g.a, 0.)*(1. + grain), warm = smoothstep(.3, .7, vnoise(up*4.5 + 9.)*.7 + vnoise(up*15.)*.3);
  vec3 alb = vec3(.128,.122,.114)*pow(tone, 1.6)*mix(vec3(.985,.995,1.01), vec3(1.02,1.,.97), warm);
  vec3 col = alb*shade*lit*1.9;
  col += alb*vec3(.006,.0066,.0078)*(.5 + .5*dot(n, V));                          // starlight, barely there
  frag = vec4(col, 1.)*cov*uFade;
}`;

/** axes: the model's x, y (pole) and z in world directions. sun: world direction to the Sun. */
export async function vesta(engine, axes, sun) {
  const L = '/assets/large/planets/', [gltf, raw, tone] = await Promise.all([new GLTFLoader().loadAsync('/assets/raw/asteroids/Vesta_1_100.glb'), fetch(L + 'vesta-height.bin').then(r => r.arrayBuffer()), texture(L + 'vesta-tone.jpg', { red: true })]);
  let src; gltf.scene.traverse(o => { if (o.isMesh) src = o; });
  const P = src.geometry.attributes.position.array, U = src.geometry.attributes.uv.array, off = new Float32Array(P.length / 3 * 2);
  // How far the picture mosaic sits from plain longitude and latitude at each point of the model.
  for (let i = 0; i < P.length / 3; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], la = Math.asin(y / Math.hypot(x, y, z)) / Math.PI, k = 1 - Math.min(1, Math.max(0, (Math.abs(la) - 0.40) / 0.05));
    let d = U[i * 2] - Math.atan2(x, z) / (2 * Math.PI) - 0.8492; d -= Math.round(d); off[i * 2] = d * k; off[i * 2 + 1] = (U[i * 2 + 1] - 0.5 + la) * k; }
  const geom = new THREE.BufferGeometry(); geom.setAttribute('position', new THREE.BufferAttribute(P, 3)); geom.setAttribute('off', new THREE.BufferAttribute(off, 2)); geom.setIndex(src.geometry.index);
  const I = new Int16Array(raw), F = new Float32Array(I.length); for (let y = 0; y < 1024; y++) for (let x = 0; x < 2048; x++) F[y * 2048 + x] = I[y * 2048 + x] * 0.002;
  const relief = new THREE.DataTexture(F, 2048, 1024, THREE.RedFormat, THREE.FloatType); relief.minFilter = relief.magFilter = THREE.LinearFilter; relief.wrapS = THREE.RepeatWrapping; relief.needsUpdate = true;
  tone.flipY = false; tone.needsUpdate = true;                                    // both sheets start at the north, like the model's own map
  const cube = (n, type, format, mips) => new THREE.WebGLCubeRenderTarget(n, { type, format, depthBuffer: false, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const r = engine.renderer, scene = new THREE.Scene(), cam = new THREE.Camera(), quad = new THREE.PlaneGeometry(2, 2), mesh = new THREE.Mesh(quad); mesh.frustumCulled = false; scene.add(mesh);
  const bake = (target, vertexShader, fragmentShader, uniforms, geometry = quad) => {
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms: { uF: { value: new THREE.Matrix3() }, ...uniforms }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    mesh.geometry = geometry; mesh.material = m;
    FACES.forEach(([s, t, a], i) => { m.uniforms.uF.value.set(s[0], t[0], a[0], s[1], t[1], a[1], s[2], t[2], a[2]); r.setRenderTarget(target, i); r.clear(); r.render(scene, cam); });
    r.setRenderTarget(null); m.dispose();
  };
  const base = cube(LO, THREE.FloatType, THREE.RGBAFormat, false), height = cube(HI, THREE.FloatType, THREE.RGFormat, false), slope = cube(HI, THREE.HalfFloatType, THREE.RGBAFormat, true);
  bake(base, BASE_V, BASE_F, {}, geom);
  bake(height, QUAD, HEIGHT, { base: { value: base.texture }, relief: { value: relief }, tone: { value: tone } });
  bake(slope, QUAD, SLOPE, { height: { value: height.texture } });
  base.dispose(); relief.dispose(); tone.dispose(); geom.dispose(); src.material.map?.dispose(); src.geometry.dispose();
  const mat = rayMaterial(LOOK, { height: { value: height.texture }, slope: { value: slope.texture }, uO: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(...axes.map(a => a[0] * sun[0] + a[1] * sun[1] + a[2] * sun[2])).normalize() }, uFade: { value: 1 } });
  return {
    /** seen: camera-relative centre in metres that the picture is made from. q: when staged, the turn from its place on screen to that view. */
    draw(ctx, seen, { q, fade = 1 } = {}) {
      if (fade <= 0) return; aim(mat, ctx, axes, q);
      mat.uniforms.uO.value.set(...axes.map(a => -(a[0] * seen[0] + a[1] * seen[1] + a[2] * seen[2]) / 1e3)); mat.uniforms.uFade.value = fade; engine.pass(mat, ctx.target);
    },
    dispose() { mat.dispose(); height.dispose(); slope.dispose(); quad.dispose(); },
  };
}
