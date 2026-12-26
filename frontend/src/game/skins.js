// Gun skins. The graphics card paints each design once, onto a side view of the gun that is wrapped over the top and under the belly.
// A recipe fills, for a spot p in metres (x toward the muzzle, y up) and q in 0..1 across the gun:
// c colour as seen on screen, h height in metres, r roughness, m metalness, g glow.
import * as THREE from 'three';
import { SKINS } from '../shared/config.js';
import { koiArt } from './skinart.js';

const LIB = `
  precision highp float; precision highp int; uniform vec4 box; uniform float px; varying vec2 vu; uniform sampler2D art;
  uint pcg(uint v){ uint s=v*747796405u+2891336453u, w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
  float R(ivec2 i, int s){ return float(pcg(uint(i.x+90000)+pcg(uint(i.y+90000)+uint(s)*7919u)))/4294967295.; }
  float N(vec2 p, int s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(R(i,s),R(i+ivec2(1,0),s),f.x),mix(R(i+ivec2(0,1),s),R(i+ivec2(1),s),f.x),f.y); }
  float F(vec2 p, int o, int s){ float a=.5,z=0.,t=0.; for(int k=0;k<o;k++){ z+=a*N(p,s+k); t+=a; p=mat2(.8,.6,-.6,.8)*p*2.03+11.7; a*=.5; } return z/t; }
  // a line of half-width w metres at distance d metres, smooth at the edge
  float L(float d, float w){ return 1.-smoothstep(w-px*.8, w+px*.8, abs(d)); }
  float S(float a, float b, float x){ return smoothstep(a,b,x); }
  // broken-glass cells: x distance to the edge, y random number, z distance to the middle; o points to the middle
  vec3 V(vec2 p, int s, float jit, out vec2 o){ ivec2 b=ivec2(floor(p)), mg=ivec2(0); vec2 f=fract(p), mr=vec2(0.); float md=9., id=0.;
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ ivec2 g=ivec2(i,j); vec2 k=vec2(R(b+g,s),R(b+g,s+9))*jit+.5*(1.-jit), r=vec2(g)+k-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; id=R(b+g,s+17); } }
    float e=9.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ ivec2 g=mg+ivec2(i,j); vec2 k=vec2(R(b+g,s),R(b+g,s+9))*jit+.5*(1.-jit), r=vec2(g)+k-f; if(dot(mr-r,mr-r)>1e-5) e=min(e,dot(.5*(mr+r),normalize(r-mr))); }
    o=mr; return vec3(e,id,sqrt(md)); }
  mat2 rot(float a){ float s=sin(a),c=cos(a); return mat2(c,s,-s,c); }
`;
const RECIPE = {
  // long shards of blue ice, frost feathers creeping over them, light caught in the cracks
  frost: `vec2 w=rot(.42)*(p+(vec2(F(p*18.,3,1),F(p*18.,3,5))-.5)*.010), a, b; vec3 v=V(w*vec2(21.,50.),3,.95,a), v2=V(w*vec2(60.,120.),31,.9,b); float t=v.y*6.283, t2=v2.y*6.283, pl=dot(a,vec2(cos(t),sin(t))), pl2=dot(b,vec2(cos(t2),sin(t2)));
    float s=clamp(.40+pl*.62+(fract(v.y*7.3)-.5)*.55+pl2*.26,0.,1.); vec3 deep=vec3(.02,.13,.34), mid=vec3(.10,.50,.82), pale=vec3(.72,.94,1.); c=s<.5?mix(deep,mid,s*2.):mix(mid,pale,s*2.-1.);
    float e=v.x/38., e2=v2.x/90.; float cr=L(e,.00038), soft=exp(-e/.0011); c=mix(c,vec3(.90,.985,1.),max(cr*.95,soft*.38)); c=mix(c,pale,L(e2,.00016)*.34);
    float hot=S(.50,.72,F(p*10.,3,50)); g=(cr*.85+soft*.30)*hot; c=mix(c,vec3(.25,.92,1.),g*.7);
    float rg=1.-abs(2.*N(rot(.9)*p*vec2(190.,620.),60)-1.), rg2=1.-abs(2.*N(rot(-.5)*p*vec2(210.,700.),66)-1.), ff=F(p*15.,4,70)+.34*(q.y-.55)+.22*S(.72,1.,q.x); float fr=S(.68,.90,ff+.20*pow(max(rg,rg2),4.)); c=mix(c,vec3(.91,.965,.99)*(.90+.10*N(p*900.,3)),fr*.92); g*=1.-fr;
    h=(pl*.0016+pl2*.0004)*(1.-fr)-cr*.0004+fr*(.0007+.0004*pow(max(rg,rg2),2.)); r=mix(.09+.10*fract(v2.y*5.),.72,fr); m=mix(.22,0.,fr);`,
  // cooling lava: black plates with fire in the cracks
  magma: `vec2 w=p+(vec2(F(p*30.,4,1),F(p*30.,4,7))-.5)*.017, a, b; vec3 v=V(w*36.,11,.92,a), z=V(w*96.,23,.92,b); float n=F(p*210.,4,60), heat=S(.36,.66,F(p*10.+3.,4,40)+.14*(.5-q.y)), e=v.x/36., e2=z.x/96.;
    float lava=clamp(exp(-e/.00085)*(.42+1.05*heat)+exp(-e2/.00042)*.62*S(.35,.95,heat),0.,1.); vec3 rock=mix(vec3(.045,.042,.048),vec3(.20,.185,.18),n*n*1.25+v.y*.12); rock*=.75+.5*S(0.,.004,e); rock=mix(rock,vec3(.42,.06,.015),exp(-e/.0032)*heat*.62);
    vec3 hot=lava<.55?mix(vec3(.50,.03,.0),vec3(1.,.34,.015),lava/.55):mix(vec3(1.,.34,.015),vec3(1.,.90,.48),(lava-.55)/.45); float k=S(.10,.30,lava); c=mix(rock,hot,k); g=k*(.35+.65*lava); vec2 sp=p*520.; float em=step(.9965,R(ivec2(floor(sp)),77))*S(.5,.1,length(fract(sp)-.5))*heat; c=mix(c,vec3(1.,.55,.12),em); g=max(g,em);
    h=S(0.,.0040,e)*.0019+S(0.,.0016,e2)*.0006+n*.0008-k*.0004; r=mix(.80-.32*n,.42,k); m=.05;`,
  // polished gold, engraved by hand, with rubies
  gold: `const float T=.036; vec2 u=p/T; float row=floor(u.y), od=mod(row,2.); u.x+=od*.5; vec2 id=floor(u), z=fract(u)*2.-1.; float fl=mod(id.x+row,2.)<.5?1.:-1.; z.x*=fl; float d=9.; for(int i=0;i<=10;i++){ float t=float(i)/10., an=-1.15+t*2.65; vec2 k=vec2(.04+cos(an)*.40-.12*t,-.34+t*1.02+sin(an)*.06); d=min(d,length(z-k)-mix(.43,.035,pow(t,.72))); }
    float U=T*.5, cut=0.; cut=max(cut,L(d*U,.00042)); cut=max(cut,L((d+.10)*U,.00018)); cut=max(cut,L((d+.27)*U,.00024)); vec2 zc=z-vec2(.16,-.36); float an=atan(zc.y,zc.x), rr=length(zc); float pet=rr-.235*(.62+.38*abs(cos(an*4.))); cut=max(cut,L(pet*U,.00022)*step(d,-.1));
    float bead=0.; { float s=fract(z.y*8.)-.5; bead=S(.26,.14,length(vec2((d+.185)*4.4,s*.9)))*step(-.55,z.y); } cut=max(cut,bead*.8);
    vec2 k2=fract(u+vec2(.5,.5))*2.-1.; float a2=atan(k2.y,k2.x), r2=length(k2), ro=r2-.27*(.70+.30*cos(a2*8.)); cut=max(cut,L(ro*U,.00026)*step(0.,d)); cut=max(cut,L((r2-.115)*U,.00022)*step(0.,d)); float vine=abs(z.y+.80+.10*sin(z.x*6.28)); cut=max(cut,L(vine*U,.00026)*step(.06,d)*step(.02,ro));
    vec2 st=p/.00115; st.x+=mod(floor(st.y),2.)*.5; float dots=S(.36,.20,length(fract(st)-.5))*step(.07,d)*step(.05,ro)*S(.03,.09,vine); float n=F(p*vec2(9.,16.),4,3), br=N(p*vec2(70.,1500.),9), sh=S(.30,.70,n), in1=S(.0,-.06,d);
    float ru=max(S(.105,.085,rr)*step(d,-.1),S(.085,.065,r2)*step(0.,d)); vec3 au=mix(vec3(.90,.58,.13),vec3(1.,.84,.40),sh); au=mix(au,vec3(1.,.96,.74),pow(sh,3.)*.65); au=mix(au,vec3(1.,.93,.62),in1*.45); float eng=max(cut,dots*.34); c=mix(au,vec3(.22,.09,.02),eng*.94); r=mix(.13+.09*br,.50,eng); m=1.; h=-cut*.00055-dots*.0002+in1*.00035;
    c=mix(c,vec3(.80,.0,.05),ru); r=mix(r,.05,ru); m=mix(m,.15,ru); h+=ru*.0004; g=ru*.35;`,
  // tiger: orange fur, black stripes, cream belly
  bengal: `float wv=F(p*vec2(11.,20.),4,3), wv2=F(p*vec2(30.,14.),3,13), fur=N(vec2(p.x*330.+wv*7.,p.y*1900.),11), fur2=N(vec2(p.x*120.+wv2*9.,p.y*900.),12), Y=p.y/.082, leg=S(-.02,-.30,Y);
    float s=p.x*20.+wv*1.9-Y*.30, id=floor(s), k=R(ivec2(int(id),3),5), k2=R(ivec2(int(id),4),6), tri=abs(fract(s)-.5)*2., pr=S(-.45-.5*k2,.62,Y)*S(1.35,.85,Y+.2*k), wd=(.30+.34*k)*pr*(.62+.76*N(vec2(id*3.7,p.y*44.),7)); float gap=S(.10,.02,abs(Y-.35-.5*k2)-.05)*step(.66,k); wd*=1.-gap*.95; float ed=tri-wd+((fur-.5)*.13+(fur2-.5)*.09);
    float s2=p.y*31.+wv*2.2+sin(p.x*26.)*.35, i2=floor(s2), q2=R(ivec2(int(i2),8),5), t2=abs(fract(s2)-.5)*2., wd2=(.26+.30*q2)*(.55+.9*N(vec2(p.x*40.,i2*2.3),17)), ed2=t2-wd2+((fur-.5)*.12+(fur2-.5)*.08); ed=mix(ed,ed2,leg); float bl=S(.05,-.05,ed);
    vec3 top=vec3(.74,.21,.012), md=vec3(1.,.47,.045), be=vec3(1.,.86,.62); float y=Y+(wv-.5)*.5; vec3 o=mix(be,md,S(-.10,.30,y)); o=mix(o,top,S(.55,1.10,y)); o=mix(o,mix(md,be,S(-1.2,-2.4,Y)),leg*.7); o*=.76+.30*fur+.20*fur2; c=mix(o,vec3(.040,.028,.026)*(.6+1.1*fur),bl); h=fur*.00024+fur2*.00018+bl*.00010; r=.34+.14*fur; m=0.; g=0.;`,
  // overlapping dragon scales that change colour as they turn
  scale: `const float T=.0125; vec2 u=p/T*vec2(1.,.92)+(vec2(F(p*12.,2,3),F(p*12.,2,8))-.5)*.35; float bx=floor(u.x); vec2 lo=vec2(0.); float ed=1., id=0., hit=0.; for(int k=2;k>=-1;k--){ float j=bx+float(k), of=mod(j,2.)*.5, cy=floor(u.y+of)+.5-of; vec2 l=vec2(j-u.x,u.y-cy); float w=.60*sqrt(max(0.,1.-pow(max(0.,l.x-.42)/.98,2.)));
      float d=w-abs(l.y)*(1.+.12*l.x); if(hit<.5&&l.x>-.02&&l.x<1.40&&d>0.){ hit=1.; lo=l; ed=min(d,(1.40-l.x)*.75); id=R(ivec2(int(j),int(floor(u.y+of))),21); } }
    float x=clamp(lo.x/1.4,0.,1.), rim=S(.085,.045,ed), keel=exp(-pow(lo.y/.045,2.))*S(.05,.35,x)*S(1.,.78,x), n=F(p*300.,3,40), ray=.5+.5*sin(lo.y*52.+id*9.); vec3 a=mix(vec3(.0,.30,.22),vec3(.0,.34,.42),S(.2,.8,F(p*8.,3,50)+(id-.5)*.4)); a=mix(a,vec3(.16,.09,.42),S(.55,.9,F(p*9.+7.,3,55)+(id-.5)*.3)*.8);
    c=a*(.35+1.25*x)*(.86+.22*n)+keel*vec3(.10,.30,.20)+ray*.035*x; c=mix(c,vec3(1.,.78,.34),rim*.88); c*=.35+.65*S(.0,.30,x); h=.0016*x-.0014*pow(abs(lo.y)*1.4,2.)+keel*.0004+rim*.00025; r=mix(.24+.12*n,.20,rim); m=.92; g=0.;`,
  // cobalt porcelain with koi, waves and gold lines, from the drawing in skinart.js
  koi: `vec2 t=vec2(q.x,q.y*.5); vec4 a=texture2D(art,t+vec2(0.,.5)), b=texture2D(art,t); float gl=b.r, wh=b.g; c=a.rgb; c=mix(c,c*vec3(1.08,.96,.72),gl*.4); h=gl*.00022+wh*.00012+F(p*40.,3,3)*.0001; r=mix(.13,.20,gl); m=gl; g=0.;`,
  // dark hexagon panels with light running along the joints
  hex: `const float T=.0112; vec2 u=p/T, k=vec2(1.,1.7320508), a=mod(u,k)-k*.5, b=mod(u-k*.5,k)-k*.5, z=dot(a,a)<dot(b,b)?a:b, id=floor((u-z)*2.+.5); vec2 az=abs(z); float e=(.5-max(dot(az,k*.5),az.x))*T, rn=R(ivec2(id),5), rn2=R(ivec2(id),6), fld=F(p*8.,3,30);
    vec3 cy=vec3(.05,.93,1.), mg=vec3(1.,.10,.72), ne=mix(cy,mg,S(.25,.75,q.x*.75+fld*.5-.12)); float ln=L(e,.00042), halo=exp(-e/.0011), full=step(.915,rn), bar=step(.80,rn2)*L((z.y)*T,.0005)*step(abs(z.x),.27)+step(.80,rn2)*L((z.y-.16)*T,.0003)*step(abs(z.x),.17);
    c=mix(vec3(.030,.034,.058),vec3(.085,.095,.145),rn*.7+.3*fld); c*=.8+.35*S(0.,.003,e); c+=ne*halo*.10; float on=max(ln,max(full*S(.0012,.0018,e)*.85,bar*.9)); c=mix(c,ne,on); g=max(on*(.45+.55*S(.35,.6,fld)),halo*.10); h=S(.0004,.0013,e)*.0007*(1.-full*.6); r=mix(.24,.35,on); m=mix(.55,0.,on);`,
  // deep space under clear lacquer
  galaxy: `vec2 w=p*8.; float a=F(w+vec2(F(w*1.6,4,3),F(w*1.6,4,8))*1.9,6,11), b=F(w*1.4+4.+a*2.1,6,31), d=F(w*2.4-a*2.4,5,51); c=vec3(.010,.010,.040)+vec3(.46,.05,.66)*pow(a,3.2)*3.4+vec3(.01,.34,.80)*pow(b,3.6)*4.2; float core=S(.30,.62,a*b*1.9); c+=vec3(1.,.52,.34)*core*core*.75; c*=1.-.62*S(.50,.74,d); c=c/(1.+c*.28);
    float st=0.; vec3 sc=vec3(0.); for(int k=0;k<3;k++){ float sz=k==0?260.:k==1?110.:42.; vec2 u=p*sz; ivec2 id=ivec2(floor(u)); float rn=R(id,90+k), br=step(k==2?.80:.72,rn)*(.35+.65*R(id,95+k)); vec2 o=fract(u)-.5-(vec2(R(id,91+k),R(id,92+k))-.5)*.55; float dd=length(o)/sz, core2=exp(-dd/(k==2?.00042:.00020))*br; float fl=k==2?(exp(-abs(o.x)/sz/.00012)*exp(-abs(o.y)/sz/.0016)+exp(-abs(o.y)/sz/.00012)*exp(-abs(o.x)/sz/.0016))*br*.8:0.; float s=core2+fl; st+=s; sc+=s*mix(vec3(.65,.80,1.),vec3(1.,.86,.66),R(id,99+k)); }
    c+=sc; g=clamp(st*1.1+pow(b,4.)*.55+core*.16,0.,1.); h=0.; r=.10+.05*d; m=.30;`,
  // heat-coloured metal: gold to blue
  sunset: `float n=F(p*vec2(7.,11.),4,3), t=clamp(q.x*1.02+(q.y-.5)*.20+(n-.5)*.24,0.,1.); vec3 k0=vec3(1.,.79,.20),k1=vec3(1.,.42,.08),k2=vec3(.95,.07,.34),k3=vec3(.50,.07,.86),k4=vec3(.05,.26,.98); c=t<.25?mix(k0,k1,t/.25):t<.5?mix(k1,k2,(t-.25)/.25):t<.75?mix(k2,k3,(t-.5)/.25):mix(k3,k4,(t-.75)/.25);
    float ct=F(p*vec2(9.,15.)+vec2(n*1.6,0.),4,9)*15., fr=abs(fract(ct)-.5), wd=fwidth(ct)*1.1, ln=S(.03+wd,.03,fr)*step(.5,fract(floor(ct)*.5)+.25), br=N(p*vec2(55.,2300.),5); c*=.90+.18*br; c=mix(c,min(vec3(1.),c*1.45+.16),ln*.55); float fc=S(.44,.56,abs(fract(ct*.5)-.5)*2.); c*=.93+.12*fc; h=br*.00003+ln*.00006; r=.17+.13*br-.04*fc; m=1.; g=0.;`,
  // folded steel
  damascus: `vec2 w=p*vec2(8.,21.); vec2 k=vec2(F(w*.7,3,3),F(w*.7+5.,3,8)); float a=F(w+k*2.3,4,20)+p.y*2.6, b=a*9.5, f1=fract(b), tri=abs(f1-.5)*2., n=N(p*vec2(120.,2600.),4), b3=fract(b*4.); float s=S(.12,.88,tri+(n-.5)*.10), ln=S(.16,.0,abs(b3-.5))*.35+S(.055,.0,f1)*.5; vec3 lt=vec3(.86,.865,.87), dk=vec3(.25,.255,.275); c=mix(dk,lt,s); c*=1.-ln*.42; c+=S(.05,.0,abs(f1-.93))*.16;
    vec3 tint=mix(vec3(1.12,.86,.58),vec3(.58,.72,1.16),S(.12,.88,q.x+(F(p*6.,3,60)-.5)*.5)); c*=mix(vec3(1.),tint,.50); c=min(c,1.); h=s*.00020-ln*.00005; r=mix(.36,.13,s)+.06*n; m=1.; g=0.;`,
  // carbon fibre with racing stripes
  racer: `const float T=.0026; vec2 u=p/T; float ix=floor(u.x), iy=floor(u.y), ov=step(mod(ix+iy,4.),1.5); vec2 f=fract(u)-.5; float ac=ov>.5?f.y:f.x, al=ov>.5?f.x:f.y, pr=sqrt(max(0.,1.-3.2*ac*ac))*(1.-al*al*1.2), th=N(ov>.5?vec2(p.x*400.,p.y*9000.):vec2(p.y*400.,p.x*9000.),3); c=vec3(ov>.5?.20:.070)*(.55+.62*pr)*(.80+.4*th); h=pr*.00025; r=.17; m=.25; g=0.;
    float y=p.y-.044+.0035*sin(p.x*9.), fx=p.x-(box.x+box.z*.60)-(p.y-.044)*.9; float body=S(.0,-.0004,fx-.0), red=L(y,.0105)*step(fx,0.), wl=max(L(y-.0142,.0011),L(y+.0142,.0011))*step(fx,0.), bars=step(.004,fx)*step(fx,.052)*L(mod(fx-.004,.016)-.0055,.0050)*L(y,.0155), low=L(p.y+.030+.25*(p.x-.12)*.0,.0016); vec3 rd=mix(vec3(.62,.005,.02),vec3(.98,.05,.05),S(-.010,.010,y)); c=mix(c,rd,red); c=mix(c,vec3(.96),max(wl,bars)); float k=max(red,max(wl,bars)); h=mix(h,.00028,k); r=mix(r,.10,k); m=mix(m,.1,k);`,
};
const srgb = (r, g, b, metal) => { const c = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace); return new THREE.Vector4(c.r, c.g, c.b, metal); };
/** trim: colour and metalness of rails, sights and grips. glow: strength. shift: how much the colour changes with the angle. move: 1 breathes, 2 runs along the gun, 3 twinkles. */
const LOOK = {
  frost: { trim: srgb(0.66, 0.80, 0.90, 0.55), glow: 1.5, move: 1 }, magma: { trim: srgb(0.13, 0.115, 0.115, 0.5), glow: 2.6, move: 1 }, gold: { trim: srgb(0.06, 0.05, 0.055, 0.35), glow: 0.8, move: 4 }, bengal: { trim: srgb(0.10, 0.075, 0.06, 0.1) }, scale: { trim: srgb(0.80, 0.58, 0.22, 1), shift: 0.66, move: 4 }, koi: { trim: srgb(0.88, 0.66, 0.30, 1), move: 4 },
  hex: { trim: srgb(0.085, 0.095, 0.14, 0.5), glow: 2.2, move: 2 }, galaxy: { trim: srgb(0.16, 0.12, 0.27, 0.7), glow: 1.5, shift: 0.16, move: 3 }, sunset: { trim: srgb(0.17, 0.15, 0.19, 0.8), shift: 0.14, move: 4 }, damascus: { trim: srgb(0.15, 0.155, 0.17, 0.9), move: 4 }, racer: { trim: srgb(0.10, 0.10, 0.11, 0.6), move: 4 },
};
const VERT = 'varying vec2 vu; void main(){ vu=uv; gl_Position=vec4(position.xy,0.,1.); }';
const HEAD = id => `${LIB} void skin(vec2 p, vec2 q, out vec3 c, out float h, out float r, out float m, out float g){ c=vec3(1.); h=0.; r=.4; m=0.; g=0.; ${RECIPE[id]} }\n`;
const COLOR = 'void main(){ vec3 c; float h,r,m,g; skin(box.xy+vu*box.zw,vu,c,h,r,m,g); gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(2.2)),clamp(g,0.,1.)); }';
const SURFACE = 'void main(){ vec3 c; float h,r,m,g,a,b,k,l,n; vec2 p=box.xy+vu*box.zw; float e=px; skin(p,vu,c,h,r,m,g); skin(p+vec2(e,0.),vu+vec2(e,0.)/box.zw,c,a,k,l,n); skin(p+vec2(0.,e),vu+vec2(0.,e)/box.zw,c,b,k,l,n); vec3 v=normalize(vec3(h-a,h-b,e)); gl_FragColor=vec4(v.xy*.5+.5,clamp(r,.04,1.),clamp(m,0.,1.)); }';

