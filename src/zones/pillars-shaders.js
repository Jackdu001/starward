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

/** The Eagle Nebula as a whole, about 70 light years across, built from a few large uneven structures: a hollow blown by the
 *  young stars (up and to the left), a bright wall of gas round its lower left, two dark lanes, a dark mass lower right and
 *  real empty space toward the upper right. */
const EAGLE = /* glsl */`
float cloud7(vec3 p){ return fbm(p)*0.88 + fbm3(p*23.0+3.0)*0.12; }
float ridge(vec3 p){ return 1.0 - abs(fbm(p)*2.0 - 1.0); }
vec4 eagle(vec2 q){
  if (dot(q, q) > 3600.0) return vec4(0.0);
  vec3 p = vec3(q*0.06, 3.7);
  vec2 w = vec2(fbm3(p*1.1+7.0), fbm3(p*1.1+19.0)) - 0.5;
  vec2 w2 = vec2(fbm3(p*3.6+2.0), fbm3(p*3.6+29.0)) - 0.5;
  vec2 v = q + w*9.0 + w2*2.0;
  vec2 cv = (v - vec2(-2.0, 1.5)) / vec2(16.0, 12.5);
  float rc = length(cv);
  float side = smoothstep(-0.35, 0.9, dot(cv/max(rc, 1e-3), vec2(-0.66, -0.75)));       // the lit wall is lower left
  float fil = ridge(vec3(v*0.17 + w2*1.4, 9.0));
  float fil2 = ridge(vec3(v*0.45 + w*3.0, 15.0));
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
  float knots = fbm(g*0.45 + 27.0), fine = fbm(g*1.7 + 51.0);
  c *= (0.30 + 1.45*smoothstep(0.34, 0.66, knots)) * (0.72 + 0.56*smoothstep(0.35, 0.65, fine));
  float clot = smoothstep(0.54, 0.68, fbm(g*0.27 + 63.0) + (fine - 0.5)*0.22) * smoothstep(5.0, 12.0, length(v));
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
  float river = (1.0 - smoothstep(1.2, 3.8, abs(l3))) * smoothstep(-31.0, -20.0, v.x) * (1.0 - smoothstep(-4.0, 3.0, v.x));
  dust = sat(dust + river*(0.75 + 0.6*smoothstep(0.35, 0.65, fil2)));
  c += vec3(0.20, 0.12, 0.055) * exp(-pow((l3 - 3.4)/0.8, 2.0)) * river * 0.0 + vec3(0.22, 0.13, 0.06) * exp(-pow((l3 - 3.2)/0.9, 2.0)) * smoothstep(-28.0, -18.0, v.x) * (1.0 - smoothstep(-6.0, 0.0, v.x)) * (0.3 + fil);
  c = mix(c, vec3(0.010, 0.007, 0.011), dust*0.9);
  c += vec3(0.020, 0.085, 0.100) * exp(-dot(q - vec2(0.3, 0.8), q - vec2(0.3, 0.8))/38.0) * (0.5 + knots);     // glow behind the pillars
  c += vec3(0.17, 0.10, 0.05) * dust * (1.0 - dust) * pow(fil2, 3.0) * 0.9;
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
uniform sampler2D bgH, bgW, maskTex, colH, colW;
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
    // the pillars, tiny and dark inside the hollow, long before they can be made out
    vec2 ref = toRef(q * (10.5/17.5)); vec2 muv = ref / vec2(1534.0, 1920.0);
    if (muv.x > 0.0 && muv.x < 1.0 && muv.y > 0.0 && muv.y < 0.83) {
      float m = texture(maskTex, muv).r * (1.0 - smoothstep(0.62, 0.8, muv.y));
      col = mix(col, mix(texture(colH, muv).rgb, texture(colW, muv).rgb, webb)*mix(0.85, 0.5, enclose*(1.0 - webb)), m*(1.0-photo)); cov = max(cov, m*(1.0-photo));
    }
    col *= nebula; cov *= nebula;
    // far off, over the stars and the galaxy: only what glows is left, or the dust would punch a black hole in them
    float solid = mix(1.0, smoothstep(0.012, 0.085, dot(col, vec3(0.3, 0.6, 0.1))/max(cov, 1e-3)), thinOut);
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
  // close in, we are inside the cloud: the sky behind is our own deep dark, not whatever lies far beyond
  col += vec3(0.008, 0.007, 0.012)*enclose*(1.0 - cov); cov = mix(cov, 1.0, enclose);
  gl_FragColor = vec4(col, cov);
}`;

