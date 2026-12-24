// Map geometry, collected into one buffer per material so a whole map is about a dozen draw calls.
// Nothing here touches the page or the GPU: tools/bake-light.js runs the same code in Node.
import * as THREE from 'three';

export const rgb = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const times = (c, k) => c.map(v => v * k);
export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(P.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), S.set(sx, sy, sz));
/** Repeatable random numbers, so every player (and the light baker) gets the same map. */
export const dice = s => { let seed = Math.abs(Math.round(s * 1000)) % 2147483646 + 1; const f = (a = 0, b = 1) => a + (seed = (seed * 48271) % 2147483647) / 2147483647 * (b - a); f.pick = l => l[Math.floor(f() * l.length)]; return f; };
const WHITE = [1, 1, 1];

/** Where to split a face: close to its edges, where light changes quickly, and then every `step` metres. */
function cuts(a, b, step, edge) {
  const L = b - a; if (!step || L <= Math.max(0.75, edge * 2.5)) return [a, b];
  const n = Math.max(1, Math.round((L - 2 * edge) / step)), out = [a];
  for (let i = edge ? 0 : 1; i <= (edge ? n : n - 1); i++) out.push(a + edge + (L - 2 * edge) * i / n);
  out.push(b); return out;
}

export class Bucket {
  /** lit: gets baked light. cast: throws a shadow. */
  constructor(kit, name, { lit = true, cast = lit } = {}) { Object.assign(this, { kit, name, lit, cast, p: [], n: [], u: [], c: [], i: [] }); }
  get count() { return this.p.length / 3; }
  /** One flat face from a corner along two edges, split into a grid. uv(s, t) gives texture coordinates from metres along each edge. */
  face(o, ax, ay, L, H, n, uv, col, { step = 1.5, edge = 0.3, low = col } = {}) {
    const xs = cuts(0, L, step, edge), ys = cuts(0, H, step, edge), s = this.count, w = xs.length;
    for (let j = 0; j < ys.length; j++) for (const x of xs) {
      const y = ys[j], t = uv(x, y), c = j ? col : low; this.p.push(o[0] + ax[0] * x + ay[0] * y, o[1] + ax[1] * x + ay[1] * y, o[2] + ax[2] * x + ay[2] * y);
      this.n.push(n[0], n[1], n[2]); this.u.push(t[0], t[1]); this.c.push(c[0], c[1], c[2]);
    }
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < w - 1; i++) { const k = s + j * w + i; this.i.push(k, k + 1, k + w + 1, k, k + w + 1, k + w); }
  }
  /** tile: metres per texture repeat, 0 stretches one tile over each face. o.skip: faces to leave out, any of x X y Y z Z. */
  box(x0, y0, z0, x1, y1, z1, tile = 0, col = WHITE, o = {}) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, skip = o.skip || '', f = !this.lit ? { step: 0, edge: 0 } : o.fine === false ? { step: 3, edge: 0 } : {}; // only baked light needs points inside a face
    const uv = (a, b, W, H) => (tile ? (x, y) => [(a + x) / tile, (b + y) / tile] : (x, y) => [x / W, y / H]);
    const side = { ...f, low: y0 < 0.02 && o.grime !== false && this.lit ? times(col, 0.74) : col }; // dirt gathers at the foot of walls
    if (!skip.includes('Z')) this.face([x0, y0, z1], [1, 0, 0], [0, 1, 0], w, h, [0, 0, 1], uv(x0, y0, w, h), col, side);
    if (!skip.includes('z')) this.face([x1, y0, z0], [-1, 0, 0], [0, 1, 0], w, h, [0, 0, -1], uv(-x1, y0, w, h), col, side);
    if (!skip.includes('X')) this.face([x1, y0, z1], [0, 0, -1], [0, 1, 0], d, h, [1, 0, 0], uv(-z1, y0, d, h), col, side);
    if (!skip.includes('x')) this.face([x0, y0, z0], [0, 0, 1], [0, 1, 0], d, h, [-1, 0, 0], uv(z0, y0, d, h), col, side);
    if (!skip.includes('Y')) this.face([x0, y1, z1], [1, 0, 0], [0, 0, -1], w, d, [0, 1, 0], uv(x0, -z1, w, d), o.top || col, f);
    if (y0 > 0.02 && !skip.includes('y')) this.face([x0, y0, z0], [1, 0, 0], [0, 0, 1], w, d, [0, -1, 0], uv(x0, z0, w, d), col, f);
    if (o.cast ?? this.cast) this.kit.castBox(x0, y0, z0, x1, y1, z1);
  }
  /** Any three.js geometry. o.tile projects the texture from the sides in metres; o.uv scales the shape's own coordinates. o.tint(x, y, z) picks a colour per point. */
  geo(g, m = null, col = WHITE, o = {}) {
    if (m) g = g.clone().applyMatrix4(m);
    const s = this.count, { position: p, normal: n, uv: u } = g.attributes, flip = m && m.determinant() < 0;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = n.getX(k), b = n.getY(k), c = n.getZ(k); this.p.push(x, y, z); this.n.push(a, b, c);
      if (o.tile) { const A = Math.abs(a), B = Math.abs(b), C = Math.abs(c), k = 1 / o.tile; if (B >= A && B >= C) this.u.push(x * k, -z * k); else if (A > C) this.u.push((a > 0 ? -z : z) * k, y * k); else this.u.push((c > 0 ? x : -x) * k, y * k); }
      else this.u.push((u ? u.getX(k) : 0) * (o.uv?.[0] ?? 1), (u ? u.getY(k) : 0) * (o.uv?.[1] ?? 1));
      const t = o.shade ? o.shade(x, y, z) : 1, k3 = o.tint ? o.tint(x, y, z) : col; this.c.push(k3[0] * t, k3[1] * t, k3[2] * t);
    }
    const ix = g.index?.array, m3 = ix ? ix.length : p.count, at = k => (ix ? ix[k] : k), q1 = flip ? 2 : 1, q2 = flip ? 1 : 2;
    for (let k = 0; k < m3; k += 3) this.i.push(s + at(k), s + at(k + q1), s + at(k + q2));
    if (o.cast ?? this.cast) this.kit.castGeo(p, ix);
  }
  cyl(x, y, z, r, h, col, o = {}) { this.geo(new THREE.CylinderGeometry(o.top ?? r, r, h, o.seg || 16, 1, !!o.open), mat4(x, y + h / 2, z, o.rx, o.ry, o.rz), col, { uv: o.tile ? [Math.max(1, Math.round(r * 6.283 / o.tile)), h / o.tile] : undefined, ...o, tile: 0 }); }
  ball(x, y, z, r, col, o = {}) { this.geo(new THREE.SphereGeometry(1, o.seg || 14, o.rows || 9, 0, Math.PI * 2, 0, o.to || Math.PI), mat4(x, y, z, o.rx, o.ry, o.rz, r, o.ry1 ?? r, o.rz1 ?? r), col, o); }
  /** Outline points [r, y] turned around the vertical axis: domes, pots, finials. */
  lathe(pts, x, y, z, col, o = {}) { this.geo(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), o.seg || 20), mat4(x, y, z, 0, o.ry || 0, 0, o.s || 1), col, o); }
  /** A flat outline (x, y) given thickness t along z, then placed by matrix m. */
  slab(shape, t, m, col, o = {}) { const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: !!o.bevel, bevelSize: o.bevel, bevelThickness: o.bevel, bevelSegments: 1, curveSegments: o.seg || 10 }); g.translate(0, 0, -t / 2); this.geo(g, m, col, { tile: 1, ...o }); }
  /** A four-cornered patch, for leaves, signs and paint. */
  quad(a, b, c, d, n, uv, col, col2 = col, sway, cast) { const s = this.count; if (cast) this.kit.castQuad(a, b, c, d); if (sway) for (let k = 0; k < 4; k++) (this.w ??= [])[s + k] = sway[k]; this.p.push(...a, ...b, ...c, ...d); for (let k = 0; k < 4; k++) this.n.push(...n); this.u.push(...uv); this.c.push(...col, ...col, ...col2, ...col2); this.i.push(s, s + 1, s + 2, s, s + 2, s + 3); }
  build(gi) {
    const g = new THREE.BufferGeometry(), n = this.count, small = (a, k, T, m) => { const out = new T(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) out[i * 4 + j] = Math.round(Math.max(-m, Math.min(m, a[i * k + j] * m))); return new THREE.BufferAttribute(out, 4, true); };
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', small(this.n, 3, Int8Array, 127)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    // brightness above 1 only matters for glowing things
    g.setAttribute('color', this.lit ? small(this.c.map(Math.sqrt), 3, Uint8Array, 255) : new THREE.Float32BufferAttribute(this.c, 3));
    if (this.w) this.w.forEach((v, i) => { g.attributes.color.array[i * 4 + 3] = v * 255; }); // how much the wind moves it
    if (gi) g.setAttribute('gi', new THREE.BufferAttribute(gi, 4, true));
    g.setIndex(this.i); return g;
  }
}

