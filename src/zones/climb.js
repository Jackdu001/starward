// The climb from the street to orbit. Tokyo is several million separate lamps, each with its own place, colour and power,
// taken from the real streets and from a photograph made on the Space Station (tools/prepare-climb.mjs). Near the ground they are
// lamps with pools of light under them, between dark blocks; from high up they run together into that same photograph, and the
// Earth zone takes over from there. Unit: metres, local city axes.
import * as THREE from 'three';
import { rng, smooth, smoother, DEG } from '../core/math.js';
import { place, localCam } from './city-common.js';
import { QUAD_VS, rayUniforms, aimLocal, HAZE, DISTRICT, JAPAN, RE, moments, averager } from './climb-common.js';
import { clouds, cityLight, LIGHT_SPAN } from './climb-cloud.js';

const L = '/assets/large/city/', PEAK = 12, GAMMA = 2.6;          // the photo maps hold (light / PEAK) ^ (1 / GAMMA)
const SA = 2700, SB = 13500, MAPS = 3072;                        // the two maps of light pools: half their width in metres, and their pixels
const WIDE = 307200, WMID = 'vec2(-150000., -40200.)';            // the country map, 150 m a pixel: half its width, and its middle (east and south of the crossing)
const ROUND = 32000;                                             // separate lamps out to here

const COMMON = /* glsl */`uniform vec3 uCam; uniform float uT, uFocal, uGain, uLocal, uCrisp; uniform vec3 uWarm; uniform sampler2D uTokyo; varying vec3 vP; ${HAZE} ${DISTRICT}
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
vec3 photo(vec2 xz, float lod){ return textureLod(uTokyo, xz/${2 * LIGHT_SPAN}. + .5, lod).rgb; }
// From high up a short exposure keeps the bright streets and loses the dim ground between them.
float crisp(vec3 c){ return pow(clamp(dot(c, vec3(.25,.65,.1))/.45, .03, 2.), uCrisp); }
// Exposure. Low down, bright districts are held back towards the quiet ones, as an eye or a camera would do.
float expose(vec2 xz){ float e = dot(photo(xz, 4.), vec3(.25,.65,.1)); return uGain*district(e, uLocal); }`;
const WVS = `varying vec3 vP; void main(){ vP = position; vP.y -= dot(position.xz, position.xz)/(2.*${RE}.); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;
const SHARE = 0.45;                                              // part of a lamp's light that comes straight up; the rest lights the ground round it

const GROUND = /* glsl */`${JAPAN}
uniform sampler2D uPoolA, uPoolB, uWater, uMarble, uWide; uniform vec4 uWbox; uniform float uDots, uSolid, uFar, uDusk, uTail, uRoad, uHalo;
float cubic(vec2 uv, float lod){ vec2 s = vec2(textureSize(uMarble, int(lod))), p = uv*s - .5, i = floor(p), f = p - i, f2 = f*f, f3 = f2*f, w0 = (1.-f)*(1.-f)*(1.-f)/6., w1 = (3.*f3 - 6.*f2 + 4.)/6., w3 = f3/6., g0 = w0 + w1, g1 = 1. - g0, h0 = (i - .5 + w1/g0)/s, h1 = (i + 1.5 + w3/g1)/s;
  return g0.y*(g0.x*textureLod(uMarble, h0, lod).r + g1.x*textureLod(uMarble, vec2(h1.x,h0.y), lod).r) + g1.y*(g0.x*textureLod(uMarble, vec2(h0.x,h1.y), lod).r + g1.x*textureLod(uMarble, h1, lod).r); }
