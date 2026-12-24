// First-person weapon: poses, sway, recoil springs, and keyframed reloads with both hands.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildGun, buildNade, tint, gunMats } from './guns.js';
import { WEAPONS, reloadTime } from '../shared/config.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = t => t * t * (3 - 2 * t);
/** keys: [[time, ...values]] sampled with smooth interpolation */
function track(keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], k = ease(Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0] || 1))));
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k);
}
/** hand keys: [time, pointName, dx, dy, dz] */
function handTrack(keys, t, pts, out) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [ta, pa, ...oa] = keys[i], [tb, pb, ...ob] = keys[i + 1], k = ease(Math.max(0, Math.min(1, (t - ta) / (tb - ta || 1))));
  const f = (n, o) => V(o[0] || 0, o[1] || 0, o[2] || 0).add(pts[n]);
  return out.copy(f(pa, oa)).lerp(f(pb, ob), k);
}
const DOWN = [0, -0.34, 0.07];
const RELOAD = {
  gun: [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.03, 0.035, 0.03, 0.3, 0.12, -0.42], [0.26, -0.03, 0.02, 0.03, 0.34, 0.16, -0.5], [0.46, -0.035, 0.035, 0.03, 0.36, 0.14, -0.46], [0.565, -0.035, 0.06, 0.03, 0.42, 0.14, -0.4], [0.62, -0.03, 0.035, 0.03, 0.3, 0.1, -0.3]],
  gunRack: [[0.62, -0.03, 0.035, 0.03, 0.3, 0.1, -0.3], [0.72, -0.02, 0.02, 0.02, 0.14, -0.1, 0.3], [0.8, -0.02, 0.02, 0.045, 0.2, -0.12, 0.34], [0.84, -0.02, 0.02, 0.01, 0.1, -0.08, 0.26], [1, 0, 0, 0, 0, 0, 0]],
  gunEnd: [[0.62, -0.03, 0.035, 0.03, 0.3, 0.1, -0.3], [0.8, 0.0, -0.012, 0, -0.03, 0, 0.03], [1, 0, 0, 0, 0, 0, 0]],
  mag: [[0.18, 0, 0, 0], [0.33, ...DOWN], [0.44, ...DOWN], [0.545, 0, -0.045, 0.012], [0.575, 0, 0, 0]],
  left: [[0, 'hold'], [0.15, 'mag'], [0.18, 'mag'], [0.33, 'mag', ...DOWN], [0.44, 'mag', ...DOWN], [0.545, 'mag', 0, -0.045, 0.012], [0.575, 'mag'], [0.63, 'mag', 0, -0.03, 0]],
  leftRack: [[0.63, 'mag', 0, -0.03, 0], [0.73, 'bolt'], [0.8, 'bolt', 0, 0, 0.075], [0.825, 'bolt', -0.03, 0.02, 0.07], [1, 'hold']],
  leftEnd: [[0.63, 'mag', 0, -0.03, 0], [0.85, 'hold'], [1, 'hold']],
  bolt: [[0.735, 0], [0.8, 0.07], [0.835, 0]],
};
// sniper bolt cycle: hand to bolt, lift, pull, push, drop, back to grip
const CYCLE = {
  gun: [[0, 0, 0, 0, 0, 0, 0], [0.25, -0.02, 0.0, 0.01, 0.05, 0.05, -0.16], [0.5, -0.02, -0.005, 0.03, 0.09, 0.05, -0.2], [0.75, -0.02, 0, 0.01, 0.04, 0.03, -0.14], [1, 0, 0, 0, 0, 0, 0]],
  right: [[0, 'grip'], [0.22, 'bolt'], [0.33, 'bolt', -0.015, 0.06, 0], [0.5, 'bolt', -0.015, 0.06, 0.085], [0.66, 'bolt', -0.015, 0.06, 0], [0.76, 'bolt'], [1, 'grip']],
  turn: [[0.22, 0, 0], [0.33, 1.1, 0], [0.5, 1.1, 0.085], [0.66, 1.1, 0], [0.76, 0, 0]],
};
const HIP = [V(0.115, -0.165, -0.33), V(0.11, -0.16, -0.31), V(0.125, -0.175, -0.32), V(0.085, -0.135, -0.38), V(0.115, -0.165, -0.33), V(0.1, -0.15, -0.34)];

