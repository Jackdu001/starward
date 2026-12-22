// PLATEAU buildings dressed for night: real shapes and roof lines, invented windows with rooms behind them, shop fronts and roof plant.
import * as THREE from 'three';
import { mat, hash } from './city-common.js';

const FRAG = /* glsl */`
uniform sampler2D uTex, uAtlas; uniform float uHasTex;
varying vec2 vUv; varying vec4 vFace; varying float vSeed;
vec3 lampCol(float h){ return h<.46 ? vec3(1.,.68,.38) : h<.72 ? vec3(1.,.86,.66) : h<.93 ? vec3(.80,.92,1.) : vec3(.72,1.,.86); }
// A room behind the glass, found by following the eye ray into a box.
vec3 room(vec2 p, vec2 size, vec3 d, float depth, float id, vec3 lc, float shop){
  d.z = max(d.z, .05); float tx = ((d.x>0.?size.x:0.) - p.x)/(abs(d.x)<1e-4?1e-4:d.x), ty = ((d.y>0.?size.y:0.) - p.y)/(abs(d.y)<1e-4?1e-4:d.y), tz = depth/d.z;
  float t = min(min(tx,ty),tz); vec3 q = vec3(p + d.xy*t, d.z*t); vec3 c;
  if (t==tz) { c = vec3(.42)*(.65+.35*q.y/size.y);
    if (shop>.5) { float row = floor(q.y/.6); float col = floor(q.x/.55 + h11(row+id)*3.); vec3 g = h23(vec2(row+id*7., col)); vec3 tone = h23(vec2(id*3.1, 5.));
      vec3 goods = mix(vec3(.30,.24,.18) + .35*tone, g, .28) * (.55+.7*h21(floor(vec2(q.x*7., q.y*5.))+id));
      float shelf = step(q.y, 2.2)*step(.3, q.x/size.x + h11(id)*.4); c = mix(c, goods, shelf*step(.18, fract(q.y/.6))); c *= 1.-.55*shelf*step(fract(q.y/.6), .18);
      float person = step(length(vec2((q.x - size.x*h11(id+2.))*2.4, q.y-.95)), .95)*step(.6, h11(id+4.)); c = mix(c, vec3(.05,.04,.04), person); }
    else { float kind = h11(id*17.3+.5);                                      // an office, a room with shelves, or a plain wall and a door
      float f = step(q.y, size.y*(.22+.14*step(.5, fract(q.x*.55+kind*3.)))); c = mix(c, vec3(.11,.09,.08), f);
      if (kind < .3) c *= 1. - .45*step(abs(q.x-size.x*(.25+.5*h11(id+7.))), .45)*step(q.y, 2.1);
      else if (kind < .55) c = mix(c, vec3(.17,.13,.10), step(abs(q.x-size.x*.5), size.x*.3)*step(q.y, 1.9)*(.6+.4*step(.22, fract(q.y/.46)))); } }
  else if (t==ty && d.y>0.) { vec2 pn = abs(fract(vec2(q.x, q.z)/vec2(1.5,1.6))-.5); c = vec3(.55) + 1.7*smoothstep(.34,.26,pn.x)*smoothstep(.14,.08,pn.y); }
  else if (t==ty) c = vec3(.16,.13,.10) + .08*h21(floor(q.xz*1.7)+id);
  else { c = vec3(.34); if (shop>.5) c = mix(c, vec3(.18,.13,.09) + h23(floor(q.zy*vec2(1.6,1.6))+id)*.18, step(q.y,2.)); }
  c *= mix(1.15, .55, clamp(q.z/depth,0.,1.));
  return c*lc;
}
float box(vec2 p, vec2 a, vec2 b, vec2 fw){ vec2 s = smoothstep(a-fw, a+fw, p) - smoothstep(b-fw, b+fw, p); return clamp(s.x,0.,1.)*clamp(s.y,0.,1.); }
void main(){
  vec3 n = cross(dFdx(vP), dFdy(vP)); n = dot(n,n) > 1e-14 ? normalize(n) : vec3(0.,1.,0.); vec3 V = vP - uCam; if (dot(n, V) > 0.) n = -n; V = normalize(V);
  float lum = uHasTex>.5 ? texture2D(uTex, vUv).r : .25;
  float s = floor(vSeed*4096.+.5)/4096.;                // interpolation noise in the seed would turn every hash into static
  float s2 = h11(s*71.3), s3 = h11(s*13.7+.3);
  vec3 c, refl = reflect(V, n);
  float fres = .04 + .96*pow(1. - clamp(dot(-V,n),0.,1.), 5.);
  float H = vFace.z;
  if (abs(n.y) > .35) {                       // roofs: membrane, grime, plant
    vec3 alb = vec3(.085,.088,.092)*(.6+1.1*lum)*(.7+.6*s2);
    float tile = fbm(vP.xz*.35+s*40.); alb *= .7+.6*tile;
    c = alb*(skyAmb(n)*2.2 + streetLight(vP, n)*.25 + vec3(.012,.014,.022) + vec3(.035,.022,.016)*smoothstep(.45,.75,fbm(vP.xz*.11+s*9.)));   // spill from neighbouring signs on some roofs
    c += refl.y>0. ? envAt(refl, 6.)*fres*.12*smoothstep(.45,.7,tile) : vec3(0.);
  } else {
    float W = vFace.y, u = vFace.x, y = vP.y; if (W < .1) W = 8.;
    vec3 t = normalize(vec3(n.z, 0., -n.x)); vec3 rd = vec3(dot(V,t), V.y, -dot(V,n));
    float style = floor(s*5.999);
    // wall material
    vec3 base = style==0. ? vec3(.16,.15,.14) : style==1. ? vec3(.035,.045,.055) : style==2. ? vec3(.27,.21,.16) : style==3. ? vec3(.34,.33,.31) : style==4. ? vec3(.11,.075,.06) : vec3(.20,.21,.23);
    vec3 alb = base*(.55+1.0*lum);
    float grime = fbm(vec2(u*.6+s*20., y*.09)); alb *= .72+.55*grime;
    float fwu = fwidth(u)+1e-4, fwy = fwidth(y)+1e-4;
    vec2 tile = vec2(u,y)/vec2(.9,.45); alb *= 1. - .25*(step(.93,fract(tile.y))+step(.95,fract(tile.x)))*clamp(1.-fwu*3.,0.,1.)*step(1.5,style);
    vec3 L = streetLight(vP, n);
    vec3 amb = skyAmb(n)*1.5 + vec3(.010,.009,.011);
    c = alb*(amb + L*.75);
    // warm bounce off the wet street and signs, fading up the wall, so no tower front goes to solid black
    c += (base*.6+.06) * vec3(.050,.032,.028) * (exp(-y/34.)*.9 + .12) * (.45+.75*abs(n.x*.6+n.z*.8));
    float G = 4.6;
    if (y > G && y < H - .9 && W > 2.2) {
      float fh = style==0.?3.7 : style==1.?3.5 : style==5.?3.9 : 3.15+.5*s2;
      float want = style==0.?1.6 : style==1.?1.5 : style==2.?2.6 : style==3.?3.1 : style==4.?2.2 : 3.8+2.*s3;
      float m = style==1.? .08 : .35; float nb = max(1., floor((W-2.*m)/want + .5)), cw = (W-2.*m)/nb;
      float bx = (u-m)/cw, fy = (y-G)/fh; float i = floor(bx), j = floor(fy);
      vec2 cell = vec2(fract(bx)*cw, fract(fy)*fh);
      vec2 a = style==0.?vec2(.05,.95) : style==1.?vec2(.04,.25) : style==2.?vec2(cw*.22,.95) : style==3.?vec2(cw*.14,1.05) : style==4.?vec2(cw*.2,.75) : vec2(.18,.55);
      vec2 b = style==0.?vec2(cw-.05,2.75) : style==1.?vec2(cw-.04,fh-.08) : style==2.?vec2(cw*.78,2.45) : style==3.?vec2(cw*.86,2.4) : style==4.?vec2(cw*.8,2.5) : vec2(cw-.18,fh-.35);
      float inside = step(0., bx)*step(bx, nb)*step(y, H-1.1) ;
      float win = box(cell, a, b, vec2(fwu,fwy)*.7) * inside;
      // which rooms are lit: offices by whole floors, homes one by one
      float group = style<1.5 ? floor(i/(2.+floor(s3*4.))) : style==5. ? i : i*1.;
      vec2 key = vec2(group + s*311., j + s*127.);
      float p = style==0.?.34 : style==1.?.22 : style==2.?.27 : style==3.?.30 : style==4.?.36 : .78;
      p *= .55 + .9*h11(j*7.31+s*97.);
      if (length(vP.xz - vec2(38., -15.)) < 11. && (j == 6. || j == 9. || j == 10.)) p = .8;   // a few busy floors in the block on the right
      if (h11(j*3.77+s*53.) > .91) p = .86;                        // now and then a whole floor is still at work
      float on = step(h21(key), p);
      vec3 lc = lampCol(h21(key+3.1));
      if (style==5.) lc = h21(key+9.)<.5? vec3(.95,.97,1.) : lampCol(h21(key+3.1));
      float power = (.10 + 1.1*pow(h21(key+5.7), 2.2)) * (style==5.?1.25:1.);
      // far away the grid averages out instead of crawling
      float far = smoothstep(.25, .8, max(fwu/cw, fwy/fh)*1.6);
      if (win > .001) {
        vec2 wp = cell - a, ws = b - a;
        vec3 glass = vec3(.006,.008,.012);
        if (on > .5) {
          vec3 r = room(wp + vec2(.3,.1), ws + vec2(.6,.4), rd, style==5.?7.:4.+2.*h21(key+1.), h21(vec2(i,j)+s), lc, style==5.?1.:0.);
          glass = r * power * 1.25;
          // small on screen: one even glow rather than a crawling pattern
          glass = mix(glass, lc*power*.5, smoothstep(.05, .2, max(fwu,fwy)));
          float blind = h21(vec2(i,j)*3.1+s);
          if (blind < .45) { float cover = step(ws.y*(1.-(.25+blind*1.6)), wp.y); glass = mix(glass, lc*power*.42*(.8+.2*step(.5,fract(wp.y*11.))), cover); }
          else if (blind > .82 && style>1.) glass = mix(glass, lc*power*vec3(.6,.45,.3)*(.7+.3*sin(wp.x*19.)), step(wp.x, ws.x*.45));
        }
        glass += envAt(refl, 2.5) * (fres*1.1+.05) * (style==1.?1.1:.55);
        float frame = style==1.?0. : 1.-box(wp, vec2(.06), ws-.06, vec2(fwu,fwy));
        frame = max(frame, (1.-smoothstep(.025,.025+fwu, abs(wp.x-ws.x*.5)))*step(1.5,style)*step(style,4.5));
        glass = mix(glass, alb*(amb+L*.5)*.6, frame*(1.-far));
        c = mix(c, glass, win*(1.-far));
      }
      if (far > 0.) { float cover = (b.x-a.x)*(b.y-a.y)/(cw*fh); c = mix(c, c*(1.-cover*.6*inside) + lampCol(s3)*p*cover*.42*inside, far); }
      // pilasters between the bays: one lit edge, one in shadow
      float fin = style==1.? .05 : .11, fx = fract(bx)*cw, res = 1. - smoothstep(.04,.14,fwu);
      c *= 1. + inside*res*(1.-win)*(.9*(1.-smoothstep(fin*.5, fin*.5+fwu, fx)) - .4*(1.-smoothstep(fin*.5, fin*.5+fwu, cw-fx)));
      // floor slabs, sills and a fin or two
      float sill = (1.-smoothstep(.0,.14+fwy, abs(cell.y - a.y + .08))) * inside * step(1.5,style);
      c += sill*alb*(amb*1.2+L*.25)*.8;
      if (style==0. || style==1.) c *= 1.-.45*(1.-smoothstep(.05,.05+fwy, cell.y));
      if (style==1.) c += vec3(.10,.16,.26)*.02*(1.-win);
    }
    // parapet, with a thin edge line catching light
    c += alb*vec3(.10,.11,.15)*smoothstep(H-.35-fwy, H-.2, y);
    if (y > H-1.4 && h11(s*5.5) > .9) c += lampCol(s2)*.16*smoothstep(H-1.1-fwy, H-1.0, y)*smoothstep(H-.6+fwy,H-.7,y);
    // ground floor: shop fronts where the wall faces open ground
    if (y <= G && vFace.w > .5) {
      float segW = 4.2 + 3.*s2; float k = floor(u/segW); vec2 key = vec2(k+s*91., floor(s*517.));
      float x = u - k*segW; vec3 h = h23(key);
      vec3 lc = h.x<.45 ? vec3(1.,.74,.46) : h.x<.8 ? vec3(.97,.98,1.) : vec3(1.,.9,.75);
      float glassW = box(vec2(x,y), vec2(.22,.12), vec2(segW-.22, 3.05), vec2(fwu,fwy));
      if (h.y > .12) {
        vec3 r = room(vec2(x,y), vec2(segW,3.2), rd, 5., h.z*17.+k, lc, 1.);
        float frame = max(1.-smoothstep(.03,.03+fwu, abs(fract(x/1.35+.5)-.5)*1.35), 1.-smoothstep(.03,.03+fwy, abs(y-2.35)));
        r = mix(r*(1.25+1.6*h.z*h.z), vec3(.02), frame*clamp(1.-fwu*4.,0.,1.));
        c = mix(c, r + envAt(refl,3.)*fres*.6, glassW);
      } else c = mix(c, vec3(.035,.037,.04)*(amb*3.+L)*(.7+.3*step(.5,fract(y*9.))), glassW);   // shutter down
      // sign band above the door
      float band = box(vec2(x,y), vec2(.1,3.22), vec2(segW-.1, 4.25), vec2(fwu,fwy));
      if (band > 0.) { float idx = floor(h.z*15.99); vec2 auv = vec2((x-.1)/(segW-.2), (y-3.22)/1.03);
        vec2 cellUv = vec2((mod(idx,2.) + auv.x)*.5, 1. - (.5 + (floor(idx/2.) + 1. - auv.y)/16.));
        c = mix(c, textureGrad(uAtlas, cellUv, dFdx(vec2(u/segW*.5, -y/16.5)), dFdy(vec2(u/segW*.5, -y/16.5))).rgb * (.75+1.1*h.x), band); }
    }
  }
  gl_FragColor = vec4(haze(c, vP), 1.);
}`;
const VS = 'attribute vec4 face; attribute float seed; varying vec3 vP; varying vec2 vUv; varying vec4 vFace; varying float vSeed; void main(){ vP = position; vUv = uv; vFace = face; vSeed = seed; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';