// Separate towns' lamps, some strong and most weak; averages to 1.
float grains(vec2 xz, float s){ vec2 p = xz/s, i = floor(p); float v = 0.; for (int a=-1;a<=1;a++) for (int b=-1;b<=1;b++) { vec2 c = i + vec2(a,b); float r = h21(c), q = r*r*r; vec2 d = p - c - vec2(h21(c+31.7), h21(c+71.3)); v += (.12 + 6.2*q*q)*exp(-dot(d,d)*9.); } return v*2.85; }
// Light on the photo's scale, from the photo near by and from the country map (pieces of the same photo, laid by NASA's Black Marble) farther out.
vec3 sheet(vec2 xz, float lod, float k){ return mix(k < 1. ? textureLod(uTokyo, xz/${2 * LIGHT_SPAN}. + .5, lod).rgb : vec3(0.), k > 0. ? textureLod(uWide, (xz-${WMID})/${2 * WIDE}. + .5, max(lod-2.06, 0.)).rgb : vec3(0.), k); }
// NASA's Black Marble. rgb: the light the Earth scene shows here, a: how much of it there is. low: a stand-in for the country map past its end.
vec4 orbit(vec2 xz, float fp, float g, out vec3 low){
  float r2 = dot(xz, xz); vec3 n = normalize(vec3(xz.x, ${RE}. - r2/(2.*${RE}.), -xz.y)); const float SL = ${Math.sin(35.6595 * DEG).toFixed(7)}, CL = ${Math.cos(35.6595 * DEG).toFixed(7)};
  vec2 ll = vec2(139.7005 + degrees(atan(n.x, n.y*CL - n.z*SL)), degrees(asin(n.z*CL + n.y*SL))), uv = vec2((ll.x-134.)/12., (40.5-ll.y)/10.);
  // the satellite's square pixels are rounded off and pushed about, so towns lose their straight edges
  vec2 off = (vec2(vn(xz/640.), vn(xz/640.+37.)) - .5)*1700. + (vec2(vn(xz/210.+11.), vn(xz/210.+59.)) - .5)*700.; vec2 uw = uv + off*vec2(1., 1.)/vec2(12.*90500., 10.*111000.);
  float tx = fp/463., v = pow(mix(tx < 2. ? cubic(uw, 1.)*1.35 : 0., textureLod(uMarble, uv, log2(max(tx, 1.))).r, smoothstep(1.1, 1.9, tx)), .4545), vb = pow(textureLod(uMarble, uv, log2(max(14.*tx, 1.))).r, .4545), core = cubic(uv, 5.);
  float e = pow(v, 2.6)*3.4 + pow(vb, 2.4)*.42; e *= mix(1., mix(.34, 1.7, smoothstep(.22, .92, core)), smoothstep(.10, .30, core)); float k = (.05*pow(v, 2.2) + .20*pow(v, 12.))*g*1.3;
  float s = log2(max(fp*1.8, 130.)/130.), o = floor(s), sp = mix(grains(xz, 130.*exp2(o)), grains(xz+517., 260.*exp2(o)), s-o); k *= mix(sp, 1., smoothstep(250., 900., fp));
  vec3 tint = mix(vec3(1.,.70,.40), vec3(1.,.89,.72), .55*smoothstep(.15,.65,v) + .45*smoothstep(.2,.8,core));
  low = tint*vec3(1.,.93,.80)*k; float a = 1. - exp(-e*30.); e *= lampsNear(vec2(xz.x, -xz.y)*1e-3, uCam.y*1e-3); return vec4(tint*vec3(1.,.93,.80)*.62*e, a); }
