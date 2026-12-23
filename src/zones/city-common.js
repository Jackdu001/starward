// Shared by every city material: local axes (x east, y up, z south, metres), the baked light of the street, the screens and the air.
import * as THREE from 'three';
import { CITY } from '../core/space.js';

export const NSCREEN = 7;
export const en = (e, n) => [e, -n];                              // east/north to local x,z
export const hash = s => { const x = Math.sin(s * 91.3458 + 47.853) * 43758.5453; return x - Math.floor(x); };
// Two boxes of baked light: fine round the crossing, coarse for the streets beyond. min corner, size, cells.
export const NEAR = { min: [-160, 0, -160], size: [320, 66, 320], n: [256, 50, 256] };
export const FAR = { min: [-450, 0, -450], size: [900, 72, 900], n: [256, 24, 256] };

export function uniforms() {
  const v = value => ({ value });
  return { uCam: v(new THREE.Vector3()), uT: v(0), uEnv: v(null), uNr: v(null), uNg: v(null), uNb: v(null), uNs: v(null), uFr: v(null), uFg: v(null), uFb: v(null), uFs: v(null), uShow: v(null),
    uScrP: v(Array.from({ length: NSCREEN }, () => new THREE.Vector4(0, -100, 0, 1))), uScrN: v(Array.from({ length: NSCREEN }, () => new THREE.Vector4(0, 0, 1, 1))) };
}
const v3 = a => `vec3(${a.map(x => x.toFixed(1)).join(',')})`;

export const NOISE = /* glsl */`
float h11(float p){ p = fract(p*.1031); p *= p+33.33; return fract(p*(p+p)); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 h23(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); q += dot(q, q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return vn(p)*.55 + vn(p*2.13+7.1)*.3 + vn(p*4.7+3.3)*.15; }`;

/** The light field. Each cell keeps how much light passes through it and from which side, for red, green and blue. */
export const FIELD = /* glsl */`
precision highp sampler3D;
uniform sampler3D uNr, uNg, uNb, uNs, uFr, uFg, uFb, uFs;
struct Lit { vec4 r, g, b; float sky; };
vec3 nearAt(vec3 p){ return (p - ${v3(NEAR.min)})/${v3(NEAR.size)}; }
vec3 farAt(vec3 p){ return (p - ${v3(FAR.min)})/${v3(FAR.size)}; }
float nearK(vec3 a){ return smoothstep(0., .06, min(min(a.x,1.-a.x), min(a.z,1.-a.z)))*(1.-smoothstep(.86,.98,a.y)); }
float farK(vec3 a){ return smoothstep(0., .04, min(min(a.x,1.-a.x), min(a.z,1.-a.z)))*exp(-max(a.y-.98,0.)*2.4); }
Lit field(vec3 p){
  p.y = max(p.y, .7); vec3 a = nearAt(p); float w = nearK(a); Lit L; L.r = L.g = L.b = vec4(0.); L.sky = 0.;
  if (w > 0.) { L.r = textureLod(uNr,a.xzy,0.)*w; L.g = textureLod(uNg,a.xzy,0.)*w; L.b = textureLod(uNb,a.xzy,0.)*w; L.sky = textureLod(uNs,a.xzy,0.).a*w; }
  if (w < 1.) { vec3 b = farAt(p); float k = farK(b); b.y = min(b.y, .98); L.r += textureLod(uFr,b.xzy,0.)*(1.-w)*k; L.g += textureLod(uFg,b.xzy,0.)*(1.-w)*k; L.b += textureLod(uFb,b.xzy,0.)*(1.-w)*k; L.sky += mix(1., textureLod(uFs,b.xzy,0.).a, k)*(1.-w); }
  return L;
}
float facing1(vec4 c, vec3 n){ float r = max(c.x, 1e-6), l = length(c.yzw); vec3 d = c.yzw/max(l,1e-6); float k = min(l/r, .98); float q = clamp(.5 + .5*dot(d, n), 1e-4, 1.); float a = (1.-k)/(1.+k); return c.x*(a + (1.-a)*(2.+2.*k)*pow(q, 1.+2.*k)); }
vec3 facing(Lit L, vec3 n){ return vec3(facing1(L.r,n), facing1(L.g,n), facing1(L.b,n)); }
/** Shine of the main light directions off a wet or glossy surface. e = sharpness. */
vec3 shine(Lit L, vec3 refl, float e){ vec3 s = L.r.yzw + L.g.yzw + L.b.yzw; float l = length(s); float t = L.r.x + L.g.x + L.b.x + 1e-6; float k = pow(max(dot(refl, s/max(l,1e-6)), 0.), e)*min(l/t, 1.); return vec3(L.r.x, L.g.x, L.b.x)*k*(e*.35+1.); }
/** Light in the open air at a point, no direction. */
vec3 glowAt(vec3 p){ vec3 a = nearAt(p); a.y = max(a.y, .01); float w = nearK(a); vec3 c = vec3(0.); if (w > 0.) c = textureLod(uNs,a.xzy,0.).rgb*w; if (w < 1.) { vec3 b = farAt(p); float k = farK(b); b.y = clamp(b.y, .02, .98); c += textureLod(uFs,b.xzy,0.).rgb*(1.-w)*k; } return c; }
// Low rain cloud lit from below by the city: the only light on roofs and unlit walls.
vec3 skyLight(vec3 n){ return mix(vec3(.010,.0075,.0075), vec3(.070,.068,.092), clamp(n.y*.5+.5, 0., 1.)); }
vec3 light(vec3 p, vec3 n){ Lit L = field(p + n*.9); return facing(L, n) + skyLight(n)*(.25+.75*L.sky); }`;