function buildHand(side, sleeve) {
  const g = [], box = (hex, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = tint(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.38), hex); q.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); g.push(q); };
  const GL = 0x2a2c2e, KN = 0x15171a, s = side;
  // palm beside the held surface, four curled fingers in front, thumb behind
  box(GL, 0.034, 0.086, 0.078, s * 0.034, -0.002, 0.012); box(KN, 0.012, 0.062, 0.05, s * 0.053, 0.004, 0.006); box(sleeve, 0.012, 0.018, 0.044, s * 0.056, 0.022, 0.01);
  for (let i = 0; i < 4; i++) { const y = 0.033 - i * 0.0215; box(GL, 0.03, 0.0205, 0.024, s * 0.03, y, -0.034, 0, s * 0.5, 0); box(GL, 0.044, 0.0195, 0.021, s * 0.002, y, -0.04); box(KN, 0.022, 0.0185, 0.03, -s * 0.024, y, -0.026); }
  box(GL, 0.024, 0.024, 0.06, -s * 0.004, 0.044, 0.022, 0.2, s * 0.6, 0); box(GL, 0.02, 0.021, 0.034, -s * 0.024, 0.044, -0.006, 0, 0, 0);
  const hand = new THREE.Mesh(mergeGeometries(g), gunMats.poly);
  // forearm runs along +z from the wrist
  const a = [], cyl = (hex, r1, r2, len, z) => { const q = new THREE.CylinderGeometry(r2, r1, len, 16); q.rotateX(Math.PI / 2); q.translate(0, 0, z); a.push(tint(q, hex)); };
  cyl(KN, 0.037, 0.036, 0.05, 0.03); cyl(sleeve, 0.041, 0.043, 0.02, 0.06); cyl(0x3d4238, 0.042, 0.06, 0.42, 0.27); cyl(0x33372f, 0.05, 0.051, 0.012, 0.15); cyl(0x33372f, 0.0545, 0.055, 0.012, 0.22);
  const arm = new THREE.Mesh(mergeGeometries(a), gunMats.poly);
  return { hand, arm, wrist: V(s * 0.036, -0.022, 0.035) };
}

