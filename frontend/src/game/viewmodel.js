// First-person weapon: poses, sway, recoil springs, and keyframed reloads with both hands.
import * as THREE from 'three';
import { buildGun, buildNade, buildHand } from './guns.js';
import { WEAPONS, RECOIL, reloadTime } from '../shared/config.js';
import { lazy } from './lazy.js';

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
  out.copy(f(pa, oa)).lerp(f(pb, ob), k); const at = n => (pa === n ? 1 - k : 0) + (pb === n ? k : 0); handTrack.bolt = at('bolt'); return at('hold'); // how much the hand is back in its usual place
}
const DOWN = [0, -0.34, 0.07];
const RELOAD = {
  gun: [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.03, 0.035, 0.03, 0.3, 0.12, -0.42], [0.26, -0.03, 0.02, 0.03, 0.34, 0.16, -0.5], [0.46, -0.035, 0.035, 0.03, 0.36, 0.14, -0.46], [0.565, -0.035, 0.06, 0.03, 0.42, 0.14, -0.4], [0.62, -0.03, 0.035, 0.03, 0.3, 0.1, -0.3]],
  gunRack: [[0.62, -0.03, 0.035, 0.03, 0.3, 0.1, -0.3], [0.72, 0, -0.03, -0.03, 0.1, -0.1, 0.24], [0.8, 0, -0.03, 0.0, 0.16, -0.12, 0.28], [0.84, 0, -0.025, -0.03, 0.08, -0.08, 0.22], [1, 0, 0, 0, 0, 0, 0]],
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
// where each gun sits when fired from the hip: stocks end behind the camera
const HIP = [V(0.112, -0.176, -0.262), V(0.11, -0.17, -0.258), V(0.126, -0.206, -0.3), V(0.088, -0.142, -0.36), V(0.112, -0.178, -0.262), V(0.1, -0.152, -0.305)];
// how the left hand lies: under the barrel, closed around an upright grip, or over the right hand
const turned = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)), UNDER = turned(0, 0.5, 0).multiply(turned(0, 0, 0.35)).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, -1), V(-1, 0, 0)))), UPRIGHT = turned(0.05, 0.3, 0.1), OVER = turned(-0.25, 0.25, 0.15), PULL = turned(0.15, 0.5, -1.25), LEFT = [UNDER, UNDER, UNDER, OVER, UPRIGHT, UNDER], GRIP = turned(-0.3, 0, 0);


