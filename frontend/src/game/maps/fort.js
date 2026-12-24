// SUNSTONE FORT: a desert palace of red sandstone and white marble under a hot blue sky.
import * as THREE from 'three';
import { fort } from '../../shared/fort.js';
import { rgb, mat4, dice, times, mix } from '../world/geo.js';
import { signSheet } from '../world/signs.js';
import { palm, bed, crown, drape } from '../world/plants.js';
import { onWall, archTop, archPanel, awning, bunting, birds, land, onion, chhatri, merlons, sacks, wheel, sheet } from '../world/parts.js';

const STONE = [1, 0.93, 0.86], PALE = [1.12, 1.06, 0.98], RED = [0.98, 0.7, 0.55], MARBLE = [1, 1, 1], GOLD = [0.85, 0.55, 0.12], DARK = [0.05, 0.03, 0.025];
const CRIM = rgb(0xc22a35), SAFF = rgb(0xf08a18), TEAL = rgb(0x0f8f8c), INDIGO = rgb(0x2a4aa6), PINK = rgb(0xe0387c), LIME = rgb(0x7da62e), CREAM = [0.92, 0.86, 0.72], WOODC = [0.75, 0.5, 0.32];
const CLOTHS = [CRIM, SAFF, TEAL, INDIGO, PINK, LIME], SPICE = [rgb(0xd8261c), rgb(0xf2a60d), rgb(0xc65a12), rgb(0x7a9a2a), rgb(0xe8d27a), rgb(0x8a3a1a)];

