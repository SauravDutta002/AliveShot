// Weapon models built from bevelled primitives. Barrel points to -z, origin is the pistol grip.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const gunMats = {
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.82, roughness: 0.36 }),
  poly: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.05, roughness: 0.62 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  lens: new THREE.MeshStandardMaterial({ color: 0x1a2c3a, metalness: 1, roughness: 0.06 }),
};
export function tint(g, hex) {
  g = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.deleteAttribute('uv'); if (g.attributes.uv1) g.deleteAttribute('uv1');
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.clearGroups();
  return g;
}
class Builder {
  constructor() { this.parts = {}; this.part = 'body'; }
  put(mat, g, x, y, z, rx = 0, ry = 0, rz = 0) {
    g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
    ((this.parts[this.part] ??= {})[mat] ??= []).push(g); return this;
  }
  box(mat, hex, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) { const g = tint(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.16), hex); return this.put(mat, g, x, y, z, rx, ry, rz); }
  /** cylinder along z */
  cyl(mat, hex, r, len, x, y, z, r2 = r, seg = 18) { const g = new THREE.CylinderGeometry(r2, r, len, seg); g.rotateX(-Math.PI / 2); return this.put(mat, tint(g, hex), x, y, z); }
  tube(mat, hex, r, t, len, x, y, z) { // open ring along z
    const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2); const h = new THREE.Path(); h.absarc(0, 0, r - t, 0, Math.PI * 2, true); s.holes.push(h);
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 20 }); g.translate(0, 0, -len / 2); return this.put(mat, tint(g, hex), x, y, z);
  }
  build(points) {
    const root = new THREE.Group(); root.parts = {};
    for (const [name, mats] of Object.entries(this.parts)) {
      const p = new THREE.Group(); root.parts[name] = p; root.add(p);
      for (const [m, gs] of Object.entries(mats)) p.add(new THREE.Mesh(mergeGeometries(gs), gunMats[m]));
    }
    root.points = points; return root;
  }
}
const BLK = 0x16181b, DK = 0x24272b, MID = 0x3a3e43, TAN = 0x8c7350, OD = 0x4c5339, BRASS = 0xb08a3c, RED = 0xb23a1c;