/** The part of the side view a gun covers, in metres: [back, bottom, length, height]. */
export function skinBox(geometry) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, a = geometry.attributes.color; let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (let i = 0; i < p.count; i++) { if (a.getW(i) < 0.75) continue; const u = -p.getZ(i), v = p.getY(i) + (n.getY(i) < -0.45 ? Math.abs(p.getX(i)) - 0.045 : -Math.max(0.0225, Math.abs(p.getX(i)))); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, p.getY(i), v); }
  return new THREE.Vector4(x0 - 0.004, y0 - 0.004, x1 - x0 + 0.008, y1 - y0 + 0.008);
}
export const skinTime = { value: 0 };
/** What a gun material needs to wear a skin. */
export const skinUniforms = () => ({ skinA: { value: null }, skinB: { value: null }, skinBox: { value: new THREE.Vector4(0, 0, 1, 1) }, skinFx: { value: new THREE.Vector4() }, skinTrim: { value: new THREE.Vector4() } });
export function wear(uniforms, made) {
  const u = uniforms; if (!made) { u.skinFx.value.x = 0; return; }
  const L = LOOK[made.id]; u.skinA.value = made.a.texture; u.skinB.value = made.b.texture; u.skinBox.value.set(made.box.x, made.box.y, 1 / made.box.z, 1 / made.box.w); u.skinFx.value.set(1, L.glow || 0, L.shift || 0, L.move || 0); u.skinTrim.value.copy(L.trim);
}

