// Turns a map definition into things the renderer can draw.
import * as THREE from 'three';
import { Kit } from './geo.js';
import { Painter } from './paint.js';
import { Materials, GI_MAX } from './materials.js';
import { paintSky } from './sky.js';
import { leafSheet } from './plants.js';
import { unpack, fingerprint } from './light.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LIGHT = import.meta.glob('../../assets/light/*.bin', { query: '?url', import: 'default', eager: true });
/** Baked light for a map, or null (the map then gets even shade). */
export async function loadLight(id) {
  const url = LIGHT[`../../assets/light/${id}.bin`]; if (!url) return null;
  try {
    const r = await fetch(url); if (!r.ok) throw new Error(r.status);
    if (window.DecompressionStream) return unpack(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
    return unpack((await import('three/addons/libs/fflate.module.js')).gunzipSync(new Uint8Array(await r.arrayBuffer())));
  } catch (e) { console.warn('Baked light did not load:', e.message); return null; }
}

/** Fits the sun's shadow map tightly around the arena, lined up with its long side. */
function aimSun(sun, dir, arena, top) {
  const c = sun.shadow.camera, z = dir.clone(), x = V(0, 0, 1).cross(z).normalize(), y = z.clone().cross(x), lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const h of [0, top]) { const p = V(sx * (arena.x + 1.2), h, sz * (arena.z + 1.2)), q = V(p.dot(x), p.dot(y), p.dot(z)); lo.min(q); hi.max(q); }
  const mid = V().addScaledVector(x, (lo.x + hi.x) / 2).addScaledVector(y, (lo.y + hi.y) / 2).addScaledVector(z, (lo.z + hi.z) / 2);
  sun.target.position.copy(mid); sun.position.copy(mid).addScaledVector(dir, 100); c.up.set(0, 0, 1);
  Object.assign(c, { left: (lo.x - hi.x) / 2, right: (hi.x - lo.x) / 2, bottom: (lo.y - hi.y) / 2, top: (hi.y - lo.y) / 2, near: 100 - (hi.z - lo.z) / 2 - 2, far: 100 + (hi.z - lo.z) / 2 + 2 }); c.updateProjectionMatrix();
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 1.4;
}

const swell = (() => { let t; return () => { // small repeating waves, as a bump map
  if (t) return t; const n = 256, d = new Uint8Array(n * n * 4), w = [[1, 3, 1], [3, 2, 0.7], [-2, 5, 0.6], [5, -4, 0.4], [8, 5, 0.3], [-9, 7, 0.22], [12, 11, 0.14], [-15, 9, 0.1]];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let dx = 0, dy = 0; w.forEach(([a, b, m], q) => { const p = Math.cos((a * i + b * j) / n * Math.PI * 2 + q * 1.7) * m; dx += p * a; dy += p * b; }); const l = Math.hypot(dx * 0.07, dy * 0.07, 1); d.set([(dx * 0.07 / l * 0.5 + 0.5) * 255, (dy * 0.07 / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], (j * n + i) * 4); }
  t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }; })();
