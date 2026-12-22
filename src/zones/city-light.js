// Bakes the light of the street. Every screen, sign, shop front, lamp and headlight is a real source; its light is carried
// into two boxes of small cells, stopped by the buildings in between, then bounced once. Materials and the wet air read it.
import * as THREE from 'three';
import { NEAR, FAR, NOISE } from './city-common.js';

const VERT = 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }';
const f = a => `vec3(${a.map(x => x.toFixed(4)).join(',')})`;
const HEAD = /* glsl */`precision highp float; precision highp sampler3D; precision highp sampler2D;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
uniform sampler2D uGrid; uniform float uLayer;
float top(vec2 xz){ ivec2 i = ivec2(floor(xz + 512.)); if (i.x<0||i.y<0||i.x>1023||i.y>1023) return 0.; return texelFetch(uGrid, i, 0).r; }
// cells inside a building take the light of the nearest open air, so walls are never dark by accident
bool freeSpot(inout vec3 p){ if (top(p.xz) < p.y + .2) return true;
  for (int r=1;r<=4;r++) for (int k=0;k<12;k++){ float a = float(k)*.5236 + float(r)*.2; vec3 q = p + vec3(cos(a),0.,sin(a))*float(r)*1.05; if (top(q.xz) < q.y + .2) { p = q; return true; } }
  return false; }`;
const cell = B => `vec3 p = ${f(B.min)} + vec3(gl_FragCoord.x, uLayer + .5, gl_FragCoord.y)*${f(B.size.map((s, i) => s / B.n[i]))}; p.y = max(p.y, .8);`;

const DIRECT = B => /* glsl */`${HEAD}
uniform sampler2D uL; uniform int uFrom, uTo;
void main(){
  ${cell(B)} o0 = o1 = o2 = o3 = vec4(0.); if (!freeSpot(p)) return;
  for (int i=uFrom;i<uTo;i++){
    vec4 a = texelFetch(uL, ivec2(0,i), 0); vec3 d = a.xyz - p; float d2 = dot(d,d); if (d2 > a.w*a.w) continue;
    vec4 b = texelFetch(uL, ivec2(1,i), 0); float dist = sqrt(d2); vec3 l = d/max(dist,.01); float ce = 1.;
    if (b.w > 0.) { ce = dot(-l, b.xyz); if (ce <= 0.) { if (dist > 2.5) continue; ce = .05; } ce = pow(ce, b.w); }
    vec4 c = texelFetch(uL, ivec2(2,i), 0); float win = 1. - pow(d2/(a.w*a.w), 2.);
    float vis = 1.; float n = clamp(ceil(dist*.55), 1., 26.);
    for (float s=.5; s<n; s+=1.){ vec3 q = p + d*(s/n); if ((1.-s/n)*dist < 1.7) break; float over = top(q.xz) - q.y; vis *= 1. - smoothstep(.0, 1.6, over); if (vis < .01) break; }
    vec3 e = c.rgb*(ce*win*win*vis/(d2 + c.a)*.25);
    o0 += vec4(1.,l)*e.r; o1 += vec4(1.,l)*e.g; o2 += vec4(1.,l)*e.b;
  }
}`;
// One bounce off walls and wet ground, and how much of the sky each cell can see.
const BOUNCE = B => /* glsl */`${HEAD}
uniform sampler3D uR, uG, uB; ${NOISE}
vec3 s0(vec3 q){ vec3 a = (q - ${f(B.min)})/${f(B.size)}; return vec3(textureLod(uR,a.xzy,0.).x, textureLod(uG,a.xzy,0.).x, textureLod(uB,a.xzy,0.).x); }
void main(){
  ${cell(B)} ivec3 c = ivec3(ivec2(gl_FragCoord.xy), int(uLayer)); vec4 r = texelFetch(uR,c,0), g = texelFetch(uG,c,0), b = texelFetch(uB,c,0);
  bool open = freeSpot(p); vec3 sum = vec3(0.); float w = 0.;
  for (int i=0;i<24;i++){ float u = (float(i)+.5)/24.; float y = 1.-1.9*u, h = sqrt(max(1.-y*y,0.)), a = float(i)*2.39996; vec3 d = vec3(cos(a)*h, y*.7, sin(a)*h); float R = i%3==0?4.:i%3==1?9.:17.;
    vec3 q = p + d*R; if (q.y < .8) q.y = .8; vec3 s = s0(q); sum += s; w += 1.; }
  vec3 bounce = sum/w*.55;
  r.x += bounce.r; g.x += bounce.g; b.x += bounce.b; r.y += 0.;
  r.z -= bounce.r*.25; g.z -= bounce.g*.25; b.z -= bounce.b*.25;              // most of it comes up off the ground
  float sky = 0.; for (int i=0;i<16;i++){ float a = float(i)*2.39996, h = sqrt((float(i)+.5)/16.); vec3 d = vec3(cos(a)*h, sqrt(1.-h*h)+.05, sin(a)*h); float v = 1.; for (int k=1;k<=12;k++){ vec3 q = p + d*(float(k)*float(k)*.55 + 1.); if (top(q.xz) > q.y) { v = 0.; break; } } sky += v; }
  o0 = r; o1 = g; o2 = b; o3 = vec4(vec3(r.x,g.x,b.x), open ? sky/16. : 0.);
}`;

