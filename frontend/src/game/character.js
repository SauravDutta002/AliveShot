// Third-person soldier: one skinned mesh moved by hand-written poses (aim, run, crouch, slide, reload, death), plus the gun in their hands.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildGun, gunMaterial } from './guns.js';
import { F, TEAMS } from '../shared/config.js';
import { skinBox, wear } from './skins.js';
import { lazy } from './lazy.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), DOWN = V(0, -1, 0), UP = V(0, 1, 0);
const PELVIS = 0, TORSO = 1, HEAD = 2, THIGH = [3, 6], SHIN = [4, 7], FOOT = [5, 8], ARM = [9, 11], FORE = [10, 12], BONES = 13;

/** Box with rounded-looking edges from only 24 points. */
function soft(w, h, d, r = Math.min(w, h, d) * 0.28) {
  const p = [], n = [], ix = [], id = (sx, sy, sz, a) => ((sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)) * 3 + a, S = [-1, 1];
  for (const sx of S) for (const sy of S) for (const sz of S) for (let a = 0; a < 3; a++) { const c = [sx * (w / 2 - r), sy * (h / 2 - r), sz * (d / 2 - r)], s = [sx, sy, sz]; c[a] += s[a] * r; p.push(...c); n.push(...[0, 1, 2].map(k => (k === a ? s[a] : 0))); }
  const at = i => V(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), nn = i => V(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]), tri = (a, b, c) => { const g = at(b).sub(at(a)).cross(at(c).sub(at(a))); g.dot(nn(a).add(nn(b)).add(nn(c))) < 0 ? ix.push(a, c, b) : ix.push(a, b, c); }, quad = (a, b, c, e) => { tri(a, b, c); tri(b, e, c); };
  const g3 = (a, v, k, l) => { const s = [0, 0, 0]; s[a] = v; s[(a + 1) % 3] = k; s[(a + 2) % 3] = l; return s; };
  for (let a = 0; a < 3; a++) { for (const v of S) quad(id(...g3(a, v, -1, -1), a), id(...g3(a, v, 1, -1), a), id(...g3(a, v, -1, 1), a), id(...g3(a, v, 1, 1), a)); for (const k of S) for (const l of S) quad(id(...g3(a, -1, k, l), (a + 1) % 3), id(...g3(a, 1, k, l), (a + 1) % 3), id(...g3(a, -1, k, l), (a + 2) % 3), id(...g3(a, 1, k, l), (a + 2) % 3)); }
  for (const x of S) for (const y of S) for (const z of S) tri(id(x, y, z, 0), id(x, y, z, 1), id(x, y, z, 2));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g;
}
let kit = null; const DARK_SIDE = new THREE.MeshDepthMaterial(); // soldiers' own surface for the shadow map; sharing one with the rest of the map means preparing it again for every soldier
function buildKit() {
  const team = t => {
    const parts = [], col = new THREE.Color(), BRIGHT = t ? 0x1f9fe0 : 0xff6a1e, VISOR = t ? 0x0a7dff : 0xff5208, CLOTH = t ? 0x5b6b7c : 0x8a7858, CLOTH2 = t ? 0x4a5868 : 0x75654a, VEST = t ? 0x323d49 : 0x4d4433, DARK = 0x26292d, BOOT = t ? 0x2d3238 : 0x4a3a28, GLOVE = 0x2b2e32, SKINT = 0xc89572;
    const put = (bone, g, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, { glow = 0, rough = 0.85, metal = 0 } = {}) => {
      g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); const n = g.attributes.position.count, c = new Uint8Array(n * 4), f = new Uint8Array(n * 4), b = new Uint8Array(n * 4), w = new Uint8Array(n * 4); col.set(hex); const kind = hex === CLOTH || hex === CLOTH2 ? 5 : hex === VEST && bone === TORSO ? 1 : 0; // 5 patterned cloth, 1 nylon
      for (let i = 0; i < n; i++) { c.set([Math.sqrt(col.r) * 255, Math.sqrt(col.g) * 255, Math.sqrt(col.b) * 255, 255], i * 4); f.set([metal * 255, rough * 255, kind * 32, glow * 255], i * 4); b[i * 4] = bone; w[i * 4] = 255; }
      g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('fin', new THREE.BufferAttribute(f, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(b, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true)); parts.push(g);
    };
    const box = (bone, hex, w, h, d, x, y, z, rx, ry, rz, o) => put(bone, soft(w, h, d), hex, x, y, z, rx, ry, rz, o);
    const tube = (bone, hex, pts, o, sx = 1, sz = 1) => { const g = new THREE.LatheGeometry(pts.map(([y, r]) => new THREE.Vector2(Math.max(r, 1e-4), y)).sort((a, b) => a.y - b.y), 14); g.scale(sx, 1, sz); g.computeVertexNormals(); { const p = g.attributes.normal, k = pts.length; for (let i = 0; i < k; i++) { const a = V().fromBufferAttribute(p, i).add(V().fromBufferAttribute(p, 14 * k + i)).normalize(); p.setXYZ(i, a.x, a.y, a.z); p.setXYZ(14 * k + i, a.x, a.y, a.z); } } put(bone, g, hex, 0, 0, 0, 0, 0, 0, o); };
    const ball = (bone, hex, r, x, y, z, sx = 1, sy = 1, sz = 1, o, seg = 12, to = Math.PI) => { const g = new THREE.SphereGeometry(r, r < 0.08 ? Math.min(seg, 10) : seg, r < 0.08 ? 6 : 8, 0, 6.2832, 0, to); g.scale(sx, sy, sz); g.computeVertexNormals(); put(bone, g, hex, x, y, z, 0, 0, 0, o); };
    // hips and belt
    tube(PELVIS, CLOTH, [[-0.12, 0.09], [-0.08, 0.15], [0, 0.162], [0.1, 0.15], [0.12, 0.1]], undefined, 1, 0.68); box(PELVIS, DARK, 0.335, 0.05, 0.232, 0, 0.07, 0); box(PELVIS, 0x8f9296, 0.05, 0.036, 0.012, 0, 0.07, -0.12, 0, 0, 0, { metal: 0.8, rough: 0.35 }); box(PELVIS, VEST, 0.075, 0.13, 0.1, -0.185, 0.0, 0.02); box(PELVIS, VEST, 0.1, 0.1, 0.06, 0.08, 0.01, 0.125);
    // chest: shirt, plate carrier, magazines, radio, pack
    tube(TORSO, CLOTH, [[-0.02, 0.11], [0.03, 0.15], [0.2, 0.172], [0.34, 0.186], [0.42, 0.165], [0.47, 0.09], [0.52, 0.062]], undefined, 1, 0.66); box(TORSO, VEST, 0.3, 0.33, 0.07, 0, 0.225, -0.11); box(TORSO, VEST, 0.3, 0.35, 0.06, 0, 0.235, 0.11); for (const s of [-1, 1]) { box(TORSO, VEST, 0.05, 0.14, 0.2, s * 0.16, 0.13, 0); box(TORSO, VEST, 0.062, 0.035, 0.25, s * 0.105, 0.425, 0, 0, 0, s * -0.12); }
    for (const x of [-0.092, 0, 0.092]) { box(TORSO, DARK, 0.078, 0.125, 0.045, x, 0.125, -0.16); box(TORSO, BRIGHT, 0.05, 0.02, 0.006, x, 0.16, -0.184); } box(TORSO, BRIGHT, 0.24, 0.05, 0.012, 0, 0.335, -0.147, 0, 0, 0, { rough: 0.6 }); box(TORSO, DARK, 0.055, 0.1, 0.04, -0.125, 0.3, -0.155); put(TORSO, new THREE.CylinderGeometry(0.004, 0.005, 0.2, 5), DARK, -0.14, 0.42, -0.15, 0.1, 0, 0.12);
    box(TORSO, VEST, 0.25, 0.33, 0.13, 0, 0.25, 0.195); box(TORSO, CLOTH2, 0.2, 0.13, 0.06, 0, 0.17, 0.27); box(TORSO, DARK, 0.19, 0.075, 0.075, 0, 0.435, 0.18); box(TORSO, BRIGHT, 0.045, 0.24, 0.012, 0.075, 0.28, 0.262, 0, 0, 0, { rough: 0.6 }); box(TORSO, BRIGHT, 0.045, 0.24, 0.012, -0.075, 0.28, 0.262, 0, 0, 0, { rough: 0.6 });
    // shoulders running into the neck, collar, side straps, tube, map pouch
    for (const s of [-1, 1]) { ball(TORSO, CLOTH, 0.075, s * 0.12, 0.415, 0.012, 1.35, 0.72, 0.95); box(TORSO, VEST, 0.026, 0.05, 0.215, s * 0.176, 0.19, 0); box(TORSO, DARK, 0.03, 0.022, 0.018, s * 0.105, 0.365, -0.142, 0.2); } tube(TORSO, CLOTH2, [[0.455, 0.09], [0.47, 0.088], [0.51, 0.072], [0.525, 0.062]], undefined, 1, 0.95); tube(TORSO, GLOVE, [[0.5, 0.05], [0.56, 0.054], [0.62, 0.05]]);
    box(TORSO, VEST, 0.105, 0.075, 0.035, 0.085, 0.255, -0.158); box(TORSO, DARK, 0.1, 0.016, 0.04, 0.085, 0.288, -0.158); for (let i = 0; i < 3; i++) box(TORSO, DARK, 0.27, 0.012, 0.006, 0, 0.2 + i * 0.032, -0.147);
    // head: face cloth, helmet with rails, headset, glowing goggles
    ball(HEAD, GLOVE, 0.1, 0, 0.09, 0, 0.92, 1.18, 1.05); box(HEAD, SKINT, 0.13, 0.03, 0.03, 0, 0.112, -0.09); { const g = new THREE.SphereGeometry(0.128, 18, 9, 0, 6.2832, 0, 1.64); g.scale(1, 1.02, 1.16); g.computeVertexNormals(); put(HEAD, g, VEST, 0, 0.118, 0.012, 0.3); } box(HEAD, VEST, 0.176, 0.02, 0.05, 0, 0.16, -0.122, 0.25); box(HEAD, DARK, 0.036, 0.042, 0.022, 0, 0.206, -0.112, 0.5); for (const s of [-1, 1]) { box(HEAD, DARK, 0.018, 0.02, 0.12, s * 0.128, 0.148, 0.01); box(HEAD, DARK, 0.034, 0.075, 0.062, s * 0.112, 0.082, 0.012); } box(HEAD, BRIGHT, 0.046, 0.016, 0.2, 0, 0.248, 0.02, 0, 0, 0, { rough: 0.6 }); put(HEAD, new THREE.CylinderGeometry(0.0035, 0.0035, 0.1, 5), DARK, -0.09, 0.045, -0.06, Math.PI / 2 - 0.2, 0.5);
    box(HEAD, DARK, 0.15, 0.062, 0.05, 0, 0.114, -0.092); box(HEAD, VISOR, 0.13, 0.036, 0.03, 0, 0.115, -0.109, 0, 0, 0, { glow: 1, rough: 0.2 }); for (const s of [-1, 1]) { box(HEAD, DARK, 0.06, 0.056, 0.03, s * 0.088, 0.114, -0.077, 0, s * -0.75); box(HEAD, VISOR, 0.03, 0.03, 0.02, s * 0.086, 0.115, -0.087, 0, s * -0.7, 0, { glow: 1, rough: 0.2 }); box(HEAD, DARK, 0.012, 0.034, 0.1, s * 0.112, 0.118, -0.02, 0, s * -0.12); }
    for (const i of [0, 1]) { const s = i ? 1 : -1;
      tube(THIGH[i], CLOTH, [[0.07, 0.03], [0.045, 0.084], [-0.04, 0.1], [-0.12, 0.097], [-0.2, 0.088], [-0.3, 0.077], [-0.37, 0.069], [-0.41, 0.071], [-0.45, 0.05]], undefined, 0.98, 1.08); ball(THIGH[i], CLOTH, 0.09, s * -0.012, -0.02, 0.045, 0.95, 1.05, 0.85); tube(THIGH[i], DARK, [[-0.2, 0.08], [-0.206, 0.0925], [-0.228, 0.0905], [-0.234, 0.078]], undefined, 0.98, 1.08); box(THIGH[i], CLOTH2, 0.035, 0.14, 0.12, s * 0.088, -0.2, 0.0); if (i) { box(THIGH[i], DARK, 0.045, 0.17, 0.1, 0.112, -0.13, -0.01); box(THIGH[i], DARK, 0.03, 0.08, 0.045, 0.115, -0.03, 0.03, 0.3); }
      ball(SHIN[i], CLOTH2, 0.069, 0, 0, 0.002); tube(SHIN[i], CLOTH2, [[0.0, 0.06], [-0.05, 0.067], [-0.12, 0.071], [-0.18, 0.066], [-0.235, 0.064], [-0.262, 0.067], [-0.28, 0.05]], undefined, 1, 1.05); ball(SHIN[i], CLOTH2, 0.052, 0, -0.12, 0.034, 0.95, 1.75, 0.8); for (const y of [0.035, -0.055]) tube(SHIN[i], DARK, [[y - 0.012, 0.06], [y - 0.008, 0.0735], [y + 0.008, 0.0735], [y + 0.012, 0.06]]); ball(SHIN[i], DARK, 0.062, 0, 0.002, -0.036, 0.92, 1.18, 0.72); tube(SHIN[i], BOOT, [[-0.245, 0.05], [-0.25, 0.063], [-0.268, 0.066], [-0.3, 0.06], [-0.37, 0.055], [-0.43, 0.058]]);
      ball(FOOT[i], BOOT, 0.056, 0, 0.066, 0.028, 0.92, 1.05, 1.05); ball(FOOT[i], BOOT, 0.054, 0, 0.05, -0.06, 0.94, 0.85, 1.7); ball(FOOT[i], 0x1f2022, 0.05, 0, 0.04, -0.128, 0.98, 0.72, 0.95); box(FOOT[i], 0x17181a, 0.098, 0.026, 0.115, 0, 0.013, 0.02); box(FOOT[i], 0x17181a, 0.104, 0.022, 0.165, 0, 0.011, -0.095); for (let k = 0; k < 4; k++) box(FOOT[i], 0x17181a, 0.052, 0.007, 0.009, 0, 0.104 - k * 0.006, -0.028 - k * 0.021, 0.3);
      ball(ARM[i], CLOTH, 0.078, 0, -0.01, 0, 1, 1, 1, undefined, 10); tube(ARM[i], CLOTH, [[0.02, 0.05], [-0.04, 0.069], [-0.13, 0.064], [-0.2, 0.058], [-0.27, 0.051], [-0.295, 0.04]]); tube(ARM[i], CLOTH2, [[-0.205, 0.05], [-0.212, 0.0605], [-0.226, 0.0595], [-0.234, 0.05]]); box(ARM[i], BRIGHT, 0.05, 0.095, 0.11, s * 0.056, -0.055, 0, 0, 0, s * 0.08, { rough: 0.6 }); box(ARM[i], VEST, 0.075, 0.035, 0.13, s * 0.03, 0.05, 0, 0, 0, s * -0.35);
      ball(FORE[i], DARK, 0.0585, 0, 0, 0, 1, 1, 1, undefined, 14); tube(FORE[i], CLOTH2, [[-0.02, 0.05], [-0.036, 0.0565], [-0.09, 0.0535], [-0.2, 0.042], [-0.225, 0.036]]); tube(FORE[i], GLOVE, [[-0.185, 0.043], [-0.195, 0.046], [-0.235, 0.038]]); box(FORE[i], GLOVE, 0.078, 0.072, 0.048, 0, -0.262, 0.004); for (let k = 0; k < 4; k++) { const x = -0.029 + k * 0.0193; box(FORE[i], GLOVE, 0.0175, 0.038, 0.022, x, -0.312, -0.006, -0.35); box(FORE[i], GLOVE, 0.0165, 0.034, 0.02, x, -0.327, -0.03, -1.35); } box(FORE[i], GLOVE, 0.022, 0.05, 0.024, s * -0.044, -0.274, -0.02, -0.5, 0, s * 0.45); box(FORE[i], DARK, 0.06, 0.02, 0.012, 0, -0.283, 0.03); }
    const g = mergeGeometries(parts.map(p => { if (!p.index) p.setIndex(Array.from({ length: p.attributes.position.count }, (_, i) => i)); return p; })); g.boundingSphere = new THREE.Sphere(V(0, 1, 0), 1.9);
    // the line around enemies needs only the larger parts, because small gear does not change the shape
    const big = parts.filter(p => { p.computeBoundingBox(); const s = p.boundingBox.getSize(V()).toArray().sort((a, b) => b - a); return s[0] > 0.12 && s[1] > 0.075 && s[2] > 0.03; }).map(p => { const c = p.clone(); c.deleteAttribute('color'); c.deleteAttribute('fin'); return c; }); g.shape = mergeGeometries(big); g.shape.boundingSphere = g.boundingSphere; return g;
  };
  kit = { teams: [team(0), team(1)], guns: buildGun.map(f => f(1)), mats: {} }; for (const g of kit.guns) { g.geometry.computeBoundingSphere(); g.box = skinBox(g.geometry); }
}
const RIM = [new THREE.Color(0.26, 0.09, 0.02), new THREE.Color(0.02, 0.13, 0.28)];
/** How enemies stand out: a line around them in the player's colour, and a glow of the same colour at their edges. The line is as wide on the screen near as far, and walls hide it like they hide the enemy. */
export const FOE = { on: true, color: { value: new THREE.Color() }, width: { value: 0.005 }, rim: new THREE.Color() };
const LINE = new THREE.ShaderMaterial({ side: THREE.BackSide, toneMapped: false, uniforms: { color: FOE.color, width: FOE.width },
  vertexShader: `uniform float width;\n#include <common>\n#include <skinning_pars_vertex>\nvoid main() {\n#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <skinning_vertex>
    vec4 at = modelViewMatrix * vec4( transformed, 1. ); at.xyz += normalize( normalMatrix * objectNormal ) * -at.z * width; gl_Position = projectionMatrix * at;
    vec4 back = projectionMatrix * vec4( at.xy, at.z - .25, 1. ); gl_Position.z = back.z / back.w * gl_Position.w; } // drawn a little behind the body, so only the outside of it shows`,
  fragmentShader: 'uniform vec3 color; void main() { gl_FragColor = vec4( color, 1. );\n#include <colorspace_fragment>\n}' });