/** Sea or pool. w: { x0, z0, x1, z1, y, deep, shallow(x, z) => 0..1, wave: metres per repeat } */
function water(w, time) {
  const W = w.x1 - w.x0, D = w.z1 - w.z0, nx = w.nx || 40, nz = w.nz || 24, g = new THREE.PlaneGeometry(W, D, nx, nz); g.rotateX(-Math.PI / 2); g.translate((w.x0 + w.x1) / 2, w.y, (w.z0 + w.z1) / 2);
  const p = g.attributes.position, uv = g.attributes.uv, c = new Float32Array(p.count * 3), a = new THREE.Color(...w.deep), b = new THREE.Color(...(w.bright || w.deep)), q = new THREE.Color(), s = w.wave || 14;
  for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / s, p.getZ(i) / s); q.copy(a).lerp(b, w.shallow ? w.shallow(p.getX(i), p.getZ(i)) : 0); c.set([q.r, q.g, q.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.13, metalness: 0, normalMap: swell(), normalScale: new THREE.Vector2(0.28, 0.28), envMapIntensity: 1.1 });
  m.customProgramCacheKey = () => 'water'; m.onBeforeCompile = sh => { // two sets of waves crossing each other never look like a repeating tile
    sh.uniforms.time = time; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float time;')
      .replace('#include <normal_fragment_maps>', 'vec2 wu = vNormalMapUv; vec3 mapN = texture2D( normalMap, wu + vec2( time * .013, time * .021 ) ).xyz + texture2D( normalMap, wu.yx * .37 - vec2( time * .009, time * .006 ) ).xyz - 1.0; mapN.xy *= normalScale; normal = normalize( tbn * mapN );'); };
  const mesh = new THREE.Mesh(g, m); mesh.matrixAutoUpdate = false; return mesh;
}

/** Health packs and ammo boxes: three draw calls however many a map has. */
function pickups(root, list) {
  const std = o => new THREE.MeshStandardMaterial(o), dark = new THREE.MeshDepthMaterial(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = V(), S = V();
  const kit = new Kit(null), h = kit.f('hp'), a = kit.f('am'), box = (b, w, hh, d, x, y, z, c) => b.box(x - w / 2, y - hh / 2, z - d / 2, x + w / 2, y + hh / 2, z + d / 2, 0, c);
  box(h, 0.54, 0.34, 0.3, 0, 0, 0, [0.86, 0.86, 0.83]); box(h, 0.56, 0.05, 0.32, 0, 0.02, 0, [0.6, 0.62, 0.6]); box(h, 0.2, 0.04, 0.05, 0, 0.2, 0, [0.12, 0.12, 0.12]); for (const s of [-0.155, 0.155]) { box(h, 0.2, 0.065, 0.012, 0, -0.01, s, [0.02, 0.55, 0.2]); box(h, 0.065, 0.2, 0.012, 0, -0.01, s, [0.02, 0.55, 0.2]); }
  box(a, 0.56, 0.32, 0.3, 0, 0, 0, [0.1, 0.14, 0.055]); box(a, 0.58, 0.06, 0.32, 0, 0.14, 0, [0.14, 0.19, 0.08]); for (const x of [-0.2, 0.2]) box(a, 0.05, 0.34, 0.33, x, 0, 0, [0.06, 0.08, 0.04]); for (const x of [-0.09, 0, 0.09]) box(a, 0.05, 0.15, 0.32, x, -0.02, 0, [0.9, 0.55, 0.08]);
  const items = list.map(p => ({ ...p, visible: true })), groups = [['hp', h, 0x2fe07f], ['ammo', a, 0xffb52e]].map(([k, b, col]) => {
    const own = items.filter(p => p.k === k), n = Math.max(1, own.length), mesh = new THREE.InstancedMesh(b.build(), std({ vertexColors: true, roughness: 0.55, metalness: 0.1 }), n), ring = new THREE.InstancedMesh(new THREE.RingGeometry(0.46, 0.56, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, depthWrite: false }), n);
    mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = dark; mesh.frustumCulled = ring.frustumCulled = false; root.add(mesh, ring); return { own, mesh, ring };
  });
  items.update = t => { for (const { own, mesh, ring } of groups) { own.forEach((p, i) => { const s = p.visible ? 1 : 0; mesh.setMatrixAt(i, M.compose(P.set(p.x, p.y + 0.62 + Math.sin(t * 2 + p.x) * 0.06, p.z), Q.setFromEuler(E.set(0, t * 1.3 + p.z, 0)), S.setScalar(s))); ring.setMatrixAt(i, M.compose(P.set(p.x, p.y + 0.02, p.z), Q.identity(), S.setScalar(s * (0.94 + 0.06 * Math.sin(t * 3 + p.x))))); }); mesh.instanceMatrix.needsUpdate = ring.instanceMatrix.needsUpdate = true; } };
  return items;
}

