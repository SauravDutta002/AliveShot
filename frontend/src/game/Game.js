import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { MOVE, WEAPONS, RULES, F, GRENADE, TEAMS, RECOIL, reloadTime } from '../shared/config.js';
import { MAPS } from '../shared/maps.js';
import { level, setLevel, raycast } from './level.js';
import { makeTextures } from './textures.js';
import { TONE } from './world/materials.js';
import { buildWorld, loadLight } from './world/build.js';
import { moveBody, overlap, rayPlayer } from '../shared/physics.js';
import { ViewModel } from './viewmodel.js';
import { Character, lowGuns, setFoe, FOE } from './character.js';
import { Effects } from './fx.js';
import { SkinShop, skinTime, wear } from './skins.js';
import { audio } from './audio.js';
import { net } from '../net.js';
import { voice } from '../voice.js';
import { get, set } from '../store.js';
import { goFullscreen, keepAwake, buzz } from '../device.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const r3 = v => Math.round(v * 1000) / 1000, pause = (ms = 0) => new Promise(r => setTimeout(r, ms));
/** Where the camera stands behind the menu, per map: x, height, z, direction, tilt. Two soldiers stand in front of it. */
const HERO = [[-37, 1.25, 7, -1.36, 0.07], [-34.5, 1.25, 6.5, -1.5, 0.08], [-35.2, 1.25, 1.6, -1.46, 0.08], [-34.5, 1.25, 3.5, -1.5, 0.08], [-34.5, 1.25, 6.5, -1.5, 0.08]];
const BREATH = 4; // seconds a scope can be held steady
/** pr: most pixels drawn per screen pixel. every: how often shadows refresh. full: bumpy, reflective surfaces. post: glow and lens effects. */
const QUALITY = { low: { pr: 1, every: 3, shadow: 1024, full: false, post: false }, medium: { pr: 1.25, every: 2, shadow: 2048, full: true, post: false }, high: { pr: 2, every: 1, shadow: 4096, full: true, post: true } };
const VIEWS = import.meta.glob('./maps/*.js'); // each map's looks are downloaded when first needed
const Final = {
  uniforms: { tDiffuse: { value: null }, gain: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float gain; varying vec2 v; ${TONE}
    void main(){ vec2 d=v-.5; float r=dot(d,d); vec2 o=d*r*.004; vec3 c=vec3(texture2D(tDiffuse,v+o).r, texture2D(tDiffuse,v).g, texture2D(tDiffuse,v-o).b)*gain;
      c=tone(c); c=mix(c*12.92, 1.055*pow(max(c,1e-5),vec3(1./2.4))-.055, step(.0031308,c)); c*=1.-r*.22;
      float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); gl_FragColor=vec4(c+(n-.5)/255.,1.); }`,
};

export class Game {
  constructor(canvas) {
    this.canvas = canvas; this.ui = {}; // ui: DOM nodes the HUD registers for per-frame writes
    const R = this.r = new THREE.WebGLRenderer({ canvas, antialias: get().touch || get().settings.quality !== 'low', /* smooth edges cost a weak computer a lot, and next to nothing on a phone */ powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.CustomToneMapping; R.debug.checkShaderErrors = import.meta.env.DEV;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(70, 1, 0.06, 900); const T = this.T = makeTextures(); this.worlds = new Map(); this.world = null; this.shop = new SkinShop(R); this.vm = new ViewModel(null, T.flash); this.fx = new Effects(this.scene, T);
    this.remotes = new Map(); this.keys = new Set(); this.me = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grounded: true }; this.yaw = this.pitch = 0; this.rec = [0, 0]; this.w = 0; this.last = 0; this.ammo = WEAPONS.map(w => ({ mag: w.mag, res: w.reserve })); this.nades = 2; this.nextShot = 0; this.h = MOVE.stand; this.stepY = 0; this.slideT = 0; this.bloom = 0; this.hurt = 0; this.time = 0; this.sendAt = 0; this.orbit = 0.6; this.stepDist = 0; this.scale = 1; this.slow = 0;  this.fov = 70; this.uid = 0; this.stick = [0, 0]; this.stickRun = false; this.target = null;
    this.hits = []; this.view = new THREE.Frustum(); this.vp = new THREE.Matrix4(); this.ball = new THREE.Sphere(); this.zoomI = 0; this.breath = BREATH; this.steady = 1; this.aimOff = [0, 0]; this.lag = [0, 0]; this.late = 55; this.delay = 100; this.e0 = V(); this.d0 = V();
    this.applySettings(); this.events(); this.icons(); net.on = m => this.msg(m); net.sound = b => voice.packet(b); net.early.splice(0).forEach(m => this.msg(m));
    this.prev = performance.now(); this.frame = this.frame.bind(this); this.raf = requestAnimationFrame(this.frame); set({ ready: true });
  }
  /** The room's map, or the one picked in the menu. */
  mapNow() { const S = get(), m = S.phase === 'menu' ? S.settings.map : S.lobby?.opt.map; return MAPS[m] ? m : 0; }
  /** Walls and pickups switch at once; the scenery follows as soon as it is built. */
  async showMap(i) {
    if (this.byTest && this.tested < 2 && this.q === 'auto' && !this.playing) this.setQuality('medium');
    const { id, pickups } = MAPS[i], stale = () => this.mapId !== i || this.gone; this.mapId = i; setLevel(MAPS[i]); this.picksOn = pickups.map(() => true);
    let w = this.worlds.get(i);
    if (!w) {
      if (this.world) { this.scene.remove(this.world.root); this.world = null; } set({ loading: id, load: 0.1 });
      try {
        const [view, light] = await Promise.all([VIEWS[`./maps/${id}.js`](), loadLight(id), new Promise(r => setTimeout(r, 60)), ...[700, 900].map(w => document.fonts?.load(`${w} 40px "Saira Condensed"`).catch(() => {}))]); if (stale()) return; set({ load: 0.4 }); await pause(20);
        const touch = get().touch, size = touch ? 512 : 1024; w = buildWorld(this.r, view.default, light, { size, sky: size, full: this.Q.full, aniso: touch ? 4 : 8 }); w.setShadow(this.Q.shadow); this.worlds.set(i, w); set({ load: 0.75 });
        for (const [k, old] of this.worlds) if (this.worlds.size > (touch ? 1 : 2) && k !== i) { old.dispose(); this.worlds.delete(k); } // keep memory use in check
      } catch (e) { console.error(e); set({ error: 'This map could not load. Check your connection and reload the page.' }); return; }
    } else if (this.world) this.scene.remove(this.world.root);
    const { look } = w; this.scene.add(w.root); this.scene.background = look.background; this.scene.backgroundIntensity = look.backgroundIntensity; this.scene.environment = look.env; this.scene.environmentIntensity = look.envIntensity; this.scene.fog = look.fog; this.r.toneMappingExposure = look.exposure;
    this.vm.light(look, w.sun); w.setFull(this.Q.full); w.setShadow(this.Q.shadow); w.picks.forEach((p, k) => { p.visible = this.picksOn[k]; }); this.fx.clearHoles();
    await this.warm(w); if (stale()) return; this.world = w; this.slow = 0; this.settle = true; this.bench(); this.stage(i); set({ loading: null }); audio.prepare(); setTimeout(() => !this.gone && this.shop.prepare(), 1200);
  }
  syncMap() { const i = this.mapNow(); if (i !== this.mapId) this.showMap(i); }
  get playing() { return get().phase === 'play'; }

  // ---- renderer ----
  applySettings() {
    const s0 = get(), s = s0.settings; audio.volume(s.vol); if (s.foe !== this.foeColor) { setFoe(this.foeColor = s.foe); for (const r of this.remotes.values()) if (r.c.foe && r.alive) r.c.standOut(true); } this.syncMap(); if (s.quality === this.q) return; this.q = s.quality; this.setQuality(s.quality === 'auto' ? (s0.touch ? 'low' : 'medium') : s.quality); }
  setQuality(name) {
    this.byTest = false;
    const q = this.Q = QUALITY[name] || QUALITY.medium; this.tier = name; this.scale = 1; this.slow = 0; this.world?.setFull(q.full); this.world?.setShadow(q.shadow); for (const r of this.remotes.values()) r.c.setPlain(!q.full); this.composer?.dispose(); this.composer = null;
    if (q.post) { const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), c = this.composer = new EffectComposer(this.r, rt); c.addPass(new RenderPass(this.scene, this.cam)); const v = this.vmPass = new RenderPass(this.vm.scene, this.vm.camera); v.clear = false; v.clearDepth = true; c.addPass(v); const bl = this.bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.5, 1.6), full = bl.setSize.bind(bl); bl.setSize = (w, h) => full(w / 2, h / 2); c.addPass(bl); // glow is soft, so quarter resolution is enough
      c.addPass(this.final = new ShaderPass(Final)); this.final.material.toneMapped = false; }
    this.resize(); if (this.world) { this.hold = true; this.warm(this.world).finally(() => { this.hold = false; this.stage(this.mapId); }); } // the last picture stays up while the new surfaces are prepared
  }
  resize() { const w = innerWidth, h = innerHeight; if (!w || !h) return; const pr = Math.min(devicePixelRatio, this.Q.pr * (get().touch ? 1.5 : 1)) * this.scale; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.composer?.setPixelRatio(pr); this.composer?.setSize(w, h); for (const c of [this.cam, this.vm.camera]) { c.aspect = w / h; c.updateProjectionMatrix(); } this.pxH = h * pr; }
  draw(vm) {
    // the sun does not move, so on lower tiers shadows can refresh every second or third frame
    const sh = this.r.shadowMap; sh.autoUpdate = false; sh.needsUpdate = (this.fn = (this.fn || 0) + 1) % this.Q.every === 0 || !(this.world || this.next).sun.shadow.map;
    if (this.composer) { this.vmPass.enabled = vm; this.final.uniforms.gain.value = this.r.toneMappingExposure; this.composer.render(); }
    else { const R = this.r, q = this.tunnel > 1 && get().scoped; if (q !== this.cut) { this.cut = q; if (q) R.setScissor(innerWidth / 2 - innerHeight / 2, 0, innerHeight, innerHeight); R.setScissorTest(q); } // through a scope only the round part shows, so skip the rest
      R.autoClear = true; R.render(this.scene, this.cam); if (vm) { R.autoClear = false; R.clearDepth(); R.render(this.vm.scene, this.vm.camera); R.autoClear = true; } }
  }
  /** Compiles every shader and draws everything once, so nothing has to be prepared in the middle of a fight. */
  async warm(w) {
    const own = this.warming = {}, stale = () => this.warming !== own || this.gone, R = this.r, vm = this.vm, extra = new THREE.Group(); this.next = w;
    for (let i = 0; i < WEAPONS.length; i++) if (!vm.guns[i]) { vm.gun(i); await pause(); if (stale()) return; }
    this.dress(); await Promise.all([w.ready(), this.shop.finish()]); if (stale()) return;
    // these two are kept for good: as long as something uses a shader, it stays ready
    const old = this.men, men = this.men = [0, 1].map(t => { const c = new Character(t, 'x', !t, !this.Q.full, [2, 0, 5, 0, 1, 0], this.shop); c.root.position.set(t * 2, 0, -4); c.update(0.02, { yaw: 0, pitch: 0, vx: 0, vz: 0, flags: 0, w: t ? 2 : 4 }); extra.add(c.root); return c; }); extra.add(this.fx.nadeModel.clone());
    // the driver builds all shaders in parallel while we wait
    try { R.setRenderTarget(this.composer ? this.composer.renderTarget1 : null); const jobs = [R.compileAsync(this.scene, this.cam), R.compileAsync(extra, this.cam, this.scene), R.compileAsync(vm.scene, vm.camera)]; R.setRenderTarget(null); await Promise.race([Promise.all(jobs), pause(6000)]); } catch (e) { console.warn(e); }
    if (!stale()) { // drawing it all once uploads the rest; the next picture replaces this one before anybody sees it
      const at = this.cam.position.clone(), show = on => { vm.guns.forEach((g, i) => { g.visible = on || i === vm.w; }); vm.flash.visible = vm.nade.visible = on; this.fx.fl.forEach(f => { f.s.visible = on; }); this.fx.tr[0].m.visible = this.fx.spark.m.visible = this.fx.smoke.m.visible = on; };
      this.scene.add(extra); show(true); this.cam.position.set(0, 1.6, 0); this.draw(true); show(false); this.scene.remove(extra); this.cam.position.copy(at);
    }
    old?.forEach(c => c.dispose());
  }
  /** Puts the player's own skins on the guns in hand. */
  dress() {
    const S = get(), own = S.settings.skins, W = S.touch ? 1024 : 2048; lowGuns().forEach((g, i) => { const gun = this.vm.guns[i]; if (!gun) return; const t = this.shop.get(i, own[i], g.box, W), put = () => { if (get().settings.skins[i] === own[i]) { gun.worn = t; wear(gun.mat.skin, t); } }; if (!t || t.painted) put(); else (t.then ??= []).push(put); });
    this.shop.finish().then(() => this.shop.tidy(44, t => this.vm.guns.some(g => g?.worn === t) || [...this.remotes.values()].some(r => r.c.worn === t) || this.men?.some(c => c.worn === t)));
  }
  /** The Guns screen: one gun on its own that can be turned around. Nothing puts it back in the hands. */
  showGun(i = null) {
    const vm = this.vm, st = this.stand ??= this.makeStand(); if (st.gun) { vm.root.add(st.gun); st.gun = null; } st.on = i !== null; vm.guns.forEach((g, k) => { if (g) g.visible = k === vm.w; }); if (!st.on) return;
    const g = st.gun = vm.gun(i), shape = lowGuns()[i].geometry; if (!shape.boundingBox) shape.computeBoundingBox(); const mid = shape.boundingBox.getCenter(V()), size = shape.boundingBox.getSize(V()); for (const p of ['mag', 'bolt']) g.parts[p].position.set(0, 0, 0); if (g.boltHome) g.parts.bolt.position.copy(g.boltHome); g.parts.bolt.rotation.z = 0; st.hold.add(g); g.visible = true; g.position.set(0, -mid.y, -mid.z); st.size = [size.z, size.y]; st.idle = 9; if (!this.vm.guns[i].worn && get().settings.skins[i]) this.dress(); this.shop.prepare();
  }
  makeStand() {
    const scene = new THREE.Scene(), hold = new THREE.Group(), key = new THREE.DirectionalLight(0xfff1de, 3.2), rim = new THREE.PointLight(0x9fc4ff, 5, 6, 1.4), cam = new THREE.PerspectiveCamera(26, 1, 0.05, 20); key.position.set(-1.6, 2.4, 0.6); rim.position.set(0.9, 0.5, -0.9); scene.add(hold, key, key.target, rim);
    const c = document.createElement('canvas'); c.width = 512; c.height = 288; const g = c.getContext('2d'), q = g.createRadialGradient(290, 118, 10, 290, 130, 330); q.addColorStop(0, '#5b6670'); q.addColorStop(0.45, '#2c333b'); q.addColorStop(1, '#101317'); g.fillStyle = q; g.fillRect(0, 0, 512, 288); scene.background = new THREE.CanvasTexture(c); scene.background.colorSpace = THREE.SRGBColorSpace;
    return { scene, hold, cam, yaw: 0, pitch: 0.12, vy: 0, zoom: 1, idle: 9, shift: [0, 0], room: null };
  }
  /** Drag on the Guns screen. */
  turnGun(dx, dy) { const s = this.stand; if (!s) return; s.yaw += dx * 0.009; s.vy = dx * 0.009; s.pitch = clamp(s.pitch + dy * 0.006, -0.9, 1.2); s.idle = 0; }
  drawStand(dt) {
    const s = this.stand, R = this.r, w = innerWidth, h = innerHeight, look = this.world.look; s.idle += dt; if (s.idle > 0.05) { s.yaw += s.vy; s.vy *= Math.exp(-dt * 5); }
    if (s.idle > 4) { const home = Math.round(s.yaw / (Math.PI * 2)) * Math.PI * 2 + Math.sin(this.time * 0.5) * 0.42, k = Math.min(1, dt * 1.6); s.yaw += (home - s.yaw) * k; s.pitch += (0.13 - s.pitch) * k; }
    s.scene.environment = look.env; s.scene.environmentIntensity = look.envIntensity * 0.85; s.hold.rotation.set(0, s.yaw, 0); const c = s.cam, room = s.room || [w, h], half = Math.tan(c.fov * Math.PI / 360), d = Math.max(s.size[0] * 0.58 / (half * room[0] / h), s.size[1] * 0.62 / (half * room[1] / h), 0.5) * s.zoom;
    c.aspect = w / h; c.position.set(-Math.cos(s.pitch) * d, Math.sin(s.pitch) * d, 0); c.lookAt(0, 0, 0); c.setViewOffset(w, h, -s.shift[0], s.shift[1], w, h); c.updateProjectionMatrix(); R.setScissorTest(false); this.cut = false; R.autoClear = true; R.render(s.scene, c);
  }
  /** After choosing another skin: wear it and tell the room. */
  newSkins() { this.dress(); if (get().phase !== 'menu') net.send({ t: 'skin', v: get().settings.skins }); }
  /** Puts the two soldiers in place behind the menu. */
  stage(i) {
    const [x, , z, yaw] = HERO[i], fx = -Math.sin(yaw), fz = -Math.cos(yaw); this.men.forEach((c, t) => { const d = t ? 5.1 : 3.7, s = t ? 2.75 : 0.95; c.root.position.set(x + fx * d - fz * s, 0, z + fz * d + fx * s); c.pose = { yaw: yaw + Math.PI + (t ? -0.3 : 0.32), pitch: 0, vx: 0, vz: 0, flags: t ? 0 : F.ads, w: t ? 2 : 4 }; if (c.tag) c.tag.visible = false; else c.standOut(false); this.scene.add(c.root); this.showMen = null; for (let k = 0; k < 30; k++) c.update(0.03, c.pose); });
  }
  /** On Auto, times a few pictures while the loading screen is still up, so a slow computer starts on the lighter look instead of changing in the middle of a fight. */
  bench() {
    if (this.q !== 'auto' || this.tier !== 'medium' || this.tested > 1) return; this.tested = (this.tested || 0) + 1;
    const gl = this.r.getContext(), px = new Uint8Array(4), all = []; let t0 = 0; this.cam.position.set(20, 9, 14); this.cam.lookAt(0, 1, 0);
    // the first three include one-off preparation, which can take over a second on the first visit, so the clock starts after them
    while (all.length < 12 && (all.length < 5 || performance.now() - t0 < 900)) { const t = performance.now(); if (all.length === 3) { if (all[2] > 300) break; t0 = t; } this.draw(true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); all.push(performance.now() - t); }
    let best = 1e9; for (let i = 3; i + 1 < all.length; i++) best = Math.min(best, (all[i] + all[i + 1]) / 2); // two in a row: one with fresh shadows, one without
    this.cost = best > 1e8 ? Math.min(...all) : best; if (this.cost > 25) { this.setQuality('low'); this.byTest = true; } // this counts processor and graphics chip one after the other, but in a match they work side by side, so 25 ms here still runs at about 45 pictures a second
  }

  /** Side-on silhouettes of the real models, used as HUD and kill-feed icons. */
  icons() {
    const W = 320, H = 120, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.1875, -0.1875, 0.01, 5), white = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }); sc.overrideMaterial = white; cam.position.set(-2, 0, 0); cam.lookAt(0, 0, 0);
    const old = this.r.getClearAlpha(); this.r.setClearAlpha(0); const out = [...lowGuns().map(g => new THREE.Mesh(g.geometry)), this.vm.nade].map(src => {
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
    on(window, 'wheel', e => { if (get().locked && Math.abs(e.deltaY) > 1) { const now = performance.now(); if (now - (this.wheelAt || 0) > 90) { this.wheelAt = now; if (get().scoped) this.zoom(e.deltaY < 0 ? 1 : 0); else this.select((this.w + (e.deltaY > 0 ? 1 : WEAPONS.length - 1)) % WEAPONS.length); } } }, { passive: true });
    on(window, 'keydown', e => {
      if (e.target.closest?.('input,select')) return; if (!this.playing) return; if (e.code === 'Tab') { e.preventDefault(); set({ showScores: true }); return; } if (!get().locked) return; if (e.code === 'Enter' || e.code === 'KeyT') { e.preventDefault(); document.exitPointerLock(); set({ chatOpen: true }); return; } if (['Space', 'Slash', 'Quote'].includes(e.code)) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code);
      const n = /^Digit[1-9]$/.test(e.code) ? e.code[5] - 1 : -1; if (n >= 0 && n < WEAPONS.length) this.select(n); else if (e.code === 'KeyQ') this.select(this.last); else if (e.code === 'KeyR') this.reload(); else if (e.code === 'KeyG') this.toss(); else if (e.code === 'KeyM' && !get().solo) voice.toggle(); else if (e.code === 'KeyB' && !get().solo) voice.hold(true); else if (e.code === 'KeyC') this.trySlide = true; else if (e.code === 'KeyV' && get().scoped) this.zoom(); else if (e.code === 'Space') this.jumpAt = performance.now();
    });
    on(window, 'keyup', e => { this.keys.delete(e.code); if (e.code === 'Tab') set({ showScores: false }); if (e.code === 'KeyB') voice.hold(false); }); on(window, 'blur', () => { if (get().held) voice.hold(false); this.keys.clear(); this.fire = this.aim = false; set({ showScores: false }); });
  }
  // ---- touch input (see ui/Touch.jsx) ----
  wakeAudio() { audio.init(); }
  look(dx, dy) {
    const s = get().settings, k = 0.0052 * s.touchSens * (this.cam.fov / 82) * (this.target ? 0.6 : 1);
    this.yaw = wrap(this.yaw - dx * k); this.pitch = clamp(this.pitch - dy * k * 0.85, -1.52, 1.52);
  }
  /** Changes scope magnification: 0 or 1 picks a level, nothing switches to the other one. */
  zoom(i = 1 - this.zoomI) { const z = WEAPONS[this.w].zoom; if (!z || i === this.zoomI) return; this.zoomI = i; set({ zoom: z[i] }); audio.play('dry', { gain: 0.35, rate: 1.5 }); }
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
  dispose() { this.gone = true; cancelAnimationFrame(this.raf); this.off.forEach(f => f()); }

  // ---- server messages ----
  info(id) { return get().lobby?.players.find(p => p.id === id); }
  msg(m) {
    const S = get();
    switch (m.t) {
      case 'rtc': voice.signal(m); break;
      case 'relay': voice.detours(m.n); break;
      case 'joined': voice.close(); if (!S.solo) { voice.join(); history.replaceState(null, '', '?room=' + m.code); } set({ me: m.id, phase: 'lobby', error: '', chat: [], end: null, lobby: null }); break;
      case 'lobby': { const was = this.info(S.me)?.team; set({ lobby: m }); if (S.phase !== 'menu') this.syncMap(); const side = this.info(S.me)?.team; if (m.state === 'lobby' && S.phase !== 'menu') { this.clear(); set({ phase: 'lobby', end: null }); } const ids = new Set(m.players.map(p => p.id)); for (const [id, r] of this.remotes) if (!ids.has(id) || r.team !== m.players.find(p => p.id === id).team) { r.c.dispose(); this.remotes.delete(id); } for (const p of m.players) this.remotes.get(p.id)?.c.setSkins(p.sk);
        // friend and enemy looks depend on our own side, so rebuild everyone after a switch
        if (S.phase === 'play' && was !== undefined && side !== was) { for (const r of this.remotes.values()) r.c.dispose(); this.remotes.clear();  this.toast(`You are now on ${TEAMS[side].name}`); } break; }
      case 'note': this.toast(m.m); break;
      case 'start': this.clear(); this.fx.clearHoles(); this.goAt = m.goAt; this.endAt = m.endAt; this.countN = 99; this.setPicks(m.picks); set({ phase: 'play', end: null, score: m.score, limit: m.limit, over: m.over, feed: [], banner: null, dead: null, stats: toStats(m.stats), showSettings: false }); this.vm.setTeam(this.info(S.me)?.team ?? 0); this.w = WEAPONS[S.settings.first] ? S.settings.first : 0; this.last = this.w ? 0 : 1; if (S.touch) set({ locked: true }); else if (!S.locked && navigator.userActivation?.isActive) this.lock(); keepAwake(true); break;
      case 'st': this.endAt = m.endAt; set({ stats: toStats(m.stats) }); break;
      case 'over': this.endAt = m.endAt; set({ over: true }); this.banner('OVERTIME', 'Next kill wins'); audio.play('go'); break;
      case 'spawn': this.onSpawn(m); break;
      case 'n': this.snapshot(m); break;
      case 'fix': Object.assign(this.me, { x: m.p[0], y: m.p[1], z: m.p[2], vx: 0, vz: 0 }); break;
      case 'f': { const r = this.remotes.get(m.id); if (!r) break; const a = r.c.root.visible ? r.c.muzzle(V()) : V(r.x, r.y + 1.4, r.z), b = V(...m.e); r.c.kick = 1; this.fx.muzzle(a, m.w); if (m.w !== 1 || Math.random() < 0.6) this.fx.tracer(a, b); audio.play(WEAPONS[m.w].id, { at: a, ref: m.w === 2 ? 16 : m.w === 1 ? 6 : 10 });
        const d = b.clone().sub(a), L = d.length(); d.divideScalar(L || 1); if (m.h === 1) { const h = raycast(a.x, a.y, a.z, d.x, d.y, d.z, L + 1.5); if (h && Math.abs(h.t - L) < 1.2) this.fx.impact(b, h.n, h.box); } else if (m.h === 2) this.fx.body(b, 1 - r.team);
        const e = this.cam.position, t = clamp(e.clone().sub(a).dot(d), 0, L), near = a.clone().addScaledVector(d, t); if (r.team !== this.team && t > 4 && near.distanceTo(e) < 2.2) audio.play('whiz', { at: near, gain: 0.8, rate: 1.1, vary: 0.2 }); break; }
      case 'h': this.onHit(m); break;
      case 'd': this.hurt = Math.min(1, this.hurt + m.n / 55 + 0.15); set({ hp: Math.max(0, m.hp) }); audio.play('hurt', { gain: 0.9 }); buzz(35); this.fx.shake = Math.min(1, this.fx.shake + m.n / 160); this.dmgFrom(m.from); break;
      case 'k': this.onKill(m); break;
      case 'g': this.fx.nade(m); break;
      case 'x': this.fx.boom(m.id, m.p, this.cam.position); break;
      case 'pk': this.setPick(m.i, !!m.on); if (!m.on) { const k = level.pickups[m.i]; if (m.by === S.me) { audio.play('pick', { gain: 0.8 }); if (k.k === 'ammo') { this.ammo.forEach((a, i) => { a.res = WEAPONS[i].reserve; }); this.nades = RULES.nades; this.syncAmmo(); this.toast('Ammo and grenades refilled'); } else this.toast('+60 health'); } else audio.play('pick', { gain: 0.5, at: k }); } break;
      case 'chat': { const c = { ...m, key: ++this.uid, at: Date.now() }; set({ chat: [...get().chat.slice(-30), c] }); break; }
      case 'end': { document.exitPointerLock?.(); keepAwake(false); this.fire = this.aim = false; const mine = this.info(S.me)?.team; set({ phase: 'end', end: { ...m, mine }, score: m.score, stats: toStats(m.stats), dead: null, scoped: false, showScores: false, chatOpen: false }); audio.play(m.win === mine ? 'win' : 'lose', { vary: 0, gain: 0.9 }); this.orbit = Math.random() * 6; break; }
      case 'lost': voice.close(); this.clear(); document.exitPointerLock?.(); set({ phase: 'menu', lobby: null, error: 'Connection to the server was lost. Rejoin with the room code if the match is still on.' }); this.syncMap(); break;
    }
  }
  get team() { return this.info(get().me)?.team ?? 0; }
  setPick(i, on) { this.picksOn[i] = on; if (this.world) this.world.picks[i].visible = on; }
  setPicks(p) { p.forEach((v, i) => this.setPick(i, !!v)); }
  clear() { for (const r of this.remotes.values()) r.c.dispose(); this.remotes.clear(); this.alive = false; this.deadAt = 0; this.hurt = 0; }
  leave() { voice.close(); net.leave(); this.clear(); document.exitPointerLock?.(); history.replaceState(null, '', location.pathname); set({ phase: 'menu', lobby: null, end: null, error: '' }); this.syncMap(); }
  onSpawn(m) {
    const S0 = get();
    if (m.id === S0.me) {
      Object.assign(this.me, { x: m.p[0], y: m.p[1], z: m.p[2], vx: 0, vy: 0, vz: 0, grounded: true }); this.yaw = m.yaw; this.pitch = 0; this.rec = [0, 0]; this.alive = true; this.deadAt = 0; this.h = MOVE.stand; this.slideT = 0; this.hurt = 0; this.ammo = WEAPONS.map(w => ({ mag: w.mag, res: w.reserve })); this.nades = RULES.nades; this.reloading = null; this.nextShot = 0; this.vm.setTeam(this.team); this.vm.select(this.w, true); this.stepY = 0; if (S0.touch) { this.aim = false; this.keys.delete('KeyC'); } set({ hp: 100, dead: null, aiming: false, low: false }); this.syncAmmo(); return;
    }
    const r = this.remote(m.id); if (!r) return; r.buf = []; r.hp = RULES.hp; r.x = m.p[0]; r.y = m.p[1]; r.z = m.p[2]; r.yaw = m.yaw; r.alive = true; r.c.revive(); r.c.root.position.set(r.x, r.y, r.z);
  }
  remote(id) { let r = this.remotes.get(id); if (r) return r; const i = this.info(id); if (!i || id === get().me) return null; r = { team: i.team, c: new Character(i.team, i.name, i.team === this.team, !this.Q.full, i.sk, this.shop), buf: [], shade: 1, shadeAt: 0, x: 0, y: -50, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, flags: 0, w: 0, alive: false, step: 0 }; this.scene.add(r.c.root); this.remotes.set(id, r); return r; }
  snapshot(m) {
    // how late updates arrive decides how far behind we draw the others: as little as the connection allows
    const late = net.now() - m.s; this.late += (clamp(late, 0, 360) - this.late) * (late > this.late ? 0.5 : 0.01);
    for (const [id, x, y, z, yaw, pitch, flags, w, hp] of m.p) {
      if (id === get().me) { if (this.alive) set({ hp, protect: !!(flags & F.protect) }); continue; }
      const r = this.remote(id); if (!r) continue; if (!r.alive) { r.alive = true; r.c.revive(); r.buf = []; } r.hp = hp; r.buf.push({ t: m.s, x, y, z, yaw, pitch, flags, w }); if (r.buf.length > 30) r.buf.shift();
    }
  }
  onKill(m) {
    const S = get(), k = this.info(m.k), v = this.info(m.v), mine = m.k === S.me, key = ++this.uid;
    const stats = { ...S.stats }, bump = (id, i) => { const s = [...(stats[id] || [0, 0, 0, 0])]; s[i]++; stats[id] = s; }; if (m.k !== m.v) bump(m.k, 0); bump(m.v, 1); m.a.forEach(id => bump(id, 2));
    set({ score: m.sc, stats, feed: [...S.feed.slice(-4), { key, k: k?.name, kt: k?.team, v: v?.name, vt: v?.team, w: m.w, head: m.head, self: m.k === m.v, mine: mine || m.v === S.me }] }); setTimeout(() => set({ feed: get().feed.filter(f => f.key !== key) }), 5200);
    if (m.v === S.me) { this.alive = false; this.deadAt = this.time; this.killer = m.k; this.deathPos = V(this.me.x, this.me.y + 1.5, this.me.z); this.reloading = null; set({ dead: { by: m.k === m.v ? null : k?.name, team: k?.team, w: m.w, head: m.head, hp: m.hp, sk: k?.sk?.[m.w] || 0, at: performance.now() }, scoped: false }); }
    else { const r = this.remotes.get(m.v); if (r) { r.alive = false; r.c.die(m.dir); this.fx.body(V(r.x, r.y + 1.2, r.z), r.team, true); } }
    if (mine && m.k !== m.v) { buzz([25, 40, 25]); audio.play('kill', { vary: 0, gain: 0.9, rate: 1 + Math.min(4, m.multi - 1) * 0.12 }); const multi = ['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'QUAD KILL'][m.multi] ?? 'RAMPAGE', streak = { 5: 'KILLING SPREE', 8: 'DOMINATING', 12: 'UNSTOPPABLE' }[m.streak]; this.banner(streak || multi || (m.head ? 'HEADSHOT' : 'ELIMINATED'), v?.name); }
  }
  banner(title, sub) { const key = ++this.uid; set({ banner: { title, sub, key } }); setTimeout(() => get().banner?.key === key && set({ banner: null }), 1900); }
  toast(text) { const key = ++this.uid; set({ toast: { text, key } }); setTimeout(() => get().toast?.key === key && set({ toast: null }), 2600); }
  /** Sound and cross for a shot that landed. */
  hitmark(head, kill, quiet) { if (!quiet) audio.play(head ? 'head' : 'hit', { gain: head ? 0.8 : 0.65 }); const e = this.ui.hit; if (e) { e.className = 'hitmark' + (kill ? ' kill' : head ? ' head' : ''); e.getAnimations().forEach(a => a.cancel()); e.animate([{ opacity: 1, transform: `translate(-50%,-50%) scale(${kill ? 1.5 : 1.15})` }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.35 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1)' }], { duration: kill ? 480 : 260 }); } }
  /** Shows the cross for our own shot without waiting for the server, unless that enemy cannot be hurt or our earlier shots should have finished them already. */
  guess(r, dist, part) {
    const W = WEAPONS[this.w], old = this.hits = this.hits.filter(h => this.time - h.at < 1.2); if (r.flags & F.protect || old.reduce((hp, h) => (h.r === r ? hp - h.n : hp), r.hp ?? RULES.hp) <= 0.5) return;
    const fall = dist <= W.near ? 1 : Math.max(W.min, 1 - (1 - W.min) * (dist - W.near) / (W.far - W.near)); old.push({ r, at: this.time, n: W.dmg * fall * (part === 2 ? W.head : part === 0 ? 0.85 : 1) }); this.hitmark(part === 2);
  }
  /** The server's word on a hit: how much, and whether it killed. The cross was already shown, unless only the server saw it land. */
  onHit(m) {
    const r = this.remotes.get(m.v), i = this.hits.findIndex(h => h.r === r && this.time - h.at < 1.2), seen = i >= 0; if (seen) this.hits.splice(0, i + 1); if (r) r.hp = m.kill ? 0 : (r.hp ?? RULES.hp) - m.n; if (!seen || m.kill) this.hitmark(m.head, m.kill, seen);
    const L = this.ui.numbers; if (L) { const v = V(m.p[0], m.p[1] + 1.8, m.p[2]).project(this.cam); if (v.z < 1) { const n = document.createElement('b'); n.textContent = m.n; if (m.head) n.className = 'head'; n.style.left = (v.x * 50 + 50) + '%'; n.style.top = (50 - v.y * 50) + '%'; L.append(n); const dx = (Math.random() - 0.5) * 60; n.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${dx}px,-46px)`, opacity: 0 }], { duration: 750, easing: 'ease-out' }).onfinish = () => n.remove(); } }
  }
  dmgFrom(p) { const L = this.ui.dmg; if (!L) return; const e = document.createElement('i'); L.append(e); const a = Math.atan2(-(p[0] - this.me.x), -(p[2] - this.me.z)); e.style.transform = `rotate(${-wrap(a - this.yaw)}rad)`; e.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 1100 }).onfinish = () => e.remove(); }
  syncAmmo() { const a = this.ammo[this.w]; set({ w: this.w, mag: a.mag, res: a.res, nades: this.nades, reloading: this.reloading ? this.reloading.d : 0 }); }

  // ---- actions ----
  select(n) { if (!this.alive || n === this.w) return; this.last = this.w; this.w = n; this.reloading = null; this.vm.select(n); this.nextShot = this.time + 0.36; audio.play('swap', { gain: 0.5 }); this.syncAmmo(); }
  /** The room's ammo rule: 0 normal, 1 endless, 2 endless without reloading. */
  get endless() { return get().lobby?.opt.ammo || 0; }
  reload() { const a = this.ammo[this.w]; if (!this.alive || this.reloading || a.mag >= WEAPONS[this.w].mag || (a.res <= 0 && !this.endless) || this.vm.busy) return; this.sendState(); net.send({ t: 'reload' }); const d = reloadTime(this.w, a.mag); this.reloading = { until: this.time + d, d }; this.vm.startReload(this.w, a.mag); this.syncAmmo(); }
  toss() {
    if (!this.alive || this.nades <= 0 || this.time < (this.tossAt || 0) || net.now() < this.goAt) return; this.tossAt = this.time + 0.8; this.nades--; this.reloading && this.vm.select(this.w, true); this.reloading = null; this.nextShot = this.time + 0.45; this.vm.throwNade(); this.syncAmmo(); audio.play('ping', { gain: 0.5 });
    const life = this.deadCount = (this.deadCount || 0); setTimeout(() => { if (!this.alive || life !== this.deadCount) return; const p = this.pitch + 0.16, c = Math.cos(p), d = [-Math.sin(this.yaw) * c, Math.sin(p), -Math.cos(this.yaw) * c], s = 17; const e = this.eye(); net.send({ t: 'nade', o: [e.x + d[0] * 0.3, e.y, e.z + d[2] * 0.3].map(r3), v: [d[0] * s + this.me.vx * 0.5, d[1] * s + 1, d[2] * s + this.me.vz * 0.5].map(r3) }); }, 230);
  }
  eye(out = V()) { return out.set(this.me.x, this.me.y + (this.h < MOVE.stand - 0.05 ? MOVE.eyeCrouch : MOVE.eyeStand), this.me.z); }
  shoot() {
    const W = WEAPONS[this.w], a = this.ammo[this.w], me = this.me; if (this.endless < 2) a.mag--; this.nextShot = Math.max(this.nextShot, this.time - 0.02) + 60 / W.rpm;
    const A = this.vm.ads, sp = this.spread(), an = Math.random() * 6.283, q = Math.sqrt(Math.random()) * sp, y = this.yaw + this.rec[1] + this.aimOff[0] + Math.cos(an) * q, p = clamp(this.pitch + this.rec[0] + this.aimOff[1] + Math.sin(an) * q, -1.55, 1.55), d = V(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)), o = this.eye();
    this.sendState(); net.send({ t: 'fire', o: o.toArray().map(r3), d: d.toArray().map(v => Math.round(v * 1e5) / 1e5), rt: Math.round(this.renderT) });
    // what we see decides the effects and the hit mark, so they come at once; the server decides the damage
    const hit = raycast(o.x, o.y, o.z, d.x, d.y, d.z, 200); let dist = hit ? hit.t : 200, who = null; for (const r of this.remotes.values()) { if (!r.alive || r.team === this.team) continue; const h = rayPlayer(o.x, o.y, o.z, d.x, d.y, d.z, r, r.flags & (F.crouch | F.slide) ? MOVE.crouch : MOVE.stand, r.yaw); if (h && h.t < dist) { dist = h.t; who = [r, h.part]; } }
    const e = o.clone().addScaledVector(d, dist); if (who) { this.fx.body(e, who[0].team, who[1] === 2); who[0].c.hit(); this.guess(who[0], dist, who[1]); } else if (hit) this.fx.impact(e, hit.n, hit.box);
    const m = this.vm.world('muzzle', this.cam, V()); if (this.w !== 2 || A < 0.9) this.fx.muzzle(m, this.w, true); if (dist > 6 && this.w !== 1) this.fx.tracer(m, e); this.vm.fire(this.w); if (this.w !== 2) this.ejectShell(); audio.play(W.id, { gain: 0.95 });
    const k = RECOIL * (1 - A * 0.25) * (this.h < 1.7 ? 0.75 : 1), rp = W.recoil[0] * k, ry = (Math.random() - 0.5) * 2 * W.recoil[1] * k; this.pitch = clamp(this.pitch + rp * 0.38, -1.52, 1.52); this.yaw += ry * 0.4; this.rec[0] += rp * 0.62; this.rec[1] += ry * 0.6; this.bloom = Math.min(1, this.bloom + 0.22); this.fx.shake = Math.max(this.fx.shake, RECOIL * (this.w === 2 ? 0.35 : 0.05)); this.syncAmmo(); if (a.mag === 0 && this.w !== 2) setTimeout(() => this.ammo[this.w] === a && a.mag === 0 && this.reload(), 180);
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
    const wantLow = K.has('KeyC') || this.slideT > 0; if (wantLow) this.h = MOVE.crouch; else if (this.h < MOVE.stand && overlap(level, m.x, m.y, m.z, MOVE.stand) < 0) this.h = MOVE.stand; const low = this.h < 1.7;
    if (this.slideT <= 0) { let v = (low ? MOVE.crouchSpeed : ads ? MOVE.ads : this.sprinting ? MOVE.sprint : MOVE.walk) * W.speed; if (fz < 0) v *= 0.85; if (!fx && !fz) v = 0; const k = Math.min(1, dt * (m.grounded ? 13 : 2.6)); m.vx += (wx * v - m.vx) * k; m.vz += (wz * v - m.vz) * k; }
    if (m.grounded && on && !frozen && performance.now() - (this.jumpAt || 0) < 130 && (!low || overlap(level, m.x, m.y, m.z, MOVE.stand) < 0)) { m.vy = MOVE.jump; m.grounded = false; this.jumpAt = 0; this.slideT = 0; this.h = K.has('KeyC') ? MOVE.crouch : MOVE.stand; audio.play('step', { gain: 0.5, rate: 0.8 }); }
    const y0 = m.y, g0 = m.grounded; moveBody(level, m, dt, this.h); m.x = clamp(m.x, -level.ARENA.x + 0.36, level.ARENA.x - 0.36); if (m.launched) { audio.play('pad', { gain: 0.8 }); buzz(25); this.vm.lv -= 2; } if (g0 && m.grounded) this.stepY += y0 - m.y; this.stepY *= Math.exp(-dt * 13); if (m.landed > 3) { this.vm.lv -= m.landed * 0.35; audio.play('land', { gain: Math.min(1, m.landed / 11) }); }
    if (m.grounded && this.slideT <= 0) { this.stepDist += Math.hypot(m.vx, m.vz) * dt; if (this.stepDist > (this.sprinting ? 2.5 : 1.95)) { this.stepDist = 0; audio.play('step', { gain: low || ads ? 0.13 : 0.34, vary: 0.14 }); } }
    this.flags = (low ? F.crouch : 0) | (this.sprinting && speedNow > 5.5 ? F.sprint : 0) | (ads ? F.ads : 0) | (m.grounded ? 0 : F.air) | (this.slideT > 0 ? F.slide : 0);
  }
  combat(dt) {
    const W = WEAPONS[this.w], a = this.ammo[this.w]; if (this.reloading && this.time >= this.reloading.until) { const n = this.endless ? W.mag - a.mag : Math.min(W.mag - a.mag, a.res); a.mag += n; if (!this.endless) a.res -= n; this.reloading = null; this.syncAmmo(); }
    const S0 = get(), touch = S0.touch, want = W.auto || (touch && !W.scope) ? this.fire || (touch && S0.settings.autofire && this.onTarget()) : this.trigger; if (want && get().locked && !this.reloading && !this.vm.busy && this.time >= this.nextShot && net.now() >= this.goAt) { this.trigger = false; if (a.mag > 0) this.shoot(); else { this.nextShot = this.time + 0.3; audio.play('dry', { gain: 0.7 }); this.reload(); } }
    if (this.trigger && this.time > this.nextShot + 0.1 - (W.auto || (touch && !W.scope) ? 1 : 0)) this.trigger = false; this.bloom = Math.max(0, this.bloom - dt * 2.4); const k = Math.exp(-dt * (this.time < this.nextShot + 0.04 ? 5 : 9)); this.rec[0] *= k; this.rec[1] *= k;
  }
  /** How much light from the sky reaches a spot. It is only known for the ground floor; anything higher is out in the open. */
  shade(p, least) { return p.y > 0.6 ? 1 : clamp(this.world.shadeAt(p.x, p.z), least, 1.1); }
  /** Shift steadies the scope for a few seconds. Running out of breath makes it worse for a moment. */
  breathe(dt, scoped) {
    const want = scoped && !this.winded && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')); if (want !== this.held) { this.held = want; if (scoped) audio.play(want ? 'inhale' : 'exhale', { gain: 0.5 }); }
    this.breath = clamp(this.breath + dt * (want ? -1 : 0.8), 0, BREATH); if (!this.breath) this.winded = true; else if (this.breath > BREATH * 0.45) this.winded = false;
    this.steady += ((want ? 0.07 : this.winded ? 1.9 : 1) - this.steady) * Math.min(1, dt * 6);
  }
  updateRemotes(dt) {
    this.delay += clamp(clamp(this.late + 45, 70, 400) - this.delay, -60 * dt, 140 * dt); const T = this.renderT = net.now() - this.delay; for (const r of this.remotes.values()) {
      const b = r.buf; while (b.length > 2 && b[1].t <= T) b.shift();
      if (r.alive && b.length) { const p = b[0], q = b[1] || p, k = q === p ? 0 : clamp((T - p.t) / (q.t - p.t || 1), 0, 1.4), ox = r.x, oz = r.z, far = Math.hypot(q.x - p.x, q.z - p.z) > 4; const mix = (a, c) => (far ? c : a + (c - a) * k); r.x = mix(p.x, q.x); r.y = mix(p.y, q.y); r.z = mix(p.z, q.z); r.yaw = p.yaw + wrap(q.yaw - p.yaw) * Math.min(1, k); r.pitch = p.pitch + (q.pitch - p.pitch) * Math.min(1, k); r.flags = q.flags; r.w = q.w; if (dt > 0 && !far) { const e = Math.min(1, dt * 14); r.vx += ((r.x - ox) / dt - r.vx) * e; r.vz += ((r.z - oz) / dt - r.vz) * e; }
        const sp = Math.hypot(r.vx, r.vz); if (sp > 3.4 && !(r.flags & (F.air | F.crouch))) { r.step += sp * dt; if (r.step > 2.3) { r.step = 0; audio.play('step', { at: r, ref: 3.2, gain: r.team === this.team ? 0.35 : 0.95, vary: 0.14 }); } } }
    }
  }
  /** Poses the soldiers who can be seen. Someone whose body and shadow are both out of view is left alone, and catches up when they come into view. */
  poseRemotes(dt) {
    const c = this.cam, s = this.world.sunDir, ball = this.ball, view = this.view.setFromProjectionMatrix(this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)), half = Math.tan(c.fov * Math.PI / 360), tagSize = half / 0.87; FOE.width.value = half * 2 * 0.0032; // of the screen's height
    for (const r of this.remotes.values()) {
      // one ball around the body and the place where its shadow falls
      const root = r.c.root, h = (r.y + 1) / Math.max(0.2, s.y) / 2; r.wait = (r.wait || 0) + dt; ball.center.set(r.x - s.x * h, r.y + 1 - s.y * h, r.z - s.z * h); ball.radius = h + 1.7 + (r.c.tag ? Math.hypot(r.x - c.position.x, r.z - c.position.z) * 0.1 : 0);
      if (!(root.visible = view.intersectsSphere(ball))) continue;
      if (this.time > r.shadeAt) { r.shadeAt = this.time + 0.2; r.shade = this.shade(r, r.c.foe ? 1 : 0.6); } const sh = r.c.shade.value; sh.setScalar(sh.x + (r.shade - sh.x) * Math.min(1, r.wait * 6));
      root.position.set(r.x, r.y, r.z); r.zoom = tagSize; r.c.update(r.wait, r); r.wait = 0;
    }
  }
  frame(now) {
    this.raf = requestAnimationFrame(this.frame); const raw = (now - this.prev) / 1000; this.prev = now; const dt = clamp(raw, 0.0005, 0.05); this.time += dt; skinTime.value = this.time; const S = get(), P = S.phase === 'play', cam = this.cam; this.adapt(raw); let vm = false; const menu = !P && S.phase !== 'end'; if (this.men && this.showMen !== menu) { this.showMen = menu; for (const c of this.men) c.root.visible = menu; } audio.ambience(P ? MAPS[this.mapId].id : null); if (!this.world || this.hold) { if (P || S.phase === 'end') this.updateRemotes(dt); if (P) this.hud(S); return; } this.world.update(this.time);
    if (P || S.phase === 'end') this.updateRemotes(dt);
    let fov = S.settings.fov;
    if (P && this.alive) {
      this.assist(dt); this.move(dt); const e = this.eye(this.e0), low = e.y - this.me.y; this.eyeH = (this.eyeH ?? low) + (low - (this.eyeH ?? low)) * Math.min(1, dt * 14); cam.position.set(e.x, this.me.y + this.eyeH + this.stepY, e.z); this.combat(dt); if (this.time >= this.sendAt) this.sendState();
      const A = this.vm.ads, W = WEAPONS[this.w], sh = this.fx.shake, t = this.time * 31; const mag = this.mag = this.mag ? this.mag + ((W.zoom?.[this.zoomI] ?? 1) - this.mag) * Math.min(1, dt * 16) : 1, near = W.zoom ? Math.atan(Math.tan(fov * Math.PI / 360) / mag) * 360 / Math.PI : W.adsFov * (S.settings.fov / 82); fov += (near - fov) * A * A * (3 - 2 * A) + (this.sprinting ? 4 : 0) * (1 - A) + (this.slideT > 0 ? 6 : 0);
      const glass = W.scope && A > 0.5, off = this.aimOff; this.breathe(dt, glass); let sx = 0, sy = 0; if (glass) { const q = this.time, k = 0.0036 * (this.h < 1.7 ? 0.45 : 1) * (1 + Math.min(1, Math.hypot(this.me.vx, this.me.vz) / 3) * 1.5) * this.steady * (S.touch ? 0.45 : 1); sx = k * (Math.sin(q * 0.93) + 0.45 * Math.sin(q * 2.27 + 1.1)); sy = k * 0.8 * (Math.sin(q * 1.31 + 0.6) + 0.4 * Math.sin(q * 2.9)); } off[0] = sx; off[1] = sy;
      cam.rotation.set(this.pitch + this.rec[0] + sy + Math.sin(t) * sh * 0.012, this.yaw + this.rec[1] + sx + Math.sin(t * 1.3) * sh * 0.012, Math.sin(t * 0.9) * sh * 0.018 + (this.slideT > 0 ? 0.045 : 0), 'YXZ'); this.dyaw = wrap(this.yaw - (this.py ?? this.yaw)) / dt * 0.02; this.dpitch = (this.pitch - (this.pp ?? this.pitch)) / dt * 0.02; this.py = this.yaw; this.pp = this.pitch;
      if (this.time > (this.shadeT || 0)) { this.shadeT = this.time + 0.15; this.myShade = this.shade(this.me, 0.35); }
      if (this.time > (this.litAt || 0)) { this.litAt = this.time + 0.12; this.lit = !raycast(e.x, e.y, e.z, this.world.sunDir.x, this.world.sunDir.y, this.world.sunDir.z, 70); } cam.updateMatrixWorld();
      this.vm.update(dt, { ads: this.adsOn, speed: Math.hypot(this.me.vx, this.me.vz), grounded: this.me.grounded, sprint: this.sprinting && this.me.grounded, dyaw: this.dyaw, dpitch: this.dpitch, time: this.time, quat: cam.quaternion, sunDir: this.world.sunDir, lit: this.lit, shade: this.myShade, empty: this.ammo[this.w].mag === 0, onCue: n => (n === 'eject' ? this.ejectShell() : audio.play(n, { gain: 0.75 })) }); const sc = !!W.scope && this.vm.ads > 0.9; if (sc !== S.scoped) set({ scoped: sc, zoom: W.zoom?.[this.zoomI] || 1 }); vm = !sc; this.tunnel = sc ? (this.tunnel || 0) + 1 : 0; if (sc) this.scopeView(dt, e);
    } else if (P && this.deadAt) {
      this.tunnel = 0; const k = Math.min(1, (this.time - this.deadAt) / 1.1), e = 1 - Math.pow(1 - k, 3), kl = this.remotes.get(this.killer); if (!this.deathLook) this.deathLook = V(); const d = this.deathPos, back = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), h = raycast(d.x, d.y, d.z, back.x, 0, back.z, 3), bk = Math.min(2.4, (h ? h.t : 9) - 0.3); cam.position.copy(d).addScaledVector(back, bk * e); cam.position.y += 1.1 * e; const q0 = cam.quaternion.clone(); if (kl && kl.alive) cam.lookAt(kl.x, kl.y + 1.2, kl.z); else cam.lookAt(d.x, 0.3, d.z); const q1 = cam.quaternion.clone(); cam.quaternion.copy(q0).slerp(q1, Math.min(1, dt * 5));
    } else if (S.phase !== 'end' && !P) {
      const [x, y, z, yaw, tilt] = HERO[this.mapId], t = this.time; fov = innerWidth < innerHeight ? 70 : 46; cam.position.set(x + Math.sin(t * 0.21) * 0.25, y + Math.sin(t * 0.33) * 0.05, z + Math.cos(t * 0.17) * 0.25); cam.rotation.set(tilt + Math.sin(t * 0.27) * 0.008, yaw + Math.sin(t * 0.19) * 0.03, 0, 'YXZ'); for (const c of this.men) c.update(dt, c.pose);
    } else {
      this.orbit += dt * 0.035; fov = 55; const a = this.orbit, R = 33; cam.position.set(Math.cos(a) * R * 1.12, 10.5 + Math.sin(a * 1.7) * 2.5, Math.sin(a) * R * 0.72); cam.lookAt(0, 2.2, 0);
    }
    if (Math.abs(cam.fov - fov) > 0.01) { const k = this.vm.ads > 0.02 && P && this.alive ? 1 : Math.min(1, dt * 9); cam.fov += (fov - cam.fov) * (P ? k : 1); cam.updateProjectionMatrix(); }
    if (P && this.alive && S.hp < 30 && this.time > (this.beatAt || 0)) { this.beatAt = this.time + 0.85; audio.play('beat', { gain: 0.8, vary: 0 }); }
    this.hurt = Math.max(P && this.alive && S.hp < 35 ? 0.32 + Math.sin(this.time * 6) * 0.07 : 0, this.hurt - dt * 1.4); { const el = this.ui.hurt, v = P ? Math.round(this.hurt * 40) / 40 : 0; if (el && el.v !== v) { el.v = v; el.style.opacity = v; el.style.visibility = v ? 'visible' : 'hidden'; } } this.fx.update(dt, cam, this.pxH); cam.updateMatrixWorld(); if (P || S.phase === 'end') this.poseRemotes(dt); audio.listen(cam.position, cam.getWorldDirection(this.fwd ??= V())); if (this.stand?.on) this.drawStand(dt); else this.draw(vm); if (P) this.hud(S);
  }
  /**
   * Trades a little resolution (then quality, on Auto) for a steady frame rate, and takes it back once there is room.
   * Runs behind the menu too, so matches start tuned. If fewer pixels do not help, the limit is elsewhere
   * (a slow moment, battery saver, a 48 Hz screen), so the picture goes back to sharp.
   */
  adapt(raw) {
    if (raw > 0.4 || document.hidden) { this.fc = this.ft = 0; return; }
    this.fc = (this.fc || 0) + 1; this.ft = (this.ft || 0) + raw; if (this.ft < 0.8) return; const fps = this.fc / this.ft; this.fc = this.ft = 0; set({ fps: Math.round(fps) });
    const size = v => { this.scale = v; this.slow = this.good = 0; this.resize(); }, t = this.time;
    if (this.settle) { this.settle = false; return; } // the first reading after a change includes the change itself
    if (this.trial) {
      const { from, was, up } = this.trial; this.trial = null;
      if (up ? fps < 54 : fps < was * 1.06) { this.wait = Math.min(240, (this.wait || 15) * 2); this[up ? 'noUp' : 'noDown'] = t + this.wait; if (!up && fps < 45) this.heavy = true; size(from); this.settle = true; return; }
    }
    this.slow = fps < 54 ? (this.slow || 0) + 1 : 0; this.good = fps > 57 ? (this.good || 0) + 1 : 0;
    const go = (to, up) => { this.trial = { from: this.scale, was: fps, up }; size(to); this.settle = true; };
    // stay close to one drawn pixel per screen pixel; only a really slow device may go softer
    const floor = Math.min(1, (fps < 30 ? 0.65 : 0.85) / (this.r.getPixelRatio() / this.scale));
    // simpler surfaces take a moment to prepare, so they wait until the player is out of the fight
    if (this.heavy && !this.alive) { this.heavy = false; if (this.q === 'auto' && this.tier === 'medium') { this.setQuality('low'); this.settle = true; return; } }
    if (this.slow >= (fps < 40 ? 1 : fps < 48 ? 2 : 3) && t > (this.noDown || 0)) {
      if (this.scale > floor + 0.01) go(Math.max(floor, this.scale - (fps < 40 ? 0.2 : 0.1)), false);
      else if (fps < 48 || !this.alive) this.heavy = true;
    } else if (this.good >= 4 && this.scale < 1 && t > (this.noUp || 0)) go(1, true);
  }
  /** Keeps the parts of the scope picture that move: the dark edge that drifts when the eye is off centre, the range and the breath left. */
  scopeView(dt, e) {
    const U = this.ui, L = this.lag, k = Math.min(1, dt * 9), H = innerHeight; if (!U.eye) return;
    L[0] += (clamp(this.dyaw * 1.5 + this.aimOff[0] * 5 + this.rec[1] * 1.4, -0.16, 0.16) - L[0]) * k; L[1] += (clamp(this.dpitch * 1.5 + this.aimOff[1] * 5 + this.rec[0] * 1.8, -0.16, 0.16) - L[1]) * k; U.eye.style.transform = `translate(${(L[0] * H).toFixed(1)}px, ${(L[1] * H).toFixed(1)}px)`;
    U.breath.style.transform = `scaleX(${(this.breath / BREATH).toFixed(3)})`; U.breath.parentNode.className = this.winded ? 'air out' : this.held ? 'air on' : this.breath < BREATH ? 'air' : 'air full';
    if (this.time < (this.rangeAt || 0)) return; this.rangeAt = this.time + 0.12; const d = this.cam.getWorldDirection(this.d0), hit = raycast(e.x, e.y, e.z, d.x, d.y, d.z, 200); let far = hit ? hit.t : 0; for (const r of this.remotes.values()) { if (!r.alive) continue; const h = rayPlayer(e.x, e.y, e.z, d.x, d.y, d.z, r, MOVE.stand, r.yaw); if (h && (!far || h.t < far)) far = h.t; } const s = far ? Math.round(far) + ' m' : '--- m'; if (U.range.textContent !== s) U.range.textContent = s;
  }
  hud(S) {
    const now = net.now(), left = Math.max(0, Math.ceil((this.endAt - Math.max(now, this.goAt)) / 1000)), count = Math.max(0, Math.ceil((this.goAt - now) / 1000)); if (count !== this.countN) { if (count > 0 && count <= 3) audio.play('beep', { vary: 0 }); if (count === 0 && this.countN < 9) { audio.play('go', { vary: 0 }); this.banner('FIGHT', S.limit ? `First to ${S.limit} kills` : 'Most kills wins'); } this.countN = count; } if (left <= 10 && left > 0 && left !== S.clock && !count) audio.play('beep', { vary: 0, gain: 0.5 }); set({ clock: left, count });
    const c = this.ui.cross; if (c) { c.classList.toggle('hot', this.alive && this.onTarget()); const px = clamp(Math.tan(this.spread()) / Math.tan(this.cam.fov * Math.PI / 360) * innerHeight / 2, 3, 90).toFixed(1) + 'px', op = this.alive && S.locked && !this.reloading ? (clamp(1 - this.vm.ads * 2.2, 0, 1) * (this.vm.sprint > 0.5 ? 0.3 : 1)).toFixed(2) : '0'; if (c.gap !== px && op !== '0') c.style.setProperty('--gap', c.gap = px); if (c.op !== op) c.style.opacity = c.op = op; }
  }
}
const toStats = l => Object.fromEntries(l.map(([id, ...s]) => [id, s]));
export { GRENADE };
