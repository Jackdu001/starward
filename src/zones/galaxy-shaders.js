// Shaders for the galaxy zone. Everything is in light years from the galaxy's centre, galactic axes.
const COMMON = /* glsl */`
precision highp float;
precision highp sampler3D;
uniform sampler2D map;
uniform sampler3D noiseTex;
uniform vec3 camP;
const float HALF = 65000.0;
vec2 mapUv(vec2 p){ return vec2(0.5 - p.y / (2.0 * HALF), 0.5 - p.x / (2.0 * HALF)); }
vec4 layers(vec2 p, float lod){ vec4 m = textureLod(map, mapUv(p), lod); return m * m; }
float sech2(float z, float h){ float c = cosh(min(abs(z) / h, 12.0)); return 1.0 / (c * c); }
// How much of the thin dust layer lies between the camera and the point p: returns the optical depth.
float dustTo(vec3 p){
  vec3 d = camP - p; float len = length(d); d /= max(len, 1e-3);
  const float H = 230.0;
  float tau = 0.0;
  if (abs(d.z) > 0.2) {
    float part = 0.5 * abs(tanh(camP.z / H) - tanh(p.z / H));
    if (part >= 0.002) {
      vec4 m = layers(p.xy + d.xy * clamp(-p.z / d.z, 0.0, len), 2.0);
      tau = (m.b * 1.7 + m.r * 0.16) * part / abs(d.z);
    }
  } else {
    float L = min(len, 14000.0);
    for (int i = 0; i < 7; i++) {
      float a = (float(i) + 0.5) / 7.0, s = L * a * a;
      vec3 q = p + d * (len - s);                       // closer samples near the camera
      vec4 m = layers(q.xy, 3.0);
      float n = textureLod(noiseTex, q / vec3(5200.0, 5200.0, 2600.0), 0.0).g;
      float local = smoothstep(250.0, 1500.0, s);
      tau += (m.b * 1.2 + m.r * 0.45) * smoothstep(0.34, 0.68, n) * 1.7 * sech2(q.z, H) / (2.0 * H) * (L * 2.0 * a / 7.0) * local;
    }
  }
  return tau;
}
`;

export const VOL_VERT = /* glsl */`void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const VOL_FRAG = /* glsl */`
${COMMON}
uniform mat4 invProj; uniform mat3 camRot;
uniform vec2 res; uniform float pixAng, phase, fade, gain, clumps, inAmt;
#define NB 26
uniform vec4 blobP[NB];      // xyz place, w radius; sorted near to far
uniform vec4 blobK[NB];      // x kind (0 dust, 1 pink gas), y strength, z seed
uniform int nBlob;

const vec3 EXT = vec3(0.72, 1.0, 1.38);
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

void blob(int i, vec3 rd, float pix, inout vec3 col, inout vec3 T){
  vec3 c = blobP[i].xyz - camP; float R = blobP[i].w, b = dot(c, rd), h = b * b - dot(c, c) + R * R;
  if (h <= 0.0) return;
  h = sqrt(h); float t0 = max(b - h, 0.0), t1 = b + h; if (t1 <= t0) return;
  float kind = blobK[i].x, K = blobK[i].y, seed = blobK[i].z;
  const int STEPS = 18;
  float dt = (t1 - t0) / float(STEPS);
  for (int s = 0; s < STEPS; s++) {
    float t = t0 + (float(s) + phase) * dt;
    vec3 q = (rd * t - c) / R;
    vec3 n = textureLod(noiseTex, q * 0.19 + seed * vec3(0.37, 0.71, 0.13), 0.0).rgb;
    vec3 f = textureLod(noiseTex, q * 0.72 + (n - 0.5) * 0.35 + seed, 0.0).rgb;
    float fall = 1.0 - smoothstep(0.25, 1.0, length(q * vec3(1.0, 1.0, 1.7)) + (n.r - 0.5) * 1.5);
    float near = smoothstep(30.0, 160.0, t);
    if (fall <= 0.0) continue;
    float dens = fall * smoothstep(0.40, 0.68, n.g * 0.55 + f.r * 0.45) * near;
    if (kind > 0.5) dens = fall * fall * smoothstep(0.46, 0.66, n.g * 0.5 + f.r * 0.5) * near;
    if (kind < 0.5) {
      float tau = dens * K * dt / R * 3.2;
      vec3 a = exp(-tau * EXT);
      col += T * (1.0 - a) * vec3(0.013, 0.0068, 0.0036) * (0.25 + 3.0 * f.g * f.g * (1.0 - fall));
      T *= a;
    } else {
      float fil = 1.0 - abs(f.b * 2.0 - 1.0);
      vec3 e = mix(vec3(1.0, 0.16, 0.24), vec3(1.0, 0.45, 0.42), smoothstep(0.5, 0.9, fil)) * (0.25 + 1.6 * fil * fil);
      e = mix(e, vec3(0.45, 0.6, 1.0), smoothstep(0.55, 0.1, length(q)) * 0.6);
      float dk = fall * smoothstep(0.55, 0.72, f.g) * near;
      vec3 a = exp(-dk * K * dt / R * 3.5 * EXT);
      col += T * e * dens * K * dt / R * 1.7;
      T *= a;
    }
  }
}

