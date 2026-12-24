// Third-person soldier: procedural two-bone limbs, aim pose, run cycle, reload and death.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildGun, flatten, tint, gunMats } from './guns.js';
import { F, TEAMS } from '../shared/config.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), DOWN = V(0, -1, 0);
let kit = null;
function buildKit() {
  const put = (g, hex, x, y, z, rx = 0, ry = 0, rz = 0) => { g = tint(g, hex); g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); return g; };
  const box = (hex, w, h, d, x, y, z, rx, ry, rz) => put(new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.28), hex, x, y, z, rx, ry, rz);
  const cap = (hex, r, r2, l) => [put(new THREE.CylinderGeometry(r, r2, l, 12), hex, 0, -l / 2, 0), put(new THREE.SphereGeometry(r * 1.02, 12, 8), hex, 0, 0, 0), put(new THREE.SphereGeometry(r2 * 1.02, 12, 8), hex, 0, -l, 0)];
  const team = t => {
    const C = t ? 0x2489b5 : 0xd05a1c, cloth = t ? 0x3b4652 : 0x5a5040, dark = 0x1d2023, vest = t ? 0x262e36 : 0x353026, G = {};
    G.pelvis = [box(cloth, 0.32, 0.2, 0.21, 0, 0, 0), box(dark, 0.345, 0.05, 0.235, 0, 0.08, 0), box(vest, 0.09, 0.12, 0.07, -0.18, 0.02, 0), box(vest, 0.07, 0.17, 0.09, 0.19, -0.03, 0)];
    G.torso = [box(cloth, 0.35, 0.46, 0.21, 0, 0.23, 0), box(vest, 0.375, 0.35, 0.275, 0, 0.23, 0), box(C, 0.2, 0.07, 0.284, 0, 0.35, 0), box(vest, 0.26, 0.32, 0.12, 0, 0.26, 0.18), box(dark, 0.2, 0.1, 0.1, 0, 0.4, 0.19), box(C, 0.05, 0.26, 0.124, 0.1, 0.26, 0.184),
      box(vest, 0.09, 0.05, 0.27, 0.12, 0.425, 0), box(vest, 0.09, 0.05, 0.27, -0.12, 0.425, 0), ...[-0.11, 0, 0.11].map(x => box(dark, 0.085, 0.13, 0.05, x, 0.12, -0.155)), put(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 12), dark, 0, 0.48, -0.005)];
    G.head = [put(new THREE.SphereGeometry(0.108, 18, 14), 0x23262a, 0, 0.1, 0), box(0x23262a, 0.15, 0.13, 0.15, 0, 0.035, -0.02), put(new THREE.SphereGeometry(0.137, 20, 12, 0, 7, 0, 1.75), vest, 0, 0.115, 0.008), box(vest, 0.2, 0.025, 0.07, 0, 0.145, -0.125, 0.15), box(C, 0.05, 0.022, 0.25, 0, 0.247, 0.01), box(dark, 0.05, 0.1, 0.09, 0.125, 0.07, 0), box(dark, 0.05, 0.1, 0.09, -0.125, 0.07, 0), box(dark, 0.09, 0.07, 0.05, 0, 0.0, -0.1)];
    G.visor = [box(t ? 0x3fd0ff : 0xffa030, 0.165, 0.05, 0.05, 0, 0.092, -0.09)];
    G.thigh = [...cap(cloth, 0.088, 0.066, 0.43)]; G.thighR = [...G.thigh.map(g => g.clone()), box(dark, 0.05, 0.18, 0.11, 0.085, -0.17, 0)];
    G.shin = [...cap(cloth, 0.066, 0.05, 0.42), box(dark, 0.115, 0.13, 0.07, 0, -0.01, -0.05), put(new THREE.CylinderGeometry(0.064, 0.062, 0.2, 12), dark, 0, -0.33, 0)];
    G.foot = [box(dark, 0.11, 0.09, 0.27, 0, 0.045, -0.05), box(0x0c0d0e, 0.118, 0.03, 0.28, 0, 0.015, -0.05)];
    G.arm = [...cap(cloth, 0.062, 0.05, 0.29), box(C, 0.135, 0.075, 0.135, 0, -0.1, 0)]; G.fore = [...cap(cloth, 0.05, 0.04, 0.25), box(dark, 0.09, 0.09, 0.1, 0, -0.28, 0), box(dark, 0.095, 0.1, 0.095, 0, 0, 0)];
    return Object.fromEntries(Object.entries(G).map(([k, v]) => [k, mergeGeometries(v)]));
  };
  kit = { teams: [team(0), team(1)], guns: buildGun.map(f => flatten(f())), cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05 }), visors: [new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1, 0.25) }), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.6, 2.8) })] };
}
const tq = new THREE.Quaternion();
/** Orients two segment meshes from joint a to target t, bending toward pole. */
function limb(up, lo, a, t, l1, l2, pole) {
  const d = t.clone().sub(a); let L = d.length(); const M = (l1 + l2) * 0.998; if (L > M) { d.multiplyScalar(M / L); L = M; }
  const n = d.clone().divideScalar(L || 1), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(), k = a.clone().addScaledVector(n, x).addScaledVector(p, h), e = a.clone().add(d);
  up.position.copy(a); up.quaternion.setFromUnitVectors(DOWN, k.clone().sub(a).normalize()); lo.position.copy(k); lo.quaternion.setFromUnitVectors(DOWN, e.clone().sub(k).normalize()); return e;
}
export class Character {
  constructor(team, name, friendly) {
    if (!kit) buildKit(); const G = kit.teams[team], m = (g, mat = kit.cloth) => { const o = new THREE.Mesh(g, mat); o.castShadow = true; o.receiveShadow = true; return o; };
    this.team = team; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.torso = new THREE.Group(); this.head = new THREE.Group();
    this.pelvis = m(G.pelvis); this.torso.add(m(G.torso)); this.head.add(m(G.head), m(G.visor, kit.visors[team])); this.head.children[1].castShadow = false; this.body.add(this.pelvis, this.torso, this.head);
    this.legs = [-1, 1].map(s => ({ s, up: m(s > 0 ? G.thighR : G.thigh), lo: m(G.shin), ft: m(G.foot) })); this.arms = [-1, 1].map(s => ({ s, up: m(G.arm), lo: m(G.fore) }));
    for (const l of this.legs) this.body.add(l.up, l.lo, l.ft); for (const a of this.arms) this.body.add(a.up, a.lo);
    this.guns = kit.guns.map(g => { const c = g.clone(); c.points = g.points; c.visible = false; this.body.add(c); return c; });
    this.phase = Math.random() * 6; this.move = V(); this.crouch = 0; this.kick = 0; this.w = -1; this.rel = 0; this.dead = 0; this.air = 0; this.aim = 0; this.sp = 0; this.pitch = 0; this.flinch = 0;
    if (friendly) this.root.add(this.tag = nameTag(name, TEAMS[team].color));
  }
  hit() { this.flinch = 1; }
  die(dir) { this.dead = 0.0001; this.fall = dir ? Math.atan2(dir[0], dir[1]) : 0; this.spin = (Math.random() - 0.5) * 1.2; if (this.tag) this.tag.visible = false; }
  revive() { this.dead = 0; this.body.rotation.set(0, 0, 0); this.body.position.set(0, 0, 0); this.root.visible = true; if (this.tag) this.tag.visible = true; }
  /** s: { yaw, pitch, vx, vz, flags, w } */
  update(dt, s) {
    const k = r => Math.min(1, dt * r);
    if (this.dead) {
      this.dead += dt; const t = Math.min(1, this.dead / 0.55), e = t * t * (1.6 - 0.6 * t), rel = this.fall - this.root.rotation.y;
      const ax = V(Math.cos(rel), 0, -Math.sin(rel)); this.body.quaternion.setFromAxisAngle(ax, e * 1.5).multiply(tq.setFromAxisAngle(V(0, 1, 0), e * this.spin)); this.body.position.y = Math.sin(t * Math.PI) * 0.12 + e * 0.14 - Math.max(0, this.dead - 2.8) * 0.4; this.root.visible = this.dead < 3.8;
    } else this.root.rotation.y = s.yaw;
    if (s.w !== this.w) { if (this.w >= 0) this.guns[this.w].visible = false; this.w = s.w; this.guns[s.w].visible = true; }
    const f = this.dead ? 0 : s.flags, cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), lx = s.vx * cy - s.vz * sy, lz = s.vx * sy + s.vz * cy, d = this.dead ? Math.min(1, this.dead * 3) : 0;
    this.move.x += (lx - this.move.x) * k(12); this.move.z += (lz - this.move.z) * k(12); const sp = this.dead ? 0 : Math.hypot(this.move.x, this.move.z), sl = f & F.slide ? 1 : 0;
    this.crouch += ((f & (F.crouch | F.slide) ? 1 : 0) - this.crouch) * k(12); this.air += ((f & F.air ? 1 : 0) - this.air) * k(12); this.sp += ((f & F.sprint ? 1 : 0) - this.sp) * k(9); this.aim += ((f & F.ads ? 1 : 0) - this.aim) * k(10); this.rel += ((f & F.reload ? 1 : 0) - this.rel) * k(9); this.pitch += (s.pitch - this.pitch) * k(18);
    this.kick *= Math.exp(-dt * 16); this.flinch *= Math.exp(-dt * 9);
    const c = this.crouch, amt = Math.min(1, sp / 4.5), stride = Math.min(0.52, 0.1 + sp * 0.062); this.phase += dt * (sp > 0.2 ? 3.2 + sp * 1.25 : 0);
    const bob = Math.abs(Math.sin(this.phase)) * 0.045 * amt, hipY = 0.93 - c * 0.4 - sl * 0.12 - 0.035 * amt + bob + this.air * 0.03 - d * 0.02, lean = (this.sp * 0.22 + c * 0.24 + 0.05) * (1 - d) + this.flinch * -0.12 - sl * 0.5;
    this.pelvis.position.set(0, hipY, c * 0.06); this.pelvis.rotation.set(-lean * 0.4, 0, 0);
    this.torso.position.set(0, hipY + 0.08, c * 0.06); this.torso.rotation.set(-lean + this.pitch * 0.35 * (1 - d), -0.32 * (1 - this.sp) * (1 - d), Math.sin(this.phase) * 0.03 * amt, 'YXZ'); this.torso.updateMatrix();
    const M = this.torso.matrix, neck = V(0, 0.5, -0.01).applyMatrix4(M); this.head.position.copy(neck); this.head.rotation.set(this.pitch * 0.8 * (1 - d) + d * 0.4, d * 0.5, (this.aim * -0.13) * (1 - d), 'YXZ');
    const mx = sp > 0.1 ? this.move.x / sp : 0, mz = sp > 0.1 ? this.move.z / sp : 0;
    for (const l of this.legs) {
      const p = this.phase + (l.s > 0 ? Math.PI : 0), a = V(l.s * 0.1, hipY - 0.04, c * 0.06), sw = Math.sin(p) * stride * amt, up = Math.max(0, Math.cos(p)) * (0.1 + sp * 0.026) * amt;
      const t = V(l.s * (0.12 + c * 0.05 + d * 0.1) + mx * sw, 0.09 + up, mz * sw + (1 - amt) * (l.s < 0 ? -0.13 - c * 0.12 : 0.13 + c * 0.2) + 0.03);
      if (this.air > 0.01) t.lerp(V(l.s * 0.13, 0.27 + (l.s > 0 ? 0.13 : 0), l.s < 0 ? -0.1 : 0.22), this.air); if (sl) t.set(l.s * 0.13, 0.12, l.s < 0 ? -0.62 : -0.28);
      const e = limb(l.up, l.lo, a, t, 0.43, 0.42, V(l.s * 0.18, 0, -1)); l.ft.position.set(e.x, e.y - 0.09, e.z); l.ft.rotation.set(-up * 1.6 * Math.sign(mz || -1) * -1 + sl * 0.7, -l.s * 0.14, 0);
    }
    // gun is posed first, then the hands reach for it
    const g = this.guns[this.w], P = g.points, r = 1 - d, sh = V(0.11, 0.4 + this.aim * 0.055, -0.1).applyMatrix4(M), pi = this.pitch * r; g.rotation.set(pi - this.sp * 0.5 * r + this.rel * 0.25 + this.kick * 0.09 - d * 0.6, this.sp * 0.75 * r + d * 0.5, this.rel * -0.45, 'YXZ');
    const butt = V().copy(P.butt).applyEuler(g.rotation); if (this.w === 3) { const o = V(0.05, 0.02, -0.4).applyEuler(new THREE.Euler(pi, 0, 0)); g.position.copy(sh).add(o); } else g.position.copy(sh).sub(butt); g.position.z += this.kick * 0.04; g.position.y -= this.sp * 0.1 * r + d * 0.25; g.updateMatrix();
    const R = V().copy(P.grip).applyMatrix4(g.matrix), Lh = V().copy(P.hold); if (this.rel > 0.02) { const q = (performance.now() / 1000) % 1.1 / 1.1, m = V().copy(P.mag); m.y -= Math.sin(q * Math.PI) * 0.2; Lh.lerp(m, this.rel); } Lh.applyMatrix4(g.matrix);
    for (const a of this.arms) { const o = V(a.s * 0.215, 0.39, 0).applyMatrix4(M), t = (a.s > 0 ? R : Lh), w = t.clone().sub(o); w.setLength(Math.max(0.12, w.length() - 0.045)); limb(a.up, a.lo, o, o.clone().add(w), 0.29, 0.25, V(a.s * 0.7, -1, 0.15)); }
    if (this.tag) { this.tag.position.y = 2.12 - c * 0.5; const z = 0.26 * (s.zoom || 1); this.tag.scale.set(z, z / 4, 1); }
  }
  muzzle(out) { const g = this.guns[Math.max(0, this.w)]; g.updateWorldMatrix(true, false); return out.copy(g.points.muzzle).applyMatrix4(g.matrixWorld); }
  dispose() { this.root.removeFromParent(); if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); } }
}
function nameTag(name, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.font = '700 34px "Saira Condensed", sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(name, 128, 30); g.fillStyle = '#fff'; g.fillText(name, 128, 30);
  g.fillStyle = color; g.beginPath(); g.moveTo(118, 44); g.lineTo(138, 44); g.lineTo(128, 57); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, sizeAttenuation: false, fog: false })); s.scale.set(0.115, 0.029, 1); s.renderOrder = 10; return s;
}
