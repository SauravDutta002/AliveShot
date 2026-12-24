// Trees, palms, hedges and flowers, built from cards that share one painted leaf sheet.
import * as THREE from 'three';
import { mat4, dice, times } from './geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Sheet cells as [x, y, w, h] in 1024ths, from the top left. */
export const CELL = { broad: [0, 0, 256, 256], blossom: [256, 0, 256, 256], magenta: [512, 0, 256, 256], olive: [768, 0, 256, 256], grass: [0, 256, 256, 256], vine: [256, 256, 256, 256], flowers: [512, 256, 256, 256], hedge: [768, 256, 256, 256], frond: [0, 512, 1024, 256], marigold: [0, 768, 256, 256], petal: [256, 768, 256, 256] };
const uvOf = n => { const [x, y, w, h] = CELL[n], a = (x + 2) / 1024, b = (x + w - 2) / 1024, t = 1 - (y + 2) / 1024, l = 1 - (y + h - 2) / 1024; return [a, l, b, l, b, t, a, t]; };

/** One card facing dir, lit as part of a round crown. */
export function card(b, c, dir, size, spin, cell, col, n, sway) {
  const up = Math.abs(dir.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0), r = V(0, 0, 0).crossVectors(up, dir).normalize(), u = V(0, 0, 0).crossVectors(dir, r), k = Math.cos(spin) * size / 2, s = Math.sin(spin) * size / 2;
  const at = (i, j) => [c.x + r.x * (i * k - j * s) + u.x * (i * s + j * k), c.y + r.y * (i * k - j * s) + u.y * (i * s + j * k), c.z + r.z * (i * k - j * s) + u.z * (i * s + j * k)];
  b.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), [n.x, n.y, n.z], uvOf(cell), col, times(col, 1.06), sway === undefined ? sway : [sway, sway, sway, sway]);
}
/** A leafy mass filling an ellipsoid. */
export function crown(kit, x, y, z, rx, ry, { n = 60, size = 0.8, cell = 'broad', col = [1, 1, 1], seed = 5, rz = rx, sway = 1, shade = [0.18, 0.28, 0.1], far = false } = {}) {
  const b = far ? kit.f('leaf') : kit.b('leaf'), rnd = dice(seed * 7919 + 13), c = V(0, 0, 0);
  for (let i = 0; i < n; i++) {
    const t = i / n, h = 1 - 2 * t, a = i * 2.39996 + rnd(-0.3, 0.3), s = Math.sqrt(1 - h * h), k = rnd(0.62, 1), d = V(Math.cos(a) * s, h, Math.sin(a) * s);
    c.set(x + d.x * rx * k, y + d.y * ry * k, z + d.z * rz * k); const face = d.clone().add(V(rnd(-0.6, 0.6), rnd(-0.5, 0.6), rnd(-0.6, 0.6))).normalize(), nn = d.clone().add(V(0, 0.35, 0)).normalize();
    card(b, c, face, size * rnd(0.8, 1.2), rnd(0, 6.28), cell, times(col, rnd(0.8, 1.05) * (0.8 + 0.2 * k)), nn, far ? undefined : sway * (0.5 + 0.5 * k));
  }
  if (shade && !far) kit.shadeBox(x - rx * 0.72, y - ry * 0.7, z - rz * 0.72, x + rx * 0.72, y + ry * 0.7, z + rz * 0.72, shade);
}
/** Curved trunk from the ground to a point; returns where it ends. */
function trunk(b, x, y, z, h, r0, r1, bend, col, seg = 7, rows = 6) {
  const pts = Array.from({ length: rows + 1 }, (_, i) => { const t = i / rows; return V(x + bend[0] * t * t, y + h * t, z + bend[1] * t * t); }), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), rows, 1, seg), p = g.attributes.position;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= seg; j++) { const k = i * (seg + 1) + j, r = r0 + (r1 - r0) * Math.pow(i / rows, 0.7), c = pts[i]; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); }
  b.geo(g, null, col, { uv: [1, h] }); return pts[rows];
}
export function tree(kit, x, y, z, { h = 2.6, r = 1.5, cell = 'broad', col, seed = 1, bark = [0.42, 0.31, 0.22], n = 80, size = 0.85, flat = 0.72, thick = 1, shade } = {}) {
  const rnd = dice(seed * 991 + 7), b = kit.b('paint'), top = trunk(b, x, y, z, h, 0.13 * thick, 0.06 * thick, [rnd(-0.35, 0.35), rnd(-0.35, 0.35)], bark);
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + rnd(0, 1); trunk(b, x + (top.x - x) * 0.35, y + h * 0.6, z + (top.z - z) * 0.35, h * 0.45, 0.06 * thick, 0.025 * thick, [Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55], bark, 5, 4); }
  crown(kit, top.x, top.y + r * 0.35, top.z, r, r * flat, { n, size, cell, col, seed, shade }); return top;
}
/** Date or coconut palm: ringed trunk and arching fronds. */
export function palm(kit, x, z, { y = 0, h = 6, seed = 1, n = 15, len = 2.7, col = [1, 1, 1], bark = [0.50, 0.38, 0.26], far = false, lean = 0.9 } = {}) {
  const rnd = dice(seed * 613 + 3), b = far ? kit.f('paint') : kit.b('paint'), l = far ? kit.f('leaf') : kit.b('leaf'), a0 = rnd(0, 6.28), top = trunk(b, x, y, z, h, 0.2, 0.12, [Math.cos(a0) * lean, Math.sin(a0) * lean], bark, 7, far ? 4 : 8), [u0, v0, u1, , , v1] = uvOf('frond');
  if (!far) for (let i = 1; i < h / 0.34; i++) { const t = i * 0.34 / h; b.geo(new THREE.CylinderGeometry(0.155 + 0.07 * (1 - t), 0.13 + 0.065 * (1 - t), 0.09, 7, 1, true), mat4(x + Math.cos(a0) * lean * t * t, y + h * t, z + Math.sin(a0) * lean * t * t, 0, i, 0), times(bark, 0.82), { cast: false }); }
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + rnd(-0.2, 0.2), rise = rnd(0.1, 1) * (1.15 - i / n * 1.25), L = len * rnd(0.85, 1.1), dx = Math.cos(a), dz = Math.sin(a), m = far ? 3 : 5, at = t => [top.x + dx * L * t * (1 - 0.12 * t), top.y + rise * L * t * 0.62 - L * 0.62 * t * t, top.z + dz * L * t * (1 - 0.12 * t)], w = 0.62, k = rnd(0.85, 1.08);
    for (let j = 0; j < m; j++) {
      const t0 = j / m, t1 = (j + 1) / m, p = at(t0), q = at(t1), fold = 0.16, sx = -dz * w / 2, sz = dx * w / 2;
      for (const s of [1, -1]) l.quad([p[0], p[1], p[2]], [q[0], q[1], q[2]], [q[0] + sx * s, q[1] - fold * w, q[2] + sz * s], [p[0] + sx * s, p[1] - fold * w, p[2] + sz * s], [dx * 0.2 - dz * s * 0.2, 0.92, dz * 0.2 + dx * s * 0.2], [u0 + (u1 - u0) * t0, (v0 + v1) / 2, u0 + (u1 - u0) * t1, (v0 + v1) / 2, u0 + (u1 - u0) * t1, s > 0 ? v1 : v0, u0 + (u1 - u0) * t0, s > 0 ? v1 : v0], times(col, k), times(col, k * 0.94), far ? undefined : [t0, t1, t1, t0]);
    }
  }
  if (!far) { for (let i = 0; i < 5; i++) b.ball(top.x + Math.cos(i * 1.26) * 0.18, top.y - 0.14, top.z + Math.sin(i * 1.26) * 0.18, 0.11, [0.42, 0.26, 0.1], { seg: 6, rows: 5 }); kit.shadeBox(top.x - 1.3, top.y - 0.5, top.z - 1.3, top.x + 1.3, top.y + 0.1, top.z + 1.3, [0.18, 0.26, 0.1]); }
}
/** Rows of upright cards: hedges, grass and flower beds. Fills the top of a box. */
export function bed(kit, x0, z0, x1, z1, y, { cell = 'flowers', h = 0.45, gap = 0.32, col = [1, 1, 1], seed = 1, sway = 0.7 } = {}) {
  const b = kit.b('leaf'), rnd = dice(seed * 433 + 11), uv = uvOf(cell), nx = Math.max(1, Math.round((x1 - x0) / gap)), nz = Math.max(1, Math.round((z1 - z0) / gap));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = x0 + (i + 0.5 + rnd(-0.3, 0.3)) * (x1 - x0) / nx, z = z0 + (j + 0.5 + rnd(-0.3, 0.3)) * (z1 - z0) / nz, a = rnd(0, 3.14), s = h * rnd(0.8, 1.25), c = times(col, rnd(0.85, 1.08));
    for (const t of [a, a + 1.57]) { const dx = Math.cos(t) * s * 0.55, dz = Math.sin(t) * s * 0.55; b.quad([x - dx, y - 0.04, z - dz], [x + dx, y - 0.04, z + dz], [x + dx, y + s, z + dz], [x - dx, y + s, z - dz], [0, 1, 0], uv, times(c, 0.72), c, [0, 0, sway, sway]); }
  }
}
/** Leaves hanging down a wall from a, along direction d, for len metres. n is the way the wall faces. */
export function drape(kit, a, d, len, drop, n, { cell = 'magenta', col = [1, 1, 1], seed = 1, size = 0.8, thick = 0.22, dense = 1 } = {}) {
  const b = kit.b('leaf'), rnd = dice(seed * 877 + 5), count = Math.round(len * drop * 5.5 * dense + 4), N = V(...n);
  for (let i = 0; i < count; i++) {
    const t = rnd(0, 1), k = Math.pow(rnd(0, 1), 1.5) * (0.45 + 0.55 * Math.abs(Math.sin(t * 9 + seed))), c = V(a[0] + d[0] * len * t + n[0] * rnd(0.03, thick), a[1] - drop * k + 0.1, a[2] + d[2] * len * t + n[2] * rnd(0.03, thick));
    const f = N.clone().add(V(rnd(-0.7, 0.7), rnd(-0.2, 0.7), rnd(-0.7, 0.7))).normalize(); card(b, c, f, size * rnd(0.7, 1.15), rnd(0, 6.28), cell, times(col, rnd(0.8, 1.06)), N.clone().add(V(0, 0.7, 0)).normalize(), 0.5);
  }
}

