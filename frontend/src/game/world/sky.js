// Daylight sky: colour bands plus real 3D clouds, drawn once into a cube map when a map loads.
import * as THREE from 'three';

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), clamp = v => Math.max(0, Math.min(1, v));
/** Sky brightness in a direction, without clouds. The light baker uses this; the shader below must match it. */
export function skyColor(s, x, y, z) {
  if (y < 0) return s.ground;
  const c = mix(s.horizon, s.mid, 1 - Math.exp(-y * 6)), t = clamp((y - 0.12) / 0.75);
  return mix(c, s.zenith, t * t * (3 - 2 * t));
}
const vertexShader = 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }';
const fragmentShader = `
  precision highp sampler3D;
  varying vec3 d; uniform sampler3D N; uniform vec3 sun, sunCol, zenith, mid, horizon, ground, shadow; uniform float cover, disc, seed, steps, scale, night;
  float sh(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
  float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return texture(N,(i+f+.5)/32.).r; }
  float fbm(vec3 p, int o){ float a=.5,s=0.,t=0.; for(int i=0;i<o;i++){ s+=a*n(p); t+=a; p=p*2.03+vec3(7.1,3.7,5.3); a*=.52; } return s/t; }
  // cumulus: flat bottoms, billowing tops
  float dens(vec3 p, int o){ float h=(p.y-1.5)/1.25; if(h<0.||h>1.) return 0.; vec3 q=p*scale+vec3(seed,0.,seed*1.7);
    float big=smoothstep(.5-cover*.5,.86-cover*.3,fbm(q*.55,3)); if(big<.02) return 0.;
    float b=fbm(q*2.1+vec3(0.,h*.4,0.),o), shape=smoothstep(0.,.12,h)*smoothstep(1.,.25,h/max(.15,big));
    return clamp((b*1.15+big*.62-1.02)*shape*5.5,0.,1.); }
  void main(){
    vec3 v=normalize(d); float y=max(v.y,0.), s=max(dot(v,sun),0.);
    vec3 c=mix(horizon,mid,1.-exp(-y*6.)); c=mix(c,zenith,smoothstep(.12,.87,y));
    c+=sunCol*(pow(s,6.)*.05+pow(s,48.)*.12)*(1.-smoothstep(0.,1.,y)*.4);
    if(night>0.){ vec3 g=v*150., i=floor(g), f=fract(g)-.5; float k=sh(i); c+=vec3(.8,.88,1.)*step(.988,k)*smoothstep(.32,.0,length(f))*(k-.985)*90.*smoothstep(.02,.3,y)*night; }
    float T=1.; vec3 L=vec3(0.);
    if(v.y>.035){
      float t0=1.5/v.y, t1=min(2.75/v.y,t0+7.), dt=(t1-t0)/steps, t=t0+dt*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*.9;
      float g=.42+.5*pow(s,5.)*1.6;
      for(float i=0.;i<steps;i++){ vec3 p=v*t; float a=dens(p,5);
        if(a>.01){ float sh=0.; for(float k=1.;k<4.;k++) sh+=dens(p+sun*k*k*.055,4)*(.05+.05*k);
          float beer=exp(-sh*7.5), powder=1.-exp(-a*3.); float h=(p.y-1.5)/1.25;
          vec3 col=sunCol*(beer*g*(.55+.45*powder)*1.55+.12)*(1.-.72*night)+mix(shadow,mid*1.25,h)*(.55+.45*h);
          float al=1.-exp(-a*dt*9.); L+=T*al*col; T*=1.-al; if(T<.02) break; }
        t+=dt; }
      float far=smoothstep(.035,.2,v.y); T=mix(1.,T,far); L=mix(vec3(0.),L,far);
    }
    c=c*T+L;
    if(night>0.){ float m=smoothstep(.9958,.9961,s); vec3 q=v*9.; c=mix(c,sunCol*(1.6+1.2*fbm(q*1.4,4)-.7*smoothstep(.45,.6,fbm(q*.8+3.,3))),m*T*disc); c+=sunCol*T*disc*pow(s,160.)*.4; }
    else c+=sunCol*T*disc*(smoothstep(.99955,.99985,s)*14.+pow(s,1400.)*1.6+pow(s,220.)*.35);
    if(v.y<0.) c=mix(horizon*.96,ground,smoothstep(0.,-.12,v.y));
    gl_FragColor=vec4(c*GAIN,1.);
  }`;
let noise3;
function noiseTexture() {
  if (noise3) return noise3; let s = 9; const n = 32, a = new Uint8Array(n ** 3); for (let i = 0; i < a.length; i++) { s = (s * 48271) % 2147483647; a[i] = s % 256; }
  const t = noise3 = new THREE.Data3DTexture(a, n, n, n); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
const V = a => new THREE.Vector3(...a);
/** Returns { background, env }: the visible sky (stored at half brightness) and the soft copy used for reflections. */
export function paintSky(renderer, s, sunDir, size) {
  const c = s.clouds || {}, uniforms = { N: { value: noiseTexture() }, sun: { value: sunDir }, sunCol: { value: V(s.glow) }, zenith: { value: V(s.zenith) }, mid: { value: V(s.mid) }, horizon: { value: V(s.horizon) }, ground: { value: V(s.ground) }, shadow: { value: V(c.shadow || [0.52, 0.6, 0.72]) }, cover: { value: c.cover ?? 0.5 }, seed: { value: c.seed ?? 1 }, scale: { value: c.scale ?? 1 }, steps: { value: size > 600 ? 26 : 18 }, disc: { value: 1 }, night: { value: s.night || 0 } };
  const shot = (px, gain, opt) => {
    const cube = new THREE.WebGLCubeRenderTarget(px, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, ...opt }), scene = new THREE.Scene();
    const m = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: `#define GAIN ${gain}\n` + fragmentShader, side: THREE.BackSide, toneMapped: false }), ball = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), m);
    scene.add(ball); new THREE.CubeCamera(0.1, 50, cube).update(renderer, scene); m.dispose(); ball.geometry.dispose(); return cube;
  };
  const background = shot(size, '.5', { colorSpace: THREE.SRGBColorSpace }).texture;
  uniforms.disc.value = 0; uniforms.steps.value = 12; // the sun itself is a light, so it stays out of the reflections
  const soft = shot(128, '1.', { type: THREE.HalfFloatType }), pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(soft.texture).texture; soft.dispose(); pm.dispose();
  return { background, env };
}
