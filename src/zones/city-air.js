// The wet air: haze that takes the colour of the signs it hangs in front of, soft halos round lamps, and fine rain.
import * as THREE from 'three';
import { rng } from '../core/math.js';
import { mat, NOISE, FIELD } from './city-common.js';
import { QUAD_VS, rayUniforms } from './climb-common.js';

// light is added, coverage is left alone: the city is laid over the climb zone by its alpha
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

/** Lays the picture down through the haze: walks each eye ray through the baked light. */
export function haze(U, main, depth) {
  return new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: QUAD_VS.replace('void main(){', 'varying vec2 vUv; varying float vZ; void main(){ vUv = uv;').replace('vRay = ', 'vZ = -v.z/v.w; vRay = '),
    uniforms: { ...U, ...rayUniforms(), a: { value: main }, uDepth: { value: depth }, uNF: { value: new THREE.Vector2(1, 1000) }, uSeed: { value: 0 }, uGlare: { value: 0.055 } }, fragmentShader: /* glsl */`
    uniform sampler2D a, uDepth; uniform vec2 uNF; uniform vec3 uCam; uniform float uSeed, uGlare; varying vec2 vUv; varying vec3 vRay; varying float vZ;
    ${NOISE}
    ${FIELD}
    void main(){
      vec4 c = texture2D(a, vUv); float z = texture2D(uDepth, vUv).r; vec3 d = normalize(vRay);
      float lin = uNF.x*uNF.y/(uNF.y - z*(uNF.y-uNF.x)); float dist = z >= 1. ? 460. : lin*length(vRay)/vZ; float far = min(dist, 460.);
      float j = fract(52.9829189*fract(dot(gl_FragCoord.xy + uSeed*vec2(47.,17.), vec2(.06711056,.00583715)))), T = 1.; vec3 S = vec3(0.), air = vec3(0.);
      const int N = 18; float prev = 0.;
      for (int i=0;i<N;i++){ float f0 = (float(i)+1.)/float(N), s1 = far*f0*f0, sm = mix(prev, s1, j), ds = s1-prev; prev = s1; vec3 p = uCam + d*sm; if (p.y < 0.) break;
        float sg = .0026*exp(-p.y/220.); float t = exp(-sg*ds); vec3 A = mix(vec3(.034,.024,.026), vec3(.016,.013,.019), smoothstep(60.,300.,p.y)); vec3 g = min(glowAt(p), vec3(3.));
        S += T*(1.-t)*g*1.1; air += T*(1.-t)*A; T *= t; }
      if (z >= 1.) { T = 1.; air = vec3(0.); S *= .8; }
      vec2 jit = vec2(j, fract(j*7.13+.37)) - .5, res = vec2(textureSize(a, 0)); vec3 glare = vec3(0.);
      for (int i=0;i<4;i++){ float L = 3. + float(i)*1.45, w = i==0?.34:i==1?.30:i==2?.21:.15; vec2 st = exp2(L)/res*1.15; for (int k=0;k<4;k++){ vec2 o = vec2(k<2?-.5:.5, k==0||k==2?-.5:.5) + jit; glare += min(textureLod(a, vUv + o*st, L).rgb, vec3(4.))*w*.25; } }
      gl_FragColor = vec4(c.rgb*T + S*mix(.55,1.,c.a) + air*c.a + glare*uGlare, c.a);
    }` });
}

