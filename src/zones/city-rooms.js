// Rooms behind glass, found by following the eye ray into a box: ceiling lights, floor, back wall, and furniture and people
// standing at two depths, so the inside shifts against the window frame as the camera moves.
export const ROOM = /* glsl */`
float figure(vec2 q, float h){ q /= h; float head = length((q-vec2(0.,.925))*vec2(1.,.82)) - .06; float body = length(max(abs(q-vec2(0.,.56)) - vec2(.055+.03*step(q.y,.75),.22),0.)) - .045; float legs = max(abs(q.x)-.075, q.y-.45); return min(head, min(body,legs))*h; }
vec3 muted(float h, float sat){ vec3 k = .5+.5*cos(6.2832*(h+vec3(0.,.33,.67))); return mix(vec3(dot(k,vec3(.30,.55,.15))), k, sat); }
// Things for sale are mostly white, black, card brown and grey; now and then something coloured.
vec3 ware(float h, float hue){ return h < .24 ? vec3(.035,.036,.042) : h < .46 ? vec3(.36,.25,.15)*(.6+h) : h < .66 ? vec3(.62,.60,.56) : h < .88 ? vec3(.20,.20,.21) : muted(hue + h, .55)*.42; }
// Stock on a wall of a shop. Every bay holds one sort of thing: clothes on a rail, boxes, bottles, a lit picture, or bare wall.
vec3 stock(vec2 q, float id, float px, vec3 wall){
  float bay = floor(q.x/1.25), r = h21(vec2(bay, id*1.7)), hue = fract(id*.37 + r*.35), sat = h21(vec2(bay*3.,id)) > .74 ? .55 : .16, fine = smoothstep(.10,.03,px); vec2 b = vec2(fract(q.x/1.25)*1.25, q.y); vec3 c = wall;
  if (b.x < .05) return wall*.45;
  if (r < .34) { if (q.y > .45 && q.y < 1.95 && fract(q.y/.98) > .10) { float k = floor(q.x/.085), h = h21(vec2(k, id+floor(q.y/.98))); vec3 cloth = h < .55 ? vec3(.05+.10*h) : h < .85 ? vec3(.42,.38,.33)*(.6+.6*h) : muted(hue, sat)*.45; c = mix(mix(vec3(.18,.165,.155), muted(hue,sat)*.25, .4), cloth, fine); c *= .75+.35*fract(q.x/.085)*fine; } }
  else if (r < .66) { float row = floor(q.y/.38), y = fract(q.y/.38); if (q.y < 2.25) { if (y < .10) return wall*1.25; float wd = .10 + .16*h11(row+id*3.+bay), k = floor(b.x/wd), h = h21(vec2(k+bay*9., row+id*5.)); float tall = .45 + .5*h11(k*1.9+row*3.+id); vec3 g = mix(ware(h, hue), muted(hue + (h-.5)*.16, .45)*(.12+.45*h), step(.3,sat)); vec3 far = mix(vec3(.26,.24,.215), muted(hue,.4)*.24, step(.3,sat)); c = mix(far, y < .10+.9*tall*.92 ? g*(.8+.3*step(.2,fract(b.x/wd))) : wall*.35, fine); } }
  else if (r < .80) { float in_ = step(.12,b.x)*step(b.x,1.15)*step(.7,q.y)*step(q.y,2.3); vec3 pic = mix(muted(hue,.45)*.9, muted(hue+.12,.35)*.30, smoothstep(.7,2.3,q.y)); pic += .5*smoothstep(.38,.30,length(vec2(b.x-.62,(q.y-1.35)*.8)))*muted(hue+.05,.25); c = mix(c, pic*1.3, in_); }
  return c;
}
float rect(vec2 q, vec2 c, vec2 b){ vec2 d = abs(q-c)-b; return max(d.x,d.y); }
// kind: 0 office, 1 restaurant or bar, 2 shop, 3 room at home. px: metres per pixel on the glass.
// The street hall of the glass landmark: slatted timber, lit niches, long tables, rows of small spots, people.
vec3 hall(vec2 p, vec2 size, vec3 d, float id, vec3 lc, float px){
  float depth = 9.; d.z = max(d.z, .03); float ty = ((d.y>0.?size.y:0.) - p.y)/(abs(d.y)<1e-4?1e-4:d.y), tz = depth/d.z, t = min(ty, tz); vec3 q = vec3(p + d.xy*t, d.z*t); vec3 c; float aa = px*1.2+.004; q.x += id*17.3;
  if (t == tz) { float slat = fract(q.x/.16); c = vec3(.21,.115,.06)*(.75+.5*mix(.5, step(.18,slat), smoothstep(.09,.03,px))); vec2 g = vec2(1.7,1.25), n = floor(q.xy/g), f = fract(q.xy/g)*g; float h = h21(n + id); float nb = rect(f, g*.5, vec2(.62,.42));
      if (h > .30 && n.y < 3.) { vec3 glow = mix(vec3(.95,.62,.30), vec3(.80,.78,.72), step(.72,h))*(.8+1.5*smoothstep(.1,.95,f.y)); float o = floor(f.x/.21), k = h21(vec2(o + n.x*7., n.y + id)); float item = step(f.y, .30+.55*k)*step(.15, fract(f.x/.21))*step(.25,k); glow = mix(glow, ware(k, h)*.6, item*smoothstep(.12,.04,px)*.85); c = mix(c, glow, smoothstep(aa,-aa,nb)); } }
  else if (d.y > 0.) { c = vec3(.045,.043,.042); vec2 e = abs(fract(q.xz/vec2(1.35,1.5))-.5)*vec2(1.35,1.5); c += vec3(9.,8.,6.4)*(1.-smoothstep(.055,.075+aa,length(e))); float tr = abs(fract(q.z/3.)-.5)*3.; c += vec3(2.4,2.2,1.9)*(1.-smoothstep(.03,.04+aa,tr)); }
  else { float pool = smoothstep(.62,.05,length(fract(q.xz/vec2(2.7,3.))-.5)); vec2 pl = vec2(q.x/.24, q.z/2.4 + h11(floor(q.x/.24))*3.); c = vec3(.30,.165,.075)*(.75 + .5*h21(floor(pl)))*(.42 + 1.15*pool); float rug = rect(fract(q.xz/vec2(6.3,4.6))*vec2(6.3,4.6), vec2(3.1,2.2), vec2(1.5,1.)); c = mix(c, vec3(.055,.06,.075)*(.6+.8*pool), smoothstep(aa,-aa,rug)*step(.4,h21(floor(q.xz/vec2(6.3,4.6))+id))); }
  for (int L=2; L>=0; L--) { float zf = 1.1 + 2.3*float(L) + .6*h11(id+float(L)); if (zf > t*d.z) continue; vec2 f = p + d.xy*(zf/d.z); f.x += id*17.3 + float(L)*3.1; float w = 1.9, s = floor(f.x/w), x = (fract(f.x/w)-.5)*w; vec3 h = h23(vec2(s + float(L)*13., id*3.)); float near = 1.-.2*float(L);
    float tab = rect(vec2(x,f.y), vec2(0.,.45), vec2(.80,.45)); if (h.x > .45) { c = mix(c, vec3(.10,.085,.075)*near, smoothstep(aa,-aa,tab)); c = mix(c, vec3(.62,.56,.48)*near, smoothstep(aa,-aa,rect(vec2(x,f.y), vec2(0.,.91), vec2(.80,.03)))); float k = floor(x/.17), o = h21(vec2(k, s+id)); c = mix(c, ware(o, h.y)*near, step(.94,f.y)*step(f.y,.96+.30*o)*step(abs(x),.76)*step(.2,fract(x/.17))*smoothstep(.12,.05,px)); }
    vec2 b = vec2(x - (h.z-.5)*1.1, f.y); float fig = figure(b, 1.60+.16*h.y); if (h.y > .34) { vec3 cloth = mix(vec3(.02,.02,.026), vec3(.17,.15,.13), step(.72,h.z)); cloth = mix(cloth, vec3(.025,.018,.014), step(1.42, b.y)); c = mix(c, cloth*near, smoothstep(aa,-aa,fig)); }
    if (L == 1 && h.x < .35) { float lamp = length(vec2(x*1., (f.y-3.55)*1.4))-.30; c = mix(c, vec3(3.4,2.5,1.5), smoothstep(aa,-aa,lamp)); c += vec3(.35,.22,.11)*exp(-max(lamp,0.)*2.6); } }
  return c*lc;
}
vec3 room0(vec2 p, vec2 size, vec3 d, float depth, float id, float kind, vec3 lc, float px){
  d.z = max(d.z, .03); float tx = ((d.x>0.?size.x:0.) - p.x)/(abs(d.x)<1e-4?1e-4:d.x), ty = ((d.y>0.?size.y:0.) - p.y)/(abs(d.y)<1e-4?1e-4:d.y), tz = depth/d.z;
  float t = min(min(tx,ty),tz); vec3 q = vec3(p + d.xy*t, d.z*t); vec3 c; vec3 tone = h23(vec2(id*3.17, 1.7)); float aa = px*1.2 + .004;
  float fall = mix(1.1, .62, clamp(q.z/depth,0.,1.));
  if (t==tz) {                                                    // back wall
    c = (kind<.5 ? vec3(.52,.53,.54) : kind<1.5 ? mix(vec3(.42,.22,.12), vec3(.30,.09,.06), step(.6,tone.x)) : kind<2.5 ? mix(vec3(.33,.32,.305), vec3(.26,.20,.15), step(.5,tone.y)) : mix(vec3(.55,.50,.42), vec3(.42,.45,.5), tone.y))*(.55+.45*q.y/size.y);
    float bay = floor(q.x/1.1), r = h21(vec2(bay, id));
    if (kind<.5) { float zone = floor(q.x/3.3 + tone.x), zr = h21(vec2(zone, id+5.)), hy = q.y/size.y, sc = abs(fract(q.x/3.3 + tone.x)-.5)*2.;      // glass offices, tall cupboards, doors and a wash of light from the ceiling lamps
      c = mix(c, zr<.28 ? vec3(.10,.115,.14) : zr<.5 ? mix(vec3(.30,.21,.13), vec3(.20,.17,.15), tone.z) : zr<.62 ? tone*vec3(.34,.36,.42)+.05 : c, step(q.y, size.y-.55));
      if (zr<.28) c += vec3(.24,.25,.25)*step(.94, fract(q.x/1.1)) + vec3(.55,.56,.55)*step(abs(q.y-2.15),.05)*step(.35,h11(zone+id)); else if (zr<.5) c *= .72 + .28*step(.05, fract(q.x/.55));
      c *= mix(.42, 1.35, hy*hy)*(1.15 - .40*sc*sc);
      c = mix(c, vec3(.20,.21,.23), step(q.y, 1.15)*step(.35,r)); c = mix(c, vec3(.75,.78,.8)*.9, step(.82,r)*step(1.2,q.y)*step(q.y,2.1)*step(.12,fract(q.x/1.1))); }
    else if (kind<1.5) { c *= .7+.6*step(.5,fract(q.x*2.3)); c += vec3(1.6,.85,.35)*smoothstep(.55,.0,length(vec2(fract(q.x/1.9)-.5, (q.y-2.1)*.7)))*.5; float bottle = step(abs(q.y-1.55),.32)*step(.45,r); c = mix(c, mix(vec3(.10,.05,.02), vec3(.55,.30,.10), h21(vec2(floor(q.x*9.), floor(q.y*3.)+id)))*.9, bottle*step(.3,fract(q.x*9.))*smoothstep(.10,.03,px)); }
    else if (kind<2.5) c = stock(q.xy, id, px, c)*(.55+.75*smoothstep(1.2,.1,abs(fract(q.x/2.4)-.5)*2.4)*smoothstep(3.4,1.2,q.y));
    else { c = mix(c, c*.45, step(q.y,.9)*step(.4,r)); c = mix(c, tone*.5+.2, step(.86,r)*step(1.1,q.y)*step(q.y,1.8)); }
  } else if (t==ty && d.y>0.) {                                   // ceiling and its lights
    c = vec3(.50); vec2 g = kind<.5 ? vec2(3.1,2.3) : kind<1.5 ? vec2(1.5,1.6) : kind<2.5 ? vec2(2.4,1.5) : vec2(size.x,depth); vec2 e = abs(fract(q.xz/g + vec2(0.,.12))-.5)*g;
    float l = kind<.5 ? (1.-smoothstep(1.15-aa,1.15+aa,e.x))*(1.-smoothstep(.14,.14+aa*2.,e.y)) : kind<1.5 ? 1.-smoothstep(.07,.10+aa,length(e)) : kind<2.5 ? 1.-smoothstep(.09,.09+aa*2.,e.y) : 1.-smoothstep(.28,.34,length(e)); c += l*(kind<1.5&&kind>.5 ? 7. : 5.5);
    if (kind<.5) c *= 1. - .15*step(.93,fract(q.x/.6));
  } else if (t==ty) { c = kind<.5 ? vec3(.13,.14,.16) : kind<1.5 ? vec3(.17,.10,.06) : kind<2.5 ? (tone.z<.35 ? vec3(.30,.18,.095) : tone.z<.7 ? vec3(.17,.17,.175) : vec3(.36,.345,.32)) : vec3(.26,.18,.11); float sh = fbm(q.xz*1.3+id*9.); c *= .75+.5*sh; c += (kind>1.5?.22:.08)*smoothstep(.5,.0,abs(fract(q.z/2.3)-.5)); }
  else { c = vec3(.40,.39,.37)*(kind<1.5&&kind>.5 ? vec3(.8,.5,.35) : vec3(1.)); if (kind>1.5&&kind<2.5) c = stock(q.zy + vec2(40.,0.), id+3., px*1.6, c*.9)*.85; }
  c *= fall;
  if (kind<.5) for (int L=0; L<3; L++) { float zf = 1.0 + 2.0*float(L); if (zf > depth-.3 || t*d.z < zf) continue; vec2 f = p + d.xy*(zf/d.z); float e = abs(f.y-(size.y-.20))-.035, run = step(.16, fract(f.x/2.6 + tone.y)); c += vec3(3.4)*smoothstep(aa,-aa,e)*run*(.035/(.035+aa*.6)) + .10*exp(-max(e,0.)*5.)*run; }      // rows of tube lamps seen edge-on
  for (int L=1; L>=0; L--) { float zf = .7 + 1.1*h11(id+float(L)*7.) + 2.6*float(L); if (zf > depth-.4 || t*d.z < zf) continue;
    vec2 f = p + d.xy*(zf/d.z); float w = kind<.5 ? 1.7 : kind<1.5 ? 1.15 : 2.1, s = floor(f.x/w + h11(id*5.+float(L))), x = fract(f.x/w + h11(id*5.+float(L)))*w - w*.5; vec3 h = h23(vec2(s+id*13., float(L)+3.)); float near = 1. - .3*float(L);
    vec3 cloth = mix(vec3(.018,.018,.024), vec3(.16,.145,.13), h.z*h.z*h.z)*near;
    if (kind<.5) { float desk = rect(vec2(x,f.y), vec2(0.,.37), vec2(w*.47,.36)); c = mix(c, vec3(.16,.155,.15)*near, smoothstep(aa,-aa,desk)); float mon = rect(vec2(x,f.y), vec2(-.25,1.0), vec2(.27,.17)); c = mix(c, vec3(.55,.75,1.)*(.35+.9*h.x), smoothstep(aa,-aa,mon)*step(.3,h.y)); if (h.x>.55) c = mix(c, cloth, smoothstep(aa,-aa, h.z>.75 ? figure(vec2(x-.35,f.y),1.68) : figure(vec2(x-.35,f.y+.35),1.68))); }
    else if (kind<1.5) { c = mix(c, vec3(.10,.05,.03), smoothstep(aa,-aa,rect(vec2(x,f.y),vec2(0.,.36),vec2(w*.36,.36)))); if (h.x>.28) c = mix(c, cloth, smoothstep(aa,-aa,figure(vec2(x-.3,f.y+.40),1.66))*(1.-.0)); if (h.y>.4) c = mix(c, cloth*1.4, smoothstep(aa,-aa,figure(vec2(x+.3,f.y+.42),1.62))); float lamp = length(vec2(x, f.y-(size.y-.85)))-.13; c += vec3(5.,3.1,1.4)*smoothstep(aa,-aa,lamp) + vec3(.5,.25,.08)*exp(-max(lamp,0.)*5.); }
    else if (kind<2.5) { float shelf = rect(vec2(x,f.y),vec2(0.,.62),vec2(w*.36,.62)); float gh_ = h21(vec2(floor(x*5.)+s*3., floor(f.y*3.2)+id)); vec3 g = mix(vec3(.23,.21,.19), ware(gh_, h.z), smoothstep(.10,.03,px))*(.6+.6*h.z); c = mix(c, g*(.95-.25*float(L))*(.35+.65*step(.2,fract(f.y*3.2))), smoothstep(aa,-aa,shelf)*step(.35,h.y)); if (h.x>.62) c = mix(c, cloth, smoothstep(aa,-aa,figure(vec2(x-.6,f.y),1.62+.14*h.z))); }
    else { float cur = step(.7,h.x)*step(abs(x),w*.42)*step(f.y,.85); c = mix(c, vec3(.10,.08,.07), cur); if (h.y>.9) c = mix(c, cloth, smoothstep(aa,-aa,figure(vec2(x,f.y),1.65))); } }
  return c*lc;
}
vec3 room(vec2 p, vec2 size, vec3 d, float depth, float id, float kind, vec3 lc, float px){ vec3 c = vec3(0.); if (kind > 3.5) c = hall(p, size, d, id, lc, px); else c = room0(p, size, d, depth, id, kind, lc, px); return c; }`;