/** What a map's draw() gets: buckets by material name, plus shadow shapes and extra shade for the light baker. */
export class Kit {
  constructor(level) { this.level = level; this.near = {}; this.far = {}; this.cp = []; this.ci = []; this.shade = []; this.glows = []; }
  /** Parts of the arena. */
  b(name, o) { return this.near[name] ??= new Bucket(this, name, o); }
  /** Scenery players can only look at: no baked light, no shadows. */
  f(name, o) { return this.far[name] ??= new Bucket(this, name, { ...o, lit: false, cast: false }); }
  // Casters also fill the depth buffer, so they must never stick out of what is drawn.
  castBox(x0, y0, z0, x1, y1, z1) {
    const s = this.cp.length / 3; for (let k = 0; k < 8; k++) this.cp.push(k & 1 ? x1 : x0, k & 2 ? y1 : y0, k & 4 ? z1 : z0);
    for (const f of [0, 2, 3, 0, 3, 1, 5, 7, 6, 5, 6, 4, 4, 6, 2, 4, 2, 0, 1, 3, 7, 1, 7, 5, 2, 6, 7, 2, 7, 3, 4, 0, 1, 4, 1, 5]) this.ci.push(s + f);
  }
  castGeo(p, ix) { const s = this.cp.length / 3; for (let k = 0; k < p.count; k++) this.cp.push(p.getX(k), p.getY(k), p.getZ(k)); for (let k = 0, n = ix ? ix.length : p.count; k < n; k++) this.ci.push(s + (ix ? ix[k] : k)); }
  castQuad(a, b, c, d) { const s = this.cp.length / 3; this.cp.push(...a, ...b, ...c, ...d); this.ci.push(s, s + 1, s + 2, s, s + 2, s + 3); }
  /** Something that blocks light but not players, such as an awning or a tree crown. */
  shadeBox(x0, y0, z0, x1, y1, z1, col = [0.5, 0.5, 0.45]) { this.shade.push({ x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2, w: x1 - x0, h: y1 - y0, d: z1 - z0, m: 'shade', albedo: col }); }
}