export class ViewModel {
  constructor(env, flashTex) {
    this.scene = new THREE.Scene(); this.scene.environment = env; this.scene.environmentIntensity = 0.75;
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.01, 10);
    this.sun = new THREE.DirectionalLight(0xffc48a, 3); 
    this.flashLight = new THREE.PointLight(0xffa850, 0, 1.6, 1.6); this.scene.add(this.sun, this.sun.target, this.flashLight);
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.guns = buildGun.map(f => { const g = f(); g.visible = false; this.root.add(g); return g; });
    this.nade = buildNade(); this.nade.visible = false; this.scene.add(this.nade);
    this.setTeam(0);
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(3, 2.4, 1.8) }));
    this.flash.visible = false; this.root.add(this.flash);
    this.w = 0; this.next = 0; this.swap = 1; this.ads = 0; this.kick = V(); this.kv = V(); this.rot = V(); this.rv = V(); this.sway = V();
    this.bob = 0; this.reload = null; this.cycle = null; this.slide = 0; this.throwT = 1; this.fl = 0; this.land = 0; this.lv = 0; this.sprint = 0; this.cues = [];
    this.guns[0].visible = true; this.tmp = V(); this.tmp2 = V();
  }
  /** Same sky and sun as the map. */
  light(look, sun) { this.scene.environment = look.env; this.scene.environmentIntensity = look.envIntensity; this.sun.color.copy(sun.color); this.power = sun.intensity; }
  setTeam(t) {
    if (this.team === t) return; this.team = t;
    for (const h of [this.R, this.L]) if (h) { this.scene.remove(h.hand, h.arm); h.hand.geometry.dispose(); h.arm.geometry.dispose(); }
    const c = t ? 0x2a93bd : 0xd8601f; this.R = buildHand(1, c); this.L = buildHand(-1, c); this.scene.add(this.R.hand, this.R.arm, this.L.hand, this.L.arm);
  }
  select(w, instant) { this.reload = this.cycle = null; this.next = w; this.swap = instant ? 0.5 : Math.min(this.swap >= 0.5 ? 1 - this.swap : this.swap, 0.45); if (instant) this.show(w); }
  show(w) { this.guns[this.w].visible = false; this.w = w; this.guns[w].visible = true; }
  get busy() { return this.swap < 0.85 || this.throwT < 0.7; }
  startReload(w, mag) { this.reload = { t: 0, d: reloadTime(w, mag), rack: mag === 0, s: {} }; this.cycle = null; }
  fire(w) {
    const g = [1, 0.7, 2.6, 1.5, 0.85, 0.62][w], a = 1 - this.ads * 0.55;
    this.kv.z += 1.15 * g * a; this.kv.y += 0.1 * g * a; this.rv.x += 3.1 * g * a * (w === 0 ? 0.7 : 1); this.rv.z += (Math.random() - 0.5) * 3 * g * a; this.rv.y += (Math.random() - 0.5) * 1.6 * g * a;
    this.slide = 1; this.fl = w === 1 || w === 5 ? 0.028 : 0.045;
    const p = this.guns[w].points.muzzle, s = [0.34, 0.16, 0.55, 0.26, 0.32, 0.26][w] * (0.8 + Math.random() * 0.5) * (1 - this.ads * 0.35);
    this.flash.position.copy(p); this.flash.position.z -= 0.02; this.flash.scale.setScalar(s); this.flash.rotation.z = Math.random() * 6.3;
    if (w === 2) this.cycle = { t: -0.28, d: 0.82 };
  }
  throwNade() { this.throwT = 0; this.reload = null; }
  /** Muzzle or ejection port in world space, given the main camera. */
  world(name, cam, out) { const g = this.guns[this.w]; out.copy(g.points[name]); g.localToWorld(out); const k = Math.tan(cam.fov * Math.PI / 360) / Math.tan(this.camera.fov * Math.PI / 360); out.x *= k; out.y *= k; return cam.localToWorld(out); }

  update(dt, s) { // s: { ads, speed, grounded, sprint, dyaw, dpitch, time, quat, onCue }
    const w = this.w, W = WEAPONS[w], g = this.guns[w], P = g.points;
    const spring = (x, v, k, c) => { for (const a of ['x', 'y', 'z']) { v[a] += (-k * x[a] - c * v[a]) * dt; x[a] += v[a] * dt; } };
    for (let i = 0; i < 2; i++) { dt /= 2; spring(this.kick, this.kv, 320, 24); spring(this.rot, this.rv, 260, 20); this.lv += (-180 * this.land - 18 * this.lv) * dt; this.land += this.lv * dt; dt *= 2; }
    // weapon swap: drop, switch model, raise
    if (this.swap < 1) { const was = this.swap; this.swap = Math.min(1, this.swap + dt * 2.3 * W.speed); if (was < 0.5 && this.swap >= 0.5) this.show(this.next); }
    const drop = 1 - Math.abs(this.swap < 0.5 ? 1 - this.swap * 2 : this.swap * 2 - 1);
    const wantAds = s.ads && !this.reload && this.swap >= 0.9 && this.throwT >= 0.9 && !(this.cycle && this.cycle.t > 0) ? 1 : 0;
    this.ads += Math.max(-dt / (W.adsTime * 0.8), Math.min(dt / W.adsTime, wantAds - this.ads)); const A = ease(this.ads);
    this.sprint += ((s.sprint && !this.reload && !wantAds ? 1 : 0) - this.sprint) * Math.min(1, dt * 9); const R = this.sprint;

    const target = V().copy(HIP[w]).lerp(this.tmp.copy(P.sight).negate(), A);
    const e = [0, 0, 0];
    this.bob += dt * (s.grounded ? s.speed : 0) * 1.42;
    const ba = Math.min(1, s.speed / 6) * (s.grounded ? 1 : 0.2) * (1 - A * 0.88) * (1 + R * 0.9);
    target.x += Math.sin(this.bob) * 0.0085 * ba; target.y -= Math.abs(Math.cos(this.bob)) * 0.0105 * ba - 0.004 * ba; e[2] += Math.sin(this.bob) * 0.018 * ba; e[0] += Math.cos(this.bob * 2) * 0.008 * ba;
    target.y += Math.sin(s.time * 1.5) * 0.0016 * (1 - A * 0.8); target.x += Math.sin(s.time * 0.8) * 0.0012 * (1 - A * 0.8);
    this.sway.x += (THREE.MathUtils.clamp(-s.dyaw * 0.5, -0.06, 0.06) - this.sway.x) * Math.min(1, dt * 11); this.sway.y += (THREE.MathUtils.clamp(-s.dpitch * 0.5, -0.05, 0.05) - this.sway.y) * Math.min(1, dt * 11);
    const q = 1 - A * 0.85; e[1] -= this.sway.x * q * 1.3; e[0] -= this.sway.y * q; target.x -= this.sway.x * 0.25 * q; target.y += this.sway.y * 0.2 * q; e[2] += this.sway.x * q * 1.2;
    e[0] -= R * 0.32; e[1] += R * 0.62; e[2] += R * 0.22; target.y -= R * 0.03; target.x -= R * 0.02;       // sprint carry
    target.y -= drop * 0.26 - this.land * 0.05; e[0] -= drop * 0.75;

    // reload / bolt cycle
    const mag = g.parts.mag, bolt = g.parts.bolt, L = V(), Rp = V().copy(P.grip); mag.position.set(0, 0, 0); if (g.boltHome) bolt.position.copy(g.boltHome); else bolt.position.set(0, 0, 0); bolt.rotation.z = 0; L.copy(P.hold);
    const pose = k => { target.x += k[0]; target.y += k[1]; target.z += k[2]; e[0] += k[3]; e[1] += k[4]; e[2] += k[5]; };
    const cue = (o, n, t) => { if (o.t >= t && !o.s?.[n]) { (o.s ??= {})[n] = 1; s.onCue?.(n, w); } };
    if (this.reload) {
      const r = this.reload; r.t += dt / r.d; const t = r.t, k = r.rack ? 1 : 1 / 1.12, u = Math.min(1, t * (r.rack ? 1 : 1.0));
      if (t >= 1) this.reload = null;
      else {
        pose(track(u < 0.62 ? RELOAD.gun : r.rack ? RELOAD.gunRack : RELOAD.gunEnd, u));
        const m = track(RELOAD.mag, u); mag.position.set(...m);
        handTrack(u < 0.63 ? RELOAD.left : r.rack && w !== 2 ? RELOAD.leftRack : RELOAD.leftEnd, u, P, L);
        if (r.rack && w !== 2) bolt.position.z += track(RELOAD.bolt, u)[0] * (w === 3 ? 0.55 : 1);
        if (r.rack && w === 2 && u > 0.64) { const c = (u - 0.64) / 0.34; if (c < 1) { handTrack(CYCLE.right, c, P, Rp); const [a, z] = track(CYCLE.turn, c); bolt.rotation.z = a; bolt.position.z += z; } }
        cue(r, 'out', 0.17); cue(r, 'in', 0.56); if (r.rack) cue(r, 'rack', 0.75);
      }
    } else if (this.cycle) {
      const c = this.cycle; c.t += dt / c.d;
      if (c.t >= 1) this.cycle = null; else if (c.t > 0) { pose(track(CYCLE.gun, c.t)); handTrack(CYCLE.right, c.t, P, Rp); const [a, z] = track(CYCLE.turn, c.t); bolt.rotation.z = a; bolt.position.z += z; cue(c, 'rack', 0.25); cue(c, 'eject', 0.45); }
    }
    this.slide = Math.max(0, this.slide - dt * (w === 3 ? 13 : 20)); if (w !== 2) bolt.position.z += this.slide * (w === 3 ? 0.032 : 0.03);
    if (s.empty && w === 3 && !this.reload) bolt.position.z += 0.032;

    // grenade throw: left hand swings through while the gun dips
    if (this.throwT < 1) { this.throwT = Math.min(1, this.throwT + dt * 1.9); const d = Math.sin(this.throwT * Math.PI); target.y -= d * 0.09; e[2] += d * 0.25; e[1] += d * 0.2; }

    this.root.position.copy(target).add(this.kick); this.root.rotation.set(e[0] + this.rot.x, e[1] + this.rot.y, e[2] + this.rot.z, 'YXZ'); this.root.updateMatrixWorld(true);
    const place = (H, p, elbow, follow) => {
      H.hand.position.copy(this.root.localToWorld(p)); H.hand.quaternion.copy(this.root.quaternion).multiply(follow);
      H.arm.position.copy(this.tmp2.copy(H.wrist).applyQuaternion(H.hand.quaternion).add(H.hand.position)); H.arm.lookAt(elbow);
    };
    const RQ = ViewModel.RQ, LQ = w === 3 ? ViewModel.LP : ViewModel.LQ;
    place(this.R, Rp, V(0.3, -0.42, 0.22), RQ);
    if (this.throwT < 0.75) { const t = this.throwT / 0.75, p = track([[0, -0.2, -0.45, -0.2], [0.35, -0.24, -0.06, -0.22], [0.55, -0.1, 0.02, -0.5], [1, -0.12, -0.5, -0.45]], t); this.L.hand.position.set(...p); this.L.hand.rotation.set(0.5, 0.3, 0.4); this.L.arm.position.copy(this.L.hand.position); this.L.arm.lookAt(-0.35, -0.55, 0.2); this.nade.visible = t < 0.55; this.nade.position.copy(this.L.hand.position).add(V(0.0, 0.015, -0.01)); }
    else { place(this.L, L, V(-0.34, -0.5, 0.05), LQ); this.nade.visible = false; }

    this.fl -= dt; this.flash.visible = this.fl > 0; this.flashLight.intensity = this.fl > 0 ? 2.5 : 0; this.flashLight.position.set(0.1, 0, -0.7);
    // light the gun by the world sun: rotate the direction into camera space
    this.sun.position.copy(s.sunDir).applyQuaternion(this.tmpQ ? this.tmpQ.copy(s.quat).invert() : (this.tmpQ = s.quat.clone().invert())); this.sun.intensity += ((s.lit ? this.power : 0) - this.sun.intensity) * Math.min(1, dt * 7);
  }
}
ViewModel.RQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0, 0));
ViewModel.LQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 0, 1.15));
ViewModel.LP = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.25, 0.25, 0.15));
