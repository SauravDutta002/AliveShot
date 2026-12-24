// Building parts shared by several maps: arches, windows, doors, awnings, umbrellas, boats, bunting and birds.
import * as THREE from 'three';
import { mat4, times, dice } from './geo.js';

const O = { cast: false, fine: false, grime: false }, BACK = { Z: 'z', z: 'Z', X: 'x', x: 'X' }, DARK = [0.03, 0.05, 0.07];
/** Draws on the side of a wall that faces X, x, Z or z: put(bucket, u0, v0, d0, u1, v1, d1, colour), u along it, v up, d out of it. */
export const onWall = (face, at) => (b, u0, v0, d0, u1, v1, d1, col, o = O) => {
  const s = face === 'Z' || face === 'X' ? 1 : -1, a = at + d0 * s, c = at + d1 * s, lo = Math.min(a, c), hi = Math.max(a, c), q = d0 <= 0.001 ? { ...o, skip: (o.skip || '') + BACK[face] } : o;
  face === 'Z' || face === 'z' ? b.box(u0, v0, lo, u1, v1, hi, 1, col, q) : b.box(lo, v0, u0, hi, v1, u1, 1, col, q);
};
const CURVE = { round: u => Math.sqrt(1 - u * u), point: u => Math.pow(1 - Math.pow(Math.abs(u), 1.7), 0.62), cusp: u => Math.pow(1 - Math.pow(Math.abs(u), 1.6), 0.7) * (0.93 + 0.07 * Math.abs(Math.cos(u * Math.PI * 3.5))) };
/** Fills the top corners of a square opening so that it ends in an arch. axis: direction of the wall, at: its middle, mid and w: the opening. */
export function archTop(b, axis, at, mid, w, top, rise, t, col, { kind = 'round', tile = 4, seg = 14 } = {}) {
  const s = new THREE.Shape(), r = w / 2 + 0.01, y0 = top - rise, f = CURVE[kind]; s.moveTo(-r, y0); s.lineTo(-r, top); s.lineTo(r, top); s.lineTo(r, y0);
  for (let i = seg - 1; i > 0; i--) { const u = i / seg * 2 - 1; s.lineTo(u * r, y0 + rise * 0.97 * f(u)); }
  b.slab(s, t, axis === 'x' ? mat4(mid, 0, at) : mat4(at, 0, mid, 0, Math.PI / 2, 0), col, { tile });
}
/** A flat arched panel on a wall, for niches, blind windows and doors. */
export function archPanel(b, face, at, u, v0, w, h, d, col, { kind = 'round', seg = 12, rise = w / 2 } = {}) {
  const s = new THREE.Shape(), r = w / 2, f = CURVE[kind]; s.moveTo(-r, 0); s.lineTo(r, 0); for (let i = seg; i >= 0; i--) { const k = i / seg * 2 - 1; s.lineTo(k * r, h - rise + rise * f(k)); }
  const o = d / 2 * (face === 'Z' || face === 'X' ? 1 : -1); b.slab(s, d, face === 'Z' || face === 'z' ? mat4(u, v0, at + o) : mat4(at + o, v0, u, 0, Math.PI / 2, 0), col, { cast: false });
}
/** Window with a frame, a sill and open shutters. u, v: its middle. */
export function pane(kit, face, at, u, v, w, h, col, { shut = true, frame = [0.86, 0.86, 0.84], bars = true } = {}) {
  const put = onWall(face, at), G = kit.b('gloss'), P = kit.b('paint'), x = w / 2, y = h / 2;
  put(G, u - x, v - y, 0, u + x, v + y, 0.02, DARK); put(P, u - x - 0.12, v - y - 0.1, 0, u + x + 0.12, v - y, 0.14, frame);
  for (const s of [-1, 1]) { put(P, u + s * x - 0.045, v - y, 0, u + s * x + 0.045, v + y, 0.06, col); if (shut) { const c = u + s * w; put(P, c - x * 0.96, v - y, 0, c + x * 0.92, v + y, 0.05, col); for (let k = 0; k < 4; k++) put(P, c - x * 0.76, v - y + h * (0.08 + k * 0.235), 0.05, c + x * 0.72, v - y + h * (0.2 + k * 0.235), 0.058, times(col, 0.72), { ...O, skip: 'xXzZ'.replace(face, '') }); } }
  put(P, u - x, v + y - 0.05, 0, u + x, v + y + 0.05, 0.07, col); if (bars) { put(P, u - 0.022, v - y, 0, u + 0.022, v + y, 0.045, col); put(P, u - x, v + 0.08, 0, u + x, v + 0.12, 0.045, col); }
}
/** Planked door with a frame, a step and a handle. */
export function door(kit, face, at, u, w, h, col, { frame = [0.86, 0.86, 0.84] } = {}) {
  const put = onWall(face, at), P = kit.b('paint'), x = w / 2; put(P, u - x, 0.02, 0, u + x, h, 0.04, col);
  for (let k = 1; k < 5; k++) put(P, u - x + w * k / 5 - 0.012, 0.06, 0.04, u - x + w * k / 5 + 0.012, h - 0.06, 0.046, times(col, 0.55)); for (const y of [0.35, h - 0.4]) put(P, u - x + 0.05, y, 0.04, u + x - 0.05, y + 0.1, 0.055, times(col, 0.8));
  for (const s of [-1, 1]) put(P, u + s * (x + 0.06) - 0.06, 0, 0, u + s * (x + 0.06) + 0.06, h + 0.12, 0.09, frame); put(P, u - x - 0.16, h, 0, u + x + 0.16, h + 0.14, 0.11, frame); put(kit.b('gloss'), u + x - 0.16, 1, 0.04, u + x - 0.1, 1.16, 0.09, [0.75, 0.6, 0.25]);
}
/** A patch of cloth seen from both sides. */
export function sheet(b, p, n, col, uv = [0, 0, 1, 0, 1, 1, 0, 1], cast = false) { b.quad(...p, n, uv, col, col, undefined, cast); b.quad(p[3], p[2], p[1], p[0], n.map(v => -v), [uv[6], uv[7], uv[4], uv[5], uv[2], uv[3], uv[0], uv[1]], times(col, 0.92)); }
/** Striped awning sloping out from a wall. */
export function awning(kit, face, at, u0, u1, y, out, drop, c1, c2, { val = 0.24, step = 0.42 } = {}) {
  const b = kit.b('cloth', { cast: false }), n = Math.max(2, Math.round((u1 - u0) / step)), s = face === 'Z' || face === 'X' ? 1 : -1, z = face === 'Z' || face === 'z', at3 = (u, v, d) => (z ? [u, v, at + d * s] : [at + d * s, v, u]), flip = z === (s > 0), L = Math.hypot(out, drop), N = z ? [0, out / L, drop / L * s] : [drop / L * s, out / L, 0], F = z ? [0, 0, s] : [s, 0, 0];
  for (let i = 0; i < n; i++) {
    const a = u0 + (u1 - u0) * i / n, c = u0 + (u1 - u0) * (i + 1) / n, col = i % 2 ? c2 : c1, q = (p, nn, uv) => sheet(b, flip ? p : [p[1], p[0], p[3], p[2]], nn, col, uv);
    q([at3(a, y - drop, out), at3(c, y - drop, out), at3(c, y, 0), at3(a, y, 0)], N, [0, 0, 0.2, 0, 0.2, L / 2, 0, L / 2]);
    const m = (a + c) / 2; q([at3(a, y - drop - val * 0.72, out + 0.01), at3(m, y - drop - val, out + 0.01), at3(m, y - drop, out), at3(a, y - drop, out)], F); q([at3(m, y - drop - val, out + 0.01), at3(c, y - drop - val * 0.72, out + 0.01), at3(c, y - drop, out), at3(m, y - drop, out)], F);
  }
  const lo = at3(u0, y - drop, 0), hi = at3(u1, y - drop * 0.5, out), k = [0, 1, 2].map(i => Math.min(lo[i], hi[i])), m = [0, 1, 2].map(i => Math.max(lo[i], hi[i])); kit.shadeBox(...k, ...m, c1.map((v, i) => (v + c2[i]) / 2));
  { const a = at3(u0, y - drop, out), c = at3(u1, y - drop, out), d = at3(u1, y, 0), e = at3(u0, y, 0), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...c, ...d, ...e], 3)); kit.castGeo(g.attributes.position, [0, 1, 2, 0, 2, 3]); }
}
/** Parasol: eight panels of cloth, a pole and a foot. */
export function umbrella(kit, x, z, r, h, c1, c2, { y = 0, foot = true } = {}) {
  const b = kit.b('cloth', { cast: false }), P = kit.b('paint'), n = 12, top = [x, y + h, z], e = y + h - r * 0.42, at = (i, k = 1, d = 0) => [x + Math.cos(i / n * 6.2832) * r * k, e + d, z + Math.sin(i / n * 6.2832) * r * k];
  for (let i = 0; i < n; i++) { const a = at(i), c = at(i + 1), m = (i + 0.5) / n * 6.2832, N = [Math.cos(m) * 0.42, 0.9, Math.sin(m) * 0.42], col = Math.floor(i / 2) % 2 ? c2 : c1; sheet(b, [c, a, top, top], N, col); const a2 = at(i, 1.01, -0.16), c2_ = at(i + 1, 1.01, -0.16); sheet(b, [c2_, a2, a, c], [Math.cos(m), 0, Math.sin(m)], times(col, 0.95)); }
  P.cyl(x, y, z, 0.035, h + 0.1, [0.85, 0.83, 0.78], { seg: 8 }); if (foot) P.cyl(x, y, z, 0.26, 0.1, [0.5, 0.5, 0.5], { seg: 12 });
  const g = new THREE.ConeGeometry(r, r * 0.42, n, 1, true); g.translate(x, y + h - r * 0.21, z); kit.castGeo(g.attributes.position, g.index.array); kit.shadeBox(x - r * 0.8, y + h - r * 0.4, z - r * 0.8, x + r * 0.8, y + h - r * 0.2, z + r * 0.8, times(c1, 0.8));
}
/** Open wooden boat. Length L runs along x before turning by ry. */
export function boat(kit, x, y, z, L, W, H, ry, col, trim, { far = false, stand = true } = {}) {
  const b = far ? kit.f('paint') : kit.b('gloss'), w = far ? b : kit.b('wood'), nx = 12, ny = 8, m = mat4(x, y, z, 0, ry, 0);
  const skin = (k, lift, out) => {
    const p = [], ix = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const t = i / nx * 2 - 1, v = j / ny * 2 - 1, half = W / 2 * Math.pow(1 - Math.pow(Math.abs(t), 2.6), 0.75) * k, top = H * (0.74 + 0.26 * t * t); p.push(t * L / 2 * (k * 0.3 + 0.7), lift + H * 0.16 * t * t + (top - lift - H * 0.16 * t * t) * Math.pow(Math.abs(v), 2.3), half * Math.sign(v) * Math.pow(Math.abs(v), 0.62)); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j, c = a + 1, d = a + ny + 1, e = d + 1; out ? ix.push(a, d, c, c, d, e) : ix.push(a, c, d, c, e, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  };
  b.geo(skin(1, 0.02, true), m, col, { tint: (a, q) => (q - y > H * 0.6 ? trim : q - y < H * 0.26 ? [0.5, 0.09, 0.05] : col), cast: true }); b.geo(skin(0.93, 0.08, false), m, [0.72, 0.62, 0.45], { cast: false });
  for (const t of [-0.4, 0.05, 0.48]) w.geo(new THREE.BoxGeometry(0.26, 0.05, W * 0.86 * Math.pow(1 - Math.pow(Math.abs(t), 2.6), 0.75)), mat4(0, H * 0.52, 0).setPosition(t * L / 2, H * 0.52, 0).premultiply(m), [0.95, 0.85, 0.7], { tile: 1, cast: false });
  if (stand && !far) for (const t of [-0.45, 0.45]) w.geo(new THREE.BoxGeometry(0.16, 0.2, W * 0.8), mat4(t * L / 2, 0.02, 0).premultiply(m), [0.6, 0.45, 0.3], { tile: 1, cast: false });
}
/** String of small flags between two points. */
export function bunting(kit, a, c, sag, cols, { size = 0.34, gap = 0.5, far = false } = {}) {
  const b = far ? kit.f('paint') : kit.b('cloth', { cast: false }), L = Math.hypot(c[0] - a[0], c[2] - a[2]), n = Math.max(3, Math.round(L / gap)), dx = (c[0] - a[0]) / L, dz = (c[2] - a[2]) / L, at = t => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (c[2] - a[2]) * t], N = [-dz, 0.1, dx];
  for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 0.72) / n), m = at((i + 0.36) / n); m[1] -= size; sheet(b, [m, m, q, p], N, cols[i % cols.length]); const r = at((i + 1) / n), u = [p[0], p[1] + 0.02, p[2]], v = [r[0], r[1] + 0.02, r[2]]; sheet(b, [p, r, v, u], N, [0.8, 0.8, 0.78]); }
}
/** Birds circling high above. Returns what to run every frame. */
export function birds(root, n, [cx, cy, cz], radius, col = 0xffffff, size = 1) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.35, 0, 0, 0.45, 1.15, 0.45, 0.12, 0, 0, -0.35, -1.15, 0.45, 0.12, 0, 0, 0.45], 3));
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), r = dice(41), list = Array.from({ length: n }, () => ({ a: r(0, 6.28), k: r(0.6, 1.25), h: r(-4, 6), v: r(0.05, 0.11) * (r() > 0.5 ? 1 : -1), f: r(5, 8) }));
  m.frustumCulled = false; root.add(m); return t => { list.forEach((b, i) => { const a = b.a + t * b.v, R = radius * b.k; m.setMatrixAt(i, M.compose(p.set(cx + Math.cos(a) * R, cy + b.h + Math.sin(t * 0.3 + i) * 1.5, cz + Math.sin(a) * R), q.setFromEuler(e.set(0, -a + (b.v > 0 ? Math.PI : 0), (b.v > 0 ? -1 : 1) * 0.3)), s.set(size, size * Math.sin(t * b.f + i) * (Math.sin(t * 0.7 + i * 2) > 0 ? 1 : 0.25), size))); }); m.instanceMatrix.needsUpdate = true; };
}
/** Rolling land as a grid of points: height(x, z) and colour(x, y, z, slope). Scenery only. */
export function land(kit, surf, [x0, z0, x1, z1], nx, nz, height, colour, tile = 8) {
  const p = [], ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz; p.push(x, height(x, z), z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if ([a, b, c, d].every(k => p[k * 3 + 1] < -7)) continue; ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); kit.f(surf).geo(g, null, [1, 1, 1], { tile, tint: colour });
}
/** Onion dome with a gold finial, standing on y. */
export function onion(b, g, x, y, z, r, col, { seg = 22, gold = [0.85, 0.55, 0.12], cast } = {}) {
  b.lathe([[0.8, 0], [0.95, 0.12], [1.02, 0.32], [0.98, 0.55], [0.84, 0.8], [0.6, 1.05], [0.32, 1.26], [0.12, 1.42], [0, 1.52]].map(p => p.map(v => v * r)), x, y, z, col, { seg, cast });
  g.lathe([[0.1, 0], [0.13, 0.06], [0.05, 0.12], [0.1, 0.2], [0.05, 0.28], [0.03, 0.4], [0, 0.6]].map(p => p.map(v => v * r)), x, y + r * 1.44, z, gold, { seg: 8, cast: false });
}
/** Little domed pavilion on slim columns. */
export function chhatri(b, g, x, y, z, r, h, col, { posts = 6, dome = col, cast } = {}) {
  b.cyl(x, y, z, r * 1.08, 0.12, col, { seg: posts * 3, cast }); for (let i = 0; i < posts; i++) { const a = (i + 0.5) / posts * 6.2832; b.cyl(x + Math.cos(a) * r * 0.86, y + 0.12, z + Math.sin(a) * r * 0.86, r * 0.085, h, col, { seg: 6, cast }); }
  b.lathe([[0, 0], [r * 1.42, 0], [r * 1.42, 0.05], [r * 0.98, r * 0.2], [r * 0.9, r * 0.34], [0, r * 0.34]], x, y + 0.12 + h, z, col, { seg: posts * 3, cast }); onion(b, g, x, y + 0.1 + h + r * 0.34, z, r * 0.82, dome, { seg: 16, cast });
}
/** Row of pointed battlements along a wall top. */
export function merlons(b, axis, at, a0, a1, y, t, col, { w = 0.86, h = 0.8, gap = 0.2, tile = 4 } = {}) {
  const n = Math.max(1, Math.round((a1 - a0 + gap) / (w + gap))), p = (a1 - a0 + gap) / n, ww = p - gap, X = axis === 'x', at3 = (u, v, d) => (X ? [u, y + v, at + d] : [at + d, y + v, u]), N = (u, v, d) => (X ? [u, v, d] : [d, v, u]);
  const put = (l, nn, col2 = col) => { let [a, c, d, e] = l; if (!X) [a, c, d, e] = [c, a, e, d]; const uv = q => [(X ? q[0] : q[2]) / tile + (nn[1] ? q[X ? 2 : 0] / tile : 0), q[1] / tile]; b.quad(a, c, d, e, nn, [...uv(a), ...uv(c), ...uv(d), ...uv(e)], col2, col2, undefined, b.cast); };
  for (let i = 0; i < n; i++) {
    const u0 = a0 + i * p, u1 = u0 + ww, m = (u0 + u1) / 2, s = h * 0.55, o = t / 2;
    for (const k of [1, -1]) { const q = l => (k > 0 ? l : [l[1], l[0], l[3], l[2]]); put(q([at3(u0, 0, o * k), at3(u1, 0, o * k), at3(u1, s, o * k), at3(u0, s, o * k)]), N(0, 0, k)); put(q([at3(u0, s, o * k), at3(u1, s, o * k), at3(m, h, o * k), at3(m, h, o * k)]), N(0, 0, k)); }
    put([at3(u1, 0, o), at3(u1, 0, -o), at3(u1, s, -o), at3(u1, s, o)], N(1, 0, 0)); put([at3(u0, 0, -o), at3(u0, 0, o), at3(u0, s, o), at3(u0, s, -o)], N(-1, 0, 0)); put([at3(u1, s, o), at3(u1, s, -o), at3(m, h, -o), at3(m, h, o)], N(0.6, 0.8, 0)); put([at3(m, h, o), at3(m, h, -o), at3(u0, s, -o), at3(u0, s, o)], N(-0.6, 0.8, 0));
  }
}
/** Stacked sacks filling the box b. */
export function sacks(kit, b, seed = 0, rows = 5) {
  const L = b.axis === 'x', len = L ? b.w : b.d, wide = (L ? b.d : b.w) / 2, S = kit.b('burlap'), n = Math.round(len / 0.58), rh = b.h / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < n; k++) { const w = len / n, u = -len / 2 + w * (k + 0.5) + (r % 2 ? w * 0.17 * (k < n / 2 ? 1 : -1) : 0), j = Math.sin(k * 7 + r * 3 + seed) * 0.07, s = 0.84 + ((k * 5 + r * 3 + seed) % 7) * 0.035; S.geo(new THREE.SphereGeometry(1, 8, 6), L ? mat4(b.x + u, rh * (r + 0.52), b.z, 0, j, 0, w * 0.56, rh * 0.61, wide) : mat4(b.x, rh * (r + 0.52), b.z + u, 0, j, 0, wide, rh * 0.61, w * 0.56), [s, s, s], { uv: [2, 1.4], cast: false }); }
  kit.castBox(b.x0, 0, b.z0, b.x1, b.y1 - 0.04, b.z1);
}
/** Spoked cart wheel standing in the x-y plane. */
export function wheel(b, x, y, z, r, col, n = 10) { b.geo(new THREE.TorusGeometry(r * 0.94, r * 0.07, 5, 22), mat4(x, y, z), col, { cast: true }); b.geo(new THREE.CylinderGeometry(r * 0.16, r * 0.16, 0.16, 10), mat4(x, y, z, Math.PI / 2), col); for (let i = 0; i < n / 2; i++) b.geo(new THREE.BoxGeometry(r * 1.86, r * 0.07, 0.045), mat4(x, y, z, 0, 0, i / n * 6.2832), col, { cast: false }); }
