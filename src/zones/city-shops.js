// The street floor: a row of shops along every wall that faces the pavement. Bright rooms behind glass, a lit board over each
// door, awnings, shutters on the closed ones. Their light spills over the wet pavement and the people going by.
import * as THREE from 'three';
import { rng } from '../core/math.js';
import { mat } from './city-common.js';
import { ROOM } from './city-rooms.js';
import { Quads, huv } from './city-signs.js';

// kind of room, colour of its light, strength, share, which sign words suit it (null = any)
const SHOPS = [{ k: 2, c: [0.94, 0.98, 1.0], g: 3.4, n: 3 }, { k: 2, c: [1.0, 0.94, 0.84], g: 3.0, n: 4 }, { k: 1, c: [1.0, 0.66, 0.36], g: 2.3, n: 5 }, { k: 1, c: [1.0, 0.8, 0.56], g: 2.4, n: 3 }, { k: 2, c: [1.0, 0.8, 0.86], g: 3.0, n: 1 }, { k: 0, c: [0.86, 0.94, 1.0], g: 2.4, n: 1 }, { k: 2, c: [0.7, 0.9, 1.0], g: 3.4, n: 1 }];
const BAG = SHOPS.flatMap(s => Array(s.n).fill(s));

export function shops(U, walls, S, word) {
  const R = rng(311), q = new Quads(), extra = [], lights = [], info = [], boxes = [], avg = S.atlas.avg.h;
  for (const w of walls) {
    const d = Math.hypot(w.x, w.z); if (!w.shop || w.y0 > 1.5 || w.w < 2.4 || d > 330 || w.y1 < 4) continue;
    const t = [w.nz, 0, -w.nx], n = [w.nx, 0, w.nz], count = Math.max(1, Math.round((w.w - 0.4) / (3.8 + R() * 2.6))), sw = (w.w - 0.4) / count, big = w.b === 543;
    for (let i = 0; i < count; i++) {
      const s = -w.w / 2 + 0.2 + sw * (i + 0.5), x = w.x + t[0] * s, z = w.z + t[2] * s, closed = !big && R() < 0.1, sh = big ? { k: 4, c: [1.0, 0.94, 0.84], g: 3.4 } : BAG[Math.floor(R() * BAG.length)], h = big ? 5.4 : 2.9 + R() * 0.35, wd = sw - 0.34, g = sh.g * (0.62 + R() * 0.42), out = 0.12;
      q.add([x - t[0] * wd / 2 + n[0] * out, 0.12, z - t[2] * wd / 2 + n[2] * out], [t[0] * wd, 0, t[2] * wd], [0, h, 0], [0, 0, wd, h], sh.c.map(v => v * g), sh.k + (closed ? 10 : 0)); const id = i * 3.7 + Math.abs(w.x * 1.3 + w.z * 0.7) % 50; for (let k = 0; k < 6; k++) info.push(id, wd, h, 0);
      boxes.push({ p: [x, 0, z], y: h + 0.2, s: [sw - 0.05, 0.16, 0.34], n, c: [0.10, 0.10, 0.11] }, { p: [x + t[0] * sw / 2, 0, z + t[2] * sw / 2], y: h / 2, s: [0.26, h + 0.4, 0.22], n, c: [0.16, 0.15, 0.14] });
      if (closed) continue;
      const m = Math.max(1, Math.round(wd / 3)), area = wd * h / m / Math.PI; for (let k = 0; k < m; k++) { const u = ((k + 0.5) / m - 0.5) * wd; lights.push({ p: [x + t[0] * u + n[0] * 0.5, 1.7, z + t[2] * u + n[2] * 0.5], n, c: sh.c.map(v => v * g * 0.46 * area), r: 1.1 }); }
      if (!big && d < 260 && S.clear(x, h + 0.9, z, sw / 2)) { const j = word.h(x, h, z), bh = 0.75 + R() * 0.2; S.panel(w, s, h + 0.32, Math.min(wd, 6.4), bh, huv(j), 1.8 + R() * 1.6, avg[j], 0.26); }
      if (!big && R() < 0.28) extra.push({ p: [x, 0, z], y: h + 0.12, s: [wd, 0.07, 1.25], n, c: [[0.32, 0.05, 0.04], [0.05, 0.14, 0.09], [0.06, 0.09, 0.2], [0.4, 0.36, 0.28]][Math.floor(R() * 4)], tilt: 0.32, off: 0.62 });
    }
  }
  const mesh = q.mesh(mat(U, 'attribute vec3 tint; attribute float id; attribute vec4 info; varying vec3 vP, vT; varying vec2 vUv; varying float vId; varying vec4 vI; void main(){ vP = position; vUv = uv; vT = tint; vId = id; vI = info; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', /* glsl */`
    varying vec2 vUv; varying vec3 vT; varying float vId; varying vec4 vI;
    ${ROOM}
    void main(){ vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); vec3 V = normalize(vP-uCam); if (dot(n,V) > 0.) n = -n; vec3 t = normalize(vec3(n.z,0.,-n.x)); vec3 rd = vec3(dot(V,t), V.y, -dot(V,n)); vec2 p = vUv, sz = vI.yz; float px = max(fwidth(p.x),fwidth(p.y)), id = floor(vI.x*8.)/8.; vec3 L = light(vP,n), c;
      float close = 1.-smoothstep(.05,.2,px);
      if (vId > 9.) c = vec3(.17,.18,.19)*L*(.75+.25*mix(.5,step(.5,fract(p.y*8.)),close));
      else { vec3 r = room(p, vec2(sz.x, sz.y), rd, 6.5, id, vId, vT, px); r = mix(r, vT*(vId > 3.5 ? .34 : .36), smoothstep(.14,.5,px)); vec3 refl = reflect(V,n); float fr = .05+.95*pow(1.-clamp(dot(-V,n),0.,1.),5.);
        float bay = sz.x/max(1.,floor(sz.x/1.5+.5)); float bar = 1.-smoothstep(.03,.03+px,abs(fract(p.x/bay+.5)-.5)*bay); bar = max(bar, 1.-smoothstep(.035,.035+px,abs(p.y-2.35))); bar = max(bar, max(step(p.x,.07), step(sz.x-.07,p.x))); bar = max(bar, step(p.y,.10));
        c = r*(1.-fr) + mirror(vP,refl,.2)*fr; float st = h21(vec2(floor(p.x/bay), id)); vec2 q = vec2(fract(p.x/bay)*bay, p.y); if (st > .62 && vId < 3.5) { vec3 a = muted(st*3.+id, .45); vec3 pic = mix(a*.55, a*.16, smoothstep(.95,1.75,q.y)) + .30*step(abs(q.y-1.05),.05)*step(abs(q.x-bay*.5),bay*.2); c = mix(c, vT*pic, step(abs(q.x-bay*.5),bay*.30)*step(abs(q.y-1.35),.42)*.8); }      // a poster stuck on the glass
        c = mix(c, vec3(.06)*L, bar*close); if (vId > .5 && vId < 1.5 && fract(id*3.1) < .5) { float cloth = step(1.85,p.y)*step(p.y,2.32)*step(.04,fract(p.x/.6)); c = mix(c, mix(vec3(.35,.02,.02), vec3(.02,.05,.25), step(.25,fract(id*3.1)))*(L*.8+vT*.35), cloth*close); } }      // split curtain over the door
      gl_FragColor = vec4(c, 1.); }`)); mesh.geometry.setAttribute('info', new THREE.Float32BufferAttribute(info, 4));
  return { mesh, lights, boxes: [...boxes, ...extra] };
}