function draw(kit, level) {
  const S = kit.b('sandstone'), M = kit.b('marble'), G = kit.b('gloss'), C = kit.b('paint'), W = kit.b('wood'), K = kit.b('cloth'), L = kit.b('lattice'), V = kit.b('paver'), FS = kit.f('sandstone'), FC = kit.f('paint'), rnd = dice(7), O = { cast: false, fine: false, grime: false };
  const slab = a => { S.box(...a, 4, STONE, { skip: 'Y' }); V.box(a[0], a[4] - 0.02, a[2], a[3], a[4], a[5], 4, [1.05, 0.92, 0.78], { skip: 'xXzZy', cast: false }); };
  const band = (b, y, h, o, col = PALE) => S.box(b.x0 - o, y, b.z0 - o, b.x1 + o, y + h, b.z1 + o, 4, col, { fine: false, cast: false });
  const eave = (x0, z0, x1, z1, y, out, drop, col, B = S) => { // sloping stone eave around a roof
    const p = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], q = [[x0 - out, z0 - out], [x1 + out, z0 - out], [x1 + out, z1 + out], [x0 - out, z1 + out]], N = [[0, 0.8, -0.6], [0.6, 0.8, 0], [0, 0.8, 0.6], [-0.6, 0.8, 0]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, a = [p[j][0], y, p[j][1]], b = [p[i][0], y, p[i][1]], c = [q[i][0], y - drop, q[i][1]], d = [q[j][0], y - drop, q[j][1]], len = Math.hypot(d[0] - c[0], d[2] - c[2]); B.quad(d, c, b, a, N[i], [0, 0, len / 4, 0, len / 4, 0.3, 0, 0.3], col); B.quad(a, b, c, d, N[i].map(v => -v), [0, 0.3, len / 4, 0.3, len / 4, 0, 0, 0], times(col, 0.8)); }
  };
  const banner = (f, at, u, y, w, h, col, col2) => { const put = onWall(f, at); put(K, u - w / 2, y - h, 0.05, u + w / 2, y, 0.08, col); put(K, u - w / 2, y - h, 0.08, u + w / 2, y - h + 0.22, 0.09, col2); put(K, u - w / 2 + 0.1, y - h * 0.62, 0.08, u + w / 2 - 0.1, y - h * 0.42, 0.09, col2); put(C, u - w / 2 - 0.1, y, 0.02, u + w / 2 + 0.1, y + 0.06, 0.12, GOLD); };
  const column = (x, y, z, r, h, col = MARBLE) => { const B = col === MARBLE ? M : S; B.lathe([[r * 1.35, 0], [r * 1.35, h * 0.05], [r * 1.05, h * 0.1], [r * 1.15, h * 0.16], [r * 0.86, h * 0.22], [r * 0.78, h * 0.78], [r * 1.05, h * 0.86], [r * 1.5, h * 0.97], [r * 1.5, h]], x, y, z, col, { seg: 12 }); };

  level.boxes.forEach((b, i) => {
    const a = [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1], bazaar = b.z > 0;
    switch (b.m) {
      case 'outer': {
        S.box(...a, 4, STONE); const X = b.axis === 'x', f = X ? (b.z < 0 ? 'Z' : 'z') : b.x < 0 ? 'X' : 'x', at = X ? (b.z < 0 ? b.z1 : b.z0) : b.x < 0 ? b.x1 : b.x0, half = X ? 40 : 27, put = onWall(f, at);
        put(S, -half, 5.2, 0, half, 5.45, 0.12, PALE); put(S, -half, 0, 0, half, 0.5, 0.1, times(STONE, 0.85)); merlons(FS, b.axis, X ? b.z : b.x, -half - 0.5, half + 0.5, b.y1, 0.7, STONE);
        if (X) for (let u = -38; u <= 38; u += 4) { if (Math.abs(u) < 19) { archPanel(S, f, at, u, 0, 2.3, 2.5, 0.04, times(RED, 0.82), { kind: 'cusp', rise: 0.8 }); } else archPanel(S, f, at, u, 0.5, 2.5, 3.9, 0.05, RED, { kind: 'cusp', rise: 1 }); }
        else for (let u = -24; u <= 24; u += 4) { archPanel(S, f, at, u, 0.5, 2.6, 3.9, 0.05, RED, { kind: 'cusp', rise: 1 }); if (u % 8 === 0) banner(f, at + (b.x < 0 ? 0.05 : -0.05), u, 4.1, 1.1, 2.7, CLOTHS[Math.abs(u / 8 + 4) % 5], SAFF); }
        break;
      }
      case 'plinth': M.box(...a, 2, MARBLE, { grime: false }); if (b.h < 0.4 && b.y0 > 0.1) M.box(b.x0 - 0.05, b.y1 - 0.09, b.z0 - 0.05, b.x1 + 0.05, b.y1 - 0.02, b.z1 + 0.05, 2, MARBLE, O); break;
      case 'column': column(b.x, b.y0, b.z, b.r, b.h); break;
      case 'canopy': {
        M.box(...a, 2, MARBLE); eave(b.x0, b.z0, b.x1, b.z1, b.y0 + 0.12, 0.9, 0.42, MARBLE, M);
        for (const s of [-1, 1]) { for (const [m, w] of [[-3.8, 3.1], [0, 3.5], [3.8, 3.1]]) archTop(M, 'x', s * 3.7, m, w, b.y0 + 0.01, 0.95, 0.3, MARBLE, { kind: 'cusp', tile: 2, seg: 21 }); archTop(M, 'z', s * 5.6, 0, 6.9, b.y0 + 0.01, 1.3, 0.3, MARBLE, { kind: 'cusp', tile: 2, seg: 28 }); }
        M.cyl(0, b.y1, 0, 2.7, 0.7, MARBLE, { seg: 32, tile: 2 }); for (let k = 0; k < 16; k++) { const t = k / 16 * 6.2832; C.geo(new THREE.BoxGeometry(0.5, 0.26, 0.04), mat4(Math.cos(t) * 2.7, b.y1 + 0.35, Math.sin(t) * 2.7, 0, Math.PI / 2 - t), k % 2 ? CRIM : TEAL, O); } onion(M, G, 0, b.y1 + 0.7, 0, 2.7, MARBLE, { seg: 34 });
        for (const x of [-5.4, 5.4]) for (const z of [-3.4, 3.4]) chhatri(M, G, x, b.y1, z, 0.85, 1.15, MARBLE); break;
      }
      case 'basin': { M.box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z0 + 0.3, 2, MARBLE, { grime: false }); M.box(b.x0, b.y0, b.z1 - 0.3, b.x1, b.y1, b.z1, 2, MARBLE, { grime: false }); M.box(b.x0, b.y0, b.z0 + 0.3, b.x0 + 0.3, b.y1, b.z1 - 0.3, 2, MARBLE, { grime: false }); M.box(b.x1 - 0.3, b.y0, b.z0 + 0.3, b.x1, b.y1, b.z1 - 0.3, 2, MARBLE, { grime: false }); G.box(b.x0 + 0.3, b.y0, b.z0 + 0.3, b.x1 - 0.3, b.y1 - 0.12, b.z1 - 0.3, 1, [0.02, 0.36, 0.42], { skip: 'xXzZy', cast: false });
        for (let k = 0; k < 14; k++) { const x = rnd(-1.4, 1.4), z = rnd(-1.4, 1.4); if (Math.max(Math.abs(x), Math.abs(z)) < 0.6) continue; G.cyl(x, b.y1 - 0.12, z, rnd(0.12, 0.2), 0.012, [0.08, 0.3, 0.08], { seg: 9, cast: false }); if (k % 2) C.lathe([[0.03, 0], [0.12, 0.09], [0.09, 0.1], [0.02, 0.03]], x, b.y1 - 0.11, z, k % 4 === 1 ? PINK : [0.95, 0.8, 0.86], { seg: 8, cast: false }); } break; }
      case 'spout': M.lathe([[0.34, 0], [0.22, 0.1], [0.16, 0.5], [0.55, 0.72], [0.58, 0.8], [0.46, 0.78], [0.12, 0.7], [0.1, 0.95], [0.18, 1.05], [0, 1.1]], b.x, b.y0, b.z, MARBLE, { seg: 16 }); break;
      case 'keep': {
        S.box(...a, 4, STONE, { skip: 'Y' }); V.box(b.x0, b.y1 - 0.02, b.z0, b.x1, b.y1, b.z1, 4, [1.05, 0.92, 0.78], { skip: 'xXzZy', cast: false }); band(b, 2.62, 0.16, 0.06); band(b, 0, 0.4, 0.05, times(STONE, 0.85));
        const D = b.z1 - b.z0, n = Math.max(1, Math.round(D / 3.6)); for (const [f, at] of [['X', b.x1], ['x', b.x0]]) for (let k = 0; k < n; k++) { const u = b.z0 + (k + 0.5) * D / n; if (Math.abs(u) > 6 && Math.abs(u) < 11 && f === (b.x < 0 ? 'x' : 'X')) continue; archPanel(S, f, at, u, 0.4, Math.min(2, D / n * 0.62), 2.05, 0.05, RED, { kind: 'cusp', rise: 0.62 }); if (k % 2 === 0 && D > 5) { archPanel(L, f, at, u, 0.9, 0.95, 1.25, 0.07, PALE, { kind: 'cusp', rise: 0.32 }); } }
        break;
      }
      case 'arch': { S.box(...a, 4, STONE, { skip: 'Y' }); V.box(b.x0, b.y1 - 0.02, b.z0, b.x1, b.y1, b.z1, 4, [1.05, 0.92, 0.78], { skip: 'xXzZy', cast: false }); archTop(S, 'z', b.x, b.z, 4, b.y0 + 0.01, 1.35, 3, PALE, { kind: 'cusp', seg: 28 });
        for (const s of [-1, 1]) for (const q of [-1, 1]) S.box(b.x + s * 1.5 - 0.09, 0, b.z + q * 2.12 - 0.1, b.x + s * 1.5 + 0.09, 3.15, b.z + q * 2.12 + 0.1, 4, PALE, { fine: false }); if (Math.abs(b.z) > 1) break;
        for (const s of [-1, 1]) for (const q of [-2.9, 2.9]) banner(s > 0 ? 'X' : 'x', b.x + s * 1.56, b.z + q, 2.55, 0.8, 1.9, b.x < 0 ? SAFF : TEAL, b.x < 0 ? CRIM : CREAM); break; }
      case 'sill': S.box(...a, 4, PALE); { const f = b.x > 0 === Math.abs(b.x) > 17 ? 'X' : 'x', at = f === 'X' ? b.x1 : b.x0; for (let k = 0; k < 6; k++) archPanel(L, f, at, -7.17 + k * 2.8667, b.y0 + 0.08, 1.7, 0.8, 0.03, PALE, { rise: 0.02 }); } break;
      case 'lintel': S.box(...a, 4, PALE); for (let k = 0; k < 6; k++) archTop(S, 'z', b.x, -7.1667 + k * 2.8667, 2.07, b.y0 + 0.01, 0.62, 0.26, PALE, { kind: 'cusp', seg: 21 }); break;
      case 'pier': S.box(...a, 4, RED); S.box(b.x0 - 0.04, b.y0, b.z0 - 0.04, b.x1 + 0.04, b.y0 + 0.1, b.z1 + 0.04, 4, PALE, O); break;
      case 'gallery': {
        S.box(...a, 4, STONE); eave(b.x0, b.z0, b.x1, b.z1, b.y0 + 0.1, 0.75, 0.36, PALE); for (const s of [-1, 1]) merlons(S, 'z', b.x + s * (b.w / 2 - 0.12), b.z0, b.z1, b.y1, 0.2, PALE, { w: 0.5, h: 0.45, gap: 0.12 });
        chhatri(S, G, b.x, b.y1, 0, 1.45, 1.6, PALE, { posts: 8, dome: MARBLE }); for (const s of [-1, 1]) { chhatri(S, G, b.x, b.y1, s * 7.4, 1.05, 1.25, PALE, { dome: PALE }); S.box(b.x - 0.7, b.y1, s * 3.9 - 0.7, b.x + 0.7, b.y1 + 0.5, s * 3.9 + 0.7, 4, PALE); onion(S, G, b.x, b.y1 + 0.5, s * 3.9, 0.7, PALE, { seg: 16 }); }
        for (const s of [-1, 1]) { C.cyl(b.x, b.y1 + 4.6, 0, 0.04, 2.6, GOLD, { seg: 6 }); sheet(K, [[b.x, b.y1 + 6.1, 0], [b.x, b.y1 + 6.6, 1.7], [b.x, b.y1 + 6.75, 1.7], [b.x, b.y1 + 7.1, 0]], [1, 0, 0], b.x < 0 ? SAFF : TEAL); if (s) break; } break;
      }
      case 'merlon': { const X = b.w > b.d; S.box(b.x0, b.y0, b.z0, b.x1, b.y0 + 0.5, b.z1, 4, STONE); merlons(S, X ? 'x' : 'z', X ? b.z : b.x, X ? b.x0 : b.z0, X ? b.x1 : b.z1, b.y0 + 0.5, X ? b.d : b.w, PALE, { w: 0.66, h: 0.55, gap: 0.1 }); break; }
      case 'landing': slab(a); break;
      case 'stair': S.box(b.x0, b.y0, b.z0, b.x1, b.y1 - 0.05, b.z1, 4, STONE, { fine: false }); S.box(b.x0 - (b.dir[0] > 0 ? 0.03 : 0), b.y1 - 0.05, b.z0 - (b.dir[1] > 0 ? 0.03 : 0), b.x1 + (b.dir[0] < 0 ? 0.03 : 0), b.y1, b.z1 + (b.dir[1] < 0 ? 0.03 : 0), 4, PALE, { fine: false, cast: false }); break;
      case 'walk': { slab(a); if (b.w < 10) break; const z = b.z < 0 ? -24.35 : 24.35, e = b.z < 0 ? b.z1 : b.z0; S.box(b.x0, b.y0 - 0.02, Math.min(e, e + (b.z < 0 ? 0.08 : -0.08)), b.x1, b.y0 + 0.14, Math.max(e, e + (b.z < 0 ? 0.08 : -0.08)), 4, PALE, O); for (const m of [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5]) archTop(S, 'x', z, m, 4.2, b.y0 + 0.01, 1, 0.5, STONE, { kind: 'cusp', seg: 21 }); break; }
      case 'post': S.box(b.x0, 0, b.z0, b.x1, b.y1, b.z1, 4, PALE); band(b, 0, 0.3, 0.07, STONE); band(b, 1.7, 0.12, 0.06, STONE); break;
      case 'planter': {
        S.box(...a, 4, PALE, { skip: 'Y' }); S.box(b.x0 - 0.05, b.y1 - 0.14, b.z0 - 0.05, b.x1 + 0.05, b.y1, b.z1 + 0.05, 4, PALE, { fine: false }); bed(kit, b.x0 + 0.08, b.z0 + 0.08, b.x1 - 0.08, b.z1 - 0.08, b.y1, { cell: bazaar ? 'marigold' : i % 2 ? 'marigold' : 'flowers', h: 0.4, gap: 0.3, seed: i });
        if (b.palm) palm(kit, b.x, b.z, { y: b.y1 - 0.1, h: 5.2, seed: i, len: 2.5 }); break;
      }
      case 'crate': kit.b('crate').box(...a, 0); break;
      case 'sandbag': sacks(kit, b, i); break;
      case 'sacks': { for (const [dx, dz, k] of [[-0.36, -0.36, 0], [0.36, -0.36, 1], [-0.36, 0.36, 2], [0.36, 0.36, 3]]) { const r = 0.36, h = b.h - 0.14; kit.b('burlap').lathe([[r * 0.8, 0], [r, h * 0.2], [r * 1.02, h * 0.6], [r * 0.92, h * 0.94], [r * 1.02, h], [r * 0.86, h], [r * 0.8, h * 0.9]], b.x + dx, 0, b.z + dz, [0.95, 0.9, 0.8], { seg: 14, uv: [3, 1.6] }); C.geo(new THREE.ConeGeometry(r * 0.84, 0.26, 14), mat4(b.x + dx, h + 0.05, b.z + dz), SPICE[(k + i) % 6], { cast: false }); } break; }
      case 'urn': { const B = bazaar ? G : M, c = bazaar ? [0.72, 0.42, 0.12] : MARBLE, h = b.h; B.lathe([[0.5, 0], [0.55, 0.06], [0.35, 0.14], [0.5, 0.3], [0.95, 0.62], [0.9, 0.8], [0.6, 0.92], [0.78, 1], [0.6, 1], [0.5, 0.9], [0, 0.9]].map(([r, y]) => [r * b.r, y * h]), b.x, 0, b.z, c, { seg: 20 }); crown(kit, b.x, h + 0.35, b.z, 0.5, 0.42, { n: 26, size: 0.5, cell: 'magenta', seed: i, shade: false, sway: 0.4 }); break; }
      case 'well': S.lathe([[b.r, 0], [b.r, b.h - 0.1], [b.r + 0.08, b.h - 0.1], [b.r + 0.08, b.h], [b.r - 0.24, b.h], [b.r - 0.24, 0.3], [0, 0.3]], b.x, 0, b.z, PALE, { seg: 24, uv: [2, 0.4] }); G.cyl(b.x, 0.3, b.z, b.r - 0.25, 0.12, [0.02, 0.2, 0.24], { seg: 20, cast: false }); for (const s of [-1, 1]) W.box(b.x + s * (b.r - 0.1) - 0.07, b.h, b.z - 0.07, b.x + s * (b.r - 0.1) + 0.07, 2.4, b.z + 0.07, 1, WOODC); W.geo(new THREE.CylinderGeometry(0.09, 0.09, b.r * 2, 10), mat4(b.x, 2.25, b.z, 0, 0, Math.PI / 2), WOODC, { tile: 1 }); awning(kit, 'Z', b.z, b.x - 1.3, b.x + 1.3, 2.9, 1.1, 0.5, CLOTHS[i % 6], CREAM); awning(kit, 'z', b.z, b.x - 1.3, b.x + 1.3, 2.9, 1.1, 0.5, CLOTHS[i % 6], CREAM); break;
      case 'cart': {
        const X = b.axis === 'x', c = CLOTHS[i % 6], len = X ? b.w : b.d, wid = X ? b.d : b.w, m = X ? mat4(b.x, 0, b.z) : mat4(b.x, 0, b.z, 0, Math.PI / 2), box = (B, x, y, z, w, h, d, col, o = {}) => B.geo(new THREE.BoxGeometry(w, h, d), mat4(x, y, z).premultiply(m), col, { tile: 1, ...o });
        box(W, 0, 0.62, 0, len, 0.1, wid * 0.8, WOODC); for (const s of [-1, 1]) { box(W, 0, 0.78, s * wid * 0.38, len, 0.22, 0.05, c); box(W, s * (len / 2 - 0.03), 0.78, 0, 0.05, 0.22, wid * 0.76, c); } const mm = m.clone(); for (const s of [-1, 1]) { const g = new THREE.Object3D(); void g; const kitw = { geo: (gg, q, col, o) => W.geo(gg, q.clone().premultiply(mm), col, { tile: 1, ...o }) }; wheel(kitw, -len * 0.1, 0.5, s * wid * 0.45, 0.5, [0.8, 0.42, 0.2]); }
        for (let k = 0; k < 7; k++) { const r = 0.13, x = -len / 2 + 0.25 + (k % 4) * len * 0.23, y = 0.8 + (k > 3 ? 0.22 : 0); K.geo(new THREE.CylinderGeometry(r, r, wid * 0.7, 10), mat4(x + (k > 3 ? 0.28 : 0), y, 0, Math.PI / 2).premultiply(m), CLOTHS[(k + i) % 6], { cast: false }); } box(W, len * 0.62, 0.45, 0, len * 0.35, 0.07, 0.07, WOODC, { cast: false }); break;
      }
      case 'stall': {
        if (!bazaar && Math.abs(b.x) < 16) { // garden kiosk with carved screens
          M.box(b.x0, 0, b.z0, b.x1, 0.35, b.z1, 2, MARBLE, { grime: false }); L.box(b.x0 + 0.08, 0.35, b.z0 + 0.08, b.x1 - 0.08, b.y1 - 0.15, b.z1 - 0.08, 1, [1.1, 1.05, 1]); for (const x of [b.x0, b.x1 - 0.2]) for (const z of [b.z0, b.z1 - 0.2]) M.box(x, 0.35, z, x + 0.2, b.y1 - 0.15, z + 0.2, 2, MARBLE, { fine: false }); M.box(b.x0, b.y1 - 0.15, b.z0, b.x1, b.y1, b.z1, 2, MARBLE); eave(b.x0, b.z0, b.x1, b.z1, b.y1 - 0.02, 0.45, 0.24, MARBLE, M); onion(M, G, b.x, b.y1, b.z, 0.95, MARBLE, { seg: 22 }); drape(kit, [b.x0, b.y1, b.z1], [1, 0, 0], 1.6, 1.6, [0, 0, 1], { seed: i, size: 0.6 }); break;
        }
        const c = CLOTHS[(i * 5) % 6], c2 = CLOTHS[(i * 5 + 1) % 6], f = b.z1 < 14 ? 'Z' : 'z', back = f === 'Z' ? b.z0 : b.z1 - 0.1; W.box(b.x0, 0, back, b.x1, b.y1, back + 0.1, 2, WOODC); for (const x of [b.x0, b.x1 - 0.1]) for (const z of [b.z0, b.z1 - 0.1]) W.box(x, 0, z, x + 0.1, b.y1, z + 0.1, 1, WOODC); W.box(b.x0, 0, b.z0 + 0.1, b.x1, 0.85, b.z1 - 0.1, 2, [0.85, 0.6, 0.4]); K.box(b.x0 - 0.03, 0.15, b.z0 + 0.06, b.x1 + 0.03, 0.8, b.z1 - 0.06, 2, c2, { cast: false, grime: false });
        for (let k = 0; k < 10; k++) { const x = b.x0 + 0.3 + (k % 5) * (b.w - 0.6) / 4, z = b.z + (f === 'Z' ? 1 : -1) * (k < 5 ? 0.6 : 0.05); if (i % 2) { C.cyl(x, 0.85, z, 0.24, 0.07, [0.6, 0.35, 0.15], { seg: 12, cast: false }); C.geo(new THREE.ConeGeometry(0.22, 0.26, 12), mat4(x, 1.04, z), SPICE[(k * 3 + i) % 6], { cast: false }); } else { const s = 0.75 + (k * 7 % 5) * 0.12; C.lathe([[0.07, 0], [0.17, 0.1], [0.15, 0.24], [0.07, 0.32], [0.1, 0.38], [0.06, 0.38]].map(p => p.map(v => v * s)), x, 0.85, z, [rgb(0xb8562a), rgb(0x1f6fb0), rgb(0xd99a2a)][k % 3], { seg: 10, cast: false }); } }
        for (let k = 0; k < 4; k++) K.box(b.x0 + 0.2 + k * (b.w - 0.4) / 4, 1.15, f === 'Z' ? back + 0.1 : back - 0.05, b.x0 + 0.1 + (k + 1) * (b.w - 0.4) / 4, 2.2, f === 'Z' ? back + 0.15 : back, 2, CLOTHS[(k + i) % 6], O);
        awning(kit, f, f === 'Z' ? b.z0 : b.z1, b.x0 - 0.15, b.x1 + 0.15, 2.85, b.d + 0.5, 0.5, c, i % 3 ? CREAM : SAFF); break;
      }
      case 'tent': {
        const c = b.x < 0 ? CRIM : TEAL, c2 = b.x < 0 ? SAFF : CREAM, y = 2.35, n = 6; for (const [f, at, u0, u1] of [['X', b.x1, b.z0, b.z1], ['x', b.x0, b.z0, b.z1], ['Z', b.z1, b.x0, b.x1], ['z', b.z0, b.x0, b.x1]]) { const put = onWall(f, at), m = Math.round((u1 - u0) / 0.75); for (let k = 0; k < m; k++) put(K, u0 + (u1 - u0) * k / m, 0, -0.1, u0 + (u1 - u0) * (k + 1) / m, y, 0, k % 2 ? c2 : c, { fine: true, cast: k === 0 }); archPanel(C, f, at, (u0 + u1) / 2, 0, 1.3, 2.05, 0.03, DARK, { kind: 'cusp', rise: 0.5 }); for (const s of [-1, 1]) put(K, (u0 + u1) / 2 + s * 0.78 - 0.16, 0, 0, (u0 + u1) / 2 + s * 0.78 + 0.16, 2.1, 0.07, CREAM); } kit.castBox(b.x0, 0, b.z0, b.x1, y, b.z1);
        const e = 0.35, top = [b.x, 4.5, b.z], q = [[b.x0 - e, y, b.z0 - e], [b.x1 + e, y, b.z0 - e], [b.x1 + e, y, b.z1 + e], [b.x0 - e, y, b.z1 + e]], g = new THREE.BufferGeometry(), pp = [];
        for (let k = 0; k < 4; k++) { const A = q[k], B = q[(k + 1) % 4]; for (let j = 0; j < n; j++) { const lerp = t => A.map((v, z) => v + (B[z] - v) * t), p0 = lerp(j / n), p1 = lerp((j + 1) / n), mid = p => [p[0] * 0.45 + top[0] * 0.55, y + (top[1] - y) * 0.42, p[2] * 0.45 + top[2] * 0.55], m0 = mid(p0), m1 = mid(p1), nn = [[0, 0.8, -0.6], [0.6, 0.8, 0], [0, 0.8, 0.6], [-0.6, 0.8, 0]][k], col = j % 2 ? c2 : c; sheet(K, [p1, p0, m0, m1], nn, col); sheet(K, [m1, m0, top, top], nn, col); const d = v => [v[0], v[1] - 0.3, v[2]], h = p0.map((v, z) => (v + p1[z]) / 2); h[1] -= 0.36; sheet(K, [h, d(p0).map((v, z) => (z === 1 ? v + 0.12 : v)), p0, p1], [nn[0], 0, nn[2]], times(j % 2 ? c : c2, 0.95)); pp.push(...p1, ...p0, ...m0, ...p1, ...m0, ...m1, ...m1, ...m0, ...top); } }
        g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); kit.castGeo(g.attributes.position, pp.map((_, k) => k).slice(0, pp.length / 3)); G.ball(b.x, 4.6, b.z, 0.12, GOLD, { seg: 10 }); kit.shadeBox(b.x0, y, b.z0, b.x1, 3.6, b.z1, times(mix(c, c2, 0.5), 0.7)); break;
      }
    }
  });
  // carpets, cloth over the bazaar, flags, and the garden's water channel
  const carpet = (x, z, w, d) => kit.b('carpet', { cast: false }).box(x - w / 2, 0.004, z - d / 2, x + w / 2, 0.022, z + d / 2, 0, [1, 1, 1], { fine: false, grime: false, skip: 'y' }); for (const s of [-1, 1]) { carpet(s * 13.2, 0, 3.6, 2.2); carpet(s * 9.7, 0, 2.8, 1.8); carpet(s * 22.6, 0, 3.6, 2.2); } for (const [x, z] of [[-9.2, 15.2], [-1.6, 15.6], [6, 14.6], [12, 18]]) carpet(x, z, 3, 1.9);
  const shade = (x0, z0, x1, z1, y, col) => { const n = 6, at = (i, j) => { const u = i / n, v = j / n; return [x0 + (x1 - x0) * u, y + Math.sin(u * 2 + v) * 0.12 - 0.75 * 16 * u * (1 - u) * v * (1 - v) * 0.8, z0 + (z1 - z0) * v]; }; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) sheet(K, [at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)], [0, 1, 0], col, [i / 3, j / 3, (i + 1) / 3, j / 3, (i + 1) / 3, (j + 1) / 3, i / 3, (j + 1) / 3], true); kit.shadeBox(x0, y - 0.5, z0, x1, y - 0.35, z1, times(col, 0.7)); };
  shade(-14.6, 14.6, -9.6, 21.4, 4.3, SAFF); shade(-6.8, 15.4, -1.8, 21.8, 4.5, PINK); shade(3, 9, 8.2, 15, 4.2, TEAL); shade(9.4, 14.4, 14.8, 21, 4.5, INDIGO);
  const FL = [CRIM, SAFF, CREAM, TEAL, PINK, LIME]; bunting(kit, [-15.4, 5.6, -6], [-6.7, 5.4, -4.6], 0.6, FL); bunting(kit, [-15.4, 5.6, 6], [-6.7, 5.4, 4.6], 0.6, FL); bunting(kit, [15.4, 5.6, -6], [6.7, 5.4, -4.6], 0.6, FL); bunting(kit, [15.4, 5.6, 6], [6.7, 5.4, 4.6], 0.6, FL); for (const s of [-1, 1]) for (const z of [-7, 7]) bunting(kit, [s * 18.6, 5.4, z], [s * 40, 5.3, z * 1.6], 1, FL);
  for (const [x0, x1] of [[-13, -2.6], [2.6, 13]]) { G.box(x0, 0.004, -20.9, x1, 0.012, -20.3, 1, [0.02, 0.4, 0.45], { ...O, skip: 'y' }); for (const z of [-21.05, -20.3]) M.box(x0 - 0.15, 0.004, z, x1 + 0.15, 0.03, z + 0.15, 2, MARBLE, O); }
  for (const [x, z, s] of [[-36.5, -24.6, 3], [36.5, 24.6, 4], [-22, 24.6, 5], [22, -24.6, 6]]) palm(kit, x, z, { h: 6.4, seed: s });

  kit.floors = [{ surf: 'sand', tile: 8, rect: [-41, -28, 41, 28] }, { surf: 'paver', tile: 4, col: [1.12, 0.95, 0.76], rect: [-18.5, -27, 18.5, 27] }];

  // ---- beyond the walls: palace, blue city, hill fort, dunes ----
  const r2 = dice(31), FM = kit.f('marble'), FP = kit.f('plaster'), FL2 = kit.f('lattice'), tower = (x, z, r, h, dome) => { FS.cyl(x, -1, z, r * 1.08, h + 1, STONE, { seg: 14, top: r, tile: 4 }); FS.cyl(x, h, z, r * 1.25, 0.6, PALE, { seg: 14 }); chhatri(FS, FC, x, h + 0.6, z, r * 0.9, r * 1.3, PALE, { dome }); };
  for (const s of [-1, 1]) { // palace front behind each base
    const x = s * 50, f = s < 0 ? 'X' : 'x', at = x - s * 6, put = onWall(f, at); FS.box(x - 6, 0, -30, x + 6, 15, 30, 4, STONE); FS.box(x - 5, 15, -14, x + 5, 21, 14, 4, PALE); put(FS, -30, 14.6, 0, 30, 15.2, 0.7, PALE); put(FS, -30, 8.8, 0, 30, 9.2, 0.5, PALE); merlons(FS, 'z', at + s * 0.4, -30, 30, 15, 0.6, PALE, { w: 1.1, h: 1.1 });
    for (let u = -27; u <= 27; u += 4.5) { archPanel(FC, f, at, u, 10, 2, 3.4, 0.05, DARK, { kind: 'cusp', rise: 1 }); archPanel(FL2, f, at, u, 10, 1.7, 1.2, 0.12, PALE, { rise: 0.05 }); archPanel(FS, f, at, u, 5.8, 2.6, 2.4, 0.06, RED, { kind: 'cusp', rise: 0.9 }); } for (let u = -11; u <= 11; u += 4.4) archPanel(FC, f, at + s, u, 16.2, 1.8, 3.2, 0.05, DARK, { kind: 'cusp', rise: 0.9 });
    onion(FM, FC, x, 21, 0, 5.4, MARBLE, { seg: 28 }); for (const z of [-11, 11]) { chhatri(FS, FC, x, 21, z, 1.9, 2.6, PALE, { dome: MARBLE }); } for (const z of [-24, 24]) chhatri(FS, FC, x - s * 2.6, 15, z, 2, 2.8, PALE, { dome: PALE }); for (const z of [-32, 32]) tower(x - s * 4, z, 3.4, 17, MARBLE);
  }
  const wave = (x, z) => Math.sin(x * 0.021 + z * 0.013) * 5 + Math.sin(x * 0.05 - z * 0.03 + 1) * 2.4, hill = (x, z) => Math.max(0, 1 - Math.hypot((x - 34) / 150, (z - 150) / 92)) ** 0.8 * 58 + Math.sin(x * 0.13) * Math.cos(z * 0.11) * 2, near = (x, z) => Math.min(1, Math.max(0, Math.max((Math.abs(x) - 60) / 50, (Math.abs(z) - 30) / 40)));
  land(kit, 'sand', [-420, -420, 420, 30], 60, 40, (x, z) => -0.6 + near(x, z) * (4 + wave(x, z) * (1 + Math.max(0, -z - 100) / 160)), () => [1.05, 0.98, 0.9], 12); land(kit, 'rock', [-260, 26, 300, 300], 56, 34, (x, z) => (z < 32 ? -0.6 : hill(x, z) + wave(x, z) * near(x, z) * 0.6), (x, y) => (y > 9 ? [1, 0.8, 0.62] : [1.08, 0.95, 0.78]), 14);
  const BLUES = [[0.18, 0.42, 0.8], [0.28, 0.55, 0.88], [0.36, 0.62, 0.86], [0.2, 0.36, 0.72], [0.92, 0.86, 0.74], [0.95, 0.72, 0.5], [0.45, 0.68, 0.9]];
  for (let q = 0; q < 8; q++) for (let x = -92; x < 150; x += r2(7, 10)) { const z = 38 + q * 8.6 + r2(-2, 2), y = hill(x, z), w = r2(5.5, 8.5), h = r2(3.6, 7.4), d = r2(5, 7.5), c = BLUES[Math.floor(r2() * 7)]; if (r2() < 0.06) { for (let k = 0; k < 3; k++) palm(kit, x + k * 2, z, { y: y - 0.5, h: r2(6, 9), seed: k + 3, far: true, len: 3 }); continue; } FP.box(x - w / 2, y - 4, z - d / 2, x + w / 2, y + h, z + d / 2, 4, c); FP.box(x - w / 2 - 0.1, y + h, z - d / 2 - 0.1, x + w / 2 + 0.1, y + h + 0.5, z - d / 2 + 0.2, 4, times(c, 0.9)); for (let u = -w / 2 + 1; u < w / 2 - 0.6; u += r2(1.6, 2.4)) for (let v = 1; v < h - 1; v += 2.6) if (r2() > 0.25) FC.box(x + u - 0.35, y + v, z - d / 2 - 0.04, x + u + 0.35, y + v + 1.15, z - d / 2, 1, r2() > 0.6 ? CREAM : DARK, { skip: 'Zxy' }); if (r2() < 0.12) chhatri(FP, FC, x, y + h, z, 1.3, 1.6, [0.95, 0.9, 0.8]); }
  { // hill fort on the ridge
    const wall = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 9); for (let k = 0; k < n; k++) { const x = x0 + (x1 - x0) * (k + 0.5) / n, z = z0 + (z1 - z0) * (k + 0.5) / n, y = hill(x, z); FS.box(x - 4.8, y - 6, z - 2, x + 4.8, y + 9, z + 2, 5, STONE); merlons(FS, 'x', z - 1.7, x - 4.8, x + 4.8, y + 9, 0.6, STONE, { w: 1.2, h: 1.2 }); if (k % 2 === 0) { FS.cyl(x - 4.8, y - 8, z - 1.5, 3.4, 20, STONE, { seg: 12, top: 2.8, tile: 5 }); chhatri(FS, FC, x - 4.8, y + 12, z - 1.5, 2.4, 2.4, PALE); } } };
    wall(-40, 118, 30, 112); wall(30, 112, 112, 120); for (const [x, w, h, z] of [[2, 20, 20, 132], [24, 24, 27, 136], [50, 22, 22, 134], [76, 18, 16, 132]]) { const y = hill(x, z) - 6; FS.box(x - w / 2, y, z - 8, x + w / 2, y + h + 6, z + 8, 5, x === 24 ? PALE : STONE); for (let u = -w / 2 + 2; u < w / 2 - 1; u += 3.4) for (const v of [0.45, 0.75]) archPanel(FC, 'z', z - 8, x + u, y + 6 + h * v - 1, 1.5, 2.6, 0.05, DARK, { kind: 'cusp', rise: 0.8 }); onion(x === 24 ? FM : FS, FC, x, y + h + 6, z, w * 0.24, x === 24 ? MARBLE : PALE, { seg: 20 }); for (const s of [-1, 1]) chhatri(FS, FC, x + s * w * 0.4, y + h + 6, z - 6, 1.6, 2.2, PALE); }
  }
  for (let i = 0; i < 26; i++) { const a = r2(0, 6.28), x = -130 + (i % 3) * 110 + Math.cos(a) * r2(4, 16), z = -78 - (i % 3) * 18 + Math.sin(a) * r2(3, 9); palm(kit, x, z, { y: -0.6 + near(x, z) * (4 + wave(x, z)) - 0.4, h: r2(6, 10), seed: i + 1, far: true, len: 3.4 }); }
}

