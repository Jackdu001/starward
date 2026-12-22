// Rooms behind glass, found by following the eye ray into a box: ceiling lights, floor, back wall, and furniture and people
// standing at two depths, so the inside shifts against the window frame as the camera moves.
export const ROOM = /* glsl */`
float figure(vec2 q, float h){ q /= h; float head = length((q-vec2(0.,.925))*vec2(1.,.82)) - .06; float body = length(max(abs(q-vec2(0.,.56)) - vec2(.055+.03*step(q.y,.75),.22),0.)) - .045; float legs = max(abs(q.x)-.075, q.y-.45); return min(head, min(body,legs))*h; }
float rect(vec2 q, vec2 c, vec2 b){ vec2 d = abs(q-c)-b; return max(d.x,d.y); }
// kind: 0 office, 1 restaurant or bar, 2 shop, 3 room at home. px: metres per pixel on the glass.
vec3 room(vec2 p, vec2 size, vec3 d, float depth, float id, float kind, vec3 lc, float px){
  d.z = max(d.z, .03); float tx = ((d.x>0.?size.x:0.) - p.x)/(abs(d.x)<1e-4?1e-4:d.x), ty = ((d.y>0.?size.y:0.) - p.y)/(abs(d.y)<1e-4?1e-4:d.y), tz = depth/d.z;
  float t = min(min(tx,ty),tz); vec3 q = vec3(p + d.xy*t, d.z*t); vec3 c; vec3 tone = h23(vec2(id*3.17, 1.7)); float aa = px*1.2 + .004;
  float fall = mix(1.1, .62, clamp(q.z/depth,0.,1.));
  if (t==tz) {                                                    // back wall
    c = (kind<.5 ? vec3(.52,.53,.54) : kind<1.5 ? mix(vec3(.42,.22,.12), vec3(.30,.09,.06), step(.6,tone.x)) : kind<2.5 ? vec3(.62,.61,.58) : mix(vec3(.55,.50,.42), vec3(.42,.45,.5), tone.y))*(.55+.45*q.y/size.y);
    float bay = floor(q.x/1.1), r = h21(vec2(bay, id));
    if (kind<.5) { c = mix(c, vec3(.20,.21,.23), step(q.y, 1.15)*step(.35,r)); c = mix(c, vec3(.75,.78,.8)*.9, step(.82,r)*step(1.2,q.y)*step(q.y,2.1)*step(.12,fract(q.x/1.1))); }
    else if (kind<1.5) { c *= .7+.6*step(.5,fract(q.x*2.3)); c += vec3(1.6,.85,.35)*smoothstep(.55,.0,length(vec2(fract(q.x/1.9)-.5, (q.y-2.1)*.7)))*.5; float bottle = step(abs(q.y-1.55),.32)*step(.45,r); c = mix(c, h23(vec2(floor(q.x*9.), floor(q.y*3.)))*vec3(1.,.7,.45)*.9, bottle*step(.3,fract(q.x*9.))); }
    else if (kind<2.5) { float row = floor(q.y/.42); vec3 g = h23(vec2(floor(q.x/.28), row+id*7.)); vec3 goods = mix(tone*.6+.2, g, .55)*(.55+.6*h21(floor(q.xy*vec2(9.,11.))+id)); float on = step(q.y,2.15)*step(.14,fract(q.y/.42)); c = mix(c, goods, on); }
    else { c = mix(c, c*.45, step(q.y,.9)*step(.4,r)); c = mix(c, tone*.5+.2, step(.86,r)*step(1.1,q.y)*step(q.y,1.8)); }
  } else if (t==ty && d.y>0.) {                                   // ceiling and its lights
    c = vec3(.50); vec2 g = kind<.5 ? vec2(3.1,2.3) : kind<1.5 ? vec2(1.5,1.6) : kind<2.5 ? vec2(2.4,1.5) : vec2(size.x,depth); vec2 e = abs(fract(q.xz/g + vec2(0.,.12))-.5)*g;
    float l = kind<.5 ? (1.-smoothstep(1.15-aa,1.15+aa,e.x))*(1.-smoothstep(.14,.14+aa*2.,e.y)) : kind<1.5 ? 1.-smoothstep(.07,.10+aa,length(e)) : kind<2.5 ? 1.-smoothstep(.09,.09+aa*2.,e.y) : 1.-smoothstep(.28,.34,length(e)); c += l*(kind<1.5&&kind>.5 ? 7. : 5.5);
    if (kind<.5) c *= 1. - .15*step(.93,fract(q.x/.6));
  } else if (t==ty) { c = kind<.5 ? vec3(.13,.14,.16) : kind<1.5 ? vec3(.17,.10,.06) : kind<2.5 ? vec3(.42,.40,.36) : vec3(.26,.18,.11); float sh = fbm(q.xz*1.3+id*9.); c *= .75+.5*sh; c += (kind>1.5?.22:.08)*smoothstep(.5,.0,abs(fract(q.z/2.3)-.5)); }
  else { c = vec3(.40,.39,.37)*(kind<1.5&&kind>.5 ? vec3(.8,.5,.35) : vec3(1.)); if (kind>1.5&&kind<2.5) c = mix(c, h23(floor(q.zy*vec2(3.,2.4))+id)*.75+.05, step(q.y,2.1)*step(.13,fract(q.y*2.4))); }
  c *= fall;
  for (int L=1; L>=0; L--) { float zf = .7 + 1.1*h11(id+float(L)*7.) + 2.6*float(L); if (zf > depth-.4 || t*d.z < zf) continue;
    vec2 f = p + d.xy*(zf/d.z); float w = kind<.5 ? 1.7 : kind<1.5 ? 1.15 : 2.1, s = floor(f.x/w + h11(id*5.+float(L))), x = fract(f.x/w + h11(id*5.+float(L)))*w - w*.5; vec3 h = h23(vec2(s+id*13., float(L)+3.)); float near = 1. - .3*float(L);
    vec3 cloth = mix(vec3(.03,.03,.04), vec3(.24,.23,.22), h.z*h.z)*near;
    if (kind<.5) { float desk = rect(vec2(x,f.y), vec2(0.,.37), vec2(w*.47,.36)); c = mix(c, vec3(.16,.155,.15)*near, smoothstep(aa,-aa,desk)); float mon = rect(vec2(x,f.y), vec2(-.25,1.0), vec2(.27,.17)); c = mix(c, vec3(.55,.75,1.)*(.35+.9*h.x), smoothstep(aa,-aa,mon)*step(.3,h.y)); if (h.x>.55) c = mix(c, cloth, smoothstep(aa,-aa, h.z>.75 ? figure(vec2(x-.35,f.y),1.68) : figure(vec2(x-.35,f.y+.35),1.68))); }
    else if (kind<1.5) { c = mix(c, vec3(.10,.05,.03), smoothstep(aa,-aa,rect(vec2(x,f.y),vec2(0.,.36),vec2(w*.36,.36)))); if (h.x>.28) c = mix(c, cloth, smoothstep(aa,-aa,figure(vec2(x-.3,f.y+.40),1.66))); if (h.y>.4) c = mix(c, cloth*1.4, smoothstep(aa,-aa,figure(vec2(x+.3,f.y+.42),1.62))); float lamp = length(vec2(x, f.y-(size.y-.85)))-.13; c += vec3(5.,3.1,1.4)*smoothstep(aa,-aa,lamp) + vec3(.5,.25,.08)*exp(-max(lamp,0.)*5.); }
    else if (kind<2.5) { float shelf = rect(vec2(x,f.y),vec2(0.,.62),vec2(w*.36,.62)); vec3 g = h23(vec2(floor(x*5.)+s*3., floor(f.y*3.2)+id)); c = mix(c, (tone*.35+g*.65)*(.75-.2*float(L))*(.25+.75*step(.2,fract(f.y*3.2))), smoothstep(aa,-aa,shelf)*step(.35,h.y)); if (h.x>.62) c = mix(c, cloth, smoothstep(aa,-aa,figure(vec2(x-.6,f.y),1.62+.14*h.z))); }
    else { float cur = step(.7,h.x)*step(abs(x),w*.42)*step(f.y,.85); c = mix(c, vec3(.10,.08,.07), cur); if (h.y>.9) c = mix(c, cloth, smoothstep(aa,-aa,figure(vec2(x,f.y),1.65))); } }
  return c*lc;
}`;
