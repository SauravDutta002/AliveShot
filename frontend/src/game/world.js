import * as THREE from 'three';
import { harbor } from '../shared/harbor.js';
import { decalAtlas } from './textures.js';

const SUN = new THREE.Vector3(-0.52, 0.5, -0.46).normalize();
const V = THREE.Vector3;

/** Collects quads and prisms into one buffer per material: the whole level is about a dozen draw calls. */
export class Bucket {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  quad(a, b, c, d, n, uv, col, col2 = col) {
    const s = this.p.length / 3;
    this.p.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++) this.n.push(...n);
    this.u.push(...uv); this.c.push(...col, ...col, ...col2, ...col2);
    this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  /** tile = metres per texture repeat; 0 = stretch one tile over each face. */
  box(x0, y0, z0, x1, y1, z1, tile, col = [1, 1, 1]) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, f = v => v / tile;
    const uv = (a0, b0, a, b) => (tile ? [f(a0), f(b0), f(a0 + a), f(b0), f(a0 + a), f(b0 + b), f(a0), f(b0 + b)] : [0, 0, 1, 0, 1, 1, 0, 1]);
    const lo = y0 < 0.02 ? col.map(v => v * 0.72) : col; // grime near the ground
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], uv(x0, y0, w, h), lo, col);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], uv(-x1, y0, w, h), lo, col);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], uv(-z1, y0, d, h), lo, col);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], uv(z0, y0, d, h), lo, col);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], uv(x0, -z1, w, d), col);
    if (y0 > 0.02) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], uv(x0, z0, w, d), col);
  }
  geo(g, m, col) { // append any three geometry
    g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m);
    const s = this.p.length / 3, n = g.attributes.position.count;
    for (const v of g.attributes.position.array) this.p.push(v);
    for (const v of g.attributes.normal.array) this.n.push(v);
    for (const v of g.attributes.uv.array) this.u.push(v);
    for (let i = 0; i < n; i++) { this.c.push(...col); this.i.push(s + i); }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); return g;
  }
}
export const rgb = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(sx, sy, sz));

