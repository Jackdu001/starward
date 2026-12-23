// The Earth and the Moon. Both are traced per pixel: land, sea, city lamps, clouds, and a thin real atmosphere.
// The shader works in Tokyo's own frame (x east, y north, z up), in kilometres, with the Earth's centre at zero.
import * as THREE from 'three';
import { ANCHORS, R_EARTH, EAST, NORTH, UP, ECL_NORTH, LAT, LON } from '../core/space.js';
import { sub, norm, dot, len, mul, cross, smooth, clamp, quatApply, quatInv, DEG } from '../core/math.js';
import { SHUTTER } from '../core/look.js';
import { rayMaterial, aim, texture, NOISE } from './earth-ray.js';
import { leave, onScreen } from './planets-stage.js';
import { rel, state } from '../core/path.js';
import { moments, JAPAN } from './climb-common.js';

const R = R_EARTH / 1e3, TOP = 100, enuOf = v => [dot(v, EAST), dot(v, NORTH), dot(v, UP)];

const ATMOS = `
const float R = ${R.toFixed(1)}, TOP = ${TOP}.0, PI = 3.14159265;
const vec3 BR = vec3(5.8e-3, 13.5e-3, 33.1e-3), BO = vec3(.35e-3, .9e-3, .05e-3); const float BM = 3.0e-3;
vec3 densities(float h){ h = max(h, 0.); return vec3(exp(-h/10.), exp(-h/1.6), max(0., 1. - abs(h-25.)/15.)); }
vec3 extinct(vec3 od){ return exp(-(BR*od.x + vec3(BM*1.1*od.y) + BO*od.z)); }
`;
const LUT = `${ATMOS}
void main(){ vec2 uv = gl_FragCoord.xy / vec2(256.,64.); float m = uv.x*2.-1., mu = sign(m)*m*m, h = uv.y*uv.y*TOP, r = R+h;
  float b = r*mu, L = -b + sqrt(max(b*b - (r*r - (R+TOP)*(R+TOP)), 0.)); vec3 od = vec3(0.); float ds = L/80.;
  for (int i=0;i<80;i++){ float s = (float(i)+.5)*ds; float hh = sqrt(r*r + s*s + 2.*r*s*mu) - R; od += densities(hh)*ds; }
  float disc = b*b - (r*r - R*R); if (mu < 0. && disc > 0.) od += vec3(1e4)*smoothstep(0., 2000., disc);
  frag = vec4(od, 1.); }`;

