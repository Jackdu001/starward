// One shader for every round body: traced per pixel as a flattened sphere, with rings and haze where they belong.
import * as THREE from 'three';
import { rayMaterial, aim, NOISE } from './earth-ray.js';
import { DEG, clamp, len } from '../core/math.js';

export const KIND = { mars: 0, venus: 1, jupiter: 2, saturn: 3, uranus: 4, neptune: 5, pluto: 6, charon: 7 };

const FRAG = `${NOISE}
uniform sampler2D map, ring; uniform vec3 uC, uSun, uDot3; uniform mat3 uBody; uniform float uPix, uFlat, uFade, uDot, uRing; uniform int uKind;
const float PI = 3.14159265;
const vec2 SPOT = vec2(.365, .389);                 // the Great Red Spot on the Jupiter map

// Craters: one possible pit per cell. Returns (height, gradient).
vec4 craters(vec3 p, float seed){
  vec3 i = floor(p - .5); vec4 sum = vec4(0.);
  for (int z=0; z<2; z++) for (int y=0; y<2; y++) for (int x=0; x<2; x++){
    vec3 c = i + vec3(x,y,z); float h = hash13(c + seed); if (h < .35) continue;
    vec3 o = c + .5 + (vec3(hash13(c+seed+1.7), hash13(c+seed+9.2), hash13(c+seed+4.4)) - .5)*.6;
    // many small, few large; most are old and worn, with hardly any rim left
    float rad = .10 + .38*pow(hash13(c+seed+2.9), 4.), age = pow(hash13(c+seed+6.3), 1.6); vec3 d = p - o; float l = length(d), q = l/rad*(1. + .22*(vnoise(p*2.6/rad*.35 + seed) - .5)); if (q > 1.6) continue;
    float deep = .22 + .78*age, bowl = q < 1. ? q*q - 1. : 0., rim = .42*age*exp(-pow((q-1.)/.24, 2.));
    float dh = (q < 1. ? 2.*q : 0.) - rim*2.*(q-1.)/.0576;
    sum += vec4((bowl + rim)*rad, dh * d/max(l,1e-4))*deep;
  }
  return sum; }

// Pluto's haze, seen edge-on: one smooth glow that thins with height. Inside it lie many faint layers, unevenly spaced, that
// strengthen, thin out and merge along the edge. h = height in radii, up = the place on the globe below.
float haze(float h, vec3 up, float fp){
  float lift = .010*(vnoise(up*2.3 + 5.) - .5), z = h + lift, soft = smoothstep(.011, .004, fp);
  float a = vnoise(vec3(z*58., up.xy*1.3)) - .5, b = vnoise(vec3(z*131. + 9., up.yz*2.1)) - .5, here = .35 + 1.1*vnoise(up*3.1 + 20.);
  float layers = 1. + (a*.62*here + b*.42*(1.3 - .8*here))*soft*smoothstep(0., .012, h)*smoothstep(.17, .07, h);
  return (.85*exp(-h/.038) + .15*exp(-h/.085))*layers*smoothstep(.30, .16, h); }

float ringAlpha(float r, out vec3 colour){
  float u = (r*60268. - 74050.)/66450.; colour = vec3(0.);
  if (u <= 0. || u >= 1.) return 0.;
  float w = max(fwidth(u), 1./8192.); vec4 t = textureGrad(ring, vec2(u,.5), vec2(w,0.), vec2(0.));
  colour = pow(t.rgb, vec3(2.2)); colour = mix(vec3(dot(colour, vec3(.3,.6,.1))), colour, .4)*vec3(1.05,1.,.92);
  float inner = 1. - smoothstep(.2, .28, u); colour = mix(colour, vec3(.16,.135,.11), inner*.7); return t.a*(1. - .5*inner);
}

// Distance along the ray to the flattened globe in body space (equator radius 1); d need not be unit length.
vec3 squash(vec3 v){ return vec3(v.xy, v.z/uFlat); }
bool shadowed(vec3 p, vec3 L){ vec3 o = squash(p), d = squash(L); float a = dot(d,d), t = -dot(o,d)/a; vec3 q = o + d*t; return t > 0. && dot(q,q) < 1.; }

vec3 surface(vec3 p, vec3 n, vec3 V, vec3 L, float fp){
  float lat = asin(clamp(normalize(p).z, -1., 1.)), lon = atan(p.y, p.x);
  vec2 uv = vec2(lon/(2.*PI) + .5, lat/PI + .5);
  float ci = max(dot(n,V), .12);
  vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
  if (length(dx) > .05 || length(dy) > .05) { dx = vec2(fp/(2.*PI)/ci, 0.); dy = vec2(0., fp/PI/ci); }
  vec3 tex = textureGrad(map, uv, dx, dy).rgb;
  float mu0 = dot(n, L), mu = max(dot(n,V), 0.);
  vec3 east = normalize(vec3(-p.y, p.x, 0.) + vec3(1e-6)), north = cross(n, east);
  float day = max(mu0, 0.);
  float lambert = smoothstep(-.10, .28, mu0)*day;
  float limb = pow(max(mu,0.), .32);                    // deep gas atmospheres darken toward the edge
  vec3 res = vec3(0.);
  if (uKind == 0) {                                   // Mars: butterscotch, thin dusty air, small ice cap
    vec3 alb = pow(tex, vec3(2.2));
    float g = dot(textureGrad(map, uv + vec2(.0006,0.), dx, dy).rgb - textureGrad(map, uv - vec2(.0006,0.), dx, dy).rgb, vec3(.33));
    float h = dot(textureGrad(map, uv + vec2(0.,.0012), dx, dy).rgb - textureGrad(map, uv - vec2(0.,.0012), dx, dy).rgb, vec3(.33));
    float ice = smoothstep(1.23, 1.33, lat + (vnoise(p*14.)-.5)*.22 + (vnoise(p*50.)-.5)*.09);
    vec4 cr = craters(p*21., 3.), cr2 = craters(p*58., 8.);
    float rough = (1. - ice)*(.25 + .75*smoothstep(.35, .62, vnoise(p*3.1 + 2.)*.7 + vnoise(p*8.)*.3))*mix(.45, 1., smoothstep(.02, .32, mu0));      // old cratered highlands, smooth plains
    vec3 g3 = (cr.yzw*.085 + cr2.yzw*.045*smoothstep(.006, .002, fp))*rough;
    float broad = dot(textureGrad(map, uv, dx*7., dy*7.).rgb, vec3(.33)); alb *= pow(clamp(dot(tex, vec3(.33))/max(broad, .05), .65, 1.4), mix(.9, .55, ice));          // crisper dust streaks
    vec3 nb = normalize(n - (east*g + north*h)*2.2*(1. - .9*ice) - (g3 - n*dot(g3,n))*1.4);
    float vast = dot(textureGrad(map, uv, dx*45., dy*45.).rgb, vec3(.33)); alb *= 1. + (clamp(pow(broad/max(vast, .05), 1.6), .7, 1.4) - 1.)*(1. - ice);          // the map's own streaks and stains, stronger
    float fine = mix(.5, vnoise(p*140.), smoothstep(.007,.003,fp))*.7 + mix(.5, vnoise(p*300.), smoothstep(.003,.0012,fp))*.3;
    alb *= (.84 + .32*fine) * vec3(1.02, 1.0, .86);
    alb = mix(vec3(dot(alb, vec3(.3,.6,.1))), alb, .61)*vec3(.90,1.17,.79);
    alb *= pow(dot(alb, vec3(.3,.6,.1))/.19, .28);                                  // a little more contrast
    alb *= .90 + .20*smoothstep(.25,.75, vnoise(p*7. + vnoise(p*19.))*.65 + vnoise(p*31.)*.35);
    alb = mix(alb, vec3(.58,.54,.5)*(.7 + .6*vnoise(p*38.))*(.85 + .3*fine), ice*.93);
    float l = max(dot(nb,L), 0.)*smoothstep(-.08,.12,mu0);
    vec3 col = alb*pow(max(l,0.), .9)*pow(mu+.05, .10)*1.52;
    // Thin water-ice cloud: wisps drawn out along the wind, gathered over the high ground in the west and round the cap.
    vec3 w3 = vec3(p.xy*3.2, p.z*8.) + .55*vec3(vnoise(p*5.), vnoise(p*5. + 9.), vnoise(p*5. + 17.));
    float wisp = vnoise(w3)*.5 + vnoise(w3*2.3 + 3.)*.27 + vnoise(w3*5.7 + 8.)*.15 + vnoise(w3*13.)*.08;
    float cloud = smoothstep(.50, .78, wisp + .16*pow(1. - mu, 1.5) + .10*smoothstep(.55, 1., lat) - .06)*(1. - ice);
    col = mix(col, vec3(.62,.60,.58)*pow(max(mu0, 0.), .8), cloud*.30);
    float air = pow(1. - mu, 2.6);
    col = mix(col, vec3(.42,.34,.20)*smoothstep(-.12,.5,mu0)*.75, air*.6);
    col += vec3(.16,.22,.36)*pow(1.-mu, 7.)*smoothstep(-.1,.4,mu0)*.35;
    res = col; }
  else if (uKind == 1) {                                   // Venus: a soft, pale cream cloud ball
    vec3 q = p + .09*vec3(vnoise(p*3.), vnoise(p*3.+7.), vnoise(p*3.+13.));
    float band = vnoise(vec3(q.xy*2.2, q.z*9.))*.6 + vnoise(vec3(q.xy*6., q.z*22.))*.4;
    float t = dot(tex, vec3(.3,.6,.1));
    float an = atan(p.y, p.x) + 2.6*abs(p.z) + .5*vnoise(p*4.);                        // bands swept into a sideways V
    float chev = vnoise(vec3(cos(an)*1.6, sin(an)*1.6, abs(p.z)*5.5) + 4.)*.7 + vnoise(vec3(cos(an)*4., sin(an)*4., p.z*14.))*.3;
    vec3 alb = vec3(.80,.72,.52) * (.90 + .14*band + .18*(t-.55));
    alb *= mix(vec3(.82,.81,.83), vec3(1.08,1.07,1.04), smoothstep(.3,.72,chev));
    float soft = smoothstep(-.14, .9, mu0);
    res = alb*pow(soft, 1.1)*(.34 + .70*pow(mu,.6))*1.3 + vec3(.2,.19,.16)*pow(1.-mu,4.)*smoothstep(-.15,.4,mu0); }
  else if (uKind == 2 || uKind == 3) {
    vec3 alb = pow(tex, vec3(2.2));
    if (uKind == 2) { float l = dot(alb, vec3(.3,.6,.1)); alb = max(mix(vec3(l), alb, .92), 0.)*vec3(1.05,.99,.91);
      vec2 spot = (uv - SPOT)/vec2(.022,.030); spot.x -= floor(spot.x*.022 + .5)/.022;
      alb *= mix(vec3(1.), vec3(.95,.66,.55), exp(-pow(dot(spot,spot), 2.))); }
    else { float l = dot(alb, vec3(.3,.6,.1)); alb = mix(vec3(l), alb, .85)*vec3(1.06,1.,.86); }
    alb *= .93 + .14*vnoise(vec3(p.xy*9., p.z*70.) + vnoise(p*14.)*1.5);
    vec3 col = alb*lambert*limb*2.3;
    res = col + vec3(.05,.07,.1)*pow(1.-mu,3.)*smoothstep(0.,.5,mu0)*.5 + alb*vec3(.011,.012,.014)*(1. - smoothstep(-.1,.25,mu0)); }
  else if (uKind == 4 || uKind == 5) {                       // ice giants: both pale; Neptune only a shade bluer
    float t = dot(tex, vec3(.3,.6,.1));
    float bands = vnoise(vec3(p.z*11., 2., 3.))*.6 + vnoise(vec3(p.z*29., 7., 1.) + p*2.)*.4;
    vec3 alb = uKind == 4 ? vec3(.40,.66,.70)*(.95 + .09*bands) : vec3(.30,.54,.74)*(.9 + .18*bands);
    if (uKind == 5) alb *= 1. + .5*(t - dot(textureLod(map, uv, 6.).rgb, vec3(.3,.6,.1)));
    alb = mix(alb, vec3(.62,.74,.76), smoothstep(.7, 1.25, abs(lat))*(uKind == 4 ? .55 : .15));
    vec3 col = alb*lambert*pow(max(mu,0.), .45)*1.6;
    res = col + vec3(.12,.2,.3)*pow(1.-mu,3.)*smoothstep(0.,.4,mu0)*.5 + alb*vec3(.012,.014,.018)*(1. - smoothstep(-.1,.25,mu0)); }
  else if (uKind == 6) {                               // Pluto: New Horizons colour, with relief
    float seen = 1. - .7*max(smoothstep(-.52, -.70, lat), smoothstep(-.30, -.46, lat)*smoothstep(.62, .34, mu));                            // the far south was never photographed close up: no false relief there
    tex = mix(tex, textureGrad(map, uv, dx*7., dy*7.).rgb, (1. - seen)*.9);
    vec3 alb = pow(tex, vec3(2.2))*1.35;                                          // the map's colours are strengthened: bring them back to what an eye would see
    float grey = dot(alb, vec3(.3,.6,.1)); alb = max(mix(vec3(grey), alb, .47), 0.); alb *= mix(vec3(1.02,1.,.90), vec3(1.), smoothstep(.10, .42, grey));
    vec2 e = vec2(1./4096., 0.)*max(1., fp/.0016);
    float g = dot(textureGrad(map, uv + e, dx, dy).rgb - textureGrad(map, uv - e, dx, dy).rgb, vec3(.33));
    float h = dot(textureGrad(map, uv + e.yx*2., dx, dy).rgb - textureGrad(map, uv - e.yx*2., dx, dy).rgb, vec3(.33));
    float smoothIce = smoothstep(.62,.74, dot(textureLod(map, uv, 5.).rgb, vec3(.33)));
    vec4 c1 = craters(p*17., 11.), c2 = craters(p*46., 5.);
    vec3 g3 = (c1.yzw*.09 + c2.yzw*.07*smoothstep(.01,.003,fp))*(1. - smoothIce);
    vec3 nb = normalize(n - (east*g + north*h)*1.6*seen - (g3 - n*dot(g3,n)));
    float l = max(dot(nb,L), 0.)*smoothstep(-.10,.24,mu0);
    alb *= .94 + .12*vnoise(p*230.);
    vec3 col = alb*mix(vec3(1.), vec3(.62,.62,.62) + .38*smoothstep(.0,.5,mu), 1. - seen)*(1.3*l/(l+mu+.05) + .55*l)*.95;
    col += vec3(.10,.15,.26)*pow(1.-mu, 4.)*smoothstep(-.1,.5,mu0)*.20;
    col += (.25 + alb)*vec3(.013,.016,.023)*smoothstep(-.34, .02, mu0)*smoothstep(.40, .05, mu0);              // past the day's edge the sunlit haze still lights the ground
    res = col + alb*vec3(.024,.030,.042)*(.35 + .65*mu)*(1. - .7*smoothstep(-.35,.35,mu0)); }
  else {                                               // Charon: grey, cratered, with a dull reddish cap on the pole and a long rift.
  vec4 c1 = craters(p*5., 21.), c2 = craters(p*13., 31.), c3 = craters(p*34., 41.);
  vec3 g3 = c1.yzw*.16 + c2.yzw*.11 + c3.yzw*.07*smoothstep(.02,.006,fp);
  vec3 nb = normalize(n - (g3 - n*dot(g3,n)));
  float tone = .5*vnoise(p*3.+4.) + .3*vnoise(p*11.) + .2*vnoise(p*37.);
  vec3 alb = vec3(.29,.285,.28)*(.62 + .75*tone) + c2.x*.15;
  float rift = exp(-pow((p.z + .12 + .12*vnoise(p*4.) + .05*vnoise(p*17.))/.025, 2.));
  alb *= 1. - .4*rift;
  float cap = smoothstep(.62, 1.15, lat + (vnoise(p*5.)-.5)*.5 + (vnoise(p*19.)-.5)*.2);
  alb = mix(alb, vec3(.17,.075,.05), cap*.85);
  float l = max(dot(nb,L), 0.)*smoothstep(-.05,.1,mu0);
  res = alb*(1.3*l/(l+mu+.05) + .5*l)*1.1 + alb*.004; }
  return res; }

void main(){
  vec3 d = normalize(vRay);
  if (uDot > 0.) { float a = length(cross(d, normalize(uC)))/uPix; float k = dot(d, uC) > 0. ? exp(-a*a*1.1) : 0.; frag = vec4(uDot3*uDot*k, k*.6)*uFade; return; }
  vec3 ro = uBody*(-uC), rd = uBody*d, L = uBody*uSun;                  // body space
  vec3 o = squash(ro), s = squash(rd); float A = dot(s,s), tc = -dot(o,s)/A; vec3 q = o + s*tc; float pp = length(q);
  float fp = max(tc, 0.)*uPix, cov = tc > 0. ? clamp((1. - pp)/max(fp,1e-7) + .5, 0., 1.) : 0.;
  float t = tc - sqrt(max(1. - pp*pp, 0.)/A);
  vec3 col = vec3(0.); float alpha = 0., tHit = 1e9;
  if (cov > 0.) {
    vec3 p = ro + rd*t, n = normalize(vec3(p.xy, p.z/(uFlat*uFlat)));
    col = surface(p, n, -rd, L, fp);
    if (uRing > 0. && abs(L.z) > 1e-3) { float s2 = -p.z/L.z; if (s2 > 0.) { vec3 c; float a = ringAlpha(length(p.xy + L.xy*s2), c); col *= 1. - .9*min(a*1.25, 1.); } }
    col *= cov; alpha = cov; tHit = t;
  }
  // Haze standing just off the edge.
  if (tc > 0. && pp > 1.) {
    vec3 up = normalize(ro + rd*tc); float h = pp - 1., sunUp = smoothstep(-.25, .5, dot(up, L)), fwd = max(dot(normalize(rd), normalize(L)), 0.);
    vec3 hz = vec3(0.);
    if (uKind == 0) hz = vec3(.4,.3,.2)*exp(-h/.009)*sunUp*.28;
    if (uKind == 1) hz = vec3(.55,.5,.38)*exp(-h/.012)*sunUp*.6;
    if (uKind == 6) {                                  // brightest toward the Sun, bluer away from it
      vec3 across = L - rd*dot(L, rd)/dot(rd, rd);
      float side = length(across) > 1e-4 ? .5 + .5*dot(normalize(q), normalize(squash(across))) : .5;
      float back = pow(fwd, 2.);
      hz = mix(vec3(.17,.33,.72), vec3(.50,.63,.86), pow(side, 5.))*haze(h, up, fp)*(.035*sunUp + back*(.28 + 2.5*pow(side, 4.))); }
    col += hz*(1. - alpha);
  } else if (uKind == 6 && cov > 0.) {
    vec3 across = L - rd*dot(L, rd)/dot(rd, rd);
    float side = length(across) > 1e-4 ? .5 + .5*dot(normalize(q), normalize(squash(across))) : .5, back = pow(max(dot(normalize(rd),normalize(L)),0.), 2.);
    col += mix(vec3(.17,.33,.72), vec3(.50,.63,.86), pow(side, 5.))*back*(.28 + 2.5*pow(side, 4.))*(.42*exp(-(1. - pp)/.018) + .05*exp(-(1. - pp)/.10))*cov;      // the same air in front of the globe
  }
  // Rings: in front of or behind the globe.
  if (uRing > 0. && abs(rd.z) > 1e-5) {
    float tr = -ro.z/rd.z;
    if (tr > 0.) {
      vec3 p = ro + rd*tr, rc; float a = ringAlpha(length(p.xy), rc);
      if (a > 0.) {
        vec3 so = squash(p), sd = squash(L); float st = -dot(so,sd)/dot(sd,sd);
        float lit = st > 0. ? mix(.07, 1., smoothstep(.985, 1.025, length(so + sd*st))) : 1.;   // the globe's shadow, soft-edged
        bool sameSide = L.z*ro.z > 0.;
        float phase = .75 + .5*pow(max(dot(rd,L),0.), 6.);
        vec3 c = rc*vec3(1.08,1.,.9)*(sameSide ? 2.8 : .7)*lit*phase*(.55 + .45*abs(L.z));
        a = clamp(a*1.05, 0., 1.);
        if (tr < tHit) { col = col*(1.-a) + c*a; alpha = alpha*(1.-a) + a; }
        else { col += c*a*(1.-alpha); alpha += a*(1.-alpha); }
      }
    }
  }
  frag = vec4(col, alpha)*uFade;
}`;

