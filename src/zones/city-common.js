// Shared by every city material: local axes (x east, y up, z south, metres), the street light map, screen lights and haze.
import * as THREE from 'three';
import { CITY, ANCHORS } from '../core/space.js';

export const BOX = [-160, -160, 320, 320];                        // light map: x0, z0, width, depth
export const NSCREEN = 6;
export const en = (e, n) => [e, -n];                              // east/north to local x,z
export const hash = s => { const x = Math.sin(s * 91.3458 + 47.853) * 43758.5453; return x - Math.floor(x); };

export function uniforms() {
  return { uCam: { value: new THREE.Vector3() }, uT: { value: 0 }, uLight: { value: null }, uScrP: { value: Array.from({ length: NSCREEN }, () => new THREE.Vector4(0, -100, 0, 1)) },
    uScrN: { value: Array.from({ length: NSCREEN }, () => new THREE.Vector3(0, 0, 1)) }, uScrC: { value: Array.from({ length: NSCREEN }, () => new THREE.Vector3()) }, uEnv: { value: null }, uMirror: { value: 0 } };
}

export const GLSL = /* glsl */`
uniform vec3 uCam; uniform float uT; uniform sampler2D uLight, uEnv; uniform vec4 uScrP[${NSCREEN}]; uniform vec3 uScrN[${NSCREEN}], uScrC[${NSCREEN}]; uniform float uMirror;
varying vec3 vP;
float h11(float p){ p = fract(p*.1031); p *= p+33.33; return fract(p*(p+p)); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 h23(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); q += dot(q, q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return vn(p)*.55 + vn(p*2.13+7.1)*.3 + vn(p*4.7+3.3)*.15; }
vec3 lightAt(vec2 xz){ return texture2D(uLight, (xz - vec2(${BOX[0]}., ${BOX[1]}.)) / vec2(${BOX[2]}., ${BOX[3]}.)).rgb; }
// Light arriving at a surface from the street: the baked map (lamps, signs, shop fronts, headlights) plus the big screens.
vec3 streetLight(vec3 p, vec3 n){
  vec3 L = lightAt(p.xz + n.xz*5.) * 2.3 * exp(-max(p.y-1., 0.)/15.) * (.55 + .45*clamp(n.y + length(n.xz)*.7, 0., 1.));
  for(int i=0;i<${NSCREEN};i++){ vec3 d = uScrP[i].xyz - p; float d2 = dot(d,d) + uScrP[i].w; vec3 l = d / sqrt(d2);
    L += uScrC[i] * uScrP[i].w * max(dot(n, l)*.8+.2, 0.) * smoothstep(-.05, .35, dot(-l, uScrN[i])) / d2 * 3.6; }
  return L;
}
vec3 skyAmb(vec3 n){ return mix(vec3(.022,.017,.016), vec3(.030,.040,.065), clamp(n.y*.5+.5, 0., 1.)); }
vec3 envAt(vec3 d, float lod){ vec2 uv = vec2(atan(d.z, d.x)*.1591549+.5, asin(clamp(d.y,-1.,1.))*.3183099+.5); return min(textureLod(uEnv, uv, lod).rgb, vec3(6.)); }
// City haze: warm near the lamps, blue-grey higher up.
vec3 haze(vec3 c, vec3 p){
  vec3 v = p - uCam; float d = length(v); float yMid = max(mix(uCam.y, p.y, .65), 0.);
  float k = (1. - exp(-max(d-66., 0.) * .0068 * exp(-yMid/260.))) * .93;     // drizzle: each block further back is paler
  k *= 1. - .62*smoothstep(48., 130., uCam.y);                              // thinner once the camera is above the rooftops
  vec3 glow = lightAt(mix(uCam.xz, p.xz, .72));
  vec3 fc = mix(vec3(.092,.060,.064), vec3(.052,.047,.068), clamp(yMid/80., 0., 1.)) + min(glow, vec3(1.2))*.075*exp(-yMid/45.);
  return mix(c, fc, k);
}`;

export const VERT = 'varying vec3 vP; varying vec2 vUv; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';
export const mat = (U, vertexShader, frag, extra = {}, own = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...own }, vertexShader, fragmentShader: GLSL + '\n' + frag, side: THREE.DoubleSide, ...extra });

/** The matrix that puts local city metres into the camera-relative world. mirror = reflected in the ground. */
export function place(group, rel, mirror) {
  const [E, U, S] = CITY;
  group.matrix.set(E[0], mirror ? -U[0] : U[0], S[0], rel[0], E[1], mirror ? -U[1] : U[1], S[1], rel[1], E[2], mirror ? -U[2] : U[2], S[2], rel[2], 0, 0, 0, 1);
  group.matrixAutoUpdate = false; group.matrixWorldNeedsUpdate = true;
}
/** Camera position in local city metres. rel = vector from camera to the crossing. */
export const localCam = rel => CITY.map(a => -(a[0] * rel[0] + a[1] * rel[1] + a[2] * rel[2]));