const EARTH = `${ATMOS}${NOISE}${JAPAN}
uniform sampler2D lut, japan, world, day, water, clouds;
uniform vec3 uO, uSun, uSmear; uniform float uPix, uAlt, uFade, uDot, uCloudVis, uLampBlur, uZoom, uGrow, uCover, uGain, uSteady;
const float LAT0 = ${(LAT * DEG).toFixed(9)}, LON0 = ${(LON * DEG).toFixed(9)}, HC = 7.0;
mat3 toEcef(){ return mat3(vec3(-sin(LON0), cos(LON0), 0.), vec3(-sin(LAT0)*cos(LON0), -sin(LAT0)*sin(LON0), cos(LAT0)), vec3(cos(LAT0)*cos(LON0), cos(LAT0)*sin(LON0), sin(LAT0))); }
vec3 sunT(float h, float mu){ float m = sign(mu)*sqrt(abs(mu)); vec3 od = textureLod(lut, vec2(m*.5+.5, sqrt(clamp(h/TOP,0.,1.))), 0.).rgb; return extinct(od); }

struct Geo { vec2 ll; vec2 gx; vec2 gy; vec3 e; };
// Longitude and latitude (radians) of a point, with the size of one pixel there, so maps filter without seams.
Geo geo(vec3 p, vec3 d, float fp){
  mat3 M = toEcef(); vec3 n = normalize(p), e = M*n; float cl = max(length(e.xy), 1e-4);
  Geo g; g.e = e; g.ll = vec2(atan(e.y, e.x), asin(clamp(e.z,-1.,1.)));
  float ci = max(abs(dot(d, n)), .07); vec3 a = d - n*dot(d,n); float al = length(a);
  a = al > 1e-5 ? a/al : normalize(cross(n, vec3(0.,0.,1.))+vec3(1e-6)); vec3 b = cross(n, a);
  vec3 ax = M*a*(fp/ci), bx = M*b*fp; vec3 east = vec3(-e.y, e.x, 0.)/cl, north = cross(e, east);
  g.gx = vec2(dot(ax,east)/cl, dot(ax,north))/R; g.gy = vec2(dot(bx,east)/cl, dot(bx,north))/R; return g; }
vec4 globe(sampler2D t, Geo g, float blur){ vec2 k = vec2(1./(2.*PI), 1./PI); return textureGrad(t, vec2(g.ll.x/(2.*PI)+.5, g.ll.y/PI+.5), g.gx*k*blur, g.gy*k*blur); }
// Smooth cubic filtering, for when one map pixel covers many screen pixels (no square blocks).
float cubic(sampler2D t, vec2 uv, float lod){ vec2 s = vec2(textureSize(t, int(lod))), p = uv*s - .5, i = floor(p), f = p - i, f2 = f*f, f3 = f2*f;
  vec2 w0 = (1.-f)*(1.-f)*(1.-f)/6., w1 = (3.*f3 - 6.*f2 + 4.)/6., w3 = f3/6., g0 = w0 + w1, g1 = 1. - g0;
  vec2 h0 = (i - .5 + w1/g0)/s, h1 = (i + 1.5 + w3/g1)/s;
  return g0.y*(g0.x*textureLod(t, h0, lod).r + g1.x*textureLod(t, vec2(h1.x,h0.y), lod).r) + g1.y*(g0.x*textureLod(t, vec2(h0.x,h1.y), lod).r + g1.x*textureLod(t, h1, lod).r); }
// City lamps: the sharp Japan sheet where we have it, the whole-Earth sheet elsewhere. The sheets are averaged as light, so
// towns seen from afar or at a slant melt together and keep their brightness. Returned on the sheet's own 0-1 scale.
float lampMap(Geo g, float blur){
  vec2 deg = g.ll*180./PI, size = vec2(30., 28.), uv = (deg - vec2(122., 22.))/size; vec2 k = (180./PI)/size;
  float w = globe(world, g, blur).r;
  float inside = smoothstep(0.,.04,uv.x)*smoothstep(1.,.96,uv.x)*smoothstep(0.,.04,uv.y)*smoothstep(1.,.96,uv.y);
  float texels = max(length(g.gx*k*blur*vec2(textureSize(japan,0))), length(g.gy*k*blur*vec2(textureSize(japan,0))));
  inside *= 1. - smoothstep(12., 48., texels);                   // seen from afar the whole sheet averages to one flat brown square: the world sheet takes over
  if (inside > 0.) {
    float j = texels < 1. ? mix(cubic(japan, uv, 0.), textureGrad(japan, uv, g.gx*k*blur, g.gy*k*blur).r, smoothstep(.6, 1., texels)) : textureGrad(japan, uv, g.gx*k*blur, g.gy*k*blur).r;
    w = mix(w, j, inside); }
  return pow(w, .4545); }
// Lamps are never sharper than about a pixel and a half, and are drawn out along the zoom by the step to the next blended
// moment. Sharper ones beat against the moments' sub-pixel shifts and break into rows of ticks.
// Near the edge of the globe towns are drawn out toward us; there they are widened along the edge as well, or a coast becomes a comb.
Geo softer(Geo g, float r, float ci){ float z = r*uZoom; g.gx *= sqrt(3.2 + 5.*z*z); g.gy *= 1.7 + 9.*pow(1. - ci, 2.2); return g; }

float cloudAt(Geo g, float fp, float blur){
  float c = globe(clouds, g, blur).r;
  vec3 q = g.e*R; float n = 0., amp = .5, sc = 90.;
  for (int i=0;i<5;i++){ float vis = smoothstep(1., 3., sc/max(fp*blur, 1e-3)); if (vis > 0.) n += (vnoise(q/sc + 17.3*float(i))-.5)*amp*vis; sc /= 2.6; amp *= .72; }
  vec2 dj = (g.ll*180./PI - vec2(138.5, 35.5)) * vec2(.8, 1.);
  float clear = mix(.3, 1., smoothstep(5., 16., length(dj)));   // Japan kept mostly open so its lights read
  return clamp((c*1.25 - .06 + n*1.1*smoothstep(.02,.35,c))*clear, 0., 1.); }

vec4 picture(vec3 d){
  vec3 o = uO; float b = dot(o,d); vec3 perp = o - d*b; float pp = length(perp);
  if (uDot > 0.) { float a = length(cross(d, -normalize(o)))/uPix; float k = dot(d, -normalize(o)) > 0. ? exp(-a*a*1.2) : 0.; return vec4(vec3(.35,.55,.95)*uDot*k, k*.5); }
  float outer = R + TOP; if (pp > outer + 30.*uPix*abs(b) || (b > 0. && length(o) > outer)) return vec4(0.);
  float tc = -b;                                                   // distance to the closest point of the ray
  float disc = R*R - pp*pp; bool hit = disc > 0. && tc > 0.;
  float tg = hit ? tc - sqrt(disc) : 1e9;
  float cov = tc > 0. ? clamp((R - pp)/(max(tc - sqrt(max(disc,0.)), .01)*uPix) + .5, 0., 1.) : 0.;
  if (!hit && cov > 0.) { tg = tc; hit = true; }
  vec3 col = vec3(0.); float alpha = 0.;
  if (hit) {
    vec3 p = o + d*tg, n = normalize(p); float fp = tg*uPix, mu = dot(n, uSun), mv = max(dot(n,-d), 0.);
    Geo g = geo(p, d, fp);
    float wet = globe(water, g, 1.).r;
    vec3 alb = pow(globe(day, g, 1.).rgb, vec3(2.2));
    float dayF = smoothstep(-.14, .22, mu), night = 1. - smoothstep(-.1, .06, mu);
    // Clouds: where the ray crosses the cloud layer, their thickness, and the shade they drop on the ground.
    float cd = 0., cSun = 0.; Geo gc = g; vec3 pc = p; float Rc = R + HC, discC = Rc*Rc - pp*pp;
    float cvis = uCloudVis*smoothstep(0., 3., uAlt - HC);
    if (cvis > 0. && discC > 0.) { float t = tc - sqrt(discC); pc = o + d*max(t,0.); gc = geo(pc, d, max(t,0.)*uPix); cd = cloudAt(gc, fp, 1.)*cvis; }
    vec3 toSun = uSun - n*mu;                                      // along the ground toward the Sun
    float shade = 0.;
    if (dayF > 0. && cvis > 0.) { Geo gs = geo(p + toSun*min(HC/max(mu,.12), 45.), d, fp); shade = cloudAt(gs, fp, 2.)*cvis; }
    // Ground in sunlight.
    vec3 ts = sunT(0., mu); ts = mix(vec3(dot(ts, vec3(.3,.55,.15))), ts, .55);
    vec3 ground = 1.8*alb*ts*max(mu,0.)*(1. - .65*shade)*mix(1.05, .8, wet) + alb*vec3(.05,.08,.15)*dayF*.6;
    vec3 h = normalize(uSun - d); float nh = max(dot(n,h),0.), nv = max(mv,.05);
    float rough = .032 + .02*vnoise(g.e*R/60.), D = rough/(PI*pow(nh*nh*(rough-1.)+1., 2.));
    float F = .02 + .98*pow(1. - max(dot(-d,h),0.), 5.);
    ground += wet*ts*min(D*F/(4.*nv*max(mu,.08)), 1.2)*max(mu,0.)*3.*(1. - shade);
    // Ground at night: faint blue light on land, nearly black sea.
    vec3 land = vec3(.0075,.0125,.026) + dot(alb,vec3(.3,.6,.1))*vec3(.085,.12,.2);
    vec3 moonlit = mix(land, vec3(.0021,.0048,.0135), wet);
    // Close to Tokyo the picture is exposed for its bright lamps, so unlit land sinks to the darkness of the city scene (wide and gradual: no edge where that scene ends).
    float dusk = 1. - (1. - smoothstep(420., 1300., uAlt))*(1. - smoothstep(60., 420., length(p - vec3(0.,0.,R)) + 60.*(vnoise(g.e*R/70.) - .5)));
    ground += moonlit*mix(.13, 1., dusk)*(1. - dayF*.8)*(1. + .6*smoothstep(3000., 30000., uAlt));
    // City lamps, warm white. The thinner the cloud above, the sharper they show.
    float street = 1.;
    if (fp < 2.) {                                               // finer than the data: broad districts only (dots read as static)
      vec3 q = g.e*R; street = mix(1., .7 + .6*(vnoise(q/6.)*.65 + vnoise(q/1.9 + 3.)*.35), smoothstep(2., .3, fp)); }
    Geo gs_ = softer(g, pp/(abs(b)*uPix), mv);
    float v = lampMap(gs_, uLampBlur), vb = lampMap(g, 14.);
    float e = pow(v, 2.6)*3.4 + pow(vb, 2.4)*.42;
    float farK = smoothstep(3000., 30000., uAlt);
    e *= 1. + 1.75*farK;                 // far away the lamps are tiny: keep them readable
    float nearTokyo = smoothstep(120., 30., length(p - vec3(0.,0.,R)));
    float cityFine = .55 + .9*vnoise(g.e*R/9. + 5.);
    // The night map is burnt out over big cities. Grade them by the light within about 30 km: bright centre, quieter suburbs.
    float core = cubic(world, vec2(g.ll.x/(2.*PI)+.5, g.ll.y/PI+.5), 2.);
    e *= mix(1., mix(.34, 1.7, smoothstep(.22, .92, core)), smoothstep(.10, .30, core));
    e *= mix(1., cityFine, .8*smoothstep(.55, .75, v));
    if (uAlt < 4000.) e *= lampsNear(p.xy, uAlt);
    e *= mix(1., mix(.3, 1., smoothstep(80., 500., uAlt)), nearTokyo);   // calm where the city scene draws its own streets
    e *= mix(1., mix(.3, 1., smoothstep(1., 90., uAlt)), nearTokyo);   // darker still in the last kilometres
    vec3 lampCol = mix(vec3(1.,.70,.40), vec3(1.,.89,.72), .55*smoothstep(.15,.65,v) + .45*smoothstep(.2,.8,core));
    ground += lampCol*e*street*night*(1. - .75*cd);
    ground += vec3(1.,.74,.48)*pow(vb,2.)*cd*.3*night;
    // Cloud layer on top.
    if (cd > 0.) {
      vec3 cn = normalize(pc); float muc = dot(cn, uSun);
      vec3 tc_ = sunT(HC, muc); tc_ = mix(vec3(dot(tc_, vec3(.3,.55,.15))), tc_, .5);
      vec3 cLight = tc_*max(muc + .03, 0.)*1.7 + tc_*vec3(.040,.024,.016)*smoothstep(-.16,.05,muc)*smoothstep(.36,.02,muc);
      float self = 1.;
      if (muc > -.1) { Geo gs = geo(pc + (uSun - cn*muc)*18., d, fp); self = clamp(1.05 - (cloudAt(gs, fp, 1.) - cd)*1.3, .35, 1.35); }
      vec3 cc = cLight*.92*self + vec3(.06,.1,.2)*smoothstep(-.18,.15,muc)*.5 + vec3(.0062,.0094,.0175)*(.55 + .7*cd);
      float glow = lampMap(gc, 28.);
      cc += vec3(1.,.68,.4)*pow(glow,2.)*.85*night*(.35 + .65*cd);   // lit from below by the cities
      float a = 1. - exp(-cd*cd*3.2 - cd*.5); ground = mix(ground, cc, a*.93);
    }
    ground += vec3(.004,.010,.030)*exp(-pow((mu + .07)/.11, 2.))*(1. + 1.5*cd);
    col = ground*cov; alpha = cov;
  }
  // Air: single scattering along the ray, plus a little light scattered more than once.
  float half_ = sqrt(max(outer*outer - pp*pp, 0.)), t0 = max(tc - half_, 0.), t1 = min(tc + half_, hit ? tg : 1e9);
  if (t1 > t0) {
    float c = dot(d, uSun), pr = 3./(16.*PI)*(1.+c*c), gg = .76, pm = 3./(8.*PI)*((1.-gg*gg)*(1.+c*c))/((2.+gg*gg)*pow(1.+gg*gg-2.*gg*c, 1.5));
    const int N = 40; float len = t1 - t0, ds = len/float(N); vec3 od = vec3(0.), L = vec3(0.);
    for (int i=0;i<N;i++){
      float s = t0 + (float(i)+.5)*ds; vec3 p = o + d*s; float r = length(p), h = r - R;
      vec3 den = densities(h)*ds; od += den*.5;
      float mu = dot(p/r, uSun); vec3 ts = sunT(h, mu), tv = extinct(od);
      L += tv*ts*(BR*den.x*pr + vec3(BM*den.y*pm*.7))*PI*2.6;
      L += tv*BR*den.x*.022*smoothstep(-.16, .25, mu);
      od += den*.5;
    }
    vec3 T = extinct(od); float a = 1. - dot(T, vec3(.3,.45,.25));
    col = col*T + L; alpha = 1. - (1. - alpha)*(1. - a);
  }
  // Airglow: a faint green skin about 95 km up, seen only edge-on.
  if (tc > 0.) {
    float path = 0.;
    for (int i=0;i<4;i++){ float r1 = R + 88. + float(i)*2.2, r2 = r1 + 6.; path += sqrt(max(r2*r2-pp*pp,0.)) - sqrt(max(r1*r1-pp*pp,0.)); }
    vec3 q = o + d*tc; float night = 1. - smoothstep(-.25, .05, dot(normalize(q), uSun));
    float wide = sqrt(max((R+112.)*(R+112.)-pp*pp,0.)) - sqrt(max((R+74.)*(R+74.)-pp*pp,0.));
    float uneven = .45 + 1.1*vnoise(normalize(q)*5.5 + 2.);
    col += vec3(.20,1.,.52)*(path*1.6e-5 + wide*1.3e-5)*uneven*night*(hit ? .35 : 1.);
  }
  return vec4(col, alpha);
}
void main(){
  // On the move: melted into the neighbouring moments, like the Moon. On the way home the globe swells instead, so its edge is drawn out from the centre.
  vec3 d = normalize(vRay), s = uSmear, c = normalize(-uO), side = d/max(dot(d,c), .05) - c, ex = dFdx(d), ey = dFdy(d);
  float a = length(cross(uO, d))/R, rim = uSteady*smoothstep(.80, .97, a)*(1. - smoothstep(1.10, 1.25, a)); s += side*uGrow*rim;
  // The lit air at the edge can be thinner than a pixel: there every pixel is sampled in several places.
  float n = clamp(ceil(length(s)/uPix*2.5), rim > 0. ? 9. : 1., 20.), w = 0.; vec4 sum = vec4(0.);
  vec4 out_ = vec4(vec3(uGain), uCover)*uFade;
  if (n < 2.) { frag = picture(d)*out_; return; }
  for (float k=0.; k<n; k++) { float x = ((k + .5)/n)*2. - 1., a = 1. - abs(x) + 1e-3; vec2 q = (fract(vec2(.7549, .5698)*(k + 1.)) - .5)*min(rim*4., 1.); sum += picture(normalize(d + s*x*1.1 + ex*q.x + ey*q.y))*a; w += a; }
  frag = sum/w*out_;
}`;

