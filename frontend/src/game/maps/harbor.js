// HARBOR 9: a container port at midday.
import * as THREE from 'three';
import { harbor } from '../../shared/harbor.js';
import { rgb, mat4, dice, times } from '../world/geo.js';
import { signSheet, signUV, text, board } from '../world/signs.js';
import { palm } from '../world/plants.js';

const PAL = [0xd9501e, 0x1a74b4, 0x1f8a5b, 0xe9ae1c, 0xb52f2a, 0xe7e4da, 0x1a9a9c, 0x3b4f8f];
const DARK = [0.05, 0.055, 0.06], STEEL = [0.42, 0.43, 0.43], YEL = [0.86, 0.55, 0.05];
const ROWS = [150, 150, 150, 150, 150, 150, 120], NAMES = ['ALIVE LINE', 'KESTREL', 'NORDHAVN', 'PACIFIC 9', 'OCTANT', 'HALCYON'];

function container(kit, [x0, y0, z0, x1, y1, z1], axis, hex, seed, far) {
  const B = n => (far ? kit.f(n) : kit.b(n)), c = rgb(hex), t = times(c, 0.62), i = 0.05, q = 0.13, P = B('paint'), O = { cast: false, fine: false, grime: false }, L = axis === 'x';
  B('container').box(x0 + i, y0 + 0.08, z0 + i, x1 - i, y1 - i, z1 - i, 4, c, { fine: !far });
  for (const x of [x0, x1 - q]) for (const z of [z0, z1 - q]) P.box(x, y0, z, x + q, y1, z + q, 1, t, { ...O, skip: 'yY' });
  for (const y of [y0, y1 - q]) { for (const z of [z0, z1 - q]) P.box(x0, y, z, x1, y + q, z + q, 1, t, O); for (const x of [x0, x1 - q]) P.box(x, y, z0, x + q, y + q, z1, 1, t, O); }
  if (far) return;
  for (const x of [x0 - 0.01, x1 - 0.17]) for (const z of [z0 - 0.01, z1 - 0.17]) for (const y of [y0, y1 - 0.13]) P.box(x, y, z, x + 0.18, y + 0.14, z + 0.18, 1, DARK, O);
  const e = seed % 2;
  for (const k of [0.2, 0.42, 0.58, 0.8]) { // door bars
    if (L) { const z = z0 + (z1 - z0) * k, x = e ? x1 - 0.05 : x0 + 0.01; P.box(x, y0 + 0.14, z - 0.02, x + 0.04, y1 - 0.14, z + 0.02, 1, STEEL, O); P.box(x, y0 + 1.05, z - 0.02, x + 0.045, y0 + 1.1, z + 0.24, 1, STEEL, O); }
    else { const x = x0 + (x1 - x0) * k, z = e ? z1 - 0.05 : z0 + 0.01; P.box(x - 0.02, y0 + 0.14, z, x + 0.02, y1 - 0.14, z + 0.04, 1, STEEL, O); P.box(x - 0.02, y0 + 1.05, z, x + 0.24, y0 + 1.1, z + 0.045, 1, STEEL, O); }
  }
  const len = Math.min(L ? x1 - x0 : z1 - z0, 6) * 0.72, uv = signUV(ROWS, seed % 6), y = y0 + 1.75, h = len * 0.146, col = hex === 0xe7e4da ? [0.05, 0.16, 0.36] : [0.93, 0.92, 0.88], S = kit.b('sign', { cast: false });
  if (L) { board(S, 'Z', z1 - 0.012, (x0 + x1) / 2, y, len, h, uv, col); board(S, 'z', z0 + 0.012, (x0 + x1) / 2, y, len, h, uv, col); } else { board(S, 'X', x1 - 0.012, (z0 + z1) / 2, y, len, h, uv, col); board(S, 'x', x0 + 0.012, (z0 + z1) / 2, y, len, h, uv, col); }
}