/**
 * def: { id, level, draw(kit, level), sun: { dir, color, power }, sky, fog, paint(ctx, level), signs(), live(world) }
 * q: { size: texture pixels, full: bumpy materials, sky: sky pixels, aniso }
 */
export function buildWorld(renderer, def, light, q) {
  const { level } = def, { ARENA } = level, kit = new Kit(level); def.draw(kit, level);
  const root = new THREE.Group(), dir = V(...def.sun.dir).normalize(), painter = new Painter(renderer, q.size, q.aniso), sets = {}, signs = def.signs?.(q.size >= 1024 ? 1 : 0.5) || null; let leaves = null;
  if (light && light.hash.replace('-draft', '') !== fingerprint(kit)) { console.warn(`Baked light for ${def.id} is out of date; run npm run bake`); light = null; }
  const mats = full => sets[full] ??= Object.assign(new Materials(painter, full), { signs, leaves: leaves ??= kit.near.leaf || kit.far.leaf ? leafSheet() : null, time });
  const time = { value: 0 }, { background, env } = def.paintSky ? def.paintSky(renderer, dir) : paintSky(renderer, def.sky, dir, q.sky), swaps = []; // [mesh, full => material]

  const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(...def.sun.color), def.sun.power); sun.castShadow = true; aimSun(sun, dir, ARENA, def.top || 9); root.add(sun, sun.target);

  const still = m => { m.matrixAutoUpdate = false; root.add(m); return m; };
  for (const [name, b] of Object.entries(kit.near)) {
    if (!b.count) continue; const base = light?.near[name], gi = !b.lit ? null : base?.length === b.count * 4 ? base : new Uint8Array(b.count * 4).map((_, i) => (i % 4 === 3 ? 255 : Math.sqrt((def.shade ?? 0.45) / GI_MAX) * 255));
    const mesh = still(new THREE.Mesh(b.build(gi))); mesh.receiveShadow = b.lit; mesh.castShadow = name === 'leaf'; mesh.renderOrder = name === 'glass' ? 3 : name === 'sign' ? 1 : 0; swaps.push([mesh, f => mats(f).get(name)]);
  }
  for (const [name, b] of Object.entries(kit.far)) if (b.count) swaps.push([still(new THREE.Mesh(b.build())), f => mats(f).get(name, true)]);

  // one mesh throws every shadow of the map, and also fills the depth buffer first so hidden walls are never shaded
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(kit.cp, 3)); g.setIndex(kit.ci);
    const m = still(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 6, shadowSide: THREE.DoubleSide }))); m.castShadow = true; m.renderOrder = -10; }

  // ---- floor ----
  const M = 3, area = [-ARENA.x - M, -ARENA.z - M, (ARENA.x + M) * 2, (ARENA.z + M) * 2], cv = document.createElement('canvas'), k = q.size >= 1024 ? 24 : 14; cv.width = area[2] * k; cv.height = area[3] * k;
  { const g = cv.getContext('2d'); g.scale(k, k); g.translate(-area[0], -area[1]); g.save(); def.paint?.(g, level); g.restore();
    // dirt and contact shadow where walls meet the floor
    g.shadowColor = `rgba(${def.dirt || '28,24,20'},.62)`; g.shadowBlur = 0.75 * k; g.shadowOffsetX = 3000; g.fillStyle = '#000'; const off = 3000 / k;
    for (const b of level.boxes) if (!b.clip && b.y0 < 0.4 && b.m !== 'rail' && b.m !== 'hull') g.fillRect(b.x0 - off, b.z0, b.w, b.d); }
  const paintMap = new THREE.CanvasTexture(cv); paintMap.flipY = false; paintMap.premultiplyAlpha = true; paintMap.anisotropy = q.aniso; paintMap.wrapS = paintMap.wrapT = THREE.ClampToEdgeWrapping;
  const fl = light?.floor || { x: -1, z: -1, w: 2, d: 2, nx: 1, nz: 1, data: new Uint8Array([Math.sqrt((def.shade ?? 0.6) / GI_MAX) * 255, Math.sqrt((def.shade ?? 0.6) / GI_MAX) * 255, Math.sqrt((def.shade ?? 0.6) / GI_MAX) * 262, 255]) };
  const giMap = new THREE.DataTexture(fl.data, fl.nx, fl.nz); giMap.magFilter = giMap.minFilter = THREE.LinearFilter; giMap.needsUpdate = true;
  const uniforms = { giMap: { value: giMap }, paintMap: { value: paintMap }, giArea: { value: new THREE.Vector4(fl.x, fl.z, fl.w, fl.d) }, paintArea: { value: new THREE.Vector4(...area) } };
  (kit.floors || []).forEach((f, i) => {
    let g; if (f.shape) { g = new THREE.ShapeGeometry(f.shape, 24); // one outline or a list of them
      g.rotateX(Math.PI / 2); g.index.array.reverse?.(); const n = g.attributes.normal; for (let j = 0; j < n.count; j++) n.setXYZ(j, 0, 1, 0); }
    else { const [x0, z0, x1, z1] = f.rect; g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); }
    const p = g.attributes.position, uv = g.attributes.uv; for (let j = 0; j < p.count; j++) uv.setXY(j, p.getX(j) / f.tile, -p.getZ(j) / f.tile);
    const mesh = still(new THREE.Mesh(g)); mesh.position.y = i * 0.004; mesh.updateMatrix(); mesh.receiveShadow = true; swaps.push([mesh, full => { const set = mats(full), key = 'floor' + i; return set.made[key] ??= Object.assign(set.ground(f.surf, f.col || [1, 1, 1], uniforms), { polygonOffset: i > 0, polygonOffsetFactor: -i, polygonOffsetUnits: -i * 2 }); }]);
  });
  for (const w of kit.waters || []) still(water(w, time));
  const picks = pickups(root, level.pickups);

  const world = {
    root, level, sun, sunDir: dir, picks, env, kit: null, time,
    look: { background, backgroundIntensity: def.paintSky ? 1 : 2, env, envIntensity: def.envIntensity ?? 1, fog: new THREE.Fog(def.fog[0], def.fog[1], def.fog[2]), exposure: def.exposure ?? 1 },
    /** How bright the shade is around a spot on the ground, compared with open sky: 0 to about 1.2. */
    shadeAt(x, z) { const i = Math.max(0, Math.min(fl.nx - 1, Math.floor((x - fl.x) / fl.w * fl.nx))), j = Math.max(0, Math.min(fl.nz - 1, Math.floor((z - fl.z) / fl.d * fl.nz))), v = fl.data[(j * fl.nx + i) * 4 + 1] / 255; return v * v * GI_MAX / (def.open || 0.62); },
    update(t) { time.value = t; picks.update(t); this.live?.(t); },
    /** full: bumpy, reflective surfaces. Otherwise plain ones with the same colours and baked light. */
    ready: () => painter.finish(), // wait for this after building the map and after setFull
    setFull(full) { for (const [mesh, get] of swaps) mesh.material = get(full); },
    setShadow(size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.depthTexture?.dispose(); sun.shadow.map.dispose(); sun.shadow.map = null; } },
    dispose() { root.traverse(o => { o.geometry?.dispose(); }); for (const s of Object.values(sets)) for (const m of Object.values(s.made)) m.dispose(); for (const t of Object.values(painter.made)) t.dispose(); leaves?.dispose(); signs?.dispose(); paintMap.dispose(); giMap.dispose(); background.dispose(); env.dispose(); sun.shadow.map?.dispose(); painter.dispose(); },
  };
  world.live = def.live?.(world, kit) || null; world.setFull(q.full);
  return world;
}
