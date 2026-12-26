import * as THREE from 'three';
import { lazy } from './lazy.js';
import { raycast } from './level.js';
import { stepNade, NADE_DT } from '../shared/physics.js';
import { buildNade, gunMaterial } from './guns.js';
import { audio } from './audio.js';

const r = (a, b) => a + Math.random() * (b - a), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

/** CPU particles drawn as one Points object. */
const STRIDE = 18; // numbers per particle: place, speed, life left and in all, size, growth, colour, strength, gravity, drag, turn, spin
class Particles {
  constructor(scene, max, map, additive) {
    this.max = max; this.i = this.n = 0; this.d = new Float32Array(max * STRIDE); const g = new THREE.BufferGeometry(), a = (n, s) => { const b = new THREE.BufferAttribute(new Float32Array(max * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
    this.pos = a('position', 3); this.col = a('tint', 4); this.siz = a('size', 2);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: map }, scale: { value: 500 } },
      vertexShader: 'attribute vec4 tint; attribute vec2 size; uniform float scale; varying vec4 c; varying float a; void main(){ c=tint; a=size.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(900., size.x*scale/max(.05,-m.z)); if(tint.a<=0.) gl_Position=vec4(2.,2.,2.,1.); }',
      fragmentShader: 'uniform sampler2D map; varying vec4 c; varying float a; void main(){ vec2 p=gl_PointCoord-.5; float s=sin(a),k=cos(a); p=mat2(k,s,-s,k)*p; if(max(abs(p.x),abs(p.y))>.5) discard; gl_FragColor=c*texture2D(map,p+.5);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const m = this.m = new THREE.Points(g, this.mat); m.frustumCulled = false; m.renderOrder = additive ? 6 : 5; scene.add(m);
  }
  emit(x, y, z, vx, vy, vz, life, size, grow, col, alpha, grav = 0, drag = 0) {
    const D = this.d, a = (this.n < this.max ? this.n++ : (this.i = (this.i + 1) % this.max)) * STRIDE; D[a] = x; D[a + 1] = y; D[a + 2] = z; D[a + 3] = vx; D[a + 4] = vy; D[a + 5] = vz; D[a + 6] = D[a + 7] = life; D[a + 8] = size; D[a + 9] = grow; D[a + 10] = col[0]; D[a + 11] = col[1]; D[a + 12] = col[2]; D[a + 13] = alpha; D[a + 14] = grav; D[a + 15] = drag; D[a + 16] = r(0, 6); D[a + 17] = r(-0.6, 0.6);
  }
  /** Only living particles are kept, moved and sent to the graphics card; with none, nothing is drawn at all. */
  update(dt) {
    const D = this.d, P = this.pos.array, C = this.col.array, Z = this.siz.array; let n = 0;
    for (let i = 0; i < this.n; i++) {
      let a = i * STRIDE; const life = D[a + 6] - dt; if (life <= 0) continue; if (i !== n) { D.copyWithin(n * STRIDE, a, a + STRIDE); a = n * STRIDE; } D[a + 6] = life; const k = Math.exp(-D[a + 15] * dt), p = n * 3, c = n * 4; D[a + 3] *= k; D[a + 4] = D[a + 4] * k - D[a + 14] * dt; D[a + 5] *= k;
      D[a] += D[a + 3] * dt; D[a + 1] += D[a + 4] * dt; D[a + 2] += D[a + 5] * dt; if (D[a + 1] < 0.02) { D[a + 1] = 0.02; D[a + 4] *= -0.4; D[a + 3] *= 0.6; D[a + 5] *= 0.6; } D[a + 8] += D[a + 9] * dt; D[a + 16] += D[a + 17] * dt;
      P[p] = D[a]; P[p + 1] = D[a + 1]; P[p + 2] = D[a + 2]; C[c] = D[a + 10]; C[c + 1] = D[a + 11]; C[c + 2] = D[a + 12]; C[c + 3] = D[a + 13] * Math.min(1, life / D[a + 7] * 1.8); Z[n * 2] = D[a + 8]; Z[n * 2 + 1] = D[a + 16]; n++;
    }
    this.n = n; if (!(this.m.visible = n > 0)) return; this.m.geometry.setDrawRange(0, n); for (const k of [this.pos, this.col, this.siz]) { k.addUpdateRange(0, n * k.itemSize); k.needsUpdate = true; }
  }
}
const WOOD = [0.6, 0.45, 0.28], DUSTC = { container: [0.5, 0.42, 0.36], crate: WOOD, concrete: [0.62, 0.58, 0.52], sandbag: [0.62, 0.52, 0.36], boat: WOOD, cart: WOOD, table: WOOD, stall: WOOD, deck: WOOD, walk: WOOD, planter: [0.4, 0.42, 0.28], chapel: [0.86, 0.85, 0.82], house: [0.86, 0.85, 0.82], terrace: [0.86, 0.85, 0.82], row: [0.86, 0.85, 0.82] };
const METAL = new Set(['container', 'panel', 'steel', 'grate', 'plate', 'barrel', 'truckcab', 'truckbed', 'machine', 'step', 'hvac', 'duct', 'rack', 'vend', 'billboard']);

export class Effects {
  constructor(scene, T) {
    this.scene = scene; this.spark = new Particles(scene, 700, T.glow, true); this.smoke = new Particles(scene, 420, T.smoke, false);
    // tracers
    const tg = new THREE.CylinderGeometry(0.007, 0.007, 1, 5, 1, true); tg.rotateX(Math.PI / 2); this.tr = Array.from({ length: 40 }, () => { const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3, 1.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; scene.add(lazy(m)); return { m, t: 0 }; }); this.ti = 0;
    // bullet holes and shells
    this.holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.13), new THREE.MeshStandardMaterial({ map: T.hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: 1 }), 220); this.hi = 0;
    const sg = new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 7); this.shells = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: 0xd8a848, metalness: 0.9, roughness: 0.3 }), 60); this.sh = Array.from({ length: 60 }, () => ({ life: 0 })); this.si = 0;
    for (const im of [this.holes, this.shells]) { for (let i = 0; i < im.count; i++) im.setMatrixAt(i, HIDE); im.frustumCulled = false; scene.add(im); }
    // muzzle flashes for other players and two reusable lights
    this.fl = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.flash, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(3.4, 2.6, 1.7) })); s.visible = false; scene.add(lazy(s)); return { s, t: 0 }; }); this.fi = 0;
    this.lights = [0].map(() => { const l = new THREE.PointLight(0xffa24a, 0, 14, 1.7); scene.add(l); return { l, k: 0, d: 20 }; }); this.nades = new Map(); this.nadeModel = new THREE.Mesh(buildNade(1).geometry, gunMaterial()); this.nadeModel.castShadow = true; this.shake = 0; this.o = new THREE.Object3D(); this.cam = new THREE.Vector3();
  }
  light(p, power, decay, boom) { const L = this.lights[0]; if (!boom && L.k > power * 1.5) return; L.l.position.copy(p); L.k = power; L.d = decay; }
  muzzle(p, w, own) { if (!own) { const f = this.fl[this.fi = (this.fi + 1) % 10]; f.s.position.copy(p); f.s.scale.setScalar([0.75, 0.4, 1.2, 0.55, 0.7, 0.55][w] * r(0.8, 1.2)); f.s.material.rotation = r(0, 6); f.s.visible = true; f.t = 0.045; } this.light(p, w === 1 ? 6 : 16, 26); for (let i = 0; i < (w === 2 ? 5 : 1); i++) this.smoke.emit(p.x, p.y, p.z, r(-0.3, 0.3), r(0.1, 0.5), r(-0.3, 0.3), r(0.4, 0.9), 0.08, 0.7, [0.75, 0.7, 0.65], 0.1, -0.2, 2); }
  tracer(a, b) { const L = a.distanceTo(b); if (L < 2) return; const t = this.tr[this.ti = (this.ti + 1) % 40]; t.a = a.clone(); t.dir = b.clone().sub(a).normalize(); t.L = L; t.t = 0; t.on = true; t.m.lookAt(b); t.m.position.copy(a); t.m.lookAt(b); }
  impact(p, n, box) {
    const k = box ? box.m : 'concrete', c = DUSTC[k] || DUSTC.concrete, metal = METAL.has(k), [nx, ny, nz] = n;
    for (let i = 0; i < (metal ? 9 : 4); i++) this.spark.emit(p.x, p.y, p.z, nx * r(1, 5) + r(-2.4, 2.4), ny * r(1, 5) + r(-1, 3), nz * r(1, 5) + r(-2.4, 2.4), r(0.12, 0.4), r(0.02, 0.045), 0, [5, 2.7, 0.9], 1, 11, 1);
    for (let i = 0; i < (metal ? 2 : 5); i++) this.smoke.emit(p.x + nx * 0.05, p.y + ny * 0.05, p.z + nz * 0.05, nx * r(0.3, 1.8) + r(-0.4, 0.4), ny * r(0.3, 1.8) + r(0, 0.6), nz * r(0.3, 1.8) + r(-0.4, 0.4), r(0.35, 0.9), r(0.06, 0.14), r(0.5, 1), c, 0.42, 0.4, 3);
    const o = this.o; o.position.set(p.x + nx * 0.006, p.y + ny * 0.006, p.z + nz * 0.006); o.lookAt(p.x + nx, p.y + ny, p.z + nz + (ny ? 0.0001 : 0)); o.rotateZ(r(0, 6)); o.scale.setScalar(r(0.75, 1.2)); o.updateMatrix(); this.holes.setMatrixAt(this.hi = (this.hi + 1) % 220, o.matrix); this.holes.instanceMatrix.needsUpdate = true;
  }
  clearHoles() { for (let i = 0; i < 220; i++) this.holes.setMatrixAt(i, HIDE); this.holes.instanceMatrix.needsUpdate = true; for (const n of this.nades.values()) this.scene.remove(n.m); this.nades.clear(); }
  /** Armour puff in the victim's colour instead of gore. */
  body(p, team, head) { const c = team ? [0.35, 1.5, 2.6] : [2.6, 0.95, 0.25]; for (let i = 0; i < (head ? 18 : 9); i++) this.spark.emit(p.x, p.y, p.z, r(-2.4, 2.4), r(-0.5, 3), r(-2.4, 2.4), r(0.2, 0.5), r(0.025, 0.055), 0, c, 1, 9, 2); for (let i = 0; i < 3; i++) this.smoke.emit(p.x, p.y, p.z, r(-0.5, 0.5), r(0, 0.7), r(-0.5, 0.5), 0.5, 0.12, 0.8, [0.45, 0.4, 0.38], 0.35, 0, 3); }
  shell(p, right, vel) { this.sh[this.si = (this.si + 1) % 60] = { life: 2.2, x: p.x, y: p.y, z: p.z, vx: right.x * r(1.4, 2.4) + vel.x, vy: r(1.4, 2.4), vz: right.z * r(1.4, 2.4) + vel.z, a: r(0, 6), b: r(0, 6), s: r(-20, 20) }; }
  nade(m) { const o = this.nadeModel.clone(); this.scene.add(o); this.nades.set(m.id, { m: o, g: { x: m.o[0], y: m.o[1], z: m.o[2], vx: m.v[0], vy: m.v[1], vz: m.v[2] }, acc: 0, s: r(5, 12) }); }
  boom(id, a, me) {
    const n = this.nades.get(id); if (n) { this.scene.remove(n.m); this.nades.delete(id); } const p = new THREE.Vector3(...a), [x, y, z] = a;
    for (let i = 0; i < 26; i++) this.spark.emit(x, y + 0.2, z, r(-4, 4), r(0, 5.5), r(-4, 4), r(0.18, 0.42), r(0.7, 1.7), r(2, 5), [r(2.4, 4), r(0.8, 1.5), 0.22], 0.85, -2, 5);
    for (let i = 0; i < 60; i++) this.spark.emit(x, y + 0.1, z, r(-13, 13), r(1, 12), r(-13, 13), r(0.4, 1.1), r(0.03, 0.075), 0, [5, 2.4, 0.7], 1, 13, 1);
    for (let i = 0; i < 30; i++) { const d = r(0.1, 0.24); this.smoke.emit(x + r(-0.6, 0.6), y + r(0.1, 1), z + r(-0.6, 0.6), r(-3.4, 3.4), r(0.3, 3.6), r(-3.4, 3.4), r(1.1, 2.6), r(0.8, 1.6), r(0.9, 1.8), [d * 1.15, d, d * 0.9], 0.6, -0.5, 2.6); }
    this.light(p.clone().setY(y + 0.8), 260, 9, true); audio.play('boom', { at: p, ref: 14, gain: 1.5 }); this.shake = Math.min(1.4, this.shake + Math.max(0, 1.5 - p.distanceTo(me) / 15));
  }
  update(dt, camera, height) {
    const sc = height / (2 * Math.tan(camera.fov * Math.PI / 360)); this.spark.mat.uniforms.scale.value = this.smoke.mat.uniforms.scale.value = sc; this.spark.update(dt); this.smoke.update(dt);
    for (const t of this.tr) { if (!t.on) continue; t.m.visible = true; const v = 330, h = Math.min(t.L, t.t * v + 5), q = Math.max(0, h - 9); t.t += dt; if (q >= t.L - 0.1 || h - q < 0.1 || t.t > 0.6) { t.on = t.m.visible = false; continue; } t.m.scale.z = h - q; t.m.position.copy(t.a).addScaledVector(t.dir, (h + q) / 2); if (h >= t.L) t.t += dt; }
    for (const f of this.fl) if (f.s.visible && (f.t -= dt) <= 0) f.s.visible = false; for (const L of this.lights) { L.k *= Math.exp(-dt * L.d); L.l.intensity = L.k < 0.05 ? 0 : L.k; } this.shake *= Math.exp(-dt * 4.5);
    let any = false; this.sh.forEach((s, i) => { if (s.life <= 0) return; any = true; s.life -= dt; s.vy -= 12 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.y < 0.008) { s.y = 0.008; s.vy *= -0.35; s.vx *= 0.5; s.vz *= 0.5; s.s *= 0.4; } s.a += s.s * dt; s.b += s.s * 0.7 * dt; const o = this.o; if (s.life <= 0) { this.shells.setMatrixAt(i, HIDE); return; } o.position.set(s.x, s.y, s.z); o.rotation.set(s.a, s.b, 1.57); o.scale.setScalar(1); o.updateMatrix(); this.shells.setMatrixAt(i, o.matrix); }); if (any) this.shells.instanceMatrix.needsUpdate = true;
    for (const n of this.nades.values()) { for (n.acc += dt; n.acc >= NADE_DT; n.acc -= NADE_DT) if (stepNade(n.g, raycast)) { audio.play('bounce', { at: n.g, gain: 0.7 }); n.s *= 0.6; } n.m.position.set(n.g.x, n.g.y, n.g.z); n.m.rotation.x += n.s * dt; n.m.rotation.z += n.s * 0.6 * dt; if (Math.random() < dt * 30) this.smoke.emit(n.g.x, n.g.y, n.g.z, 0, 0.2, 0, 0.5, 0.05, 0.3, [0.8, 0.8, 0.8], 0.25, 0, 1); }
  }
}