function volume(B, count) {
  const rt = new THREE.WebGL3DRenderTarget(B.n[0], B.n[2], B.n[1], { count, type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false });
  rt.textures = Array.from({ length: count }, () => { const t = new THREE.Data3DTexture(null, B.n[0], B.n[2], B.n[1]); Object.assign(t, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, wrapR: THREE.ClampToEdgeWrapping, generateMipmaps: false, isRenderTargetTexture: true }); return t; });
  return rt;
}

/** lights: { p:[x,y,z], n:[x,y,z] or null, c:[r,g,b], r: size in metres, k: how narrow the beam is }. */
export function bake(engine, U, grid, lights) {
  const R = engine.renderer, h = new THREE.DataTexture(grid, 1024, 1024, THREE.RedFormat, THREE.FloatType); h.needsUpdate = true;
  const reach = (l, floor) => Math.sqrt(Math.max(...l.c) / floor);
  const table = (list, floor) => { const d = new Float32Array(Math.max(list.length, 1) * 12); list.forEach((l, i) => { const n = l.n ?? [0, 0, 0]; d.set([...l.p, Math.max(4, reach(l, floor)), ...n, l.n ? l.k ?? 1 : 0, ...l.c, (l.r ?? 0.8) ** 2], i * 12); }); const t = new THREE.DataTexture(d, 3, Math.max(list.length, 1), THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const raw = (fragmentShader, uniforms, add) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float; in vec3 position; ' + VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, transparent: add, blending: add ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  const out = [];
  for (const [B, floor, take] of [[NEAR, 0.0035, l => Math.abs(l.p[0]) < 215 && Math.abs(l.p[2]) < 215], [FAR, 0.006, l => Math.abs(l.p[0]) < 470 && Math.abs(l.p[2]) < 470]]) {
    const list = lights.filter(take), t = table(list, floor), a = volume(B, 4), b = volume(B, 4), v = x => ({ value: x });
    const m1 = raw(DIRECT(B), { uGrid: v(h), uLayer: v(0), uL: v(t), uFrom: v(0), uTo: v(0) }, true), m2 = raw(BOUNCE(B), { uGrid: v(h), uLayer: v(0), uR: v(a.textures[0]), uG: v(a.textures[1]), uB: v(a.textures[2]) }, false);
    const clear = new THREE.Color(), ca = R.getClearAlpha(); R.getClearColor(clear); R.setClearColor(0x000000, 0);
    quad.material = m1;
    for (let y = 0; y < B.n[1]; y++) { m1.uniforms.uLayer.value = y; R.setRenderTarget(a, y); R.clear();
      for (let i = 0; i < list.length; i += 600) { m1.uniforms.uFrom.value = i; m1.uniforms.uTo.value = Math.min(i + 600, list.length); R.render(scene, cam); } }
    quad.material = m2; for (let y = 0; y < B.n[1]; y++) { m2.uniforms.uLayer.value = y; R.setRenderTarget(b, y); R.render(scene, cam); }
    R.setClearColor(clear, ca); a.dispose(); t.dispose(); m1.dispose(); m2.dispose(); out.push(b);
  }
  quad.geometry.dispose(); h.dispose(); R.setRenderTarget(null);
  const [N, F] = out; N.textures.forEach((t, i) => U[['uNr', 'uNg', 'uNb', 'uNs'][i]].value = t); F.textures.forEach((t, i) => U[['uFr', 'uFg', 'uFb', 'uFs'][i]].value = t);
  return { dispose() { N.dispose(); F.dispose(); } };
}