export async function buildings(engine, U, atlas) {
  const [meta, buf] = await Promise.all([fetch('/assets/large/city/plateau.json').then(r => r.json()), fetch('/assets/large/city/plateau.bin').then(r => r.arrayBuffer())]);
  const K = meta.stride, all = new Float32Array(buf); for (let i = 9; i < all.length; i += K) all[i] = meta.buildings[all[i]][1];
  const group = new THREE.Group(), loader = new THREE.TextureLoader(), own = [];
  for (const p of meta.parts) {
    const ib = new THREE.InterleavedBuffer(all.subarray(p.offset * K, (p.offset + p.count) * K), K), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(ib, 2, 3)); g.setAttribute('face', new THREE.InterleavedBufferAttribute(ib, 4, 5)); g.setAttribute('seed', new THREE.InterleavedBufferAttribute(ib, 1, 9));
    let tex = null; if (p.tex) { tex = await loader.loadAsync('/assets/large/city/' + p.tex); tex.flipY = false; tex.anisotropy = 4; own.push(tex); }
    const m = new THREE.Mesh(g, mat(U, VS, FRAG, {}, { uTex: { value: tex }, uAtlas: { value: atlas }, uHasTex: { value: tex ? 1 : 0 } })); m.frustumCulled = false; group.add(m);
  }
  // Roof plant: air handlers, water tanks, stair heads; red lamps on the tall ones.
  const unit = new THREE.BoxGeometry(1, 1, 1); unit.translate(0, 0.5, 0);
  const R = meta.roofs, n = R.length / 5, boxes = new THREE.InstancedMesh(unit, mat(U, `varying vec3 vP; void main(){ vec4 w = instanceMatrix*vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix*modelViewMatrix*w; }`, /* glsl */`
    void main(){ vec3 n = cross(dFdx(vP), dFdy(vP)); n = dot(n,n) > 1e-14 ? normalize(n) : vec3(0.,1.,0.); if (dot(n, vP-uCam) > 0.) n = -n;
      vec3 alb = vec3(.13,.135,.14)*(.5+h21(floor(vP.xz*.4)));
      float slat = step(.55, fract(vP.y*7.))*step(abs(n.y),.5); alb *= 1.-.5*slat*clamp(1.-fwidth(vP.y)*9.,0.,1.);
      vec3 c = alb*(skyAmb(n)*2.4 + streetLight(vP,n)*.25 + vec3(.01,.012,.02)*(1.+n.y) + vec3(.02,.016,.014)*max(n.x,0.));
      gl_FragColor = vec4(haze(c, vP), 1.); }`), n);
  const d = new THREE.Object3D(), lamps = [];
  for (let i = 0; i < n; i++) { const [x, y, z, b] = R.slice(i * 5, i * 5 + 4), tall = meta.buildings[b][0] > 55, h = hash(i), h2 = hash(i + 0.37);
    d.position.set(x, y - 0.05, z); d.rotation.set(0, Math.round(h * 3) * 0.13 + 0.45, 0); d.scale.set(0.8 + h2 * 1.8, h < 0.05 ? 3 : 0.4 + hash(i + 0.7) * 1.1, 0.7 + hash(i + 0.9) * 1.2); d.updateMatrix(); boxes.setMatrixAt(i, d.matrix);
    if (tall && h < 0.035) lamps.push([x, y + 3.2, z]); }
  boxes.frustumCulled = false; group.add(boxes);
  return { group, walls: meta.walls, lamps, textures: own };
}
