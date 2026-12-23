// Shaders for the galaxy zone. Everything is in light years from the galaxy's centre, galactic axes.
const COMMON = /* glsl */`
precision highp float;
precision highp sampler3D;
uniform sampler2D map, base;       // map: young light, dust, pink gas, grain. base: old light, arm strength, bar share
uniform sampler3D noiseTex;        // clouds, threads, billows, fine clouds
uniform vec3 camP;
const float HALF = 65000.0;
const vec3 EXT = vec3(0.68, 1.0, 1.40);
vec2 mapUv(vec2 p){ return vec2(0.5 - p.y / (2.0 * HALF), 0.5 - p.x / (2.0 * HALF)); }
vec4 layers(vec2 p, float lod){ vec4 m = textureLod(map, mapUv(p), lod); return m * m; }
vec4 broad(vec2 p, float lod){ vec4 m = textureLod(base, mapUv(p), lod); return m * m; }
float sech2(float z, float h){ float c = cosh(min(abs(z) / h, 12.0)); return 1.0 / (c * c); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// How much of the thin dust layer lies between the camera and the point p: returns the optical depth.
float dustTo(vec3 p){
  vec3 d = camP - p; float len = length(d); d /= max(len, 1e-3);
  const float H = 90.0; float tau = 0.0;
  if (abs(d.z) > 0.15) {
    float part = 0.5 * abs(tanh(camP.z / H) - tanh(p.z / H));
    if (part >= 0.002) tau = layers(p.xy + d.xy * clamp(-p.z / d.z, 0.0, len), 1.0).g * 3.4 * part / abs(d.z);
  } else {
    float L = min(len, 14000.0);
    for (int i = 0; i < 6; i++) {
      float a = (float(i) + 0.5) / 6.0, s = L * a * a;
      vec3 q = p + d * (len - s);
      tau += (layers(q.xy, 3.0).g + 0.05) * 3.0 * sech2(q.z, 200.0) / 400.0 * (L * 2.0 * a / 6.0) * smoothstep(250.0, 1500.0, s);
    }
  }
  return tau;
}
`;