void main(){
  vec2 ndc = gl_FragCoord.xy / res * 2.0 - 1.0;
  vec4 v = invProj * vec4(ndc, 0.0, 1.0);
  vec3 rd = normalize(camRot * (v.xyz / v.w));
  vec3 col = vec3(0.0), T = vec3(1.0);
  // the part of the ray inside the slab and the outer circle
  float dz = abs(rd.z) < 1e-5 ? 1e-5 : rd.z;
  float za = (-8000.0 - camP.z) / dz, zb = (8000.0 - camP.z) / dz;
  float tIn = max(min(za, zb), 0.0), tOut = max(za, zb);
  float A = dot(rd.xy, rd.xy), B = dot(camP.xy, rd.xy), C = dot(camP.xy, camP.xy) - 63000.0 * 63000.0;
  float D = B * B - A * C;
  if (D > 0.0 && A > 1e-9) { D = sqrt(D); tIn = max(tIn, (-B - D) / A); tOut = min(tOut, (-B + D) / A); } else if (C > 0.0) tOut = -1.0;
  float j = fract(hash(gl_FragCoord.xy) + phase);
  float t = tIn; int nextB = 0;
  float ca = cos(-0.908), sa = sin(-0.908);                   // the bar: -52 degrees
  for (int i = 0; i < 190; i++) {
    if (t >= tOut || max(T.r, T.g) < 0.012) break;
    float z = camP.z + rd.z * t;
    float dt = min(max(85.0, (abs(z) - 100.0) * 0.2) / max(abs(rd.z), 0.12), 28.0 + 0.045 * t + 0.25 * max(abs(camP.z) - 300.0, 0.0));
    dt = min(dt, tOut - t + 1.0);
    float ts = t + dt * j;
    while (nextB < nBlob && length(blobP[nextB].xyz - camP) < ts) { blob(nextB, rd, pixAng, col, T); nextB++; }
    vec3 p = camP + rd * ts;
    t += dt;
    float r = length(p.xy);
    float foot = max(ts * pixAng, 1.0);
    float lod = clamp(log2(max(foot, dt * 0.25) / 31.7), 0.0, 6.0);
    vec4 m = layers(p.xy, lod);
    float az = abs(p.z);

    // noise that follows the spiral: long along the arms, fine across them
    float lr = log(max(r, 2500.0)), u = atan(p.y, p.x) - lr / 0.27;
    vec3 sp = vec3(cos(u) * 1.25, sin(u) * 1.25, lr * 4.5 + p.z / 2600.0);
    vec3 n1 = textureLod(noiseTex, sp * 0.55, 0.0).rgb;
    vec3 sq = vec3(cos(u) * 4.3, sin(u) * 4.3, lr * 11.0 + p.z / 700.0) + (n1 - 0.5) * 1.1;
    vec3 n2 = textureLod(noiseTex, sq * 0.55, 0.0).rgb;
    // and plain clumps, down to the small ones when close
    vec3 c1 = textureLod(noiseTex, p / 6400.0, 0.0).rgb;
    float fine = smoothstep(2.0, 5.0, 520.0 / max(foot, dt * 0.6)), finer = smoothstep(2.0, 5.0, 150.0 / max(foot, dt * 0.6));
    vec3 c2 = fine > 0.0 ? textureLod(noiseTex, p / 1900.0 + (c1 - 0.5) * 0.35, 0.0).rgb : vec3(0.5);
    float c3 = finer > 0.0 ? textureLod(noiseTex, p / 480.0 + (c2 - 0.5) * 0.3, 0.0).r : 0.5;
    float finest = smoothstep(2.0, 5.0, 45.0 / max(foot, dt * 0.6));
    if (finest > 0.0) c3 += (textureLod(noiseTex, p / 140.0 + (c2 - 0.5) * 0.4, 0.0).r - 0.5) * 0.7 * finest;
    float clump = mix(c1.g, c2.g, fine * 0.55) + (c3 - 0.5) * 0.45 * finer;

    float fil = smoothstep(0.30, 0.95, n2.b) * 1.7 + smoothstep(0.42, 0.72, n2.r) * 0.55;
    float fil0 = mix(1.0, fil, smoothstep(1.2, 3.0, 300.0 / foot));
    float inner = smoothstep(3500.0, 9000.0, r), disk = 1.0 - smoothstep(46000.0, 58000.0, r);
    float local = smoothstep(200.0, 1600.0, distance(p, vec3(-26000.0, 0.0, 23.0)));   // our bubble is nearly clear
    float dDust = (m.b * 3.6 * (0.12 + fil0) * mix(0.7, 1.3, smoothstep(0.3, 0.7, clump))
                  + (m.r * 0.42 + m.g * 0.3) * smoothstep(0.5, 0.74, n1.r * 0.45 + clump * 0.55) * 2.4 * inner * disk);
    float dust = dDust * sech2(p.z, 230.0 + 500.0 * clumps * smoothstep(0.4, 0.7, c1.r)) / 460.0 * (0.35 + 0.65 * local) ;

    float starCloud = 1.0;
    // seen from inside: broken dark clouds along the middle of the band, the great rift
    if (inAmt > 0.0 && az < 700.0) {
      vec3 w = textureLod(noiseTex, p / vec3(5200.0, 5200.0, 2600.0) + 0.31, 0.0).rgb;
      vec3 w2 = textureLod(noiseTex, p / vec3(1500.0, 1500.0, 800.0) + (w - 0.5) * 0.6, 0.0).rgb;
      float cloud = smoothstep(0.46, 0.66, w.r * 0.45 + w2.g * 0.55) * (0.35 + 1.5 * smoothstep(0.45, 0.8, w2.b));
      starCloud = 0.4 + 1.4 * smoothstep(0.36, 0.72, w.g * 0.55 + w2.r * 0.45);
      dust += inAmt * local * cloud * 0.0008 * sech2(p.z - (w.b - 0.55) * 380.0, 150.0);
    }

    float painted = 1.0 - 0.78 * clamp(m.b * fil0 * 3.0, 0.0, 1.0);
    // fine brown threads that wander off the lanes, all through the disk
    float thread = smoothstep(0.66, 0.90, n2.b) * smoothstep(0.42, 0.66, n1.r) * smoothstep(1.2, 3.0, 300.0 / foot) * smoothstep(5000.0, 10000.0, r) * (1.0 - smoothstep(42000.0, 52000.0, r)) * (1.0 - inAmt);
    painted *= 1.0 - 0.5 * thread;
    dust += thread * 0.55 * sech2(p.z, 230.0) / 460.0;
    float grain = 1.0 + (c3 - 0.5) * 1.15 * finer + (c2.r - 0.5) * 0.9 * fine + (n2.g - 0.5) * 0.9 * smoothstep(1.2, 3.0, 300.0 / foot);
    float warm = 1.0 - smoothstep(7000.0, 19000.0, r);
    vec3 oldC = mix(mix(vec3(0.34, 0.43, 0.70), vec3(0.52, 0.47, 0.50), smoothstep(30000.0, 14000.0, r)), vec3(1.0, 0.66, 0.36), warm);
    float hT = mix(750.0, 900.0, inAmt), wT = 0.28 * (1.0 - 0.9 * inAmt);
    vec3 e = mix(oldC, vec3(0.50, 0.43, 0.39), inAmt * (1.0 - warm * 0.6)) * m.r * (0.34 + 0.34 * warm) * ((1.0 - wT) * sech2(p.z, hT) / (2.0 * hT) + wT * sech2(p.z, 2400.0) / 4800.0);
    float yk = max(grain, 0.0) * (0.35 + 1.3 * smoothstep(0.3, 0.7, n1.g)) * mix(1.0, 0.55 + 0.9 * smoothstep(0.3, 0.8, n2.b), smoothstep(1.2, 3.0, 300.0 / foot));
    e += mix(vec3(0.40, 0.62, 1.0), vec3(0.55, 0.56, 0.66), inAmt) * m.g * (1.45 - 1.0 * inAmt) * yk * painted * sech2(p.z, 260.0) / 520.0;
    e += vec3(1.0, 0.22, 0.36) * m.a * 2.3 * (1.0 - inAmt) * (2.6 * smoothstep(0.36, 0.72, c3 * 0.6 + n2.r * 0.4)) * sech2(p.z, 180.0) / 360.0;
    e *= mix(1.0, max(grain, 0.2), 0.5) * painted;
    // the bar and bulge, a real three-dimensional body
    vec2 bq = vec2(p.x * ca + p.y * sa, -p.x * sa + p.y * ca);
    float e2 = length(vec3(bq.x / 7200.0, bq.y / 2700.0, p.z / 1500.0));
    float barL = exp(-pow(e2, 1.7) * 1.3) / 3200.0 * 1.05;
    float ck = length(vec3(p.xy / 2100.0, p.z / 1400.0));
    float coreL = exp(-ck * 1.5) / 2400.0 * 2.6;
    e += (vec3(1.0, 0.62, 0.27) * barL + vec3(1.0, 0.80, 0.52) * coreL) * (0.82 + 0.36 * n2.g) * (1.0 - 0.45 * clamp(m.b * 1.5, 0.0, 1.0)) * (1.0 - 0.32 * smoothstep(0.55, 0.85, n2.b) * smoothstep(1500.0, 4000.0, r)) * (0.9 + 0.2 * grain);
    // light the dust itself picks up: a warm brown
    e += vec3(0.62, 0.29, 0.12) * dust * (m.r * 0.24 + m.g * 0.10 + barL * 90.0);

    e *= mix(1.0, starCloud, inAmt * local);
    e *= 1.0 - 0.9 * inAmt;            // inside, the far light is the real sky behind
    dust *= 1.0 - 0.82 * inAmt;
    vec3 k = dust * EXT;
    vec3 a = exp(-k * dt);
    col += T * e * dt * sqrt(a);
    T *= a;
  }
  while (nextB < nBlob) { blob(nextB, rd, pixAng, col, T); nextB++; }
  float Ta = dot(T, vec3(0.3, 0.55, 0.15));
  col *= gain;
  col += (hash(gl_FragCoord.xy + 17.3) - 0.5) * 0.03 * col;
  gl_FragColor = vec4(col * fade, (1.0 - Ta) * fade);
}`;

// Stars across the whole galaxy.
export const STAR_VERT = /* glsl */`
${COMMON}
attribute vec4 col;
uniform float k, S, nearFade, inAmt;
varying vec3 vCol; varying float vSig, vSize;
void main(){
  vec3 rel = position - camP; vec3 v = mat3(viewMatrix) * rel;
  float d = length(rel);
  gl_Position = projectionMatrix * vec4(v, 1.0);
  if (v.z > -1.0 || abs(gl_Position.x) > gl_Position.w * 1.02 || abs(gl_Position.y) > gl_Position.w * 1.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; return; }
  float L = col.a * col.a * 60.0;
  float F = L * 2.6e8 / (d * d + 1.0e4) * S * S;
  F = F / (1.0 + F / (0.55 * L + 0.05));
  F *= k * smoothstep(nearFade * 0.3, nearFade, d);
  F *= mix(1.0, smoothstep(7000.0, 2000.0, d) * 0.95 + 0.05, inAmt);
  float tau = dustTo(position);
  vec3 c = col.rgb * exp(-tau * vec3(0.72, 1.0, 1.38) * 1.15);
  vSig = max(0.55, 0.6 * S) * (1.0 + 0.35 * smoothstep(2.0, 12.0, F));
  vCol = c * F / (6.2832 * vSig * vSig);
  if (max(vCol.r, max(vCol.g, vCol.b)) < 0.0012) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }
  vSize = ceil(vSig * 5.0) + 1.0; gl_PointSize = vSize;
}`;

export const STAR_FRAG = /* glsl */`
precision highp float;
uniform float fade;
varying vec3 vCol; varying float vSig, vSize;
void main(){
  vec2 q = (gl_PointCoord - 0.5) * vSize;
  gl_FragColor = vec4(vCol * exp(-0.5 * dot(q, q) / (vSig * vSig)) * fade, 1.0);
}`;

// The stars close round the camera on the way through the arm: an endless box of them, drawn as short trails.
export const LOCAL_VERT = /* glsl */`
${COMMON}
attribute vec3 p; attribute vec4 col;
uniform vec3 boxOff, camMove; uniform float box, k, S, maxLen; uniform vec2 res;
uniform mat3 view;
varying vec3 vCol; varying vec2 q; varying float len, sig;
void main(){
  vec3 rel = mod(p * box - boxOff, box) - 0.5 * box;
  float d = length(rel);
  vec3 a = view * rel, b = view * (rel + camMove);
  float L = col.a * col.a * 60.0;
  float F = L * 1.3e5 / (d * d + 400.0);
  F = F / (1.0 + F / (3.0 * L + 0.1));
  F *= k * smoothstep(0.5 * box, 0.3 * box, d) * smoothstep(25.0, 110.0, d) * sech2(camP.z + rel.z, 900.0);
  if (a.z > -1.0 || F < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float f = 0.5 * res.y * projectionMatrix[1][1];
  vec2 jit = vec2(projectionMatrix[2][0], projectionMatrix[2][1]) * res * 0.5;
  vec2 s1 = res * 0.5 + a.xy / -a.z * f - jit;
  vec2 s0 = b.z < -1.0 ? res * 0.5 + b.xy / -b.z * f - jit : s1;
  if (abs(s1.x - res.x * 0.5) > res.x * 0.55 || abs(s1.y - res.y * 0.5) > res.y * 0.56) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 dir = s1 - s0; len = length(dir);
  float cap = maxLen * S;
  if (len > cap) { dir *= cap / len; len = cap; }
  dir = len > 1e-3 ? dir / len : vec2(1.0, 0.0);
  sig = max(0.55, 0.62 * S) * (1.0 + 0.5 * smoothstep(1.0, 8.0, F));
  float peak = F / (6.2832 * sig * sig + 2.5 * sig * len);
  float tau = dustTo(camP + rel);
  vCol = col.rgb * exp(-tau * vec3(0.72, 1.0, 1.38)) * peak;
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
  float tail = len > 0.5 ? mix(0.3, 1.0, clamp(q.x / len, 0.0, 1.0)) : 1.0;
  gl_FragColor = vec4(vCol * exp(-0.5 * r2) * tail * fade, 1.0);
}`;

// Pink star-forming clouds, one small billboard each.
export const NEB_VERT = /* glsl */`
${COMMON}
attribute vec4 p; attribute vec2 s;
uniform float S, k, f; uniform vec2 res;
varying vec2 q; varying vec3 vCol; varying float vSeed, vFine;
void main(){
  vec3 rel = p.xyz - camP; vec3 v = mat3(viewMatrix) * rel; float d = length(rel);
  if (v.z > -p.w) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float px = p.w * f / -v.z;                                  // radius on screen
  float shown = max(px, 1.3 * S);
  float amp = s.y * k * pow(px / shown, 2.0) * (1.0 - smoothstep(30.0 * S, 110.0 * S, px)) * smoothstep(200.0, 900.0, d);
  if (amp < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float tau = dustTo(p.xyz);
  vCol = vec3(1.0, 0.17, 0.32) * amp * exp(-tau * vec3(0.6, 1.0, 1.3) * 0.7);
  vSeed = s.x; vFine = smoothstep(2.0, 7.0, px);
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
  vec3 n = textureLod(noiseTex, vec3(q * 0.23 + vSeed * 7.0, vSeed * 3.0), 0.0).rgb;
  vec3 n2 = textureLod(noiseTex, vec3(q * 0.61 + (n.rg - 0.5) * 0.5 + vSeed * 13.0, vSeed), 0.0).rgb;
  float shape = 1.0 - smoothstep(0.15, 1.0, r + (n.r - 0.5) * 1.5 * vFine);
  float tex = mix(0.6, smoothstep(0.35, 0.75, n2.r) * 1.6 + 0.6 * pow(n2.b, 4.0), vFine);
  vec3 c = vCol * shape * tex;
  c += vCol * vec3(0.5, 1.8, 1.6) * exp(-r * r * 26.0) * 0.5;       // the young stars in the middle
  gl_FragColor = vec4(c * fade, 1.0);
}`;

// A few galaxies far beyond ours.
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
  float n = textureLod(noiseTex, vec3(p * 0.9 + vG.w, vG.w), 0.0).r;
  float disk = exp(-r * 4.0) * (0.35 + 1.1 * arm * arm) * (0.3 + 1.4 * n) * (1.0 - smoothstep(0.7, 1.0, r));
  vec3 c = vT * disk * 0.11 + vec3(1.0, 0.78, 0.55) * exp(-r * r * 38.0) * 0.16;
  gl_FragColor = vec4(c * fade, 1.0);
}`;

// Seen from inside, the light of everything thousands of light years off: NASA's Deep Star Map (the same file the sky
// zone shows, developed the same way, so that the hand-over cannot be seen). My dust, gas and stars go in front of it.
export const BACK_FRAG = /* glsl */`
precision highp float;
uniform sampler2D sky; uniform mat3 camRot; uniform mat4 invProj; uniform float k, lod, soft; uniform vec2 res;
uniform vec3 e0, e1, e2;
void main(){
  vec4 v = invProj * vec4(gl_FragCoord.xy / res * 2.0 - 1.0, 0.0, 1.0);
  vec3 d = normalize(camRot * (v.xyz / v.w));
  vec3 q = vec3(dot(d, e0), dot(d, e1), dot(d, e2));
  vec2 uv = vec2(fract(0.5 - atan(q.y, q.x) / 6.2831853), acos(clamp(q.z, -1.0, 1.0)) / 3.14159265);
  vec3 c = textureLod(sky, uv, lod).rgb;
  float l = dot(c, vec3(0.25, 0.65, 0.1));
  c *= pow((l + 0.004) / 0.06, -0.17);
  c = max(mix(vec3(dot(c, vec3(0.25, 0.65, 0.1))), c, 0.9), 0.0);
  vec3 b = vec3(0.0);
  for (int i = 0; i < 4; i++) b += textureLod(sky, uv + vec2(i < 2 ? -0.0014 : 0.0014, mod(float(i), 2.0) < 0.5 ? -0.0028 : 0.0028), 2.6).rgb * 0.25;
  float bl = dot(b, vec3(0.25, 0.65, 0.1));
  c = mix(c, vec3(dot(c, vec3(0.25, 0.65, 0.1))), 0.22);
  c += mix(b, vec3(bl), 0.45) * soft * (0.055 / (bl + 0.022)) * smoothstep(0.0025, 0.012, bl);
  gl_FragColor = vec4(c * k, 1.0);
}`;