/** Paints skins and keeps the ones in use. */
export class SkinShop {
  constructor(renderer) { this.r = renderer; this.made = new Map(); this.brush = {}; this.queue = []; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad); }
  /** Textures for gun w in design k, or null for the standard look. width: pixels along the gun. They can be used once `painted` is true; call finish() to paint what is waiting. */
  get(w, k, box, width) {
    const id = SKINS[k]?.id; if (!RECIPE[id]) return null; const key = `${w}/${id}/${width}`; let t = this.made.get(key); if (t) { this.made.delete(key); this.made.set(key, t); return t; }
    const W = Math.round(Math.min(width, box.z * 5200)), H = Math.max(8, Math.round(W * box.w / box.z)), rt = (x, y, colorSpace) => new THREE.WebGLRenderTarget(x, y, { colorSpace, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
    t = { id, w, box, a: rt(W, H, THREE.SRGBColorSpace), b: rt(Math.round(W * 0.7), Math.round(H * 0.7), THREE.NoColorSpace), painted: false, size: W * H }; this.made.set(key, t); this.queue.push(t); return t;
  }
  brushes(id) { return this.brush[id] ??= [COLOR, SURFACE].map(end => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: HEAD(id) + end, uniforms: { box: { value: null }, px: { value: 0 }, art: { value: null } }, depthTest: false, depthWrite: false, toneMapped: false })); }
  /** Gets every design ready to paint, so trying them on is instant and matches do not stutter when a new one turns up. Each brush is tried once, because the first stroke is the slow one. */
  prepare() { return this.ready ??= this.compile(Object.keys(RECIPE)).then(async () => {
    const R = this.r, rt = [THREE.SRGBColorSpace, THREE.NoColorSpace].map(colorSpace => new THREE.WebGLRenderTarget(4, 4, { colorSpace, depthBuffer: false }));
    for (const id of Object.keys(RECIPE)) { await new Promise(r => requestAnimationFrame(r)); const old = R.getRenderTarget(); this.brushes(id).forEach((m, i) => { m.uniforms.box.value ??= new THREE.Vector4(0, 0, 1, 0.3); m.uniforms.px.value ||= 0.01; this.quad.material = m; R.setRenderTarget(rt[i]); R.render(this.scene, this.cam); }); R.setRenderTarget(old); }
    rt.forEach(t => t.dispose());
  }); }
  compile(ids) {
    const R = this.r, rt = [THREE.SRGBColorSpace, THREE.NoColorSpace].map(colorSpace => new THREE.WebGLRenderTarget(4, 4, { colorSpace, depthBuffer: false })), old = R.getRenderTarget();
    const jobs = rt.map((t, i) => { const g = new THREE.Group(); for (const id of ids) g.add(new THREE.Mesh(this.quad.geometry, this.brushes(id)[i])); R.setRenderTarget(t); return R.compileAsync(g, this.cam); }); R.setRenderTarget(old);
    return Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 15000))]).catch(e => console.warn(e)).finally(() => rt.forEach(t => t.dispose()));
  }
  /** Prepares all waiting designs side by side, then paints them. gently: one per picture, so a match does not stutter when many soldiers arrive. */
  async finish(gently) {
    if (!this.queue.length) return; const list = this.queue.splice(0), R = this.r; await this.compile([...new Set(list.map(t => t.id))]);
    for (const t of list) {
      if (gently) await new Promise(r => requestAnimationFrame(r)); const old = R.getRenderTarget(), art = t.id === 'koi' ? koiArt(t.a.width, t.a.height, t.box, t.w) : null;
      this.brushes(t.id).forEach((m, i) => { const rt = i ? t.b : t.a; m.uniforms.box.value = t.box; m.uniforms.px.value = t.box.z / rt.width; m.uniforms.art.value = art; this.quad.material = m; R.setRenderTarget(rt); R.render(this.scene, this.cam); }); R.setRenderTarget(old); art?.dispose(); t.painted = true; t.then?.forEach(f => f()); t.then = null;
    }
  }
  /** Drops the designs that were used longest ago. inUse tells which must stay. */
  tidy(max, inUse) { for (const [k, t] of this.made) { if (this.made.size <= max) return; if (!t.painted || inUse(t)) continue; t.a.dispose(); t.b.dispose(); this.made.delete(k); } }
}