export const VOLUME_FRAG = /* glsl */`
${COMMON}
${RAY}
uniform sampler2D colH, colW, maskTex, geoTex; uniform float webb, photo, pix, jit;
const vec3 LIGHT = vec3(-0.2169, 0.8677, 0.4471);      // young stars above, a little in front, outside the frame
const vec3 STAR = vec3(0.5591, 1.4091, 0.0);           // the newborn star in the middle pillar's head (z filled in below)
vec4 geo(vec2 uv){ return texture(geoTex, uv); }
/** Gentle bulges and knots on the front and back of the cloud, in light years. */
float lumps(vec3 p){ return (vn(p*5.3)-0.5)*0.55 + (vn(p*12.1+7.0)-0.5)*0.3 + (vn(p*29.0+3.0)-0.5)*0.15; }
void main(){
  vec3 d = rayDir();
  if (d.z > -0.2 || photo <= 0.0) discard;
  const float ZTOP = 1.9, ZBOT = -1.35; const int N = 150;
  float ta = (min(ZTOP, camPos.z - 0.05) - camPos.z)/d.z, tb = (ZBOT - camPos.z)/d.z;
  float dt = (tb - ta)/float(N);
  // skip rays that never come near the pillars
  vec2 pa = toRef((camPos + d*ta).xy), pb = toRef((camPos + d*tb).xy);
  if (max(pa.x,pb.x) < 270.0 || min(pa.x,pb.x) > 1460.0 || max(pa.y,pb.y) < 120.0 || min(pa.y,pb.y) > 1915.0) discard;
  vec4 gs = geo(toRef(STAR.xy)/vec2(1534.0,1920.0));
  float zStar = gs.r + gs.g - 0.06;                      // just under the near face, where the photo shows its glow
  float lod = max(0.0, log2(pix * (ta+tb)*0.5 * 220.0 * (4608.0/1534.0)));     // screen pixel size in photo texels
  float lodM = max(0.0, lod - 0.85);
  vec3 col = vec3(0.0); float T = 1.0; bool lit = false; float shade = 1.0, rimK = 0.0; vec3 nrm = vec3(0,0,1);
  vec2 uv0 = vec2(0.0); float upK = 0.0, frontSum = 0.0;
  float oblique = smoothstep(0.22, 0.48, length(d.xy));      // seen well off the photo's own line of sight
  vec2 Lx = normalize(LIGHT.xy);
  float t = ta + dt*jit;
  float tStar = dot(vec3(STAR.xy, zStar) - camPos, d), Tstar = 1.0;
  for (int i = 0; i < N + 40; i++) {
    if (t < tStar) Tstar = T;
    if (t > tb || T < 0.012) break;
    vec3 p = camPos + d*t;
    vec2 ref = toRef(p.xy);
    vec2 uv = ref / vec2(1534.0, 1920.0);
    if (uv.x <= 0.0 || uv.x >= 1.0 || uv.y <= 0.0 || uv.y >= 1.0) { t += dt; continue; }
    vec4 g = geo(uv);
    float zz = p.z - g.r, th = g.g, sdf = g.a;
    if (sdf < -0.2 || abs(zz) > th + 0.2) { t += dt * (abs(zz) > th + 0.45 ? 2.5 : 1.0); continue; }
    // ragged detail finer than the photo: the edge wanders a little, mostly where the cloud is thin at its outline
    vec3 np = p*vec3(1.0, 0.8, 1.0);
    vec2 wob = vec2(fbm3(np*17.0), fbm3(np*17.0+41.0)) - 0.5;
    float edgeZone = 1.0 - smoothstep(0.015, 0.09, abs(sdf));
    vec2 uvw = uv + wob * edgeZone * vec2(8.0/1534.0, 8.0/1920.0);
    float m = textureLod(maskTex, uvw, lodM).r;
    float bottom = smoothstep(-4.9, -2.7, p.y + (fbm3(p*2.3)-0.5)*2.6 - abs(p.x + 0.25)*0.3);
    float lum = lumps(np);
    float amp = min(0.2, th*0.75);
    float h = th + lum*amp*1.6 - abs(zz);
    float dens = smoothstep(-0.012, 0.022, h) * smoothstep(0.04, 0.9, m) * bottom;
    // close to the outline: the starlight eats the edge into ragged fingers that point back toward the young stars
    if (sdf < 0.09) {
      vec2 e = vec2(5.0/1534.0, 0.0);
      vec2 out2 = -vec2(geo(uv+e.xy).a - geo(uv-e.xy).a, geo(uv-vec2(0.0, 5.0/1920.0)).a - geo(uv+vec2(0.0, 5.0/1920.0)).a);
      out2 = normalize(out2 + 1e-5);
      float up = smoothstep(-0.35, 0.85, dot(out2, Lx));
      // streaming gas, bent in all three directions and turning from place to place, so no two strands run parallel
      vec3 P = p + (vec3(fbm3(np*8.0+5.0), fbm3(np*8.0+19.0), fbm3(np*8.0+33.0)) - 0.5)*0.13 + (vec3(vn(np*27.0), vn(np*27.0+9.0), vn(np*27.0+21.0)) - 0.5)*0.035;
      float turn = (vn(p*2.6+61.0) - 0.5)*2.2; mat2 Rt = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
      vec2 Lr = Rt*Lx, al = vec2(dot(P.xy, vec2(Lr.y, -Lr.x)), dot(P.xy, Lr));
      float r1 = fbm3(vec3(al.x*17.0, al.y*15.0, P.z*15.0));
      float r2 = vn(P*47.0 + vn(P*19.0)*2.0);
      float er = (0.55 + 0.45*up) * (max(0.0, r1 - 0.40)*0.27 + (r2 - 0.5)*0.034);
      float sd = sdf - er;
      dens *= smoothstep(-0.007, 0.012, sd);
      // the outer skin is thin and patchy
      dens *= mix(sat(0.15 + 1.6*smoothstep(0.33, 0.68, fbm3(np*44.0))), 1.0, smoothstep(0.004, 0.055, sd));
      if (sdf > -0.2) {
        float zf = exp(-zz*zz/0.014);
        vec2 o3 = Rt*out2, along = vec2(dot(P.xy, vec2(o3.y, -o3.x)), dot(P.xy, o3));
        float wisp = smoothstep(0.52, 0.8, fbm(vec3(along.x*14.0, along.y*11.0, 5.0 + P.z*12.0)));
        float o1 = min(sd, 0.0);
        float halo = exp(o1/0.022) * (0.4 + 0.9*wisp) + exp(o1/0.085) * wisp * 0.6;
        float outside = 1.0 - smoothstep(-0.006, 0.006, sd);
        vec3 hc = mix(vec3(0.34, 0.80, 0.82), vec3(0.20, 0.34, 0.85), webb);
        col += T * hc * halo * up * zf * dt * (-d.z) * 3.2 * outside * bottom;
        // the thin bright front, where the surface is being boiled off
        float front = exp(-abs(sd - 0.004)/0.0075) * smoothstep(0.7, 1.9, t);
        float patchy = 0.35 + 1.3*smoothstep(0.35, 0.68, fbm3(np*24.0 + 9.0));
        float fr = min(front * patchy * up*up * zf * dt * 5.0 * bottom, max(0.0, 0.55 - frontSum)); frontSum += fr;
        col += T * mix(vec3(1.0, 0.93, 0.50), vec3(0.85, 0.80, 0.68), webb) * fr;
        // evaporating filaments and knots standing off the lit edges
        float fil = 0.5*smoothstep(0.60, 0.78, fbm(vec3(al.x*26.0, al.y*21.0, P.z*24.0 + 3.0))) * exp(o1/0.035) * outside * up * zf * bottom * (1.0 - 0.7*webb);
        if (fil > 0.01) {
          float fa = 1.0 - exp(-fil*dt*22.0);
          col += T * fa * mix(vec3(0.20, 0.12, 0.07), vec3(0.62, 0.62, 0.36), smoothstep(0.5, 0.75, r2)*exp(o1/0.04));
          T *= 1.0 - fa;
        }
      }
      upK = up;
    } else upK = 0.0;
    if (dens > 0.002) {
      if (!lit && dens > 0.03) {
        lit = true;
        float e = 0.012;
        vec4 gx = geo(uv + vec2(e*220.0/1534.0, 0.0)), gx0 = geo(uv - vec2(e*220.0/1534.0, 0.0));
        vec4 gy = geo(uv - vec2(0.0, e*220.0/1920.0)), gy0 = geo(uv + vec2(0.0, e*220.0/1920.0));
        float fx = (gx.r+gx.g) - (gx0.r+gx0.g) + (lumps(np+vec3(e,0,0)) - lumps(np-vec3(e,0,0)))*amp*0.8;
        float fy = (gy.r+gy.g) - (gy0.r+gy0.g) + (lumps(np+vec3(0,e,0)) - lumps(np-vec3(0,e,0)))*amp*0.8;
        nrm = normalize(vec3(-fx/(2.0*e)*0.7, -fy/(2.0*e)*0.7, 1.0));
        shade = clamp(1.0 + (dot(nrm, LIGHT) - 0.447)*0.3, 0.75, 1.18);
        // skin facing the young stars is lit; where there is more gas between it and them, it is in shadow
        float sA = geo(uv + vec2(Lx.x*0.05*220.0/1534.0, -Lx.y*0.05*220.0/1920.0)).a;
        float sB = geo(uv + vec2(Lx.x*0.14*220.0/1534.0, -Lx.y*0.14*220.0/1920.0)).a;
        shade *= mix(1.28 - 0.28*oblique, 0.72, 0.55*smoothstep(-0.01, 0.07, sA) + 0.45*smoothstep(-0.01, 0.09, sB));
        uv0 = uv + wob*0.0016;
        vec2 ex = vec2(4.0/1534.0, 0.0), ey = vec2(0.0, 4.0/1920.0);
        vec2 out2 = -vec2(geo(uv+ex).a - geo(uv-ex).a, geo(uv-ey).a - geo(uv+ey).a);
        out2 = normalize(out2 + 1e-5);
        rimK = (1.0 - smoothstep(0.003, 0.028, sdf)) * smoothstep(0.0, 0.85, dot(out2, normalize(LIGHT.xy)));
      }
      // seen from the side, the outline pixels would smear into stripes: take colour from a little further in
      float steep = lit ? sat((1.0 - nrm.z)*1.6) * (1.0 - smoothstep(0.02, 0.11, sdf)) * (1.0 - upK*(1.0 - oblique)) : 0.0;     // only by the outline: elsewhere it would swirl the photo
      vec2 wob2 = vec2(vn(p*23.0 + 5.0), vn(p*23.0 + 29.0)) - 0.5;
      vec2 cuv = uv + wob*0.0016 + steep*(vec2(-nrm.x, nrm.y)*vec2(22.0/1534.0, 22.0/1920.0) + wob2*vec2(16.0/1534.0, 16.0/1920.0));
      // thin gas in infrared: one colour per ray, so a feature of the photo cannot smear along it
      if (lit) cuv = mix(cuv, uv0, webb);
      vec3 H = textureLod(colH, cuv, lod).rgb;
      vec3 c = H; float op = g.b;
      float thin = 1.0;
      if (webb > 0.0) {
        vec3 W = textureLod(colW, cuv, lod).rgb;
        float k = sat(webb*1.7 - fbm3(vec3(p.xy*1.6, 9.0))*0.7);
        c = mix(H, W, k);
        // in infrared the thin gas lets the light through: only the dense, warm-coloured parts stay solid
        vec3 Ws = textureLod(colW, cuv, lod + 3.0).rgb;
        float solid = smoothstep(0.02, 0.42, Ws.r);
        c = mix(c, mix(H, Ws, k), 0.5*k*(1.0 - solid));
        thin = mix(1.0, mix(0.26, 0.66, solid), k);
      }
      float a = 1.0 - exp(-dens * op * 70.0 * thin * dt);
      // fine grain of the gas, following the photo's own colour
      float g1 = fbm(np*34.0 + wob.x*3.0), g2 = fbm3(np*105.0);
      float g0 = fbm(np*11.0 + vec3(wob*5.0, 2.0));
      float crease = smoothstep(0.0, 0.16, abs(g0 - 0.5));                     // dark folds between knots of gas
      float grain = (1.0 + (g1-0.48)*0.55 + (g2-0.5)*0.42) * (0.9 + 0.13*crease);
      vec3 s = c * shade * grain;
      // close up: knots and dark threads below the photo's own resolution, fixed to the gas across the line of sight
      float fine = 1.0 - smoothstep(0.0011, 0.0027, pix*t);
      if (fine > 0.0) {
        vec3 q3 = vec3(p.xy + wob*0.012 + p.z*vec2(0.13, 0.09), 0.5);
        float th1 = 1.0 - abs(fbm3(q3*62.0 + g0*5.0)*2.0 - 1.0);
        float kn = fbm3(q3*170.0 + g1*3.0) - 0.5;
        s *= 1.0 + fine*(1.0 - webb*0.6)*(kn*0.75 - 0.26*smoothstep(0.82, 0.98, th1) + 0.1*smoothstep(0.62, 0.8, fbm3(q3*105.0 + 40.0)));
      }
      float green = sat((c.g - max(c.r*0.9, c.b*1.05))*7.0)*(1.0 - webb);
      s = mix(s, dot(s, vec3(0.3, 0.6, 0.1))*vec3(1.2, 0.95, 0.68), green*0.65) * (1.0 + green*(fbm3(p*24.0) - 0.56)*1.3);
      // deep inside, the cores are dense and dark
      s *= 1.0 - 0.14*smoothstep(0.05, 0.3, sdf)*(1.0-webb);
      vec3 rc = mix(vec3(0.95, 0.80, 0.42), vec3(0.75, 0.72, 0.62), webb);
      s += rc * rimK * (1.0 - 0.8*oblique) * (0.02 + 0.55*smoothstep(0.47, 0.72, g1));
      // red light of the newborn star soaking into the gas around it
      vec3 sp = p - vec3(STAR.xy, zStar);
      float r2 = dot(sp, sp);
      s += vec3(1.0, 0.16, 0.05) * (0.22*exp(-r2/0.0030) + 0.13*exp(-r2/0.022)) * (0.45 + 1.3*smoothstep(0.35, 0.7, g1));
      col += T * a * s;
      T *= 1.0 - a;
    }
    t += dens > 0.0 || abs(zz) < th + 0.05 ? dt*0.55 : dt;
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
  float a = (1.0 - T) * photo;
  gl_FragColor = vec4(col * photo, a);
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
    o = over(bank(d, 24.0, vec2(14.0, 7.0), vec2(11.0, 3.6), -0.75, 23.0, vec3(0.34, 0.15, 0.13)), o);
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
      vec3 p = vec3(q*vec2(0.9, 0.62), 5.0 + float(i)*9.0);
      vec2 w = vec2(fbm3(p*1.3), fbm3(p*1.3+8.0)) - 0.5;
      float n = fbm(p*1.2 + vec3(w*3.5, 0.0));
      float streak = smoothstep(0.55, 0.82, n);
      float low = 1.0 - smoothstep(-3.6, 0.4, q.y);
      float a = streak * (i == 0 ? 0.05 + 0.30*low : 0.16) * smoothstep(0.2, 1.2, t) * photo;
      vec3 c = mix(mix(vec3(0.09, 0.19, 0.22), vec3(0.30, 0.20, 0.08), low), mix(vec3(0.05, 0.09, 0.24), vec3(0.32, 0.12, 0.05), low), webb);
      vec4 layer = vec4(c*a, a);
      o = i == 0 ? over(layer, o) : o + layer*(1.0 - o.a);
    }
    // a few small dark globules drifting at other depths
    float soft = photo * (1.0 - 0.7*webb);
    o = o + bank(d, -2.0, vec2(4.3, 0.5), vec2(0.55, 0.13), 1.15, 61.0, vec3(0.20, 0.17, 0.12))*soft*(1.0 - o.a);
    o = o + bank(d, -3.2, vec2(5.6, -1.9), vec2(1.0, 0.24), 0.9, 67.0, vec3(0.16, 0.14, 0.12))*soft*(1.0 - o.a);
    o = o + bank(d, -1.2, vec2(-4.6, -0.6), vec2(0.6, 0.17), 1.9, 71.0, vec3(0.20, 0.15, 0.09))*soft*(1.0 - o.a);
    // the murk the pillars stand in
    float t = (1.4 - camPos.z)/d.z;
    if (t > 0.0) {
      vec2 q = (camPos + d*t).xy;
      float n = fbm(vec3(q*0.8, 71.0));
      float n2 = fbm(vec3(q*vec2(2.6, 1.3) + n*3.0, 5.0));
      float a = sat((1.0 - smoothstep(-4.6, -2.7, q.y + (n-0.5)*2.4 + (n2-0.5)*1.2))) * 0.8 * photo * exp(-q.x*q.x/14.0) * (1.0 - smoothstep(24.0, 48.0, camPos.z));
      vec3 c = mix(vec3(0.085, 0.045, 0.02), vec3(0.06, 0.025, 0.03), webb) * (0.3 + 1.3*smoothstep(0.35, 0.72, n2));
      o = over(vec4(c*a, a), o);
    }
  }
  gl_FragColor = o;
}`;