/** Paints the leaf sheet (browser only). */
export function leafSheet() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), r = dice(77);
  const cellOf = (n, f) => { const [x, y, w, h] = CELL[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x + w / 2, y + h / 2); f(w, h); g.restore(); };
  const leaf = (x, y, a, l, w, fill, rib) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = fill; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.4, -w, l, 0); g.quadraticCurveTo(l * 0.4, w, 0, 0); g.fill(); if (rib) { g.strokeStyle = rib; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.9, 0); g.stroke(); } g.restore(); };
  const flower = (x, y, s, n, fill, eye) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r(0, 0.3); g.fillStyle = fill; g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55, s * 0.55, s * 0.36, a, 0, 7); g.fill(); } g.fillStyle = eye; g.beginPath(); g.arc(x, y, s * 0.22, 0, 7); g.fill(); };
  const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`, spread = R => { const a = r(0, 6.283), k = Math.sqrt(r(0, 1)) * R; return [Math.cos(a) * k, Math.sin(a) * k, a]; };
  const twigs = (n, R, col) => { g.strokeStyle = col; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r(-0.3, 0.3); g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a + 0.4) * R * 0.5, Math.sin(a + 0.4) * R * 0.5, Math.cos(a) * R, Math.sin(a) * R); g.stroke(); } };
  cellOf('broad', () => { twigs(6, 90, '#5a4327'); for (let i = 0; i < 190; i++) { const [x, y, a] = spread(94), l = i / 190 * 18 + r(-5, 5); leaf(x, y, a + r(-0.9, 0.9), r(26, 38), r(8, 12), hsl(r(82, 104), r(42, 60), 22 + l), 'rgba(230,245,190,.22)'); } });
  cellOf('olive', () => { twigs(7, 96, '#6d5c44'); for (let i = 0; i < 240; i++) { const [x, y, a] = spread(98); leaf(x, y, a + r(-0.8, 0.8), r(24, 34), r(4, 6), hsl(r(78, 96), r(18, 32), 30 + i / 240 * 26 + r(-5, 5))); } });
  cellOf('hedge', () => { for (let i = 0; i < 420; i++) { const [x, y] = [r(-120, 120), r(-120, 120)]; if (Math.hypot(x, y) > 118 + r(-10, 6)) continue; leaf(x, y, r(0, 6.28), r(13, 21), r(5, 8), hsl(r(92, 122), r(38, 55), 17 + i / 420 * 22 + r(-4, 4))); } });
  cellOf('blossom', () => { twigs(7, 98, '#5b3c33'); for (let i = 0; i < 26; i++) { const [x, y, a] = spread(96); leaf(x, y, a, r(16, 24), 6, hsl(r(90, 110), 45, 45)); } for (let i = 0; i < 150; i++) { const [x, y] = spread(98); flower(x, y, r(9, 15), 5, hsl(r(338, 350), r(60, 85), 74 + i / 150 * 16 + r(-3, 4)), hsl(345, 70, 55)); } });
  cellOf('magenta', () => { twigs(6, 96, '#5d4a2f'); for (let i = 0; i < 70; i++) { const [x, y, a] = spread(98); leaf(x, y, a + r(-1, 1), r(20, 30), r(7, 10), hsl(r(88, 108), 48, 26 + r(0, 14))); } for (let i = 0; i < 125; i++) { const [x, y] = spread(98); flower(x, y, r(10, 16), 3, hsl(r(316, 330), r(75, 92), 42 + i / 125 * 20 + r(-3, 4)), '#fff3c9'); } });
  cellOf('vine', () => { for (let k = 0; k < 6; k++) { const x0 = -100 + k * 40 + r(-8, 8), L = r(150, 240); for (let y = 0; y < L; y += 9) { const x = x0 + Math.sin(y * 0.05 + k) * 10; for (const s of [-1, 1]) leaf(x, -126 + y, 1.57 + s * r(0.6, 1.3), r(16, 26), r(7, 11), hsl(r(88, 112), r(40, 58), r(24, 42))); } } });
  cellOf('grass', (w, h) => { for (let i = 0; i < 90; i++) { const x = r(-105, 105), b = r(-30, 30), t = r(90, 235); g.fillStyle = hsl(r(74, 100), r(38, 58), 24 + i / 90 * 24); g.beginPath(); g.moveTo(x - 4, h / 2); g.quadraticCurveTo(x, h / 2 - t * 0.6, x + b, h / 2 - t); g.quadraticCurveTo(x + 5, h / 2 - t * 0.5, x + 5, h / 2); g.fill(); } });
  cellOf('flowers', (w, h) => { for (let i = 0; i < 60; i++) { const x = r(-105, 105), t = r(60, 170); leaf(x, h / 2, -1.57 + r(-0.35, 0.35), t, r(5, 9), hsl(r(90, 115), 45, r(24, 38))); } const kinds = [[46, 95, 58], [350, 82, 60], [22, 95, 58], [280, 55, 66], [0, 0, 97], [328, 82, 66]]; for (let i = 0; i < 46; i++) { const [a, s, l] = r.pick(kinds); flower(r(-104, 104), r(-104, 40), r(10, 17), 6, hsl(a, s, l + r(-5, 4)), '#f6d14a'); } });
  cellOf('marigold', () => { for (let i = 0; i < 40; i++) { const [x, y, a] = spread(100); leaf(x, y, a, r(20, 30), 7, hsl(105, 45, r(24, 36))); } for (let i = 0; i < 46; i++) { const [x, y] = spread(98); for (let k = 4; k > 0; k--) { g.fillStyle = hsl(r(30, 44), 96, 42 + (4 - k) * 6); g.beginPath(); g.arc(x, y, k * 5.4, 0, 7); g.fill(); } } });
  cellOf('petal', () => { g.fillStyle = '#ffd3e2'; g.beginPath(); g.ellipse(0, 0, 90, 58, 0.5, 0, 7); g.fill(); });
  cellOf('frond', (w, h) => { for (let i = 0; i < 88; i++) { const t = i / 88, x = -w / 2 + 16 + t * (w - 60), l = Math.sin(Math.pow(t, 0.62) * 3.05) * 122 + 8; for (const s of [-1, 1]) leaf(x, 0, s * (1.05 - t * 0.6) + r(-0.05, 0.05), l * 1.12, 6.5, hsl(r(76, 98), r(38, 52), 25 + t * 14 + r(-4, 6)), 'rgba(235,245,190,.18)'); } g.strokeStyle = '#a5a052'; g.lineWidth = 7; g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(w / 2 - 40, 0); g.stroke(); });
  // spread colour under the transparent parts, so distant leaves do not get pale edges
  const im = g.getImageData(0, 0, 1024, 1024), d = im.data; for (const [x, y, w, h] of Object.values(CELL)) { let R = 0, G = 0, B = 0, n = 0; for (let j = y; j < y + h; j += 3) for (let i = x; i < x + w; i += 3) { const k = (j * 1024 + i) * 4; if (d[k + 3] > 200) { R += d[k]; G += d[k + 1]; B += d[k + 2]; n++; } } for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const k = (j * 1024 + i) * 4; if (d[k + 3] < 90) { d[k] = R / n; d[k + 1] = G / n; d[k + 2] = B / n; } } }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), 1024, 1024); // raw data keeps those hidden colours; a canvas would drop them
  t.flipY = true; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