export function air(U, height, lamps, beacons, cars) {
  const R = rng(77), group = new THREE.Group(), uH = { value: height };
  const sprites = (pos, col, size, vs, fs) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1)); const p = new THREE.Points(g, mat(U, vs, fs, ADD, { uH })); p.frustumCulled = false; p.renderOrder = 5; group.add(p); return p; };
  // halo round each street lamp; from high up the lamp itself, held at about two pixels so it never crawls
  const hp = [], hc = [], hs = []; for (const l of lamps) { hp.push(...l.p); hc.push(...l.c); hs.push(5 * (l.k ?? 1)); }
  const PS = 'uniform float uH; uniform vec3 uCam; attribute vec3 col; attribute float size; varying vec3 vP, vC; varying float vS;';
  sprites(hp, hc, hs, PS + 'void main(){ vP = position; vC = col; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = min(projectionMatrix[1][1]*uH*.5*size/max(-mv.z,1.), 700.); vS = 0.; gl_Position = projectionMatrix*mv; }', 'varying vec3 vC; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; gl_FragColor = vec4(vC*(exp(-r*7.)*.30 + exp(-r*70.)*1.1)*(1.-r)*(1.-.8*smoothstep(70.,220.,uCam.y)), 1.); }');
  sprites(hp, hc, hs, PS + 'void main(){ vP = position + vec3(0.,.5,0.); vC = col; vec4 mv = modelViewMatrix*vec4(vP,1.); float px = projectionMatrix[1][1]*uH*.5*1.1/max(-mv.z,1.); float s = clamp(px*1.7, uH/1080.*4.2, 16.); gl_PointSize = s; vS = min(px*px*30./(s*s), 1.5); gl_Position = projectionMatrix*mv; }', 'varying vec3 vC; varying float vS; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; gl_FragColor = vec4(vC*15.*exp(-r*5.)*(1.-r)*max(vS,.35)*smoothstep(80.,200.,uCam.y), 1.); }');
  // head and tail lamps from above: held at three pixels or more, so a moving view draws them as clean streaks
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(cars.flatMap(c => c.p), 3)); g.setAttribute('dir', new THREE.Float32BufferAttribute(cars.flatMap(c => c.h), 2)); g.setAttribute('move', new THREE.Float32BufferAttribute(cars.flatMap(c => [...(c.v ?? [0, 0]), c.head]), 3));
    const p = new THREE.Points(g, mat(U, 'uniform float uH, uT; uniform vec3 uCam; attribute vec2 dir; attribute vec3 move; varying vec3 vP, vC; void main(){ vP = position; vP.xz += move.xy*uT; vec4 mv = modelViewMatrix*vec4(vP,1.); vec3 V = normalize(uCam-vP); float a = max(dot(V, vec3(dir.x,0.,dir.y)), 0.); vC = move.z > .5 ? vec3(1.,.93,.78)*(1.3 + 9.*a*a) : vec3(1.,.02,.008)*(1.1 + 2.2*a); float px = projectionMatrix[1][1]*uH*.5/max(-mv.z,1.), s = clamp(px*.9, uH/1080.*3.4, 14.); gl_PointSize = s; vC *= clamp(px*px*.9/(s*s), .30, 1.)*smoothstep(50.,74.,uCam.y)*2.2; gl_Position = projectionMatrix*mv; }',
      'varying vec3 vC; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; gl_FragColor = vec4(vC*exp(-r*3.2)*(1.-r), 1.); }', ADD, { uH })); p.frustumCulled = false; p.renderOrder = 5; group.add(p); }
  // red warning lamps on the tall roofs, blinking slowly
  const red = []; beacons.forEach(p => red.push(...p));
  sprites(red, beacons.flatMap(() => [1, 0.03, 0.01]), beacons.map(() => 1), PS + 'uniform float uT; void main(){ vP = position; vC = col; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = clamp(projectionMatrix[1][1]*uH*.5*1.3/max(-mv.z,1.), uH/1080.*4., 40.); vS = .22 + .78*smoothstep(.40,.50,fract(uT*.55 + fract(position.x*.137))); gl_Position = projectionMatrix*mv; }', 'varying vec3 vC; varying float vS; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; gl_FragColor = vec4(vC*8.*exp(-r*6.)*vS, 1.); }');

  // rain: short falling strokes, seen only where light passes through them
  const N = 14000, drop = new Float32Array(N * 6), end = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { const u = R(), x = 52 - 105 * u + (R() - 0.5) * (14 + 90 * u), z = 48 - 95 * u + (R() - 0.5) * (14 + 90 * u), y = R() * 46; for (let k = 0; k < 2; k++) { drop.set([x, y, z], i * 6 + k * 3); end[i * 2 + k] = k; } }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(drop, 3)); rg.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const rain = new THREE.LineSegments(rg, mat(U, 'uniform float uT; attribute float end; varying vec3 vP; varying float vE; void main(){ vec3 p = position; p.y = mod(p.y - uT*9., 46.) + end*.5; p.x += end*.04; vP = p; vE = end; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    'varying float vE; void main(){ float d = length(vP-uCam); float near = smoothstep(6., 16., d)*(1.-smoothstep(70.,130.,d)); vec3 L = glowAt(vP)*1.2 + vec3(.012,.011,.014); gl_FragColor = vec4(min(L,vec3(1.2))*.42*near*(.3+.7*vE)*(1.-smoothstep(50.,80.,uCam.y)), 1.); }', ADD));
  rain.frustumCulled = false; rain.renderOrder = 6; group.add(rain);
  return { group };
}