void main(){
  vec2 xz = vP.xz; float r = length(xz), d = length(vP-uCam), fp = d/uFocal/max(abs(uCam.y-vP.y)/d, .12);
  // the photo's own map near by; past it, by degrees and unevenly, the country map made from the same photo
  float side = max(abs(xz.x), abs(xz.y)), k = smoothstep(6.6e4, 8.6e4, side + (vn(xz/5000.)-.5)*9000.), rim = r > 38000. ? smoothstep(4.2e4, 8.0e4, r) : 0.;
  vec3 low = vec3(0.); vec4 o = r > 38000. || uFar > 0. ? orbit(xz, fp, uGain, low) : vec4(0.); float over = smoothstep(2.65e5, 3.0e5, max(abs(xz.x - ${WMID}.x), abs(xz.y - ${WMID}.y)) + (vn(xz/9000.)-.5)*2.4e4);
  // the light on the ground: pools under single lamps close in, the photograph itself where those are too small to see
  vec3 ph = k < 1. ? texture2D(uTokyo, xz/${2 * LIGHT_SPAN}. + .5).rgb : vec3(0.); if (r > 5.6e4) ph = mix(ph, texture2D(uWide, (xz-${WMID})/${2 * WIDE}. + .5).rgb, k); ph *= crisp(ph);
  float wb = 1. - smoothstep(.86, .98, max(abs(xz.x),abs(xz.y))/${SB}.), wa = 1. - smoothstep(.86, .98, max(abs(xz.x),abs(xz.y))/${SA}.);
  vec3 pool = mix(ph*${(1 - SHARE).toFixed(2)}, texture2D(uPoolB, xz/${2 * SB}. + .5).rgb, wb); pool = mix(pool, texture2D(uPoolA, xz/${2 * SA}. + .5).rgb, wa); pool *= uWarm; ph *= uWarm;
  pool = mix(pool, mix(pool, photo(xz, 2.2)*uWarm*crisp(photo(xz, 2.2))*.55, .5)*.75, uRoad);
  float single = uDots*(1. - smoothstep(${ROUND - 6000}., ${ROUND}., r));
  float g = expose(xz);
  // tarmac, roofs, yards and trees do not all shine alike
  float near = 1. - smoothstep(1., 4., fp); float grit = mix(1., (.55 + .9*vn(xz/3.1))*(.7+.6*vn(xz/11.+7.)), near);
  vec3 c = (pool*grit*(1.-.6*uTail) + ph*${SHARE}*(1.-single))*g;
  c = mix(c, pool*g + ph*${SHARE}*g, uSolid);
  { vec2 q = xz - vec2(25., 30.); float pl = exp(-pow(length(q)/185., 4.))*(1.-uTail); c += vec3(.046,.035,.029)*pl*(.55 + .5*vn(xz/9.) + .4*vn(xz/31.)); float hub = exp(-pow(length(q)/105., 4.))*(1.-uTail); c += vec3(.150,.140,.142)*hub*(.45 + .55*vn(xz/7.) + .35*vn(xz/19.)); }      // the crossing and the station squares: screens and crowds light them, not only lamps
  c = mix(c, low, over);
  // glare: the air over a bright district shines too, wide and soft
  vec3 glow = sheet(xz, 6., k), halo = (sheet(xz, 3.3, k)*.5 + sheet(xz, 5., k)*.35 + glow*.25)*uGain*uHalo*(1.-over);
  c += halo; if (uFar > 0.) { const vec3 W = vec3(.25,.65,.1); float fine = mix(clamp((dot(ph, W)+.012)/(dot(sheet(xz, 6.2, k), W)+.012), .12, 5.), 1., over); c = exp(mix(log(max(c, 1e-5)), log(max(o.rgb*fine, 1e-5)), uFar)); }                     // and by degrees exactly what the Earth scene shows
  // unlit ground: tree tops and hollows between them in the parks; nearly black, a touch lighter where the city's glow reaches it off the cloud
  float trees = mix(.5, vn(xz/6.5)*.55 + vn(xz/17.+3.)*.45, 1. - smoothstep(2., 7., fp));
  vec3 bare = mix(vec3(.0020,.0023,.0030)*(.7+.6*vn(xz/60.))*(.35+1.3*trees), vec3(.0011,.0017,.0035)*uDusk, smoothstep(2e4, 1.2e5, uCam.y)) + glow*.0055*uGain*(1.-uFar)*(1.-over)*mix(1., .15+1.7*trees*trees, near); c += bare*mix(1., o.a, rim);
  vec2 wuv = (xz - uWbox.xy)/(uWbox.zw-uWbox.xy); float water = smoothstep(.4,.6, texture2D(uWater, vec2(wuv.x, 1.-wuv.y)).r)*step(abs(wuv.x-.5),.498)*step(abs(wuv.y-.5),.498)*(1.-uFar);
  c = mix(c, mix(vec3(.0012,.0018,.0036), vec3(.0003,.0006,.0018)*uDusk, smoothstep(2e4, 1.2e5, uCam.y)) + glow*.004*uGain + halo*.5 + c*smoothstep(.03,.14,dot(ph,vec3(.33))), water);
  vec4 hz = cityHaze(d, uCam.y, vP.y); c = mix(c, hz.rgb*(1. - .6*smoothstep(1500., 9000., uCam.y)) + glow*uGain*mix(.010, .03, smoothstep(1500., 5000., uCam.y)), hz.a*(1.-rim));
  gl_FragColor = vec4(c, mix(1., o.a, rim))*(1. - smoothstep(4.1e5, 4.9e5, r));
}`;

const BLOCK_VS = 'attribute vec3 info; varying vec3 vI; varying vec3 vP; void main(){ vI = info; vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(vP,1.); }';
const BLOCK_FS = /* glsl */`
varying vec3 vI; uniform sampler2D uPoolA; uniform float uBlocks, uInner;
vec3 pool(vec2 xz, float lod){ return textureLod(uPoolA, xz/${2 * SA}. + .5, lod).rgb; }
// Lit rooms. m: how many bays and floors share one light. From far off they join by twos and fours, so a wall keeps its lit floors and dark gaps
// instead of fading to a plain grey sheet; the light of the whole wall stays the same.
vec3 rooms(vec2 gr, vec2 fw, vec2 m, float s, float run, bool office, vec3 tint){
  vec2 g = gr/m, id = floor(g), f = fract(g), w = fw/m, lo = office ? vec2(.04,.30) : vec2(.24,.32), hi = office ? vec2(.96,.82) : vec2(.76,.80), sh = hi-lo;
  if (m.x > 1.5) { lo.x = .05; hi.x = .95; } if (m.y > 1.5) { lo.y = .08; hi.y = .84; } sh /= hi-lo;
  vec2 e = smoothstep(lo-w*.6, lo+w*.6, f)*(1.-smoothstep(hi-w*.6, hi+w*.6, f)); float p0 = office ? .36 : .21, p = min(p0*(m.x*m.y > 1.5 ? 1.35 : 1.), .5);
  float k = h21(vec2(office ? floor(id.x/max(1., floor(run/m.x))) : id.x, id.y*7.3 + m.y*3.1)+s*133.), on = step(1.-p, k)*p0/p; if (office && h21(vec2(id.y + m.y*.37, s*41.)) > .84) on = 1.;
  float lk = h21(vec2(id.x*3.1+s*7., id.y)); vec3 lc = mix(lk<.45 ? vec3(1.,.70,.42) : lk<.75 ? vec3(1.,.88,.70) : vec3(.80,.92,1.), tint, office ? .65 : .3);
  return lc*on*(.30 + 1.3*pow(h21(id+s*5.), 2.5))*e.x*e.y*sh.x*sh.y; }