const skyShader = {
  vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
    varying vec3 d; uniform vec3 sun;
    float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
    void main(){
      vec3 v = normalize(d); float y = max(v.y, 0.), s = max(dot(v, sun), 0.);
      vec3 zen = vec3(.09,.23,.42), mid = vec3(.36,.52,.62), hor = vec3(1.02,.66,.40);
      vec3 c = mix(hor, mid, smoothstep(0.,.26,y)); c = mix(c, zen, smoothstep(.18,.85,y));
      float near = pow(s, 3.); c += vec3(1.,.42,.12)*near*.42*(1.-smoothstep(0.,.65,y));
      vec2 p = v.xz/(v.y+.14)*1.15; float k = fbm(p + fbm(p*1.7)*.8);
      float cov = smoothstep(.46,.78,k) * smoothstep(.015,.2,v.y);
      float lit = smoothstep(.4,.9, fbm(p*1.0 + sun.xz*.35 + fbm(p*1.7)*.8));
      vec3 cl = mix(vec3(1.35,.86,.58), vec3(.44,.42,.50), lit); cl += vec3(1.1,.6,.25)*pow(s,6.)*(1.-lit);
      c = mix(c, cl, cov*.88);
      c += vec3(1.,.78,.5)*(pow(s,900.)*28. + pow(s,60.)*.7);
      if (v.y < 0.) c = mix(hor*.62, vec3(.16,.2,.22), smoothstep(0.,-.25,v.y));
      gl_FragColor = vec4(c, 1.);
    }`,
};

/** Bakes a painted sky into a cube map, used as the background and for reflections. */
export function bakeSky(renderer, shader, sun) {
  const cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), sky = new THREE.Scene();
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ ...shader, uniforms: { sun: { value: sun } }, side: THREE.BackSide, toneMapped: false })));
  new THREE.CubeCamera(0.1, 50, cube).update(renderer, sky);
  return { background: cube.texture, env: new THREE.PMREMGenerator(renderer).fromCubemap(cube.texture).texture };
}
/** Adds the merged level geometry to the scene. Returns the depth-only copies. */
export function addMeshes(scene, near, far, mats) {
  // depth-only copies drawn first, so hidden surfaces never pay for lighting
  const depth = [], depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false }), pre = m => { const d = new THREE.Mesh(m.geometry, depthOnly); d.renderOrder = -10; d.matrixAutoUpdate = false; scene.add(d); depth.push(d); };
  for (const [set, close] of [[near, true], [far, false]]) for (const [k, b] of Object.entries(set)) {
    if (!b.i.length) continue;
    const mesh = new THREE.Mesh(b.build(), mats[k]); mesh.castShadow = close && k !== 'glow'; mesh.receiveShadow = close; mesh.matrixAutoUpdate = false; scene.add(mesh); pre(mesh);
  }
  return depth;
}
export function addPickups(scene, pickups) {
  return pickups.map(k => {
    const g = new THREE.Group(), hp = k.k === 'hp', col = hp ? 0x54d98c : 0xf2b63c;
    const m = new THREE.MeshStandardMaterial({ color: hp ? 0xe9e6dc : 0x4d5838, roughness: 0.6 }), gl = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.8) });
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.34, 0.34), m); b.castShadow = true; g.add(b);
    if (hp) { for (const [w, h] of [[0.2, 0.06], [0.06, 0.2]]) { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.36), gl); g.add(q); } }
    else for (const dx of [-0.12, 0, 0.12]) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.36), gl); q.position.x = dx; g.add(q); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, depthWrite: false })); ring.rotation.x = -Math.PI / 2;
    const holder = new THREE.Group(); holder.position.set(k.x, k.y, k.z); ring.position.y = 0.02; g.position.y = 0.6; holder.add(g, ring); scene.add(holder);
    holder.spin = g; return holder;
  });
}
/** What every map shares: quality switches for its lights, materials and shadows. */
export function controls(scene, sun, mats, lamps, depth) {
  return {
    /** Low quality: plain diffuse materials and no lamps. */
    setCheap(on) {
      if (on === !!this.cheap) return; this.cheap = on; lamps.forEach(l => { l.visible = !on; }); depth.forEach(d => { d.visible = !on; });
      scene.children.forEach(m => {
        if (!m.isMesh || !(m.material.isMeshStandardMaterial || m.userData.full) || !Object.values(mats).includes(m.userData.full || m.material)) return;
        const f = m.userData.full ??= m.material; m.material = on ? f.userData.cheap ??= new THREE.MeshLambertMaterial({ map: f.map, aoMap: f.aoMap, color: f.color, vertexColors: f.vertexColors, envMap: null }) : f;
      });
    },
    setShadow(size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } sun.castShadow = size > 0; },
  };
}

export function buildHarbor(renderer, T) {
  const { boxes, pickups } = harbor, scene = new THREE.Group();
  const std = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, vertexColors: true, metalness: 0, ...o });
  const mats = {
    container: std(T.container, { metalness: 0.25 }), concrete: std(T.concrete), panel: std(T.panel, { metalness: 0.2 }),
    steel: std(T.steel, { metalness: 0.55 }), grate: std(T.grate, { metalness: 0.45 }), crate: std(T.crate), burlap: std(T.burlap),
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true }),
  };
  const B = Object.fromEntries(Object.keys(mats).map(k => [k, new Bucket()]));
  const far = { concrete: new Bucket(), container: new Bucket(), paint: new Bucket(), glow: new Bucket() }; // scenery that casts no shadow
  const decals = new Bucket();

  // ---- sky and light ----
  const { background, env } = bakeSky(renderer, skyShader, SUN);
  const sun = new THREE.DirectionalLight(0xffc48a, 4.3);
  sun.position.copy(SUN).multiplyScalar(90); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 40, bottom: -40, near: 20, far: 170 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
  scene.add(sun, new THREE.HemisphereLight(0x9fc3e0, 0x8a6a4c, 0.55));

  // ---- level boxes ----
  const container = (bk, x0, y0, z0, x1, y1, z1, axis, hex, seed) => {
    const c = rgb(hex), t = c.map(v => v * 0.6), i = 0.05, q = 0.13, P = bk.paint, dark = [0.1, 0.1, 0.1];
    bk.container.box(x0 + i, y0 + 0.08, z0 + i, x1 - i, y1 - i, z1 - i, 4, c);
    for (const x of [x0, x1 - q]) for (const z of [z0, z1 - q]) P.box(x, y0, z, x + q, y1, z + q, 1, t);
    for (const y of [y0, y1 - q]) {
      for (const z of [z0, z1 - q]) P.box(x0, y, z, x1, y + q, z + q, 1, t);
      for (const x of [x0, x1 - q]) P.box(x, y, z0, x + q, y + q, z1, 1, t);
    }
    // corner castings and door hardware
    for (const x of [x0 - 0.01, x1 - 0.17]) for (const z of [z0 - 0.01, z1 - 0.17]) for (const y of [y0, y1 - 0.13]) P.box(x, y, z, x + 0.18, y + 0.14, z + 0.18, 1, dark);
    const e = seed % 2, L = axis === 'x';
    for (const k of [0.2, 0.42, 0.58, 0.8]) {
      const steel = [0.42, 0.42, 0.4];
      if (L) { const z = z0 + (z1 - z0) * k, x = e ? x1 - 0.05 : x0 + 0.01; P.box(x, y0 + 0.14, z - 0.02, x + 0.04, y1 - 0.14, z + 0.02, 1, steel); P.box(x, y0 + 1.05, z - 0.02, x + 0.045, y0 + 1.1, z + 0.24, 1, steel); }
      else { const x = x0 + (x1 - x0) * k, z = e ? z1 - 0.05 : z0 + 0.01; P.box(x - 0.02, y0 + 0.14, z, x + 0.02, y1 - 0.14, z + 0.04, 1, steel); P.box(x - 0.02, y0 + 1.05, z, x + 0.24, y0 + 1.1, z + 0.045, 1, steel); }
    }
    // stencilled line name on both long sides
    const row = seed % 6, v0 = 1 - (row * 170 + 165) / 1024, v1 = 1 - (row * 170 + 5) / 1024, len = Math.min(L ? x1 - x0 : z1 - z0, 6) * 0.72;
    const y = y0 + 1.75, h = len * 160 / 1024 / 2, col = [0.92, 0.9, 0.84], uv = [0, v0, 1, v0, 1, v1, 0, v1], o = -0.028;
    if (L) { const m = (x0 + x1) / 2, a = m - len / 2, b = m + len / 2;
      decals.quad([a, y - h, z1 + o], [b, y - h, z1 + o], [b, y + h, z1 + o], [a, y + h, z1 + o], [0, 0, 1], uv, col);
      decals.quad([b, y - h, z0 - o], [a, y - h, z0 - o], [a, y + h, z0 - o], [b, y + h, z0 - o], [0, 0, -1], uv, col);
    } else { const m = (z0 + z1) / 2, a = m - len / 2, b = m + len / 2;
      decals.quad([x1 + o, y - h, b], [x1 + o, y - h, a], [x1 + o, y + h, a], [x1 + o, y + h, b], [1, 0, 0], uv, col);
      decals.quad([x0 - o, y - h, a], [x0 - o, y - h, b], [x0 - o, y + h, b], [x0 - o, y + h, a], [-1, 0, 0], uv, col);
    }
  };
  const barrierShape = new THREE.Shape([[-0.3, 0], [0.3, 0], [0.3, 0.12], [0.13, 0.42], [0.09, 1.05], [-0.09, 1.05], [-0.13, 0.42], [-0.3, 0.12]].map(([x, y]) => new THREE.Vector2(x, y)));
  const hazard = (x0, z0, x1, z1, y) => B.paint.box(x0, y, z0, x1, y + 0.012, z1, 1, [0.85, 0.55, 0.06]);

  boxes.forEach((b, i) => {
    const a = [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1], P = B.paint;
    switch (b.m) {
      case 'clip': break;
      case 'container': container(B, ...a, b.axis, b.c, i); break;
      case 'crate': B.crate.box(...a, 0, [1, 1, 1]); break;
      case 'concrete': B.concrete.box(...a, 4); B.concrete.box(b.x0 - 0.06, b.y1, b.z0 - 0.06, b.x1 + 0.06, b.y1 + 0.14, b.z1 + 0.06, 4, [0.8, 0.8, 0.8]); break;
      case 'quay': B.concrete.box(...a, 4); hazard(b.x0, b.z1 - 0.12, b.x1, b.z1 + 0.012, b.y1); break;
      case 'step': B.grate.box(...a, 1.2); P.box(b.x0, b.y1 - 0.03, b.z0, b.x1, b.y1 + 0.004, b.z1, 1, [0.45, 0.32, 0.08]); B.grate.box(b.x0 + 0.03, b.y1, b.z0 + 0.03, b.x1 - 0.03, b.y1 + 0.007, b.z1 - 0.03, 1.2); break;
      case 'grate': B.grate.box(...a, 1.2); P.box(b.x0 - 0.02, b.y0 - 0.06, b.z0 - 0.02, b.x1 + 0.02, b.y0 + 0.08, b.z1 + 0.02, 1, [0.36, 0.25, 0.06]); break;
      case 'plate': case 'panel': case 'steel': B[b.m === 'plate' ? 'panel' : b.m].box(...a, b.m === 'steel' ? 2 : 4); break;
      case 'rail': {
        const L = b.axis === 'x', n = Math.max(1, Math.round((L ? b.w : b.d) / 1.4)), y = [0.5, 0.36, 0.06];
        for (let k = 0; k <= n; k++) { const x = L ? b.x0 + (b.w - 0.05) * k / n : b.x - 0.025, z = L ? b.z - 0.025 : b.z0 + (b.d - 0.05) * k / n; P.box(x, b.y0, z, x + 0.05, b.y1, z + 0.05, 1, y); }
        for (const h of [0.5, 0.96]) L ? P.box(b.x0, b.y0 + h, b.z - 0.025, b.x1, b.y0 + h + 0.045, b.z + 0.025, 1, y) : P.box(b.x - 0.025, b.y0 + h, b.z0, b.x + 0.025, b.y0 + h + 0.045, b.z1, 1, y);
        break;
      }
      case 'barrel': {
        const c = rgb(b.c);
        B.paint.geo(new THREE.CylinderGeometry(0.29, 0.29, b.h, 18), mat4(b.x, b.h / 2, b.z), c);
        for (const h of [0.03, 0.31, 0.62, 0.89]) B.paint.geo(new THREE.CylinderGeometry(0.31, 0.31, 0.035, 18), mat4(b.x, h, b.z), c.map(v => v * 0.7));
        break;
      }
      case 'barrier': {
        const L = b.axis === 'x', len = L ? b.w : b.d, n = 2;
        for (let k = 0; k < n; k++) {
          const g = new THREE.ExtrudeGeometry(barrierShape, { depth: len / n - 0.04, bevelEnabled: false }), off = -len / 2 + k * len / n + 0.02;
          B.concrete.geo(g, L ? mat4(b.x + off, 0, b.z, 0, Math.PI / 2, 0) : mat4(b.x, 0, b.z + off), [1.02, 1, 0.95]);
        }
        break;
      }
      case 'sandbag': {
        const L = b.axis === 'x', len = L ? b.w : b.d;
        for (let r = 0; r < 5; r++) {
          const n = Math.round(len / 0.6), sh = r % 2 ? 0.3 : 0;
          for (let k = 0; k < n; k++) for (const s of [-0.17, 0.17]) {
            const u = -len / 2 + 0.3 + k * (len - 0.6) / (n - 1) * (r % 2 ? 0.92 : 1) + sh * 0.3, j = Math.sin(k * 7 + r * 3 + s * 9 + i) * 0.05;
            const g = new THREE.SphereGeometry(1, 8, 5), sh2 = 0.86 + ((k * 5 + r * 3 + i) % 7) * 0.035;
            B.burlap.geo(g, L ? mat4(b.x + u, 0.11 + r * 0.2, b.z + s, 0, j, 0, 0.35, 0.135, 0.21) : mat4(b.x + s, 0.11 + r * 0.2, b.z + u, 0, j, 0, 0.21, 0.135, 0.35), [sh2, sh2, sh2]);
          }
        }
        break;
      }
      case 'machine': {
        const c = [0.16, 0.26, 0.24];
        P.box(b.x0 + 0.04, 0.12, b.z0 + 0.04, b.x1 - 0.04, b.y1 - 0.08, b.z1 - 0.04, 1, c); P.box(b.x0, 0, b.z0, b.x1, 0.14, b.z1, 1, [0.08, 0.08, 0.08]);
        P.box(b.x0, b.y1 - 0.1, b.z0, b.x1, b.y1, b.z1, 1, c.map(v => v * 1.3));
        for (let k = 0; k < 6; k++) for (const z of [b.z0 + 0.02, b.z1 - 0.035]) P.box(b.x0 + 0.2, 0.4 + k * 0.1, z, b.x0 + b.w * 0.55, 0.45 + k * 0.1, z + 0.015, 1, [0.05, 0.06, 0.06]);
        for (const z of [b.z0 + 0.025, b.z1 - 0.045]) { P.box(b.x1 - b.w * 0.36, 0.5, z, b.x1 - 0.15, 1, z + 0.02, 1, [0.5, 0.48, 0.4]); B.glow.box(b.x1 - b.w * 0.3, 0.85, z - 0.005, b.x1 - b.w * 0.3 + 0.06, 0.91, z + 0.03, 1, [0.3, 3, 0.8]); }
        break;
      }
      case 'truckbed': {
        B.steel.box(...a, 2, [0.6, 0.6, 0.6]);
        const s = b.flip ? -1 : 1;
        for (const dx of [-4.9, 0.6, 1.7, 3]) for (const dz of [-0.95, 0.95]) {
          P.geo(new THREE.CylinderGeometry(0.46, 0.46, 0.34, 20), mat4(b.x + dx * s, 0.46, b.z + dz, Math.PI / 2, 0, 0), [0.03, 0.03, 0.03]);
          P.geo(new THREE.CylinderGeometry(0.24, 0.24, 0.37, 12), mat4(b.x + dx * s, 0.46, b.z + dz, Math.PI / 2, 0, 0), [0.4, 0.4, 0.4]);
        }
        break;
      }
      case 'truckcab': {
        const c = b.flip ? [0.05, 0.22, 0.32] : [0.5, 0.13, 0.04], s = b.flip ? 1 : -1, fx = b.x + s * b.w / 2;
        P.box(b.x0, 0.45, b.z0, b.x1, 1.55, b.z1, 1, c); P.box(b.x0 + 0.12, 1.55, b.z0 + 0.08, b.x1 - 0.12, 2.65, b.z1 - 0.08, 1, c.map(v => v * 0.85));
        const glass = [0.015, 0.025, 0.035], q = (x0, y0, z0, x1, y1, z1, k) => P.box(Math.min(x0, x1), y0, z0, Math.max(x0, x1), y1, z1, 1, k);
        q(fx - s * 0.13, 1.7, b.z0 + 0.2, fx - s * 0.09, 2.45, b.z1 - 0.2, glass);
        for (const z of [b.z0 + 0.06, b.z1 - 0.1]) q(b.x - 0.6, 1.7, z, b.x + 0.6, 2.4, z + 0.04, glass);
        q(fx, 0.5, b.z0, fx + s * 0.12, 0.8, b.z1, [0.1, 0.1, 0.1]);
        for (let k = 0; k < 5; k++) q(fx, 0.92 + k * 0.11, b.z - 0.6, fx + s * 0.03, 0.97 + k * 0.11, b.z + 0.6, [0.35, 0.35, 0.34]);
        for (const z of [b.z0 + 0.12, b.z1 - 0.36]) { const x = fx + s * 0.02; B.glow.box(x - 0.03, 0.95, z, x + 0.03, 1.13, z + 0.24, 1, [3, 2.5, 1.7]); }
        break;
      }
      case 'cargo': B.crate.box(...a, 0, [0.75, 0.82, 0.7]); break;
    }
  });

  let ground;
  // ---- ground with painted lanes and soft contact shadows ----
  {
    const g = new THREE.PlaneGeometry(92, 64); g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv; g.setAttribute('uv1', uv.clone());
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 92 / 8, uv.getY(i) * 64 / 8);
    const c = document.createElement('canvas'); c.width = 1472; c.height = 1024; const x = c.getContext('2d'), k = 16;
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.translate(736, 512); x.scale(k, k);
    x.shadowColor = 'rgba(0,0,0,.95)'; x.shadowBlur = 1.1 * k; x.fillStyle = '#000';
    for (const b of boxes) if (!b.clip && b.y0 < 0.6 && b.m !== 'rail') x.fillRect(b.x0, b.z0, b.w, b.d);
    x.globalAlpha = 0.3; x.shadowBlur = 0; x.fillRect(-11, -9, 22, 18); x.globalAlpha = 1;
    const ao = new THREE.CanvasTexture(c); ao.channel = 1;
    const m = new THREE.MeshStandardMaterial({ map: T.ground.map, normalMap: T.ground.normalMap, roughnessMap: T.ground.roughnessMap, aoMap: ao, aoMapIntensity: 1, metalness: 0 });
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; scene.add(mesh); ground = mesh;

    // markings
    const pc = document.createElement('canvas'); pc.width = 2944; pc.height = 2048; const p = pc.getContext('2d'); p.translate(1472, 1024); p.scale(32, 32);
    p.strokeStyle = '#e9b53a'; p.lineWidth = 0.14; p.strokeRect(-40.5, -26.5, 81, 53);
    p.setLineDash([1.6, 1.2]); p.strokeStyle = '#ded8c8';
    for (const z of [-17, -21.6, 10.6, 18.6]) for (const s of [1]) { p.beginPath(); p.moveTo(-30, z); p.lineTo(30, z); p.stroke(); } p.setLineDash([]);
    for (const [cx, col, n] of [[-36, '#ff7a2f', '1'], [36, '#35b9ea', '2']]) {
      p.strokeStyle = p.fillStyle = col; p.lineWidth = 0.22; p.beginPath(); p.arc(cx, 0, 3.1, 0, 7); p.stroke();
      p.save(); p.translate(cx, 0); p.rotate(cx < 0 ? Math.PI / 2 : -Math.PI / 2); p.font = '900 4.4px "Saira Condensed", Impact, sans-serif'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText(n, 0, 0.25); p.restore();
    }
    p.fillStyle = '#e9b53a'; for (const s of [-1, 1]) for (let q = -3; q < 3; q++) { p.beginPath(); p.moveTo(s * 11.6, q); p.lineTo(s * 11.6, q + 0.5); p.lineTo(s * 12.8, q + 1); p.lineTo(s * 12.8, q + 0.5); p.fill(); }
    p.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9000; i++) { p.globalAlpha = Math.random() * 0.8; p.beginPath(); p.arc((Math.random() - 0.5) * 92, (Math.random() - 0.5) * 64, Math.random() * 0.13, 0, 7); p.fill(); }
    const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 8;
    const pg = new THREE.PlaneGeometry(92, 64); pg.rotateX(-Math.PI / 2);
    const pmesh = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: pt, transparent: true, opacity: 0.72, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }));
    pmesh.position.y = 0.004; pmesh.receiveShadow = true; scene.add(pmesh);
  }

  const lamps = [];
  // ---- lamps: warm floods in the warehouse, strips over doors ----
  for (const x of [-6, 6]) {
    B.paint.box(x - 0.35, 5.35, -0.35, x + 0.35, 5.75, 0.35, 1, [0.08, 0.08, 0.08]); B.glow.box(x - 0.28, 5.33, -0.28, x + 0.28, 5.36, 0.28, 1, [6, 3.9, 1.9]);
    const l = new THREE.PointLight(0xffb468, 55, 17, 1.8); l.position.set(x, 4.9, 0); scene.add(l); lamps.push(l);
  }
  for (const s of [-1, 1]) { const c = s < 0 ? [5, 1.5, 0.4] : [0.5, 2.6, 5]; B.glow.box(s * 11.28 - 0.05, 3.5, -2.4, s * 11.28 + 0.05, 3.58, 2.4, 1, c); }

  // ---- scenery beyond the walls ----
  const pal = [0xb8501f, 0x1f6f96, 0x2e5d4b, 0x8c2f2a, 0xc99a2e, 0x34536e, 0x8d8a80, 0x6d4a7a];
  let s = 3; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const pile = (x, z, axis) => { const n = 1 + Math.floor(rnd() * 4); for (let k = 0; k < n; k++) { const w = axis === 'x' ? 12 : 2.5, d = axis === 'x' ? 2.5 : 12; container(far, x - w / 2, k * 2.6, z - d / 2, x + w / 2, (k + 1) * 2.6, z + d / 2, axis, pal[Math.floor(rnd() * 8)], Math.floor(rnd() * 99)); } };
  for (let x = -54; x <= 54; x += 12.6) { pile(x, 34, 'x'); pile(x + 3, 38, 'x'); }
  for (const e of [-1, 1]) for (let z = -20; z <= 26; z += 12.6) { pile(e * 48, z, 'z'); pile(e * 52, z + 3, 'z'); }
  far.concrete.box(-150, -3, -31, 150, -0.02, 160, 6, [0.8, 0.78, 0.74]);
  // gantry cranes
  const crane = (x, z, col) => {
    const P = far.paint, c = rgb(col), q = (x0, y0, z0, x1, y1, z1) => P.box(x + x0, y0, z + z0, x + x1, y1, z + z1, 1, c);
    for (const dx of [-9, 8]) for (const dz of [-7, 6]) q(dx, 0, dz, dx + 1, 32, dz + 1);
    for (const dz of [-7, 6]) { q(-9, 12, dz, 9, 13.2, dz + 1); q(-9, 31, dz, 9, 32.4, dz + 1); }
    for (const dx of [-3, 2]) q(dx, 32.4, -48, dx + 1, 34, 24); for (let k = -46; k < 24; k += 6) q(-3, 33, k, 3, 33.6, k + 0.5);
    q(-1, 34, -1, 1, 46, 1); q(-3, 28.5, -22, 3, 32, -16);
    for (let k = 0; k < 22; k++) { q(-0.15, 45 - k * 0.5, -2 - k * 2, 0.15, 45.4 - k * 0.5, 0.2 - k * 2); }
    far.glow.box(x - 0.4, 46, z - 0.4, x + 0.4, 46.8, z + 0.4, 1, [6, 0.4, 0.3]);
  };
  crane(-62, -40, 0xb1442a); crane(70, -42, 0xb1442a); crane(20, 62, 0x3a6f8c);
  // cargo ship at anchor
  { const P = far.paint, z = -92; P.box(-60, -2, z - 12, 74, 9, z + 12, 1, [0.08, 0.1, 0.13]); P.box(-60, -2.2, z - 12.1, 74, 0.8, z + 12.1, 1, [0.35, 0.07, 0.05]); P.box(56, 9, z - 11, 68, 28, z + 11, 1, [0.72, 0.7, 0.65]); P.box(55, 24, z - 13, 66, 26.5, z + 13, 1, [0.2, 0.25, 0.28]);
    for (let x = -52; x < 50; x += 12.8) for (const dz of [-6, 0, 6]) { const n = 2 + Math.floor(rnd() * 5); for (let k = 0; k < n; k++) P.box(x - 6, 9 + k * 2.6, z + dz - 1.3, x + 6, 11.5 + k * 2.6, z + dz + 1.3, 1, rgb(pal[Math.floor(rnd() * 8)])); } }
  // skyline
  for (let i = 0; i < 70; i++) { const x = -330 + i * 9.6 + rnd() * 5, h = 10 + rnd() * rnd() * 70, w = 6 + rnd() * 9; far.paint.box(x, 0, 215 + rnd() * 60, x + w, h, 285, 1, [0.2, 0.2, 0.23]); }
  for (let i = 0; i < 34; i++) { const x = -300 + i * 18, h = 14 + rnd() * 26; far.paint.box(x, -3, -330, x + 24, h, -300, 1, [0.17, 0.2, 0.24]); }

  const depth = addMeshes(scene, B, far, mats);
  {
    const mesh = new THREE.Mesh(decals.build(), new THREE.MeshStandardMaterial({ map: decalAtlas(), vertexColors: true, transparent: true, opacity: 0.85, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
    mesh.receiveShadow = true; scene.add(mesh);
  }

  // ---- water ----
  const wn = T.burlap.normalMap.clone(); // replaced below by a smooth swell map
  {
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n), w = [[1, 3, 1], [3, 2, 0.7], [-2, 5, 0.6], [5, -4, 0.4], [8, 5, 0.3], [-9, 7, 0.22], [12, 11, 0.14]];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let dx = 0, dy = 0; w.forEach(([a, b, m], q) => { const p = Math.cos((a * i + b * j) / n * Math.PI * 2 + q * 1.7) * m; dx += p * a; dy += p * b; }); const l = Math.hypot(dx * 0.07, dy * 0.07, 1); im.data.set([(dx * 0.07 / l * 0.5 + 0.5) * 255, (dy * 0.07 / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], (j * n + i) * 4); }
    x.putImageData(im, 0, 0); wn.image = c; wn.needsUpdate = true; wn.repeat.set(43, 25);
  }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 520), new THREE.MeshStandardMaterial({ color: 0x1c3a44, roughness: 0.16, metalness: 0.35, normalMap: wn, normalScale: new THREE.Vector2(0.32, 0.32), envMapIntensity: 1.5 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, -2.2, -290); scene.add(water);

  // ---- floating dust ----
  const dn = 260, dp = new Float32Array(dn * 3); for (let i = 0; i < dn; i++) { dp[i * 3] = (Math.random() - 0.5) * 80; dp[i * 3 + 1] = Math.random() * 7; dp[i * 3 + 2] = (Math.random() - 0.5) * 54; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: T.glow, size: 0.045, color: 0xffd9a8, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(dust);

  // ---- pickups ----
  const picks = addPickups(scene, pickups);

  return {
    root: scene, level: harbor, sun, sunDir: SUN, picks, env,
    look: { background, env, envIntensity: 0.62, fog: new THREE.Fog(0xd49a72, 45, 420), gunSun: 0xffc48a, gunSky: 0x9fc3e0, gunGround: 0x8a6a4c },
    update(t) {
      wn.offset.set(t * 0.012, t * 0.02);
      dust.position.set(Math.sin(t * 0.07) * 2, Math.sin(t * 0.11) * 0.4, Math.cos(t * 0.05) * 2);
      picks.forEach((p, i) => { p.spin.rotation.y = t * 1.4 + i; p.spin.position.y = 0.6 + Math.sin(t * 2 + i) * 0.07; });
    },
    ...controls(scene, sun, { ...mats, ground: ground.material }, lamps, depth),
  };
}
