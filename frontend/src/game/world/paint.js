// Surface textures, painted by the graphics card when a map loads: colour, plus normal and roughness in one texture.
// Each recipe fills c (colour as seen on screen), h (height in metres) and r (roughness) for u in 0..1, and must repeat at the edges.
import * as THREE from 'three';

const LIB = `
  precision highp float; precision highp int;
  uint pcg(uint v){ uint s=v*747796405u+2891336453u, w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
  float h2(ivec2 i, int per, int seed){ i=(i+per*4)%per; return float(pcg(uint(i.x)+pcg(uint(i.y)+uint(seed)*7919u)))/4294967295.; }
  float vn(vec2 p, int per, int seed){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i,per,seed),h2(i+ivec2(1,0),per,seed),f.x),mix(h2(i+ivec2(0,1),per,seed),h2(i+ivec2(1),per,seed),f.x),f.y); }
  float fbm(vec2 u, int per, int oct, int seed){ float a=.5,s=0.,t=0.; for(int k=0;k<oct;k++){ s+=a*vn(u*float(per),per,seed+k); t+=a; per*=2; a*=.55; } return s/t; }
  // noise stretched along x, for wood grain and brushed steel
  float grain(vec2 u, int px, int py, int seed){ vec2 p=u*vec2(px,py); ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*(3.-2.*f); ivec2 P=ivec2(px,py);
    #define G(o) (float(pcg(uint((i.x+o.x+px)%px)+pcg(uint((i.y+o.y+py)%py)+uint(seed)*7919u)))/4294967295.)
    return mix(mix(G(ivec2(0)),G(ivec2(1,0)),f.x),mix(G(ivec2(0,1)),G(ivec2(1)),f.x),f.y); }
  // cracked-earth cells: x distance to the edge, y cell number 0..1, z distance to the centre
  vec3 cells(vec2 u, int per, int seed, float jit){ vec2 p=u*float(per); ivec2 b=ivec2(floor(p)); vec2 f=fract(p); float md=9.; vec2 mr; ivec2 mg; float id=0.;
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ ivec2 g=ivec2(i,j); vec2 o=vec2(h2(b+g,per,seed),h2(b+g,per,seed+9))*jit+.5*(1.-jit); vec2 r=vec2(g)+o-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; id=h2(b+g,per,seed+17); } }
    float e=9.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ ivec2 g=mg+ivec2(i,j); vec2 o=vec2(h2(b+g,per,seed),h2(b+g,per,seed+9))*jit+.5*(1.-jit); vec2 r=vec2(g)+o-f; if(dot(mr-r,mr-r)>1e-5) e=min(e,dot(.5*(mr+r),normalize(r-mr))); }
    return vec3(e,id,sqrt(md)); }
  float line(float x, float w){ return smoothstep(w,w*.35,x); }
  // distance to the nearest joint of a grid of n cells
  float joint(vec2 u, float n){ vec2 f=abs(fract(u*n-.5)-.5); return min(f.x,f.y)/n; }
`;
const RECIPES = {
  // white-washed wall, 4 m
  plaster: `float a=fbm(u,4,6,1), b=fbm(u,16,5,20), g=vn(u*512.,512,40), cr=abs(fbm(u,5,6,60)-.5); float crack=line(cr,.0035)*step(.62,fbm(u,3,3,70));
    h=a*.012+b*.0045+g*.0004-crack*.003; float st=smoothstep(.55,.8,fbm(u*vec2(1.,1.),6,5,90)); c=vec3(.955,.95,.935)*(.93+.08*b)*(1.-st*vec3(.025,.04,.07))*(1.-crack*.25); r=.88+.1*g;`,
  // irregular flagstones with painted joints, 5 m
  flag: `vec2 w=u+(vec2(fbm(u,8,3,5),fbm(u,8,3,8))-.5)*.03; vec3 v=cells(w,9,3,.82); float s=smoothstep(.055,.1,v.x), n=fbm(u,24,5,11), g=vn(u*400.,400,3);
    vec3 st=mix(vec3(.50,.47,.43),vec3(.70,.66,.59),v.y); st=mix(st,vec3(.56,.57,.58),step(.7,fract(v.y*7.3))*.7); st*=.8+.4*n; vec3 gr=vec3(.90,.89,.86)*(.86+.2*fbm(u,40,3,31));
    c=mix(gr,st,s); h=s*.007+n*.003*s+g*.0006; r=mix(.95,.72+.2*n,s);`,
  // dressed stone blocks, 4 m
  sandstone: `float row=floor(u.y*8.), off=mod(row,2.)*.5+h2(ivec2(row,3),8,5)*.18; vec2 q=vec2(u.x*4.+off,u.y*8.); ivec2 id=ivec2(floor(q)); vec2 f=fract(q); vec2 e=min(f,1.-f)*vec2(1.,.5); float d=min(e.x,e.y);
    float k=float(pcg(uint((id.x+4)%4)+pcg(uint(id.y)+77u)))/4294967295., k2=fract(k*13.7); float n=fbm(u,16,6,2), g=vn(u*420.,420,3), ch=grain(u.yx,128,24,int(k*4.)); float s=smoothstep(.004,.02,d+(n-.5)*.012);
    vec3 a=mix(vec3(.80,.60,.38),vec3(.90,.72,.49),k); a=mix(a,vec3(.86,.62,.44),step(.72,k2)*.6); a*=.8+.38*n; float w=smoothstep(.55,.85,fbm(u,6,5,50)); a*=1.-w*vec3(.06,.12,.17);
    c=mix(vec3(.50,.37,.24),a,s); h=s*.009+n*.006+ch*.0012+g*.0008+k*.002; r=.86+.12*g;`,
  // wind-blown sand, 8 m
  sand: `float n=fbm(u,5,6,4), g=vn(u*900.,900,3), w=fbm(u,4,4,9), rp=sin((u.y*46.+w*7.)*6.2832), m=smoothstep(.35,.65,fbm(u,3,4,33)); h=n*.03+rp*.0045*m+g*.0012;
    c=mix(vec3(.80,.63,.42),vec3(.90,.75,.54),n)*(.88+.2*g)*(1.+rp*.025*m); float p=smoothstep(.8,.86,vn(u*170.,170,8)); c=mix(c,vec3(.58,.46,.34),p*.55); h+=p*.004; r=.95;`,
  // polished marble tiles with small inlays, 2 m
  marble: `float j=joint(u,4.); vec2 t=floor(u*4.); float k=h2(ivec2(t),4,3); vec2 p=u+k*3.; float v1=abs(fbm(u+vec2(fbm(u,4,5,int(k*9.)),0.)*.12,4,6,int(k*7.))-.5), v2=abs(fbm(u,9,5,21)-.5);
    c=vec3(.93,.915,.885)*(.93+.08*k); c=mix(c,vec3(.60,.59,.60),line(v1,.03)*.42+line(v2,.014)*.22); vec2 q=abs(fract(u*4.-.5)-.5)/4.; float dm=q.x+q.y; c=mix(c,vec3(.10,.09,.09),smoothstep(.0215,.0195,dm)); c=mix(c,vec3(.62,.16,.09),smoothstep(.0135,.0115,dm));
    float g=line(j,.0022)*step(.021,dm); c*=1.-g*.45; h=-g*.0025+vn(u*8.,8,2)*.0006; r=.2+.12*fbm(u,12,4,8)+g*.5;`,
  // planks, 2 m, twelve boards
  wood: `float b=floor(u.y*12.), f=fract(u.y*12.); float k=h2(ivec2(b,2),12,4), e=min(f,1.-f)/12.; float g=grain(vec2(fract(u.x+k),u.y),6,240,int(b)), g2=grain(vec2(fract(u.x+k*3.),u.y),14,520,3); float gap=line(e,.0035);
    float end=abs(fract(u.x+k*.93)-.5); float cut=line(abs(end-.5+.0),.0016); vec3 a=mix(vec3(.50,.32,.185),vec3(.68,.46,.28),k); a*=.72+.42*g+.14*g2; c=mix(a,vec3(.10,.065,.04),max(gap,cut)); float nail=smoothstep(.0045,.003,length(vec2(abs(end-.5+.02)-.0,(abs(f-.5)-.28)/12.))); c=mix(c,vec3(.2,.19,.18),nail);
    h=-max(gap,cut)*.006+g*.0016+k*.0012; r=.62+.24*g;`,
  // large terrace slabs, 4 m
  paver: `vec2 t=floor(u*4.); float k=h2(ivec2(t),4,6), j=joint(u,4.), n=fbm(u,20,5,3), g=vn(u*640.,640,3), g2=vn(u*300.,300,4), s=line(j,.004); c=mix(vec3(.70,.685,.65),vec3(.80,.785,.745),k)*(.88+.2*n)*(.93+.12*g); c=mix(c,vec3(.46,.44,.41),smoothstep(.82,.9,g2)*.35);
    float st=smoothstep(.58,.8,fbm(u,5,5,44)); c*=1.-st*.12; c*=1.-s*.5; h=-s*.006+n*.0016+g*.0005+k*.0014; r=.84+.1*g-st*.1;`,
  // cast concrete panels, 4 m
  concrete: `float j=joint(u,2.), a=fbm(u,4,6,2), g=vn(u*512.,512,3); vec2 q=abs(fract(u*4.)-.5)/4.; float hole=smoothstep(.013,.0105,length(q)), s=line(j,.0045); float pit=smoothstep(.86,.92,vn(u*150.,150,9)), dr=smoothstep(.5,.85,grain(u.yx,5,64,8))*smoothstep(.4,.7,fbm(u,4,3,12));
    c=vec3(.71,.70,.67)*(.82+.3*a)*(.95+.1*g); c*=1.-.4*max(s,hole)-pit*.14-dr*.13; h=-max(s,hole)*.008-pit*.0015+a*.003; r=.9;`,
  // dockside slabs, 8 m
  yard: `float j=joint(u,2.), a=fbm(u,5,6,2), g=vn(u*700.,700,3), g2=vn(u*330.,330,4), cr=line(abs(fbm(u,6,7,30)-.5),.0032)*step(.5,fbm(u,3,3,31)), st=smoothstep(.6,.76,fbm(u,4,5,40)), s=line(j,.0028);
    c=vec3(.60,.585,.555)*(.8+.36*a)*(.86+.24*g); c=mix(c,vec3(.75,.72,.67),smoothstep(.8,.92,g2)*.4); c*=1.-s*.5-cr*.42-st*.2; h=-s*.009-cr*.005+g*.0014+a*.004; r=.93-st*.32;`,
  // ribbed container steel, 4 m; white, tinted by the box colour
  container: `float x=fract(u.x*16.), rib=smoothstep(.06,.2,x)-smoothstep(.52,.66,x), a=fbm(u,6,6,3), g=vn(u*400.,400,3), rs=smoothstep(.66,.82,fbm(u,5,6,14)*.75+g*.12+.06), dr=smoothstep(.55,.9,grain(u.yx,4,90,5))*.5;
    c=vec3(.94)*(.86+.16*a)*(1.-(1.-rib)*.09)*(1.-dr*.14); c=mix(c,vec3(.36,.17,.09),rs*.75); h=rib*.034+g*.0004-rs*.001; r=.46+rs*.4+a*.12;`,
  // painted cladding, 4 m
  panel: `float x=fract(u.x*16.), rib=smoothstep(.0,.03,x)-smoothstep(.13,.16,x), y=abs(fract(u.y*2.-.5)-.5)/2., s=line(y,.003), a=fbm(u,5,6,7), g=vn(u*400.,400,3), rs=smoothstep(.7,.86,fbm(u,5,6,19)*.8+g*.12); c=vec3(.80,.83,.82)*(.86+.2*a); c=mix(c,vec3(.42,.24,.14),rs*.55); c*=1.-s*.4; h=rib*.014-s*.005; r=.5+.2*a+rs*.3;`,
  steel: `float a=fbm(u,6,5,3), b=grain(u,8,256,5), sc=smoothstep(.93,.99,grain(u.yx,5,200,6)); c=vec3(.70,.705,.71)*(.78+.4*a)*(.94+.1*b); c+=sc*.05; h=b*.0003+a*.0006; r=.4+.3*a-.1*sc;`,
  // tread plate, 1.2 m
  grate: `vec2 q=fract(u*10.), z=q-.5; float alt=mod(floor(u.x*10.)+floor(u.y*10.),2.); vec2 d=alt<.5?vec2(z.x+z.y,z.x-z.y):vec2(z.x-z.y,z.x+z.y); float t=smoothstep(.2,.1,abs(d.x))*smoothstep(.66,.5,abs(d.y)), a=fbm(u,6,5,3), g=vn(u*200.,200,3); c=vec3(.60,.60,.585)*(.75+.4*a)*(.95+.1*g)+t*.12; h=t*.0035+g*.0002; r=.56-t*.18+.1*a;`,
  // wooden crate, one face per tile
  crate: `vec2 m=min(u,1.-u); float e=min(m.x,m.y), fr=step(e,.1), dg=step(abs(u.x-u.y),.068), pl=max(fr,dg); bool up=fr>.5&&m.x<.1; float g=up?grain(u.yx,5,170,3):grain(u,5,170,8), bd=fract(u.y*7.), gap=(1.-pl)*line(min(bd,1.-bd)/7.,.006); float ed=(line(abs(e-.1),.006)+line(abs(abs(u.x-u.y)-.068),.007)*(1.-fr));
    c=vec3(.72,.52,.32)*(.66+.52*g)*(pl>.5?1.:.8); c*=1.-gap*.7-min(ed,1.)*.42; vec2 n=abs(m-.05); float nail=smoothstep(.011,.008,length(m-vec2(.05)))+smoothstep(.009,.006,length(vec2(min(abs(m.x-.05),1.),mod(u.y+.0,.25)-.125))); c=mix(c,vec3(.24,.22,.2),min(nail,1.)*.8); h=pl*.018-gap*.008+g*.0016; r=.82;`,
  burlap: `vec2 q=u*56.; float w=.5+.5*sin(q.x*6.2832)*sin(q.y*6.2832), a=fbm(u,5,5,3); c=vec3(.71,.62,.45)*(.74+.34*a)*(.86+.2*w); h=w*.0022+a*.004; r=.96;`,
  // woven cloth with soft folds, 2 m; white, tinted
  cloth: `vec2 q=u*180.; float w=.5+.25*(sin(q.x*6.2832)+sin(q.y*6.2832)), a=fbm(u,4,4,3); c=vec3(.93)*(.9+.12*a)*(.94+.08*w); h=a*.03+w*.0006; r=.93;`,
  // clipped lawn, 2 m
  turf: `float a=fbm(u,5,5,3), b=vn(u*vec2(210.),210,4), d=vn(u*vec2(430.),430,6), e=vn((u+vec2(d,b)*.006)*260.,260,9); c=mix(vec3(.16,.30,.07),vec3(.40,.56,.17),.25+.45*e+.3*a)*(.62+.6*d); h=(b*.5+d*.5+e)*.013+a*.01; r=.94;`,
  // cliff rock, 8 m
  rock: `float a=fbm(u,4,7,3), b=abs(fbm(u,7,6,13)-.5)*2., d=abs(fbm(u+a*.05,13,6,23)-.5)*2.; float cr=line(b,.09); h=a*.12+d*.035-cr*.05; c=mix(vec3(.55,.47,.38),vec3(.80,.73,.63),a*.75+d*.35)*(1.-cr*.38); c*=.86+.2*vn(u*300.,300,5); r=.94;`,
  // carved stone lattice, 1 m
  lattice: `vec2 q=u*6.; vec2 s=vec2(1.,1.); vec2 f=fract(q)-.5; float d=length(f), st=max(abs(f.x),abs(f.y)), o=max((abs(f.x)+abs(f.y))*.7071,st); float hole=smoothstep(.36,.33,o), dot2=smoothstep(.17,.145,length(fract(q+.5)-.5)); float k=max(hole,dot2), n=fbm(u,12,5,3); float fr=step(min(min(u.x,1.-u.x),min(u.y,1.-u.y)),.035); k*=1.-fr;
    c=mix(vec3(.90,.72,.50)*(.84+.3*n),vec3(.11,.07,.045),k); h=-k*.03+n*.002; r=.9;`,
  // tower windows, 8 m: four bays, two floors
  facade: `vec2 q=u*vec2(4.,2.), f=fract(q); float mx=line(min(f.x,1.-f.x),.05), my=smoothstep(.2,.17,f.y); float k=h2(ivec2(floor(q)),4,3); float fr=max(mx,my); c=mix(mix(vec3(.30,.46,.58),vec3(.55,.70,.78),k*.6+.4*f.y),vec3(.86,.87,.87),fr); h=fr*.03; r=mix(.1,.7,fr);`,
  // lit windows of a night tower, 24 m: twelve bays, eight floors
  city: `vec2 q=u*vec2(12.,8.), f=fract(q); ivec2 id=ivec2(floor(q)); float k=h2(id*ivec2(1,1),24,4), k2=h2(id.yx+3,24,9), fl=h2(ivec2(id.y,1),24,2); float w=smoothstep(.06,.12,f.x)*smoothstep(.94,.88,f.x)*smoothstep(.16,.24,f.y)*smoothstep(.9,.82,f.y); float on=step(.62-fl*.35,k); vec3 lamp=mix(vec3(1.,.72,.38),vec3(.55,.8,1.),step(.72,k2)); lamp=mix(lamp,vec3(1.,.35,.75),step(.95,k2)); c=vec3(.035,.04,.075)+w*(on*lamp*(.35+.65*k2)+vec3(.03,.045,.08)); h=0.; r=.5;`,
  // knotted carpet, one per face
  carpet: `vec2 m=min(u,1.-u)*vec2(1.6,1.); float e=min(m.x,m.y); vec2 z=abs(u-.5)*vec2(1.6,1.); float w=vn(u*vec2(420.),420,3); vec3 red=vec3(.52,.08,.06), nav=vec3(.07,.10,.24), cre=vec3(.86,.74,.52), gold=vec3(.80,.52,.16);
    c=red; float dm=abs(z.x*.8+z.y-.36); c=mix(c,nav,step(z.x*.8+z.y,.36)); c=mix(c,gold,step(dm,.016)); float md=length(u*vec2(1.6,1.)-vec2(.8,.5)); c=mix(c,cre,step(md,.13)); c=mix(c,red,step(md,.095)); c=mix(c,gold,step(md,.035)); vec2 p=fract(u*vec2(16.,10.))-.5; c=mix(c,cre,step(abs(p.x)+abs(p.y),.16)*step(.36+.02,z.x*.8+z.y)*step(.16,e)*.8);
    c=mix(c,nav,step(e,.13)*step(.03,e)); vec2 b=fract(u*vec2(24.,15.))-.5; c=mix(c,cre,step(abs(b.x)+abs(b.y),.3)*step(e,.115)*step(.045,e)); c=mix(c,cre,step(abs(e-.13),.007)+step(abs(e-.03),.006)); c*=.72+.42*w; h=w*.003; r=.97;`,
};
/** Metres covered by one repeat, which sets how strong the bumps look. */
const SPAN = { plaster: 4, flag: 5, sandstone: 4, sand: 8, marble: 2, wood: 2, paver: 4, concrete: 4, yard: 8, container: 4, panel: 4, steel: 2, grate: 1.2, crate: 1.3, burlap: 1, cloth: 2, turf: 2, rock: 8, lattice: 1, facade: 8, carpet: 2.4, city: 24 };