export class ViewModel {
  constructor(env, flashTex) {
    this.scene = new THREE.Scene(); this.scene.environment = env; this.scene.environmentIntensity = 0.75;
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.01, 10);
    this.sun = new THREE.DirectionalLight(0xffc48a, 3); 
    this.flashLight = new THREE.PointLight(0xffa850, 0, 1.6, 1.6); this.scene.add(this.sun, this.sun.target, this.flashLight);
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.guns = []; this.gun(0);
    this.nade = lazy(buildNade()); this.nade.visible = false; this.scene.add(this.nade);
    this.setTeam(0);
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(3, 2.4, 1.8) }));
    this.flash.visible = false; this.root.add(this.flash);
    this.w = 0; this.next = 0; this.swap = 1; this.ads = 0; this.kick = V(); this.kv = V(); this.rot = V(); this.rv = V(); this.sway = V();
    this.bob = 0; this.reload = null; this.cycle = null; this.slide = 0; this.throwT = 1; this.fl = 0; this.land = 0; this.lv = 0; this.sprint = 0; this.cues = [];
    this.guns[0].visible = true; this.tmp = V(); this.tmp2 = V(); this.lq = new THREE.Quaternion();
  }
  /** Same sky and sun as the map. */
  light(look, sun) { this.scene.environment = look.env; this.sky = this.scene.environmentIntensity = look.envIntensity; this.sun.color.copy(sun.color); this.power = sun.intensity; }
  setTeam(t) {
    if (this.team === t) return; this.team = t;
    for (const h of [this.R, this.L]) if (h) { this.scene.remove(h.hand, h.arm); for (const p of [h.hand, h.arm]) p.traverse(o => o.geometry?.dispose()); }
    const c = t ? 0x2a93bd : 0xd8601f; this.R = buildHand(1, c, true); this.L = buildHand(-1, c); this.scene.add(this.R.hand, this.R.arm, this.L.hand, this.L.arm);
  }
  /** Builds a gun the first time it is needed. */
  gun(i) { if (this.guns[i]) return this.guns[i]; const g = this.guns[i] = lazy(buildGun[i]()); g.visible = false; this.root.add(g); return g; }
  select(w, instant) { this.reload = this.cycle = null; this.next = w; this.swap = instant ? 0.5 : Math.min(this.swap >= 0.5 ? 1 - this.swap : this.swap, 0.45); if (instant) this.show(w); }
  show(w) { this.gun(this.w).visible = false; this.w = w; this.gun(w).visible = true; }
  get busy() { return this.swap < 0.85 || this.throwT < 0.7; }
  startReload(w, mag) { this.reload = { t: 0, d: reloadTime(w, mag), rack: mag === 0, s: {} }; this.cycle = null; }
  fire(w) {
    const g = [1, 0.7, 2.6, 1.5, 0.85, 0.62][w] * (0.25 + 0.75 * RECOIL), a = 1 - this.ads * 0.55; // without recoil the gun still twitches a little, so shots can be felt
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
    const w = this.w, W = WEAPONS[w], g = this.gun(w), P = g.points;
    const spring = (x, v, k, c) => { for (const a of ['x', 'y', 'z']) { v[a] += (-k * x[a] - c * v[a]) * dt; x[a] += v[a] * dt; } };
    for (let i = 0; i < 2; i++) { dt /= 2; spring(this.kick, this.kv, 320, 24); spring(this.rot, this.rv, 260, 20); this.lv += (-180 * this.land - 18 * this.lv) * dt; this.land += this.lv * dt; dt *= 2; }
    // weapon swap: drop, switch model, raise
    if (this.swap < 1) { const was = this.swap; this.swap = Math.min(1, this.swap + dt * 2.3 * W.speed); if (was < 0.5 && this.swap >= 0.5) this.show(this.next); }
    const drop = 1 - Math.abs(this.swap < 0.5 ? 1 - this.swap * 2 : this.swap * 2 - 1);
    const wantAds = s.ads && !this.reload && this.swap >= 0.9 && this.throwT >= 0.9 && !(this.cycle && this.cycle.t > 0) ? 1 : 0;
    this.ads += Math.max(-dt / (W.adsTime * 0.8), Math.min(dt / W.adsTime, wantAds - this.ads)); const A = ease(this.ads);
    this.sprint += ((s.sprint && !this.reload && !wantAds ? 1 : 0) - this.sprint) * Math.min(1, dt * 9); const R = this.sprint;

    const target = V().copy(HIP[w]).lerp(this.tmp.copy(P.sight).negate(), A);
    const e = [(1 - A) * 0.012, (1 - A) * 0.045, (1 - A) * -0.03 + Math.sin(this.ads * Math.PI) * 0.07];
    this.bob += dt * (s.grounded ? s.speed : 0) * 1.42;
    const ba = Math.min(1, s.speed / 6) * (s.grounded ? 1 : 0.2) * (1 - A * 0.88) * (1 + R * 0.9);
    target.x += Math.sin(this.bob) * 0.0085 * ba; target.y -= Math.abs(Math.cos(this.bob)) * 0.0105 * ba - 0.004 * ba; e[2] += Math.sin(this.bob) * 0.018 * ba; e[0] += Math.cos(this.bob * 2) * 0.008 * ba;
    target.y += Math.sin(s.time * 1.5) * 0.0016 * (1 - A * 0.8); target.x += Math.sin(s.time * 0.8) * 0.0012 * (1 - A * 0.8);
    this.sway.x += (THREE.MathUtils.clamp(-s.dyaw * 0.5, -0.06, 0.06) - this.sway.x) * Math.min(1, dt * 11); this.sway.y += (THREE.MathUtils.clamp(-s.dpitch * 0.5, -0.05, 0.05) - this.sway.y) * Math.min(1, dt * 11);
    const q = 1 - A * 0.85; e[1] -= this.sway.x * q * 1.3; e[0] -= this.sway.y * q; target.x -= this.sway.x * 0.25 * q; target.y += this.sway.y * 0.2 * q; e[2] += this.sway.x * q * 1.2;
    e[0] -= R * 0.32; e[1] += R * 0.62; e[2] += R * 0.22; target.y -= R * 0.03; target.x -= R * 0.02;       // sprint carry
    target.y -= drop * 0.26 - this.land * 0.05; e[0] -= drop * 0.75;

    // reload / bolt cycle
    const mag = g.parts.mag, bolt = g.parts.bolt, L = V(), Rp = V().copy(P.grip); mag.position.set(0, 0, 0); if (g.boltHome) bolt.position.copy(g.boltHome); else bolt.position.set(0, 0, 0); bolt.rotation.z = 0; L.copy(P.hold); let held = 1, pull = 0;
    const pose = k => { target.x += k[0]; target.y += k[1]; target.z += k[2]; e[0] += k[3]; e[1] += k[4]; e[2] += k[5]; };
    const cue = (o, n, t) => { if (o.t >= t && !o.s?.[n]) { (o.s ??= {})[n] = 1; s.onCue?.(n, w); } };
    if (this.reload) {
      const r = this.reload; r.t += dt / r.d; const t = r.t, k = r.rack ? 1 : 1 / 1.12, u = Math.min(1, t * (r.rack ? 1 : 1.0));
      if (t >= 1) this.reload = null;
      else {
        pose(track(u < 0.62 ? RELOAD.gun : r.rack ? RELOAD.gunRack : RELOAD.gunEnd, u));
        const m = track(RELOAD.mag, u); mag.position.set(...m);
        held = handTrack(u < 0.63 ? RELOAD.left : r.rack && w !== 2 ? RELOAD.leftRack : RELOAD.leftEnd, u, P, L); pull = handTrack.bolt;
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
    const LQ = this.lq.copy(UPRIGHT).slerp(LEFT[w], held); if (pull) { LQ.slerp(PULL, pull); L.x -= 0.03 * pull; L.y -= 0.014 * pull; }
    place(this.R, Rp, V(0.26, -0.4, 0.3), GRIP);
    if (this.throwT < 0.75) { const t = this.throwT / 0.75, p = track([[0, -0.2, -0.45, -0.2], [0.35, -0.24, -0.06, -0.22], [0.55, -0.1, 0.02, -0.5], [1, -0.12, -0.5, -0.45]], t); this.L.hand.position.set(...p); this.L.hand.rotation.set(0.5, 0.3, 0.4); this.L.arm.position.copy(this.L.hand.position); this.L.arm.lookAt(-0.35, -0.55, 0.2); this.nade.visible = t < 0.55; this.nade.position.copy(this.L.hand.position).add(V(0.0, 0.015, -0.01)); }
    else { place(this.L, L, V(-0.3, -0.46, 0.02), LQ); this.nade.visible = false; }

    this.fl -= dt; this.flash.visible = this.fl > 0; this.flashLight.intensity = this.fl > 0 ? 2.5 : 0; this.flashLight.position.set(0.1, 0, -0.7);
    // light the gun by the world sun: rotate the direction into camera space
    this.sun.position.copy(s.sunDir).applyQuaternion(this.tmpQ ? this.tmpQ.copy(s.quat).invert() : (this.tmpQ = s.quat.clone().invert())); const near = Math.min(1, dt * 7); this.sun.intensity += ((s.lit ? this.power : 0) - this.sun.intensity) * near; this.scene.environmentIntensity += (this.sky * (s.shade ?? 1) - this.scene.environmentIntensity) * near;
  }
}
