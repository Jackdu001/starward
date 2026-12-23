// Shaders for the Pillars of Creation. Everything inside the zone's own buffer is "display linear" light (the photo's own
// colours); the last pass runs it backwards through the film curve so the finished frame shows those colours again.
// Frame axes: x right, y up, z toward Earth, in light years. A photo pixel (u, v) sits at x = (u-767)/220, y = (800-v)/220.

export const SCREEN_VERT = /* glsl */`
varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const COMMON = /* glsl */`
precision highp float; precision highp sampler3D;
uniform sampler3D noiseTex;
float vn(vec3 p){ return texture(noiseTex, p / 64.0).r; }
float fbm(vec3 p){ return vn(p)*0.5 + vn(p*2.03+17.1)*0.25 + vn(p*4.11+5.7)*0.125 + vn(p*8.3+31.9)*0.0625 + vn(p*16.7+11.3)*0.03125; }
float fbm3(vec3 p){ return vn(p)*0.57 + vn(p*2.03+17.1)*0.29 + vn(p*4.11+5.7)*0.14; }
vec2 toRef(vec2 q){ return vec2(q.x*220.0 + 767.0, 800.0 - q.y*220.0); }
float sat(float x){ return clamp(x, 0.0, 1.0); }`;

const RAY = /* glsl */`
uniform mat4 invProj; uniform mat3 viewToFrame; uniform vec3 camPos; varying vec2 vUv;
vec3 rayDir(){ vec4 p = invProj * vec4(vUv*2.0-1.0, 0.0, 1.0); return normalize(viewToFrame * (p.xyz / p.w)); }`;

/** The cloud's pieces: the photographed pillars, and below them the ridge of dust they stand on. Both are read as one through these. */
const CLOUD = /* glsl */`
uniform sampler2D colH, colW, maskTex, geoTex, gndH, gndW, gndMask, gndGeo, solidW, solidG; uniform float webb, away;      // away: 0 close by, 1 when the pillars have become small on the way out
#define tight (webb*(1.0 - away))
const vec2 CORE = vec2(1534.0, 1920.0), GA = vec2(-1500.0, 1200.0), GB = vec2(3900.0, 2200.0);
float ground(vec2 ref){ return smoothstep(1490.0, 1590.0, ref.y); }
float outward(vec2 ref){ return length((ref - vec2(600.0, 1700.0)) / vec2(1300.0, 950.0)); }                 // 0 at the pillars' foot, 1 where the ridge is gone
float gl(vec2 ref, float lod){ return max(0.0, lod - 1.585) + (2.2 + 1.8*tight)*smoothstep(0.30 - 0.14*tight, 0.85 - 0.25*tight, outward(ref)); }        // softer as well as thinner further out
vec2 gu(vec2 ref){ return (ref - GA) / GB; }
/** Middle depth, half thickness, density, distance inside the outline (light years). */
vec4 geoAt(vec2 ref, float G){
  vec4 g = vec4(0.0);
  if (G < 1.0) g = textureLod(geoTex, ref / CORE, 0.0);
  if (G > 0.0) g = mix(g, textureLod(gndGeo, gu(ref), 0.0), G);
  return g;
}
float maskAt(vec2 ref, float G, float lod){
  float a = G < 1.0 ? smoothstep(0.04, 0.9, textureLod(maskTex, ref / CORE, max(0.0, lod - 0.85)).r) : 0.0;
  if (G > 0.0) {                                    // the ridge thins out over several light years, it has no far edge
    float g = textureLod(gndMask, gu(ref), gl(ref, lod)).r * (1.0 - smoothstep(0.38 - 0.20*tight, 1.08 - 0.26*tight, outward(ref)));
    if (away > 0.0) g *= 1.0 - 0.9*away*smoothstep(1480.0, 2080.0, ref.y + 420.0*(vn(vec3(ref*0.010, 5.0)) - 0.5) + 220.0*(vn(vec3(ref*0.031, 9.0)) - 0.5));       // small, the ridge melts into the nebula's own dust: no stump
    a = mix(a, g, G);
  }
  return a;
}
vec3 hubbleAt(vec2 ref, float G, float lod){ vec3 a = G < 1.0 ? textureLod(colH, ref / CORE, lod).rgb : vec3(0.0); 
  if (G > 0.0) {                                    // lower down it sinks into its own shadow and loses its hard contrast: dust, not rock
    float low = smoothstep(1600.0, 2150.0, ref.y); vec3 b = mix(textureLod(gndH, gu(ref), gl(ref, lod)).rgb, textureLod(gndH, gu(ref), gl(ref, lod) + 3.5).rgb, 0.18 + 0.32*low);
    a = mix(a, b*(1.0 - 0.28*low), G);
  }
  return a; }
vec3 webbAt(vec2 ref, float G, float lod){ vec3 a = G < 1.0 ? textureLod(colW, ref / CORE, lod).rgb : vec3(0.0); 
  if (G > 0.0) {                                    // calmer than Webb's fiery ridge, so that the eye stays on the pillars
    float low = smoothstep(1560.0, 1900.0, ref.y); vec3 b = mix(textureLod(gndW, gu(ref), gl(ref, lod)).rgb, textureLod(gndW, gu(ref), gl(ref, lod) + 4.0).rgb, 0.12 + 0.45*low);
    b = mix(b, dot(b, vec3(0.4, 0.45, 0.15))*vec3(1.22, 0.90, 0.72), 0.25 + 0.35*low) * (1.0 - 0.38*low); a = mix(a, b, G);
  }
  return a; }
/** In infrared the thin blue gas is nearly clear; only the dense, warm-coloured parts stay solid. */
float dense(vec3 w){ return smoothstep(-0.02, 0.13, w.r - 0.55*w.b); }
/** The same, worked out at the photo's full sharpness and only then made smaller: small on screen, the clear gaps stay clear
 *  instead of blending with the warm gas beside them into a flesh-coloured web. Colour of the dense gas alone, and how much of it there is. */