export const GLSL = /* glsl */`
uniform vec3 uCam; uniform float uT; uniform sampler2D uEnv, uShow; uniform vec4 uScrP[${NSCREEN}], uScrN[${NSCREEN}];
varying vec3 vP;
${NOISE}
${FIELD}
vec3 envAt(vec3 d, float lod){ vec2 uv = vec2(atan(d.z, d.x)*.1591549+.5, asin(clamp(d.y,-1.,1.))*.3183099+.5); return min(textureLod(uEnv, uv, lod).rgb, vec3(5.)); }
// The pictures on the big screens live in one sheet, two across and four down.
vec2 sheet(float id, vec2 uv){ return (vec2(mod(id,2.), floor(id*.5)) + clamp(uv, .006, .994))*vec2(.5,.25); }
// What a flat pane of glass mirrors: the big screens as real pictures, the street glow, and a far night skyline.
vec3 mirror(vec3 p, vec3 r, float soft){
  vec3 c = envAt(r, max(soft*3.-1., 0.))*.10*smoothstep(-.12,.10,r.y)*smoothstep(.55,.18,r.y) + skyLight(r)*.16*smoothstep(.18,.55,r.y);
  c += glowAt(p + r*7.)*.55 + glowAt(p + r*22.)*.45;
  for (int i=0;i<${NSCREEN};i++){ vec3 n = vec3(uScrN[i].x, 0., uScrN[i].z); float dn = dot(r, n); if (dn > -.02) continue; float t = dot(uScrP[i].xyz - p, n)/dn; if (t < 1. || t > 190.) continue;
    vec3 q = p + r*t - uScrP[i].xyz; vec2 uv = vec2(dot(q, vec3(n.z,0.,-n.x))/uScrP[i].w + .5, q.y/uScrN[i].w + .5); vec2 e = smoothstep(vec2(-.03-soft*.2), vec2(.03+soft*.25), uv)*smoothstep(vec2(1.03+soft*.2), vec2(.97-soft*.25), uv);
    if (e.x*e.y > 0.) c += textureLod(uShow, sheet(float(i), uv), 2.+soft*3.).rgb*e.x*e.y; }
  return c;
}`;

export const mat = (U, vertexShader, frag, extra = {}, own = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...own }, vertexShader, fragmentShader: GLSL + '\n' + frag, side: THREE.DoubleSide, ...extra });

/** The matrix that puts local city metres into the camera-relative world. mirror = reflected in the ground. */
export function place(group, rel, mirror) {
  const [E, U, S] = CITY;
  group.matrix.set(E[0], mirror ? -U[0] : U[0], S[0], rel[0], E[1], mirror ? -U[1] : U[1], S[1], rel[1], E[2], mirror ? -U[2] : U[2], S[2], rel[2], 0, 0, 0, 1);
  group.matrixAutoUpdate = false; group.matrixWorldNeedsUpdate = true;
}
/** Camera position in local city metres. rel = vector from camera to the crossing. */
export const localCam = rel => CITY.map(a => -(a[0] * rel[0] + a[1] * rel[1] + a[2] * rel[2]));