const MOON = `
uniform sampler2D map, height; uniform vec3 uC, uX, uY, uZ, uSun, uSmear; uniform float uPix, uGain, uFade;
const float R = 1737.4, PI = 3.14159265;
float H(vec2 uv){ return textureLod(height, uv, 0.).r; }
vec4 moon(vec3 d){
  float tc = dot(uC, d); vec3 perp = d*tc - uC; float pp = length(perp);
  float fp = max(tc - R, 1.)*uPix, cov = tc > 0. ? clamp((R - pp)/fp + .5, 0., 1.) : 0.;
  if (cov <= 0.) return vec4(0.);
  float t = tc - sqrt(max(R*R - pp*pp, 0.)); vec3 n = normalize(d*t - uC);
  vec3 b = vec3(dot(n,uX), dot(n,uY), dot(n,uZ));
  float lat = asin(clamp(b.z,-1.,1.)), lon = atan(b.y, b.x); vec2 uv = vec2(lon/(2.*PI)+.5, lat/PI+.5);
  vec3 east = normalize(uY*cos(lon) - uX*sin(lon)), north = cross(n, east);
  vec2 e = vec2(1./1024., 1./512.)*max(1., fp/12.);
  float dx = (H(uv+vec2(e.x,0.)) - H(uv-vec2(e.x,0.))) / (4.*PI*R*e.x*max(cos(lat),.1));
  float dy = (H(uv+vec2(0.,e.y)) - H(uv-vec2(0.,e.y))) / (2.*PI*R*e.y);
  vec3 nb = normalize(n - (east*dx + north*dy)*2.2);
  float lod = max(0., log2(fp/5.3));
  vec3 alb = textureLod(map, uv, lod).rgb;
  float mu0 = max(dot(nb, uSun), 0.)*smoothstep(-.04,.08,dot(n,uSun)), mv = max(dot(n,-d), .05);
  vec3 col = alb*3.2*(1.6*mu0/(mu0+mv+1e-4) + .9*mu0)*.55 + alb*vec3(.009,.010,.012);
  return vec4(col*uGain*cov, cov);
}
void main(){
  // Drawn out along its movement over the steps to both neighbouring moments, fading toward the ends, so the moments melt together.
  vec3 d = normalize(vRay); float n = clamp(ceil(length(uSmear)/uPix*3.), 1., 40.), w = 0.; vec4 sum = vec4(0.);
  for (float k=0.; k<n; k++) { float x = ((k + .5)/n)*2. - 1., a = 1. - abs(x) + 1e-3; sum += moon(normalize(d + uSmear*x*1.1))*a; w += a; }
  frag = sum/w*uFade;
}`;

