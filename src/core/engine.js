// Draws one frame: every active zone, several moments blended for motion blur, then glow, film look and the display.
import * as THREE from 'three';
import { state, rel } from './path.js';
import { quatApply, quatInv, clamp, DEG } from './math.js';
import { ANCHORS } from './space.js';
import { exposure, bloom, GRAIN, VIGNETTE, SHUTTER } from './look.js';
import { ZONES } from '../zones/index.js';
import { Hud } from './hud.js';

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** Full-screen pass helper, also handed to zones as engine.pass(material, target). */
class Pass {
  constructor(r) { this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.mesh.frustumCulled = false; this.scene.add(this.mesh); }
  run(material, target) { this.mesh.material = material; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
}
const fsm = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
const COPY = 'uniform sampler2D a; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = texture2D(a, vUv) * k; }';
const DOWN = `uniform sampler2D a; uniform vec2 px; uniform float first; varying vec2 vUv;
vec3 s(float x, float y){ return min(texture2D(a, vUv + px * vec2(x, y)).rgb, vec3(400.0)); }
void main(){ vec3 c = s(0.,0.)*.125 + (s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125 + (s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625 + (s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125; gl_FragColor = vec4(c, 1.); }`;
const UP = `uniform sampler2D a; uniform sampler2D b; uniform vec2 px; uniform float w; varying vec2 vUv;
void main(){ vec3 c = vec3(0.); for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) c += texture2D(a, vUv + px*vec2(x,y)).rgb * (x==0?2.:1.) * (y==0?2.:1.) / 16.; gl_FragColor = vec4(mix(texture2D(b, vUv).rgb, c, w), 1.); }`;
const ZOOM = `uniform sampler2D a; uniform vec2 centre; uniform float amount; uniform float seed; varying vec2 vUv;
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)+seed); p += dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ vec3 c = vec3(0.); float j = h(gl_FragCoord.xy); for (int i=0;i<40;i++){ float k = exp(amount*((float(i)+j)/40.-.5)); c += texture2D(a, centre+(vUv-centre)*k).rgb; } gl_FragColor = vec4(c/40., 1.); }`;
const FINAL = `uniform sampler2D a, glow, hud; uniform float ev, glowK, grain, vig, seed, useHud; varying vec2 vUv;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031+seed); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 agxC(vec3 x){ vec3 x2=x*x, x4=x2*x2; return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232; }
vec3 agx(vec3 v){
  const mat3 i = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
  const mat3 o = mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  v = i*v; v = clamp((log2(max(v,1e-10))+12.47393)/(4.026069+12.47393),0.,1.); v = agxC(v);
  float l = dot(v, vec3(.2126,.7152,.0722)); v = pow(max(v,0.), vec3(1.16)); v = l + 1.22*(v-l);           // a little contrast and colour
  return pow(max(o*v,0.), vec3(2.2)); }
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(max(c,0.), vec3(1./2.4))-.055, step(.0031308, c)); }
void main(){ vec3 c = mix(texture2D(a,vUv).rgb, texture2D(glow,vUv).rgb, glowK)*ev; vec2 q = (vUv-.5)*vec2(1.6,1.); c *= 1.-vig*smoothstep(.35,1.05,length(q)*1.15);
  c = srgb(clamp(agx(c),0.,1.)); float g = h(gl_FragCoord.xy)+h(gl_FragCoord.xy+71.7)-1.; float l = dot(c, vec3(.3,.6,.1)); c += g*(grain*(.25+l*(1.-l)*3.)+.5/255.);
  vec4 t = texture2D(hud, vUv)*useHud; gl_FragColor = vec4(clamp(c,0.,1.)*(1.-t.a)+t.rgb, 1.); }`;

export class Engine {
  constructor({ width = 1920, height = 1080, only = null } = {}) {
    const canvas = this.canvas = Object.assign(document.createElement('canvas'), { width, height });
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(width, height, false); r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
    const gl = r.getContext(); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');
    const e = gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = gl.getParameter(e.UNMASKED_RENDERER_WEBGL);
    this.width = width; this.height = height; this.aspect = width / height; this.only = only; this.loaded = new Map(); this.shared = {};
    const rt = (w, h, type, o = {}) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.hdr = rt(width, height, THREE.HalfFloatType, { depthBuffer: true, samples: 4 }); this.acc = rt(width, height, THREE.FloatType); this.tmp = rt(width, height, THREE.HalfFloatType);
    this.mips = []; this.ups = []; for (let i = 1, w = width >> 1, h = height >> 1; i <= 7; i++, w = Math.max(2, w >> 1), h = Math.max(2, h >> 1)) { this.mips.push(rt(w, h, THREE.HalfFloatType)); this.ups.push(rt(w, h, THREE.HalfFloatType)); }
    this.passer = new Pass(r); this.hud = new Hud(width, height); this.hudTex = new THREE.CanvasTexture(this.hud.canvas); Object.assign(this.hudTex, { premultiplyAlpha: true, generateMipmaps: false, minFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace });
    const u = v => ({ value: v });
    this.m = { add: fsm(COPY, { a: u(null), k: u(1) }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }), down: fsm(DOWN, { a: u(null), px: u(new THREE.Vector2()), first: u(0) }), up: fsm(UP, { a: u(null), b: u(null), px: u(new THREE.Vector2()), w: u(0.6) }),
      zoom: fsm(ZOOM, { a: u(null), centre: u(new THREE.Vector2(0.5, 0.5)), amount: u(0), seed: u(0) }), final: fsm(FINAL, { a: u(null), glow: u(null), hud: u(this.hudTex), ev: u(1), glowK: u(0), grain: u(GRAIN), vig: u(VIGNETTE), seed: u(0), useHud: u(1) }) };
    this.camera = new THREE.PerspectiveCamera(); this.nothing = new THREE.Scene();
  }
  /** Zones call this to run their own full-screen passes. */
  pass(material, target) { this.passer.run(material, target); }
  active(t, pad = 0) { return ZONES.filter(z => (!this.only || this.only.includes(z.name)) && z.when.some(([a, b]) => t >= a - pad && t <= b + pad)); }
  async ensure(t) {
    for (const z of this.active(t)) if (!this.loaded.has(z.name)) { const m = await import(`../zones/${z.name}.js`), o = await m.create(this); this.loaded.set(z.name, o); }
    const keep = new Set(this.active(t, 1.2).map(z => z.name)); for (const [n, o] of this.loaded) if (!keep.has(n)) { o.dispose?.(); this.loaded.delete(n); }
  }
  /** What zones get. Metres everywhere; the camera sits at the origin and the world moves round it. */
  context(t, frame, sub, count) {
    const s = state(t), self = this, inv = quatInv(s.q), f = 0.5 / Math.tan(s.fov * DEG / 2);
    const jx = halton(sub + 1, 2) - 0.5, jy = halton(sub + 1, 3) - 0.5;
    const ctx = {
      t, frame, sub, count, state: s, D: s.D, fov: s.fov, width: self.width, height: self.height, aspect: self.aspect, renderer: self.renderer, target: self.hdr, jitter: [jx, jy],
      /** Vector in metres from the camera to a place, in world axes. */
      rel: (anchor, offset) => rel(s, anchor, offset),
      /** Screen position in 1920x1080 pixels, or null when behind the camera. radius in metres gives a third number, its size on screen. */
      project: (v, radius = 0) => { const c = quatApply(inv, v); if (c[2] >= 0) return null; const k = f / -c[2]; return [(c[0] * k / self.aspect + 0.5) * 1920, (0.5 - c[1] * k) * 1080, radius * k * 1080]; },
      /** Tell the display where a callout should point. v is a camera-relative vector in metres. */
      label: (name, v, radius = 0) => { const p = ctx.project(v, radius); if (p) self.labels[name] = p; else delete self.labels[name]; },
      labelPx: (name, x, y, r = 0, alpha = 1) => { self.labels[name] = [x, y, r, alpha]; },
      /** three.js camera at the origin for a zone whose unit is `unit` metres. near and far are in that unit. */
      camera: (near, far) => { const c = self.camera; c.fov = s.fov; c.aspect = self.aspect; c.near = near; c.far = far; c.quaternion.set(...s.q); c.position.set(0, 0, 0); c.setViewOffset(self.width, self.height, jx, jy, self.width, self.height); c.updateProjectionMatrix(); c.updateMatrixWorld(true); return c; },
      draw: (scene, near, far) => { self.renderer.setRenderTarget(self.hdr); self.renderer.render(scene, ctx.camera(near, far)); },
    };
    return ctx;
  }
  async render(frame, { sub = 8, hud = true } = {}) {
    const t = frame / 60, r = this.renderer; await this.ensure(t); this.labels = {}; const mid = state(t);
    for (const n of ['earth', 'mars', 'vesta', 'pluto', 'sun', 'alphacen', 'gc', 'm16']) { const c = this.context(t, frame, 0, 1); c.label(n, rel(mid, n)); }
    r.setRenderTarget(this.acc); r.setClearColor(0, 1); r.clear();
    for (let k = 0; k < sub; k++) {
      const ts = clamp(t + ((k + 0.5) / sub - 0.5) * SHUTTER / 60, 0, 96.9999), ctx = this.context(ts, frame, k, sub);
      const on = this.active(t).map(z => this.loaded.get(z.name));
      for (const z of on) z.update?.(ctx);
      for (const z of on) z.prerender?.(ctx);                                  // zones with their own buffers draw here
      r.setRenderTarget(this.hdr); r.setClearColor(0, 1); r.clear(); r.render(this.nothing, this.passer.cam);   // drawing nothing makes the clear stick, or an empty moment keeps the last picture
      for (const z of on) { r.setRenderTarget(this.hdr); r.clearDepth(); z.render(ctx); }
      this.m.add.uniforms.a.value = this.hdr.texture; this.m.add.uniforms.k.value = 1 / sub; this.pass(this.m.add, this.acc);
    }
    // Streaks for fast zooms: fills the gaps between the blended moments.
    let src = this.acc; const d = 1 / 240, near = mid.t < 60 ? 'crossing' : 'crossing', A = state(clamp(t - d, 0, 96.99)), B = state(clamp(t + d, 0, 96.99)), rate = Math.abs(Math.log(B.D / A.D)) / (2 * d) / 60 * SHUTTER / sub, fast = (t > 91 && t < 95.4) || (t > 4 && t < 9.2);
    if (fast && rate * this.height * 0.5 > 0.6) { const p = this.context(t, frame, 0, 1).project(rel(mid, near)); if (p) { const z = this.m.zoom.uniforms; z.a.value = src.texture; z.centre.value.set(clamp(p[0] / 1920, -1, 2), clamp(1 - p[1] / 1080, -1, 2)); z.amount.value = rate; z.seed.value = (frame % 997) / 997; this.pass(this.m.zoom, this.tmp); src = this.tmp; } }
    let from = src; this.mips.forEach(m => { const n = this.m.down.uniforms; n.a.value = from.texture; n.px.value.set(1 / from.width, 1 / from.height); this.pass(this.m.down, m); from = m; });
    let up = this.mips.at(-1); for (let i = this.mips.length - 2; i >= 0; i--) { const n = this.m.up.uniforms; n.a.value = up.texture; n.b.value = this.mips[i].texture; n.px.value.set(1 / up.width, 1 / up.height); this.pass(this.m.up, this.ups[i]); up = this.ups[i]; }
    if (hud) { this.hud.draw(mid, this.labels); this.hudTex.needsUpdate = true; }
    const n = this.m.final.uniforms; n.a.value = src.texture; n.glow.value = up.texture; n.ev.value = exposure(t); n.glowK.value = bloom(t); n.seed.value = (frame % 1009) / 1009; n.useHud.value = hud ? 1 : 0; this.pass(this.m.final, null);
    return mid;
  }
}