function paint(p) {
  const star = (x, z, r, n, k, c) => { p.fillStyle = c; p.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, q = i % 2 ? r * k : r; p.lineTo(x + Math.cos(a) * q, z + Math.sin(a) * q); } p.fill(); }, disc = (x, z, r, c) => { p.fillStyle = c; p.beginPath(); p.arc(x, z, r, 0, 7); p.fill(); };
  p.globalAlpha = 0.85; for (const s of [-1, 1]) { const x = s * 5.2; for (const z of [-9.4, 9.4]) { disc(x, z, 1.8, '#f2dcb8'); star(x, z, 1.7, 8, 0.72, '#a8432c'); star(x, z, 1.15, 8, 0.7, '#f2dcb8'); star(x, z, 0.7, 8, 0.6, '#1d7f84'); } disc(s * 17, 0, 1.45, '#f2dcb8'); star(s * 17, 0, 1.4, 12, 0.76, '#a8432c'); star(s * 17, 0, 0.95, 12, 0.72, '#f2dcb8'); star(s * 17, 0, 0.5, 8, 0.6, '#c98a1e'); }
  p.strokeStyle = '#a8432c'; p.lineWidth = 0.18; p.strokeRect(-8.6, -6.6, 17.2, 13.2); p.strokeStyle = '#f2dcb8'; p.lineWidth = 0.1; p.strokeRect(-8.9, -6.9, 17.8, 13.8);
  // sand blown over the paving
  const r = dice(9); p.globalCompositeOperation = 'source-over'; for (let i = 0; i < 700; i++) { const e = r() < 0.5 ? r.pick([-15.3, 15.3, -18.4, 18.4]) + r(-0.6, 0.6) : r(-15, 15), z = r(-24, 24), q = r(0.3, 1.5), g = p.createRadialGradient(e, z, 0, e, z, q); g.addColorStop(0, 'rgba(222,184,128,.34)'); g.addColorStop(1, 'rgba(222,184,128,0)'); p.globalAlpha = 1; p.fillStyle = g; p.fillRect(e - q, z - q, q * 2, q * 2); }
}
const SAND = [0.62, 0.43, 0.24], CLAY = [0.5, 0.33, 0.2], WHT = [0.78, 0.74, 0.68];
const A = { plinth: WHT, column: WHT, canopy: WHT, basin: WHT, spout: WHT, crate: [0.35, 0.2, 0.09], sandbag: [0.35, 0.27, 0.14], cart: [0.35, 0.22, 0.13], stall: [0.4, 0.25, 0.16], tent: b => (b.x < 0 ? [0.55, 0.16, 0.08] : [0.3, 0.45, 0.4]), planter: [0.45, 0.32, 0.15], outer: CLAY };
export default {
  id: 'fort', level: fort, draw, paint, signs: () => signSheet([]),
  albedo: b => { const c = A[b.m]; return typeof c === 'function' ? c(b) : c || CLAY; }, floor: SAND,
  sun: { dir: [-0.46, 0.8, -0.52], color: [1, 0.92, 0.76], power: 4.7 },
  sky: { zenith: [0.06, 0.2, 0.56], mid: [0.2, 0.44, 0.8], horizon: [0.82, 0.8, 0.74], ground: [0.5, 0.4, 0.28], glow: [1, 0.94, 0.82], clouds: { cover: 0.26, seed: 14.2, scale: 1, shadow: [0.62, 0.62, 0.68] } },
  fog: [0xe2d8c4, 110, 900], top: 9.5, dirt: '88,56,30',
  live(world) { // kites over the bazaar
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.8, 0, -0.62, 0.1, 0, 0, 0.1, 0.12, 0, 0.8, 0, 0, 0.1, 0.12, 0.62, 0.1, 0, 0, -0.8, 0, 0, 0.1, 0.12, -0.62, 0.1, 0, 0, -0.8, 0, 0.62, 0.1, 0, 0, 0.1, 0.12, 0, -0.8, 0, 0.09, -2.4, 0.3, -0.09, -2.5, 0.3], 3));
    const n = 9, m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), r = dice(3), k = Array.from({ length: n }, (_, i) => { m.setColorAt(i, new THREE.Color().setRGB(...CLOTHS[i % 6])); return { x: r(-34, 34), y: r(15, 30), z: r(18, 52) * (i % 3 ? 1 : -1), f: r(0.4, 0.9), a: r(0, 6), s: r(1.2, 2) }; });
    m.frustumCulled = false; world.root.add(m); const fly = birds(world.root, 9, [0, 34, 20], 34, 0x3a2c22, 0.9);
    return t => { k.forEach((c, i) => m.setMatrixAt(i, M.compose(p.set(c.x + Math.sin(t * c.f + c.a) * 3, c.y + Math.sin(t * c.f * 1.7 + c.a) * 1.6, c.z + Math.cos(t * c.f * 0.8) * 2), q.setFromEuler(e.set(-0.35, Math.sin(t * c.f) * 0.3, Math.sin(t * c.f * 1.3 + c.a) * 0.5)), s.setScalar(c.s)))); m.instanceMatrix.needsUpdate = true; fly(t); };
  },
};