export const STAR_VERT = /* glsl */`
attribute vec3 col; attribute vec4 info;          // info: brightness, spike length (photo px), set, random
uniform float webb, gain, scale, weightH, weightW, title, thin; uniform vec2 res; uniform vec3 camPos;
varying vec3 vCol; varying float vSize, vSpike, vSet, vCore;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = length(position - camPos);
  float set = info.z;
  float w = set < 0.5 ? 1.0 - smoothstep(0.1, 0.9, webb + (info.w - 0.5)*0.5) : set < 1.5 ? smoothstep(0.05, 0.95, webb*1.25 - info.w*0.3)*0.75 : 1.0 - webb*(info.w > 0.5 ? 1.0 : 0.25);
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
  peak *= 1.0 - thin*(1.0 - smoothstep(0.35, 1.3, peak));
  // pulling away, Webb's crowd would gather into a glittering ball: it goes while the pillars are still large
  if (set > 0.5 && set < 1.5) peak *= 1.0 - smoothstep(11.5, 26.0, length(camPos))*(1.0 - 0.3*smoothstep(1.6, 2.5, peak));
  vec2 ndc = gl_Position.xy / gl_Position.w;
  peak *= 1.0 - 0.85*title*(1.0 - smoothstep(-0.12, 0.1, ndc.x))*smoothstep(0.15, 0.3, ndc.y)*(1.0 - smoothstep(0.66, 0.8, ndc.y));
  float core = clamp(0.75 + pow(f, 0.3)*0.35*pow(near, 0.35), 0.8, 3.2) * scale;       // radius in screen px
  float spike = info.y > 0.0 ? info.y / 220.0 / max(dist, 4.0) * res.y * 0.85 : (f > 5.0 && set < 2.0 ? core*4.0 : 0.0);
  vSize = max(core*3.5, spike*2.0) + 2.0;
  gl_PointSize = min(vSize, 700.0);
  vSize = gl_PointSize;
  vCol = col * peak; vSpike = spike; vSet = set; vCore = core;
  if (peak < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const STAR_FRAG = /* glsl */`
precision highp float;
varying vec3 vCol; varying float vSize, vSpike, vSet, vCore;
void main(){
  vec2 p = (gl_PointCoord - 0.5) * vSize; p.y = -p.y;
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

export const GLOW_VERT = /* glsl */`
uniform float size; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = size; }`;
export const GLOW_FRAG = /* glsl */`
precision highp float; uniform float k;
void main(){
  vec2 p = gl_PointCoord*2.0 - 1.0; float r = length(p*vec2(1.0, 1.25) + 0.18*vec2(sin(p.y*5.0), sin(p.x*4.0+1.0)));
  vec3 c = mix(vec3(0.12, 0.34, 0.42), vec3(0.50, 0.17, 0.22), smoothstep(0.1, 0.42, r)) * exp(-r*r*6.0) * (1.0 - smoothstep(0.7, 1.0, length(p)));
  gl_FragColor = vec4(c*k, 0.0);
}`;