export const VOL_VERT = /* glsl */`void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const RAY = /* glsl */`
uniform mat4 invProj; uniform mat3 camRot; uniform vec2 res;
vec3 ray(){ vec4 v = invProj * vec4(gl_FragCoord.xy / res * 2.0 - 1.0, 0.0, 1.0); return normalize(camRot * (v.xyz / v.w)); }
`;

// ---------- the disk, bulge and bar ----------
// The old stars, the bulge and the bar are smooth, so they are added up along the ray. The young stars, the pink gas and
// the dust lie in a thin, gently rolling layer: that one is drawn as seven leaves, one above the other, each as sharp as
// the picture allows and each hiding a little of what lies below. They slide against each other as the camera climbs.
export const VOL_FRAG = /* glsl */`
${COMMON}${RAY}
uniform float phase, fade, gain, pixAng, sunDim, oldK, low, knot, home;
uniform vec3 sunP, m16P;
const int LEAVES = 7;
const float CA = 0.6157, SA = -0.7880;                                  // the bar: -52 degrees
float roll(vec2 p){ return (textureLod(noiseTex, vec3(p / 9000.0, 0.31), 3.0).r - 0.5) * 420.0; }
/** Light per light year of the smooth parts at a place. */
vec3 smoothLight(vec3 p, float front){
  float r = length(p.xy); vec3 e = vec3(0.0); vec2 q = vec2(p.x * CA + p.y * SA, -p.x * SA + p.y * CA);          // q: along and across the bar
  if (r < 62000.0) {
    vec4 b = broad(p.xy, 0.0);
    float warm = 1.0 - smoothstep(4500.0, 14500.0, r);
    vec3 oldC = mix(mix(vec3(0.40, 0.49, 0.76), vec3(0.66, 0.57, 0.50), smoothstep(33000.0, 14000.0, r)), vec3(1.0, 0.60, 0.27), warm);
    float o = pow(b.r * (1.0 - smoothstep(33000.0, 51000.0, r)), 1.5) * 0.95 * mix(oldK, 1.0, warm) * (1.0 - 0.32 * smoothstep(8000.0, 11000.0, r) * smoothstep(23000.0, 17000.0, r));
    o += 0.013 * exp(-max(r - 26000.0, 0.0) / 10000.0) * (1.0 - smoothstep(42000.0, 62000.0, r));
    o *= 1.0 - 0.32 * smoothstep(1800.0, 4200.0, abs(q.y)) * smoothstep(11500.0, 8500.0, r);          // the disk beside the bar is dimmer, so the bar stands out
    e += oldC * o * mix(front, 1.0, warm) * (1.0 - 0.75 * b.b) * (0.86 * sech2(p.z, 600.0) / 1200.0 + 0.14 * sech2(p.z, 1900.0) / 3800.0);
  }
  if (r < 16000.0) {
    float e2 = length(vec3(q.x / 6900.0, q.y / 2350.0, p.z / 1250.0)), ck = length(vec3(p.xy / 1500.0, p.z / 1050.0));
    float vein = layers(p.xy, 0.5).g;
    e += (vec3(1.0, 0.67, 0.33) * exp(-pow(e2, 1.8) * 1.3) / 2900.0 * 1.55 + vec3(1.0, 0.74, 0.44) * exp(-pow(ck, 0.8) * 2.3) / 1500.0 * 4.4 + vec3(1.0, 0.86, 0.66) * exp(-ck * ck * 22.0) / 500.0 * 3.0) * exp(-vein * 2.3);
  }
  return e;
}
/** One leaf of the thin layer: what it lets through (a) and what it adds. */
void leaf(vec3 p, float h, float t, float share, float slant, inout vec3 col, inout vec3 T){
  float r = length(p.xy); if (r > 53000.0) return;
  float foot = max(t * pixAng, 0.05) / sqrt(slant), lod = log2(foot / 23.2);
  float close = smoothstep(30.0, 9.0, foot), open = smoothstep(25.0, 260.0, t);          // close: the map runs out, real texture takes over
  if (open <= 0.0) return;
  vec4 m = layers(p.xy, max(lod, close * 1.2)), b = broad(p.xy, max(lod - 2.0, 0.0));
  vec4 ms = close > 0.0 ? layers(p.xy, max(lod, 2.6)) : m;
  float wB = smoothstep(40.0, 10.0, foot), wC = smoothstep(8.0, 2.0, foot), wD = smoothstep(1.7, 0.45, foot);
  vec4 A = textureLod(noiseTex, p / 3300.0, max(0.0, log2(foot / 12.9)));
  vec3 w = A.rag - 0.5; float rim = 1.0 - smoothstep(41000.0, 51000.0, r + w.x * 9000.0);
  vec4 B = wB > 0.0 ? textureLod(noiseTex, p / 760.0 + w * 0.42 + 0.37, max(0.0, log2(foot / 3.0))) : vec4(0.5, 0.42, 0.5, 0.5);
  vec3 w2 = B.rag - 0.5;
  vec4 C = wC > 0.0 ? textureLod(noiseTex, p / 165.0 + w2 * 0.32 + 0.71, max(0.0, log2(foot / 0.64))) : vec4(0.5, 0.42, 0.5, 0.5);
  vec4 D = wD > 0.0 ? textureLod(noiseTex, p / 36.0 + (C.rag - 0.5) * 0.25 + 0.13, max(0.0, log2(foot / 0.14))) : vec4(0.5, 0.42, 0.5, 0.5);
  float n = 0.5 + (A.r - 0.5) * 0.80 + (B.r - 0.5) * 0.75 * wB + (C.r - 0.5) * 0.50 * wC + (D.r - 0.5) * 0.35 * wD;
  float rg = 0.42 + (A.g - 0.42) * 0.55 + (B.g - 0.42) * 0.62 * wB + (C.g - 0.42) * 0.36 * wC + (D.g - 0.42) * 0.16 * wD;

  // every cluster and every thread of the map lives at its own height, and this leaf gets only its own. The heights change slowly
  // from place to place and a dust thread is thin: a rough height map, or a thick layer, would pull the flat map up into bristles.
  vec4 H = textureLod(noiseTex, vec3(p.xy / 1900.0, 0.83), max(2.6, log2(foot / 7.4)));
  float hd = textureLod(noiseTex, vec3(p.xy / 2700.0 + 0.37, 0.19), max(3.0, log2(foot / 10.5))).r;
  vec2 dh = (vec2(H.r - 0.5, hd - 0.5) * vec2(900.0, 620.0) + vec2(0.0, 60.0 * (1.0 - low))); dh = (clamp(dh, -150.0, 150.0) - h) / vec2(42.0, 25.0); vec2 own = exp(-0.5 * dh * dh) * vec2(3.67, 6.14);

  // dust: the map holds the lanes; up close every border is torn into threads by the noise
  float cover = clamp(0.20 * rim + sqrt(ms.g) * 0.95 + 0.18 * sqrt(ms.r) + 0.10 * b.g, 0.0, 1.0);
  float body = smoothstep(0.0, 0.26, n * 0.62 + rg * 0.55 - (1.06 - 0.68 * cover)), web = smoothstep(0.46, 0.92, rg) * smoothstep(0.32, 0.60, A.r * 0.6 + B.a * 0.4);
  float wide = close < 1.0 ? layers(p.xy, max(lod, 0.0) + 2.4).g : 0.0;                                  // the soft body of each lane, under its threads
  float c = mix(m.g * 1.25 * own.y + wide * 0.30, body * (0.30 + 0.95 * smoothstep(0.30, 0.75, rg)) * (0.35 + 0.65 * cover) + web * (0.38 + 0.50 * cover) * rim, close);
  float fold = mix(1.0, 0.25 + 1.5 * smoothstep(0.34, 0.68, B.r * 0.6 + A.r * 0.4), wB);                      // up close a dark cloud has lit folds and deep ones
  c *= mix(1.0, 1.9, close * low) * mix(1.0, 0.45 + 1.1 * smoothstep(0.25, 0.60, B.g), wB * (1.0 - close));
  vec3 a = exp(-c * open * share * 7.0 * EXT / max(slant, 0.35));

  // young light, broken into clouds and folds; pink gas
  float billow = pow(smoothstep(mix(0.32, 0.42, knot), mix(0.92, 0.86, knot), n * 0.62 + rg * 0.42), 1.7) * 2.5 + mix(0.12, 0.04, knot);
  float y = mix(m.r * own.x, ms.r * 1.15 * billow, close);
  float near = sunDim > 0.0 ? 1.0 - sunDim * smoothstep(2200.0, 700.0, distance(p.xy, sunP.xy)) : 1.0;
  vec3 e = mix(vec3(0.17, 0.37, 1.0), vec3(0.52, 0.70, 1.0), smoothstep(0.10, 0.55, mix(m.r, y, close))) * y * 3.5;
  e += vec3(1.0, 0.87, 0.74) * b.r * 0.30 * rim * (0.55 * billow + 0.40 * billow * billow) * close * low;                              // close by, the old stars gather in cream-coloured clouds
  e += vec3(0.17, 0.32, 0.80) * b.g * 0.18 * rim * mix(1.0, billow, close * 0.8);
  if (home > 0.0) {                                                                                         // the dive home falls through a star cloud, not into a hole. All leaves share its folds, or seven of them would average to a flat patch
    vec4 N = textureLod(noiseTex, vec3(p.xy / 700.0 + w.xy * 0.5, 0.31), max(1.6, log2(foot / 2.7))); float hs = distance(p.xy, sunP.xy) * (0.6 + 0.8 * N.r), fo = smoothstep(0.34, 0.70, N.r * 0.55 + N.g * 0.45);
    e += mix(vec3(0.26, 0.43, 1.0), vec3(0.56, 0.71, 1.0), fo) * exp(-hs * hs / 2.6e5) * (0.10 + 1.60 * fo * fo) * home; c += (1.0 - fo) * 0.30 * exp(-hs * hs / 2.6e5) * home;
  }
  float torn = mix(1.0, 0.22 + 1.55 * smoothstep(0.34, 0.74, n * 0.55 + rg * 0.55), wB);                      // the painted blobs are round: fold them once their shape can be seen
  float pk = mix(m.b * own.x * torn, ms.b * 1.5 * (0.25 + 1.6 * smoothstep(0.35, 0.8, rg)) * smoothstep(0.42, 0.62, n), close) * (1.0 - low * smoothstep(1700.0, 900.0, distance(p.xy, m16P.xy)));      // the Pillars zone draws that one itself
  e *= exp(-c * 1.2); e += mix(vec3(1.0, 0.15, 0.29), vec3(1.0, 0.56, 0.60), smoothstep(0.10, 0.60, mix(m.b, pk, close))) * pk * 2.6 * exp(-c * 0.3);      // the gas lies on the near side of its lane
  e *= near * share * open * mix(mix(0.14, 0.36, smoothstep(250.0, 1500.0, t)), 1.0, smoothstep(700.0, 7000.0, t));      // close by, the haze breaks up into single stars
  e += (1.0 - a) * mix(vec3(0.50, 0.305, 0.185), vec3(0.21, 0.108, 0.055), close * low) * mix(0.006 + pow(b.r, 1.5) * (1.0 - 0.70 * b.b) + m.r * 0.13, 0.015 + b.r * 0.18 + ms.r * 0.05, close) * fold;      // the brown glow of starlight caught in the dust
  col += T * e; T *= a;
}
void main(){
  vec3 rd = ray(), col = vec3(0.0), T = vec3(1.0);
  float dz = abs(rd.z) < 1e-4 ? -1e-4 : rd.z, slant = abs(rd.z);
  float ta = (6000.0 - camP.z) / dz, tb = (-6000.0 - camP.z) / dz, tIn = max(min(ta, tb), 0.0), tOut = min(max(ta, tb), 2.6e5);
  float j = fract(hash(gl_FragCoord.xy) + phase), t = tIn;
  if (dz < 0.0) for (int k = 0; k < LEAVES; k++) {                     // the camera looks down through them, top one first. Their heights shift from pixel to pixel and moment to moment, or seven copies of the map would show as rows of dashes
    float h = 165.0 - 55.0 * (float(k) + j - 0.5), tk = (h - camP.z) / dz;
    tk = (h + roll(camP.xy + rd.xy * tk) - camP.z) / dz; tk = (h + roll(camP.xy + rd.xy * tk) - camP.z) / dz;
    if (tk <= t) continue;
    int steps = k == 0 || t == tIn ? 16 : 1; float span = tk - t;
    for (int i = 0; i < steps; i++) { float u0 = float(i) / float(steps), u = u0 + j / float(steps), s = steps == 1 ? u : 1.0 - (1.0 - u) * (1.0 - u); vec3 p = camP + rd * (t + span * s); col += T * smoothLight(p, t == tIn ? mix(0.6, 1.0, low) : 1.2) * span / float(steps) * (steps == 1 ? 1.0 : 2.0 * (1.0 - u)); }
    t = tk;
    leaf(camP + rd * tk, h, tk, 1.0 / float(LEAVES), slant, col, T);
  }
  for (int i = 0; i < 14; i++) { float u = (float(i) + j) / 14.0, span = tOut - t; if (span <= 0.0) break; col += T * smoothLight(camP + rd * (t + span * u * u), 1.2) * span / 14.0 * 2.0 * u; }
  col *= gain;
  col += (hash(gl_FragCoord.xy + 17.3) - 0.5) * 0.03 * col;
  gl_FragColor = vec4(col * fade, (1.0 - dot(T, vec3(0.3, 0.55, 0.15))) * fade);
}`;

// ---------- star dust ----------
// The countless faint stars of the disk, as crisp specks a few pixels apart at any height: a new, finer set fades in
// each time the camera halves its distance. They lie on three levels of the disk, so they shift against each other.
export const DUST_FRAG = /* glsl */`
${COMMON}${RAY}
uniform mat3 view, viewPrev; uniform vec3 camPrev; uniform float f, fade, k, S, trail, clump, low, cap;
vec3 rnd(ivec2 c, int s){ uvec3 v = uvec3(uint(c.x + 1048576), uint(c.y + 1048576), uint(s)); v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v) / 4294967295.0; }
void main(){
  vec3 rd = ray(), col = vec3(0.0);
  float sg = max(0.52, 0.55 * S), i2 = 0.5 / (sg * sg);
  for (int s = 0; s < 3; s++) {
    float z = s == 0 ? 230.0 : s == 1 ? 20.0 : -210.0, t = (z - camP.z) / rd.z;
    if (t <= 1.0) continue;
    vec3 p = camP + rd * t; float r = length(p.xy); if (r > 52000.0) continue;
    vec3 v = view * rd * t; float px = f / -v.z;                       // pixels per light year, face on
    // light years on this level -> pixels
    vec3 vx = view[0], vy = view[1]; vec2 h = v.xy / -v.z;
    vec2 jx = (vx.xy + h * vx.z) * px, jy = (vy.xy + h * vy.z) * px;
    vec3 o = viewPrev * (p - camPrev); vec2 m = (o.xy / -o.z - h) * f * trail; float mm = dot(m, m), ml = sqrt(mm); if (ml > cap * S) { m *= cap * S / ml; ml = cap * S; mm = ml * ml; }
    float lod = log2(max(1.0, 1.0 / (px * 23.2))); vec4 g = layers(p.xy, max(lod, 1.5)), b = broad(p.xy, 0.0);
    float amount = b.r * 0.55 * (1.0 - smoothstep(38000.0, 51000.0, r)) + g.r * 1.8 + b.g * 0.12; if (amount < 0.002) continue;
    vec3 tint = mix(mix(mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.88, 0.76), low), vec3(1.0, 0.72, 0.44), smoothstep(14000.0, 6000.0, r)), vec3(0.45, 0.66, 1.0), clamp(g.r * 4.0, 0.0, 0.8));
    float hide = s == 0 ? exp(-g.g * 0.5) : exp(-g.g * 3.0), sum = 0.0;
    vec4 c1 = textureLod(noiseTex, vec3(p.xy / 2600.0, 0.13 + z / 2600.0), 1.0), c2 = textureLod(noiseTex, vec3(p.xy / 640.0 + (c1.ra - 0.5) * 0.5, 0.57 + z / 640.0), max(0.0, log2(1.0 / (px * 2.5))));
    float cl = smoothstep(0.30, 0.85, c1.r * 0.45 + c2.r * 0.55); amount *= mix(1.0, 0.12 + 3.0 * cl * cl, clump);
    float L = log2(max(5.5 * S / px, 0.02)), fl = floor(L), fr = L - fl;
    for (int q = 0; q < 2; q++) {
      float size = exp2(fl + float(q)), w = q == 0 ? 1.0 - fr : fr; vec2 c = floor(p.xy / size);
      for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
        vec2 id = c + vec2(x, y); vec3 a = rnd(ivec2(id), s * 64 + int(fl) + q + 20);
        vec2 e = (id + a.xy) * size - p.xy, u = jx * e.x + jy * e.y;
        if (mm > 0.01) u -= m * clamp(dot(u, m) / mm, 0.0, 1.0);
        sum += w * 0.043 * pow(1.004 - a.z, -0.85) * exp(-dot(u, u) * i2);
      }
    }
    col += tint * (amount * hide * sum / (1.0 + 0.4 * ml / sg)) * smoothstep(20.0, 420.0, t);      // a level fades as the camera passes through it
  }
  gl_FragColor = vec4(col * k * fade, 0.0);
}`;

// ---------- single clouds near the road: dark dust and small glowing nebulae ----------
export const CLOUD_FRAG = /* glsl */`
precision highp float; precision highp sampler3D;
${RAY}
#define NB 24
uniform sampler3D noiseTex; uniform vec3 toLight; uniform float phase, fade, pixAng; uniform int nBlob;
uniform vec4 blobP[NB];      // centre from the camera, radius; near to far
uniform vec4 blobK[NB];      // kind (0 dust, 1 glowing gas), strength, seed, stretch
uniform vec4 blobQ[NB];      // long axis, own fade
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
const vec3 EXT = vec3(0.82, 1.0, 1.20);
void main(){
  vec3 rd = ray(), col = vec3(0.0), T = vec3(1.0);
  float j = fract(hash(gl_FragCoord.xy) + phase);
  for (int i = 0; i < NB; i++) {
    if (i >= nBlob || T.g < 0.02) break;
    vec3 c = blobP[i].xyz; float R = blobP[i].w, b = dot(c, rd), h = b * b - dot(c, c) + R * R;
    if (h <= 0.0) continue;
    h = sqrt(h); float t0 = max(b - h, 0.0), t1 = b + h; if (t1 <= t0) continue;
    float kind = blobK[i].x, K = blobK[i].y * blobQ[i].w, seed = blobK[i].z, st = blobK[i].w; vec3 ax = blobQ[i].xyz;
    if (K <= 0.0) continue;
    const int STEPS = 44;
    float dt = (t1 - t0) / float(STEPS), k = dt / R;
    float lod = log2(max(max(t0, 1.0) * pixAng, dt * 0.10) / R * 256.0);       // detail the picture can hold
    for (int s = 0; s < STEPS; s++) {
      float t = t0 + (float(s) + j) * dt;
      vec3 q = (rd * t - c) / R; float l = length(q); if (l > 1.0) continue;
      vec4 n = textureLod(noiseTex, q * 0.34 + seed * vec3(3.7, 7.1, 1.3), max(0.0, lod - 1.6));
      vec4 f = textureLod(noiseTex, q * 1.35 + (n.rab - 0.5) * 0.30 + seed * 5.0, max(0.0, lod + 0.4));
      vec3 qw = q + (n.rab - 0.5) * vec3(1.5) + (f.rab - 0.5) * 0.42, al = ax * dot(qw, ax), e = al + (qw - al) * st;      // long and narrow along its own axis, bent and torn
      float fall = 1.0 - smoothstep(0.05, 1.0, length(e) * 0.92 + (n.r - 0.5) * 0.7);
      fall *= 1.0 - smoothstep(0.55, 1.0, l);
      float open = smoothstep(18.0, 110.0, t);
      if (fall <= 0.01) continue;
      vec4 g = textureLod(noiseTex, q * 5.2 + (f.rab - 0.5) * 0.45 + seed, max(0.0, lod + 2.4));
      float body = fall * 0.80 + (n.g - 0.42) * 0.60 + (f.g - 0.42) * 0.75 + (f.r - 0.5) * 0.45 + (g.g - 0.42) * 0.34 + (g.r - 0.5) * 0.18;
      if (kind < 0.5) {
        float dens = pow(smoothstep(0.32, 0.95, body), 1.5) * smoothstep(0.0, 0.25, fall) * open;
        if (dens <= 0.0) continue;
        // light from the galaxy's centre and from the band around, dimmed by the cloud itself
        vec3 lq = q + toLight * 0.11;
        float over = textureLod(noiseTex, lq * 0.34 + seed * vec3(3.7, 7.1, 1.3), 1.0).g * 0.55 + textureLod(noiseTex, lq * 1.35 + (n.rab - 0.5) * 0.30 + seed * 5.0, 1.0).g * 0.55;
        float lit = smoothstep(0.16, -0.10, over - (n.g + f.g) * 0.55 + 0.02) ;
        vec3 a = exp(-dens * K * k * 6.5 * EXT);
        col += T * (1.0 - a) * (vec3(0.0016, 0.0012, 0.0011) + vec3(0.034, 0.019, 0.010) * lit * (1.2 - dens));
        T *= a;
      } else {
        // a small nebula: pink gas in folds, a pale heart off to one side, dark lanes across it
        float lump = fall * 0.75 + (n.r - 0.5) * 1.5 + (n.g - 0.42) * 0.55 + (f.r - 0.5) * 0.5 + (f.g - 0.42) * 0.35 + (g.g - 0.42) * 0.22;
        float dens = smoothstep(0.30, 1.05, lump) * fall * open, wall = smoothstep(0.35, 0.95, f.g * 0.55 + g.g * 0.35 + n.g * 0.2);
        vec3 off = q - ax * 0.22; float core = exp(-dot(off, off) * 13.0);
        vec3 hue = mix(vec3(1.0, 0.19, 0.24), vec3(0.95, 0.24, 0.44), fract(seed * 3.1));
        vec3 em = hue * (0.22 + 1.5 * wall * wall) + (vec3(1.0, 0.62, 0.52) * wall * 2.6 + vec3(0.25, 0.42, 0.62) * 0.5) * core;
        if (kind > 1.5) em = mix(vec3(0.20, 0.36, 0.80), vec3(0.62, 0.74, 1.0), core) * (0.25 + 1.1 * wall) * (0.35 + 1.4 * core);      // or the blue haze of a young star cloud
        float dk = dens * smoothstep(0.50, 0.66, f.a * 0.35 + n.a * 0.40 + g.r * 0.25);
        vec3 a = exp(-dk * K * k * 6.0 * EXT);
        col += T * em * dens * K * k * 1.25;
        T *= a;
      }
    }
  }
  float Ta = dot(T, vec3(0.3, 0.55, 0.15));
  gl_FragColor = vec4(col * fade, (1.0 - Ta) * fade);
}`;

// ---------- stars ----------
const TRAIL = /* glsl */`
uniform mat3 view, viewPrev; uniform vec2 res; uniform float f;
`;
// Stars across the whole galaxy.
export const STAR_VERT = /* glsl */`
${COMMON}${TRAIL}
attribute vec4 col;
uniform vec3 camPrev; uniform float k, S, nearFade, farFade, trail, sunDim, hi, cap; uniform vec3 sunP;
varying vec3 vCol; varying float vSig, vSize; varying vec2 vSeg;
void main(){
  vec3 rel = position - camP; vec3 v = view * rel;
  float d = length(rel);
  gl_PointSize = 1.0; vSeg = vec2(0.0); vCol = vec3(0.0); vSig = 1.0; vSize = 1.0;
  gl_Position = projectionMatrix * vec4(v, 1.0);
  if (v.z > -1.0 || abs(gl_Position.x) > gl_Position.w * 1.02 || abs(gl_Position.y) > gl_Position.w * 1.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float L = col.a * col.a * 60.0;
  float F = L * 2.6e8 / (d * d + 1.0e4) * S * S;
  F = F / (1.0 + F / (0.55 * L + 0.05));
  F *= k * smoothstep(nearFade * 0.3, nearFade, d) * smoothstep(farFade, farFade * 0.35, d);
  if (hi > 0.0) F *= mix(1.0, mix(0.28, 1.0, smoothstep(0.015, 0.14, layers(position.xy, 2.5).r)) * clamp(pow(L / 2.2, 0.45), 0.3, 2.0), hi);      // from far away only the arms sparkle, and few stars stand out
  if (sunDim > 0.0) F *= 1.0 - sunDim * smoothstep(2200.0, 700.0, distance(position.xy, sunP.xy));
  vec2 seg = vec2(0.0);
  if (trail > 0.0) { vec3 w = viewPrev * (position - camPrev); if (w.z < -1.0) seg = (w.xy / -w.z - v.xy / -v.z) * f * trail; float l = length(seg); if (l > cap * S) seg *= cap * S / l; }
  float len = length(seg);
  vSig = max(0.52, 0.56 * S) * (1.0 + 0.40 * smoothstep(2.0, 14.0, F));
  float peak = F / (6.2832 * vSig * vSig + 2.5066 * vSig * len);
  if (peak < 0.0016) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vCol = col.rgb * exp(-dustTo(position) * EXT) * peak;
  gl_Position.xy += seg / res * gl_Position.w;                       // centre of the trail
  vSeg = seg * 0.5; vSize = ceil(vSig * 5.0 + max(abs(seg.x), abs(seg.y))) + 1.0; gl_PointSize = vSize;
}`;

export const STAR_FRAG = /* glsl */`
precision highp float;
uniform float fade;
varying vec3 vCol; varying float vSig, vSize; varying vec2 vSeg;
void main(){
  vec2 q = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y) * vSize;
  float L2 = dot(vSeg, vSeg); if (L2 > 0.01) q -= vSeg * clamp(dot(q, vSeg) / L2, -1.0, 1.0);
  gl_FragColor = vec4(vCol * exp(-0.5 * dot(q, q) / (vSig * vSig)) * fade, 1.0);
}`;

// The stars close round the camera on the way through the arm: an endless box of them, drawn as short trails.
export const LOCAL_VERT = /* glsl */`
${COMMON}${TRAIL}
attribute vec3 p; attribute vec4 col;
uniform vec3 boxOff, camMove; uniform float box, k, S, maxLen, dMin, dMax, high, clump;
varying vec3 vCol; varying vec2 q; varying float len, sig;
void main(){
  vec3 rel = mod(p * box - boxOff, box) - 0.5 * box;
  float d = length(rel);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (d < dMin || d >= dMax) return;
  vec3 a = view * rel, b = viewPrev * (rel + camMove);
  float L = col.a * col.a * 60.0;
  float sc = box / 7200.0, F = L * 2.4e5 * sc * sc / (d * d + 6.0e3 * sc * sc);                  // the same picture at every box size
  F = F / (1.0 + F / (2.0 * L + 0.1));
  F *= k * smoothstep(0.5 * box, 0.30 * box, d) * smoothstep(110.0 * sc, 480.0 * sc, d) * (0.12 * high / 700.0 + (1.0 - 0.12 * high / 700.0) * sech2(camP.z + rel.z, high));
  if (a.z > -1.0 || F < 0.004) return;
  if (clump > 0.0) {                                          // they gather in clouds, thickest in the arms, and dust lanes run between them
    vec3 w = camP + rel; float n = textureLod(noiseTex, w / 2900.0, 1.0).r * 0.45 + textureLod(noiseTex, w / 830.0 + 0.4, 1.0).r * 0.55, arm = smoothstep(0.0, 0.12, layers(w.xy, 3.0).r);
    F *= mix(1.0, (0.10 + 3.2 * pow(smoothstep(0.36, 0.80, n), 1.5)) * (0.55 + 0.9 * arm), clump);
    F *= mix(1.0, clamp(pow(F / 3.0, 0.65), 0.05, 2.2), min(1.0, clump * 1.2));                      // a few bright ones and ever more faint ones, not an even sprinkle
    if (F < 0.004) return;
  }
  vec2 jit = vec2(projectionMatrix[2][0], projectionMatrix[2][1]) * res * 0.5;
  vec2 s1 = res * 0.5 + a.xy / -a.z * f - jit;
  vec2 s0 = b.z < -1.0 ? res * 0.5 + b.xy / -b.z * f - jit : s1;
  if (abs(s1.x - res.x * 0.5) > res.x * 0.55 || abs(s1.y - res.y * 0.5) > res.y * 0.56) return;
  vec2 dir = s1 - s0; len = length(dir);
  float cap = maxLen * S;
  if (len > cap) { dir *= cap / len; len = cap; }
  dir = len > 1e-3 ? dir / len : vec2(1.0, 0.0);
  sig = max(0.55, 0.60 * S) * (1.0 + 0.35 * smoothstep(1.0, 9.0, F));
  float peak = F / (6.2832 * sig * sig + 2.5 * sig * len);
  vCol = col.rgb * peak;
  float r = sig * 3.2;
  q = vec2(position.x > 0.0 ? len + r : -r, position.y * r);
  vec2 s = s1 - dir * len + dir * q.x + vec2(-dir.y, dir.x) * q.y;
  gl_Position = vec4(s / res * 2.0 - 1.0, 0.0, 1.0);
}`;

export const LOCAL_FRAG = /* glsl */`
precision highp float;
uniform float fade;
varying vec3 vCol; varying vec2 q; varying float len, sig;
void main(){
  float x = q.x - clamp(q.x, 0.0, len), r2 = (x * x + q.y * q.y) / (sig * sig);
  gl_FragColor = vec4(vCol * exp(-0.5 * r2) * fade, 1.0);
}`;

// Stars for the fall home: spread evenly over every power of ten round the Sun, so the field never runs out.
// view is the camera's direction in the middle of the frame, the same for all its moments: the camera rolls as it falls, and the engine's
// zoom blur would smear moments that are rolled against each other into small tilted boxes. So every star is one line, straight away from the Sun.
export const FALL_VERT = /* glsl */`
precision highp float;
attribute vec4 col;                        // position: place from the Sun
uniform vec3 sunRel, sunPrev; uniform mat3 view; uniform vec2 res; uniform float k, S, f;
varying vec3 vCol; varying float vSig, vSize; varying vec2 vSeg;
void main(){
  vec3 rel = position + sunRel, v = view * rel; float d = length(rel), R = length(position);
  gl_PointSize = 1.0; vSeg = vec2(0.0); vCol = vec3(0.0); vSig = 1.0; vSize = 1.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (v.z > -1e-3) return;
  float L = col.a * col.a * 60.0; L *= clamp(pow(L / 0.7, 0.7), 0.05, 6.0); float F = L * R * R / (d * d + 0.02 * R * R);      // few bright, most faint
  F = F / (1.0 + F / (6.0 * L + 0.4)) * k * S * S * smoothstep(0.02, 0.3, d / R);
  vSig = max(0.55, 0.6 * S) * (1.0 + 0.5 * smoothstep(1.0, 9.0, F));
  vec3 w = view * (position + sunPrev); vec2 seg = w.z < -1e-3 ? (w.xy / -w.z - v.xy / -v.z) * f : vec2(0.0);
  float l = length(seg), cap = 34.0 * S; if (l > cap) { seg *= cap / l; l = cap; }
  float peak = F / (6.2832 * vSig * vSig + 1.6 * vSig * l); if (peak < 0.002) return;
  vCol = mix(vec3(dot(col.rgb, vec3(0.3, 0.6, 0.1))), col.rgb, 0.62) * peak; vSeg = seg * 0.5; vSize = ceil(vSig * 5.5 + max(abs(seg.x), abs(seg.y))) + 1.0; gl_PointSize = vSize;
  gl_Position = projectionMatrix * vec4(v / max(-v.z, 1e-3) * 10.0, 1.0); gl_Position.xy += (seg / res + vec2(projectionMatrix[2][0], projectionMatrix[2][1]) * smoothstep(0.3, 1.2, l)) * gl_Position.w;      // a line needs no smoothing of its edges, and is thinner without
}`;

// ---------- pink star-forming clouds, one small billboard each ----------
export const NEB_VERT = /* glsl */`
${COMMON}
attribute vec4 p; attribute vec2 s;
uniform float S, k, f, big; uniform vec2 res;
varying vec2 q; varying vec3 vCol; varying float vSeed, vFine;
void main(){
  vec3 rel = p.xyz - camP; vec3 v = mat3(viewMatrix) * rel; float d = length(rel);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (v.z > -p.w) return;
  float px = p.w * f / -v.z;                                  // radius on screen
  float shown = max(px, 1.25 * S);
  float amp = s.y * k * pow(px / shown, 2.0) * (1.0 - smoothstep(12.0 * S * big, 42.0 * S * big, px));
  if (amp < 0.004) return;
  float tau = dustTo(p.xyz);
  vec3 hue = mix(vec3(1.0, 0.20, 0.30), vec3(0.95, 0.26, 0.58), fract(s.x * 7.3));
  vCol = hue * amp * exp(-tau * EXT * 0.6);
  vSeed = s.x; vFine = smoothstep(2.0, 6.0, px);
  q = position.xy;
  vec4 c = projectionMatrix * vec4(v, 1.0);
  c.xy += position.xy * shown * 2.0 / res * c.w;
  gl_Position = c;
}`;

export const NEB_FRAG = /* glsl */`
precision highp float; precision highp sampler3D;
uniform sampler3D noiseTex; uniform float fade;
varying vec2 q; varying vec3 vCol; varying float vSeed, vFine;
void main(){
  float r = length(q);
  vec4 n = textureLod(noiseTex, vec3(q * 0.21 + vSeed * 7.0, vSeed * 3.0), 0.0);
  vec4 n2 = textureLod(noiseTex, vec3(q * 0.7 + (n.ra - 0.5) * 0.4 + vSeed * 13.0, vSeed), 1.0);
  float shape = 1.0 - smoothstep(0.10, 1.0, r + (n.r - 0.5) * 1.7 * vFine);
  shape *= 1.0 - smoothstep(0.55, 0.97, r);                    // never reaches the edge of its card
  float tex = mix(0.6, smoothstep(0.3, 0.9, n2.g) * 1.9 + 0.12, vFine);
  vec3 c = vCol * shape * tex;
  c += vec3(0.55, 0.62, 0.85) * dot(vCol, vec3(0.8)) * exp(-r * r * 30.0) * 0.8;       // the young stars in the middle
  gl_FragColor = vec4(c * fade, 1.0);
}`;

// ---------- a few galaxies far beyond ours ----------
export const FAR_VERT = /* glsl */`
attribute vec3 dir; attribute vec4 g; attribute vec3 tint;
uniform float S; uniform vec2 res;
varying vec2 q; varying vec4 vG; varying vec3 vT;
void main(){
  vec3 v = mat3(viewMatrix) * dir;
  if (v.z > -0.1) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 c = projectionMatrix * vec4(v * 1000.0, 1.0);
  c.xy += position.xy * g.x * S * 2.0 / res * c.w;
  q = position.xy; vG = g; vT = tint;
  gl_Position = c;
}`;

export const FAR_FRAG = /* glsl */`
precision highp float; precision highp sampler3D;
uniform sampler3D noiseTex; uniform float fade;
varying vec2 q; varying vec4 vG; varying vec3 vT;
void main(){
  float ca = cos(vG.y), sa = sin(vG.y);
  vec2 p = mat2(ca, -sa, sa, ca) * q; p.y /= vG.z;
  float r = length(p);
  if (r > 1.0) discard;
  float th = atan(p.y, p.x);
  float arm = 0.5 + 0.5 * cos(2.0 * (th - log(r + 0.05) * 2.6));
  float n = textureLod(noiseTex, vec3(p * 0.45 + vG.w, vG.w), 0.0).r;
  float disk = exp(-r * 4.0) * (0.35 + 1.1 * arm * arm) * (0.3 + 1.4 * n) * (1.0 - smoothstep(0.7, 1.0, r));
  vec3 c = vT * disk * 0.11 + vec3(1.0, 0.78, 0.55) * exp(-r * r * 38.0) * 0.16;
  gl_FragColor = vec4(c * fade, 1.0);
}`;

// ---------- the far band, seen from inside ----------
// NASA's Deep Star Map, the same file the sky zone shows and developed the same way, but painted on a great shell
// round the Sun instead of at infinity: as the camera flies out, the star clouds ahead grow and slide apart.
export const BACK_FRAG = /* glsl */`
precision highp float;
${RAY}
uniform sampler2D sky; uniform float k, w, lod, rich; uniform vec3 e0, e1, e2, shift;
void main(){
  vec3 d = ray();
  float md = dot(shift, d); d = normalize(shift + d * (sqrt(max(md * md + 1.0 - dot(shift, shift), 0.0)) - md));
  vec3 q = vec3(dot(d, e0), dot(d, e1), dot(d, e2));
  vec2 uv = vec2(fract(0.5 - atan(q.y, q.x) / 6.2831853), acos(clamp(q.z, -1.0, 1.0)) / 3.14159265);
  vec3 c = textureLod(sky, uv, lod).rgb;
  c = mix(textureLod(sky, uv, lod + 2.0).rgb, c, mix(0.4, 0.75, rich));
  float l = dot(c, vec3(0.25, 0.65, 0.1));
  c *= pow((l + 0.004) / 0.06, -0.17);
  c = max(mix(vec3(dot(c, vec3(0.25, 0.65, 0.1))), c, 0.9), 0.0);
  vec3 b = textureLod(sky, uv, 3.6).rgb * 0.2; float cd = 1.0 / max(0.15, sqrt(max(1.0 - q.z * q.z, 0.0)));
  for (int i = 0; i < 12; i++) { float a = float(i) * 2.3999632, r = 0.0011 * sqrt(float(i) + 1.0); b += textureLod(sky, uv + vec2(cos(a) * r * cd, sin(a) * r * 2.0), 4.2).rgb * (0.8 / 12.0); }
  float bl = dot(b, vec3(0.25, 0.65, 0.1));
  float grey = dot(c, vec3(0.25, 0.65, 0.1));
  c = mix(c, vec3(grey), mix(0.22, -0.12, rich));
  c += mix(b, vec3(bl), mix(0.45, 0.05, rich)) * mix(1.0, 0.55, rich) * (0.055 / (bl + 0.022)) * mix(0.6, 1.2, smoothstep(0.01, 0.06, bl)) * smoothstep(0.0025, 0.012, bl);
  // farther in, the band is nearer and richer: deeper rift, brighter star clouds
  float s = dot(c, vec3(0.3, 0.6, 0.1)); c *= mix(1.0, clamp(pow(s / 0.055, 0.45), 0.35, 2.4) * 1.25, rich);
  gl_FragColor = vec4(max(c, 0.0) * k * w, w);
}`;