void main(){
  float u = vI.x, H = vI.y, s = floor(vI.z*4096.+.5)/4096., r2 = dot(vP.xz, vP.xz);
  if (r2 < uInner*uInner || fract(s*7.13) > uBlocks) discard;                    // building by building into the lamp field
  if (sqrt(r2) > 2250. + 330.*fract(s*31.7)) discard;                            // and a ragged edge, not a circle
  float d = length(vP-uCam), g = expose(vP.xz);
  vec3 n = cross(dFdx(vP), dFdy(vP)); n = dot(n,n) > 1e-12 ? normalize(n) : vec3(0.,1.,0.); if (dot(n, uCam-vP) < 0.) n = -n;
  float a1 = h21(vec2(s*91., 3.)), a2 = h21(vec2(s*57., 2.)), a3 = h21(vec2(s*31., 5.)), a4 = h21(vec2(s*17., 9.)); vec3 c;
  if (u < -.5) {                                             // roof: wet, almost black, cluttered with plant
    float an = floor(a4*8.)*.3927; mat2 R = mat2(cos(an),sin(an),-sin(an),cos(an)); vec2 q = R*vP.xz;
    c = vec3(.0175,.0158,.0186)*(.40 + 1.5*a1*a1)*(.6 + .5*vn(q/2.7 + s*50.) + .35*vn(q/9. + s*20.));
    vec2 rg = q/vec2(3.4,2.6) + s*13., ri = floor(rg), rf = abs(fract(rg)-.5), rw = fwidth(rg); float res = 1. - smoothstep(.25, .7, max(rw.x,rw.y));
    float unit = step(.74, h21(ri))*smoothstep(.36+rw.x,.36-rw.x,rf.x)*smoothstep(.32+rw.y,.32-rw.y,rf.y); c *= 1. + res*unit*(h21(ri+3.)*3.4-.7); { vec2 yg = q/vec2(13.,9.) + s*29., yi = floor(yg), yf = abs(fract(yg)-.5), yw = fwidth(yg); float yard = step(.72, h21(yi+5.))*smoothstep(.40+yw.x,.40-yw.x,yf.x)*smoothstep(.36+yw.y,.36-yw.y,yf.y)*step(7., H); c *= 1. + yard*(h21(yi+9.)*2.2-.55); }   // plant, and whole yards of it on the larger roofs
    c += pool(vP.xz, 4.)*g*(.10 + .12*a2);                             // glow from the streets round it
    c += pool(vP.xz, 2.)*g*.10*exp(-H/7.);                   // low roofs sit inside the street light
    if (a3 > .70 && H > 9.) { vec2 k = q/7. + s*9.; float sp = step(.982, h21(floor(k)))*smoothstep(.16+fwidth(k.x),.06,length(fract(k)-.5)); c += (a2<.5?vec3(1.,.8,.55):vec3(.8,.95,1.))*sp*.9; }   // a stair head with its lamp on
  } else {
    float side = .5 + .6*abs(n.x*.87+n.z*.5), y = vP.y; vec3 st = pool(vP.xz + n.xz*3.5, 1.)*g, far3 = pool(vP.xz + n.xz*14., 3.)*g;
    vec3 alb = mix(vec3(.30,.28,.26), vec3(.55,.52,.48), a1);
    c = vec3(.0070,.0062,.0070)*(.6+.8*a1)*side + alb*(st*exp(-y/6.)*1.1 + far3*exp(-y/22.)*.9 + far3*.06);
    // windows: homes in ones and twos, flats with a lamp at every door along one side, offices by whole floors
    bool office = H > 26. && a2 > .35, flats = !office && H > 10.;
    vec2 sz = office ? vec2(3.2,3.7) : flats ? vec2(3.6,2.95) : vec2(3.1,2.9), gr = vec2(u, y)/sz, id = floor(gr), f = fract(gr), fw = fwidth(gr)+1e-4;
    vec3 tint = a3 < .40 ? vec3(1.,.80,.55) : a3 < .72 ? vec3(1.,.91,.76) : vec3(.82,.93,1.); float run = 2.+floor(a3*4.), top = step(y, H-1.)*step(2.6, y);
    vec2 l = max(log2(fw*1.9), 0.), m0 = exp2(floor(l)), b = smoothstep(.25, .85, fract(l)); vec3 lit = rooms(gr, fw, m0, s, run, office, tint);
    if (b.x > 0.) lit = mix(lit, rooms(gr, fw, m0*vec2(2.,1.), s, run, office, tint), b.x);
    if (b.y > 0.) { vec3 l2 = rooms(gr, fw, m0*vec2(1.,2.), s, run, office, tint); if (b.x > 0.) l2 = mix(l2, rooms(gr, fw, m0*2., s, run, office, tint), b.x); lit = mix(lit, l2, b.y); }
    c += lit*(office ? .24 + 1.15*a4*a4 : .40 + .75*a4)*top*step(l.x + l.y, 9.);
    // flats: a lamp at every door along one side, a pale line for each floor from farther off
    if (flats && dot(n.xz, vec2(cos(a4*6.3), sin(a4*6.3))) > .7) { float bl = smoothstep(.12, .45, max(fw.x,fw.y)), ln = smoothstep(.5,.62,f.y)*(1.-smoothstep(.86,.98,f.y)), lamp = smoothstep(.10+fw.x,.02,abs(f.x-.5))*smoothstep(.12+fw.y,.03,abs(f.y-.78))*step(.12, h21(id+s*3.));
      c += (a3<.6?vec3(.85,1.,.92):vec3(1.,.82,.58))*mix(lamp*2.2, mix(ln*.30, .10, smoothstep(.3, .8, fw.y))*(.4+.9*h21(vec2(floor(gr.x/3.), floor(gr.y))+s*9.)), bl)*top; }
    // shop fronts: a broken bright line at the foot of the walls on busy streets
    float busy = smoothstep(.10, .45, dot(far3, vec3(.33))); float shop = step(.30, h21(vec2(floor(u/4.6), s*77.)))*busy; float sw = h21(vec2(floor(u/4.6)+3., s*19.));
    c += (sw<.5?vec3(1.,.80,.56):sw<.92?vec3(.95,1.,1.):vec3(1.,.4,.3))*shop*(.35+.8*sw)*smoothstep(3.6,2.4,y)*smoothstep(.2,.8,y);
    c += vec3(.010,.011,.015)*smoothstep(H-.9-fwidth(y), H-.3, y)*side;              // the parapet catches the sky
  }
  vec4 hz = cityHaze(d, uCam.y, vP.y);
  gl_FragColor = vec4(mix(c, hz.rgb, hz.a), 1.);
}`;

/** One lamp each. Its light is spread over the few pixels a lens would spread it, so the total stays right at any height. */
const LAMP_VS = /* glsl */`
uniform vec3 uCam, uWarm; uniform float uFocal, uGain, uLocal, uCrisp, uDots, uCars, uTail, uRoad; uniform sampler2D uTokyo; attribute vec2 at; attribute vec4 col, kind; varying vec3 vCol;
${HAZE} ${DISTRICT}
void main(){
  vec3 p = vec3(at.x, kind.x*.5, at.y); float r2 = dot(at,at); p.y -= r2/(2.*${RE}.);
  vec4 mv = modelViewMatrix*vec4(p,1.); float d = length(p-uCam), px = d/uFocal;
  float w = uDots*(1. - smoothstep(${ROUND - 6000}., ${ROUND}., sqrt(r2))); if (kind.z > 5.5 && r2 < 9.0e6) w *= 1.-uCars;
  const vec3 W = vec3(.25,.65,.1); float e = dot(textureLod(uTokyo, at/${2 * LIGHT_SPAN}. + .5, 4.).rgb, W), e1 = dot(textureLod(uTokyo, at/${2 * LIGHT_SPAN}. + .5, .8).rgb, W);
  // a few strong lamps carry most of the light; from high up more so, as the weak ones sink into the dark
  float u = kind.w/255., u3 = u*u*u, u6 = u3*u3; float P = mix(.4 + 4.2*u6, (.1 + 9.*u6*u3)*${(1 + (1 - SHARE) * 0.6 / SHARE).toFixed(3)}, uTail)*exp2(col.a*255./16. - 4.)*${SHARE}*uGain*district(e, uLocal)*pow(clamp(e1/.45, .03, 2.), uCrisp)*w*(1. - cityHaze(d, uCam.y, p.y).a);
  // from a few km up the main roads are what stands out; the homes between them sink to an even, dim glimmer
  P *= mix(1., kind.z < .5 ? .75 : kind.z < 3.5 ? 1.75 : kind.z < 4.5 ? 1. : .8, uRoad);
  float s = max(.72, .22/px), peak = P/(px*px)/(6.2832*s*s);
  float big = clamp(pow(peak/16., .16), 1., 1.55); s *= big; peak = peak/(big*big); peak = peak/(1. + peak/20.);
  vCol = col.rgb*col.rgb*vec3(1.08,.95,.92)*uWarm*peak; gl_PointSize = max(s*5.2, 3.); gl_Position = w > .002 ? projectionMatrix*mv : vec4(2.,2.,2.,1.);
}`;
const LAMP_FS = 'varying vec3 vCol; void main(){ vec2 q = (gl_PointCoord*2.-1.)*2.6; float r = dot(q,q); if (r > 6.76) discard; gl_FragColor = vec4(vCol*(exp(-r*.5)-.034), 0.); }';
/** The pool of light under each lamp, painted flat on the map once. */
const POOL_VS = /* glsl */`
uniform float uSpan, uPix; attribute vec2 at; attribute vec4 col, kind; varying vec3 vCol; varying float vR;
void main(){ float m = 2.*uSpan/uPix, h = max(kind.y*.62, m*.75), R = h*4.; vR = 4.; float u = kind.w/255., P = (.4 + 4.2*u*u*u*u*u*u)*exp2(col.a*255./16. - 4.)*${(1 - SHARE).toFixed(2)};
  vCol = col.rgb*col.rgb*P/(3.14159*h*h*.8824); gl_PointSize = 2.*R/m; gl_Position = vec4(at/uSpan, 0., 1.); }`;
const POOL_FS = 'varying vec3 vCol; varying float vR; void main(){ vec2 q = (gl_PointCoord*2.-1.)*vR; float r = dot(q,q); if (r > 16.) discard; float k = 1./(1.+r); gl_FragColor = vec4(vCol*max(k*k - .00346, 0.), 1.); }';

// Moving cars and roof beacons.
const DOT_VS = /* glsl */`
uniform vec3 uCam; uniform float uT, uFocal, uBlink, uCars; attribute vec4 col; attribute vec3 move; varying vec3 vCol;
${HAZE}
void main(){
  vec3 p = position; float k = col.a;
  if (dot(move,move) > 0.) { float len = length(move.xy); p.xz += move.xy*fract(move.z + uT*(8.+5.*fract(move.z*7.))/len); k *= uCars; }
  vec4 mv = modelViewMatrix*vec4(p,1.); float d = length(p-uCam), px = d/uFocal;
  if (uBlink > 0.) k *= .35 + .65*step(.5, fract(uT*.55 + col.r*13. + move.z));
  float s = max(.75, .3/px); k *= min(1., .9/(px*px*s*s))*(1. - cityHaze(d, uCam.y, p.y).a);
  if (dot(p.xz,p.xz) < 430.*430.) k *= smoothstep(520., 1100., uCam.y);         // the street zone has its own here
  vCol = col.rgb*k; gl_PointSize = max(s*5.2, 3.); gl_Position = projectionMatrix*mv;
}`;
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

function dots(list, U, blink = 0) {
  const g = new THREE.BufferGeometry(); for (const [k, n, v] of [['position', 3, list.pos], ['col', 4, list.col], ['move', 3, list.move]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: DOT_VS, fragmentShader: LAMP_FS, uniforms: { ...U, uBlink: { value: blink } }, ...ADD })); p.frustumCulled = false; p.renderOrder = 3; return p;
}
const bucket = () => ({ pos: [], col: [], move: [], add(p, c, m = [0, 0, 0]) { this.pos.push(...p); this.col.push(...c); this.move.push(...m); } });

const SKY = /* glsl */`uniform vec3 uCam; uniform float uA; varying vec3 vRay;
float h(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x), mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y), mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x), mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){ vec3 d = normalize(vRay); float H = max(uCam.y, 1.), dip = acos(${RE}./(${RE}.+H)), el = asin(clamp(d.y,-1.,1.)) + dip, x = max(el, 0.);
  // low rain cloud lit by the city: brightest just over the roofs, seen as a flat ceiling running away to the horizon
  vec3 c = mix(vec3(.050,.033,.030), vec3(.026,.019,.021), smoothstep(0., .21, x)); c = mix(c, vec3(.010,.009,.012), smoothstep(.15, 1.1, x));
  vec2 q = d.xz/(max(d.y, 0.) + .16); float cl = vn(vec3(q*1.1, 1.))*.5 + vn(vec3(q*2.7, 4.))*.3 + vn(vec3(q*6.3, 9.))*.2;
  c *= .75 + .5*smoothstep(.25, .75, cl); c *= mix(1., .3, smoothstep(700., 3000., H));
  float a = uA*(el > -.03 ? 1. : 0.); gl_FragColor = vec4(c*a, a); }`;

export async function create(engine) {
  const r = engine.renderer, loader = new THREE.TextureLoader();
  /** A photo map as true light, four bytes a pixel, with averages that keep the light. */
  const redraw = async (f, target, colorSpace, body) => { const t = await loader.loadAsync(L + f); Object.assign(t, { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, colorSpace }); const o = target(t.image.width, t.image.height), m = pass(body); m.uniforms.a.value = t; engine.pass(m, o); r.setRenderTarget(null); m.dispose(); t.dispose(); return o; };
  const photoMap = f => redraw(f, n => small(n, 8), THREE.NoColorSpace, `gl_FragColor = vec4(pow(texture2D(a, vUv).rgb, vec3(${GAMMA}))*${PEAK}., 1.);`);
  const grey = (w, h) => new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
  const small = (n, anisotropy) => new THREE.WebGLRenderTarget(n, n, { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy });
  const pass = body => new THREE.ShaderMaterial({ uniforms: { a: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: `uniform sampler2D a; varying vec2 vUv; void main(){ ${body} }`, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const get = f => fetch(L + f).then(q => { if (!q.ok) throw Error(f); return q.arrayBuffer(); });
  const tokyo = await photoMap('night-tokyo.jpg'), wide = await photoMap('night-country.jpg'), marble = await redraw('marble.jpg', grey, THREE.SRGBColorSpace, 'gl_FragColor = vec4(texture2D(a, vUv).r);');      // one after the other: they need four times the memory while they load
  const [water, meta, roadsB, blocksB, lampsB] = await Promise.all([loader.loadAsync(L + 'water.png'), fetch(L + 'water.json').then(q => q.json()), get('roads.bin'), get('blocks.bin'), get('night-lamps.bin')]);
  const roads = new Float32Array(roadsB), blocks = new Float32Array(blocksB), u = v => ({ value: v });
  Object.assign(water, { anisotropy: 8, format: THREE.RedFormat }); cityLight.value = tokyo.texture;
  const U = { uCam: u(new THREE.Vector3()), uT: u(0), uFocal: u(1300), uGain: u(1), uLocal: u(0), uCrisp: u(0), uWarm: u(new THREE.Vector3(1, 1, 1)), uTokyo: u(tokyo.texture), uDots: u(1), uCars: u(1), uTail: u(0), uRoad: u(0) };
  const scene = new THREE.Scene(), world = new THREE.Group(); scene.add(world);

  // ---- the lamps, nearest the crossing first, so only as many as can be in the picture are drawn
  const f32 = new Float32Array(lampsB), u32 = new Uint32Array(lampsB), n = f32.length / 4, at = new Float32Array(n * 2), rest = new Uint32Array(n * 2), reach = [], lampG = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { at[i * 2] = f32[i * 4]; at[i * 2 + 1] = f32[i * 4 + 1]; rest[i * 2] = u32[i * 4 + 2]; rest[i * 2 + 1] = u32[i * 4 + 3]; }      // places as numbers, the rest as bytes, each held once
  const bytes = new THREE.InterleavedBuffer(new Uint8Array(rest.buffer), 8);
  lampG.setAttribute('at', new THREE.BufferAttribute(at, 2)); lampG.setAttribute('col', new THREE.InterleavedBufferAttribute(bytes, 4, 0, true)); lampG.setAttribute('kind', new THREE.InterleavedBufferAttribute(bytes, 4, 4, false));
  for (let i = 0; i < n; i += 4096) reach.push(Math.hypot(at[i * 2], at[i * 2 + 1])); lampG.setDrawRange(0, n); lampG.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  const lampsIn = R => { let a = 0; while (a < reach.length && reach[a] < R) a++; return Math.min(n, a * 4096); };
  // three.js counts vertices from `position`; the lamps have none, so the draw range above gives the number.
  const poolMat = new THREE.ShaderMaterial({ vertexShader: POOL_VS, fragmentShader: POOL_FS, uniforms: { uSpan: u(1), uPix: u(MAPS) }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  const poolPts = new THREE.Points(lampG, poolMat); poolPts.frustumCulled = false; const poolScene = new THREE.Scene(); poolScene.add(poolPts); const flat = new THREE.Camera(), old = new THREE.Color();
  const copy = pass('gl_FragColor = vec4(texture2D(a, vUv).rgb, 1.);'), t = new THREE.WebGLRenderTarget(MAPS, MAPS, { type: THREE.HalfFloatType, depthBuffer: false });      // drawn in full precision, kept in half the memory
  const poolMap = span => { const o = small(MAPS, 8);
    poolMat.uniforms.uSpan.value = span; lampG.setDrawRange(0, lampsIn(span * 1.42)); r.getClearColor(old); const a = r.getClearAlpha(); r.setRenderTarget(t); r.setClearColor(0, 1); r.clear(); r.render(poolScene, flat); r.setClearColor(old, a); copy.uniforms.a.value = t.texture; engine.pass(copy, o); r.setRenderTarget(null); return o; };
  const poolA = poolMap(SA), poolB = poolMap(SB); cityLight.streets.value = poolB.texture; poolMat.dispose(); copy.dispose(); t.dispose();      // the clouds glow over the same streets
  const lamps = new THREE.Points(lampG, new THREE.ShaderMaterial({ vertexShader: LAMP_VS, fragmentShader: LAMP_FS, uniforms: U, ...ADD })); lamps.frustumCulled = false; lamps.renderOrder = 3; world.add(lamps);

  // ---- the ground: a round sheet bent to the Earth's curve, finest under the camera
  const own = { uDots: U.uDots, uSolid: u(0), uPoolA: u(poolA.texture), uPoolB: u(poolB.texture), uWater: u(water), uMarble: u(marble.texture), uFar: u(0), uDusk: u(1), uHalo: u(0), uWide: u(wide.texture), uWbox: u(new THREE.Vector4(...meta.box)) };
  { const rings = [0]; for (let q = 60; q < 5.2e5; q *= 1.085) rings.push(q); const S = 180, pos = [], idx = [];
    for (const q of rings) for (let s = 0; s < S; s++) { const a = s / S * 2 * Math.PI; pos.push(Math.cos(a) * q, 0, Math.sin(a) * q); }
    for (let i = 0; i < rings.length - 1; i++) for (let s = 0; s < S; s++) { const a = i * S + s, b = i * S + (s + 1) % S; idx.push(a, b, a + S, b, b + S, a + S); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: WVS, fragmentShader: COMMON + GROUND, uniforms: { ...U, ...own }, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); mesh.frustumCulled = false; mesh.renderOrder = 1; world.add(mesh); }

  // ---- the real buildings to 2.6 km
  const red = bucket(), B = { uPoolA: own.uPoolA, uBlocks: u(1), uInner: u(0) };
  const bg = new THREE.BufferGeometry(), bb = new THREE.InterleavedBuffer(blocks, 6); bg.setAttribute('position', new THREE.InterleavedBufferAttribute(bb, 3, 0)); bg.setAttribute('info', new THREE.InterleavedBufferAttribute(bb, 3, 3));
  const blockMesh = new THREE.Mesh(bg, new THREE.ShaderMaterial({ vertexShader: BLOCK_VS, fragmentShader: COMMON + BLOCK_FS, uniforms: { ...U, ...B }, side: THREE.DoubleSide })); blockMesh.frustumCulled = false; blockMesh.renderOrder = 2; world.add(blockMesh);
  { let last = -1; const R0 = rng(23); for (let i = 0; i < blocks.length; i += 6) if (blocks[i + 3] < 0 && blocks[i + 4] > 45 && blocks[i + 5] !== last) { last = blocks[i + 5]; if (R0() < 0.6) red.add([blocks[i], blocks[i + 1] + 1.5, blocks[i + 2]], [1, 0.03, 0.02, 9], [0, 0, 0]); } }

  // ---- cars flowing on the bigger roads
  const cars = bucket(), R = rng(9);
  for (let i = 0; i < roads.length; i += 6) { const x0 = roads[i], z0 = roads[i + 1], dx = roads[i + 2] - x0, dz = roads[i + 3] - z0, cl = roads[i + 4], len = Math.hypot(dx, dz); if (cl < 1 || len < 12 || Math.hypot(x0, z0) > 3000) continue;
    for (let k = 0, q = Math.floor(len / [0, 60, 30, 34][cl] + R()); k < q; k++) { const dir = R() < 0.5 ? 1 : -1, off = (2.2 + 3.2 * R()) * dir, ax = dir > 0 ? x0 : x0 + dx, az = dir > 0 ? z0 : z0 + dz;   // Japan keeps left
      cars.add([ax + dz * dir / len * Math.abs(off), 1.2, az - dx * dir / len * Math.abs(off)], R() < 0.5 ? [1, 0.92, 0.78, 11] : [1, 0.05, 0.02, 4], [dx * dir, dz * dir, R()]); } }
  world.add(dots(cars, U), dots(red, U, 1));

  const sky = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: SKY, uniforms: { ...rayUniforms(), uCam: U.uCam, uA: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sky); skyMesh.frustumCulled = false; const skyScene = new THREE.Scene(); skyScene.add(skyMesh);

  const rt = new THREE.WebGLRenderTarget(engine.width, engine.height, { type: THREE.HalfFloatType });
  const comp = new THREE.ShaderMaterial({ uniforms: { a: { value: rt.texture }, k: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D a; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = texture2D(a, vUv)*k; }', depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const C = clouds(engine), acc = averager(engine, engine.width, engine.height), ln = Math.log;
  /** Everything that changes with height, in one place. */
  const byHeight = (alt, t) => {
    const l = ln(alt), step = (a, b) => smooth(ln(a), ln(b), l);
    U.uGain.value = Math.exp(ln(0.64) - 0.45 * step(3e3, 1.2e4) + 0.20 * step(1.2e4, 3.5e4) + 0.55 * step(4e4, 2.5e5)); U.uLocal.value = 1 - step(1800, 1.5e4); cityLight.gain.value = U.uGain.value; cityLight.local.value = U.uLocal.value;
    { const k = step(6e3, 3e4); U.uWarm.value.set(1.04, 1 - 0.025 * k, 0.93 + 0.02 * k); }
    U.uCrisp.value = 0.8 * step(4e3, 1.5e4) * (1 - step(1.5e5, 7e5)); own.uHalo.value = 0.14 * step(3e3, 1.5e4); U.uTail.value = step(1800, 9000); U.uRoad.value = step(3500, 9000) * (1 - step(1.7e4, 1.0e5));
    U.uDots.value = 1 - step(3.0e4, 9.0e4); own.uSolid.value = step(3.0e4, 9.0e4); own.uFar.value = step(1.6e5, 1.3e6); own.uDusk.value = 1 + 6.7 * smooth(4.2e5, 1.3e6, alt); U.uCars.value = 1 - step(2500, 5000);
    B.uBlocks.value = 1.001 - 1.002 * step(2300, 5200); blockMesh.visible = B.uBlocks.value > 0; B.uInner.value = alt < 480 ? 235 : 0;
    lamps.visible = U.uDots.value > 0; lampG.setDrawRange(0, lampsIn(alt < 900 ? 14000 : Math.max(4200, alt * 0.80 + 900)));
  };
  return {
    render(ctx) {
      const altOf = c => Math.max(localCam(c.rel('crossing', [0, 0, 0]))[1], 1);
      const fade = 1 - smoother(ln(8e5), ln(2.5e6), ln(altOf(ctx)));
      const cityOn = engine.loaded.has('city') && engine.active(ctx.frame / 60).some(z => z.name === 'city');      // asked per frame, as the engine does: per moment, both zones drew the clouds in half of the frame where they hand over
      if (fade > 0) {
        const list = moments(engine, ctx, 6);
        if (list.length > 1) acc.clear();
        for (const m of list) {
          const rel = m.rel('crossing', [0, 0, 0]), cam = localCam(rel), alt = Math.max(cam[1], 1);
          const c = m.camera(Math.max(2, (alt - 400) * 0.4), alt * 2 + 8e5);
          U.uCam.value.set(...cam); U.uT.value = m.t < 50 ? m.t : m.t - 97; U.uFocal.value = 0.5 * m.height / Math.tan(m.fov * DEG / 2); byHeight(alt, m.t);
          place(world, rel, false); aimLocal(sky.uniforms, c); sky.uniforms.uA.value = 1 - smooth(ln(1.2e4), ln(9e4), ln(alt));
          r.getClearColor(old); const a = r.getClearAlpha();
          r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(skyScene, c); r.clearDepth(); r.render(scene, c); r.setClearColor(old, a);
          if (list.length > 1) acc.add(rt.texture, 1 / list.length);
        }
        comp.uniforms.a.value = list.length > 1 ? acc.texture : rt.texture; comp.uniforms.k.value = fade; engine.pass(comp, ctx.target);
        if (!cityOn) C.render(list[0]);
      } else if (!cityOn) C.render(ctx);
    },
    dispose() { cityLight.value = cityLight.streets.value = null; for (const x of [rt, acc, C, poolA, poolB, tokyo, wide, water, marble, comp]) x.dispose(); for (const s of [scene, skyScene]) s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); },
  };
}