/** Lunar heights: raw 16-bit, half-metre steps above 1727.4 km, rows from north to south. */
async function moonHeight() {
  const raw = new Uint16Array(await (await fetch('/assets/large/planets/moon-height.bin')).arrayBuffer()), w = 2048, h = 1024, f = new Uint16Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f[(h - 1 - y) * w + x] = THREE.DataUtils.toHalfFloat(raw[y * w + x] * 0.0005 - 10);
  const t = new THREE.DataTexture(f, w, h, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

export async function create(engine) {
  const L = '/assets/large/planets/';
  const [japan, world, day, water, clouds, moonMap, height] = await Promise.all([
    texture(L + 'night-japan.jpg', { colour: true, wrap: false }), texture(L + 'night-world.jpg', { colour: true }), texture('/assets/raw/planets/8k_earth_daymap.jpg'),
    texture(L + 'water.jpg', { red: true }), texture(L + 'clouds.jpg', { red: true }), texture(L + 'moon.jpg', { colour: true }), moonHeight()]);
  const lut = new THREE.WebGLRenderTarget(256, 64, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const lutMat = rayMaterial(LUT, {}); lutMat.blending = THREE.NoBlending; engine.pass(lutMat, lut);
  const u = v => ({ value: v }), V = () => new THREE.Vector3();
  const sunE = enuOf(norm(sub(ANCHORS.sun, ANCHORS.earth)));
  const earth = rayMaterial(EARTH, { lut: u(lut.texture), japan: u(japan), world: u(world), day: u(day), water: u(water), clouds: u(clouds), uO: u(V()), uSun: u(V().set(...sunE)), uAlt: u(1), uFade: u(1), uDot: u(0), uCloudVis: u(1), uLampBlur: u(1), uZoom: u(0), uGrow: u(0), uSteady: u(0), uCover: u(1), uGain: u(1), uSmear: u(V()) });
  // The Moon keeps one face to the Earth.
  const mx = norm(sub(ANCHORS.earth, ANCHORS.moon)), mz = norm(sub(ECL_NORTH, mul(mx, dot(ECL_NORTH, mx)))), my = cross(mz, mx);
  const moon = rayMaterial(MOON, { map: u(moonMap), height: u(height), uC: u(V()), uX: u(V().set(...mx)), uY: u(V().set(...my)), uZ: u(V().set(...mz)), uSun: u(V().set(...norm(sub(ANCHORS.sun, ANCHORS.moon)))), uSmear: u(V()), uGain: u(1), uFade: u(1) });
  // Leaving for Mars: held in the picture, shrinking, while the camera turns (the Moon goes with it). It passes below the next title, not through it.
  const away = leave(9.25, s => rel(s, 'earth'), R_EARTH, [[9.7, 805, 478, 135], [10.15, 505, 456, 48], [10.45, 275, 446, 17], [10.6, 128, 441, 9.5], [10.8, -90, 435, 5]]);
  const moon0 = onScreen(away.s0, rel(away.s0, 'moon'), 1737.4e3);
  /** Where the Moon's picture is for a camera state: m = the vector it is drawn from, at = where it appears, q = ray turn. */
  const moonAt = s => {
    const t = s.t; if (!(t > away.te && t < 50 && moon0)) { const v = rel(s, 'moon'); return { m: v, q: null, at: v }; }
    const st = away(s), k = st.p[2] / away.p0[2], p = [st.p[0] + (moon0[0] - away.p0[0]) * k, st.p[1] + (moon0[1] - away.p0[1]) * k];   // the same picture, scaled about the Earth
    const a = leave(9.25, x => rel(x, 'moon'), 1737.4e3, [[t, p[0], p[1], moon0[2] * k], [t + 1, p[0], p[1], moon0[2] * k]])(s);
    return { m: a.seen, q: a.q, at: a.v };
  };
  const inCamera = (t, at) => { const s = state(t); return quatApply(quatInv(s.q), norm(at(s))); };
  /** How far something moves over the screen from one blended moment to the next, as a change of ray direction. at(state) = where it appears. */
  const smear = (ctx, at, q) => { const h = SHUTTER / 120 / ctx.count, a = inCamera(ctx.t - h, at), b = inCamera(ctx.t + h, at), d = quatApply(ctx.state.q, sub(b, a)); return q ? quatApply(q, d) : d; };
  /** Near the ground the climb zone closes its shutter, or its streets would blur to mush. Where the two zones overlap this one must
   *  do the same, or its streaked lamps stick out past the sharp ones as a brown hem. Returns the moment to draw and how far the shutter is open. */
  const shutter = ctx => {
    const alt = (len(ctx.rel('earth')) - R_EARTH) / 1e3, open = smooth(Math.log(2500), Math.log(8000), Math.log(Math.max(alt, 1))), mid = ctx.frame / 60, off = ctx.t - mid;
    if (open >= 1 || Math.abs(off) < 1e-7) return { ctx, open: 1 };
    const shut = (moments(engine, ctx, 1)[0].t - mid) / off, k = shut + (1 - shut) * open;
    return { ctx: engine.context(mid + off * k, ctx.frame, ctx.sub, ctx.count), open: k };
  };
  return {
    render(full) {
      const { ctx, open } = shutter(full);
      const t = ctx.t, fade = t < 50 ? smooth(5.0, 5.5, t) : 1 - smooth(95.05, 95.38, t);
      const gone = t > away.te && t < 50, st = gone ? away(ctx.state) : null;
      const c = st ? st.seen : ctx.rel('earth'), dist = len(c), alt = (dist - R_EARTH) / 1e3, focal = 0.5 * ctx.height / Math.tan(ctx.fov * DEG / 2), rpx = focal * R_EARTH / dist;
      const moving = gone || (t > 50 && rpx < 2 * ctx.height);
      const here = moonAt(ctx.state), m = here.m, mq = here.q, mAt = here.at;
      const mpx = focal * 1737.4e3 / len(m);
      // not when it is behind the Earth: the globe fades out near the ground and the Moon would show through
      const hidden = len(m) > dist && Math.acos(clamp(dot(norm(mq ? mAt : m), norm(c)), -1, 1)) < Math.asin(Math.min(R_EARTH / dist, 1));
      if (mpx > 0.6 && !hidden) { aim(moon, ctx, null, mq, moving);
        moon.uniforms.uSmear.value.set(...smear(ctx, s => moonAt(s).at, mq)); moon.uniforms.uFade.value = t > 50 ? 0 : smooth(1.2, 2.6, mpx * 1080 / ctx.height);      // not on the way home: it is placed by eye for the shot at 8.65 s and would fly out beside its path, which is drawn true (deep.js)      // too small to show a shape: it goes quietly
         moon.uniforms.uGain.value = 1 + 1.6 * (1 - smooth(9, 30, mpx)); moon.uniforms.uC.value.set(m[0] / 1e3, m[1] / 1e3, m[2] / 1e3); engine.pass(moon, ctx.target); }
      const e = earth.uniforms, o = enuOf(c);
      aim(earth, ctx, [EAST, NORTH, UP], st?.q, moving); e.uSteady.value = moving ? 1 : 0; e.uO.value.set(-o[0] / 1e3, -o[1] / 1e3, -o[2] / 1e3); e.uAlt.value = alt; e.uLampBlur.value = 1 + 1.4 * smooth(92.6, 93.0, t) * (1 - smooth(93.68, 93.9, t));
      // Coming home the globe takes over from the bright star that stands for it (deep.js) as it grows from 2.5 to 9 px.
      // The star's glow is glare in the lens, so it lies over the small globe instead of being cut out by it (uCover), and the
      // picture stays exposed for the dim globe until the city lamps are large enough to carry it (uGain).
      const home = t > 50, px = rpx * 1080 / ctx.height; e.uFade.value = fade * (home ? smooth(2.5, 9, px) : 1);
      e.uCover.value = home ? smooth(14, 52, px) : 1; e.uGain.value = home ? 1 + 0.9 * smooth(22, 75, px) * (1 - smooth(140, 420, px)) : 1;
      e.uDot.value = rpx < 1.6 ? clamp(rpx * rpx * 0.5, 0.12, 0.6) * smooth(0, 0.05, rpx) : 0;
      e.uSmear.value.set(...(gone && rpx > 3 ? enuOf(smear(ctx, s => away(s).v, st.q)) : [0, 0, 0]));
      const h = SHUTTER / 120, d0 = len(rel(state(Math.max(t - h, 0)), 'earth')), d1 = len(rel(state(Math.min(t + h, 96.99)), 'earth'));
      const edge = d => R_EARTH / Math.sqrt(Math.max(d * d - R_EARTH * R_EARTH, 1)); e.uGrow.value = t > 50 && rpx < 2 * ctx.height ? Math.abs(Math.log(edge(d1) / edge(d0))) / ctx.count * open : 0;
      e.uZoom.value = gone ? 0 : Math.abs(Math.log(d1 / d0)) / ctx.count * open;          // how much the picture grows or shrinks between two blended moments
      if (fade > 0 && (rpx >= 1.6 || rpx > 0.001)) engine.pass(earth, ctx.target);
      // the leader ends on the globe's edge, as it really appears
      const at = st ? st.v : c, pr = ctx.project(at), rim = focal * R_EARTH / Math.sqrt(Math.max(dist * dist - R_EARTH * R_EARTH, 1)) * 1080 / ctx.height;
      if (pr && rim > 24) {                        // the display starts its line 20 px out from the point we give it
        const kx = 1170 - pr[0], ky = 754 - pr[1], d = Math.hypot(kx, ky) || 1, e = Math.min(rim, d - 8) - 20;       // 1170, 754: where this title's line bends
        ctx.labelPx('earth', pr[0] + kx / d * e, pr[1] + ky / d * e, 0.001);
      } else ctx.label('earth', at, R_EARTH); ctx.label('moon', mAt, 1737.4e3);
    },
    dispose() { for (const x of [japan, world, day, water, clouds, moonMap, height, lut, earth, moon, lutMat]) x.dispose(); },
  };
}