/** color: any CSS colour, or an empty text for only the lighter clothes. */
export function setFoe(color) { FOE.on = !!color; const c = FOE.color.value.set(color || '#ff2b2b'); FOE.rim.copy(c).multiplyScalar(0.9); }
/** Light-weight guns, also used to draw weapon icons. */
export const lowGuns = () => { if (!kit) buildKit(); return kit.guns; };

// scratch space, so posing a dozen players creates no garbage
const d0 = V(), n0 = V(), p0 = V(), k0 = V(), e0 = V(), t0 = V(), a0 = V(), h0 = V(), R0 = V(), L0 = V(), m0 = V(), tq = new THREE.Quaternion(), ONE = V(1, 1, 1), eu = new THREE.Euler();
/** Points two segments from joint a to target t, bending toward pole. Leaves the end point in e0. */
function limb(up, lo, a, t, l1, l2, px, py, pz) {
  d0.copy(t).sub(a); let L = d0.length(); const M = (l1 + l2) * 0.998; if (L > M) { d0.multiplyScalar(M / L); L = M; } e0.copy(a).add(d0);
  n0.copy(d0).divideScalar(L || 1); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L || 1), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); p0.set(px, py, pz); p0.addScaledVector(n0, -p0.dot(n0)).normalize(); k0.copy(a).addScaledVector(n0, x).addScaledVector(p0, h);
  up.position.copy(a); up.quaternion.setFromUnitVectors(DOWN, d0.copy(k0).sub(a).normalize()); lo.position.copy(k0); lo.quaternion.setFromUnitVectors(DOWN, d0.copy(e0).sub(k0).normalize());
}
export class Character {
  /** skins: this player's skin for every gun. shop: where to get them (see skins.js). */
  constructor(team, name, friendly, plain = false, skins = null, shop = null) {
    if (!kit) buildKit(); this.team = team; this.root = lazy(new THREE.Group()); this.body = new THREE.Group(); this.root.add(this.body); this.shade = { value: V(1, 1, 1) }; this.rim = { value: RIM[team] }; this.lift = { value: 0 };
    const bones = this.bones = Array.from({ length: BONES }, () => new THREE.Bone()); for (const b of bones) this.body.add(b);
    this.skins = skins; this.shop = shop; this.plain = plain; this.mat = this.material(); this.gunMat = this.material(true); this.mesh = new THREE.SkinnedMesh(kit.teams[team], this.mat); this.mesh.boundingSphere = kit.teams[team].boundingSphere.clone(); this.mesh.boundingSphere.radius = 2.4; this.body.add(this.mesh); this.mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    this.gun = new THREE.Mesh(kit.guns[0].geometry, this.gunMat); this.body.add(this.gun); this.mesh.customDepthMaterial = DARK_SIDE; for (const o of [this.mesh, this.gun]) o.castShadow = o.receiveShadow = true; this.gun.castShadow = !plain; [this.pelvis, this.torso, this.head] = bones;
    this.legs = [0, 1].map(i => ({ s: i ? 1 : -1, up: bones[THIGH[i]], lo: bones[SHIN[i]], ft: bones[FOOT[i]] })); this.arms = [0, 1].map(i => ({ s: i ? 1 : -1, up: bones[ARM[i]], lo: bones[FORE[i]] }));
    this.phase = Math.random(); this.yaw0 = this.turning = this.hip = this.push = this.sp0 = this.air0 = this.land = 0; this.move = V(); this.crouch = 0; this.kick = 0; this.w = -1; this.rel = 0; this.dead = 0; this.air = 0; this.aim = 0; this.sp = 0; this.pitch = 0; this.flinch = 0; this.time = Math.random() * 9;
    if (friendly) this.root.add(this.tag = nameTag(name, TEAMS[team].color)); else { this.line = new THREE.SkinnedMesh(kit.teams[team].shape, LINE); this.line.boundingSphere = this.mesh.boundingSphere; this.body.add(this.line); this.line.bind(this.mesh.skeleton, this.mesh.bindMatrix); this.standOut(true); }
  }
  /** Enemies wear lighter clothes with a glowing edge and have a line around them; the same soldier behind the menu does not. */
  standOut(on) { this.foe = on; this.line.visible = on && FOE.on; this.lift.value = on ? 1 : 0; this.rim.value = on && FOE.on ? FOE.rim : RIM[this.team]; }
  material(skin) { return gunMaterial({ plain: this.plain, shade: this.shade, body: true, rim: this.rim, lift: this.lift, skin: !!skin }); }
  /** Simpler surfaces on the low quality level. */
  setPlain(plain) { if (plain === this.plain) return; this.plain = plain; this.gun.castShadow = !plain; this.mat.dispose(); this.gunMat.dispose(); this.mesh.material = this.mat = this.material(); this.gun.material = this.gunMat = this.material(true); this.dress(); }
  setSkins(l) { if (l && l.join() !== this.skins?.join()) { this.skins = l; this.dress(); } }
  /** Puts the right skin on the gun in hand; it appears as soon as it has been painted. */
  dress() {
    const w = this.w, m = this.gunMat, t = this.shop && w >= 0 ? this.shop.get(w, this.skins?.[w] || 0, kit.guns[w].box, 512) : null; this.worn = t; wear(m.skin, t?.painted ? t : null);
    if (t && !t.painted) { (t.then ??= []).push(() => { if (this.worn === t && this.gunMat === m) wear(m.skin, t); }); this.shop.finish(true); }
  }
  hit() { this.flinch = 1; }
  die(dir) { this.dead = 0.0001; this.fall = dir ? Math.atan2(dir[0], dir[1]) : 0; this.spin = (Math.random() - 0.5) * 1.2; if (this.tag) this.tag.visible = false; if (this.line) { this.line.visible = false; this.rim.value = RIM[this.team]; } }
  revive() { this.dead = 0; this.body.rotation.set(0, 0, 0); this.body.position.set(0, 0, 0); this.root.visible = true; if (this.tag) this.tag.visible = true; if (this.line) this.standOut(this.foe); }
  /** s: { yaw, pitch, vx, vz, flags, w } */
  update(dt, s) {
    const k = r => Math.min(1, dt * r); this.time += dt;
    if (this.dead) {
      this.dead += dt; const t = Math.min(1, this.dead / 0.55), e = t * t * (1.6 - 0.6 * t), rel = this.fall - this.root.rotation.y;
      this.body.quaternion.setFromAxisAngle(d0.set(Math.cos(rel), 0, -Math.sin(rel)), e * 1.5).multiply(tq.setFromAxisAngle(UP, e * this.spin)); this.body.position.y = Math.sin(t * Math.PI) * 0.12 + e * 0.14 - Math.max(0, this.dead - 2.8) * 0.4; this.root.visible = this.dead < 3.8; if (!this.root.visible) return;
    } else this.root.rotation.y = s.yaw;
    if (s.w !== this.w) { this.w = s.w; this.gun.geometry = kit.guns[s.w].geometry; this.dress(); }
    const f = this.dead ? 0 : s.flags, cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), lx = s.vx * cy - s.vz * sy, lz = s.vx * sy + s.vz * cy, d = this.dead ? Math.min(1, this.dead * 3) : 0;
    this.move.x += (lx - this.move.x) * k(12); this.move.z += (lz - this.move.z) * k(12); const sp = this.dead ? 0 : Math.hypot(this.move.x, this.move.z), sl = f & F.slide ? 1 : 0;
    this.crouch += ((f & (F.crouch | F.slide) ? 1 : 0) - this.crouch) * k(12); this.air += ((f & F.air ? 1 : 0) - this.air) * k(12); this.sp += ((f & F.sprint ? 1 : 0) - this.sp) * k(9); this.aim += ((f & F.ads ? 1 : 0) - this.aim) * k(10); this.rel += ((f & F.reload ? 1 : 0) - this.rel) * k(9); this.pitch += (s.pitch - this.pitch) * k(18);
    this.kick *= Math.exp(-dt * 16); this.flinch *= Math.exp(-dt * 9);
    // a step cycle: how long it takes and which part of it a foot stands still on the ground while the body passes over it
    const turn = this.dead ? 0 : Math.abs(Math.atan2(Math.sin(s.yaw - this.yaw0), Math.cos(s.yaw - this.yaw0))) / Math.max(dt, 1e-3); this.yaw0 = s.yaw; this.turning += ((sp < 0.4 && turn > 1.3 ? 1 : 0) - this.turning) * k(7);
    const c = this.crouch, amt = Math.min(1, sp / 1.6), run = Math.min(1, Math.max(0, (sp - 3) / 4.5)), T = (0.98 - 0.42 * Math.min(1, sp / 7)) * (1 - c * 0.24), reach = (0.2 + 0.23 * Math.min(1, sp / 6)) * (1 + c * 0.25), D = Math.min(0.64, Math.max(0.2, 2 * reach / Math.max(0.1, sp * T))); this.phase = (this.phase + dt / T * Math.max(amt > 0.08 ? 1 : 0, this.turning * 0.8)) % 1;
    const mx = sp > 0.1 ? this.move.x / sp : 0, mz = sp > 0.1 ? this.move.z / sp : -1, idle = Math.sin(this.time * 1.7) * 0.006 * (1 - amt) * (1 - d), TAU = Math.PI * 2, mid = this.phase - D / 2;
    // hips turn toward where the legs go; walking backwards keeps them facing forward
    let way = Math.atan2(mx, -mz); if (Math.abs(way) > 1.75) way -= Math.sign(way) * Math.PI; this.hip += (-Math.max(-0.85, Math.min(0.85, way)) * 0.72 * amt * (1 - sl) - this.hip) * k(9);
    this.push += (Math.max(-1, Math.min(1, (sp - this.sp0) / Math.max(dt, 1e-3) / 30)) - this.push) * k(6); this.sp0 = sp; if (this.air0 > 0.5 && !(f & F.air)) this.land = 1; this.air0 = f & F.air ? 1 : 0; this.land *= Math.exp(-dt * 7);
    const bob = -Math.cos(mid * TAU * 2) * (0.018 + 0.024 * run) * amt, shift = Math.cos(mid * TAU) * 0.02 * amt, hipY = 0.93 - c * 0.4 - sl * 0.12 - (0.035 + 0.03 * run) * amt + bob + idle + this.air * 0.03 - d * 0.02 - this.land * 0.13, lean = ((this.sp * 0.17 + run * 0.09 * -mz + c * 0.24 + 0.05) + this.push * 0.16 * -mz + this.land * 0.14) * (1 - d) + this.flinch * -0.12 - sl * 0.5, side = (-mx * amt * 0.07 - Math.cos(mid * TAU) * 0.022 * amt) * (1 - d), twist = Math.sin(this.phase * TAU + 0.5) * (0.1 + 0.08 * run) * amt;
    this.pelvis.position.set(-shift, hipY, c * 0.06); this.pelvis.rotation.set(-lean * 0.4, this.hip + twist, Math.cos(mid * TAU) * 0.05 * amt + side * 0.4, 'YXZ');
    this.torso.position.set(-shift * 0.7, hipY + 0.08, c * 0.06); this.torso.rotation.set(-lean + this.pitch * 0.35 * (1 - d), (-0.46 * (1 - this.sp) + this.hip * 0.2 - twist * (0.35 + 0.65 * this.sp)) * (1 - d), side, 'YXZ'); this.torso.updateMatrix();
    const M = this.torso.matrix; this.head.position.set(0, 0.5, -0.01).applyMatrix4(M); this.head.rotation.set(this.pitch * 0.8 * (1 - d) + d * 0.4, d * 0.5, (this.aim * -0.13) * (1 - d) - side * 0.6, 'YXZ');
    const ch = Math.cos(this.hip + twist * 0.6), sh = Math.sin(this.hip + twist * 0.6), step = Math.max(amt, this.turning * 0.55), go = amt;
    for (const l of this.legs) {
      const u = (this.phase + (l.s > 0 ? 0.5 : 0)) % 1; let at, up, tip; // at: how far ahead the foot is, tip: toes up or down
      if (u < D) { const q = u / D; at = 1 - 2 * q; const off = Math.max(0, (q - 0.62) / 0.38); up = off * off * 0.055; tip = Math.max(0, 1 - q / 0.22) * 0.3 - off * 0.62; } // on the ground: heel first, then rolling over the toes
      else { const q = (u - D) / (1 - D), e = q * q * (3 - 2 * q); at = -1 + 2 * e + Math.sin(q * Math.PI) * 0.12; up = 0.055 * (1 - q) + Math.sin(Math.pow(q, 0.78) * Math.PI) * (0.09 + 0.3 * run + 0.05 * c); tip = -0.62 * (1 - q) * (1 - q) - 0.5 * run * Math.sin(Math.min(1, q * 1.5) * Math.PI) * (1 - q) + 0.3 * q * q; } // swinging forward, heel up when running
      at *= reach * go; up *= step; tip *= step * (mz > 0.3 ? -0.5 : 1); const fx = l.s * (0.105 + c * 0.05 + d * 0.1) * (1 - run * 0.35), rest = (1 - amt) * (l.s < 0 ? -0.13 - c * 0.12 : 0.13 + c * 0.2) + 0.03;
      a0.set(l.s * 0.1 * ch - shift, hipY - 0.04 + l.s * Math.cos(mid * TAU) * 0.012 * amt, -l.s * 0.1 * sh + c * 0.06); t0.set(fx * ch + mx * at, 0.09 + up, -fx * sh + mz * at + rest);
      if (this.air > 0.01) t0.lerp(m0.set(l.s * 0.13, 0.27 + (l.s > 0 ? 0.13 : 0), l.s < 0 ? -0.1 : 0.22), this.air); if (sl) t0.set(l.s * 0.13, 0.12, l.s < 0 ? -0.62 : -0.28);
      limb(l.up, l.lo, a0, t0, 0.43, 0.42, l.s * 0.16 * ch - sh, 0, -ch - l.s * 0.16 * sh); l.ft.position.set(e0.x, e0.y - 0.09, e0.z); l.ft.rotation.set(tip * (1 - this.air) - this.air * 0.35 + sl * 0.7, (this.hip + twist * 0.3) - l.s * 0.14, 0, 'YXZ');
    }
    // the gun is posed first, then the hands reach for it
    const g = this.gun, P = kit.guns[this.w].points, r = 1 - d, pi = this.pitch * r; h0.set(0.09, 0.4 + this.aim * 0.055, -0.08).applyMatrix4(M); g.rotation.set(pi - this.sp * 0.5 * r + this.rel * 0.25 + this.kick * 0.09 - d * 0.6, this.sp * 0.75 * r + d * 0.5, this.rel * -0.45, 'YXZ');
    if (this.w === 3) g.position.copy(h0).add(m0.set(0.05, 0.02, -0.4).applyEuler(eu.set(pi, 0, 0))); else g.position.copy(h0).sub(m0.copy(P.butt).applyEuler(g.rotation)); g.position.z += this.kick * 0.04; g.position.y -= this.sp * 0.1 * r + d * 0.25; g.updateMatrix();
    R0.copy(P.grip).applyMatrix4(g.matrix); L0.copy(P.hold); L0.z = Math.max(L0.z, P.grip.z - 0.25); if (this.rel > 0.02) { const q = this.time % 1.1 / 1.1; m0.copy(P.mag); m0.y -= Math.sin(q * Math.PI) * 0.2; L0.lerp(m0, this.rel); } L0.applyMatrix4(g.matrix);
    for (const a of this.arms) { a0.set(a.s * 0.215, 0.39, 0).applyMatrix4(M); t0.copy(a.s > 0 ? R0 : L0).sub(a0); t0.setLength(Math.max(0.12, t0.length() - 0.045)).add(a0); limb(a.up, a.lo, a0, t0, 0.29, 0.25, a.s * 0.7, -1, 0.15); }
    if (this.tag) { this.tag.position.y = 2.12 - c * 0.5; const z = 0.26 * (s.zoom || 1); this.tag.scale.set(z, z / 4, 1); }
  }
  muzzle(out) { const w = Math.max(0, this.w); this.gun.updateWorldMatrix(true, false); return out.copy(kit.guns[w].points.muzzle).applyMatrix4(this.gun.matrixWorld); }
  dispose() { this.root.removeFromParent(); this.mat.dispose(); this.gunMat.dispose(); this.worn = null; this.mesh.skeleton.dispose(); if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); } }
}
function nameTag(name, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.font = '700 34px "Saira Condensed", sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(name, 128, 30); g.fillStyle = '#fff'; g.fillText(name, 128, 30);
  g.fillStyle = color; g.beginPath(); g.moveTo(118, 44); g.lineTo(138, 44); g.lineTo(128, 57); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, sizeAttenuation: false, fog: false })); s.scale.set(0.115, 0.029, 1); s.renderOrder = 10; return s;
}