const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;

/** kind: a KIND name. radius in metres (equator), flat = polar / equator, axes = body frame [X, Y, pole] in world. */
export function body(engine, kind, { radius, flat = 1, axes, sun, map = blank, ring = null, dot: tint = [0.8, 0.75, 0.7] }) {
  const [X, Y, Z] = axes;
  const mat = rayMaterial(FRAG, { map: { value: map }, ring: { value: ring ?? blank }, uC: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(...sun) },
    uBody: { value: new THREE.Matrix3().set(X[0], X[1], X[2], Y[0], Y[1], Y[2], Z[0], Z[1], Z[2]) }, uFlat: { value: flat }, uFade: { value: 1 }, uDot: { value: 0 }, uDot3: { value: new THREE.Vector3(...tint) },
    uRing: { value: ring ? 1 : 0 }, uKind: { value: KIND[kind] } });
  return {
    radius,
    /** rel = camera-relative centre in the same units as size (metres unless a size is given). */
    draw(ctx, rel, { fade = 1, size = radius, sunDir, q } = {}) {
      if (fade <= 0) return;
      const d = len(rel), px = 0.5 * ctx.height / Math.tan(ctx.fov * DEG / 2) * size / d;
      if (px < 0.002) return;
      aim(mat, ctx, null, q); const u = mat.uniforms;
      u.uC.value.set(rel[0] / size, rel[1] / size, rel[2] / size); u.uFade.value = fade;
      u.uDot.value = px < 1.4 ? clamp(Math.sqrt(px / 1.4), 0, 1) * 0.55 : 0;
      if (sunDir) u.uSun.value.set(...sunDir);
      engine.pass(mat, ctx.target);
    },
    dispose() { mat.dispose(); },
  };
}
