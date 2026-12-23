// PLATEAU buildings dressed for night: real shapes and roof lines; invented facades. Each building gets one of nine makes,
// and the four round the crossing are chosen by hand: the glass landmark, the banded office tower, the dining tower.
import * as THREE from 'three';
import { mat } from './city-common.js';
import { ROOM } from './city-rooms.js';

export const LANDMARK = 543;
const MAKE = { [LANDMARK]: 6, 506: 7, 340: 8, 537: 4, 502: 1, 542: 0, 333: 3, 692: 1, 351: 0, 539: 4, 511: 2, 513: 3, 338: 2 };

const FRAG = /* glsl */`
uniform sampler2D uTex; uniform float uHasTex;
varying vec2 vUv, vSpan; varying vec4 vFace; varying float vSeed;
${ROOM}
float gate(float x, float a, float b, float w){ return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x)); }
vec3 lampCol(float h){ return h<.40 ? vec3(1.,.72,.44) : h<.68 ? vec3(1.,.89,.72) : h<.94 ? vec3(.83,.93,1.) : vec3(.75,1.,.88); }
void main(){
  vec3 n = cross(dFdx(vP), dFdy(vP)); n = dot(n,n) > 1e-14 ? normalize(n) : vec3(0.,1.,0.); vec3 V = vP - uCam; float dist = length(V); if (dot(n, V) > 0.) n = -n; V /= dist;
  float lum = uHasTex>.5 ? texture2D(uTex, vUv).r : .4;
  float make = floor(vSeed + 1e-3), s = fract(vSeed + 1e-3); s = floor(s*4096.+.5)/4096.; float s2 = h11(s*71.3), s3 = h11(s*13.7+.3);
  vec3 c, refl = reflect(V, n); float cosv = clamp(dot(-V,n),0.,1.), fres = pow(1. - cosv, 5.);
  if (abs(n.y) > .35) {                       // ---- roofs: membrane, patches, seams, standing water
    float grit = fbm(vP.xz*.35+s*40.), patchy = fbm(vP.xz*.09+s*9.); vec3 alb = mix(vec3(.075,.080,.088), vec3(.12,.115,.105), s2)*(.45+.9*lum)*(.6+.8*grit);
    alb *= mix(1., mix(.7,1.35,s3), step(.5,patchy)); vec2 seam = abs(fract(vP.xz/vec2(5.2,3.7))-.5); alb *= 1. - .3*step(.485,max(seam.x,seam.y))*clamp(1.-fwidth(vP.x)*3.,0.,1.);
    vec3 L = light(vP, n); c = alb*L; float wet = smoothstep(.48,.66,fbm(vP.xz*.21+s*17.)); c = c*(1.-wet*.5) + (glowAt(vP + refl*6.)*.6 + skyLight(refl)*.5)*(.03+.9*fres)*wet;
    gl_FragColor = vec4(c, 1.); return;
  }
  float W = vFace.y, u = vFace.x, y = vP.y, Y0 = vSpan.x, Y1 = vSpan.y; if (W < .1) W = 8.;
  vec3 t = normalize(vec3(n.z, 0., -n.x)); vec3 rd = vec3(dot(V,t), V.y, -dot(V,n));
  bool inner = Y0 > 6. && Y1 - Y0 < 5.5;                          // the back of a parapet or a plant screen: plain wall
  // ---- make of the building
  float fh=3.6, bw=1.8, sill=.95, head=2.85, side=.06, litP=.40, grp=5., kind=0., power=1., glassy=0.; vec3 wall=vec3(.30,.29,.28);
  if (make==0.) { fh=3.7; bw=1.7; litP=.52; grp=3.+floor(s3*4.); wall=mix(vec3(.34,.33,.31), vec3(.20,.21,.23), step(.5,s2)); }                            // office, strip windows
  else if (make==1.) { fh=3.9; bw=1.5; sill=.12; head=3.55; side=.035; litP=.46; grp=6.; glassy=1.; wall=vec3(.045,.055,.065); }                         // curtain wall
  else if (make==2.) { fh=3.15; bw=2.7; sill=.9; head=2.35; side=.55; litP=.34; grp=1.; kind=3.; wall=mix(vec3(.24,.15,.10), vec3(.30,.27,.22), s2); }    // tiled flats and hotels
  else if (make==3.) { fh=3.5; bw=3.1; sill=.8; head=2.7; side=.38; litP=.46; grp=2.; wall=vec3(.46,.45,.43)*(.8+.4*s2); }                                 // pale panels
  else if (make==4.) { fh=3.6; bw=max(3.2, W/max(1.,floor(W/6.5))); sill=.35; head=3.0; side=.30; litP=.80; grp=1.; kind=1.; wall=mix(vec3(.17,.11,.085), vec3(.16,.16,.17), s2); }     // small bars and shops stacked up
  else if (make==5.) { fh=4.7; bw=6.; sill=1.; head=2.6; side=2.1; litP=.5; grp=1.; kind=2.; wall=vec3(.42,.40,.38); }                                      // department store
  else if (make==6.) { fh=4.15; bw=1.42; sill=.10; head=3.70; side=.03; litP=.74; grp=60.; kind=0.; glassy=1.; power=1.25; wall=vec3(.05,.058,.068); }     // landmark
  else if (make==7.) { fh=3.68; bw=2.05; sill=1.15; head=2.95; side=.05; litP=.55; grp=7.; wall=vec3(.52,.51,.49); }                                       // banded tower
  else { fh=4.457; bw=3.35; sill=.45; head=3.55; side=.16; litP=.68; grp=3.; kind=1.; power=1.1; wall=vec3(.12,.115,.115); }                                 // dining tower
  float fu = fwidth(u)+1e-4, fy = fwidth(y)+1e-4, close = 1.-smoothstep(.05,.16,max(fu,fy));
  // ---- the wall itself
  float grime = fbm(vec2(u*.6+s*20., y*.09)), streak = vn(vec2(u*3.1+s*50., y*.12)); vec3 alb = wall*(.62+.55*lum)*(.62+.45*grime+.25*streak); alb *= mix(1., .72, smoothstep(2.2,.0,y-Y0)*step(8.,Y0)); alb *= 1.-.25*smoothstep(1.6,0.,Y1-y)*vn(vec2(u*2.,3.));
  if (make==2.||make==4.) { vec2 q = vec2(u,y)/vec2(.60,.30); q.x += .5*mod(floor(q.y),2.); vec2 e = abs(fract(q)-.5); alb *= (.85+.3*h21(floor(q))) * (1.-.35*close*step(.46,max(e.x,e.y))); }
  else if (glassy<.5) { vec2 e = abs(fract(vec2(u/bw, (y)/fh))-.5); alb *= 1.-.35*close*step(.488,max(e.x,e.y)); }
  vec3 L = light(vP, n); vec3 bn = n;
  if (make==5.||make==0.) { float f = fract(u/.62); L = mix(L, light(vP, normalize(n + t*(f<.5?-.8:.8))), .55*close); }     // ribbed cladding takes light on one side
  c = alb*L; c += mirror(vP, normalize(refl + vec3(0.,.02,0.)), 1.)*(.012+.10*fres)*(1.-.6*glassy);           // rain on the wall
  // the dining tower is one house: the floors of all its walls line up
  float G = 4.7, base = Y0 > 6. ? Y0 : G, foot0 = base; if (make==8.) base = G; float top = Y1 - (glassy>.5 ? .5 : 1.25);
  bool blind = (!inner && make!=6. && make!=8. && W < 17. && h11(s*31.+floor(W*7.)) < (vFace.w > .5 ? .02 : .13));                         // a side wall with no windows
  if (!inner && !blind && y > foot0 && y < top && W > 2.) {
    float m = make==1.||make==6. ? .05 : .28, nb = max(1., floor((W-2.*m)/bw + .5)), cw = (W-2.*m)/nb; float bx = (u-m)/cw, fl = (y-base)/fh; float i = floor(bx), j = floor(fl); vec2 cell = vec2(fract(bx)*cw, fract(fl)*fh);
    float inside = step(0.,bx)*step(bx,nb)*step((j+1.)*fh+base, top+fh*.35)*step(foot0 - .3, j*fh+base);
    float k0 = floor(j*1.0+s*91.), hf = h11(j*7.31+s*97.), g = floor(i/grp); vec2 key = vec2(g+s*311., j+s*127.); float kd = kind;
    float p = litP*(.35+1.2*hf); if (make==6.) { p = hf > .30 ? 1. : 0.; kd = hf > .78 ? 1. : hf > .55 ? 2. : 0.; } if (make==7.) p = hf>.72 ? .95 : hf>.3 ? .5 : .12; if (make==8.) { kd = hf<.45 ? 1. : hf<.75 ? 2. : 0.; p = .52 + .43*step(.32,h11(j*3.1+s)); } if (make==4.) kd = hf<.6 ? 1. : hf<.85 ? 2. : 0.;
    if (h11(j*3.77+s*53.) > .92 && kind<.5) p = .92;
    // who rents it: neighbours to the side and on the next floors are always different kinds of place
    float sc = -1.; if (make==8.) { sc = mod(j*2. + g*3. + floor(s2*11.), 11.); kd = 10. + sc; p = 1.; } else if (make==4. && kd > .5) { sc = mod(j*3. + floor(s2*11.), 10.); kd = 10. + sc; } else if (make==6. && kd > .5) { sc = kd<1.5 ? 1. : 6. + step(.65,hf); kd = 10. + sc; }
    float on = step(h21(key), p); vec3 lc = sc > -.5 ? sceneLight(sc) : kd==1. ? mix(vec3(1.,.62,.32), vec3(1.,.78,.5), h21(key+3.)) : kd==2. ? vec3(1.,.95,.88) : lampCol(make==6.||make==7. ? h11(j+s*7.) : h21(key+3.1));
    if (make==4. && h21(key+8.) > .84) lc = h21(key+9.)<.5 ? vec3(1.,.25,.55) : vec3(.35,.75,1.);
    float pw = power*(kd>9.5 ? .95 : kd==1.? .85 : kd==2.? 1.15 : .75)*(make==6. && kd>9.5 ? 1.5 : kd>9.5 ? .50+1.75*pow(h21(key+5.7),2.) : .28+2.7*pow(h21(key+5.7),2.2));
    vec2 a = vec2(side, sill), b = vec2(cw-side, min(head, fh-.12)); float w1 = gate(cell.x,a.x,b.x,fu*.6)*gate(cell.y,a.y,b.y,fy*.6)*inside; float far = smoothstep(.30,.85,max(fu/cw, fy/fh)*1.6);
    if (w1 > .001) {
      vec3 mir = dist < 330. ? mirror(vP, refl, .8) : glowAt(vP+refl*12.); vec3 glass = mir*((glassy>.5?.17:.075) + .9*fres) + vec3(.0012,.0015,.002);
      if (on > .5) { float span = min(grp, nb)*cw; vec2 rp = vec2(u-m-g*grp*cw, cell.y) + (vec2(vn(vec2(u,y)*vec2(7.,4.)), vn(vec2(u,y)*vec2(6.,5.)+9.))-.5)*.05*close; vec3 r = room(rp, vec2(min(span, W-2.*m-g*grp*cw), fh-.12), rd, kd==0.?8.:6., kd>9.5 ? 1.+floor(h21(key+17.)*61.) : h21(key+17.), kd, lc, max(fu,fy))*pw;
        vec3 even = lc*pw*(kd>9.5?.30:kd==1.?.42:.55); r = mix(r, even, smoothstep(.10,.32,max(fu,fy)));
        float bl = h21(vec2(i,j)*3.1+s); if (kd<.5||kd>2.5) { float drop = bl < (kd>9.5 ? (make==6. ? 0. : .20) : .35) ? .25+bl*(kd>9.5 ? 3.4 : 1.9) : 0.; float cover = step(b.y-(b.y-a.y)*drop, cell.y); r = mix(r, lc*pw*(kd>9.5 ? (h21(key+31.)<.5 ? vec3(.20,.13,.08) : vec3(.27,.26,.24)) : vec3(.34))*(1.+.24*step(.4,fract(cell.y*12.))*close), cover); if (kd>2.5 && kd<9.5 && bl>.5) r = mix(r, lc*pw*vec3(.55,.42,.30)*(.6+.35*sin(cell.x*21.)), step(cell.x-a.x,(b.x-a.x)*(.3+.6*step(.75,bl)))); }
        if (make==4. && bl>.45) { float st = step(cell.y, sill+.75)*step(sill+.06, cell.y); vec3 film = mix(lc*pw*.34, lc*pw*vec3(.30,.12,.10), step(.75,bl)); film *= .8+.4*smoothstep(sill,sill+.75,cell.y); float line = step(abs(cell.y-sill-.40),.09)*step(.25*cw,cell.x)*step(cell.x,.75*cw)*step(.3,h11(floor(cell.x/.16)+bl*31.)); r = mix(r, film + lc*pw*.45*line*close, st*.85); }          // frosted film with a line of lettering along the foot of the window
        glass = r*(1.-fres*.8) + mir*(.05+.8*fres); }
      float bars = 0.; if (make==2.||make==3.) bars = 1.-smoothstep(.03,.03+fu,abs(cell.x-cw*.5)); else if (make==4.||make==8.) bars = 1.-smoothstep(.035,.035+fu,abs(fract(cell.x/cw*3.)-.5+.5*step(.5,abs(fract(cell.x/cw*3.)-.5)))*cw/3.); if (make==6.||make==1.) bars = max(bars, 1.-smoothstep(.03,.03+fy,abs(cell.y-1.0)));
      float rim = 1.-gate(cell.x,a.x+.05,b.x-.05,fu)*gate(cell.y,a.y+.05,b.y-.05,fy); glass = mix(glass, vec3(.05)*L, max(bars*.9,rim)*close);
      c = mix(c, glass, w1*(1.-far));
    }
    if (far > 0.) { float cover = (b.x-a.x)*(b.y-a.y)/(cw*fh); c = mix(c, c*(1.-cover*inside) + lampCol(h11(j+s*7.))*clamp(p,0.,1.)*power*cover*.52*inside, far); }
    if (glassy>.5) { float sp = (1.-w1)*inside; c += mirror(vP, refl, .35)*(.10+.7*fres)*sp*close*step(b.y,cell.y); }               // floor edges are glass too
    c += alb*L*(1.-smoothstep(0.,.10+fy,abs(cell.y-sill+.07)))*inside*step(glassy,.5)*close*.9;                       // sill
    c *= 1. - .55*(1.-smoothstep(0.,.16+fy,cell.y-head))*step(head,cell.y)*inside*step(glassy,.5)*close;              // shade under the lintel
  }
  if (blind && !inner && y > base && y < top) {       // a side wall still has its stair window, small bathroom windows, and light creeping up from the street
    float col = floor(u/3.3), row = floor((y-base)/3.4); vec2 q = vec2(fract(u/3.3)*3.3 - 1.65, fract((y-base)/3.4)*3.4 - 1.9); float h = h21(vec2(col, row + s*200.)), stair = step(h11(col*3.3+s*17.), .22);
    float win = stair > .5 ? gate(q.x,-.55,.55,fu)*gate(q.y,-1.1,1.1,fy) : gate(q.x,-.36,.36,fu)*gate(q.y,-.32,.42,fy)*step(.55,h); vec3 lc = stair > .5 ? vec3(.80,1.,.88)*.42 : lampCol(fract(h*7.))*.40*step(.74,h);
    c = mix(c, lc + mirror(vP, refl, .5)*.05, win*step(1.6,u)*step(u,W-1.6)); }
  if (make==6.) {                                                  // the landmark: a line of light at each lit corner and round its crown
    float crown = gate(y, Y1-1.05, Y1-.80, fy); c += vec3(3.2,3.6,4.4)*crown*step(20.,Y1-Y0); float ew = max(.07, fu*1.1), edge = (1.-smoothstep(ew,ew+fu*1.3,u)) + smoothstep(W-ew-fu*1.3,W-ew,u); c += vec3(1.4,1.9,3.)*pow(.07/ew,.8)*edge*step(28.,y)*step(20.,Y1-Y0);
  }
  if (make==5.) { float foot = y-(G+.3); if (foot>0.) c += alb*vec3(2.6,1.9,1.15)*exp(-foot*.32)*exp(-pow((fract(u/4.2)-.5)*2.4,2.)*2.)*step(10.,Y1-Y0); }     // wall washers
  gl_FragColor = vec4(c, 1.);
}`;
const VS = 'attribute vec4 face; attribute float seed; attribute vec2 span; varying vec3 vP; varying vec2 vUv, vSpan; varying vec4 vFace; varying float vSeed; void main(){ vP = position; vUv = uv; vFace = face; vSpan = span; vSeed = seed; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';