function ar() {
  const b = new Builder();
  b.box('metal', DK, 0.048, 0.062, 0.23, 0, 0.075, -0.07).box('metal', BLK, 0.044, 0.05, 0.19, 0, 0.03, -0.06); // receivers
  b.box('poly', BLK, 0.036, 0.11, 0.05, 0, -0.035, 0.012, -0.32);                                               // grip
  b.box('metal', BLK, 0.012, 0.007, 0.075, 0, -0.022, -0.05).box('metal', MID, 0.008, 0.03, 0.008, 0, 0, -0.045, 0.3);
  b.box('poly', TAN, 0.05, 0.056, 0.25, 0, 0.077, -0.31);                                                         // handguard
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.box('poly', BLK, 0.004, 0.018, 0.026, s * 0.0255, 0.077, -0.215 - i * 0.038);
  for (let i = 0; i < 17; i++) b.box('metal', BLK, 0.024, 0.007, 0.009, 0, 0.111, 0.02 - i * 0.026);                 // top rail
  b.box('metal', BLK, 0.02, 0.006, 0.45, 0, 0.107, -0.19);
  b.cyl('metal', DK, 0.0095, 0.17, 0, 0.078, -0.51).cyl('metal', BLK, 0.0155, 0.06, 0, 0.078, -0.6);                 // barrel + brake
  for (let i = 0; i < 3; i++) b.box('metal', 0x050505, 0.034, 0.008, 0.007, 0, 0.078, -0.582 - i * 0.016);
  b.box('poly', BLK, 0.03, 0.07, 0.03, 0, 0.02, -0.33, 0.35);                                                      // foregrip
  b.cyl('metal', DK, 0.016, 0.13, 0, 0.07, 0.1).box('poly', TAN, 0.036, 0.052, 0.13, 0, 0.066, 0.17).box('poly', TAN, 0.034, 0.11, 0.045, 0, 0.038, 0.225).box('poly', BLK, 0.036, 0.122, 0.014, 0, 0.034, 0.252);
  b.box('metal', MID, 0.003, 0.02, 0.06, 0.0245, 0.08, -0.07);                                                    // ejection port
  // red dot sight
  b.box('metal', BLK, 0.034, 0.014, 0.062, 0, 0.12, -0.07).tube('metal', BLK, 0.0235, 0.0035, 0.05, 0, 0.148, -0.07).box('metal', DK, 0.012, 0.012, 0.016, 0.026, 0.146, -0.07);
  b.put('glow', tint(new THREE.CircleGeometry(0.00062, 12), 0xff2010), 0, 0.148, -0.05);
  b.part = 'mag';
  b.box('metal', DK, 0.027, 0.075, 0.058, 0, -0.03, -0.112, 0.08).box('metal', DK, 0.0265, 0.07, 0.056, 0, -0.092, -0.122, 0.24).box('poly', BLK, 0.031, 0.014, 0.062, 0, -0.128, -0.131, 0.28);
  for (let i = 0; i < 3; i++) b.box('metal', MID, 0.0285, 0.05, 0.004, 0, -0.05, -0.095 - i * 0.016, 0.12);
  b.part = 'bolt'; b.box('metal', MID, 0.05, 0.01, 0.022, 0, 0.1, 0.05).box('metal', MID, 0.012, 0.012, 0.018, -0.022, 0.1, 0.052);
  return b.build({ grip: V(0, -0.03, 0.012), hold: V(0, 0.035, -0.31), mag: V(0, -0.09, -0.12), bolt: V(-0.03, 0.1, 0.05), muzzle: V(0, 0.078, -0.635), eject: V(0.03, 0.08, -0.07), sight: V(0, 0.148, 0.14), butt: V(0, 0.04, 0.25) });
}
function smg() {
  const b = new Builder();
  b.box('metal', DK, 0.046, 0.074, 0.27, 0, 0.068, -0.09).box('poly', BLK, 0.042, 0.04, 0.16, 0, 0.022, -0.05);
  b.box('poly', BLK, 0.035, 0.105, 0.048, 0, -0.035, 0.012, -0.26).box('metal', BLK, 0.012, 0.007, 0.07, 0, -0.018, -0.045).box('metal', MID, 0.008, 0.028, 0.008, 0, 0.002, -0.042, 0.3);
  b.box('poly', OD, 0.05, 0.05, 0.13, 0, 0.055, -0.275); for (let i = 0; i < 5; i++) b.box('poly', BLK, 0.052, 0.004, 0.1, 0, 0.037 + i * 0.009, -0.275);
  b.cyl('metal', BLK, 0.021, 0.15, 0, 0.074, -0.41).cyl('metal', MID, 0.0215, 0.006, 0, 0.074, -0.36).cyl('metal', MID, 0.0215, 0.006, 0, 0.074, -0.47); // suppressor
  b.box('metal', BLK, 0.02, 0.008, 0.25, 0, 0.108, -0.09); for (let i = 0; i < 9; i++) b.box('metal', BLK, 0.023, 0.006, 0.009, 0, 0.113, 0.02 - i * 0.026);
  for (const s of [-1, 1]) b.box('metal', BLK, 0.006, 0.01, 0.2, s * 0.019, 0.07, 0.12); b.box('poly', BLK, 0.046, 0.1, 0.016, 0, 0.045, 0.222);
  // open holo sight
  b.box('metal', BLK, 0.034, 0.012, 0.046, 0, 0.12, -0.05); for (const s of [-1, 1]) b.box('metal', BLK, 0.004, 0.036, 0.02, s * 0.0185, 0.143, -0.06); b.box('metal', BLK, 0.041, 0.004, 0.02, 0, 0.162, -0.06);
  b.put('glow', tint(new THREE.RingGeometry(0.0036, 0.0042, 28), 0x38ff70), 0, 0.143, -0.055).put('glow', tint(new THREE.CircleGeometry(0.0006, 10), 0x38ff70), 0, 0.143, -0.055);
  b.part = 'mag'; b.box('metal', BLK, 0.024, 0.15, 0.036, 0, -0.06, -0.115, 0.06).box('poly', DK, 0.028, 0.014, 0.042, 0, -0.137, -0.12, 0.06);
  b.part = 'bolt'; b.box('metal', MID, 0.026, 0.012, 0.014, -0.034, 0.082, -0.17);
  return b.build({ grip: V(0, -0.03, 0.012), hold: V(0, 0.025, -0.275), mag: V(0, -0.1, -0.117), bolt: V(-0.04, 0.082, -0.17), muzzle: V(0, 0.074, -0.49), eject: V(0.03, 0.08, -0.08), sight: V(0, 0.143, 0.13), butt: V(0, 0.045, 0.22) });
}
function sniper() {
  const b = new Builder();
  b.box('poly', OD, 0.05, 0.06, 0.36, 0, 0.04, -0.13).box('poly', OD, 0.046, 0.042, 0.2, 0, 0.042, -0.4).box('poly', BLK, 0.036, 0.11, 0.05, 0, -0.03, 0.02, -0.35);
  b.box('metal', BLK, 0.012, 0.007, 0.07, 0, -0.02, -0.045).box('metal', MID, 0.008, 0.028, 0.008, 0, 0, -0.04, 0.3);
  b.box('poly', OD, 0.044, 0.05, 0.22, 0, 0.045, 0.14).box('poly', OD, 0.042, 0.12, 0.09, 0, 0.022, 0.26).box('poly', BLK, 0.046, 0.024, 0.12, 0, 0.09, 0.2).box('poly', BLK, 0.044, 0.13, 0.02, 0, 0.02, 0.314);
  b.cyl('metal', DK, 0.021, 0.28, 0, 0.085, -0.13).cyl('metal', DK, 0.0145, 0.5, 0, 0.085, -0.5, 0.0115).box('metal', BLK, 0.042, 0.032, 0.07, 0, 0.085, -0.77);
  for (const z of [-0.755, -0.785]) b.box('metal', 0x050505, 0.046, 0.02, 0.01, 0, 0.085, z);
  for (const s of [-1, 1]) b.box('metal', BLK, 0.01, 0.012, 0.22, s * 0.018, 0.012, -0.4, 0.06);                      // folded bipod
  // scope
  b.box('metal', BLK, 0.02, 0.01, 0.2, 0, 0.11, -0.1); for (const z of [-0.03, -0.17]) b.box('metal', BLK, 0.03, 0.035, 0.022, 0, 0.128, z);
  b.cyl('metal', BLK, 0.0165, 0.26, 0, 0.155, -0.1).cyl('metal', BLK, 0.0185, 0.07, 0, 0.155, -0.26, 0.029).cyl('metal', BLK, 0.029, 0.05, 0, 0.155, -0.315).cyl('metal', BLK, 0.0235, 0.07, 0, 0.155, 0.05, 0.02);
  b.cyl('metal', MID, 0.012, 0.028, 0, 0.18, -0.1); b.box('metal', MID, 0.024, 0.022, 0.024, 0.024, 0.155, -0.1);
  const lens = new THREE.CircleGeometry(0.0255, 22); lens.deleteAttribute('uv'); lens.rotateY(Math.PI); b.put('lens', lens.toNonIndexed(), 0, 0.155, -0.341); const l2 = new THREE.CircleGeometry(0.02, 22); l2.deleteAttribute('uv'); b.put('lens', l2.toNonIndexed(), 0, 0.155, 0.0855);
  b.part = 'mag'; b.box('metal', BLK, 0.032, 0.085, 0.09, 0, -0.018, -0.125, 0.04).box('poly', DK, 0.036, 0.012, 0.096, 0, -0.062, -0.127, 0.04);
  b.part = 'bolt'; b.cyl('metal', 0x9a9c9e, 0.0125, 0.09, 0, 0, 0).box('metal', 0x9a9c9e, 0.05, 0.01, 0.012, 0.032, -0.012, 0.025, 0, 0, -0.35); b.put('metal', tint(new THREE.SphereGeometry(0.0125, 12, 9), BLK), 0.06, -0.022, 0.025);
  const g = b.build({ grip: V(0, -0.025, 0.02), hold: V(0, 0.01, -0.36), mag: V(0, -0.05, -0.126), bolt: V(0.062, 0.063, 0.045), muzzle: V(0, 0.085, -0.815), eject: V(0.035, 0.09, -0.03), sight: V(0, 0.155, 0.19), butt: V(0, 0.03, 0.31) });
  g.parts.bolt.position.set(0, 0.085, 0.02); g.boltHome = g.parts.bolt.position.clone(); return g;
}
function pistol() {
  const b = new Builder();
  b.box('poly', BLK, 0.03, 0.028, 0.16, 0, 0.032, -0.065).box('poly', BLK, 0.031, 0.105, 0.046, 0, -0.03, 0.004, -0.24).box('metal', BLK, 0.01, 0.006, 0.06, 0, -0.012, -0.052).box('metal', BLK, 0.01, 0.034, 0.006, 0, 0.004, -0.082).box('metal', MID, 0.007, 0.026, 0.007, 0, 0.006, -0.042, 0.3);
  for (let i = 0; i < 5; i++) b.box('poly', DK, 0.0325, 0.006, 0.036, 0, -0.008 - i * 0.016, 0 + i * 0.004, -0.24);
  b.cyl('metal', MID, 0.0075, 0.02, 0, 0.056, -0.155).box('poly', DK, 0.022, 0.022, 0.05, 0, 0.011, -0.112);
  b.part = 'bolt';
  b.box('metal', DK, 0.029, 0.034, 0.185, 0, 0.06, -0.058); for (let i = 0; i < 6; i++) b.box('metal', 0x0c0d0e, 0.0305, 0.022, 0.0035, 0, 0.058, 0.026 - i * 0.008);
  b.box('metal', MID, 0.002, 0.013, 0.035, 0.0145, 0.069, -0.045).box('metal', BLK, 0.004, 0.009, 0.006, 0, 0.081, -0.144);
  for (const s of [-1, 1]) b.box('metal', BLK, 0.007, 0.009, 0.007, s * 0.0068, 0.081, 0.026).put('glow', tint(new THREE.CircleGeometry(0.0014, 10), 0x7dffa0), s * 0.0068, 0.082, 0.0305);
  b.put('glow', tint(new THREE.CircleGeometry(0.0015, 10), 0xffb040), 0, 0.082, -0.1405);
  b.part = 'mag'; b.box('metal', MID, 0.022, 0.09, 0.03, 0, -0.03, 0.005, -0.24).box('poly', BLK, 0.03, 0.01, 0.046, 0, -0.084, 0.018, -0.24);
  return b.build({ grip: V(0, -0.03, 0.006), hold: V(-0.012, -0.036, 0), mag: V(0, -0.09, 0.02), bolt: V(-0.02, 0.066, 0.01), muzzle: V(0, 0.062, -0.17), eject: V(0.02, 0.07, -0.045), sight: V(0, 0.0845, 0.2), butt: V(0, 0, 0.05) });
}
function m416() {
  const b = new Builder(), G = 0x2b2e31;
  b.box('metal', G, 0.047, 0.06, 0.225, 0, 0.076, -0.07).box('metal', BLK, 0.044, 0.05, 0.18, 0, 0.032, -0.06).box('poly', BLK, 0.036, 0.11, 0.052, 0, -0.035, 0.012, -0.3);
  b.box('metal', BLK, 0.012, 0.007, 0.075, 0, -0.022, -0.05).box('metal', MID, 0.008, 0.03, 0.008, 0, 0, -0.045, 0.3);
  b.box('metal', G, 0.044, 0.05, 0.235, 0, 0.078, -0.3);                                                             // quad-rail handguard
  for (let i = 0; i < 9; i++) { for (const s of [-1, 1]) b.box('metal', BLK, 0.009, 0.019, 0.011, s * 0.0245, 0.078, -0.2 - i * 0.025); b.box('metal', BLK, 0.02, 0.008, 0.011, 0, 0.05, -0.2 - i * 0.025); }
  for (let i = 0; i < 17; i++) b.box('metal', BLK, 0.024, 0.007, 0.009, 0, 0.111, 0.02 - i * 0.026); b.box('metal', BLK, 0.02, 0.006, 0.44, 0, 0.107, -0.19);
  b.cyl('metal', DK, 0.0095, 0.17, 0, 0.078, -0.5).cyl('metal', BLK, 0.014, 0.055, 0, 0.078, -0.585).cyl('metal', MID, 0.0165, 0.014, 0, 0.078, -0.44); for (const s of [-1, 0, 1]) b.box('metal', 0x050505, 0.004, 0.031, 0.03, s * 0.007, 0.078, -0.592);
  b.box('metal', BLK, 0.008, 0.045, 0.012, 0, 0.13, -0.405).box('metal', BLK, 0.026, 0.012, 0.016, 0, 0.114, -0.405);                                            // front sight
  b.cyl('poly', BLK, 0.0165, 0.085, 0, 0.012, -0.29).box('poly', BLK, 0.034, 0.075, 0.034, 0, 0.012, -0.29);                                                      // vertical grip
  b.cyl('metal', DK, 0.0165, 0.12, 0, 0.072, 0.095); for (let i = 0; i < 4; i++) b.cyl('metal', BLK, 0.0178, 0.006, 0, 0.072, 0.06 + i * 0.02);
  b.box('poly', G, 0.05, 0.05, 0.12, 0, 0.066, 0.17).box('poly', G, 0.034, 0.105, 0.05, 0, 0.036, 0.215).box('poly', BLK, 0.038, 0.125, 0.016, 0, 0.032, 0.247).box('metal', MID, 0.003, 0.02, 0.06, 0.024, 0.08, -0.07);
  // holographic sight: hooded window with a ring reticle
  b.box('metal', BLK, 0.038, 0.018, 0.088, 0, 0.121, -0.075); for (const s of [-1, 1]) b.box('metal', BLK, 0.0045, 0.044, 0.034, s * 0.0215, 0.151, -0.09); b.box('metal', BLK, 0.0475, 0.0045, 0.034, 0, 0.1735, -0.09); b.box('metal', DK, 0.03, 0.008, 0.02, 0, 0.133, -0.045);
  b.put('glow', tint(new THREE.RingGeometry(0.0062, 0.0069, 32), 0xff2a14), 0, 0.151, -0.08).put('glow', tint(new THREE.CircleGeometry(0.0007, 10), 0xff2a14), 0, 0.151, -0.08);
  b.part = 'mag'; b.box('poly', 0x1c1e20, 0.027, 0.07, 0.06, 0, -0.026, -0.111, 0.06).box('poly', 0x1c1e20, 0.027, 0.065, 0.058, 0, -0.084, -0.119, 0.2).box('poly', BLK, 0.032, 0.013, 0.064, 0, -0.119, -0.127, 0.24); for (let i = 0; i < 4; i++) b.box('poly', MID, 0.0285, 0.004, 0.05, 0, -0.04 - i * 0.014, -0.113 - i * 0.003, 0.14);
  b.part = 'bolt'; b.box('metal', MID, 0.05, 0.01, 0.022, 0, 0.1, 0.05).box('metal', MID, 0.012, 0.012, 0.018, -0.022, 0.1, 0.052);
  return b.build({ grip: V(0, -0.03, 0.012), hold: V(0, 0.03, -0.29), mag: V(0, -0.08, -0.118), bolt: V(-0.03, 0.1, 0.05), muzzle: V(0, 0.078, -0.615), eject: V(0.03, 0.08, -0.07), sight: V(0, 0.151, 0.14), butt: V(0, 0.04, 0.245) });
}
function uzi() {
  const b = new Builder(), S = 0x2a2c2e;
  b.box('metal', S, 0.047, 0.06, 0.27, 0, 0.068, -0.045).box('metal', BLK, 0.049, 0.012, 0.272, 0, 0.044, -0.045);                                                  // stamped receiver
  for (const z of [-0.12, -0.06, 0.0]) for (const s of [-1, 1]) b.box('metal', BLK, 0.003, 0.03, 0.008, s * 0.0238, 0.07, z);
  b.box('poly', BLK, 0.036, 0.115, 0.054, 0, -0.025, 0).box('poly', 0x5a3a22, 0.04, 0.075, 0.044, 0, -0.03, 0.001).box('metal', BLK, 0.012, 0.007, 0.07, 0, -0.012, -0.058).box('metal', BLK, 0.012, 0.045, 0.006, 0, 0.012, -0.094).box('metal', MID, 0.008, 0.028, 0.008, 0, 0.008, -0.048, 0.3);
  b.box('poly', 0x5a3a22, 0.046, 0.046, 0.1, 0, 0.028, -0.145); for (let i = 0; i < 4; i++) b.box('poly', 0x3c2615, 0.048, 0.034, 0.005, 0, 0.026, -0.115 - i * 0.02); // wooden fore-end
  b.cyl('metal', MID, 0.017, 0.03, 0, 0.07, -0.192).cyl('metal', DK, 0.009, 0.1, 0, 0.07, -0.24);
  for (const s of [-1, 1]) { b.box('metal', BLK, 0.005, 0.02, 0.012, s * 0.0135, 0.107, -0.165).box('metal', BLK, 0.005, 0.02, 0.012, s * 0.0135, 0.107, 0.07); } b.box('metal', BLK, 0.0025, 0.014, 0.004, 0, 0.105, -0.165).box('metal', BLK, 0.022, 0.006, 0.004, 0, 0.1, 0.07);
  b.put('glow', tint(new THREE.CircleGeometry(0.0013, 10), 0xffb040), 0, 0.111, -0.1625); for (const s of [-1, 1]) b.put('glow', tint(new THREE.CircleGeometry(0.0012, 10), 0x7dffa0), s * 0.0075, 0.111, 0.0765);
  for (const s of [-1, 1]) b.box('metal', BLK, 0.005, 0.008, 0.12, s * 0.017, 0.045, 0.145); b.box('metal', BLK, 0.042, 0.075, 0.009, 0, 0.022, 0.205);                    // folding stock
  b.part = 'mag'; b.box('metal', DK, 0.022, 0.15, 0.036, 0, -0.085, 0).box('metal', BLK, 0.027, 0.01, 0.042, 0, -0.16, 0);
  b.part = 'bolt'; b.box('metal', MID, 0.022, 0.011, 0.016, -0.033, 0.082, -0.06);
  return b.build({ grip: V(0, -0.03, 0.002), hold: V(0, 0.015, -0.145), mag: V(0, -0.13, 0), bolt: V(-0.045, 0.082, -0.06), muzzle: V(0, 0.07, -0.29), eject: V(0.028, 0.08, -0.03), sight: V(0, 0.111, 0.19), butt: V(0, 0.03, 0.2) });
}
export const buildGun = [ar, smg, sniper, pistol, m416, uzi];

