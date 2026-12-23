// The big video screens. Their pictures are drawn into one sheet every frame, so the screens, the glass opposite, the wet
// road and the light on the street all show the same thing. Every advert is invented; the Earth is NASA-based (Solar System Scope).
import * as THREE from 'three';
import { NOISE, NSCREEN } from './city-common.js';

const FONT = '"Yu Gothic", Meiryo, "Noto Sans SC", sans-serif', TILE = 512;
function words() {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1536 }), g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  [['夜空のいろ', '地球の夜明け'], ['しずく炭酸', 'すっきり、夜の一杯'], ['つや肌', 'うるおう毎日'], ['星降る夜に', 'コーヒーをどうぞ'], ['山の湯めぐり', '冬の旅へ'], ['音の波', '今夜、開演']].forEach(([a, b], i) => {
    g.font = `900 112px ${FONT}`; g.fillText(a, 512, i * 256 + 92, 980); g.font = `700 60px ${FONT}`; g.fillText(b, 512, i * 256 + 200, 980); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
const small = async (url, w) => { const b = await createImageBitmap(await (await fetch(url)).blob(), { resizeWidth: w, resizeHeight: w / 2, resizeQuality: 'high' }); const t = new THREE.Texture(b); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };

const ART = /* glsl */`
uniform sampler2D uText, uDay, uCloud; uniform vec2 uSize[${NSCREEN}]; uniform float uT; varying vec2 vUv;
${NOISE}
float word(vec2 p, float row, float part){ if (p.x<0.||p.x>1.||p.y<0.||p.y>1.) return 0.; float y0 = part<.5 ? 0. : 150.; float hh = part<.5 ? 170. : 100.; return texture2D(uText, vec2(p.x, 1. - (row*256. + y0 + (1.-p.y)*hh)/1536.)).a; }
float bar(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.)) + min(max(q.x,q.y),0.) - r; }
vec3 earth(vec2 p){                                     // sunrise over the curve of the Earth, wrapped round the corner
  vec3 c = vec3(.004,.010,.035)*(1.2-p.y); vec2 g = floor(p*64.); vec3 h = h23(g+3.); float st = step(.962,h.x)*smoothstep(.36,.04,length(fract(p*64.)-.5-(h.yz-.5)*.5)); c += st*mix(vec3(.75,.85,1.), vec3(1.,.9,.78), step(.7,h.z))*(.25+1.6*h.y*h.y)*(.8+.2*sin(uT*2.+h.y*30.))*smoothstep(.02,.40,p.y);
  vec2 q = p - vec2(.10,-1.02); float R = 1.22, r = length(q);
  if (r < R) { vec3 n = vec3(q/R, sqrt(max(1.-r*r/(R*R),0.))); float a = -.62; vec3 m = vec3(n.x, n.y*cos(a)-n.z*sin(a), n.y*sin(a)+n.z*cos(a));
    vec2 uv = vec2(atan(m.x, m.z)/6.28318 + .86 + uT*.004, .5 - asin(clamp(m.y,-1.,1.))/3.14159);
    vec3 day = textureLod(uDay, uv, 0.5).rgb; float cl = textureLod(uCloud, uv + vec2(uT*.0012,0.), .5).r; day = mix(day*vec3(.75,1.,1.35), vec3(1.), cl*.85);
    float sun = smoothstep(-.10,.75, dot(n, normalize(vec3(.35,.78,.38)))); c = pow(day, vec3(1.22))*(sun*1.30 + .010); float rim = pow(1.-n.z, 3.); c += vec3(.16,.48,1.3)*rim*(.15+1.3*sun); }
  else { float k = exp(-(r-R)*13.); float s = smoothstep(-.6,1., dot(normalize(q), normalize(vec2(.42,.9)))); c += vec3(.12,.42,1.25)*k*(.25+1.25*s); c += vec3(1.6,1.25,.8)*exp(-length(p - vec2(.60,.13))*7.)*1.3 + vec3(6.,5.,3.6)*smoothstep(.05,.0,length(p - vec2(.60,.13))); }
  return c;
}
vec3 art(int id, vec2 uv){
  vec2 sz = uSize[id]; float asp = sz.x/sz.y; vec2 p = (uv-.5)*vec2(asp,1.); float t = uT; vec3 c;
  if (id < 2) { float whole = (uSize[0].x + uSize[1].x)/sz.y; p.x = uv.x*asp + (id==1 ? uSize[0].x/sz.y : 0.) - whole*.5; c = earth(p)*3.0;
    c = mix(c, vec3(4.4,4.6,5.), word((p - vec2(-whole*.46, .26))/vec2(.62,.16), 0., 0.)); c = mix(c, vec3(2.6,3.4,4.6), word((p - vec2(-whole*.46+.03,.175))/vec2(.46,.075), 0., 1.)); }
  else if (id == 2) {   // sound waves
    c = mix(vec3(.10,.0,.22), vec3(.32,.0,.26), uv.y)*.9; for (int i=0;i<7;i++){ float f = float(i); float y = .30*sin(p.x*(2.2+f*.35) + t*(.7+f*.13) + f*1.7)*sin(p.x*1.1+f) + .08*sin(p.x*7.-t*1.3+f);
      vec3 col = mix(vec3(1.,.08,.75), vec3(.10,.55,1.), fract(f*.37+.1*t)); float d = abs(p.y-y); c += col*(.016/(d+.010))*.9 + col*exp(-d*9.)*.35; }
    c = mix(c, vec3(6.), word((p - vec2(-asp*.42,-.40))/vec2(asp*.5,.20), 5., 0.)) ; c = mix(c, vec3(4.,3.,5.), word((p - vec2(asp*.12,-.38))/vec2(asp*.32,.12), 5., 1.)); c *= 1.25; }
  else if (id == 3) {   // skin cream
    c = mix(vec3(1.25,.10,.20), vec3(2.6,.95,.72), smoothstep(-.7,.7,p.x*.45+p.y)); vec2 q = p - vec2(asp*.22, 0.); float r = length(q); c += vec3(3.4,1.9,1.4)*exp(-r*r*7.);
    for (int i=0;i<9;i++){ float f = float(i); vec2 b = vec2((h11(f*3.3)-.5)*asp, fract(h11(f*5.1)+t*.02*(1.+h11(f)))-.5); float R = .03+.07*h11(f*9.1); c += vec3(1.1,.5,.42)*smoothstep(R,R*.82,length(p-b))*.55; }
    float jar = bar(q - vec2(0,-.08), vec2(.18,.13), .05); vec3 J = mix(vec3(.75,.13,.17), vec3(4.4,2.7,2.3), pow(clamp(1.-abs(q.x+.07)*5.4,0.,1.),1.5)); J += vec3(2.2,1.2,1.)*smoothstep(.04,.0,abs(q.x-.13)); c = mix(c, J, smoothstep(.004,-.004,jar));
    float lid = bar(q - vec2(0,.085), vec2(.186,.045), .02); c = mix(c, mix(vec3(.7,.38,.12), vec3(5.,3.6,1.9), pow(clamp(1.-abs(q.x+.05)*5.,0.,1.),2.)), smoothstep(.004,-.004,lid));
    c = mix(c, vec3(5.2,5.,4.9), word((p - vec2(-asp*.50, -.02))/vec2(asp*.44,.30), 2., 0.)); c = mix(c, vec3(4.6,4.2,4.), word((p - vec2(-asp*.47,-.21))/vec2(asp*.36,.13), 2., 1.)); }
  else if (id == 4) {   // coffee under the stars
    c = mix(vec3(1.5,.52,.12), vec3(.10,.035,.09), smoothstep(-.45,.35,p.y)); vec2 g = floor(p*34.); vec3 h = h23(g); c += step(.965,h.x)*smoothstep(.4,.05,length(fract(p*34.)-.5))*vec3(4.,3.4,2.4)*step(-.02,p.y);
    vec2 q = p - vec2(0.,-.2); float cup = bar(q, vec2(.15,.12), .08); c = mix(c, vec3(4.2,3.5,2.6)*(.35+.65*smoothstep(-.16,.1,q.x)), smoothstep(.004,-.004,cup)); c = mix(c, vec3(3.4,2.8,2.1), smoothstep(.006,-.002, abs(length(q - vec2(.17,0.))-.06)-.016));
    for (int i=0;i<3;i++){ float f = float(i); float x = q.x - (f-1.)*.06 - .025*sin(q.y*22. - t*2.4 + f*2.); c += vec3(2.2,1.7,1.2)*smoothstep(.03,0.,abs(x))*smoothstep(.12,.18,q.y)*smoothstep(.45,.2,q.y); }
    c = mix(c, vec3(5.,4.2,2.8), max(word((p - vec2(-asp*.42,.24))/vec2(asp*.84,.20), 3., 0.), .8*word((p - vec2(-asp*.34,.14))/vec2(asp*.68,.09), 3., 1.))); }
  else if (id == 5) {   // mountain hot springs
    c = mix(vec3(5.,1.7,.45), vec3(.12,.30,1.5), smoothstep(-.25,.5,p.y)); c = mix(c, vec3(9.,6.5,3.2), smoothstep(.09,.08,length(p-vec2(.22*asp,.14)))); c += vec3(3.,1.3,.4)*exp(-length(p-vec2(.22*asp,.14))*6.);
    for (int i=0;i<4;i++){ float f = float(i); float y = -.04 - f*.10 + (.17-.035*f)*(fbm(vec2(p.x*2.2 + f*9. + t*(.02+.025*f), f))-.4)*1.8; c = mix(c, mix(vec3(.75,.42,.62), vec3(.01,.03,.08), f*.33), smoothstep(.004,-.004,p.y-y)); }
    c = mix(c, vec3(6.), max(word((p - vec2(-asp*.46,.24))/vec2(asp*.62,.2), 4., 0.), word((p - vec2(-asp*.46,.14))/vec2(asp*.38,.10), 4., 1.))); }
  else {                // sparkling drink
    c = mix(vec3(.0,.35,.45), vec3(.02,1.9,1.9), smoothstep(-.6,.7,p.y + .25*sin(p.x*2.+t*.7))); for (int i=0;i<30;i++){ float f = float(i); vec2 b = vec2((h11(f*3.1)-.5)*asp, fract(h11(f*7.7) + t*(.08+.12*h11(f)))-.5) - p; float r = .008+.03*h11(f*5.3); float d = length(b); c += vec3(1.8,4.,4.2)*(smoothstep(.007,.0,abs(d-r))*.9 + smoothstep(r,0.,d)*.15); }
    vec2 q = p - vec2(-asp*.26, -.04); float body = min(bar(q - vec2(0,-.08), vec2(.11,.25), .07), bar(q - vec2(0,.24), vec2(.042,.11), .03)); vec3 g = mix(vec3(.05,1.1,.9), vec3(4.,5.4,5.), pow(clamp(1.-abs(q.x+.05)/.11,0.,1.),3.)); g = mix(g, vec3(4.6), step(abs(q.y+.1),.10)); g = mix(g, vec3(4.4,1.4,.1), step(abs(q.y+.1),.035)); c = mix(c, g, smoothstep(.006,-.004,body));
    c = mix(c, vec3(5.6), max(word((p - vec2(-asp*.08,-.02))/vec2(asp*.54,.22), 1., 0.), word((p - vec2(-asp*.06,-.17))/vec2(asp*.50,.11), 1., 1.))); }
  return c;
}
void main(){ vec2 g = vUv*vec2(2.,4.); int id = int(floor(g.y)*2. + floor(g.x)); if (id >= ${NSCREEN}) { gl_FragColor = vec4(0.,0.,0.,1.); return; } gl_FragColor = vec4(clamp(art(id, fract(g)), 0., 12.), 1.); }`;

export async function screens(engine, U) {
  const [day, cloud] = await Promise.all([small('/assets/raw/planets/8k_earth_daymap.jpg', 4096), small('/assets/raw/planets/8k_earth_clouds.jpg', 4096)]);
  const size = Array.from({ length: NSCREEN }, () => new THREE.Vector2(16, 9)), text = words();
  const rt = new THREE.WebGLRenderTarget(TILE * 2, TILE * 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 });
  const m = new THREE.ShaderMaterial({ uniforms: { uText: { value: text }, uDay: { value: day }, uCloud: { value: cloud }, uSize: { value: size }, uT: U.uT }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: ART, depthTest: false, depthWrite: false });
  U.uShow.value = rt.texture;
  const draw = () => engine.pass(m, rt);
  /** What each part of each screen gives off, on a 4 by 4 grid: used as the lamps that light the street. */
  const measure = () => {
    draw(); const o = new THREE.WebGLRenderTarget(8, 16, { type: THREE.FloatType, depthBuffer: false }), c = new THREE.ShaderMaterial({ uniforms: { a: { value: rt.texture } }, vertexShader: m.vertexShader, fragmentShader: 'uniform sampler2D a; varying vec2 vUv; void main(){ vec3 c = vec3(0.); for (int i=0;i<4;i++) for (int j=0;j<4;j++) c += textureLod(a, vUv + (vec2(i,j)-1.5)/vec2(32.,64.), 4.).rgb; gl_FragColor = vec4(c/16., 1.); }', depthTest: false, depthWrite: false });
    engine.pass(c, o); const px = new Float32Array(8 * 16 * 4); engine.renderer.readRenderTargetPixels(o, 0, 0, 8, 16, px); o.dispose(); c.dispose();
    return (id, i, j) => { const k = ((Math.floor(id / 2) * 4 + j) * 8 + (id % 2) * 4 + i) * 4; const g = id < 2 ? 1.9 : 1.6; return [px[k] * g, px[k + 1] * g, px[k + 2] * g]; };
  };
  return { size, draw, measure, dispose() { rt.dispose(); m.dispose(); day.dispose(); cloud.dispose(); text.dispose(); } };
}