const vertexShader = 'varying vec2 vu; void main(){ vu=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Painter {
  constructor(renderer, size, aniso) { this.r = renderer; this.size = size; this.aniso = aniso; this.made = {}; this.queue = []; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad); }
  draw(size, colorSpace, body) {
    const rt = new THREE.WebGLRenderTarget(size, size, { colorSpace, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: this.aniso });
    this.queue.push([rt, new THREE.ShaderMaterial({ vertexShader, fragmentShader: LIB + body, depthTest: false, depthWrite: false, toneMapped: false })]); return rt.texture;
  }
  /** Paints everything asked for so far. All shaders are built side by side first, which is several times faster than one by one. */
  async finish() {
    const list = this.queue.splice(0), R = this.r; if (!list.length) return;
    const jobs = [THREE.SRGBColorSpace, THREE.NoColorSpace].map(space => { const own = list.filter(([rt]) => rt.texture.colorSpace === space), all = new THREE.Group(); if (!own.length) return null; for (const [, m] of own) all.add(new THREE.Mesh(this.quad.geometry, m)); const old = R.getRenderTarget(); R.setRenderTarget(own[0][0]); const job = R.compileAsync(all, this.cam); R.setRenderTarget(old); return job; });
    await Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 15000))]).catch(e => console.warn(e));
    const old = R.getRenderTarget(); for (const [rt, m] of list) { this.quad.material = m; R.setRenderTarget(rt); R.render(this.scene, this.cam); m.dispose(); } R.setRenderTarget(old);
  }
  /** { map, normalMap }: normalMap holds the bump direction in rgb and roughness in alpha. */
  get(name) {
    if (this.made[name]) return this.made[name];
    const surf = `varying vec2 vu; void surf(vec2 u, out vec3 c, out float h, out float r){ c=vec3(1.); h=0.; r=.9; ${RECIPES[name]} }`, size = ['burlap', 'steel', 'grate', 'cloth', 'crate', 'facade', 'lattice', 'carpet'].includes(name) ? this.size / 2 : this.size, px = (1 / size).toFixed(8);
    const made = this.made[name] = { map: this.draw(size, THREE.SRGBColorSpace, surf + 'void main(){ vec3 c; float h,r; surf(vu,c,h,r); gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(2.2)),1.); }') }; let bump;
    // painted only if the quality level asks for it
    Object.defineProperty(made, 'normalMap', { get: () => bump ??= this.draw(size, THREE.NoColorSpace, surf + `void main(){ vec3 c; float h,r,a,b,q; surf(vu,c,h,r); surf(vu+vec2(${px},0.),c,a,q); surf(vu+vec2(0.,${px}),c,b,q); vec3 n=normalize(vec3(h-a,h-b,${(SPAN[name] / size).toFixed(8)})); gl_FragColor=vec4(n*.5+.5,clamp(r,0.,1.)); }`) });
    made.dispose = () => { made.map.dispose(); bump?.dispose(); };
    return made;
  }
  dispose() { this.quad.geometry.dispose(); }
}
export const SURFACES = Object.keys(RECIPES);
