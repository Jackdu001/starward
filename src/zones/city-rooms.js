// Rooms behind glass, found by following the eye ray into a box: ceiling lights, floor, back wall, and furniture and people
// standing at two depths, so the inside shifts against the window frame as the camera moves.
export const ROOM = /* glsl */`
float figure(vec2 q, float h){ q /= h; float head = length((q-vec2(0.,.925))*vec2(1.,.82)) - .06; float body = length(max(abs(q-vec2(0.,.56)) - vec2(.055+.03*step(q.y,.75),.22),0.)) - .045; float legs = max(abs(q.x)-.075, q.y-.45); return min(head, min(body,legs))*h; }
vec3 muted(float h, float sat){ vec3 k = .5+.5*cos(6.2832*(h+vec3(0.,.33,.67))); return mix(vec3(dot(k,vec3(.30,.55,.15))), k, sat); }
// Things for sale are mostly white, black, card brown and grey; now and then something coloured.
vec3 ware(float h, float hue){ return h < .24 ? vec3(.035,.036,.042) : h < .46 ? vec3(.36,.25,.15)*(.6+h) : h < .66 ? vec3(.62,.60,.56) : h < .88 ? vec3(.20,.20,.21) : muted(hue + h, .55)*.42; }
// Things in frames: a view, a printed notice, a face, blocks of colour, a dish.
vec3 picture(vec2 u, float h){
  float k = floor(h*5.), v = fract(h*5.); vec3 tint = muted(v, .5);
  if (k < 1.) { float hill = .34 + .16*sin(u.x*5.+v*9.) + .07*sin(u.x*13.+v*31.); return u.y > hill ? mix(vec3(.62,.58,.52), tint*.55+.16, u.y) : mix(vec3(.05,.075,.065), tint*.25, u.y*1.5); }
  if (k < 2.) { float row = floor(u.y*9.), t = step(.12,u.x)*step(u.x, .35+.55*h11(row+v*77.))*step(.45,fract(u.y*9.))*step(u.y,.66); vec3 c = mix(vec3(.60,.585,.55), vec3(.07), t); return u.y > .74 ? tint*.55 : c; }
  if (k < 3.) { vec2 q = (u-vec2(.5,.62))*vec2(1.,1.2); vec3 c = mix(tint*.42, tint*.75, u.y); c = mix(c, vec3(.045,.04,.045), step(length(q*vec2(.8,1.)-vec2(0.,-.55)),.36)); c = mix(c, vec3(.52,.36,.27), step(length(q),.17)); return mix(c, vec3(.03,.022,.02), step(length(q-vec2(0.,.05)),.185)*step(.03,q.y)); }
  if (k < 4.) { vec2 g = floor(u*vec2(3.,2.)+vec2(v*3.,0.)); float r = h21(g+v*41.); return mix(mix(vec3(.50,.47,.42), tint*.6, r), vec3(.06), step(.8,r)); }
  float d = length((u-vec2(.42+.2*v,.45))*vec2(1.,1.15)); vec3 c = mix(vec3(.05,.035,.03), vec3(.16,.09,.05), u.y); c = mix(c, vec3(.56,.54,.50), step(d,.34)); return mix(c, mix(vec3(.45,.13,.05), vec3(.50,.36,.10), vn(u*11.+v*20.)), step(d,.25));
}
// Stock on a wall of a shop. Every bay holds one sort of thing: clothes on a rail, boxes, bottles, a lit picture, or bare wall.
vec3 stock(vec2 q, float id, float px, vec3 wall){
  float bay = floor(q.x/1.25), r = h21(vec2(bay, id*1.7)), hue = fract(id*.37 + r*.35), sat = h21(vec2(bay*3.,id)) > .74 ? .55 : .16, fine = smoothstep(.10,.03,px); vec2 b = vec2(fract(q.x/1.25)*1.25, q.y); vec3 c = wall;
  if (b.x < .05) return wall*.45;
  if (r < .34) { if (q.y > .45 && q.y < 1.95 && fract(q.y/.98) > .10) { float k = floor(q.x/.085), h = h21(vec2(k, id+floor(q.y/.98))); vec3 cloth = h < .55 ? vec3(.05+.10*h) : h < .85 ? vec3(.42,.38,.33)*(.6+.6*h) : muted(hue, sat)*.45; c = mix(mix(vec3(.18,.165,.155), muted(hue,sat)*.25, .4), cloth, fine); c *= .75+.35*fract(q.x/.085)*fine; } }
  else if (r < .66) { float row = floor(q.y/.38), y = fract(q.y/.38); if (q.y < 2.25) { if (y < .10) return wall*1.25; float wd = .10 + .16*h11(row+id*3.+bay), k = floor(b.x/wd), h = h21(vec2(k+bay*9., row+id*5.)); float tall = .45 + .5*h11(k*1.9+row*3.+id); vec3 g = mix(ware(h, hue), muted(hue + (h-.5)*.16, .45)*(.12+.45*h), step(.3,sat)); vec3 far = mix(vec3(.26,.24,.215), muted(hue,.4)*.24, step(.3,sat)); c = mix(far, y < .10+.9*tall*.92 ? g*(.8+.3*step(.2,fract(b.x/wd))) : wall*.35, fine); } }
  else if (r < .80) { float in_ = step(.12,b.x)*step(b.x,1.15)*step(.7,q.y)*step(q.y,2.3); c = mix(c, picture(vec2((b.x-.12)/1.03, (q.y-.7)/1.6), fract(r*37.7+id*.37))*1.15, in_); }
  return c;
}
float rect(vec2 q, vec2 c, vec2 b){ vec2 d = abs(q-c)-b; return max(d.x,d.y); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p-a, l = b-a; return length(q - l*clamp(dot(q,l)/dot(l,l), 0., 1.)); }
float cov(float d, float aa){ return smoothstep(aa, -aa, d); }
// One person, colour and cover. q = metres from where they stand; sit = 1 lowers them onto a chair. Lit from the ceiling.
vec4 person(vec2 q, vec3 r, float sit, float aa){
  q.y += sit*.42; q /= .93 + .12*r.y; q.x -= (r.x-.5)*.16*smoothstep(.85,1.6,q.y); float side = r.y > .5 ? 1. : -1., u = fract(r.x*7.31 + r.y*3.17), away = step(.52, r.z);
  float w = mix(.145,.205, smoothstep(.95,1.30,q.y))*sqrt(smoothstep(1.475,1.33,q.y)), body = max(abs(q.x)-w, max(q.y-1.47, .84-q.y)), legs = max(abs(abs(q.x)-.080)-.066, q.y-.88);
  vec2 el = vec2(side*(.255+.09*u), 1.09+.05*r.x), ha = r.z < .30 ? vec2(side*.075, 1.40) : vec2(side*(.05+.12*r.z), 1.03); float arm = min(min(seg(q, vec2(side*.165,1.345), el), seg(q, el, ha)), seg(q, vec2(-side*.17,1.34), vec2(-side*(.21+.05*r.x), 1.02))) - .043;
  vec3 cloth = u < .34 ? vec3(.018,.018,.022) : u < .52 ? vec3(.045,.055,.085) : u < .72 ? vec3(.56,.55,.53) : u < .88 ? vec3(.27,.21,.155) : mix(vec3(.30,.07,.06), vec3(.10,.19,.17), step(.94,u)), low = mix(vec3(.016,.017,.022), vec3(.06,.07,.10), step(.6,r.x));
  float top = .22 + .85*smoothstep(.80,1.42,q.y); vec3 c = mix(low*.55, cloth*top*(.86 + .20*step(0.,q.x*side)), step(.86,q.y)); c *= 1. - .35*cov(abs(abs(q.x)-w*.80)-.008, aa+.01)*step(q.y,1.32); float a = cov(min(min(body,legs),arm), aa);
  float hand = length(q-ha)-.040; c = mix(c, vec3(.52,.34,.24)*.8, cov(hand,aa)*(1.-away)); vec2 h = q - vec2(0.,1.545); float head = length(h*vec2(1.,.80))-.086, neck = max(abs(q.x)-.042, abs(q.y-1.44)-.06), lng = max(abs(q.x)-.092, max(q.y-1.56, 1.30+.10*r.x-q.y));
  vec3 skin = vec3(.56,.37,.26)*(.55+.55*smoothstep(-.10,.06,h.y)), hair = mix(vec3(.014,.011,.010), vec3(.085,.045,.024), step(.80,r.x)) + .035*smoothstep(.03,.10,h.y); float hc = max(away, max(step(.030 - .5*abs(h.x), h.y), step(.066,abs(h.x))));
  if (r.x > .45) { c = mix(c, hair, cov(lng,aa)*(away > .5 ? 1. : step(.055,abs(q.x)))); a = max(a, cov(lng,aa)); } c = mix(c, skin*.75, cov(neck,aa)*(1.-away*step(.45,r.x))); c = mix(c, mix(skin, hair, hc), cov(head,aa)); return vec4(c, max(a, cov(min(head,neck),aa)));
}
// The rooms of the stacked bars, restaurants and shops. sc: 0 izakaya, 1 cafe, 2 bar, 3 grill, 4 family restaurant, 5 kitchen, 6 clothes, 7 books, 8 hair salon, 9 dance studio, 10 closed.
vec3 sceneLight(float sc){ return sc<.5 ? vec3(1.,.66,.36) : sc<1.5 ? vec3(1.,.80,.56) : sc<2.5 ? vec3(.62,.36,.20) : sc<3.5 ? vec3(.78,.55,.34) : sc<4.5 ? vec3(1.1,.97,.78) : sc<5.5 ? vec3(.86,.92,.92) : sc<6.5 ? vec3(1.,.94,.86) : sc<7.5 ? vec3(.92,.88,.78) : sc<8.5 ? vec3(1.12,1.08,1.05) : sc<9.5 ? vec3(.72,.82,.95) : vec3(.10,.085,.07); }
vec3 tenant(vec2 p, vec2 size, vec3 d, float id, float sc, float px){
  float depth = sc<9.5 ? 6.5 : 3., aa = px*1.1 + .012; d.z = max(d.z, .03); float tx = ((d.x>0.?size.x:0.) - p.x)/(abs(d.x)<1e-4?1e-4:d.x), ty = ((d.y>0.?size.y:0.) - p.y)/(abs(d.y)<1e-4?1e-4:d.y), tz = depth/d.z, t = min(min(tx,ty),tz);
  vec3 q = vec3(p + d.xy*t, d.z*t), c, tone = h23(vec2(id*3.17+sc, 1.7)); bool food = sc < 4.5; float fine = smoothstep(.11,.03,px), H = size.y;
  vec3 wall = sc<.5 ? vec3(.17,.095,.05) : sc<1.5 ? mix(vec3(.50,.43,.34), vec3(.30,.36,.33), step(.6,tone.x)) : sc<2.5 ? vec3(.055,.045,.045) : sc<3.5 ? mix(vec3(.10,.09,.085), vec3(.25,.12,.08), step(.6,tone.x)) : sc<4.5 ? vec3(.52,.47,.38) : sc<5.5 ? vec3(.34,.36,.36) : sc<6.5 ? vec3(.44,.42,.40) : sc<7.5 ? vec3(.34,.29,.23) : sc<8.5 ? vec3(.58,.56,.55) : sc<9.5 ? vec3(.24,.28,.33) : vec3(.3);
  if (t == ty && d.y > 0.) {                                                                       // ceiling: dark with small spots, or pale with strips
    bool pale = sc>3.5; c = pale ? vec3(.46) : wall*.35 + .012; vec2 g = pale ? vec2(2.6,1.7) : vec2(1.45 + .7*tone.x, 1.5), e = abs(fract(q.xz/g + tone.xy)-.5)*g; float l = pale ? (1.-smoothstep(.55,.55+aa,e.x))*(1.-smoothstep(.07,.07+aa*2.,e.y)) : 1.-smoothstep(.045,.07+aa,length(e)); c += l*(pale ? 4.2 : 6.); c *= .72 + .28*step(.02,abs(fract(q.x/.9)-.5)); }
  else if (t == ty) { vec2 pl = vec2(q.x/.16, q.z/1.8 + h11(floor(q.x/.16))*3.); c = (sc>4.5&&sc<5.5 ? vec3(.17,.18,.18) : sc>8.5 ? vec3(.30,.20,.12) : mix(vec3(.16,.09,.05), vec3(.24,.21,.18), step(.5,tone.z)))*(.75+.5*h21(floor(pl)))*(.55+.8*smoothstep(.65,.0,length(fract(q.xz/2.1)-.5))); }
  else { vec2 w = t == tz ? q.xy + vec2(id*7.,0.) : vec2(q.z + 31.*tone.x + id*7., q.y); c = wall*(.40+.75*smoothstep(0.,H,w.y)); float bay = floor(w.x/1.7), u = fract(w.x/1.7)*1.7, r = h21(vec2(bay, id*13.+sc));     // back and side walls
    float wash = smoothstep(1.,.1,abs(fract(w.x/1.45)-.5)*2.)*smoothstep(.6,H,w.y); c *= .75 + .75*wash;
    if (sc < .5) { c *= .72+.28*step(.10,fract(w.x/.21)); float n = floor(w.x/.125), k = h21(vec2(n,id)); vec2 f = vec2(fract(w.x/.125)*.125-.0625, w.y-1.92+.10*k); float slip = step(.24,h11(bay*3.+id)); c = mix(c, vec3(.60,.54,.42)*(.7+.5*k), cov(rect(f, vec2(0.), vec2(.042,.21-.10*k)), aa)*slip*step(.2,k)); c = mix(c, vec3(.05), cov(rect(f, vec2(0.), vec2(.012,.16-.10*k)), aa)*slip*step(.2,k)*fine); }      // hand-written menu slips
    else if (sc < 1.5 || (sc > 8.5 && sc < 9.5)) { if (r > .30 && sc < 8.) { vec2 hs = vec2(.36+.18*tone.y, .30+.16*r); float o = rect(vec2(u,w.y), vec2(.85,1.62), hs); c = mix(c, vec3(.06,.045,.035), cov(o-.035,aa)); c = mix(c, picture((vec2(u,w.y)-vec2(.85,1.62))/hs*.5+.5, fract(r*7.3)), cov(o,aa)); } else if (sc > 8.) { c = mix(c*.8, vec3(.50,.58,.66)*(.35+.6*smoothstep(.1,2.4,w.y)), step(.05,u)*step(w.y,2.3)); c = mix(c, vec3(.32,.20,.12), cov(abs(w.y-1.02)-.03,aa)); } }
    else if (sc < 2.5) { float row = floor((w.y-1.0)/.42), y = fract((w.y-1.0)/.42)*.42, n = floor(w.x/.105), k = h21(vec2(n,row+id*9.)); if (row >= 0. && row < 3.) { vec3 back = mix(vec3(1.5,.75,.26), vec3(.30,.62,1.1), step(.72,tone.y)); c = back*(.35+.75*smoothstep(.42,.0,y)); float bt = max(abs(fract(w.x/.105)-.5)*.105-.034*smoothstep(.36,.16,y)-.008, y-.24-.12*k); c = mix(c, mix(vec3(.03,.045,.03), vec3(.32,.13,.03), step(.55,k))*(1.+2.*step(.9,k)), cov(bt,aa)*step(.12,k)*mix(.55,1.,fine)); if (y < .03) c = vec3(.05); } }
    else if (sc < 3.5) { if (r > .45) { float o = rect(vec2(u,w.y), vec2(.85,1.7), vec2(.55,.36)); c = mix(c, picture((vec2(u,w.y)-vec2(.85,1.7))/vec2(1.1,.72)+.5, .82+.17*r), cov(o,aa)); } else c *= .7+.5*h21(floor(vec2(w.x/.42+.5*mod(floor(w.y/.2),2.), w.y/.2))); }
    else if (sc < 4.5) { c = mix(c, muted(tone.y,.5)*.42, step(abs(w.y-1.15),.14)); if (r > .55) { float o = rect(vec2(u,w.y), vec2(.85,1.85), vec2(.62,.34)); c = mix(c, picture((vec2(u,w.y)-vec2(.85,1.85))/vec2(1.24,.68)+.5, fract(r*9.1)), cov(o,aa)); } }
    else if (sc < 5.5) { vec2 e = abs(fract(w/.15)-.5); c *= 1.-.22*fine*step(.45,max(e.x,e.y)); c = mix(c, vec3(.34,.36,.37)*(.7+.6*wash), step(1.95,w.y)*step(w.y,2.45)); float row = step(abs(w.y-1.55),.02); c = mix(c, vec3(.12), row); float n = floor(w.x/.19), k = h21(vec2(n,id)); c = mix(c, mix(vec3(.07,.07,.075), vec3(.62,.62,.60), k*k), cov(max(abs(fract(w.x/.19)-.5)*.19-.07, abs(w.y-1.57-.09*k-.01)-.09*k),aa)*step(.3,k)); float n2 = floor(w.x/.27), k2 = h21(vec2(n2,id+5.)); c = mix(c, mix(vec3(.16,.12,.09), vec3(.05), k2), cov(length(vec2(fract(w.x/.27)*.27-.135, w.y-1.27-.03*k2))-.06-.05*k2,aa)*step(.35,k2)); c = mix(c, vec3(.16,.17,.175)*(.6+.8*h21(vec2(floor(w.x/.8),id))), step(w.y,1.05)); }      // pans on hooks, fridges
    else if (sc < 7.5) c = stock(w, id*31.+sc, px, c)*(.60+.70*wash);
    else if (sc < 8.5) { float o = rect(vec2(u,w.y), vec2(.85,1.45), vec2(.36,.62)); c += vec3(2.4,2.2,2.)*cov(abs(o-.03)-.018,aa); c = mix(c, vec3(.42,.44,.46)*(.7+.5*vn(w*3.)), cov(o,aa)); c = mix(c, vec3(.16,.14,.13), cov(rect(vec2(u,w.y), vec2(.85,.74), vec2(.42,.03)),aa)); } }
  c *= mix(1.1,.66,clamp(q.z/depth,0.,1.));
  float W = food ? 2.05 : sc<5.5 ? 1.5 : sc<8.5 ? 1.7 : 1.9;
  if (sc < 9.5) for (int L=1; L>=0; L--) { float zf = .75 + .9*h11(id*17.+float(L)*7.) + 2.5*float(L); if (t*d.z < zf) continue; vec2 f = p + d.xy*(zf/d.z); if (f.x < .1 || f.x > size.x-.1) continue;
    float o = f.x/W + h11(id*53.+float(L)*3.), s = floor(o), x = (fract(o)-.5)*W; vec3 h = h23(vec2(s*3.+id*131.+sc, float(L)*5.+3.)), h2 = h23(vec2(s*5.+id*71., float(L)+9.)); float near = 1.-.12*float(L);
    // up to three people: round a table, behind a counter, among the shelves, at the mirrors
    if (food && sc > 3.5) { vec3 seat = mix(vec3(.24,.06,.045), vec3(.06,.13,.09), step(.5,tone.z)); c = mix(c, seat*(.5+.6*smoothstep(.3,1.1,f.y)), cov(rect(vec2(abs(x),f.y), vec2(.92,.55), vec2(.09,.55)),aa)); }
    for (int k=0; k<3; k++) { float K = float(k); vec3 r = k==0 ? h2 : k==1 ? h : h.zxy; float at, sit = 0., here;
      if (food) { at = k==0 ? .05 : k==1 ? .52+.10*h.z : -.55-.08*h.x; here = k==0 ? step(.55,h2.z) : k==1 ? step(.18,h.x) : step(.30,h.y); sit = 1.; }
      else if (sc < 5.5) { at = .5*(h.y-.5); here = k==0 ? step(.35,h.x) : 0.; r.x = r.x*.10 + .083; }
      else if (sc < 7.5) { at = .45 + .3*h.z; here = k==0 ? step(.58,h.x) : 0.; }
      else if (sc < 8.5) { at = k==0 ? 0. : .38; here = k==0 ? step(.30,h.x) : k==1 ? step(.45,h.y) : 0.; sit = k==0 ? 1. : 0.; r = k==0 ? vec3(h2.xy,.9) : vec3(h2.z*.1,h2.x,.35); }
      else { at = .5*(h.y-.5) - .2; here = k==0 ? step(.40,h.x) : 0.; }
      if (here > .5) { vec4 m = person(vec2(x-at, f.y), r, sit, aa); c = mix(c, m.rgb*near, m.a*.97); } }
    if (food) {
      float tb = rect(vec2(x,f.y), vec2(0.,.715), vec2(.46,.018)), leg = rect(vec2(x,f.y), vec2(0.,.35), vec2(.035,.35)); c = mix(c, vec3(.05,.03,.02), cov(leg,aa)); c = mix(c, (sc<1. ? vec3(.36,.21,.11) : vec3(.42,.33,.24))*near, cov(tb,aa));
      float n = floor(x/.13), k = h21(vec2(n+s*7.,id*9.)); if (abs(x) < .43 && k > .35) { float dish = rect(vec2(fract(x/.13)*.13-.065, f.y), vec2(0.,.76+.05*step(.72,k)), vec2(.045-.02*step(.72,k),.025+.05*step(.72,k))); c = mix(c, k > .86 ? vec3(1.1,.62,.14) : k > .72 ? vec3(.5,.52,.52) : vec3(.62,.58,.52), cov(dish,aa)); } }
    else if (sc < 5.5) { c = mix(c, vec3(.19,.205,.21)*(.55+.6*h.y)*(.9+.1*step(.5,fract(x/.52))), cov(rect(vec2(x,f.y), vec2(0.,.45), vec2(.72,.44)),aa)); c = mix(c, vec3(.72,.74,.74), cov(rect(vec2(x,f.y), vec2(0.,.90), vec2(.75,.018)),aa)); }
    else if (sc < 7.5) { if (h.y > .42) { vec2 g = vec2(floor(x/.17), floor(f.y/.27)); float k = h21(g + s*11. + id*37.); vec3 gd = mix(vec3(.24,.22,.20), ware(k, h.z), fine)*(.55+.45*smoothstep(0.,1.2,f.y)); c = mix(c, gd*(.40+.60*step(.14,fract(f.y/.27))), cov(rect(vec2(x,f.y), vec2(0.,.56), vec2(.60,.56)),aa)); } }
    else if (sc < 8.5) c = mix(c, vec3(.045), cov(rect(vec2(x,f.y), vec2(0.,.62), vec2(.24,.26))-.03,aa)*step(.30,h.x));
    if (L == 0 || sc > 2.5) {                                                                                              // what hangs from the ceiling
      if (sc < .5) { float lx = (fract(f.x/.82)-.5)*.82, k = h11(floor(f.x/.82)+id*9.); vec2 b = vec2(lx, f.y-(H-.62)); float e = length(b*vec2(1.,.78))-.150; if (k > .25) { vec3 paper = mix(vec3(2.6,.42,.14), vec3(2.5,1.75,.95), step(.55,tone.y))*(.62+.55*smoothstep(.16,.0,abs(b.x)))*(.86+.14*step(.25,fract(b.y/.045))); c += vec3(.16,.07,.025)*exp(-max(e,0.)*6.); c = mix(c, paper, cov(e,aa)); } }
      else if (sc < 1.5) { float e = max(abs(x)-.05-.42*clamp(H-.86-f.y,0.,.26), abs(f.y-(H-.99))-.13); c = mix(c, vec3(.05,.045,.04), cov(rect(vec2(x,f.y), vec2(0.,H-.4), vec2(.008,.46)),aa)); c = mix(c, vec3(.10,.08,.06), cov(e,aa)); c += vec3(3.2,2.3,1.3)*cov(length(vec2(x,(f.y-(H-1.12))*1.6))-.09,aa) + vec3(.22,.13,.06)*exp(-length(vec2(x,f.y-(H-1.15)))*3.5); }
      else if (sc > 2.5 && sc < 3.5) { float tube = min(rect(vec2(x,f.y), vec2(0.,H*.5+.95), vec2(.045,H*.5-.75)), rect(vec2(x,f.y), vec2(0.,1.72), vec2(.14,.045))); c = mix(c, vec3(.34,.31,.27)*(.45+.8*smoothstep(.05,-.03,x)), cov(tube,aa)); c += vec3(.5,.28,.12)*exp(-length(vec2(x*1.6,f.y-.8))*4.); } }
  }
  return c*sceneLight(sc)*(sc>9.5 ? .5 : sc<2.5&&sc>1.5 ? 1.3 : 1.);
}
// kind: 0 office, 1 restaurant or bar, 2 shop, 3 room at home. px: metres per pixel on the glass.
// The street hall of the glass landmark: slatted timber, lit niches, long tables, rows of small spots, people.
vec3 hall(vec2 p, vec2 size, vec3 d, float id, vec3 lc, float px){
  float depth = 9.; d.z = max(d.z, .03); float ty = ((d.y>0.?size.y:0.) - p.y)/(abs(d.y)<1e-4?1e-4:d.y), tz = depth/d.z, t = min(ty, tz); vec3 q = vec3(p + d.xy*t, d.z*t); vec3 c; float aa = px*1.2+.004; q.x += id*17.3;
  if (t == tz) { float slat = fract(q.x/.16); c = vec3(.21,.115,.06)*(.75+.5*mix(.5, step(.18,slat), smoothstep(.09,.03,px))); vec2 g = vec2(1.7,1.25), n = floor(q.xy/g), f = fract(q.xy/g)*g; float h = h21(n + id); float nb = rect(f, g*.5, vec2(.62,.42));
      if (h > .30 && n.y < 3.) { vec3 glow = mix(vec3(.95,.62,.30), vec3(.80,.78,.72), step(.72,h))*(.8+1.5*smoothstep(.1,.95,f.y)); float o = floor(f.x/.21), k = h21(vec2(o + n.x*7., n.y + id)); float item = step(f.y, .30+.55*k)*step(.15, fract(f.x/.21))*step(.25,k); glow = mix(glow, ware(k, h)*.6, item*smoothstep(.12,.04,px)*.85); c = mix(c, glow, smoothstep(aa,-aa,nb)); } }
  else if (d.y > 0.) { c = vec3(.045,.043,.042); vec2 e = abs(fract(q.xz/vec2(1.35,1.5))-.5)*vec2(1.35,1.5); c += vec3(7.4,5.1,2.7)*(1.-smoothstep(.055,.075+aa,length(e))); float tr = abs(fract(q.z/3.)-.5)*3.; c += vec3(1.5,1.05,.58)*(1.-smoothstep(.03,.04+aa,tr)); }
  else { float pool = smoothstep(.62,.05,length(fract(q.xz/vec2(2.7,3.))-.5)); vec2 pl = vec2(q.x/.24, q.z/2.4 + h11(floor(q.x/.24))*3.); c = vec3(.30,.165,.075)*(.75 + .5*h21(floor(pl)))*(.42 + 1.15*pool); float rug = rect(fract(q.xz/vec2(6.3,4.6))*vec2(6.3,4.6), vec2(3.1,2.2), vec2(1.5,1.)); c = mix(c, vec3(.055,.06,.075)*(.6+.8*pool), smoothstep(aa,-aa,rug)*step(.4,h21(floor(q.xz/vec2(6.3,4.6))+id))); }
  for (int L=2; L>=0; L--) { float zf = 1.1 + 2.3*float(L) + .6*h11(id+float(L)); if (zf > t*d.z) continue; vec2 f = p + d.xy*(zf/d.z); f.x += id*17.3 + float(L)*3.1; float w = 1.9, s = floor(f.x/w), x = (fract(f.x/w)-.5)*w; vec3 h = h23(vec2(s + float(L)*13., id*3.)); float near = 1.-.2*float(L);
    float tab = rect(vec2(x,f.y), vec2(0.,.45), vec2(.80,.45)); if (h.x > .45) { c = mix(c, vec3(.10,.085,.075)*near, smoothstep(aa,-aa,tab)); c = mix(c, vec3(.62,.56,.48)*near, smoothstep(aa,-aa,rect(vec2(x,f.y), vec2(0.,.91), vec2(.80,.03)))); float k = floor(x/.17), o = h21(vec2(k, s+id)); c = mix(c, ware(o, h.y)*near, step(.94,f.y)*step(f.y,.96+.30*o)*step(abs(x),.76)*step(.2,fract(x/.17))*smoothstep(.12,.05,px)); }
    vec2 b = vec2(x - (h.z-.5)*1.1, f.y); if (h.y > .34) { vec4 m = person(b, h.zxy, 0., aa+.006); c = mix(c, m.rgb*near*.8, m.a); }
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
    if (kind<.5) { float desk = rect(vec2(x,f.y), vec2(0.,.37), vec2(w*.47,.36)); c = mix(c, vec3(.16,.155,.15)*near, smoothstep(aa,-aa,desk)); float mon = rect(vec2(x,f.y), vec2(-.25,1.0), vec2(.27,.17)); c = mix(c, vec3(.55,.75,1.)*(.35+.9*h.x), smoothstep(aa,-aa,mon)*step(.3,h.y)); if (h.x>.55) { vec4 m = person(vec2(x-.35,f.y), h, step(h.z,.75), aa+.008); c = mix(c, m.rgb*near*.8, m.a); } }
    else if (kind<1.5) { c = mix(c, vec3(.10,.05,.03), smoothstep(aa,-aa,rect(vec2(x,f.y),vec2(0.,.36),vec2(w*.36,.36)))); if (h.x>.28) c = mix(c, cloth, smoothstep(aa,-aa,figure(vec2(x-.3,f.y+.40),1.66))*(1.-.0)); if (h.y>.4) c = mix(c, cloth*1.4, smoothstep(aa,-aa,figure(vec2(x+.3,f.y+.42),1.62))); float lamp = length(vec2(x, f.y-(size.y-.85)))-.13; c += vec3(5.,3.1,1.4)*smoothstep(aa,-aa,lamp) + vec3(.5,.25,.08)*exp(-max(lamp,0.)*5.); }
    else if (kind<2.5) { float shelf = rect(vec2(x,f.y),vec2(0.,.62),vec2(w*.36,.62)); float gh_ = h21(vec2(floor(x*5.)+s*3., floor(f.y*3.2)+id)); vec3 g = mix(vec3(.23,.21,.19), ware(gh_, h.z), smoothstep(.10,.03,px))*(.6+.6*h.z); c = mix(c, g*(.95-.25*float(L))*(.35+.65*step(.2,fract(f.y*3.2))), smoothstep(aa,-aa,shelf)*step(.35,h.y)); if (h.x>.62) c = mix(c, cloth, smoothstep(aa,-aa,figure(vec2(x-.6,f.y),1.62+.14*h.z))); }
    else { float cur = step(.7,h.x)*step(abs(x),w*.42)*step(f.y,.85); c = mix(c, vec3(.10,.08,.07), cur); if (h.y>.9) c = mix(c, cloth, smoothstep(aa,-aa,figure(vec2(x,f.y),1.65))); } }
  return c*lc;
}
vec3 room(vec2 p, vec2 size, vec3 d, float depth, float id, float kind, vec3 lc, float px){ vec3 c = vec3(0.); if (kind > 9.5) c = tenant(p, size, d, id, kind-10., px)*(lc/max(sceneLight(kind-10.), vec3(.01))); else if (kind > 3.5) c = hall(p, size, d, id, lc, px); else c = room0(p, size, d, depth, id, kind, lc, px); return c; }`;