vec4 solidAt(vec2 ref, float G, float lod){
  vec4 a = G < 1.0 ? textureLod(solidW, ref / CORE, max(0.0, lod - 1.585)) : vec4(0.0);
  if (G > 0.0) a = mix(a, textureLod(solidG, gu(ref), gl(ref, lod)), G);
  // the columns themselves and the ridge are one body, pale skin and all: only the webs between them are clear
  float body = max((1.0 - smoothstep(850.0, 910.0, ref.y))*(1.0 - smoothstep(950.0, 1010.0, ref.x)), smoothstep(1300.0, 1420.0, ref.y));
  return vec4(mix(webbAt(ref, G, lod), a.rgb/max(a.a, 0.02), smoothstep(0.02, 0.35, a.a)), max(a.a, 0.8*body));
}`;
export const SOLID_FRAG = /* glsl */`
precision highp float; uniform sampler2D src; varying vec2 vUv;
void main(){ vec3 w = textureLod(src, vec2(vUv.x, vUv.y), 0.0).rgb, s = textureLod(src, vec2(vUv.x, vUv.y), 2.5).rgb, m = mix(s, w, 0.45); float d = smoothstep(0.0, 0.13, m.r - 0.62*m.b); gl_FragColor = vec4(w*d, d); }`;

/** The Eagle Nebula as a whole, about 70 light years across, built from a few large uneven structures: a hollow blown by the
 *  young stars (up and to the left), a bright wall of gas round its lower left, two dark lanes, a dark mass lower right and
 *  real empty space toward the upper right. */
const EAGLE = /* glsl */`
uniform float foot, rose, infra;                 // light years per screen pixel; how far it has turned into the galaxy's soft pink; how far into Webb's colours
float oct(vec3 p, float w){ return w > 0.6 ? 0.5 : mix(vn(p), 0.5, smoothstep(0.25, 0.6, w)); }              // detail finer than a pixel is left out, or it glitters
float fbmw(vec3 p, float w){ w *= foot; return oct(p, w)*0.5 + oct(p*2.03+17.1, w*2.03)*0.25 + oct(p*4.11+5.7, w*4.11)*0.125 + oct(p*8.3+31.9, w*8.3)*0.0625 + oct(p*16.7+11.3, w*16.7)*0.03125; }
float cloud7(vec3 p){ return fbmw(p, 0.14)*0.88 + 0.5*0.12 + (foot < 0.1 ? (fbm3(p*23.0+3.0) - 0.5)*0.12 : 0.0); }
float ridge(vec3 p, float w){ return 1.0 - abs(fbmw(p, w)*2.0 - 1.0); }
vec4 eagle(vec2 q){
  if (dot(q, q) > 3600.0) return vec4(0.0);
  vec3 p = vec3(q*0.06, 3.7);
  vec2 w = vec2(fbm3(p*1.1+7.0), fbm3(p*1.1+19.0)) - 0.5;
  vec2 w2 = vec2(fbm3(p*3.6+2.0), fbm3(p*3.6+29.0)) - 0.5;
  vec2 v = q + w*9.0 + w2*2.0;
  vec2 cv = (v - vec2(-2.0, 1.5)) / vec2(16.0, 12.5);
  float rc = length(cv);
  float side = smoothstep(-0.35, 0.9, dot(cv/max(rc, 1e-3), vec2(-0.66, -0.75)));       // the lit wall is lower left
  float fil = ridge(vec3(v*0.17 + w2*1.4, 9.0), 0.17);
  float fil2 = ridge(vec3(v*0.45 + w*3.0, 15.0), 0.45);
  float inside = 1.0 - smoothstep(0.55, 1.1, rc);
  float toStars = sat(dot(v, vec2(-0.035, 0.05)) + 0.45);
  // smooth emission: teal in the hollow, gold on the wall, rose and then wine beyond it
  vec3 c = mix(vec3(0.018, 0.052, 0.088), vec3(0.055, 0.170, 0.205), toStars) * inside;
  float wall = exp(-pow((rc - 1.08)/0.17, 2.0));
  c += vec3(0.300, 0.190, 0.080) * wall * side * (0.25 + 1.5*pow(fil, 5.0));
  c += vec3(0.120, 0.150, 0.130) * exp(-pow((rc - 0.93)/0.06, 2.0)) * side;
  c += vec3(0.135, 0.040, 0.052) * smoothstep(0.95, 1.35, rc) * exp(-pow((rc - 1.4)/0.55, 2.0)) * (0.2 + 0.9*side) * (0.4 + 1.1*fil*fil);
  c += vec3(0.020, 0.012, 0.026) * smoothstep(0.7, 1.2, rc);
  c *= 0.62 + 0.55*pow(fil, 3.0) + 0.35*pow(fil2, 4.0);
  // billows and grain at every size (sampled with little warping, or it turns to marble)
  vec3 g = vec3(q*0.8 + w*5.0 + w2*1.2, 0.0);
  float knots = fbmw(g*0.45 + 27.0, 0.36), fine = fbmw(g*1.7 + 51.0, 1.36);
  c *= (0.30 + 1.45*smoothstep(0.34, 0.66, knots)) * (0.72 + 0.56*smoothstep(0.35, 0.65, fine));
  float clot = smoothstep(0.54, 0.68, fbmw(g*0.27 + 63.0, 0.216) + (fine - 0.5)*0.22) * smoothstep(5.0, 12.0, length(v));
  c = mix(c, vec3(0.012, 0.008, 0.012), 0.8*clot);
  c += vec3(0.09, 0.055, 0.035) * clot * (1.0 - clot) * side;
  // two long dark lanes, and a dark mass lower right
  float l1 = dot(v - vec2(-13.0, 9.0), normalize(vec2(0.55, 0.84))) + 4.0*sin(v.x*0.11);
  float l2 = dot(v - vec2(10.0, -2.0), normalize(vec2(0.92, -0.40))) + 3.0*sin(v.y*0.19 + 1.0);
  float lane = exp(-l1*l1/7.0) * smoothstep(32.0, 6.0, abs(v.x + 8.0)) + 0.85*exp(-l2*l2/5.0) * smoothstep(19.0, 4.0, abs(v.y + 6.0));
  float mass = 1.0 - smoothstep(0.55, 1.15, length((v - vec2(21.0, -11.0)) / vec2(14.0, 10.0)));
  float dust = sat((lane + mass) * (0.35 + 1.3*smoothstep(0.3, 0.7, cloud7(vec3(v*0.14 + w2, 41.0)))));
  // one broad river of dust cuts the lit wall in two, so the hollow does not read as a ring
  float l3 = dot(v - vec2(-10.0, -6.0), normalize(vec2(-0.50, 0.87))) + 2.6*sin(v.x*0.23 + 0.6) + (fine - 0.5)*5.0 + (knots - 0.5)*7.0;
  float river = (1.0 - smoothstep(0.4, 4.6, abs(l3))) * smoothstep(-31.0, -20.0, v.x) * (1.0 - smoothstep(-4.0, 3.0, v.x));
  dust = sat(dust + river*(0.75 + 0.6*smoothstep(0.35, 0.65, fil2)));
  c += vec3(0.19, 0.112, 0.052) * exp(-pow((l3 - 3.4)/1.25, 2.0)) * smoothstep(-28.0, -18.0, v.x) * (1.0 - smoothstep(-6.0, 0.0, v.x)) * (0.3 + fil);
  c = mix(c, vec3(0.010, 0.007, 0.011), dust*0.9);
  // the dark bed of dust that the pillars' ridge runs out into
  float bed = 1.0 - smoothstep(0.35, 1.25, length((v - vec2(-3.0, -12.0)) / vec2(14.0, 7.5)) + (knots - 0.5)*0.7);
  c = mix(c, mix(vec3(0.030, 0.017, 0.010), vec3(0.105, 0.058, 0.026), smoothstep(0.35, 0.7, knots)*(0.4 + 0.9*fine)), bed*0.8);
  c += vec3(0.020, 0.085, 0.100) * exp(-dot(q - vec2(0.3, 0.8), q - vec2(0.3, 0.8))/38.0) * (0.5 + knots);     // glow behind the pillars
  c += vec3(0.17, 0.10, 0.05) * dust * (1.0 - dust) * pow(fil2, 3.0) * 0.9;
  // seen with Webb the teal gas is deep blue and the gold wall rust, and both are thinner
  if (infra > 0.0) { float L = dot(c, vec3(0.34, 0.56, 0.10)), cool = smoothstep(-1.1, 1.5, (c.b - c.r)/(L + 0.012)); c = mix(c, L*mix(vec3(1.55, 0.76, 0.36), vec3(0.32, 0.66, 1.95), cool)*0.72, infra); }
  if (rose > 0.0) { float L = dot(c, vec3(0.34, 0.56, 0.10)); c = mix(c, vec3(1.62, 0.50, 0.66)*L*1.15 + vec3(0.030, 0.030, 0.034)*inside*toStars, rose); }
  // thinning into dark space, soonest toward the upper right
  float far = length((v - vec2(-4.0, -3.0)) / vec2(31.0, 23.0)) + 0.55*sat(dot(v, vec2(0.03, 0.035)));
  float body = 1.0 - smoothstep(0.55, 1.35, far);
  c *= 0.35 + 0.65*body;
  c *= 1.0 - 0.55*exp(-dot((v - vec2(15.0, 10.0))/vec2(13.0, 9.0), (v - vec2(15.0, 10.0))/vec2(13.0, 9.0)));
  return vec4(c, body);
}`;

export const SKY_FRAG = /* glsl */`
${COMMON}
${RAY}
uniform sampler2D bgH, bgW;
${EAGLE} uniform float webb, photo, nebula, face, backdrop, enclose, thinOut;
uniform vec3 camDirF, camRightF, camUpF;
void main(){
  vec3 d = rayDir();
  vec3 col = vec3(0.0); float cov = 0.0;
  // the whole nebula: a sheet behind the pillars that turns to face the camera when seen from far off to the side
  vec3 nz = normalize(mix(vec3(0.0,0.0,1.0), -camDirF, face));
  vec3 nx = normalize(cross(vec3(0.0,1.0,0.0), nz)), ny = cross(nz, nx);
  vec3 o = vec3(0.0, 0.0, -7.0);
  float tn = dot(o - camPos, nz) / dot(d, nz);
  if (tn > 0.0 && nebula > 0.0) {
    vec3 h = camPos + d*tn - o; vec2 q = vec2(dot(h, nx), dot(h, ny));
    vec4 e = eagle(q);
    col = e.rgb*e.a*mix(1.0, 0.55, enclose); cov = e.a;
    col *= nebula; cov *= nebula;
    // far off, over the stars and the galaxy: only what glows is left, or the dust would punch a black hole in them
    float solid = mix(1.0, smoothstep(-0.03, 0.17, dot(col, vec3(0.3, 0.6, 0.1))/max(cov, 1e-3)), thinOut);
    col *= solid; cov *= solid;
  }
  // the photographed sky just behind the pillars
  float tb = (-4.0 - camPos.z) / d.z;
  if (tb > 0.0 && photo > 0.0) {
    vec3 h = camPos + d*tb; vec2 q = h.xy / 1.38;
    vec3 n3 = vec3(q*1.1, 1.0);
    vec2 wob = vec2(fbm3(n3*1.7+3.0), fbm3(n3*1.7+9.0)) - 0.5;
    vec2 ref = toRef(q + wob*0.05);
    vec2 uv = (ref - vec2(-1233.0, -500.0)) / vec2(4000.0, 2500.0);
    float edge = max(max(-ref.x, ref.x - 1534.0)/420.0, max(-ref.y, ref.y - 1600.0)/300.0);   // 0 at the photo's border
    float out1 = smoothstep(-0.35, 0.9, edge + (fbm3(n3*0.8+23.0)-0.5)*1.2);
    float detail = fbm(vec3(q*5.0 + wob*5.0, 4.0)) - 0.5;
    float cloud = fbm(vec3(q*0.9 + wob*2.0, 12.0));
    float lane = 1.0 - abs(fbm(vec3(q*1.5 + wob*3.0, 2.0))*2.0 - 1.0);
    vec3 H = texture(bgH, uv).rgb, W = texture(bgW, uv).rgb;
    // outside the photo: the same gas carried on as clouds and dust, thinning into dark space
    H = mix(H, H * (0.6 + 0.8*smoothstep(0.25, 0.8, cloud)), out1);
    W = mix(W, W * (0.6 + 0.8*smoothstep(0.25, 0.8, cloud)), out1);
    float dust = smoothstep(0.8, 1.0, lane) * (0.3 + 0.1*out1) * smoothstep(0.35, 0.65, fbm3(vec3(q*0.6, 33.0)));
    vec3 c = mix(H, W, webb);
    c *= 1.0 + detail*(0.45 - 0.2*out1);
    c = mix(c, c*vec3(0.34, 0.26, 0.27), dust*(1.0 - webb*0.6));
    float space = smoothstep(0.15, 1.6, edge + (cloud-0.5)*2.2 + 0.25*smoothstep(1200.0, 2100.0, ref.x));
    c = mix(c, c*vec3(0.18, 0.2, 0.3), space*0.92);
    // inside the canvas the photo is solid, past it the whole-nebula sheet takes over
    float inside = (1.0 - smoothstep(0.52, 1.0, length((uv-0.5)*2.0) + (cloud-0.5)*0.7)) * (1.0 - smoothstep(0.75, 0.98, length((uv-0.5)*2.0))) * step(abs(uv.x-0.5), 0.5) * step(abs(uv.y-0.5), 0.5);
    float a = photo * inside * backdrop;
    col = c*a + col*(1.0 - a); cov = a + cov*(1.0 - a);
  }
  gl_FragColor = vec4(col, cov);
}`;

/** What lies far beyond the nebula. Close in, we are inside the cloud and it is black; pulling away, the Milky Way's own star clouds
 *  come up behind it: NASA's Deep Star Map, painted on the same great shell as in the galaxy zone (BACK_FRAG there), but turning
 *  with the nebula, so that nothing slides behind it. Scene light, drawn under the developed picture. */
export const BAND_FRAG = /* glsl */`
precision highp float; precision highp sampler3D;
${RAY}
uniform sampler2D sky; uniform mat3 toSky; uniform vec3 shift; uniform float cover, level, lod;             // cover: how much of what lies behind it hides; level: how bright the band is
vec3 at(vec2 uv, float l){ return textureLod(sky, vec2(uv.x*2.0 - 1.0, (uv.y - 0.25)/0.75), l).rgb; }       // the piece of the map round the Eagle Nebula
void main(){
  vec3 c = vec3(0.0);
  if (level > 0.0) {
    vec3 d = rayDir(); float md = dot(shift, d); d = normalize(shift + d*(sqrt(max(md*md + 1.0 - dot(shift, shift), 0.0)) - md));
    vec3 q = toSky*d; vec2 uv = vec2(fract(0.5 - atan(q.y, q.x)/6.2831853), acos(clamp(q.z, -1.0, 1.0))/3.14159265);
    const vec3 Y = vec3(0.25, 0.65, 0.1);
    c = mix(at(uv, lod + 2.0), at(uv, lod), 0.75);
    c *= pow((dot(c, Y) + 0.004)/0.06, -0.17);
    c = max(mix(vec3(dot(c, Y)), c, 0.9), 0.0);
    vec3 b = at(uv, 3.6)*0.2; float cd = 1.0/max(0.15, sqrt(max(1.0 - q.z*q.z, 0.0)));
    for (int i = 0; i < 12; i++) { float a = float(i)*2.3999632, r = 0.0011*sqrt(float(i) + 1.0); b += at(uv + vec2(cos(a)*r*cd, sin(a)*r*2.0), 4.2)*(0.8/12.0); }
    float bl = dot(b, Y);
    c = mix(c, vec3(dot(c, Y)), -0.12);
    c += mix(b, vec3(bl), 0.05)*0.55*(0.055/(bl + 0.022))*mix(0.6, 1.2, smoothstep(0.01, 0.06, bl))*smoothstep(0.0025, 0.012, bl);
    float s = dot(c, vec3(0.3, 0.6, 0.1)); c *= clamp(pow(s/0.055, 0.45), 0.35, 2.4)*1.25;
  }
  gl_FragColor = vec4(max(c, 0.0)*1.265*level, cover);
}`;

/** The stars of the Milky Way round and behind the nebula, near and far: scene light, drawn like the galaxy zone's own stars. */
export const FIELD_VERT = /* glsl */`
precision highp float;
attribute vec3 col; attribute vec3 info;           // info: brightness, how far off it belongs (light years), random
uniform float gain, dist, f, S; uniform vec2 res; uniform mat4 mvPrev;
varying vec3 vCol; varying float vSig, vSize; varying vec2 vSeg;
void main(){
  vec4 a = modelViewMatrix*vec4(position, 1.0), b = mvPrev*vec4(position, 1.0);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; vCol = vec3(0.0); vSeg = vec2(0.0); vSig = 1.0; vSize = 1.0;
  if (a.z > -0.5) return;
  float F = info.x*gain*(1.0 - smoothstep(0.55, 1.15, dist/info.y));           // it goes before it would crowd together round the nebula
  vec2 seg = b.z < -0.5 ? (b.xy/-b.z - a.xy/-a.z)*f : vec2(0.0); float l = length(seg), cap = 11.0*S; if (l > cap) { seg *= cap/l; l = cap; }
  vSig = max(0.52, 0.57*S)*(1.0 + 0.40*smoothstep(1.5, 12.0, F));
  float peak = F*S*S/(6.2832*vSig*vSig + 2.5066*vSig*l); if (peak < 0.0016) return;
  vCol = col*peak; vSeg = seg*0.5; vSize = ceil(vSig*5.5 + max(abs(seg.x), abs(seg.y))) + 1.0; gl_PointSize = vSize;
  gl_Position = projectionMatrix*a; gl_Position.xy += seg/res*gl_Position.w;
}`;
export const FIELD_FRAG = /* glsl */`
precision highp float; varying vec3 vCol; varying float vSig, vSize; varying vec2 vSeg;
void main(){
  vec2 q = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y)*vSize; float L2 = dot(vSeg, vSeg); if (L2 > 0.01) q -= vSeg*clamp(dot(q, vSeg)/L2, -1.0, 1.0);
  gl_FragColor = vec4(vCol*exp(-0.5*dot(q, q)/(vSig*vSig)), 0.0);
}`;

export const VOLUME_FRAG = /* glsl */`
${COMMON}
${RAY}
${CLOUD}
uniform float solid, flatK, pix, jit, dusk;            // solid: the marched cloud; flatK: the same cloud as one picture, for when it is tiny
const vec3 LIGHT = vec3(-0.2169, 0.8677, 0.4471);      // young stars above, a little in front, outside the frame
const vec3 STAR = vec3(0.5591, 1.4091, 0.0);           // the newborn star in the middle pillar's head (z filled in below)
/** Gentle bulges and knots on the front and back of the cloud, in light years. */
float lumps(vec3 p){ return (vn(p*5.3)-0.5)*0.55 + (vn(p*12.1+7.0)-0.5)*0.3 + (vn(p*29.0+3.0)-0.5)*0.15; }
const vec3 SQ = vec3(1.0, 0.8, 1.0);
/** How deep a point lies under the cloud's front or back surface (light years, negative outside). */
float under(vec3 p, vec4 g){ return g.g + lumps(p*SQ)*min(0.2, g.g*0.75)*1.6 - abs(p.z - g.r); }
/** The cloud seen from far off: where the ray meets its face, one picture. Lies exactly where the marched cloud does. */
vec4 picture(vec3 d){
  float z = 0.4, G = 0.0; vec2 ref = vec2(0.0); vec4 g = vec4(0.0);
  for (int i = 0; i < 5; i++) { ref = toRef((camPos + d*((z - camPos.z)/d.z)).xy); G = ground(ref); g = geoAt(ref, G); if (g.a > -0.15) z = mix(z, g.r + g.g*0.85, 0.75); }
  if (abs(ref.x - 450.0) > 1950.0 || ref.y < 0.0 || ref.y > 3400.0) return vec4(0.0);
  float lod = max(0.0, log2(pix * length(camPos) * 660.0)), m = maskAt(ref, G, lod);
  vec3 W = webbAt(ref, G, lod), c = mix(hubbleAt(ref, G, lod)*0.94, W, webb);
  m *= mix(1.0, mix(0.10, 0.80, dense(W)), webb);
  return vec4(c*m, m);
}
void main(){
  vec3 d = rayDir();
  if (d.z > -0.2 || solid + flatK <= 0.0) discard;
  float az = -d.z, side = max(0.04, length(d.xy));
  // the ground comes toward us as it goes down: start where the ray first enters either half
  const float Y0 = -3.18, K = 0.407;
  float ta = (1.9 - camPos.z)/d.z, kn = camPos.z - 1.9 + K*(camPos.y - Y0), kd = d.z + K*d.y;
  if (kn <= 0.0) ta = 0.0; else if (kd < 0.0) ta = min(ta, -kn/kd);
  ta = max(ta, 0.05);
  float tb = (-1.35 - camPos.z)/d.z;
  if (camPos.y + d.y*tb < Y0 - 0.9) tb = max(ta, -camPos.z/d.z);
  vec2 pa = toRef((camPos + d*ta).xy), pb = toRef((camPos + d*tb).xy);
  if (max(pa.x,pb.x) < -1100.0 || min(pa.x,pb.x) > 2350.0 || max(pa.y,pb.y) < 120.0 || min(pa.y,pb.y) > 3400.0) discard;
  if (max(pa.y,pb.y) < 1400.0 && (max(pa.x,pb.x) < 270.0 || min(pa.x,pb.x) > 1460.0)) discard;
  vec3 col = vec3(0.0); float T = 1.0;
  if (solid > 0.0) {
  float dt = clamp(pix*(ta + tb)*0.6, 0.0217, 0.06)/az;
  vec4 gs = geoAt(toRef(STAR.xy), 0.0);
  float zStar = gs.r + gs.g - 0.06;                      // just under the near face, where the photo shows its glow
  float lod = max(0.0, log2(pix * (ta+tb)*0.5 * 660.0));       // screen pixel size in photo texels
  bool lit = false; float shade = 1.0, rimK = 0.0, edgeOn = 0.0, wall = 0.0; vec3 nrm = vec3(0,0,1);
  vec2 ref0 = vec2(0.0), in0 = vec2(0.0); float upK = 0.0, frontSum = 0.0, entry = 0.0, m0 = 0.0; bool within = false;
  float oblique = smoothstep(0.22, 0.48, length(d.xy));      // seen well off the photo's own line of sight
  vec2 Lx = normalize(LIGHT.xy);
  float t = ta + dt*jit, last = dt;
  float tStar = dot(vec3(STAR.xy, zStar) - camPos, d), Tstar = 1.0;
  for (int i = 0; i < 230; i++) {
    if (t < tStar) Tstar = T;
    if (t > tb || T < 0.012) break;
    vec3 p = camPos + d*t;
    vec2 ref = toRef(p.xy);
    float G = ground(ref), C = 1.0 - G, mid = oblique*C*smoothstep(740.0, 800.0, ref.x);      // mid: the middle pillar, which we pass at the widest angle
    // the outline is one drawing pushed back in depth: from the side its smallest nicks would run on as hairs, so it wanders with depth
    vec4 g = geoAt(ref, G);
    float roam = oblique*C*mix(0.7, 1.0, mid)*(1.0 - smoothstep(0.03, 0.11, abs(g.a)));
    if (roam > 0.0) { ref += roam*((vec2(vn(p*29.0), vn(p*29.0 + 17.0)) - 0.5)*15.0 + (vec2(vn(p*67.0 + 5.0), vn(p*67.0 + 31.0)) - 0.5)*7.0); g = geoAt(ref, G); }
    float zz = p.z - g.r, th = g.g, sdf = g.a;
    float gap = abs(zz) - th - 0.2, off = -0.2 - sdf;
    if (gap > 0.0 || off > 0.0) { last = max(dt, max(gap*0.45/az, off*0.8/side)); t += last; within = false; continue; }     // empty: stride on
    vec3 np = p*SQ;
    float h = under(p, g);
    // first touch: walk back to the exact skin, so that no step pattern shows on surfaces seen from the side
    if (!within && h > -0.012 && sdf > -0.02) {
      within = true;
      float a0 = t - last, b0 = t; for (int k = 0; k < 5; k++) { float tm = 0.5*(a0 + b0); vec3 q = camPos + d*tm; vec2 rq = toRef(q.xy); vec4 gq = geoAt(rq, ground(rq)); if (under(q, gq) > -0.012 && gq.a > -0.02) b0 = tm; else a0 = tm; }
      t = b0; entry = b0; last = 0.0; continue;
    }
    if (h < -0.05) within = false;
    // ragged detail finer than the photo: the edge wanders a little, mostly where the cloud is thin at its outline
    vec2 wob = vec2(fbm3(np*17.0), fbm3(np*17.0+41.0)) - 0.5;
    float edgeZone = 1.0 - smoothstep(0.015, 0.09, abs(sdf));
    float m = maskAt(ref + wob*edgeZone*8.0*C, G, lod); if (lit && G > 0.0) m = mix(m, m0, G);
    float dens = smoothstep(-0.012, 0.022, h) * m;
    // close to the outline: the starlight eats the edge into ragged fingers that point back toward the young stars
    // low on the left the photo's cloud simply ends in a clean cut: there it frays out over a third of a light year instead
    float fray = smoothstep(150.0, 60.0, length((ref - vec2(478.0, 1215.0))*vec2(1.0, 1.35))) * smoothstep(1256.0, 1234.0, ref.y - (ref.x - 478.0)*0.55);
    if (sdf < 0.09 + 0.28*fray && C > 0.0) {
      vec2 out2 = -vec2(geoAt(ref + vec2(5.0, 0.0), G).a - geoAt(ref - vec2(5.0, 0.0), G).a, geoAt(ref - vec2(0.0, 5.0), G).a - geoAt(ref + vec2(0.0, 5.0), G).a);
      out2 = normalize(out2 + 1e-5);
      float up = smoothstep(-0.35, 0.85, dot(out2, Lx));
      // streaming gas, bent in all three directions and turning from place to place, so no two strands run parallel
      vec3 P = p + (vec3(fbm3(np*8.0+5.0), fbm3(np*8.0+19.0), fbm3(np*8.0+33.0)) - 0.5)*0.13 + (vec3(vn(np*27.0), vn(np*27.0+9.0), vn(np*27.0+21.0)) - 0.5)*0.035;
      float turn = (vn(p*2.6+61.0) - 0.5)*2.2; mat2 Rt = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
      vec2 Lr = Rt*Lx, al = vec2(dot(P.xy, vec2(Lr.y, -Lr.x)), dot(P.xy, Lr));
      float r1 = fbm3(vec3(al.x*17.0 + P.z*13.0, al.y*15.0, P.z*33.0 - al.x*6.0));               // finer in depth than the skin is thick: long blobs would show as the teeth of a comb from the side
      float r2 = vn(P*47.0 + vn(P*19.0)*2.0);
      float er = (0.55 + 0.45*up) * (max(0.0, r1 - 0.40)*0.27 + (r2 - 0.5)*0.034);
      if (fray > 0.0) er += fray*(0.02 + 0.30*smoothstep(0.30, 0.72, fbm(vec3(p.xy*5.2 + 3.0, p.z*4.0)))*(0.55 + 0.9*r1));
      float sd = sdf - er;
      // the outer skin is thin and patchy
      float skin = smoothstep(-0.007, 0.012 + 0.10*fray, sd) * mix(sat(0.15 + 1.6*smoothstep(0.33, 0.68, fbm3(np*44.0))), 1.0, smoothstep(0.004, 0.055, sd));
      dens *= mix(skin, 1.0, G);
      float zf = exp(-zz*zz/0.014) * C;
      // the glow standing off the lit edges: broken along its length and bent, or it looks ruled
      vec2 bend = (vec2(fbm3(np*2.7 + 3.0), fbm3(np*2.7 + 47.0)) - 0.5)*0.36;
      vec2 o3 = Rt*out2, Pb = P.xy + bend, along = vec2(dot(Pb, vec2(o3.y, -o3.x)), dot(Pb, o3));
      float wisp = smoothstep(0.46, 0.80, fbm3(vec3(along.x*10.0 + P.z*9.0, along.y*9.0, 5.0 + P.z*24.0))) * smoothstep(0.36, 0.6, fbm3(vec3(P.xy*5.3, 17.0 + P.z*14.0)));
      float o1 = min(sd, 0.0);
      float halo = exp(o1/0.022) * (0.4 + 0.9*wisp) + exp(o1/0.085) * wisp * 0.3;
      float outside = 1.0 - smoothstep(-0.006, 0.006, sd);
      halo *= (1.0 - 0.80*mid) * (1.0 - 0.35*oblique);                     // from the side this glow lies across the flank itself and would look like mould
      vec3 hc = mix(vec3(0.34, 0.80, 0.82), vec3(0.20, 0.34, 0.85), webb);
      col += T * hc * halo * up * zf * dt * az * 3.2 * outside;
      // the thin bright front, where the surface is being boiled off
      float front = exp(-abs(sd - 0.004)/0.0075) * smoothstep(0.7, 1.9, t) * (1.0 - 0.7*oblique) * (1.0 - 0.8*mid);
      float patchy = 0.35 + 1.3*smoothstep(0.35, 0.68, fbm3(np*24.0 + 9.0));
      float fr = min(front * patchy * up*up * zf * dt * 5.0, max(0.0, 0.55 - frontSum)); frontSum += fr;
      col += T * mix(vec3(1.0, 0.93, 0.50), vec3(0.85, 0.80, 0.68), webb) * fr;
      // evaporating filaments and knots standing off the lit edges
      float fil = 0.5*smoothstep(0.60, 0.78, fbm(vec3(al.x*26.0 + P.z*19.0, al.y*21.0, P.z*48.0 + 3.0))) * exp(o1/0.035) * outside * up * zf * (1.0 - 0.7*webb);
      if (fil > 0.01) {
        float fa = 1.0 - exp(-fil*dt*22.0);
        col += T * fa * mix(vec3(0.20, 0.12, 0.07), vec3(0.62, 0.62, 0.36), smoothstep(0.5, 0.75, r2)*exp(o1/0.04));
        T *= 1.0 - fa;
      }
      upK = up*C;
    } else upK = 0.0;
    if (dens > 0.002) {
      if (!lit && dens > 0.03) {
        lit = true;
        const float e = 0.012; const vec2 ex = vec2(e*220.0, 0.0), ey = vec2(0.0, e*220.0);
        vec4 gx = geoAt(ref + ex, G), gx0 = geoAt(ref - ex, G), gy = geoAt(ref - ey, G), gy0 = geoAt(ref + ey, G);
        float amp = min(0.2, th*0.75);
        float fx = (gx.r+gx.g) - (gx0.r+gx0.g) + (lumps(np+vec3(e,0,0)) - lumps(np-vec3(e,0,0)))*amp*0.8;
        float fy = (gy.r+gy.g) - (gy0.r+gy0.g) + (lumps(np+vec3(0,e,0)) - lumps(np-vec3(0,e,0)))*amp*0.8;
        nrm = normalize(vec3(-fx/(2.0*e)*0.7, -fy/(2.0*e)*0.7, 1.0));
        shade = clamp(1.0 + (dot(nrm, LIGHT) - 0.447)*0.3, 0.75, 1.18);
        // skin facing the young stars is lit; where there is more gas between it and them, it is in shadow
        float sA = geoAt(ref + vec2(Lx.x, -Lx.y)*11.0, G).a, sB = geoAt(ref + vec2(Lx.x, -Lx.y)*31.0, G).a;
        shade *= mix(1.28 - 0.28*oblique, 0.72, 0.55*smoothstep(-0.01, 0.07, sA) + 0.45*smoothstep(-0.01, 0.09, sB));
        shade = mix(shade, 1.0, 0.75*G);                     // the ground's picture already holds its own light
        ref0 = ref + wob*2.6; m0 = m;
        vec2 out2 = -vec2(geoAt(ref + vec2(4.0,0.0), G).a - geoAt(ref - vec2(4.0,0.0), G).a, geoAt(ref - vec2(0.0,4.0), G).a - geoAt(ref + vec2(0.0,4.0), G).a);
        out2 = normalize(out2 + 1e-5);
        rimK = (1.0 - smoothstep(0.003, 0.028, sdf)) * smoothstep(0.0, 0.85, dot(out2, Lx)) * C * (1.0 - 0.35*mid);
        // a flank the photo never saw: its colour would be one row of pixels drawn out into stripes
        if (oblique*C > 0.0) {
          const vec2 wx = vec2(15.0, 0.0), wy = vec2(0.0, 15.0); vec2 rs = toRef(p.xy);                  // measured broadly, or small nicks leave bright scratches
          vec4 w1 = geoAt(rs + wx, G), w2 = geoAt(rs - wx, G), w3 = geoAt(rs + wy, G), w4 = geoAt(rs - wy, G);
          vec2 sl = vec2(w1.r+w1.g-w2.r-w2.g, w3.r+w3.g-w4.r-w4.g) * (110.0/15.0), ow = vec2(w2.a - w1.a, w3.a - w4.a); float sure = smoothstep(0.02, 0.07, length(ow));        // along the middle of the column no side is the nearest one
          wall = oblique * C * smoothstep(0.92, 0.55, inversesqrt(1.0 + dot(sl, sl))) * mix(0.35, 1.0, smoothstep(740.0, 800.0, ref.x));
          edgeOn = wall * smoothstep(0.24, 0.10, sdf) * smoothstep(0.0, 0.5, -dot(ow/(length(ow) + 1e-5), normalize(d.xy))) * sure;
          // the colour for it comes from the middle of the column, never from the sky beside it
          in0 = ref; for (int k = 0; k < 5; k++) { vec2 gr = vec2(geoAt(in0 + wx, G).a - geoAt(in0 - wx, G).a, geoAt(in0 + wy, G).a - geoAt(in0 - wy, G).a); in0 += gr/(length(gr) + 0.02)*13.0; }
        }
      }
      // seen from the side, the outline pixels would smear into stripes: take colour from a little further in
      float steep = lit ? sat((1.0 - nrm.z)*1.6) * (1.0 - smoothstep(0.02, 0.11, sdf)) * (1.0 - upK*(1.0 - oblique)) * C : 0.0;     // only by the outline: elsewhere it would swirl the photo
      vec2 wob2 = vec2(vn(p*23.0 + 5.0), vn(p*23.0 + 29.0)) - 0.5;
      vec2 cr = ref + wob*2.6*C + steep*(vec2(-nrm.x, nrm.y)*22.0 + wob2*16.0);
      // thin gas in infrared: one colour per ray, so a feature of the photo cannot smear along it
      if (lit) cr = mix(cr, ref0, max(max(webb, G), oblique*(1.0 - mid)));
      float brow = oblique*C*(1.0 - smoothstep(0.015, 0.075, sdf));                        // the turned edge: rows of pixels drawn out along the line of sight, which looks like fur
      cr += brow*(vec2(fbm3(np*13.0 + 71.0), fbm3(np*13.0 + 83.0)) - 0.5)*mix(18.0, 20.0, mid);
      float lodc = lod + max(max(mix(2.6, 1.3, mid)*wall, 0.4*mid), mix(2.6, 1.3, mid)*brow);                           // a steep wall seen from the side: its few photo pixels would show as lines
      vec3 H = hubbleAt(cr, G, lodc);
      vec3 c = H; float thin = 1.0;
      // fine grain of the gas, following the photo's own colour
      float g1 = fbm(np*34.0 + wob.x*3.0), g2 = fbm3(np*105.0);
      float g0 = fbm(np*11.0 + vec3(wob*5.0, 2.0));
      if (webb > 0.0) {
        vec3 W = webbAt(cr, G, lodc), Ws = webbAt(cr, G, lodc + 3.0);
        float k = sat(webb*1.7 - fbm3(vec3(p.xy*1.6, 9.0))*0.7);
        // in infrared the thin gas lets the light through
        float warm = dense(mix(Ws, W, 0.35));
        c = mix(H, W, k); c = mix(c, mix(H, Ws, k), 0.35*k*(1.0 - warm));
        thin = mix(1.0, mix(0.018, 0.66, warm), k);
        if (away > 0.0) {
          vec4 w = solidAt(cr, G, lodc); c = mix(c, w.rgb, away*k*(1.0 - G)); thin = mix(thin, mix(1.0, mix(0.003, 0.8, smoothstep(0.06, 0.7, w.a)), k), away);
          c.b = mix(c.b, min(c.b, c.g*0.62), 0.85*away*smoothstep(0.0, 0.06, c.r - c.b));            // rust and amber, never pink
        }
      }
      if (edgeOn > 0.0) {
        // broad colour from the photo, all the detail from noise fixed in space
        vec3 B = mix(textureLod(colH, in0/CORE, 4.6).rgb, textureLod(colW, in0/CORE, 3.6).rgb, webb);
        vec3 bp = np*6.5 + (vec3(wob, wob.x) * 0.5), to = LIGHT*0.30;
        float n0 = fbm(bp), n1 = fbm(bp + to), f0 = fbm(np*19.0 + 13.0), f1 = fbm(np*19.0 + 13.0 + to);
        float relief = clamp(1.0 + (n0 - n1)*4.2 + (f0 - f1)*2.4, 0.35, 1.9);             // billows lit by the young stars
        B = mix(B, dot(B, vec3(0.3, 0.6, 0.1))*vec3(1.25, 0.93, 0.78), 0.45) * relief * (0.50 + 0.50*smoothstep(0.32, 0.66, n0));
        c = mix(c, B, edgeOn*0.94);
      }
      // through the photo's solid parts the cloud is opaque; where the ground thins out, its whole depth adds up to the picture's own density
      float sigma = 70.0*dens*g.b;
      if (G > 0.0) sigma = mix(sigma, smoothstep(-0.012, 0.022, h) * mix(-log(1.0 - 0.995*m)*0.55/max(th, 0.05), 70.0, smoothstep(0.9, 1.0, m)), G);
      float ds = last > 0.0 ? min(last, dt) : dt*0.3;
      float a = 1.0 - exp(-sigma * thin * ds);
      float crease = smoothstep(0.0, 0.16, abs(g0 - 0.5));                     // dark folds between knots of gas
      float grain = mix((1.0 + (g1-0.48)*0.55 + (g2-0.5)*0.42) * (0.9 + 0.13*crease), 1.0 + (g1-0.48)*0.3, G);
      vec3 s = c * shade * grain;
      // close up: knots and dark threads below the photo's own resolution, fixed to the gas across the line of sight
      float fine = 1.0 - smoothstep(0.0011, 0.0027, pix*t);
      if (fine > 0.0) {
        vec3 q3 = vec3(p.xy + wob*0.012 + p.z*vec2(0.13, 0.09), 0.5);
        float th1 = 1.0 - abs(fbm3(q3*62.0 + g0*5.0)*2.0 - 1.0);
        float kk = fbm3(q3*170.0 + g1*3.0) - 0.5;
        s *= 1.0 + fine*(1.0 - webb*0.6)*(kk*0.75 - 0.26*smoothstep(0.82, 0.98, th1) + 0.1*smoothstep(0.62, 0.8, fbm3(q3*105.0 + 40.0)));
      }
      // the flank turned to us shows no glow of its own: rust, not the teal of the sky beside it
      if (mid > 0.0) { float cool = smoothstep(-0.02, 0.07, max(c.g, c.b) - c.r)*mid*smoothstep(0.004, 0.03, sdf); s = mix(s, dot(s, vec3(0.3, 0.6, 0.1))*vec3(1.50, 0.80, 0.55)*0.80, cool*0.85*(1.0 - webb)); }
      float green = sat((c.g - max(c.r*0.9, c.b*1.05))*7.0)*(1.0 - webb);
      s = mix(s, dot(s, vec3(0.3, 0.6, 0.1))*vec3(1.2, 0.95, 0.68), green*0.65) * (1.0 + green*(fbm3(p*24.0) - 0.56)*1.3);
      // deep inside, the cores are dense and dark
      s *= 1.0 - 0.14*smoothstep(0.05, 0.3, sdf)*(1.0-webb)*C;
      vec3 rc = mix(vec3(0.95, 0.80, 0.42), vec3(0.75, 0.72, 0.62), webb);
      s += rc * rimK * (1.0 - mix(0.8, 0.35, mid)*oblique) * (0.02 + 0.55*smoothstep(0.47, 0.72, g1));
      // red light of the newborn star soaking into the gas around it
      vec3 sp = p - vec3(STAR.xy, zStar);
      float r2 = dot(sp, sp);
      s += vec3(1.0, 0.16, 0.05) * (0.22*exp(-r2/0.0030) + 0.13*exp(-r2/0.022)) * (0.45 + 1.3*smoothstep(0.35, 0.7, g1));
      col += T * a * s;
      T *= 1.0 - a;
    }
    last = within || dens > 0.0 || abs(zz) < th + 0.05 ? dt*(within && t - entry < 0.05 ? 0.3 : 0.55) : dt; t += last;
  }
  // the newborn star: a small hot core deep in its cocoon, crossed by a dark lane
  vec3 sp = vec3(STAR.xy, zStar) - camPos; float b2 = max(0.0, dot(sp, sp) - pow(dot(sp, d), 2.0));
  if (b2 < 0.03) {
    vec3 p0 = camPos + d*dot(sp, d);
    vec2 o = p0.xy - STAR.xy;
    float knot = 0.25 + 1.5*smoothstep(0.3, 0.7, fbm3(p0*55.0));
    // the cocoon: a broad, broken band of dust, not a line
    float lane = dot(o, vec2(0.35, 0.94)) - 0.006 + (fbm3(p0*26.0 + 3.0) - 0.5)*0.06;
    float dark = 1.0 - 0.6*exp(-lane*lane/0.00022) * smoothstep(0.3, 0.62, fbm3(p0*70.0 + 8.0));
    float r = sqrt(b2) * (0.55 + 0.9*fbm3(p0*30.0 + 15.0));
    col += (vec3(3.6, 1.5, 0.8)*exp(-b2/0.00008) + vec3(1.0, 0.2, 0.05)*exp(-r/0.022)*knot*(0.45 + 0.55*Tstar) + vec3(0.14, 0.016, 0.005)*exp(-r*r/0.005)*knot) * dark;
  }
  }
  vec4 o = vec4(col, 1.0 - T) * solid;
  // the flat picture lies under the marched cloud and is only ever faded where the cloud itself is already full, so nothing blinks
  if (flatK > 0.0) o += picture(d) * flatK * (1.0 - o.a);
  // small and far off, the photo's strong colours sink into the dusky rose the whole nebula is turning
  if (dusk > 0.0) {
    float A = max(o.a, 1e-3), L = dot(o.rgb, vec3(0.34, 0.56, 0.10))/A;
    vec3 warm = L*mix(vec3(2.0, 0.62, 0.20), vec3(1.72, 0.84, 0.30), smoothstep(0.03, 0.30, L))*(1.0 - 0.18*dusk), haze = vec3(0.030, 0.062, 0.085)*(0.6 + 0.8*fbm3(vec3(d.xy/az*9.0, 71.0)));
    o.rgb = mix(o.rgb, mix(warm*A, haze*A, 0.62*dusk), min(1.0, dusk*1.3));
  }
  gl_FragColor = o;
}`;

/** Thin veils of dust and gas at other depths; they slide against the pillars and the sky as the camera moves. */
export const VEIL_FRAG = /* glsl */`
${COMMON}
${RAY}
uniform float webb, photo, banks;
vec4 over(vec4 a, vec4 b){ return a + b*(1.0 - a.a); }        // premultiplied, a in front
/** A dark, ragged dust cloud at depth z: centre c and size r in light years, turned by ang; its side facing the middle is lit. */
vec4 bank(vec3 d, float z, vec2 c0, vec2 rad, float ang, float seed, vec3 tint){
  float t = (z - camPos.z)/d.z; if (t <= 0.0) return vec4(0.0);
  vec2 q = (camPos + d*t).xy - c0;
  float cs = cos(ang), sn = sin(ang);
  vec2 l = vec2(cs*q.x + sn*q.y, -sn*q.x + cs*q.y) / rad;
  if (dot(l, l) > 4.0) return vec4(0.0);
  vec3 p = vec3(l*vec2(1.6, 1.1), seed);
  vec2 w = vec2(fbm3(p*1.3+4.0), fbm3(p*1.3+13.0)) - 0.5;
  float n = fbm(p*2.2 + vec3(w*2.0, 0.0)) + (fbm(p*9.0 + vec3(w*2.0, 0.0))-0.5)*0.55;
  float s = 1.0 - length(l + w*0.9) + (n - 0.5)*1.7;
  float near = smoothstep(0.5, 3.0 + 0.1*abs(z), t);
  float a = smoothstep(-0.1, 0.75, s) * (0.55 + 0.9*smoothstep(0.3, 0.7, fbm(p*5.0 + 2.0))) * near * 0.8 * smoothstep(1.5, 3.0, max(rad.x, rad.y));
  float glob = smoothstep(-0.25, 0.75, s) * near * 0.55 * (1.0 - smoothstep(1.5, 3.0, max(rad.x, rad.y)));
  a += glob;
  float facing = sat(0.5 - dot(normalize(q + 1e-3), normalize(c0 + 1e-3))*0.0 + dot(normalize(-c0 + 1e-3), normalize(q + 1e-3))*0.9);
  float rim = smoothstep(-0.3, 0.08, s) * (1.0 - smoothstep(0.08, 0.55, s)) * smoothstep(0.35, 0.7, fbm(p*7.0)) * facing * near * smoothstep(1.5, 3.0, max(rad.x, rad.y));
  vec3 col = vec3(0.010, 0.006, 0.009) + tint*0.12*smoothstep(0.45, 0.75, n);
  a = min(a, 0.93);
  float ra = rim*0.2;
  return vec4(col*a + tint*rim*0.5, a + ra*(1.0 - a));
}
void main(){
  vec3 d = rayDir(); if (d.z > -0.2) discard;
  vec4 o = vec4(0.0);
  if (banks > 0.0) {
    o = bank(d, 9.0, vec2(-6.8, -4.4), vec2(6.0, 2.6), 0.55, 11.0, vec3(0.42, 0.22, 0.11));
    o = over(bank(d, 24.0, vec2(14.0, 7.0), vec2(11.0, 3.6), -0.75, 23.0, vec3(0.13, 0.065, 0.06)), o);
    o = over(bank(d, 60.0, vec2(-23.0, 15.0), vec2(22.0, 7.0), 0.40, 37.0, vec3(0.30, 0.10, 0.11)), o);
    o = over(bank(d, 45.0, vec2(18.0, -17.0), vec2(15.0, 8.0), 0.25, 51.0, vec3(0.36, 0.17, 0.09)), o);
    o *= banks;
  }
  // faint glowing wisps close in front of and behind the pillars
  if (photo > 0.0) {
    for (int i = 0; i < 2; i++) {
      float z = i == 0 ? 2.3 : -2.3;
      float t = (z - camPos.z)/d.z; if (t <= 0.0) continue;
      vec3 h = camPos + d*t; vec2 q = h.xy;
      vec3 p = vec3(q*vec2(0.72, 0.80), 5.0 + float(i)*9.0);
      vec2 w = vec2(fbm3(p*1.3), fbm3(p*1.3+8.0)) - 0.5;
      float n = fbm(p*1.5 + vec3(w*1.1, 0.0));                      // little warping, or it turns to marble
      float streak = smoothstep(0.50, 0.80, n) * (0.45 + 1.1*smoothstep(0.3, 0.7, fbm(p*6.0 + 21.0)));
      float low = 1.0 - smoothstep(-3.6, 0.4, q.y);
      float a = streak * (i == 0 ? 0.05 + 0.09*low : 0.12) * (1.0 - 0.45*webb) * smoothstep(0.2, 1.2, t) * photo * exp(-dot(q, q)/70.0) * (1.0 - 0.75*smoothstep(14.0, 34.0, camPos.z));
      vec3 c = mix(mix(vec3(0.09, 0.19, 0.22), vec3(0.30, 0.20, 0.08), low), mix(vec3(0.05, 0.09, 0.24), vec3(0.32, 0.12, 0.05), low), webb);
      vec4 layer = vec4(c*a, a);
      o = i == 0 ? over(layer, o) : o + layer*(1.0 - o.a);
    }
  }
  gl_FragColor = o;
}`;

export const STAR_VERT = /* glsl */`
attribute vec3 col; attribute vec4 info;          // info: brightness, spike length (photo px), set, random
uniform float webb, gain, scale, weightH, weightW, title, thin; uniform vec2 res; uniform vec3 camPos; uniform mat4 mvPrev;
varying vec3 vCol; varying float vSize, vSpike, vSet, vCore; varying vec2 vRun;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = length(position - camPos);
  float set = info.z;
  float w = set < 0.5 ? 1.0 - smoothstep(0.1, 0.9, webb + (info.w - 0.5)*0.5) : set < 1.5 ? smoothstep(0.05, 0.95, webb*1.25 - info.w*0.3)*0.75 : 1.0 - webb*(info.w > 0.5 ? 1.0 : 0.25)*(1.0 - 0.75*smoothstep(3.0, 7.0, length(position.xy*10.5/(10.5 - position.z) - vec2(0.3, -0.2))));      // away from Webb's own crowd the far stars stay
  float near = clamp(9.0/dist, 0.35, 2.2);
  float f = info.x;
  float peak = clamp(pow(f, mix(0.55, 1.05, webb))*mix(0.62, 0.6, webb)*pow(near, 0.6), 0.0, 2.6) * w * gain * smoothstep(0.15, 0.9, dist);
  // Webb's crowd thins out unevenly and far from the pillars, so that it never has an edge or a ball shape
  if (set > 0.5 && set < 1.5) {
    vec2 q = position.xy - vec2(0.3, -0.2);
    float lobes = sin(q.x*0.9 + 1.3*sin(q.y*0.7))*sin(q.y*1.1 + 2.0 + sin(q.x*0.5));
    float keep = 1.0 - smoothstep(1.2, 7.5, length(q*vec2(0.75, 1.0)) + 1.8*lobes);
    peak *= smoothstep(-0.15, 0.15, keep*1.15 - fract(info.w*7.31) + 0.05);
  }
  // the young cluster: from far off only its few brightest stars are left
  if (set > 2.5) peak = min(2.6, 1.9*f*pow(min(1.0, 50.0/dist), 1.0))*gain;
  peak *= 1.0 - thin*(1.0 - smoothstep(0.35, 1.3, peak));
  // pulling away, Webb's crowd would gather into a glittering ball: it goes while the pillars are still large
  if (set > 0.5 && set < 1.5) peak *= 1.0 - smoothstep(10.5, 26.0, length(camPos) + (info.w - 0.5)*4.0);
  vec2 ndc = gl_Position.xy / gl_Position.w;
  peak *= 1.0 - 0.85*title*(1.0 - smoothstep(-0.12, 0.1, ndc.x))*smoothstep(0.15, 0.3, ndc.y)*(1.0 - smoothstep(0.66, 0.8, ndc.y));
  float core = clamp(0.75 + pow(f, 0.3)*0.35*pow(near, 0.35), 0.8, 3.2) * scale;       // radius in screen px
  float spike = info.y > 0.0 ? info.y / 220.0 / max(dist, 4.0) * res.y * 0.85 : (f > 5.0 && set < 2.0 ? core*4.0 : 0.0);
  vSize = max(core*3.5, spike*2.0) + 2.0;
  // how far it moves on screen until the next blended moment
  vec4 q0 = projectionMatrix * (mvPrev * vec4(position, 1.0));
  vRun = q0.w > 0.0 && gl_Position.w > 0.0 ? (gl_Position.xy/gl_Position.w - q0.xy/q0.w) * res * 0.5 : vec2(0.0);
  float run = length(vRun); if (run > 0.4 && run < 500.0) { peak *= core*1.5/(core*1.5 + run); vSize += run; } else vRun = vec2(0.0);
  gl_PointSize = min(vSize, 700.0);
  vSize = gl_PointSize;
  vCol = col * peak; vSpike = spike; vSet = set; vCore = core;
  if (peak < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const STAR_FRAG = /* glsl */`
precision highp float;
varying vec3 vCol; varying float vSize, vSpike, vSet, vCore; varying vec2 vRun;
void main(){
  vec2 p = (gl_PointCoord - 0.5) * vSize; p.y = -p.y;
  float r2 = dot(vRun, vRun); if (r2 > 0.0) p -= vRun * clamp(dot(p, vRun)/r2, -0.5, 0.5);
  float r = length(p);
  float a = exp(-r*r/(vCore*vCore*0.7)) + 0.07*exp(-r/(vCore*1.6))*step(2.6, vCore);
  if (vSpike > 0.0) {
    float L = vSpike;
    float s = 0.0;
    if (vSet < 0.5) {                       // Hubble: four spikes on the diagonals
      for (int i = 0; i < 2; i++) { float an = i == 0 ? 0.785398 : 2.356194; vec2 u = vec2(cos(an), sin(an)); float al = abs(dot(p, u)), ac = abs(dot(p, vec2(-u.y, u.x))); s += exp(-ac*ac/0.8) * pow(max(0.0, 1.0 - al/L), 1.7); }
      a += s*0.3 + 0.16*exp(-r/(L*0.08));
    } else {                                // Webb: six long spikes and a short level pair
      for (int i = 0; i < 4; i++) { float an = i == 3 ? 0.0 : 0.5236 + float(i)*1.0472; vec2 u = vec2(cos(an), sin(an)); float al = abs(dot(p, u)), ac = abs(dot(p, vec2(-u.y, u.x))); s += exp(-ac*ac/0.7) * pow(max(0.0, 1.0 - al/(i == 3 ? L*0.55 : L)), 1.6); }
      a += s*0.42 + 0.18*exp(-r/(L*0.08));
    }
  }
  if (a < 0.003) discard;
  gl_FragColor = vec4(vCol * a, 0.0);
}`;

/** Display light back into the scene light that the engine's film curve turns into exactly that colour. */
export const DEVELOP_FRAG = /* glsl */`
precision highp float;
uniform sampler2D src, curveInv; uniform float fade; varying vec2 vUv;
vec3 unFilm(vec3 t){
  const mat3 i = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
  const mat3 o = mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  vec3 v = max(inverse(o) * pow(t, vec3(1.0/2.2)), 0.0);
  float l = dot(v, vec3(.2126,.7152,.0722)); v = max(l + (v - l)/1.22, 0.0); v = pow(v, vec3(1.0/1.16));
  v = clamp(v, 0.0, 0.985);
  v = vec3(texture(curveInv, vec2(v.r*0.99609+0.00195, 0.5)).r, texture(curveInv, vec2(v.g*0.99609+0.00195, 0.5)).r, texture(curveInv, vec2(v.b*0.99609+0.00195, 0.5)).r);
  v = exp2(v*(4.026069+12.47393) - 12.47393);
  return max(inverse(i) * v, 0.0);
}
void main(){
  vec4 s = texture(src, vUv);
  const float KNEE = 0.78;
  vec3 base = min(s.rgb, vec3(KNEE));
  vec3 c = unFilm(base) + max(s.rgb - KNEE, 0.0) * 9.0;       // whatever is above the knee is real light and blooms
  gl_FragColor = vec4(c * fade, s.a * fade);
}`;

/** The nebula as one of the galaxy zone's soft pink clouds: the same colours and shape as NEB_FRAG in galaxy-shaders.js. */
export const PINK_VERT = /* glsl */`
uniform float radius; varying vec2 q;
void main(){ q = position.xy; vec4 v = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += position.xy * radius; gl_Position = projectionMatrix * v; }`;
export const PINK_FRAG = /* glsl */`
${COMMON}
uniform float k, fine; varying vec2 q;
void main(){
  float r = length(q);
  vec2 w = vec2(fbm3(vec3(q*1.7, 31.0)), fbm3(vec3(q*1.7, 43.0))) - 0.5;
  float n = fbm(vec3(q*1.9 + w*1.2, 7.0)), n2 = fbm(vec3(q*5.2 + w*2.0, 19.0));
  float shape = 1.0 - smoothstep(0.05, 0.95, r + (n - 0.5)*1.5*fine);
  float tex = mix(0.6, smoothstep(0.28, 0.72, n2)*1.5 + 0.08, fine);
  vec3 hue = vec3(1.0, 0.21, 0.35), c = hue*k*shape*tex;
  c += vec3(0.55, 0.62, 0.85) * dot(hue, vec3(0.8)) * k * exp(-r*r*30.0) * 0.8;
  gl_FragColor = vec4(c, 0.0);
}`;

export const GLOW_VERT = /* glsl */`
uniform float size; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = size; }`;
export const GLOW_FRAG = /* glsl */`
precision highp float; uniform float k;
void main(){
  vec2 p = gl_PointCoord*2.0 - 1.0; float r = length(p*vec2(1.0, 1.25) + 0.18*vec2(sin(p.y*5.0), sin(p.x*4.0+1.0)));
  vec3 c = mix(vec3(0.12, 0.34, 0.42), vec3(0.50, 0.17, 0.22), smoothstep(0.1, 0.42, r)) * exp(-r*r*6.0) * (1.0 - smoothstep(0.7, 1.0, length(p)));
  gl_FragColor = vec4(c*k, 0.0);
}`;