export function buildNade() {
  const b = new Builder();
  b.put('metal', tint(new THREE.SphereGeometry(0.036, 14, 10), OD), 0, 0, 0); for (let i = -1; i < 2; i++) b.box('metal', 0x2f3524, 0.074 - Math.abs(i) * 0.01, 0.005, 0.074 - Math.abs(i) * 0.01, 0, i * 0.016, 0);
  b.box('metal', MID, 0.018, 0.022, 0.018, 0, 0.044, 0).box('metal', BRASS, 0.01, 0.05, 0.006, 0.016, 0.03, 0, 0, 0, 0.25).put('metal', tint(new THREE.TorusGeometry(0.011, 0.002, 6, 14), 0xaaaaaa), -0.02, 0.05, 0);
  return b.build({});
}
export { BRASS, RED };
/** One mesh per material, for the third-person model. */
export function flatten(gun) {
  const by = {}; gun.updateMatrixWorld(true);
  gun.traverse(o => { if (o.isMesh) (by[o.material.uuid] ??= { m: o.material, g: [] }).g.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); });
  const r = new THREE.Group(); r.points = gun.points;
  for (const { m, g } of Object.values(by)) { const x = new THREE.Mesh(mergeGeometries(g), m); x.castShadow = true; r.add(x); }
  return r;
}
