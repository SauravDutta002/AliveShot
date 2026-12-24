import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { MOVE, WEAPONS, RULES, F, GRENADE, INTERP_MS, TEAMS, reloadTime } from '../shared/config.js';
import { raycast, boxes, pickups, ARENA } from '../shared/map.js';
import { moveBody, overlap, rayPlayer } from '../shared/physics.js';
import { buildWorld, SUN } from './world.js';
import { ViewModel } from './viewmodel.js';
import { Character } from './character.js';
import { Effects } from './fx.js';
import { audio } from './audio.js';
import { net } from '../net.js';
import { get, set } from '../store.js';
import { goFullscreen, keepAwake, buzz } from '../device.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const r3 = v => Math.round(v * 1000) / 1000;
const QUALITY = { low: { pr: 1, every: 3, shadow: 1024, post: false, samples: 0 }, medium: { pr: 1.25, every: 2, shadow: 2048, post: true, samples: 2 }, high: { pr: 2, every: 1, shadow: 4096, post: true, samples: 4 } };
const Final = {
  uniforms: { tDiffuse: { value: null }, hurt: { value: 0 }, dead: { value: 0 } },
  vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float hurt,dead; varying vec2 v;
    vec3 aces(vec3 c){ mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=a*(c*.95/.6); c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(b*c,0.,1.); }
    void main(){ vec2 d=v-.5; float r=dot(d,d); vec2 o=d*r*(.006+hurt*.035); vec3 c=vec3(texture2D(tDiffuse,v+o).r, texture2D(tDiffuse,v).g, texture2D(tDiffuse,v-o).b);
      c=aces(c); c=mix(c*12.92, 1.055*pow(max(c,1e-5),vec3(1./2.4))-.055, step(.0031308,c));
      float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.03-dead*.85); c+=(vec3(-.012,.004,.02)*(1.-l)+vec3(.014,.004,-.014)*l); c*=1.-r*(.62+dead*.8);
      c=mix(c, vec3(.55,.04,.02)*(.4+l), hurt*smoothstep(.1,.55,r)*.85); float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); gl_FragColor=vec4(c+(n-.5)/255.,1.); }`,
};

export class Game {
  constructor(canvas) {
    this.canvas = canvas; this.ui = {}; // ui: DOM nodes the HUD registers for per-frame writes
    const R = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.95;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(70, 1, 0.06, 900); this.world = buildWorld(R, this.scene); this.vm = new ViewModel(this.world.env, this.world.T.flash); this.fx = new Effects(this.scene, this.world.T);
    this.remotes = new Map(); this.keys = new Set(); this.me = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grounded: true }; this.yaw = this.pitch = 0; this.rec = [0, 0]; this.w = 0; this.last = 0; this.ammo = WEAPONS.map(w => ({ mag: w.mag, res: w.reserve })); this.nades = 2; this.nextShot = 0; this.h = MOVE.stand; this.stepY = 0; this.slideT = 0; this.bloom = 0; this.hurt = 0; this.time = 0; this.sendAt = 0; this.orbit = 0.6; this.stepDist = 0; this.scale = 1; this.slow = 0; this.seen = {}; this.fov = 70; this.uid = 0; this.stick = [0, 0]; this.stickRun = false; this.target = null;
    this.minimapBase(); this.applySettings(); this.events(); this.warm(); this.icons(); net.on = m => this.msg(m);
    this.prev = performance.now(); this.frame = this.frame.bind(this); this.raf = requestAnimationFrame(this.frame); set({ ready: true });
  }
  get playing() { return get().phase === 'play'; }

  // ---- renderer ----
  applySettings() {
    const s0 = get(), s = s0.settings; audio.volume(s.vol); if (s.quality === this.q) return; this.q = s.quality; this.setQuality(s.quality === 'auto' ? (s0.touch ? 'low' : 'medium') : s.quality); }
  setQuality(name) {
    const q = this.Q = QUALITY[name] || QUALITY.medium; this.tier = name; this.scale = 1; this.slow = 0; this.world.setCheap(!q.post); this.world.setShadow(q.shadow); this.composer?.dispose(); this.composer = null;
    if (q.post) { const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.samples }), c = this.composer = new EffectComposer(this.r, rt); c.addPass(new RenderPass(this.scene, this.cam)); const v = this.vmPass = new RenderPass(this.vm.scene, this.vm.camera); v.clear = false; v.clearDepth = true; c.addPass(v); const bl = this.bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.55, 1.15), full = bl.setSize.bind(bl); bl.setSize = (w, h) => full(w / 2, h / 2); c.addPass(bl); // glow is soft, so quarter resolution is enough
      c.addPass(this.final = new ShaderPass(Final)); this.final.material.toneMapped = false; }
    this.resize(); if (this.warmed) this.warm();
  }
  resize() { const w = innerWidth, h = innerHeight; if (!w || !h) return; const pr = Math.min(devicePixelRatio, this.Q.pr * (get().touch ? 1.5 : 1)) * this.scale; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.composer?.setPixelRatio(pr); this.composer?.setSize(w, h); for (const c of [this.cam, this.vm.camera]) { c.aspect = w / h; c.updateProjectionMatrix(); } this.pxH = h * pr; }
  draw(vm) {
    // the sun does not move, so on lower tiers shadows can refresh every second or third frame
    const sh = this.r.shadowMap; sh.autoUpdate = false; sh.needsUpdate = (this.fn = (this.fn || 0) + 1) % this.Q.every === 0 || !this.world.sun.shadow.map;
    if (this.composer) { this.vmPass.enabled = vm; this.final.uniforms.hurt.value = this.hurt; this.final.uniforms.dead.value += ((this.playing && this.deadAt ? 1 : 0) - this.final.uniforms.dead.value) * 0.08; this.composer.render(); }
    else { const R = this.r; R.autoClear = true; R.render(this.scene, this.cam); if (vm) { R.autoClear = false; R.clearDepth(); R.render(this.vm.scene, this.vm.camera); R.autoClear = true; } }
  }
  /** Draw everything once behind the menu so shaders are compiled before the first fight. */
  warm() { this.warmed = true; const keep = [this.vm.w, this.cam.position.clone()]; const c = [0, 1].map(t => { const c = new Character(t, 'x', true); c.root.position.set(t * 2, 0, -4); this.scene.add(c.root); c.guns.forEach(g => { g.visible = true; }); return c; }); this.vm.guns.forEach(g => { g.visible = true; }); this.vm.flash.visible = this.vm.nade.visible = true; this.fx.fl.forEach(f => { f.s.visible = true; }); this.fx.tr[0].m.visible = true; const n = this.fx.nadeModel.clone(); this.scene.add(n); this.cam.position.set(0, 1.6, 0);
    // queue every shader first: the driver builds them in parallel, instead of one by one as each is drawn
    const R = this.r; R.debug.checkShaderErrors = import.meta.env.DEV; R.setRenderTarget(this.composer ? this.composer.renderTarget1 : null); R.compile(this.scene, this.cam); R.compile(this.vm.scene, this.vm.camera); R.setRenderTarget(null);
    this.draw(true); c.forEach(x => x.dispose()); this.scene.remove(n); this.vm.guns.forEach((g, i) => { g.visible = i === keep[0]; }); this.cam.position.copy(keep[1]); this.vm.flash.visible = this.vm.nade.visible = false; this.fx.fl.forEach(f => { f.s.visible = false; }); this.fx.tr[0].m.visible = false; }

  /** Side-on silhouettes of the real models, used as HUD and kill-feed icons. */
  icons() {
    const W = 320, H = 120, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.1875, -0.1875, 0.01, 5), white = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }); sc.overrideMaterial = white; cam.position.set(-2, 0, 0); cam.lookAt(0, 0, 0);
    const old = this.r.getClearAlpha(); this.r.setClearAlpha(0); const out = [...this.vm.guns, this.vm.nade].map(src => {
      const g = src.clone(); g.visible = true; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(V()), s = b.getSize(V()), k = Math.min(0.96 / s.z, 0.35 / s.y); g.scale.setScalar(k); g.position.copy(c).multiplyScalar(-k); sc.add(g); this.r.setRenderTarget(rt); this.r.clear(); this.r.render(sc, cam); const px = new Uint8Array(W * H * 4); this.r.readRenderTargetPixels(rt, 0, 0, W, H, px); sc.remove(g);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), im = x.createImageData(W, H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = (j * W + i) * 4, a = px[((H - 1 - j) * W + i) * 4 + 3]; im.data[q] = im.data[q + 1] = im.data[q + 2] = 255; im.data[q + 3] = a; } x.putImageData(im, 0, 0); return cv.toDataURL();
    }); this.r.setRenderTarget(null); this.r.setClearAlpha(old); rt.dispose(); set({ icons: out });
  }

  // ---- input ----
  events() {
    const on = (t, e, f, o) => { t.addEventListener(e, f, o); (this.off ??= []).push(() => t.removeEventListener(e, f, o)); };
    on(window, 'resize', () => this.resize()); on(document, 'pointerlockchange', () => { const l = document.pointerLockElement === this.canvas; set({ locked: l }); if (!l) { this.keys.clear(); this.fire = this.aim = false; } });
    on(this.canvas, 'mousedown', e => { audio.init(); if (!get().locked) { this.lock(); return; } if (e.button === 0) { this.fire = true; this.trigger = true; } if (e.button === 2) this.aim = true; }); on(window, 'mouseup', e => { if (e.button === 0) this.fire = false; if (e.button === 2) this.aim = false; }); on(window, 'contextmenu', e => this.playing && e.preventDefault());
    on(document, 'mousemove', e => { if (!get().locked || Math.abs(e.movementX) > 700) return; const k = 0.0021 * get().settings.sens * (this.cam.fov / 82); this.yaw = wrap(this.yaw - e.movementX * k); this.pitch = clamp(this.pitch - e.movementY * k, -1.52, 1.52); });
    on(window, 'wheel', e => { if (get().locked && Math.abs(e.deltaY) > 1) { const now = performance.now(); if (now - (this.wheelAt || 0) > 90) { this.wheelAt = now; this.select((this.w + (e.deltaY > 0 ? 1 : WEAPONS.length - 1)) % WEAPONS.length); } } }, { passive: true });
    on(window, 'keydown', e => {
      if (e.target.closest?.('input,select')) return; if (!this.playing) return; if (e.code === 'Tab') { e.preventDefault(); set({ showScores: true }); return; } if (!get().locked) return; if (e.code === 'Enter' || e.code === 'KeyT') { e.preventDefault(); document.exitPointerLock(); set({ chatOpen: true }); return; } if (['Space', 'Slash', 'Quote'].includes(e.code)) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code);
      const n = /^Digit[1-9]$/.test(e.code) ? e.code[5] - 1 : -1; if (n >= 0 && n < WEAPONS.length) this.select(n); else if (e.code === 'KeyQ') this.select(this.last); else if (e.code === 'KeyR') this.reload(); else if (e.code === 'KeyG') this.toss(); else if (e.code === 'KeyC') this.trySlide = true; else if (e.code === 'Space') this.jumpAt = performance.now();
    });
    on(window, 'keyup', e => { this.keys.delete(e.code); if (e.code === 'Tab') set({ showScores: false }); }); on(window, 'blur', () => { this.keys.clear(); this.fire = this.aim = false; set({ showScores: false }); });
  }
  // ---- touch input (see ui/Touch.jsx) ----
  wakeAudio() { audio.init(); }
  look(dx, dy) {
    const s = get().settings, k = 0.0052 * s.touchSens * (this.cam.fov / 82) * (this.target ? 0.6 : 1);
    this.yaw = wrap(this.yaw - dx * k); this.pitch = clamp(this.pitch - dy * k * 0.85, -1.52, 1.52);
  }
  toggleAim() { if (this.alive) { this.aim = !this.aim; set({ aiming: this.aim }); } }
  toggleCrouch() { if (!this.alive) return; if (this.sprinting) this.trySlide = true; else if (!this.keys.delete('KeyC')) this.keys.add('KeyC'); set({ low: this.keys.has('KeyC') }); }
  jump() { if (this.keys.delete('KeyC')) set({ low: false }); this.jumpAt = performance.now(); }
  /** Thumbs are less precise than a mouse: slow the view over an enemy and lean gently toward them while shooting. */
  assist(dt) {
    if (!get().locked) { this.target = null; return; }
    const e = this.eye();
    if (this.time > (this.seekAt || 0)) {
      this.seekAt = this.time + 0.08; this.target = null; let best = 1;
      for (const r of this.remotes.values()) {
        if (!r.alive || r.team === this.team) continue; const dx = r.x - e.x, dz = r.z - e.z, d = Math.hypot(dx, dz); if (d > 60) continue;
        const off = Math.hypot(wrap(Math.atan2(-dx, -dz) - this.yaw), Math.atan2(r.y + 1.15 - e.y, d) - this.pitch) / (0.03 + 0.7 / Math.max(d, 3)); if (off >= best) continue;
        const L = Math.hypot(dx, r.y + 1.2 - e.y, dz), h = raycast(e.x, e.y, e.z, dx / L, (r.y + 1.2 - e.y) / L, dz / L, L); if (!h) { best = off; this.target = r; }
      }
    }
    const t = this.target; if (!get().touch || !t || !t.alive || !(this.fire || this.aim)) return; const dx = t.x - e.x, dz = t.z - e.z, k = Math.min(1, dt * 2.6); this.yaw = wrap(this.yaw + wrap(Math.atan2(-dx, -dz) - this.yaw) * k); this.pitch += (Math.atan2(t.y + 1.15 - e.y, Math.hypot(dx, dz)) - this.pitch) * k * 0.6;
  }
  /** True when the crosshair is on an enemy (for the auto-fire option). */
  onTarget() { const r = this.target; if (!r || !r.alive) return false; const e = this.eye(), c = Math.cos(this.pitch), h = rayPlayer(e.x, e.y, e.z, -Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c, r, r.flags & (F.crouch | F.slide) ? MOVE.crouch : MOVE.stand, r.yaw); return !!h; }
  lock() { audio.init(); if (get().touch) { goFullscreen(); set({ locked: true }); return; } try { const p = this.canvas.requestPointerLock({ unadjustedMovement: true }); p?.catch?.(e => { if (e.name === 'NotSupportedError') this.canvas.requestPointerLock()?.catch?.(() => {}); }); } catch { /* the resume prompt stays up */ } }
  dispose() { cancelAnimationFrame(this.raf); this.off.forEach(f => f()); }

  // ---- server messages ----
  info(id) { return get().lobby?.players.find(p => p.id === id); }
  msg(m) {
    const S = get();
    switch (m.t) {
      case 'joined': history.replaceState(null, '', '?room=' + m.code); set({ me: m.id, phase: 'lobby', error: '', chat: [], end: null }); break;
      case 'lobby': { const was = this.info(S.me)?.team; set({ lobby: m }); const side = this.info(S.me)?.team; if (m.state === 'lobby' && S.phase !== 'menu') { this.clear(); set({ phase: 'lobby', end: null }); } const ids = new Set(m.players.map(p => p.id)); for (const [id, r] of this.remotes) if (!ids.has(id) || r.team !== m.players.find(p => p.id === id).team) { r.c.dispose(); this.remotes.delete(id); }
        // friend and enemy looks depend on our own side, so rebuild everyone after a switch
        if (S.phase === 'play' && was !== undefined && side !== was) { for (const r of this.remotes.values()) r.c.dispose(); this.remotes.clear(); this.seen = {}; this.toast(`You are now on ${TEAMS[side].name}`); } break; }
      case 'note': this.toast(m.m); break;
      case 'start': this.clear(); this.fx.clearHoles(); this.goAt = m.goAt; this.endAt = m.endAt; this.countN = 99; this.setPicks(m.picks); set({ phase: 'play', end: null, score: m.score, limit: m.limit, over: m.over, feed: [], banner: null, dead: null, stats: toStats(m.stats), showSettings: false }); this.vm.setTeam(this.info(S.me)?.team ?? 0); if (S.touch) set({ locked: true }); else if (!S.locked && navigator.userActivation?.isActive) this.lock(); keepAwake(true); break;
      case 'st': this.endAt = m.endAt; set({ stats: toStats(m.stats) }); break;
      case 'over': this.endAt = m.endAt; set({ over: true }); this.banner('OVERTIME', 'Next kill wins'); audio.play('go'); break;
      case 'spawn': this.onSpawn(m); break;
      case 'n': this.snapshot(m); break;
      case 'fix': Object.assign(this.me, { x: m.p[0], y: m.p[1], z: m.p[2], vx: 0, vz: 0 }); break;
      case 'f': { const r = this.remotes.get(m.id); if (!r) break; const a = r.c.root.visible ? r.c.muzzle(V()) : V(r.x, r.y + 1.4, r.z), b = V(...m.e); r.c.kick = 1; this.seen[m.id] = this.time; this.fx.muzzle(a, m.w); if (m.w !== 1 || Math.random() < 0.6) this.fx.tracer(a, b); audio.play(WEAPONS[m.w].id, { at: a, ref: m.w === 2 ? 16 : m.w === 1 ? 6 : 10, gain: 1, echo: 0.35 });
        const d = b.clone().sub(a), L = d.length(); d.divideScalar(L || 1); if (m.h === 1) { const h = raycast(a.x, a.y, a.z, d.x, d.y, d.z, L + 1.5); if (h && Math.abs(h.t - L) < 1.2) this.fx.impact(b, h.n, h.box); } else if (m.h === 2) this.fx.body(b, 1 - r.team);
        const e = this.cam.position, t = clamp(e.clone().sub(a).dot(d), 0, L), near = a.clone().addScaledVector(d, t); if (r.team !== this.team && t > 4 && near.distanceTo(e) < 2.2) audio.play('whiz', { at: near, gain: 0.8, rate: 1.1, vary: 0.2 }); break; }
      case 'h': this.hitmark(m); break;
      case 'd': this.hurt = Math.min(1, this.hurt + m.n / 55 + 0.15); set({ hp: Math.max(0, m.hp) }); audio.play('hurt', { gain: 0.9 }); buzz(35); this.fx.shake = Math.min(1, this.fx.shake + m.n / 160); this.dmgFrom(m.from); break;
      case 'k': this.onKill(m); break;
      case 'g': this.fx.nade(m); break;
      case 'x': this.fx.boom(m.id, m.p, this.cam.position); break;
      case 'pk': this.world.picks[m.i].visible = !!m.on; if (!m.on) { const k = pickups[m.i]; if (m.by === S.me) { audio.play('pick', { gain: 0.8 }); if (k.k === 'ammo') { this.ammo.forEach((a, i) => { a.res = WEAPONS[i].reserve; }); this.nades = RULES.nades; this.syncAmmo(); this.toast('Ammo and grenades refilled'); } else this.toast('+60 health'); } else audio.play('pick', { gain: 0.5, at: k }); } break;
      case 'chat': { const c = { ...m, key: ++this.uid, at: Date.now() }; set({ chat: [...get().chat.slice(-30), c] }); break; }
      case 'end': { document.exitPointerLock?.(); keepAwake(false); this.fire = this.aim = false; const mine = this.info(S.me)?.team; set({ phase: 'end', end: { ...m, mine }, score: m.score, stats: toStats(m.stats), dead: null, scoped: false, showScores: false, chatOpen: false }); audio.play(m.win === mine ? 'win' : 'lose', { vary: 0, gain: 0.9 }); this.orbit = Math.random() * 6; break; }
      case 'lost': this.clear(); document.exitPointerLock?.(); set({ phase: 'menu', lobby: null, error: 'Connection to the server was lost. Rejoin with the room code if the match is still on.' }); break;
    }
  }
  get team() { return this.info(get().me)?.team ?? 0; }
  setPicks(p) { p.forEach((v, i) => { this.world.picks[i].visible = !!v; }); }
  clear() { for (const r of this.remotes.values()) r.c.dispose(); this.remotes.clear(); this.alive = false; this.deadAt = 0; this.hurt = 0; }
  leave() { net.send({ t: 'leave' }); this.clear(); document.exitPointerLock?.(); history.replaceState(null, '', location.pathname); set({ phase: 'menu', lobby: null, end: null, error: '' }); }
  onSpawn(m) {
    const S0 = get();
    if (m.id === S0.me) {
      Object.assign(this.me, { x: m.p[0], y: m.p[1], z: m.p[2], vx: 0, vy: 0, vz: 0, grounded: true }); this.yaw = m.yaw; this.pitch = 0; this.rec = [0, 0]; this.alive = true; this.deadAt = 0; this.h = MOVE.stand; this.slideT = 0; this.hurt = 0; this.ammo = WEAPONS.map(w => ({ mag: w.mag, res: w.reserve })); this.nades = RULES.nades; this.reloading = null; this.nextShot = 0; this.vm.setTeam(this.team); this.vm.select(this.w, true); this.stepY = 0; if (S0.touch) { this.aim = false; this.keys.delete('KeyC'); } set({ hp: 100, dead: null, aiming: false, low: false }); this.syncAmmo(); return;
    }
    const r = this.remote(m.id); if (!r) return; r.buf = []; r.x = m.p[0]; r.y = m.p[1]; r.z = m.p[2]; r.yaw = m.yaw; r.alive = true; r.c.revive(); r.c.root.position.set(r.x, r.y, r.z);
  }
  remote(id) { let r = this.remotes.get(id); if (r) return r; const i = this.info(id); if (!i || id === get().me) return null; r = { team: i.team, c: new Character(i.team, i.name, i.team === this.team), buf: [], x: 0, y: -50, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, flags: 0, w: 0, alive: false, step: 0 }; this.scene.add(r.c.root); this.remotes.set(id, r); return r; }
  snapshot(m) {
    for (const [id, x, y, z, yaw, pitch, flags, w, hp] of m.p) {
      if (id === get().me) { if (this.alive) set({ hp, protect: !!(flags & F.protect) }); continue; }
      const r = this.remote(id); if (!r) continue; if (!r.alive) { r.alive = true; r.c.revive(); r.buf = []; } r.buf.push({ t: m.s, x, y, z, yaw, pitch, flags, w }); if (r.buf.length > 30) r.buf.shift();
    }
  }
  onKill(m) {
    const S = get(), k = this.info(m.k), v = this.info(m.v), mine = m.k === S.me, key = ++this.uid;
    const stats = { ...S.stats }, bump = (id, i) => { const s = [...(stats[id] || [0, 0, 0, 0])]; s[i]++; stats[id] = s; }; if (m.k !== m.v) bump(m.k, 0); bump(m.v, 1); m.a.forEach(id => bump(id, 2));
    set({ score: m.sc, stats, feed: [...S.feed.slice(-4), { key, k: k?.name, kt: k?.team, v: v?.name, vt: v?.team, w: m.w, head: m.head, self: m.k === m.v, mine: mine || m.v === S.me }] }); setTimeout(() => set({ feed: get().feed.filter(f => f.key !== key) }), 5200);
    if (m.v === S.me) { this.alive = false; this.deadAt = this.time; this.killer = m.k; this.deathPos = V(this.me.x, this.me.y + 1.5, this.me.z); this.reloading = null; set({ dead: { by: m.k === m.v ? null : k?.name, team: k?.team, w: m.w, head: m.head, hp: m.hp, at: performance.now() }, scoped: false }); }
    else { const r = this.remotes.get(m.v); if (r) { r.alive = false; r.c.die(m.dir); this.fx.body(V(r.x, r.y + 1.2, r.z), r.team, true); } }
    if (mine && m.k !== m.v) { buzz([25, 40, 25]); audio.play('kill', { vary: 0, gain: 0.9, rate: 1 + Math.min(4, m.multi - 1) * 0.12 }); const multi = ['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'QUAD KILL'][m.multi] ?? 'RAMPAGE', streak = { 5: 'KILLING SPREE', 8: 'DOMINATING', 12: 'UNSTOPPABLE' }[m.streak]; this.banner(streak || multi || (m.head ? 'HEADSHOT' : 'ELIMINATED'), v?.name); }
  }
  banner(title, sub) { const key = ++this.uid; set({ banner: { title, sub, key } }); setTimeout(() => get().banner?.key === key && set({ banner: null }), 1900); }
  toast(text) { const key = ++this.uid; set({ toast: { text, key } }); setTimeout(() => get().toast?.key === key && set({ toast: null }), 2600); }
  hitmark(m) { audio.play(m.head ? 'head' : 'hit', { gain: m.head ? 0.8 : 0.65 }); const e = this.ui.hit; if (e) { e.className = 'hitmark' + (m.kill ? ' kill' : m.head ? ' head' : ''); e.getAnimations().forEach(a => a.cancel()); e.animate([{ opacity: 1, transform: `translate(-50%,-50%) scale(${m.kill ? 1.5 : 1.15})` }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.35 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1)' }], { duration: m.kill ? 480 : 260 }); }
    const L = this.ui.numbers; if (L) { const v = V(m.p[0], m.p[1] + 1.8, m.p[2]).project(this.cam); if (v.z < 1) { const n = document.createElement('b'); n.textContent = m.n; if (m.head) n.className = 'head'; n.style.left = (v.x * 50 + 50) + '%'; n.style.top = (50 - v.y * 50) + '%'; L.append(n); const dx = (Math.random() - 0.5) * 60; n.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${dx}px,-46px)`, opacity: 0 }], { duration: 750, easing: 'ease-out' }).onfinish = () => n.remove(); } } }
  dmgFrom(p) { const L = this.ui.dmg; if (!L) return; const e = document.createElement('i'); L.append(e); const a = Math.atan2(-(p[0] - this.me.x), -(p[2] - this.me.z)); e.style.transform = `rotate(${-wrap(a - this.yaw)}rad)`; e.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 1100 }).onfinish = () => e.remove(); }
  syncAmmo() { const a = this.ammo[this.w]; set({ w: this.w, mag: a.mag, res: a.res, nades: this.nades, reloading: this.reloading ? this.reloading.d : 0 }); }

  // ---- actions ----
  select(n) { if (!this.alive || n === this.w) return; this.last = this.w; this.w = n; this.reloading = null; this.vm.select(n); this.nextShot = this.time + 0.36; audio.play('swap', { gain: 0.5 }); this.syncAmmo(); }
  reload() { const a = this.ammo[this.w]; if (!this.alive || this.reloading || a.mag >= WEAPONS[this.w].mag || a.res <= 0 || this.vm.busy) return; this.sendState(); net.send({ t: 'reload' }); const d = reloadTime(this.w, a.mag); this.reloading = { until: this.time + d, d }; this.vm.startReload(this.w, a.mag); this.syncAmmo(); }
  toss() {
    if (!this.alive || this.nades <= 0 || this.time < (this.tossAt || 0) || net.now() < this.goAt) return; this.tossAt = this.time + 0.8; this.nades--; this.reloading && this.vm.select(this.w, true); this.reloading = null; this.nextShot = this.time + 0.45; this.vm.throwNade(); this.syncAmmo(); audio.play('ping', { gain: 0.5 });
    const life = this.deadCount = (this.deadCount || 0); setTimeout(() => { if (!this.alive || life !== this.deadCount) return; const p = this.pitch + 0.16, c = Math.cos(p), d = [-Math.sin(this.yaw) * c, Math.sin(p), -Math.cos(this.yaw) * c], s = 17; const e = this.eye(); net.send({ t: 'nade', o: [e.x + d[0] * 0.3, e.y, e.z + d[2] * 0.3].map(r3), v: [d[0] * s + this.me.vx * 0.5, d[1] * s + 1, d[2] * s + this.me.vz * 0.5].map(r3) }); }, 230);
  }
  eye() { return V(this.me.x, this.me.y + (this.h < MOVE.stand - 0.05 ? MOVE.eyeCrouch : MOVE.eyeStand), this.me.z); }
  shoot() {
    const W = WEAPONS[this.w], a = this.ammo[this.w], me = this.me; a.mag--; this.nextShot = Math.max(this.nextShot, this.time - 0.02) + 60 / W.rpm;
    const A = this.vm.ads, sp = this.spread(), an = Math.random() * 6.283, q = Math.sqrt(Math.random()) * sp, y = this.yaw + this.rec[1] + Math.cos(an) * q, p = clamp(this.pitch + this.rec[0] + Math.sin(an) * q, -1.55, 1.55), d = V(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)), o = this.eye();
    this.sendState(); net.send({ t: 'fire', o: o.toArray().map(r3), d: d.toArray().map(v => Math.round(v * 1e5) / 1e5), rt: Math.round(this.renderT) });
    // local result is only for effects; the server decides the damage
    const hit = raycast(o.x, o.y, o.z, d.x, d.y, d.z, 200); let dist = hit ? hit.t : 200, who = null; for (const r of this.remotes.values()) { if (!r.alive || r.team === this.team) continue; const h = rayPlayer(o.x, o.y, o.z, d.x, d.y, d.z, r, r.flags & (F.crouch | F.slide) ? MOVE.crouch : MOVE.stand, r.yaw); if (h && h.t < dist) { dist = h.t; who = [r, h.part]; } }
    const e = o.clone().addScaledVector(d, dist); if (who) { this.fx.body(e, who[0].team, who[1] === 2); who[0].c.hit(); } else if (hit) this.fx.impact(e, hit.n, hit.box);
    const m = this.vm.world('muzzle', this.cam, V()); if (this.w !== 2 || A < 0.9) this.fx.muzzle(m, this.w, true); if (dist > 6 && this.w !== 1) this.fx.tracer(m, e); this.vm.fire(this.w); if (this.w !== 2) this.ejectShell(); audio.play(W.id, { gain: 0.95, echo: 0.5 });
    const k = (1 - A * 0.25) * (this.h < 1.7 ? 0.75 : 1), rp = W.recoil[0] * k, ry = (Math.random() - 0.5) * 2 * W.recoil[1] * k; this.pitch = clamp(this.pitch + rp * 0.38, -1.52, 1.52); this.yaw += ry * 0.4; this.rec[0] += rp * 0.62; this.rec[1] += ry * 0.6; this.bloom = Math.min(1, this.bloom + 0.22); this.fx.shake = Math.max(this.fx.shake, this.w === 2 ? 0.35 : 0.05); this.syncAmmo(); if (a.mag === 0 && this.w !== 2) setTimeout(() => this.ammo[this.w] === a && a.mag === 0 && this.reload(), 180);
  }
  ejectShell() { const r = V(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); this.fx.shell(this.vm.world('eject', this.cam, V()), r, V(this.me.vx, 0, this.me.vz)); }
  spread() { const W = WEAPONS[this.w], A = this.vm.ads, sp = Math.hypot(this.me.vx, this.me.vz) / 7; return (W.hip * (1 - A) + W.ads * A + W.move * sp * (1 - A * 0.8) + (this.me.grounded ? 0 : 0.035) + this.bloom * 0.011 * (1 - A * 0.75)) * (this.h < 1.7 ? 0.72 : 1); }
  sendState() { const m = this.me; net.send({ t: 's', p: [r3(m.x), r3(m.y), r3(m.z)], y: r3(this.yaw), x: r3(this.pitch), f: this.flags | 0, w: this.w }); this.sendAt = this.time + 1 / 30; }

  // ---- per frame ----
  move(dt) {
    const S0 = get(), m = this.me, K = this.keys, on = get().locked, frozen = net.now() < this.goAt; let fx = 0, fz = 0; if (on && !frozen) { fz = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0); fx = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0); if (S0.touch) { fx += this.stick[0]; fz += this.stick[1]; } }
    const l = Math.max(1, Math.hypot(fx, fz)), s = Math.sin(this.yaw), c = Math.cos(this.yaw), wx = (fx * c - fz * s) / l, wz = (-fx * s - fz * c) / l, W = WEAPONS[this.w], speedNow = Math.hypot(m.vx, m.vz);
    const ads = this.adsOn = on && this.aim && !this.reloading && !this.vm.busy; this.sprinting = (K.has('ShiftLeft') || K.has('ShiftRight') || this.stickRun) && fz > 0 && !ads && !(this.fire && this.time < this.nextShot + 0.15) && this.h > 1.7 && !this.reloading;
    if (this.trySlide) { this.trySlide = false; if (this.sprinting && m.grounded && speedNow > 6 && this.time > (this.slideCd || 0)) { this.slideT = MOVE.slideTime; this.slideCd = this.time + 1.5; this.slideDir = [m.vx / speedNow, m.vz / speedNow]; audio.play('slide', { gain: 0.7 }); } }
    if (this.slideT > 0) { this.slideT -= dt; const k = this.slideT / MOVE.slideTime, v = MOVE.crouchSpeed + (MOVE.slide - MOVE.crouchSpeed) * Math.pow(Math.max(0, k), 0.6); if (m.grounded) { m.vx = this.slideDir[0] * v; m.vz = this.slideDir[1] * v; } if (speedNow < 1.5 && k < 0.9) this.slideT = 0; }
    const wantLow = K.has('KeyC') || this.slideT > 0; if (wantLow) this.h = MOVE.crouch; else if (this.h < MOVE.stand && overlap(m.x, m.y, m.z, MOVE.stand) < 0) this.h = MOVE.stand; const low = this.h < 1.7;
    if (this.slideT <= 0) { let v = (low ? MOVE.crouchSpeed : ads ? MOVE.ads : this.sprinting ? MOVE.sprint : MOVE.walk) * W.speed; if (fz < 0) v *= 0.85; if (!fx && !fz) v = 0; const k = Math.min(1, dt * (m.grounded ? 13 : 2.6)); m.vx += (wx * v - m.vx) * k; m.vz += (wz * v - m.vz) * k; }
    if (m.grounded && on && !frozen && performance.now() - (this.jumpAt || 0) < 130 && (!low || overlap(m.x, m.y, m.z, MOVE.stand) < 0)) { m.vy = MOVE.jump; m.grounded = false; this.jumpAt = 0; this.slideT = 0; this.h = K.has('KeyC') ? MOVE.crouch : MOVE.stand; audio.play('step', { gain: 0.5, rate: 0.8 }); }
    const y0 = m.y, g0 = m.grounded; moveBody(m, dt, this.h); m.x = clamp(m.x, -ARENA.x + 0.36, ARENA.x - 0.36); if (g0 && m.grounded) this.stepY += y0 - m.y; this.stepY *= Math.exp(-dt * 13); if (m.landed > 3) { this.vm.lv -= m.landed * 0.35; audio.play('land', { gain: Math.min(1, m.landed / 11) }); }
    if (m.grounded && this.slideT <= 0) { this.stepDist += Math.hypot(m.vx, m.vz) * dt; if (this.stepDist > (this.sprinting ? 2.5 : 1.95)) { this.stepDist = 0; audio.play('step', { gain: low || ads ? 0.13 : 0.34, vary: 0.14 }); } }
    this.flags = (low ? F.crouch : 0) | (this.sprinting && speedNow > 5.5 ? F.sprint : 0) | (ads ? F.ads : 0) | (m.grounded ? 0 : F.air) | (this.slideT > 0 ? F.slide : 0);
  }
  combat(dt) {
    const W = WEAPONS[this.w], a = this.ammo[this.w]; if (this.reloading && this.time >= this.reloading.until) { const n = Math.min(W.mag - a.mag, a.res); a.mag += n; a.res -= n; this.reloading = null; this.syncAmmo(); }
    const S0 = get(), touch = S0.touch, want = W.auto || (touch && !W.scope) ? this.fire || (touch && S0.settings.autofire && this.onTarget()) : this.trigger; if (want && get().locked && !this.reloading && !this.vm.busy && this.time >= this.nextShot && net.now() >= this.goAt) { this.trigger = false; if (a.mag > 0) this.shoot(); else { this.nextShot = this.time + 0.3; audio.play('dry', { gain: 0.7 }); this.reload(); } }
    if (this.trigger && this.time > this.nextShot + 0.1 - (W.auto || (touch && !W.scope) ? 1 : 0)) this.trigger = false; this.bloom = Math.max(0, this.bloom - dt * 2.4); const k = Math.exp(-dt * (this.time < this.nextShot + 0.04 ? 5 : 9)); this.rec[0] *= k; this.rec[1] *= k;
  }
  updateRemotes(dt) {
    const T = this.renderT = net.now() - INTERP_MS; this.zoom = Math.tan(this.cam.fov * Math.PI / 360) / 0.87; for (const r of this.remotes.values()) {
      const b = r.buf; while (b.length > 2 && b[1].t <= T) b.shift();
      if (r.alive && b.length) { const p = b[0], q = b[1] || p, k = q === p ? 0 : clamp((T - p.t) / (q.t - p.t || 1), 0, 1.4), ox = r.x, oz = r.z, far = Math.hypot(q.x - p.x, q.z - p.z) > 4; const mix = (a, c) => (far ? c : a + (c - a) * k); r.x = mix(p.x, q.x); r.y = mix(p.y, q.y); r.z = mix(p.z, q.z); r.yaw = p.yaw + wrap(q.yaw - p.yaw) * Math.min(1, k); r.pitch = p.pitch + (q.pitch - p.pitch) * Math.min(1, k); r.flags = q.flags; r.w = q.w; if (dt > 0 && !far) { const e = Math.min(1, dt * 14); r.vx += ((r.x - ox) / dt - r.vx) * e; r.vz += ((r.z - oz) / dt - r.vz) * e; }
        const sp = Math.hypot(r.vx, r.vz); if (sp > 3.4 && !(r.flags & (F.air | F.crouch))) { r.step += sp * dt; if (r.step > 2.3) { r.step = 0; audio.play('step', { at: r, ref: 3.2, gain: r.team === this.team ? 0.35 : 0.95, vary: 0.14 }); } } }
      r.c.root.position.set(r.x, r.y, r.z); r.zoom = this.zoom; r.c.update(dt, r);
    }
  }
  frame(now) {
    this.raf = requestAnimationFrame(this.frame); const raw = (now - this.prev) / 1000; this.prev = now; const dt = clamp(raw, 0.0005, 0.05); this.time += dt; const S = get(), P = S.phase === 'play', cam = this.cam; this.adapt(raw); let vm = false; this.world.update(this.time);
    if (P || S.phase === 'end') this.updateRemotes(dt);
    let fov = S.settings.fov;
    if (P && this.alive) {
      this.assist(dt); this.move(dt); const e = this.eye(); this.camY = (this.camY ?? e.y); const low = e.y - this.me.y; this.eyeH = (this.eyeH ?? low) + (low - (this.eyeH ?? low)) * Math.min(1, dt * 14); cam.position.set(e.x, this.me.y + this.eyeH + this.stepY, e.z); this.combat(dt); if (this.time >= this.sendAt) this.sendState();
      const A = this.vm.ads, W = WEAPONS[this.w], sh = this.fx.shake, t = this.time * 31; fov += (W.adsFov * (S.settings.fov / 82) - fov) * A * A * (3 - 2 * A) + (this.sprinting ? 4 : 0) * (1 - A) + (this.slideT > 0 ? 6 : 0); let sx = 0, sy = 0; if (W.scope && A > 0.5) { const q = this.h < 1.7 ? 0.45 : 1; sx = Math.sin(this.time * 1.1) * 0.0022 * q; sy = Math.sin(this.time * 1.7) * 0.0016 * q; }
      cam.rotation.set(this.pitch + this.rec[0] + sy + Math.sin(t) * sh * 0.012, this.yaw + this.rec[1] + sx + Math.sin(t * 1.3) * sh * 0.012, Math.sin(t * 0.9) * sh * 0.018 + (this.slideT > 0 ? 0.045 : 0), 'YXZ'); this.dyaw = wrap(this.yaw - (this.py ?? this.yaw)) / dt * 0.02; this.dpitch = (this.pitch - (this.pp ?? this.pitch)) / dt * 0.02; this.py = this.yaw; this.pp = this.pitch;
      if (this.time > (this.litAt || 0)) { this.litAt = this.time + 0.12; this.lit = !raycast(e.x, e.y, e.z, SUN.x, SUN.y, SUN.z, 70); } cam.updateMatrixWorld();
      this.vm.update(dt, { ads: this.adsOn, speed: Math.hypot(this.me.vx, this.me.vz), grounded: this.me.grounded, sprint: this.sprinting && this.me.grounded, dyaw: this.dyaw, dpitch: this.dpitch, time: this.time, quat: cam.quaternion, sunDir: SUN, lit: this.lit, empty: this.ammo[this.w].mag === 0, onCue: n => (n === 'eject' ? this.ejectShell() : audio.play(n, { gain: 0.75 })) }); const sc = W.scope && this.vm.ads > 0.9; set({ scoped: !!sc }); vm = !sc;
    } else if (P && this.deadAt) {
      const k = Math.min(1, (this.time - this.deadAt) / 1.1), e = 1 - Math.pow(1 - k, 3), kl = this.remotes.get(this.killer); if (!this.deathLook) this.deathLook = V(); const d = this.deathPos, back = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), h = raycast(d.x, d.y, d.z, back.x, 0, back.z, 3), bk = Math.min(2.4, (h ? h.t : 9) - 0.3); cam.position.copy(d).addScaledVector(back, bk * e); cam.position.y += 1.1 * e; const q0 = cam.quaternion.clone(); if (kl && kl.alive) cam.lookAt(kl.x, kl.y + 1.2, kl.z); else cam.lookAt(d.x, 0.3, d.z); const q1 = cam.quaternion.clone(); cam.quaternion.copy(q0).slerp(q1, Math.min(1, dt * 5));
    } else {
      this.orbit += dt * 0.035; fov = 55; const a = this.orbit, R = 33; cam.position.set(Math.cos(a) * R * 1.12, 10.5 + Math.sin(a * 1.7) * 2.5, Math.sin(a) * R * 0.72); cam.lookAt(0, 2.2, 0);
    }
    if (Math.abs(cam.fov - fov) > 0.01) { const k = this.vm.ads > 0.02 && P && this.alive ? 1 : Math.min(1, dt * 9); cam.fov += (fov - cam.fov) * (P ? k : 1); cam.updateProjectionMatrix(); }
    this.hurt = Math.max(P && this.alive && S.hp < 35 ? 0.32 + Math.sin(this.time * 6) * 0.07 : 0, this.hurt - dt * 1.4); this.fx.update(dt, cam, this.pxH); cam.updateMatrixWorld(); audio.listen(cam.position, cam.getWorldDirection(this.fwd ??= V())); this.draw(vm); if (P) this.hud(S);
  }
  /** Trades resolution (then quality, on Auto) for a steady frame rate. Runs behind the menu too, so matches start tuned. */
  adapt(raw) {
    if (raw > 0.4 || document.hidden) { this.fc = this.ft = 0; return; }
    this.fc = (this.fc || 0) + 1; this.ft = (this.ft || 0) + raw; if (this.ft < 0.8) return; const fps = this.fc / this.ft; this.fc = this.ft = 0; set({ fps: Math.round(fps) });
    this.slow = fps < 54 ? this.slow + 1 : 0; if (this.slow < 2) return; this.slow = 0;
    if (this.q === 'auto' && this.tier === 'medium' && this.scale < 0.8) this.setQuality('low'); else if (this.scale > 0.55) { this.scale = Math.max(0.5, this.scale - (fps < 40 ? 0.2 : 0.1)); this.resize(); }
  }
  hud(S) {
    const now = net.now(), left = Math.max(0, Math.ceil((this.endAt - Math.max(now, this.goAt)) / 1000)), count = Math.max(0, Math.ceil((this.goAt - now) / 1000)); if (count !== this.countN) { if (count > 0 && count <= 3) audio.play('beep', { vary: 0 }); if (count === 0 && this.countN < 9) { audio.play('go', { vary: 0 }); this.banner('FIGHT', S.limit ? `First to ${S.limit} kills` : 'Most kills wins'); } this.countN = count; } if (left <= 10 && left > 0 && left !== S.clock && !count) audio.play('beep', { vary: 0, gain: 0.5 }); set({ clock: left, count });
    const c = this.ui.cross; if (c) { c.classList.toggle('hot', this.alive && this.onTarget()); const px = Math.tan(this.spread()) / Math.tan(this.cam.fov * Math.PI / 360) * innerHeight / 2; c.style.setProperty('--gap', clamp(px, 3, 90).toFixed(1) + 'px'); c.style.opacity = this.alive && S.locked && !this.reloading ? clamp(1 - this.vm.ads * 2.2, 0, 1) * (this.vm.sprint > 0.5 ? 0.3 : 1) : 0; } if ((this.mm = (this.mm || 0) + 1) % 2 === 0) this.minimap();
  }
  minimapBase() { const c = this.map = document.createElement('canvas'), k = 6; c.width = ARENA.x * 2 * k + 20; c.height = ARENA.z * 2 * k + 20; const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.scale(k, k); g.fillStyle = 'rgba(226,214,190,.13)'; g.fillRect(-ARENA.x, -ARENA.z, ARENA.x * 2, ARENA.z * 2); for (const b of [...boxes].sort((a, q) => a.y1 - q.y1)) { if (b.clip || b.m === 'rail' || (b.m === 'steel' && b.y0 > 4)) continue; g.fillStyle = b.m === 'grate' ? 'rgba(200,180,140,.25)' : b.y1 > 2 ? 'rgba(238,228,208,.62)' : 'rgba(238,228,208,.34)'; g.fillRect(b.x0, b.z0, b.w, b.d); } }
  minimap() {
    const c = this.ui.map; if (!c) return; const g = c.getContext('2d'), n = c.width, k = n / 46, m = this.me; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n); g.save(); g.beginPath(); g.arc(n / 2, n / 2, n / 2 - 2, 0, 7); g.clip(); g.fillStyle = 'rgba(18,20,23,.66)'; g.fillRect(0, 0, n, n); g.translate(n / 2, n / 2); g.rotate(this.yaw); g.scale(k, k); g.translate(-m.x, -m.z); g.drawImage(this.map, -this.map.width / 12, -this.map.height / 12, this.map.width / 6, this.map.height / 6);
    pickups.forEach((p, i) => { if (!this.world.picks[i].visible) return; g.fillStyle = p.k === 'hp' ? '#5fe39a' : '#f2b63c'; g.fillRect(p.x - 0.6, p.z - 0.6, 1.2, 1.2); });
    for (const [id, r] of this.remotes) { if (!r.alive) continue; const f = r.team === this.team; let a = 1; if (!f) { const t = this.time - (this.seen[id] ?? -9); if (t > 1.8) continue; a = 1 - t / 1.8; } g.save(); g.globalAlpha = a; let x = r.x - m.x, z = r.z - m.z; const L = Math.hypot(x, z), q = L > 21 ? 21 / L : 1; g.translate(m.x + x * q, m.z + z * q); g.rotate(-r.yaw); g.fillStyle = r.team ? '#35b9ea' : '#ff7a2f'; g.beginPath(); if (f) { g.moveTo(0, -1.5); g.lineTo(1, 1.1); g.lineTo(-1, 1.1); } else g.arc(0, 0, 1.05, 0, 7); g.fill(); g.restore(); }
    g.restore(); g.translate(n / 2, n / 2); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -k * 1.7); g.lineTo(k * 1.15, k * 1.3); g.lineTo(0, k * 0.7); g.lineTo(-k * 1.15, k * 1.3); g.fill();
  }
}
const toStats = l => Object.fromEntries(l.map(([id, ...s]) => [id, s]));
export { GRENADE };
