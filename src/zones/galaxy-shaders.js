// Shaders for the galaxy zone. Everything is in light years from the galaxy's centre, galactic axes.
const COMMON = /* glsl */`
precision highp float;
precision highp sampler3D;
uniform sampler2D map, base;       // map: young light, dust, pink gas, grain. base: old light, arm strength, bar share
uniform sampler3D noiseTex;        // clouds, threads, billows, fine clouds
uniform vec3 camP;
const float HALF = 65000.0;
const vec3 EXT = vec3(0.80, 1.0, 1.26);
vec2 mapUv(vec2 p){ return vec2(0.5 - p.y / (2.0 * HALF), 0.5 - p.x / (2.0 * HALF)); }
vec4 layers(vec2 p, float lod){ vec4 m = textureLod(map, mapUv(p), lod); return m * m; }
vec4 broad(vec2 p, float lod){ vec4 m = textureLod(base, mapUv(p), lod); return m * m; }
float sech2(float z, float h){ float c = cosh(min(abs(z) / h, 12.0)); return 1.0 / (c * c); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// How much of the thin dust layer lies between the camera and the point p: returns the optical depth.
float dustTo(vec3 p){
  vec3 d = camP - p; float len = length(d); d /= max(len, 1e-3);
  const float H = 90.0;
  if (abs(d.z) > 0.15) {
    float part = 0.5 * abs(tanh(camP.z / H) - tanh(p.z / H));
    if (part < 0.002) return 0.0;
    vec4 m = layers(p.xy + d.xy * clamp(-p.z / d.z, 0.0, len), 1.0);
    return m.g * 3.4 * part / abs(d.z);
  }
  float tau = 0.0, L = min(len, 14000.0);
  for (int i = 0; i < 6; i++) {
    float a = (float(i) + 0.5) / 6.0, s = L * a * a;
    vec3 q = p + d * (len - s);
    tau += (layers(q.xy, 3.0).g + 0.05) * 3.0 * sech2(q.z, 200.0) / 400.0 * (L * 2.0 * a / 6.0) * smoothstep(250.0, 1500.0, s);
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
export const VOL_FRAG = /* glsl */`
${COMMON}${RAY}
uniform float pixAng, phase, fade, gain, sunDim;
uniform vec3 sunP;