function draw(kit, level) {
  const P = kit.b('paint'), G = kit.b('gloss'), C = kit.b('concrete'), O = { cast: false, fine: false, grime: false }, glow = kit.b('glow', { lit: false });
  const barrier = new THREE.Shape([[-0.3, 0], [0.3, 0], [0.3, 0.12], [0.13, 0.42], [0.09, 1.05], [-0.09, 1.05], [-0.13, 0.42], [-0.3, 0.12]].map(p => new THREE.Vector2(...p)));
  const wheel = (x, y, z, r, w) => { G.geo(new THREE.CylinderGeometry(r, r, w, 20), mat4(x, y, z, Math.PI / 2), [0.02, 0.02, 0.022]); G.geo(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.03, 12), mat4(x, y, z, Math.PI / 2), [0.55, 0.56, 0.57], O); };

  level.boxes.forEach((b, i) => {
    const a = [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1];
    switch (b.m) {
      case 'container': container(kit, a, b.axis, b.c, i); break;
      case 'crate': kit.b('crate').box(...a, 0); break;
      case 'concrete': C.box(...a, 4, [0.98, 0.97, 0.94]); C.box(b.x0 - 0.06, b.y1, b.z0 - 0.06, b.x1 + 0.06, b.y1 + 0.14, b.z1 + 0.06, 4, [0.86, 0.85, 0.82]); break;
      case 'quay': C.box(...a, 4); for (let x = b.x0; x < b.x1; x += 1.6) P.box(x, b.y1 - 0.2, b.z1 - 0.1, x + 0.8, b.y1 + 0.012, b.z1 + 0.012, 1, YEL, O); break;
      case 'step': kit.b('grate').box(...a, 1.2); P.box(b.x0, b.y1 - 0.03, b.z0, b.x1, b.y1 + 0.004, b.z1, 1, YEL, O); kit.b('grate').box(b.x0 + 0.03, b.y1, b.z0 + 0.03, b.x1 - 0.03, b.y1 + 0.007, b.z1 - 0.03, 1.2, [1, 1, 1], O); break;
      case 'grate': kit.b('grate').box(...a, 1.2); P.box(b.x0 - 0.02, b.y0 - 0.06, b.z0 - 0.02, b.x1 + 0.02, b.y0 + 0.08, b.z1 + 0.02, 1, YEL, { ...O, skip: 'yY' }); break;
      case 'plate': kit.b('panel').box(...a, 4, [0.95, 0.42, 0.2]); break;
      case 'panel': { const top = b.y1 > 6, roof = b.y0 > 6; kit.b('panel').box(...a, 4, roof ? [0.95, 0.42, 0.2] : [0.93, 0.96, 0.95]); if (top && !roof) { const f = 0.012; P.box(b.x0 - f, 5.55, b.z0 - f, b.x1 + f, 5.95, b.z1 + f, 1, [0.05, 0.36, 0.55], O); } if (b.y0 === 0 && b.y1 > 1) P.box(b.x0 - 0.01, 0, b.z0 - 0.01, b.x1 + 0.01, 0.35, b.z1 + 0.01, 1, [0.3, 0.32, 0.33], { ...O, grime: true }); break; }
      case 'steel': kit.b('steel').box(...a, 2, b.h > 3 ? [0.92, 0.4, 0.13] : [0.82, 0.86, 0.88]); break;
      case 'rail': {
        const L = b.axis === 'x', n = Math.max(1, Math.round((L ? b.w : b.d) / 1.4));
        for (let k = 0; k <= n; k++) { const x = L ? b.x0 + (b.w - 0.05) * k / n : b.x - 0.025, z = L ? b.z - 0.025 : b.z0 + (b.d - 0.05) * k / n; P.box(x, b.y0, z, x + 0.05, b.y1, z + 0.05, 1, YEL, { ...O, cast: true }); }
        for (const h of [0.5, 0.96]) L ? P.box(b.x0, b.y0 + h, b.z - 0.025, b.x1, b.y0 + h + 0.045, b.z + 0.025, 1, YEL, { ...O, cast: true }) : P.box(b.x - 0.025, b.y0 + h, b.z0, b.x + 0.025, b.y0 + h + 0.045, b.z1, 1, YEL, { ...O, cast: true });
        break;
      }
      case 'barrel': { const c = rgb(b.c); G.cyl(b.x, 0, b.z, 0.29, b.h, c, { seg: 18 }); for (const h of [0.01, 0.3, 0.6, 0.88]) G.cyl(b.x, h, b.z, 0.308, 0.035, times(c, 0.8), { seg: 18, cast: false }); G.cyl(b.x + 0.13, b.h, b.z, 0.035, 0.015, DARK, { seg: 8, cast: false }); break; }
      case 'barrier': {
        const L = b.axis === 'x', len = L ? b.w : b.d, n = Math.round(len / 0.6);
        for (let k = 0; k < n; k++) { const g = new THREE.ExtrudeGeometry(barrier, { depth: len / n, bevelEnabled: false }), off = -len / 2 + k * len / n; C.geo(g, L ? mat4(b.x + off, 0, b.z, 0, Math.PI / 2, 0) : mat4(b.x, 0, b.z + off), k % 2 ? [0.98, 0.97, 0.94] : [0.86, 0.16, 0.08], { tile: 4 }); }
        break;
      }
      case 'sandbag': {
        const L = b.axis === 'x', len = L ? b.w : b.d, S = kit.b('burlap'), n = Math.round(len / 0.58);
        for (let r = 0; r < 5; r++) for (let k = 0; k < n + (r % 2 ? 0 : 0); k++) {
          const w = len / n, u = -len / 2 + w * (k + 0.5) + (r % 2 ? w * 0.28 * (k < n / 2 ? 1 : -1) * 0.6 : 0), j = Math.sin(k * 7 + r * 3 + i) * 0.07, s = 0.84 + ((k * 5 + r * 3 + i) % 7) * 0.035, g = new THREE.SphereGeometry(1, 8, 6);
          S.geo(g, L ? mat4(b.x + u, 0.11 + r * 0.2, b.z, 0, j, 0, w * 0.56, 0.128, 0.36) : mat4(b.x, 0.11 + r * 0.2, b.z + u, 0, j, 0, 0.36, 0.128, w * 0.56), [s, s, s], { uv: [2, 1.4], cast: false });
        }
        kit.castBox(b.x0, 0, b.z0, b.x1, b.y1 - 0.04, b.z1); break;
      }
      case 'machine': {
        const c = b.w > 2 ? [0.82, 0.5, 0.05] : [0.06, 0.32, 0.4];
        G.box(b.x0 + 0.04, 0.12, b.z0 + 0.04, b.x1 - 0.04, b.y1 - 0.08, b.z1 - 0.04, 1, c); P.box(b.x0, 0, b.z0, b.x1, 0.14, b.z1, 1, DARK, { fine: false }); G.box(b.x0, b.y1 - 0.1, b.z0, b.x1, b.y1, b.z1, 1, times(c, 0.8), { fine: false });
        for (let k = 0; k < 7; k++) for (const z of [b.z0 + 0.02, b.z1 - 0.035]) P.box(b.x0 + 0.2, 0.36 + k * 0.09, z, b.x0 + b.w * 0.55, 0.41 + k * 0.09, z + 0.015, 1, DARK, O);
        for (const z of [b.z0 + 0.025, b.z1 - 0.045]) { P.box(b.x1 - b.w * 0.36, 0.5, z, b.x1 - 0.15, 1, z + 0.02, 1, [0.7, 0.7, 0.66], O); glow.box(b.x1 - b.w * 0.3, 0.85, z - 0.005, b.x1 - b.w * 0.3 + 0.06, 0.91, z + 0.03, 0, [0.1, 1.4, 0.4]); }
        G.cyl(b.x, b.y1, b.z, 0.07, 0.35, [0.3, 0.3, 0.3], { seg: 10 }); break;
      }
      case 'truckbed': {
        const s = b.flip ? -1 : 1; kit.b('steel').box(...a, 2, [0.75, 0.77, 0.78]); kit.b('wood').box(b.x0 + 0.05, b.y1, b.z0 + 0.05, b.x1 - 0.05, b.y1 + 0.02, b.z1 - 0.05, 2, [1, 1, 1], O);
        for (const dx of [-4.9, 0.6, 1.7, 3]) for (const dz of [-0.95, 0.95]) wheel(b.x + dx * s, 0.46, b.z + dz, 0.46, 0.34);
        for (const dz of [-1.21, 1.21]) for (let k = 0; k < 8; k++) P.box(b.x0 + 0.3 + k * 0.9, b.y0 + 0.08, b.z + dz - 0.012, b.x0 + 0.6 + k * 0.9, b.y0 + 0.2, b.z + dz + 0.012, 1, k % 2 ? [0.9, 0.9, 0.88] : [0.8, 0.08, 0.05], O); break;
      }
      case 'truckcab': {
        const c = b.flip ? [0.02, 0.27, 0.5] : [0.78, 0.13, 0.03], s = b.flip ? 1 : -1, fx = b.x + s * b.w / 2, glass = [0.02, 0.05, 0.075], q = (B, x0, y0, z0, x1, y1, z1, k, o = O) => B.box(Math.min(x0, x1), y0, z0, Math.max(x0, x1), y1, z1, 1, k, o);
        G.box(b.x0, 0.5, b.z0, b.x1, 1.6, b.z1, 1, c, { grime: false }); G.box(b.x0 + 0.1, 1.6, b.z0 + 0.06, b.x1 - 0.1, 2.65, b.z1 - 0.06, 1, c, { grime: false }); q(P, b.x0, 1.12, b.z0 - 0.006, b.x1, 1.26, b.z1 + 0.006, [0.92, 0.92, 0.9]);
        q(G, fx - s * 0.115, 1.72, b.z0 + 0.18, fx - s * 0.085, 2.46, b.z1 - 0.18, glass); for (const z of [b.z0 + 0.045, b.z1 - 0.085]) q(G, b.x - 0.62, 1.72, z, b.x + 0.62, 2.4, z + 0.04, glass);
        q(P, fx, 0.42, b.z0 - 0.03, fx + s * 0.16, 0.78, b.z1 + 0.03, [0.16, 0.17, 0.18]); for (let k = 0; k < 5; k++) q(G, fx, 0.92 + k * 0.11, b.z - 0.62, fx + s * 0.03, 0.98 + k * 0.11, b.z + 0.62, [0.62, 0.63, 0.64]);
        for (const z of [b.z0 + 0.12, b.z1 - 0.36]) { const x = fx + s * 0.02; q(G, x - 0.03, 0.95, z, x + 0.03, 1.13, z + 0.24, [0.95, 0.95, 0.9]); } for (const z of [b.z0 - 0.22, b.z1 + 0.06]) q(P, fx - s * 0.2, 1.75, z, fx - s * 0.12, 2.25, z + 0.16, DARK); G.cyl(b.x - s * 0.85, 1.6, b.z0 + 0.25, 0.07, 1.5, [0.7, 0.71, 0.72], { seg: 10 }); break;
      }
      case 'cargo': { kit.b('cloth').box(...a, 2, [0.1, 0.42, 0.34], { grime: false }); for (const k of [0.25, 0.75]) P.box(b.x0 + b.w * k - 0.03, b.y0, b.z0 - 0.012, b.x0 + b.w * k + 0.03, b.y1 + 0.012, b.z1 + 0.012, 1, [0.9, 0.55, 0.06], O); break; }
    }
  });

  // ---- warehouse: roof trusses, doors, name board, lamps ----
  const T = kit.b('steel'), S = kit.b('sign', { cast: false });
  for (let x = -8; x <= 8; x += 4) for (let k = -4; k <= 4; k++) T.geo(new THREE.BoxGeometry(0.07, 0.07, 2.1), mat4(x, 6.05, k * 2, (k % 2 ? 1 : -1) * 0.32, 0, 0), [0.82, 0.86, 0.88], { tile: 2 });
  for (const s of [1, -1]) { board(S, s > 0 ? 'X' : 'x', s * 11.215, 0, 4.55, 5.6, 0.656, signUV(ROWS, 6), [0.04, 0.3, 0.48]); for (const z of [-2.75, 2.75]) P.box(s * 11.2 - 0.06, 0, z - 0.1, s * 11.2 + 0.06, 3.4, z + 0.1, 1, YEL, O); P.box(s * 11.2 - 0.06, 3.4, -2.85, s * 11.2 + 0.06, 3.6, 2.85, 1, YEL, O); G.box(s * 11.55 - 0.35, 3.62, -2.9, s * 11.55 + 0.35, 3.72, 2.9, 1, [0.05, 0.36, 0.55], { fine: false }); }
  for (const x of [-6, 6]) { P.box(x - 0.35, 5.35, -0.35, x + 0.35, 5.75, 0.35, 1, [0.12, 0.13, 0.14], O); glow.box(x - 0.28, 5.33, -0.28, x + 0.28, 5.36, 0.28, 0, [1.5, 1.35, 1.1]); }

  // ---- floor ----
  kit.floors = [{ surf: 'yard', tile: 8, rect: [-46, -28.2, 46, 32] }];

  // ---- beyond the walls ----
  const rnd = dice(3), F = kit.f('paint'), pile = (x, z, axis) => { const n = 1 + Math.floor(rnd() * 4); for (let k = 0; k < n; k++) { const w = axis === 'x' ? 12 : 2.5, d = axis === 'x' ? 2.5 : 12; container(kit, [x - w / 2, k * 2.6, z - d / 2, x + w / 2, (k + 1) * 2.6, z + d / 2], axis, rnd.pick(PAL), 0, true); } };
  for (let x = -54; x <= 54; x += 12.6) { pile(x, 34, 'x'); pile(x + 3, 38, 'x'); } for (const e of [-1, 1]) for (let z = -18; z <= 26; z += 12.6) { pile(e * 48, z, 'z'); pile(e * 52, z + 3, 'z'); }
  kit.f('concrete').box(-190, -4, -31, 190, -0.03, 190, 6, [0.95, 0.93, 0.88], { skip: 'yxXZ' });
  const crane = (x, z, col) => {
    const c = rgb(col), q = (x0, y0, z0, x1, y1, z1, k = c) => F.box(x + x0, y0, z + z0, x + x1, y1, z + z1, 1, k, { fine: false });
    for (const dx of [-9, 8]) for (const dz of [-7, 6]) q(dx, 0, dz, dx + 1, 32, dz + 1); for (const dz of [-7, 6]) { q(-9, 12, dz, 9, 13.2, dz + 1); q(-9, 31, dz, 9, 32.4, dz + 1); }
    for (const dx of [-3, 2]) q(dx, 32.4, -48, dx + 1, 34, 24, [0.92, 0.92, 0.9]); for (let k = -46; k < 24; k += 6) q(-3, 33, k, 3, 33.6, k + 0.5); q(-1, 34, -1, 1, 46, 1); q(-3, 28.5, -22, 3, 32, -16, [0.92, 0.92, 0.9]);
    for (const [l, a] of [[46, -0.27], [26, 0.42]]) F.geo(new THREE.BoxGeometry(0.3, 0.3, l), mat4(x, 40, z + (a < 0 ? -22 : 11), a), [0.3, 0.3, 0.32]);
  };
  crane(-62, -40, 0xe0561f); crane(70, -42, 0xe0561f); crane(20, 64, 0x1f78b8);
  { const z = -96; F.box(-60, -2, z - 12, 74, 9, z + 12, 1, [0.05, 0.12, 0.28]); F.box(-60, -2.2, z - 12.1, 74, 0.8, z + 12.1, 1, [0.62, 0.07, 0.04]); F.box(56, 9, z - 11, 68, 28, z + 11, 1, [0.93, 0.92, 0.88]); F.box(55, 24, z - 13, 66, 26.5, z + 13, 1, [0.1, 0.2, 0.28]); F.box(58, 28, z - 3, 64, 36, z + 3, 1, [0.86, 0.3, 0.06]);
    for (let x = -52; x < 50; x += 12.8) for (const dz of [-6, 0, 6]) { const n = 2 + Math.floor(rnd() * 5); for (let k = 0; k < n; k++) F.box(x - 6, 9 + k * 2.6, z + dz - 1.3, x + 6, 11.5 + k * 2.6, z + dz + 1.3, 1, rgb(rnd.pick(PAL)), { fine: false }); } }
  { // breakwater with a lighthouse, and sails further out
    const R = kit.f('rock'); for (let i = 0; i < 46; i++) R.geo(new THREE.DodecahedronGeometry(rnd(2, 3.8), 0), mat4(-170 + i * 2.7 + rnd(-1, 1), -1.4, -74 - i * 0.7 + rnd(-2, 2), rnd(0, 3), rnd(0, 3), 0), [0.95, 0.93, 0.9], { tile: 8 });
    const lx = -48, lz = -106; for (let k = 0; k < 5; k++) F.cyl(lx, 1 + k * 4, lz, 2.7 - k * 0.25, 4, k % 2 ? [0.93, 0.92, 0.9] : [0.8, 0.09, 0.05], { seg: 20, top: 2.45 - k * 0.25 }); F.cyl(lx, 21, lz, 2.3, 0.4, [0.9, 0.9, 0.88]); F.cyl(lx, 21.4, lz, 1.1, 2.2, [0.45, 0.62, 0.7]); F.cyl(lx, 23.6, lz, 1.5, 1.3, [0.8, 0.09, 0.05], { top: 0.05 });
    for (const [x, zz, s] of [[-30, -190, 1], [22, -230, 1.3], [96, -170, 0.9], [140, -240, 1.4], [-120, -250, 1.2]]) { F.box(x - 5 * s, -2, zz - 1.3, x + 5 * s, 0, zz + 1.3, 1, [0.95, 0.95, 0.93]); const m = new THREE.Shape([[0, 0], [5 * s, 0], [0, 15 * s]].map(p => new THREE.Vector2(...p))); F.slab(m, 0.1, mat4(x - 0.3, 1, zz), [1, 1, 0.98]); F.slab(m, 0.1, mat4(x - 0.7, 1, zz, 0, 0, 0, -0.75, 0.86, 1), [1, 1, 0.98]); } }
  // hills and city across the bay
  for (let i = 0; i < 26; i++) { const x = -520 + i * 42 + rnd(-14, 14), h = rnd(22, 64); F.ball(x, -16, -430 - rnd(0, 70), rnd(34, 60), [0.2, 0.36, 0.2], { ry1: h, rz1: 50, seg: 12, rows: 6 }); }
  for (let i = 0; i < 60; i++) { const x = -330 + i * 11 + rnd(0, 5), h = 10 + rnd() * rnd() * 62, w = rnd(6, 13); F.box(x, 0, 225 + rnd(0, 50), x + w, h, 290, 1, times([0.8, 0.83, 0.86], rnd(0.7, 1.05)), { fine: false }); }
  for (let i = 0; i < 9; i++) palm(kit, -60 + i * 15 + rnd(-3, 3), 42 + rnd(0, 3), { h: rnd(8, 11), seed: i + 2, far: true, len: 3.6 });
  kit.waters = [{ x0: -600, z0: -560, x1: 600, z1: -29, y: -2.1, nx: 24, nz: 30, wave: 17, deep: [0.008, 0.085, 0.14], bright: [0.03, 0.27, 0.29], shallow: (x, z) => Math.max(0, 1 - (-29 - z) / 75) }];
}