export async function buildings(U) {
  const [meta, buf] = await Promise.all([fetch('/assets/large/city/plateau.json').then(r => r.json()), fetch('/assets/large/city/plateau.bin').then(r => r.arrayBuffer())]);
  const all = new Float32Array(buf), group = new THREE.Group(), loader = new THREE.TextureLoader(), own = [], K = meta.stride;
  const make = meta.buildings.map(([h, s], b) => { if (b in MAKE) return MAKE[b]; const r = (s * 37.7) % 1; return h > 60 ? (r < 0.6 ? 1 : 0) : h > 34 ? [0, 0, 1, 3, 7, 5][Math.floor(r * 6)] : h > 14 ? [4, 4, 4, 2, 3, 0, 5][Math.floor(r * 7)] : [4, 2, 2, 3][Math.floor(r * 4)]; });
  for (let i = 9; i < all.length; i += K) { const b = all[i]; all[i] = make[b] + meta.buildings[b][1] * 0.996; }
  for (const p of meta.parts) {
    const ib = new THREE.InterleavedBuffer(all.subarray(p.offset * K, (p.offset + p.count) * K), K), g = new THREE.BufferGeometry(), at = (n, s, o) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, s, o));
    at('position', 3, 0); at('uv', 2, 3); at('face', 4, 5); at('seed', 1, 9); at('span', 2, 10);
    let tex = null; if (p.tex) { tex = await loader.loadAsync('/assets/large/city/' + p.tex); tex.flipY = false; tex.anisotropy = 4; own.push(tex); }
    const m = new THREE.Mesh(g, mat(U, VS, FRAG, {}, { uTex: { value: tex }, uHasTex: { value: tex ? 1 : 0 } })); m.frustumCulled = false; group.add(m);
  }
  return { group, meta, make, walls: meta.walls, textures: own };
}