void main(){
  vec3 rd = ray();
  vec3 col = vec3(0.0), T = vec3(1.0);
  // the part of the ray inside the slab and the outer circle
  float dz = abs(rd.z) < 1e-5 ? 1e-5 : rd.z;
  float za = (-7000.0 - camP.z) / dz, zb = (7000.0 - camP.z) / dz;
  float tIn = max(min(za, zb), 0.0), tOut = max(za, zb);
  float A = dot(rd.xy, rd.xy), B = dot(camP.xy, rd.xy), C = dot(camP.xy, camP.xy) - 58000.0 * 58000.0;
  float D = B * B - A * C;
  if (D > 0.0 && A > 1e-9) { D = sqrt(D); tIn = max(tIn, (-B - D) / A); tOut = min(tOut, (-B + D) / A); } else if (C > 0.0) tOut = -1.0;
  float j = fract(hash(gl_FragCoord.xy) + phase);
  float t = tIn, ca = cos(-0.908), sa = sin(-0.908);                   // the bar: -52 degrees
  for (int i = 0; i < 200; i++) {
    if (t >= tOut || max(T.r, T.g) < 0.012) break;
    float z = camP.z + rd.z * t;
    float dt = min(max(min(26.0, 9.0 + 0.016 * t), (abs(z) - 260.0) * 0.2) / max(abs(rd.z), 0.10), 14.0 + 0.045 * t + 0.25 * max(abs(camP.z) - 300.0, 0.0));
    dt = min(dt, tOut - t + 1.0);
    float ts = t + dt * j;
    vec3 p = camP + rd * ts;
    t += dt;
    float r = length(p.xy), az = abs(p.z), foot = max(ts * pixAng, 0.3), res3 = max(foot, dt * 0.12);
    float lod = log2(foot / 23.2);
    vec4 b = broad(p.xy, max(lod - 2.0, 0.0));
    vec3 e = vec3(0.0); float dust = 0.0;

    // the thin layer: young stars, pink gas and dust
    if (az < 1100.0 && r < 57000.0) {
      float close = smoothstep(26.0, 7.0, foot);                         // the map runs out of detail here: real 3D texture takes over
      vec4 m = layers(p.xy, max(lod, close * 0.8)), ms = layers(p.xy, max(lod, close * 3.2));
      vec4 nA = textureLod(noiseTex, p / vec3(3300.0, 3300.0, 2200.0), max(0.0, log2(res3 / 12.9)));
      vec3 wp = (nA.rag - 0.5);
      float wB = smoothstep(42.0, 12.0, res3), wC = smoothstep(9.0, 2.6, res3);
      vec4 nB = wB > 0.0 ? textureLod(noiseTex, p / 720.0 + wp * 0.42 + 0.37, max(0.0, log2(res3 / 2.8))) : vec4(0.5);
      vec4 nC = wC > 0.0 ? textureLod(noiseTex, p / 150.0 + (nB.rag - 0.5) * 0.35 + 0.71, max(0.0, log2(res3 / 0.6))) : vec4(0.5);
      float z0 = (nA.a - 0.5) * 330.0 * (1.0 - 0.6 * close);             // the layer is not flat: it rolls
      float n = 0.5 + (nA.r - 0.5) * 0.75 + (nB.r - 0.5) * 0.75 * wB + (nC.r - 0.5) * 0.45 * wC;
      float rg = nA.g * 0.55 + nB.g * 0.45 * wB + 0.19 * (1.0 - wB) + (nC.g - 0.42) * 0.30 * wC;
      float bl = nA.b * 0.35 + nB.b * 0.65 * wB + 0.32 * (1.0 - wB) + (nC.b - 0.5) * 0.4 * wC;

      // dust: what the map holds, then eaten into by the noise up close so that every edge is torn
      float c = m.g, cover = clamp(sqrt(ms.g) * 1.25 + 0.16 * ms.r + 0.10, 0.0, 1.0);
      float torn = smoothstep(0.0, 0.26, n * 0.55 + rg * 0.60 - (0.98 - 0.72 * cover)) * (0.35 + 1.1 * smoothstep(0.35, 0.8, rg));
      c = mix(c, torn * (0.25 + 0.95 * cover), close);
      float hD = mix(60.0, 105.0, close);
      dust = (c * 3.6 + 0.03 * (1.0 - smoothstep(40000.0, 52000.0, r))) * sech2(p.z - z0, hD) / (2.0 * hD);

      // young light: clusters and glowing clouds
      float y = mix(m.r, ms.r * 1.25 * (0.18 + 2.1 * pow(smoothstep(0.30, 0.85, n * 0.7 + bl * 0.3), 1.6)) * (0.55 + 0.9 * smoothstep(0.3, 0.85, rg)), close);
      float shade = exp(-c * 1.5);
      float near = sunDim > 0.0 ? 1.0 - sunDim * smoothstep(1500.0, 500.0, distance(p.xy, sunP.xy)) : 1.0;
      float yz = sech2(p.z - z0 * 0.7, 120.0) / 240.0;
      e += mix(vec3(0.28, 0.50, 1.0), vec3(0.62, 0.76, 1.0), smoothstep(0.12, 0.5, y)) * y * 3.0 * shade * near * yz;
      e += vec3(0.24, 0.36, 0.66) * b.g * 0.20 * (0.6 + 0.8 * n) * shade * near * yz;
      float pk = mix(m.b, ms.b * 1.4 * smoothstep(0.5, 0.75, n * 0.6 + rg * 0.5), close);
      e += vec3(1.0, 0.20, 0.36) * pk * 2.6 * near * sech2(p.z - z0 * 0.5, 80.0) / 160.0;
      // the brown glow of starlight caught in the dust
      e += vec3(0.34, 0.225, 0.15) * dust * (0.05 + b.r * 0.55 + m.r * 0.10);
    }

    // old stars: smooth, thicker, golden inside and cool outside
    float warm = 1.0 - smoothstep(4500.0, 13500.0, r);
    vec3 oldC = mix(mix(vec3(0.34, 0.46, 0.80), vec3(0.60, 0.56, 0.60), smoothstep(34000.0, 13000.0, r)), vec3(1.0, 0.60, 0.27), warm);
    float o = b.r * (1.0 - smoothstep(38000.0, 54000.0, r));
    o = pow(o, 1.25) * 1.75;                                              // deepen the gaps between the arms
    e += oldC * o * (1.0 - 0.75 * b.b) * (0.86 * sech2(p.z, 600.0) / 1200.0 + 0.14 * sech2(p.z, 1900.0) / 3800.0);

    // the bar and bulge, a real three-dimensional body with a small bright heart
    if (r < 16000.0) {
      vec2 bq = vec2(p.x * ca + p.y * sa, -p.x * sa + p.y * ca);
      float e2 = length(vec3(bq.x / 6900.0, bq.y / 2350.0, p.z / 1250.0));
      float barL = exp(-pow(e2, 1.55) * 1.55) / 2900.0 * 0.62;
      float ck = length(vec3(p.xy / 1500.0, p.z / 1050.0));
      float coreL = exp(-pow(ck, 0.8) * 2.3) / 1500.0 * 4.6;
      float vein = layers(p.xy, max(lod, 0.0)).g;
      e += (vec3(1.0, 0.55, 0.20) * barL + vec3(1.0, 0.74, 0.44) * coreL) * exp(-vein * 2.2);
    }

    vec3 a = exp(-dust * dt * EXT);
    col += T * e * dt * sqrt(a);
    T *= a;
  }
  float Ta = dot(T, vec3(0.3, 0.55, 0.15));
  col *= gain;
  col += (hash(gl_FragCoord.xy + 17.3) - 0.5) * 0.03 * col;
  gl_FragColor = vec4(col * fade, (1.0 - Ta) * fade);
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
      vec3 al = ax * dot(q, ax), e = al + (q - al) * st;                    // long and narrow along its own axis
      vec4 n = textureLod(noiseTex, q * 0.34 + seed * vec3(3.7, 7.1, 1.3), max(0.0, lod - 1.6));
      vec4 f = textureLod(noiseTex, q * 1.35 + (n.rab - 0.5) * 0.30 + seed * 5.0, max(0.0, lod + 0.4));
      float fall = 1.0 - smoothstep(0.0, 1.0, length(e) * 0.95 + (n.r - 0.5) * 1.1);
      fall *= 1.0 - smoothstep(0.80, 1.0, l);
      float open = smoothstep(18.0, 110.0, t);
      if (fall <= 0.01) continue;
      vec4 g = textureLod(noiseTex, q * 5.2 + (f.rab - 0.5) * 0.45 + seed, max(0.0, lod + 2.4));
      float body = fall * 0.85 + (n.g - 0.42) * 0.55 + (f.g - 0.42) * 0.55 + (f.r - 0.5) * 0.35 + (g.g - 0.42) * 0.20 + (g.r - 0.5) * 0.12;
      if (kind < 0.5) {
        float dens = smoothstep(0.40, 0.72, body) * open;
        if (dens <= 0.0) continue;
        // light from the galaxy's centre and from the band around, dimmed by the cloud itself
        vec3 lq = q + toLight * 0.11;
        float over = textureLod(noiseTex, lq * 0.34 + seed * vec3(3.7, 7.1, 1.3), 1.0).g * 0.55 + textureLod(noiseTex, lq * 1.35 + (n.rab - 0.5) * 0.30 + seed * 5.0, 1.0).g * 0.55;
        float lit = smoothstep(0.16, -0.10, over - (n.g + f.g) * 0.55 + 0.02) ;
        vec3 a = exp(-dens * K * k * 7.5 * EXT);
        col += T * (1.0 - a) * (vec3(0.0060, 0.0042, 0.0034) + vec3(0.050, 0.030, 0.017) * lit * (1.25 - dens) + vec3(0.010, 0.012, 0.018) * (1.0 - fall)) * 1.15;
        T *= a;
      } else {
        float dens = smoothstep(0.42, 0.80, body) * open, wall = smoothstep(0.55, 0.95, f.g * 0.6 + n.g * 0.3 + g.g * 0.25), core = exp(-l * l * 9.0);
        vec3 hue = mix(vec3(1.0, 0.20, 0.27), vec3(0.95, 0.28, 0.55), fract(seed * 3.1));
        vec3 em = hue * (0.10 + 1.5 * wall * wall) + vec3(0.95, 0.62, 0.50) * wall * core * 1.6 + vec3(0.30, 0.52, 0.85) * core * 0.9;
        float dk = fall * smoothstep(0.52, 0.72, f.r * 0.6 + g.r * 0.2 + n.a * 0.3) * open;
        vec3 a = exp(-dk * K * k * 6.0 * EXT);
        col += T * em * dens * K * k * 1.35;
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
uniform vec3 camPrev; uniform float k, S, nearFade, farFade, trail, sunDim; uniform vec3 sunP;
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
  if (sunDim > 0.0) F *= 1.0 - sunDim * smoothstep(1300.0, 400.0, distance(position.xy, sunP.xy));
  vec2 seg = vec2(0.0);
  if (trail > 0.0) { vec3 w = viewPrev * (position - camPrev); if (w.z < -1.0) seg = (w.xy / -w.z - v.xy / -v.z) * f * trail; float l = length(seg), cap = 11.0 * S; if (l > cap) seg *= cap / l; }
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
uniform vec3 boxOff, camMove; uniform float box, k, S, maxLen, dMin, dMax;
varying vec3 vCol; varying vec2 q; varying float len, sig;
void main(){
  vec3 rel = mod(p * box - boxOff, box) - 0.5 * box;
  float d = length(rel);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (d < dMin || d >= dMax) return;
  vec3 a = view * rel, b = viewPrev * (rel + camMove);
  float L = col.a * col.a * 60.0;
  float F = L * 2.4e5 / (d * d + 6.0e3);
  F = F / (1.0 + F / (2.0 * L + 0.1));
  F *= k * smoothstep(0.5 * box, 0.30 * box, d) * smoothstep(70.0, 330.0, d) * (0.12 + 0.88 * sech2(camP.z + rel.z, 700.0));
  if (a.z > -1.0 || F < 0.004) return;
  vec2 jit = vec2(projectionMatrix[2][0], projectionMatrix[2][1]) * res * 0.5;
  vec2 s1 = res * 0.5 + a.xy / -a.z * f - jit;
  vec2 s0 = b.z < -1.0 ? res * 0.5 + b.xy / -b.z * f - jit : s1;
  if (abs(s1.x - res.x * 0.5) > res.x * 0.55 || abs(s1.y - res.y * 0.5) > res.y * 0.56) return;
  vec2 dir = s1 - s0; len = length(dir);
  float cap = maxLen * S;
  if (len > cap) { dir *= cap / len; len = cap; }
  dir = len > 1e-3 ? dir / len : vec2(1.0, 0.0);
  sig = max(0.55, 0.60 * S) * (1.0 + 0.55 * smoothstep(1.0, 9.0, F));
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
export const FALL_VERT = /* glsl */`
precision highp float;
attribute vec4 col;                        // position: place from the Sun
uniform vec3 sunRel; uniform mat3 view; uniform float k, S;
varying vec3 vCol; varying float vSig, vSize; varying vec2 vSeg;
void main(){
  vec3 rel = position + sunRel, v = view * rel; float d = length(rel), R = length(position);
  gl_PointSize = 1.0; vSeg = vec2(0.0); vCol = vec3(0.0); vSig = 1.0; vSize = 1.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (v.z > -1e-3) return;
  float L = col.a * col.a * 60.0, F = L * R * R / (d * d + 0.02 * R * R);
  F = F / (1.0 + F / (6.0 * L + 0.4)) * k * S * S * smoothstep(0.02, 0.3, d / R);
  vSig = max(0.55, 0.6 * S) * (1.0 + 0.5 * smoothstep(1.0, 9.0, F));
  float peak = F / (6.2832 * vSig * vSig); if (peak < 0.002) return;
  vCol = col.rgb * peak; vSize = ceil(vSig * 5.5) + 1.0; gl_PointSize = vSize;
  gl_Position = projectionMatrix * vec4(v / max(-v.z, 1e-3) * 10.0, 1.0);
}`;

// ---------- pink star-forming clouds, one small billboard each ----------
export const NEB_VERT = /* glsl */`
${COMMON}
attribute vec4 p; attribute vec2 s;
uniform float S, k, f; uniform vec2 res;
varying vec2 q; varying vec3 vCol; varying float vSeed, vFine;
void main(){
  vec3 rel = p.xyz - camP; vec3 v = mat3(viewMatrix) * rel; float d = length(rel);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (v.z > -p.w) return;
  float px = p.w * f / -v.z;                                  // radius on screen
  float shown = max(px, 1.25 * S);
  float amp = s.y * k * pow(px / shown, 2.0) * (1.0 - smoothstep(12.0 * S, 42.0 * S, px));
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