function paint(p, level) {
  p.strokeStyle = '#f2b21d'; p.lineWidth = 0.14; p.strokeRect(-40.5, -26.5, 81, 53);
  p.setLineDash([1.6, 1.2]); p.strokeStyle = '#f7f4ea'; for (const z of [-17, -21.6, 10.6, 18.6]) { p.beginPath(); p.moveTo(-30, z); p.lineTo(30, z); p.stroke(); } p.setLineDash([]);
  for (const [cx, col, n] of [[-36, '#f2682a', '1'], [36, '#1f8fcf', '2']]) { p.strokeStyle = p.fillStyle = col; p.lineWidth = 0.26; p.beginPath(); p.arc(cx, 0, 3.1, 0, 7); p.stroke(); p.save(); p.translate(cx, 0); p.rotate(cx < 0 ? Math.PI / 2 : -Math.PI / 2); p.font = '900 4.4px "Saira Condensed", Impact, sans-serif'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText(n, 0, 0.25); p.restore(); }
  p.fillStyle = '#f2b21d'; for (const s of [-1, 1]) for (let q = -3; q < 3; q++) { p.beginPath(); p.moveTo(s * 11.6, q); p.lineTo(s * 11.6, q + 0.5); p.lineTo(s * 12.8, q + 1); p.lineTo(s * 12.8, q + 0.5); p.fill(); }
  p.globalCompositeOperation = 'destination-out'; const r = dice(5); for (let i = 0; i < 7000; i++) { p.globalAlpha = r(0, 0.7); p.beginPath(); p.arc(r(-46, 46), r(-32, 32), r(0, 0.13), 0, 7); p.fill(); }
}
const C = { container: b => rgb(b.c), concrete: [0.42, 0.41, 0.38], quay: [0.42, 0.41, 0.38], crate: [0.3, 0.17, 0.07], panel: [0.55, 0.57, 0.56], plate: [0.5, 0.2, 0.08], grate: [0.3, 0.3, 0.29], step: [0.3, 0.3, 0.29], steel: [0.4, 0.4, 0.4], sandbag: [0.35, 0.27, 0.14], barrier: [0.42, 0.3, 0.27] };
export default {
  id: 'harbor', level: harbor, draw, paint,
  signs: () => signSheet([...NAMES.map((n, i) => [ROWS[i], text(n, '900 132px "Saira Condensed", Impact, sans-serif', '#fff')]), [ROWS[6], text('HARBOR 9', '900 118px "Saira Condensed", Impact, sans-serif', '#fff')]]),
  albedo: b => (typeof C[b.m] === 'function' ? C[b.m](b) : C[b.m] || [0.3, 0.3, 0.3]), floor: [0.33, 0.31, 0.275],
  sun: { dir: [-0.5, 0.86, -0.44], color: [1, 0.93, 0.8], power: 4.9 },
  sky: { zenith: [0.075, 0.2, 0.55], mid: [0.2, 0.42, 0.82], horizon: [0.62, 0.78, 0.94], ground: [0.3, 0.32, 0.32], glow: [1, 0.96, 0.86], clouds: { cover: 0.5, seed: 3.1, scale: 1 } },
  fog: [0xc4dcf0, 90, 900], top: 9.5,
};
