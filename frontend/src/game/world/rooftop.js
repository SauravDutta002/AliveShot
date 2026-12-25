// The rooftop's scenery, dressed twice: Sky Garden on a sunny day and Neon Heights at night.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rgb, mat4, dice, times, mix } from './geo.js';
import { board } from './signs.js';
import { pic, murals } from './murals.js';
import { tree, crown, card, bed, drape } from './plants.js';
import { onWall, sheet, awning, bunting, birds } from './parts.js';
import { dragon } from './dragon.js';

const O = { cast: false, fine: false, grime: false }, DECK = 2.8, V = (x, y, z) => new THREE.Vector3(x, y, z);
const DAY = { wall: [0.97, 0.96, 0.93], wood: [1, 0.86, 0.66], deck: [1, 0.88, 0.7], frame: [0.94, 0.94, 0.92], dark: [0.16, 0.19, 0.21], steel: [0.95, 0.97, 0.98], unit: [0.95, 0.97, 0.97], crate: [1, 1, 1], soil: [0.12, 0.08, 0.05], leaf: [1, 1, 1], teams: [rgb(0xff6a2b), rgb(0x1f8fdc)], shops: [rgb(0xff7a3d), rgb(0x1f9d7f), rgb(0x2b5fa8)], cans: [rgb(0x1f9fb0), rgb(0xff6a4d)] };
const NIGHT = { wall: [0.38, 0.4, 0.52], wood: [0.62, 0.47, 0.46], deck: [0.66, 0.52, 0.53], frame: [0.17, 0.18, 0.25], dark: [0.035, 0.04, 0.06], steel: [0.5, 0.54, 0.66], unit: [0.48, 0.52, 0.64], crate: [0.42, 0.38, 0.45], soil: [0.05, 0.04, 0.05], leaf: [0.62, 0.72, 0.78], teams: [rgb(0x7a2a10), rgb(0x0d3f66)], shops: [rgb(0x5a2410), rgb(0x3c1050), rgb(0x0d4437)], cans: [rgb(0x10232f), rgb(0x3a1230)] };
const PINK = [2.7, 0.22, 1.25], CYAN = [0.12, 1.75, 2.3], AMBER = [2.6, 1.25, 0.3], EMBER = [2.6, 0.75, 0.18], TIDE = [0.2, 1.2, 2.5], WARM = [1.2, 0.78, 0.36];

/** A wall covered in plants: patches of different leaves on a loose grid. */
function living(kit, face, at, u0, u1, v0, v1, seed, col = [1, 1, 1], gap = 0.42) {
  const b = kit.b('leaf'), r = dice(seed), s = face === 'Z' || face === 'X' ? 1 : -1, z = face === 'Z' || face === 'z', n = z ? V(0, 0, s) : V(s, 0, 0), kinds = ['hedge', 'hedge', 'vine', 'flowers', 'broad', 'hedge', 'magenta', 'vine'];
  for (let u = u0 + gap / 2; u < u1; u += gap) for (let v = v0 + gap / 2; v < v1; v += gap) {
    const a = u + r(-0.14, 0.14), c = v + r(-0.14, 0.14), d = at + s * r(0.05, 0.17), k = Math.floor((Math.sin(a * 1.1 + seed) + Math.sin(c * 1.7 + a * 0.6 + seed * 2) + 2) / 4 * 7.99), cell = kinds[k], f = n.clone().add(V(r(-0.45, 0.45), r(-0.2, 0.6), r(-0.45, 0.45))).normalize();
    card(b, z ? V(a, c, d) : V(d, c, a), f, (cell === 'hedge' || cell === 'broad' ? 0.74 : 0.62) * r(0.85, 1.15), cell === 'vine' || cell === 'flowers' ? r(-0.4, 0.4) : r(0, 6.28), cell, times(col, r(0.85, 1.08)), n.clone().add(V(0, 0.6, 0)).normalize(), 0.35);
  }
}

function draw(kit, level, day) {
  const C = day ? DAY : NIGHT, P = kit.b('paint'), G = kit.b('gloss'), WD = kit.b('wood'), WL = kit.b(day ? 'plaster' : 'concrete'), ST = kit.b('steel'), PN = kit.b('panel'), glow = kit.b('glow', { lit: false }), glass = kit.b('glass', { lit: false }), S = day ? kit.b('sign', { cast: false }) : kit.b('neon', { lit: false }), LV = day ? [1, 1, 1] : [1.5, 1.5, 1.5];
  const led = (x0, y0, z0, x1, y1, z1, c) => { if (!day) glow.box(x0, y0, z0, x1, y1, z1, 0, c); }, sign = (face, at, u, v, w, h, name, k = LV) => board(S, face, at, u, v, w, h, pic(name), k);
  /** Bright line around the outline of a box, at height y. */
  const ring = (b, y, c, t = 0.035, e = 0.012) => { led(b.x0 - e, y, b.z0 - e, b.x1 + e, y + t, b.z0, c); led(b.x0 - e, y, b.z1, b.x1 + e, y + t, b.z1 + e, c); led(b.x0 - e, y, b.z0, b.x0, y + t, b.z1, c); led(b.x1, y, b.z0, b.x1 + e, y + t, b.z1, c); };
  /** Upright wooden slats on a wall. */
  const slats = (face, at, u0, u1, v0, v1, d = 0.04, gap = 0.16, col = C.wood) => { const put = onWall(face, at), n = Math.round((u1 - u0) / gap); for (let i = 0; i < n; i++) { const u = u0 + (u1 - u0) * (i + 0.5) / n; put(WD, u - gap * 0.33, v0, 0, u + gap * 0.33, v1, d, times(col, 0.86 + ((i * 7) % 5) * 0.045)); } };

  const draws = {
    parapet(b) {
      const L = b.axis === 'x', e = 0.05, n = Math.round((L ? b.w : b.d) / 2.4), len = L ? b.w : b.d, q = (B, u0, y0, d, u1, y1, col, o = O) => (L ? B.box(u0, y0, b.z - d, u1, y1, b.z + d, 1, col, o) : B.box(b.x - d, y0, u0, b.x + d, y1, u1, 1, col, o)), a0 = L ? b.x0 : b.z0;
      WL.box(b.x0, 0, b.z0, b.x1, 1.1, b.z1, 4, C.wall, { step: 3 }); WD.box(b.x0 - (L ? 0 : e), 1.1, b.z0 - (L ? e : 0), b.x1 + (L ? 0 : e), 1.17, b.z1 + (L ? e : 0), 2, C.wood, { ...O, cast: true });
      q(glass, a0, 1.24, 0.012, a0 + len, 1.94, C.frame); q(P, a0, 1.94, 0.035, a0 + len, 1.99, C.frame, { ...O, cast: true }); for (let k = 0; k <= n; k++) { const u = a0 + 0.04 + (len - 0.08) * k / n; q(P, u - 0.025, 1.17, 0.03, u + 0.025, 1.94, C.frame, { ...O, cast: true }); }
      const s = L ? -Math.sign(b.z) : -Math.sign(b.x), i = (L ? b.z : b.x) + s * 0.3, j = i + s * 0.03, c = L ? CYAN : PINK; L ? led(b.x0, 0.98, Math.min(i, j), b.x1, 1.02, Math.max(i, j), c) : led(Math.min(i, j), 0.98, b.z0, Math.max(i, j), 1.02, b.z1, c);
    },
    deck(b) {
      WL.box(b.x0, b.y0, b.z0, b.x1, b.y1 - 0.05, b.z1, 4, C.wall, { skip: 'Y' }); WD.box(b.x0 - 0.04, b.y1 - 0.05, b.z0 - 0.04, b.x1 + 0.04, b.y1, b.z1 + 0.04, 2, C.deck); ring(b, b.y0 + 0.05, CYAN, 0.05);
      for (const x of [-5.6, -2.9, 2.9, 5.6]) for (const z of [-3.4, 0, 3.4]) { P.cyl(x, b.y0 - 0.05, z, 0.24, 0.05, C.frame, { seg: 16, cast: false }); glow.cyl(x, b.y0 - 0.056, z, 0.18, 0.01, day ? [1.25, 1.15, 0.95] : AMBER, { seg: 14 }); }
      if (day) for (const [x0, z0, x1, z1] of [[-5.3, -4.1, -2.5, 3.2], [2.5, -3.2, 5.3, 4.1]]) { const T = kit.b('turf'); T.box(x0, b.y1, z0, x1, b.y1 + 0.015, z1, 3, [1, 1, 1], { ...O, fine: true }); P.box(x0 - 0.05, b.y1, z0 - 0.05, x1 + 0.05, b.y1 + 0.012, z1 + 0.05, 1, C.frame, O); }
    },
    core(b) { // lift shaft wrapped in plants (day) or light (night)
      WL.box(b.x0, 0, b.z0, b.x1, b.y1, b.z1, 4, day ? [0.3, 0.42, 0.24] : C.wall); for (const x of [b.x0 - 0.03, b.x1 - 0.13]) for (const z of [b.z0 - 0.03, b.z1 - 0.13]) P.box(x, 0, z, x + 0.16, b.y1, z + 0.16, 1, C.frame, O);
      for (const f of ['X', 'x']) { const at = f === 'X' ? b.x1 : b.x0, put = onWall(f, at); put(P, -0.86, 0, 0, 0.86, 2.24, 0.05, C.frame); for (const s of [-1, 1]) put(ST, s > 0 ? 0.012 : -0.74, 0.04, 0.05, s > 0 ? 0.74 : -0.012, 2.1, 0.07, times(C.steel, 0.9)); put(P, 1, 1.02, 0, 1.14, 1.3, 0.04, C.dark); put(glow, 1.04, 1.12, 0.04, 1.1, 1.18, 0.05, day ? [0.3, 1.5, 0.6] : CYAN); sign(f, at + (f === 'X' ? 0.056 : -0.056), 0, 2.36, 0.62, 0.21, 'lift', day ? times(C.frame, 1) : LV); if (day) sign(f, at + (f === 'X' ? 0.03 : -0.03), 0, 2.36, 0.66, 0.22, 'lift', [0.12, 0.35, 0.45]); }
      for (const f of ['Z', 'z']) { const at = f === 'Z' ? b.z1 : b.z0; if (day) living(kit, f, at, -1.42, 1.42, 0.15, 2.5, f === 'Z' ? 3 : 9, C.leaf); else { const put = onWall(f, at); for (let k = 0; k < 6; k++) put(glow, -1.2 + k * 0.46, 0.2, 0, -1.1 + k * 0.46, 2.3, 0.02, k % 2 ? CYAN : times(CYAN, 0.35)); } }
      if (day) for (const [f, u] of [['X', -1.28], ['X', 1.36], ['x', -1.28], ['x', 1.36]]) living(kit, f, f === 'X' ? b.x1 : b.x0, u - 0.2, u + 0.2, 1.4, 2.5, u + 5, C.leaf);
    },
    projector(b) { // the heart of the deck: a giant cherry tree, or the dragon's hologram projector
      if (day) {
        WL.box(b.x0 + 0.06, b.y0, b.z0 + 0.06, b.x1 - 0.06, b.y1 - 0.08, b.z1 - 0.06, 4, C.wall); for (const f of ['X', 'x', 'Z', 'z']) slats(f, f === 'X' ? b.x1 - 0.06 : f === 'x' ? b.x0 + 0.06 : f === 'Z' ? b.z1 - 0.06 : b.z0 + 0.06, -1.6, 1.6, b.y0 + 0.05, b.y1 - 0.12, 0.04, 0.2);
        for (const [x0, z0, x1, z1] of [[b.x0, b.z0, b.x1, b.z0 + 0.5], [b.x0, b.z1 - 0.5, b.x1, b.z1], [b.x0, b.z0 + 0.5, b.x0 + 0.5, b.z1 - 0.5], [b.x1 - 0.5, b.z0 + 0.5, b.x1, b.z1 - 0.5]]) WD.box(x0, b.y1 - 0.08, z0, x1, b.y1, z1, 2, C.wood); kit.b('turf').box(b.x0 + 0.5, b.y1 - 0.07, b.z0 + 0.5, b.x1 - 0.5, b.y1 - 0.01, b.z1 - 0.5, 3, [1, 1, 1], { ...O, fine: true });
        const top = tree(kit, 0, b.y1 - 0.05, 0, { h: 3.4, r: 3.1, n: 190, size: 1.35, cell: 'blossom', seed: 3, thick: 2.6, flat: 0.55, shade: [0.62, 0.36, 0.42] }); for (const [x, z, y, r, n] of [[2.7, 0.8, 0.1, 1.9, 90], [-2.5, 1.5, 0.3, 1.9, 90], [-1.2, -2.7, 0, 1.8, 80], [1.6, -2.2, 0.8, 1.7, 80]]) crown(kit, top.x + x, top.y + y, top.z + z, r, r * 0.55, { n, size: 1.15, cell: 'blossom', seed: n + x, shade: [0.62, 0.36, 0.42] });
        bed(kit, b.x0 + 0.55, b.z0 + 0.55, b.x1 - 0.55, b.z1 - 0.55, b.y1 - 0.02, { cell: 'flowers', h: 0.3, gap: 0.46, seed: 8 });
      } else {
        P.box(b.x0, b.y0, b.z0, b.x1, b.y1 - 0.14, b.z1, 1, C.frame); P.box(b.x0 + 0.12, b.y1 - 0.14, b.z0 + 0.12, b.x1 - 0.12, b.y1, b.z1 - 0.12, 1, C.dark); ring(b, b.y0 + 0.5, CYAN, 0.05); ring(b, b.y0 + 0.06, PINK, 0.04);
        for (const [r, c] of [[1.36, CYAN], [0.98, PINK], [0.5, [0.8, 2.4, 2.8]]]) glow.geo(new THREE.TorusGeometry(r, 0.045, 6, 40), mat4(0, b.y1 + 0.005, 0, Math.PI / 2), c); glow.cyl(0, b.y1, 0, 0.3, 0.03, [0.9, 2.4, 2.8], { seg: 20 });
      }
    },
    pillar(b) { WL.box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, 4, C.wall, { skip: 'y' }); for (const [y0, y1] of [[b.y0, b.y0 + 0.12], [b.y1 - 0.1, b.y1]]) P.box(b.x0 - 0.05, y0, b.z0 - 0.05, b.x1 + 0.05, y1, b.z1 + 0.05, 1, C.frame, O); for (const x of [b.x0 - 0.012, b.x1]) led(x, 0.2, b.z - 0.03, x + 0.012, b.y1 - 0.2, b.z + 0.03, b.y1 > 3 ? PINK : CYAN); },
    stair(b) { const f = b.flip ? 1 : -1, x = f > 0 ? b.x1 : b.x0; WL.box(b.x0, 0, b.z0, b.x1, b.y1 - 0.05, b.z1, 4, C.wall, { skip: 'Y' }); WD.box(b.x0 - 0.02, b.y1 - 0.05, b.z0 - 0.02, b.x1 + 0.02, b.y1, b.z1 + 0.02, 2, C.deck, { fine: false }); led(Math.min(x, x + f * 0.03), b.y1 - 0.075, b.z0 + 0.05, Math.max(x, x + f * 0.03), b.y1 - 0.05, b.z1 - 0.05, PINK); },
    planter(b, i) {
      const L = b.w > b.d, wood = i % 2 === 0; (wood ? WD : WL).box(b.x0, b.y0, b.z0, b.x1, b.y1 - 0.06, b.z1, wood ? 2 : 4, wood ? C.wood : C.wall, { skip: 'Y' }); if (wood) for (const x of [b.x0 - 0.01, b.x1 - 0.07]) for (const z of [b.z0 - 0.01, b.z1 - 0.07]) P.box(x, b.y0, z, x + 0.08, b.y1 - 0.06, z + 0.08, 1, C.frame, O);
      P.box(b.x0 - 0.03, b.y1 - 0.06, b.z0 - 0.03, b.x1 + 0.03, b.y1, b.z1 + 0.03, 1, C.frame, { fine: true, grime: false }); P.box(b.x0 + 0.08, b.y1, b.z0 + 0.08, b.x1 - 0.08, b.y1 + 0.004, b.z1 - 0.08, 1, C.soil, { ...O, fine: true }); ring(b, b.y1 - 0.1, i % 3 ? PINK : CYAN, 0.03);
      const k = i % 3, len = L ? b.w : b.d; if (k === 1) for (let u = -len / 2 + 0.32; u < len / 2 - 0.1; u += 0.42) crown(kit, L ? b.x + u : b.x, b.y1 + 0.2, L ? b.z : b.z + u, 0.36, 0.3, { n: 12, size: 0.5, cell: 'hedge', seed: i + u, col: C.leaf, shade: false, sway: 0.3 }); else bed(kit, b.x0 + 0.08, b.z0 + 0.08, b.x1 - 0.08, b.z1 - 0.08, b.y1, { cell: k ? 'grass' : 'flowers', h: k ? 0.5 : 0.42, gap: 0.3, seed: i, col: C.leaf });
      if (b.tree) for (const u of len > 3.5 ? [-0.3, 0.3] : [0]) tree(kit, L ? b.x + u * len : b.x, b.y1 - 0.05, L ? b.z : b.z + u * len, { h: 2.1, r: 1.35, n: 74, size: 0.9, seed: i + u * 10, cell: i % 5 === 0 ? 'olive' : 'blossom', shade: i % 5 ? [0.6, 0.35, 0.4] : undefined, col: day ? undefined : [0.95, 0.75, 0.9] });
    },
    crate(b) { if (day) return kit.b('crate').box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, 0); PN.box(b.x0 + 0.04, b.y0, b.z0 + 0.04, b.x1 - 0.04, b.y1 - 0.03, b.z1 - 0.04, 4, C.unit); const q = 0.12; for (const x of [b.x0, b.x1 - q]) for (const z of [b.z0, b.z1 - q]) P.box(x, b.y0, z, x + q, b.y1, z + q, 1, C.dark, O); for (const y of [b.y0, b.y1 - q]) { for (const z of [b.z0, b.z1 - q]) P.box(b.x0, y, z, b.x1, y + q, z + q, 1, C.dark, O); for (const x of [b.x0, b.x1 - q]) P.box(x, y, b.z0, x + q, y + q, b.z1, 1, C.dark, O); } for (const z of [b.z0 - 0.004, b.z1 - 0.004]) led(b.x0 + 0.2, b.y1 * 0.5, z, b.x1 - 0.2, b.y1 * 0.5 + 0.03, z + 0.008, AMBER); },
    hut(b, i) { // stair house at each base
      const f = b.x < 0 ? 'X' : 'x', at = b.x < 0 ? b.x1 : b.x0, s = b.x < 0 ? 1 : -1, put = onWall(f, at), T = C.teams[b.x < 0 ? 0 : 1], N = b.x < 0 ? EMBER : TIDE, back = onWall(b.x < 0 ? 'x' : 'X', b.x < 0 ? b.x0 : b.x1);
      WL.box(b.x0, 0, b.z0, b.x1, 3, b.z1, 4, C.wall); P.box(b.x0 - 0.28, 3, b.z0 - 0.28, b.x1 + 0.28, 3.16, b.z1 + 0.28, 1, C.frame, { fine: true }); ring({ x0: b.x0 - 0.28, x1: b.x1 + 0.28, z0: b.z0 - 0.28, z1: b.z1 + 0.28 }, 3.06, N, 0.05);
      const win = (q, u, w, v0 = 0.55, v1 = 2.3) => { q(P, u - w / 2 - 0.07, v0 - 0.07, 0, u + w / 2 + 0.07, v1 + 0.07, 0.05, C.frame); q(day ? G : glow, u - w / 2, v0, 0.05, u + w / 2, v1, 0.062, day ? [0.05, 0.12, 0.15] : WARM); for (let k = 1; k < 3; k++) q(P, u - w / 2 + w * k / 3 - 0.02, v0, 0.05, u - w / 2 + w * k / 3 + 0.02, v1, 0.075, C.frame); };
      win(put, -2.45, 1.7); win(put, 2.45, 1.7); put(P, -0.92, 0, 0, 0.92, 2.3, 0.06, C.frame); for (const k of [-1, 1]) { put(day ? G : glow, k > 0 ? 0.03 : -0.82, 0.08, 0.06, k > 0 ? 0.82 : -0.03, 2.2, 0.075, day ? [0.05, 0.12, 0.15] : times(WARM, 0.8)); put(G, k * 0.1 - 0.018, 0.9, 0.075, k * 0.1 + 0.018, 1.4, 0.11, [0.8, 0.8, 0.78]); }
      put(P, -1.5, 2.42, 0, 1.5, 2.94, 0.07, T); sign(f, at + s * 0.075, 0, 2.68, 2.5, 0.43, b.x < 0 ? 'team0' : 'team1'); for (const u of [-2.4, 0, 2.4]) win(back, u, 1.5);
      for (const q of ['Z', 'z']) slats(q, q === 'Z' ? b.z1 : b.z0, b.x0 + 0.08, b.x1 - 0.08, 0.1, 2.9);
      for (let k = 0; k < 4; k++) { const z = b.z - 2.55 + k * 1.7; G.geo(new THREE.BoxGeometry(1.7, 0.05, 1.5), mat4(b.x - s * 0.5, 3.5, z, 0, 0, s * 0.3), [0.015, 0.035, 0.09]); for (const u of [-0.45, 0.45]) P.geo(new THREE.BoxGeometry(0.04, 0.05, 1.52), mat4(b.x - s * 0.5, 3.502, z, 0, 0, s * 0.3).multiply(mat4(u, 0.012, 0)), [0.6, 0.62, 0.64], { cast: false }); P.box(b.x - s * 0.5 - 0.04, 3.16, z - 0.04, b.x - s * 0.5 + 0.04, 3.48, z + 0.04, 1, C.frame, O); }
      if (day) { for (const z of [b.z0, b.z + 1.7]) drape(kit, [at + s * 0.27, 3.1, z], [0, 0, 1], b.d / 2 - 1.7, 0.7, [s, 0, 0], { cell: 'vine', seed: i + z, dense: 0.9, size: 0.6 }); bed(kit, at - s * 0.9 - 0.3, b.z0 + 0.2, at - s * 0.9 + 0.3, b.z1 - 0.2, 3.16, { cell: 'flowers', h: 0.5, gap: 0.36, seed: i }); }
    },
    signwall(b, i) {
      if (!b.sign) {
        const cx = day ? 0.12 : 0; WL.box(b.x0 + cx, 0, b.z0 + 0.02, b.x1 - cx, 3.5, b.z1 - 0.02, 4, day ? [0.13, 0.24, 0.08] : C.wall); for (const z of [b.z0, b.z1 - 0.2]) P.box(b.x0, 0, z, b.x1, 3.6, z + 0.2, 1, C.frame, { grime: false }); P.box(b.x0, 3.45, b.z0, b.x1, 3.6, b.z1, 1, C.frame, { fine: true }); P.box(b.x0, 0, b.z0, b.x1, 0.22, b.z1, 1, C.frame, { grime: true });
        for (const f of ['X', 'x']) { const s = f === 'X' ? 1 : -1, at = f === 'X' ? b.x1 : b.x0, n = b.flip ? 'wall1' : 'wall0'; if (day) { living(kit, f, at - s * 0.12, b.z0 + 0.2, b.z1 - 0.2, 0.22, 3.45, i * 2 + s, C.leaf, 0.36); sign(f, at + s * 0.2, b.z, 1.88, 5, 2.81, n, [1, 1, 1]); } else { sign(f, at + s * 0.02, b.z, 1.83, 5.9, 3.2, n); } }
      } else {
        WL.box(b.x0, 0, b.z0, b.x1, b.y1 - 0.06, b.z1, 4, C.wall); WD.box(b.x0 - 0.04, b.y1 - 0.06, b.z0 - 0.04, b.x1 + 0.04, b.y1, b.z1 + 0.04, 2, C.wood); ring(b, b.y1 - 0.12, b.flip ? CYAN : PINK, 0.035);
        for (const f of ['Z', 'z']) { const s = f === 'Z' ? 1 : -1, at = f === 'Z' ? b.z1 : b.z0; onWall(f, at)(P, b.x - 2.34, 0.16, 0, b.x + 2.34, 2.27, 0.03, C.frame); sign(f, at + s * 0.034, b.x, 1.215, 4.56, 1.99, b.flip ? 'side1' : 'side0'); }
      }
    },
    walk(b) {
      const g = kit.b('grate'); if (day) { WD.box(b.x0, b.y1 - 0.06, b.z0, b.x1, b.y1, b.z1, 2, C.deck); P.box(b.x0 + 0.04, b.y0, b.z0 + 0.04, b.x1 - 0.04, b.y1 - 0.06, b.z1 - 0.04, 1, C.frame, { skip: 'Y' }); } else { g.box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, 1.2, C.steel); ring(b, b.y0 + 0.08, CYAN, 0.04); }
      for (let x = b.x0 + 0.6; x < b.x1; x += 1.72) P.box(x, b.y0 - 0.1, b.z0 + 0.1, x + 0.1, b.y0, b.z1 - 0.1, 1, C.frame, O);
    },
    billboard(b) {
      const f = b.z < 0 ? 'Z' : 'z', s = b.z < 0 ? 1 : -1, at = b.z < 0 ? b.z1 : b.z0, back = b.z < 0 ? b.z0 : b.z1, put = onWall(f, at); P.box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, 1, C.frame, { fine: true }); sign(f, at + s * 0.02, b.x, (b.y0 + b.y1) / 2, 14.7, 4.05, b.flip ? 'wide1' : 'wide0');
      for (let x = b.x0 + 1.5; x < b.x1; x += 3) { ST.box(x - 0.06, b.y0, Math.min(back, back - s * 0.9), x + 0.06, b.y1 - 0.4, Math.max(back, back - s * 0.9), 2, C.steel, { ...O, skip: '' }); P.geo(new THREE.BoxGeometry(0.05, 0.05, 1.1), mat4(x, b.y1 + 0.25, at + s * 0.5, -s * 0.3), C.frame, { cast: false }); put(P, x - 0.28, b.y1 + 0.34, 0.95, x + 0.28, b.y1 + 0.44, 1.15, C.dark); put(glow, x - 0.22, b.y1 + 0.32, 0.98, x + 0.22, b.y1 + 0.342, 1.12, day ? [1.2, 1.15, 1] : AMBER); }
    },
    glass(b) { glass.box(b.x0, b.y0 + 0.06, b.z - 0.015, b.x1, b.y1 - 0.05, b.z + 0.015); P.box(b.x0, b.y1 - 0.05, b.z - 0.035, b.x1, b.y1, b.z + 0.035, 1, C.frame, { ...O, cast: true }); for (const k of [0, 0.5, 1]) { const x = b.x0 + 0.03 + (b.w - 0.06) * k; P.box(x - 0.03, b.y0, b.z - 0.04, x + 0.03, b.y1 - 0.05, b.z + 0.04, 1, C.frame, { ...O, cast: true }); } led(b.x0, b.y1, b.z - 0.02, b.x1, b.y1 + 0.012, b.z + 0.02, CYAN); },
    hvac(b, i) {
      const tall = b.h > 2, e = 0.06; P.box(b.x0, 0, b.z0, b.x1, 0.14, b.z1, 1, C.dark, { fine: false }); PN.box(b.x0 + e, 0.14, b.z0 + e, b.x1 - e, b.y1 - 0.06, b.z1 - e, 4, C.unit, { skip: 'Y' }); P.box(b.x0, b.y1 - 0.06, b.z0, b.x1, b.y1, b.z1, 1, C.frame, { fine: true });
      for (const x of [b.x0, b.x1 - 0.1]) for (const z of [b.z0, b.z1 - 0.1]) P.box(x, 0.14, z, x + 0.1, b.y1 - 0.06, z + 0.1, 1, C.frame, O);
      if (day && tall) { for (const f of ['Z', 'z']) slats(f, f === 'Z' ? b.z1 - e : b.z0 + e, b.x0 + 0.14, b.x1 - 0.14, 0.24, b.y1 - 0.14); } else for (const f of ['Z', 'z']) { const put = onWall(f, f === 'Z' ? b.z1 - e : b.z0 + e); for (let k = 0; k < Math.floor((b.h - 0.5) / 0.13); k++) put(P, b.x0 + 0.3, 0.3 + k * 0.13, 0, b.x0 + b.w * 0.62, 0.37 + k * 0.13, 0.035, C.dark); put(P, b.x1 - b.w * 0.28, 0.35, 0, b.x1 - 0.25, b.h - 0.3, 0.02, times(C.unit, 0.8)); put(glow, b.x1 - 0.45, b.h - 0.45, 0.02, b.x1 - 0.39, b.h - 0.39, 0.03, day ? [0.2, 1.3, 0.5] : i % 2 ? PINK : CYAN); }
      const fans = b.w > 3.2 ? [-0.24, 0.24] : [0], r = Math.min(b.d * 0.38, b.w * 0.2 + 0.25); for (const k of fans) { const x = b.x + k * b.w; P.cyl(x, b.y1, b.z, r + 0.07, 0.03, times(C.unit, 0.9), { seg: 24, cast: false }); P.cyl(x, b.y1 + 0.03, b.z, r, 0.004, C.dark, { seg: 24, cast: false }); for (let q = 0; q < 5; q++) P.geo(new THREE.BoxGeometry(r * 0.86, 0.004, r * 0.26), mat4(x, b.y1 + 0.038, b.z, 0, q * 1.2566, 0).multiply(mat4(r * 0.48, 0, 0)), times(C.steel, 0.6), { cast: false }); for (const q of [0.35, 0.68, 1]) P.geo(new THREE.TorusGeometry(r * q, 0.014, 4, 24), mat4(x, b.y1 + 0.05, b.z, Math.PI / 2), C.steel, { cast: false }); P.cyl(x, b.y1 + 0.03, b.z, 0.1, 0.03, C.steel, { seg: 10, cast: false }); }
    },
    duct(b) { ST.box(b.x0, b.y0 + 0.12, b.z0, b.x1, b.y1, b.z1, 2, C.steel); P.box(b.x0 + 0.1, 0, b.z0 + 0.08, b.x1 - 0.1, 0.12, b.z1 - 0.08, 1, C.dark, O); for (let x = b.x0; x <= b.x1 + 0.01; x += b.w / 4) ST.box(x - 0.035, b.y0 + 0.1, b.z0 - 0.03, x + 0.035, b.y1 + 0.02, b.z1 + 0.03, 2, times(C.steel, 0.85), O); },
    rack(b, i) { // glasshouse full of pots, or a wall of servers
      const e = 0.05; for (const x of [b.x0, b.x1 - 0.09]) for (const z of [b.z0, b.z1 - 0.09]) P.box(x, 0, z, x + 0.09, b.y1, z + 0.09, 1, C.frame); P.box(b.x0, b.y1 - 0.09, b.z0, b.x1, b.y1, b.z1, 1, C.frame, { fine: true });
      if (day) {
        WD.box(b.x0, 0, b.z0, b.x1, 0.42, b.z1, 2, C.wood); WL.box(b.x0 + 0.55, 0.42, b.z0 + 0.55, b.x1 - 0.55, b.y1 - 0.09, b.z1 - 0.55, 4, C.wall); const r = dice(i + 31), pot = (x, y, z) => { P.cyl(x, y, z, 0.1, 0.17, r.pick([[0.72, 0.3, 0.16], [0.9, 0.88, 0.82], [0.12, 0.42, 0.45]]), { seg: 8, top: 0.13, cast: false }); crown(kit, x, y + 0.32, z, 0.17, 0.19, { n: 7, size: 0.32, cell: r.pick(['flowers', 'broad', 'hedge', 'vine', 'marigold', 'magenta']), seed: x * 7 + y + z, shade: false, sway: 0.1 }); };
        for (const y of [0.42, 1.08, 1.72]) { if (y > 0.5) for (const [x0, z0, x1, z1] of [[b.x0 + e, b.z0 + e, b.x1 - e, b.z0 + 0.55], [b.x0 + e, b.z1 - 0.55, b.x1 - e, b.z1 - e], [b.x0 + e, b.z0 + 0.55, b.x0 + 0.55, b.z1 - 0.55], [b.x1 - 0.55, b.z0 + 0.55, b.x1 - e, b.z1 - 0.55]]) WD.box(x0, y - 0.04, z0, x1, y, z1, 2, C.wood, O); for (let x = b.x0 + 0.3; x < b.x1 - 0.1; x += 0.45) for (const z of [b.z0 + 0.3, b.z1 - 0.3]) pot(x, y, z); for (let z = b.z0 + 0.78; z < b.z1 - 0.6; z += 0.45) for (const x of [b.x0 + 0.3, b.x1 - 0.3]) pot(x, y, z); }
        for (const x of [b.x0 + 0.02, b.x1 - 0.03]) glass.box(x, 0.42, b.z0 + 0.09, x + 0.01, b.y1 - 0.09, b.z1 - 0.09); for (const z of [b.z0 + 0.02, b.z1 - 0.03]) glass.box(b.x0 + 0.09, 0.42, z, b.x1 - 0.09, b.y1 - 0.09, z + 0.01); for (const x of [b.x0, b.x1 - 0.05]) for (const k of [1 / 3, 2 / 3]) P.box(x, 0.42, b.z0 + b.d * k - 0.025, x + 0.05, b.y1 - 0.09, b.z0 + b.d * k + 0.025, 1, C.frame, O);
      } else {
        PN.box(b.x0 + e, 0, b.z0 + e, b.x1 - e, b.y1 - 0.09, b.z1 - e, 4, C.dark); const r = dice(i + 7); for (const f of ['X', 'x']) { const put = onWall(f, f === 'X' ? b.x1 - e : b.x0 + e); for (let k = 0; k < 11; k++) for (let u = 0; u < 3; u++) { const z = b.z0 + 0.2 + u; put(P, z, 0.2 + k * 0.19, 0, z + 0.86, 0.34 + k * 0.19, 0.03, times(C.unit, 0.5)); for (let q = 0; q < 5; q++) if (r() > 0.4) put(glow, z + 0.06 + q * 0.06, 0.25 + k * 0.19, 0.03, z + 0.09 + q * 0.06, 0.28 + k * 0.19, 0.035, r.pick([CYAN, CYAN, PINK, [0.3, 2, 0.6]])); } }
      }
    },
    stall(b, i) { // little shop: counter, a lit window full of goods, sign and awning
      const k = b.sign - 3, f = Math.abs(b.z) > 18 ? (b.z > 0 ? 'z' : 'Z') : b.z > 0 ? 'Z' : 'z', s = f === 'Z' ? 1 : -1, at = s > 0 ? b.z1 : b.z0, bk = s > 0 ? b.z0 : b.z1, T = C.shops[k], z = (d0, d1) => [at - s * d0, at - s * d1].sort((p, q) => p - q), q = (B, x0, y0, d0, x1, y1, d1, col, o) => { const [a, c] = z(d0, d1); B.box(b.x + x0, y0, a, b.x + x1, y1, c, B === WD ? 2 : 1, col, o); }, w = b.w / 2, D = 1.15;
      q(WL, -w, 0, 0.05, w, 1, b.d, C.wall); slats(f, at - s * 0.05, b.x - w + 0.04, b.x + w - 0.04, 0.06, 0.94, 0.045, 0.17, k === 1 ? [0.92, 0.95, 0.9] : C.wood); q(WD, -w, 1, -0.14, w, 1.07, D, C.wood, { grime: false }); for (const [sf, sx] of [['X', b.x1], ['x', b.x0]]) { const put = onWall(sf, sx), [a, c] = z(0.35, b.d - 0.3); if (day) { for (let u = a; u <= c + 0.01; u += (c - a) / 5) put(WD, u - 0.025, 0.2, 0, u + 0.025, 2.1, 0.03, C.wood); for (let v = 0.35; v < 2.1; v += 0.38) put(WD, a - 0.05, v, 0.03, c + 0.05, v + 0.045, 0.05, C.wood); living(kit, sf, sx, a + 0.05, c - 0.05, 0.25, 1.5 + (i % 3) * 0.2, i + sx, C.leaf, 0.4); } else { put(P, a, 0.5, 0, c, 2, 0.03, C.dark); for (let v = 0; v < 5; v++) put(glow, a + 0.12, 0.68 + v * 0.27, 0.03, c - 0.12, 0.72 + v * 0.27, 0.045, [AMBER, PINK, [0.3, 2, 1]][k]); } } q(WL, -w, 1, D, w, 2.24, b.d, C.wall, { skip: 'y', grime: false }); for (const x of [-w, w - 0.12]) q(WL, x, 1.07, 0, x + 0.12, 2.24, D, C.wall, { grime: false }); q(P, -w, 2.24, 0, w, b.y1, b.d, T, { fine: true, grime: false }); q(P, -w - 0.05, b.y1, -0.05, w + 0.05, b.y1 + 0.09, b.d + 0.05, C.frame, { fine: true, grime: false });
      { const [a, c] = z(0.01, 0.02); glass.box(b.x - w + 0.12, 1.07, a, b.x + w - 0.12, 2.24, c); } q(P, -0.025, 1.07, 0, 0.025, 2.24, 0.05, C.frame, O); if (!day) q(glow, -w + 0.14, 1.12, D - 0.02, w - 0.14, 2.2, D, times(k === 1 ? [1.2, 0.35, 1.6] : [1.5, 0.95, 0.42], 0.55));
      sign(f, at + s * 0.012, b.x, 2.47, 2.7, 0.44, 'shop' + k); const bf = f === 'Z' ? 'z' : 'Z'; onWall(bf, bk)(P, b.x - 1.5, 1.2, 0, b.x + 1.5, 2.3, 0.03, C.frame); sign(bf, bk - s * 0.034, b.x, 1.75, 2.86, 1.02, 'menu' + k); awning(kit, f, at, b.x - w - 0.1, b.x + w + 0.1, 2.3, 1.15, 0.3, day ? T : times(T, 1.6), day ? [0.97, 0.96, 0.92] : [0.3, 0.3, 0.36]);
      for (const x of [-1, 1]) { q(P, x - 0.01, 1.95, 0.5, x + 0.01, 2.24, 0.52, C.dark, O); glow.ball(b.x + x, 1.93, (z(0.5, 0.52)[0]), 0.085, day ? [1.3, 1.15, 0.85] : AMBER, { seg: 10, rows: 7 }); }
      const r = dice(i + 3), Z = d => at - s * d, base = 1.07; q(WD, -w + 0.12, 1.55, 0.78, w - 0.12, 1.59, D, C.wood, O);
      for (let x = -1.42; x < 1.45; x += 0.2) for (const [y, d] of [[base, 0.3], [base, 0.62], [1.59, 0.96]]) { // goods on the counter and the shelf behind it
        const X = b.x + x + r(-0.02, 0.02), n = Math.round((x + 1.42) / 0.2); if (Math.abs(x) < 0.06 && d < 0.5) continue;
        if (day && k === 0) { if (y > 1.3) { const c = r.pick([[0.95, 0.42, 0.05], [0.9, 0.12, 0.1], [0.5, 0.75, 0.12], [0.95, 0.75, 0.1]]); G.cyl(X, y, Z(d), 0.055, 0.2, c, { seg: 10, cast: false }); G.cyl(X, y + 0.2, Z(d), 0.022, 0.08, [0.95, 0.95, 0.92], { seg: 8, cast: false }); } else { const c = [[0.95, 0.45, 0.04], [0.55, 0.78, 0.1], [0.92, 0.14, 0.08], [0.98, 0.78, 0.08]][Math.floor(n / 4) % 4]; for (const [u, v] of [[-0.05, 0], [0.05, 0], [0, 0.09]]) G.ball(X + u, y + 0.06 + v, Z(d) + r(-0.04, 0.04), 0.066, c, { seg: 8, rows: 6, cast: false }); } }
        else if (day && k === 1) { if (n % 2) continue; P.cyl(X, y, Z(d), 0.09, 0.2, r.pick([[0.75, 0.78, 0.78], [0.2, 0.5, 0.55], [0.85, 0.45, 0.2]]), { seg: 9, top: 0.12, cast: false }); crown(kit, X, y + 0.33, Z(d), 0.17, 0.15, { n: 8, size: 0.32, cell: r.pick(['flowers', 'magenta', 'marigold', 'blossom', 'flowers']), seed: X * 9 + y, shade: false, sway: 0 }); }
        else if (k === 1) { if (n % 5 || y > 1.3 || d > 0.5) continue; P.box(X, y, Z(0.7) - 0.25, X + 0.8, 1.98, Z(0.7) + 0.25, 1, C.dark, O); const [a, c] = z(0.44, 0.45); glow.box(X + 0.06, 1.42, a, X + 0.74, 1.86, c, 0, r.pick([[0.3, 1.8, 2.2], [2.2, 0.4, 1.5], [0.5, 2, 0.7]])); for (let u = 0; u < 4; u++) glow.ball(X + 0.16 + u * 0.16, 1.27, Z(0.42), 0.032, r.pick([PINK, CYAN, AMBER]), { seg: 6, rows: 5 }); }
        else if (k === 0) { if (y > 1.3) G.cyl(X, y, Z(d), 0.05, 0.22, r.pick([[0.5, 0.06, 0.04], [0.1, 0.05, 0.03], [0.6, 0.4, 0.1]]), { seg: 8, cast: false }); else if (!(n % 2)) { P.lathe([[0.05, 0], [0.07, 0.02], [0.14, 0.1], [0.145, 0.11], [0.12, 0.1], [0, 0.09]], X, y, Z(d), [0.75, 0.12, 0.08], { seg: 12, cast: false }); P.cyl(X, y + 0.088, Z(d), 0.12, 0.008, [0.95, 0.72, 0.35], { seg: 12, cast: false }); } }
        else if (y > 1.3) P.cyl(X, y, Z(d), 0.075, 0.17, day ? r.pick([[0.95, 0.94, 0.9], [0.2, 0.42, 0.68], [0.9, 0.45, 0.2]]) : r.pick([[0.12, 0.4, 0.3], [0.6, 0.45, 0.12], [0.5, 0.1, 0.1]]), { seg: 10, cast: false });
        else if (!(n % 2)) { P.cyl(X, y, Z(d), 0.13, 0.09, day ? r.pick([[0.42, 0.2, 0.1], [0.96, 0.75, 0.78], [0.95, 0.85, 0.62]]) : [0.7, 0.52, 0.28], { seg: 12, cast: false }); if (day) { P.cyl(X, y + 0.09, Z(d), 0.13, 0.02, [0.98, 0.95, 0.9], { seg: 12, cast: false }); G.ball(X, y + 0.13, Z(d), 0.03, [0.85, 0.06, 0.08], { seg: 6, rows: 5, cast: false }); } else for (const [u, v] of [[-0.05, 0], [0.05, 0.03], [0, -0.06]]) P.ball(X + u, y + 0.1, Z(d) + v, 0.05, [0.95, 0.93, 0.88], { seg: 8, rows: 5, cast: false }); }
      }
    },
    vend(b) {
      const f = b.x < 0 ? 'X' : 'x', s = b.x < 0 ? 1 : -1, at = b.x < 0 ? b.x1 : b.x0, put = onWall(f, at);
      for (const k of [0, 1]) { const z0 = b.z0 + k * 1.2 + 0.03, z1 = z0 + 1.14, c = C.cans[k]; G.box(b.x0, 0.06, z0, b.x1, 2, z1, 1, c, { grime: false }); P.box(b.x0 + 0.05, 0, z0 + 0.04, b.x1 - 0.05, 0.06, z1 - 0.04, 1, C.dark, O); put(P, z0 + 0.07, 0.36, 0, z1 - 0.2, 1.9, 0.02, C.dark); sign(f, at + s * 0.024, (z0 + z1) / 2 - 0.065, 1.13, 0.85, 1.5, 'vend' + k, day ? [1, 1, 1] : [1.25, 1.25, 1.25]); put(P, z1 - 0.17, 0.95, 0, z1 - 0.05, 1.45, 0.025, C.dark); put(glow, z1 - 0.15, 1.32, 0.025, z1 - 0.07, 1.4, 0.03, day ? [0.4, 1.4, 0.7] : CYAN); put(G, z0 + 0.12, 0.12, 0, z1 - 0.24, 0.3, 0.03, [0.03, 0.03, 0.04]); if (!day) { put(glow, z0 + 0.02, 1.93, 0, z1 - 0.02, 1.965, 0.02, k ? PINK : CYAN); } }
    },
  };
  level.boxes.forEach((b, i) => draws[b.m]?.(b, i));

  // ---- launch pads, strings overhead ----
  for (const p of level.pads) { const c = day ? [1, 0.62, 0.05] : CYAN; P.cyl(p.x, 0.004, p.z, p.r * 1.12, 0.05, C.frame, { seg: 32, cast: false }); P.cyl(p.x, 0.054, p.z, p.r * 0.96, 0.006, C.dark, { seg: 32, cast: false }); glow.geo(new THREE.TorusGeometry(p.r * 0.9, 0.04, 6, 36), mat4(p.x, 0.062, p.z, Math.PI / 2), day ? times(c, 1.2) : c); for (const r of [0.5, 0.28]) glow.geo(new THREE.RingGeometry(p.r * r - 0.06, p.r * r, 30), mat4(p.x, 0.064, p.z, -Math.PI / 2), day ? c : times(c, 0.7)); }
  for (const s of [-1, 1]) for (const [x0, z0, x1, z1] of [[-22.9, 13.9, -17.1, 20.3], [-13.9, 14.3, -5.2, 20.4], [-26.3, 13.9, -28.2, 21.4], [-15.4, 14.3, -15.4, 20.3]]) {
    const a = [s * x0, 2.72, s * z0], c = [s * x1, x1 === -5.2 ? 3.2 : 2.72, s * z1]; if (x1 === -5.2) continue; if (day) { bunting(kit, a, c, 0.25, [rgb(0xff6a4d), [0.97, 0.96, 0.92], rgb(0x1fa6a0), rgb(0xffc247), [0.97, 0.96, 0.92], rgb(0x2f8fd0)], { size: 0.26, gap: 0.42 }); continue; }
    const n = 7; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = a[0] + (c[0] - a[0]) * t, z = a[2] + (c[2] - a[2]) * t, y = 2.72 - 0.25 * 4 * t * (1 - t); glow.ball(x, y - 0.22, z, 0.15, k % 2 ? [2.2, 0.35, 0.12] : [2.2, 0.95, 0.25], { seg: 10, rows: 7, ry1: 0.18 }); for (const v of [-0.05, -0.4]) P.cyl(x, y + v, z, 0.06, 0.03, C.dark, { seg: 8, cast: false }); } for (let k = 0; k < 10; k++) { const at = t => [a[0] + (c[0] - a[0]) * t, 2.72 - t * (1 - t), a[2] + (c[2] - a[2]) * t], p = at(k / 10), q = at((k + 1) / 10); sheet(kit.b('cloth', { cast: false }), [p, q, [q[0], q[1] + 0.02, q[2]], [p[0], p[1] + 0.02, p[2]]], [0, 0, 1], [0.1, 0.1, 0.12]); }
  }

  // ---- floors ----
  const round = (x0, z0, x1, z1, r) => { const s = new THREE.Shape(), q = r.map ? r : [r, r, r, r]; s.moveTo(x0 + q[0], z0); s.lineTo(x1 - q[1], z0); s.quadraticCurveTo(x1, z0, x1, z0 + q[1]); s.lineTo(x1, z1 - q[2]); s.quadraticCurveTo(x1, z1, x1 - q[2], z1); s.lineTo(x0 + q[3], z1); s.quadraticCurveTo(x0, z1, x0, z1 - q[3]); s.lineTo(x0, z0 + q[0]); s.quadraticCurveTo(x0, z0, x0 + q[0], z0); return s; }, both = (x0, z0, x1, z1, r) => [1, -1].map(s => (s > 0 ? round(x0, z0, x1, z1, r) : round(-x1, -z1, -x0, -z0, r.map ? [r[2], r[3], r[0], r[1]] : r)));
  kit.floors = day ? [{ surf: 'paver', tile: 3.2, col: [1.02, 1, 0.95], rect: [-39, -27, 39, 27] }, { surf: 'turf', tile: 3, col: [1.05, 1.08, 1], shape: [...both(-39, 6.6, -30.4, 27, [0.1, 5.5, 0.1, 0.1]), ...both(-39, -27, -30.4, -6.6, [0.1, 0.1, 5.5, 0.1]), ...both(-17.6, 7.6, -9.4, 11.2, 1.7)] }, { surf: 'wood', tile: 2.6, col: [1, 0.9, 0.74], shape: [...both(-28.8, 14.6, -4.2, 27, [2, 5, 0.1, 0.1]), round(-8.9, -6.9, 8.9, 6.9, 1.2)] }]
    : [{ surf: 'paver', tile: 3.2, col: [0.46, 0.47, 0.6], rect: [-39, -27, 39, 27] }, { surf: 'wood', tile: 2.6, col: [0.62, 0.48, 0.5], shape: [...both(-28.8, 14.6, -4.2, 27, [2, 5, 0.1, 0.1]), round(-8.9, -6.9, 8.9, 6.9, 1.2)] }];

  city(kit, day);
}

/** Everything below and around the roof: towers, streets, the bay with its bridge, and mountains. */
function city(kit, day) {
  const r = dice(day ? 19 : 27), T = kit.f(day ? 'facade' : 'city'), P = kit.f('paint'), glow = kit.f('glow'), Y = -84, tile = day ? 8 : 24, tints = day ? [[0.86, 0.96, 1], [1, 1, 1], [0.72, 0.88, 0.96], [1, 0.94, 0.84], [0.8, 0.94, 0.92], [0.95, 0.97, 1]] : [[1, 1, 1], [0.95, 0.8, 1.1], [0.8, 1, 1.2], [1.15, 0.92, 0.85]], CAP = day ? [0.86, 0.87, 0.86] : [0.05, 0.055, 0.09], TURF = kit.f('turf');
  T.box(-38.6, Y, -26.6, 38.6, -0.04, 26.6, tile, tints[0], { skip: 'yY' });
  const roof = (x, z, w, d, y) => { P.box(x - w / 2 - 0.3, y, z - d / 2 - 0.3, x + w / 2 + 0.3, y + 0.9, z + d / 2 + 0.3, 1, CAP); if (day && r() < 0.45) { TURF.box(x - w / 2 + 0.6, y + 0.9, z - d / 2 + 0.6, x + w / 2 - 0.6, y + 1, z + d / 2 - 0.6, 6, [1, 1.05, 0.95], { skip: 'yxXzZ' }); for (let k = 0; k < 3; k++) P.ball(x + r(-w, w) * 0.34, y + 2, z + r(-d, d) * 0.34, r(1.2, 2.2), [0.13, 0.28, 0.08], { seg: 7, rows: 5 }); } else { P.box(x - w * 0.2, y + 0.9, z - d * 0.24, x + w * 0.16, y + r(2.4, 4.6), z + d * 0.12, 1, times(CAP, 0.85)); if (day && r() < 0.3) P.box(x + w * 0.2, y + 0.9, z + d * 0.1, x + w * 0.42, y + 1, z + d * 0.4, 1, [0.1, 0.5, 0.68]); } };
  const tower = (x, z, w, d, top, c) => {
    const k = r(); if (k < 0.16 && w > 13) { T.cyl(x, Y, z, w / 2, top - Y, c, { seg: 22, tile }); P.cyl(x, top, z, w / 2 + 0.4, 1, CAP, { seg: 22 }); P.cyl(x, top + 1, z, w * 0.2, 3, times(CAP, 0.85), { seg: 12 }); }
    else if (k < 0.45 && top > -20) { const h = top - (top - Y) * r(0.16, 0.34); T.box(x - w / 2, Y, z - d / 2, x + w / 2, h, z + d / 2, tile, c, { skip: 'yY' }); roof(x, z, w, d, h); T.box(x - w * 0.34, h, z - d * 0.34, x + w * 0.34, top, z + d * 0.34, tile, c, { skip: 'yY' }); roof(x, z, w * 0.68, d * 0.68, top); }
    else { T.box(x - w / 2, Y, z - d / 2, x + w / 2, top, z + d / 2, tile, c, { skip: 'yY' }); roof(x, z, w, d, top); if (top > 24) P.cyl(x, top + 3, z, 0.35, r(10, 20), CAP, { seg: 5, top: 0.08 }); }
    if (!day && top > 0) glow.box(x - 0.6, top + 4.6, z - 0.6, x + 0.6, top + 5.8, z + 0.6, 0, [2.4, 0.1, 0.1]);
    if (!day && r() < 0.35) { const c2 = r.pick([PINK, CYAN, AMBER, [1.2, 0.35, 2.4]]), e = 0.35; for (const sx of [-1, 1]) for (const sz of [-1, 1]) glow.box(x + sx * w / 2 - e / 2, top - 26, z + sz * d / 2 - e / 2, x + sx * w / 2 + e / 2, top, z + sz * d / 2 + e / 2, 0, c2); }
  };
  for (let i = -11; i <= 11; i++) for (let j = -5; j <= 11; j++) {
    const x = i * 31 + r(-3, 3), z = j * 31 + r(-3, 3), ax = Math.abs(x), az = Math.abs(z), R = Math.hypot(x, z); if ((ax < 62 && az < 50) || R > 350 || r() < 0.1) continue;
    const far = Math.min(1, (R - 60) / 150), east = Math.max(0, 1 - Math.hypot(ax - 190, z - 40) / 150), open = z < 0 && ax < -z * 0.9, top = open ? r(-66, -34) : R < 100 ? r(-52, -12) : r(-50, -14) + far * r() * 40 + east * r(10, 74);
    tower(x, z, r(13, 21), r(13, 21), top, tints[Math.floor(r() * tints.length)]);
  }
  // streets, parks and the shore
  kit.f('yard').box(-420, Y - 1, -172, 420, Y, 420, 24, day ? [0.66, 0.68, 0.68] : [0.05, 0.05, 0.08], { skip: 'yxX' }); for (let i = -11; i <= 12; i++) { const x = i * 31 - 15.5; for (const [B, w, c] of day ? [[P, 5, [0.2, 0.21, 0.23]]] : [[P, 5, [0.02, 0.02, 0.03]], [glow, 0.7, [1.6, 0.75, 0.25]]]) { B.box(x - w, Y, -170, x + w, Y + 0.2 + (w < 1 ? 0.1 : 0), 380, 1, c, { skip: 'yxXzZ' }); if (i > -6) B.box(-380, Y, x - w, 380, Y + 0.25 + (w < 1 ? 0.1 : 0), x + w, 1, c, { skip: 'yxXzZ' }); } }
  if (day) for (let k = 0; k < 90; k++) { const x = Math.floor(r(-11, 12)) * 31 - 15.5 + r.pick([-7, 7]), z = r(-165, 200); P.ball(x, Y + 3, z, r(2.2, 3.6), [0.14, 0.3, 0.09], { seg: 6, rows: 4 }); }
  kit.waters = [{ x0: -880, z0: -880, x1: 880, z1: -170, y: Y + 1.2, nx: 24, nz: 24, wave: 46, deep: day ? [0.006, 0.1, 0.19] : [0.005, 0.01, 0.035], bright: day ? [0.02, 0.3, 0.36] : [0.03, 0.02, 0.06], shallow: (x, z) => Math.max(0, 1 - (-170 - z) / 150) }];
  // cable-stayed bridge across the bay
  { const x = -150, c = day ? [0.95, 0.95, 0.93] : [0.1, 0.11, 0.16], y = Y + 22; P.box(x - 5, y, -600, x + 5, y + 1.6, -150, 1, c); for (const z of [-260, -430]) { for (const s of [-1, 1]) { P.geo(new THREE.BoxGeometry(2.4, 118, 3), mat4(x + s * 4.4, Y + 58, z, 0, 0, s * 0.055), c); for (let k = 1; k < 10; k++) for (const q of [-1, 1]) { const len = Math.hypot(k * 8.4, 26 + k * 7.4), a = Math.atan2(26 + k * 7.4, k * 8.4); (day ? P : glow).geo(new THREE.BoxGeometry(0.28, 0.28, len), mat4(x + s * 3, y + (26 + k * 7.4) / 2, z + q * k * 4.2, q * a), day ? c : k % 3 ? [0.15, 0.5, 0.8] : [0.8, 0.3, 0.9]); } } if (!day) glow.box(x - 1, Y + 118, z - 1, x + 1, Y + 120, z + 1, 0, [2.6, 0.2, 0.2]); } }
  // hills on the far shore, and the great mountain
  { const c = day ? [0.24, 0.42, 0.26] : [0.02, 0.025, 0.05]; for (let i = 0; i < 26; i++) { const x = -640 + i * 50 + r(-16, 16); P.ball(x, Y - 6, -640 - r(0, 60), r(50, 90), mix(c, times(c, 1.3), r()), { ry1: r(26, 62), rz1: 50, seg: 12, rows: 6 }); } for (let i = 0; i < 70; i++) { const x = -420 + i * 13 + r(0, 6), h = r(6, 30) * (1 + (Math.abs(x + 40) < 140 ? 0.9 : 0)); (day ? P : T).box(x, Y, -596, x + r(7, 11), Y + h, -586, day ? 1 : 24, day ? times([0.88, 0.9, 0.92], r(0.85, 1.05)) : [0.9, 0.9, 1.1], { fine: false }); }
    const g = new THREE.LatheGeometry([[400, 0], [300, 26], [220, 62], [150, 118], [96, 176], [58, 226], [34, 256], [22, 266], [0, 258]].reverse().flatMap((p, k, l) => (k === l.length - 1 ? [p] : [0, 0.2, 0.4, 0.6, 0.8].map(t => p.map((v, c) => v + (l[k + 1][c] - v) * t)))).map(p => new THREE.Vector2(...p)), 72), snow = [1.35, 1.38, 1.45], base = [0.2, 0.31, 0.46], dark = [0.03, 0.035, 0.075]; kit.f('paint').geo(g, mat4(190, Y - 4, -800, 0, 0.4, 0, 1, 0.94, 0.6), snow, { tint: (x, y) => { const a = Math.atan2(y, x - 190) * 9 + x * 0.09, line = 128 + Math.sin(a) * 16 + Math.sin(x * 0.23) * 12; return day ? (y - Y > line ? snow : mix(base, [0.34, 0.46, 0.42], Math.max(0, 1 - (y - Y) / 90))) : y - Y > line ? [0.11, 0.12, 0.22] : dark; } }); }
  if (!day) for (const [f, x, z, y, w, h, n] of [['x', 118, 10, -6, 46, 13, 'wide0'], ['X', -118, -30, 0, 46, 13, 'wide1'], ['z', 40, 116, 4, 40, 11, 'wide0']]) { const c = f === 'z' ? [x - w / 2, z, x + w / 2, z + 10] : f === 'x' ? [x, z - w / 2, x + 10, z + w / 2] : [x - 10, z - w / 2, x, z + w / 2]; T.box(c[0], Y, c[1], c[2], y + h, c[3], tile, tints[0], { skip: 'y' }); board(kit.f('neon'), f, f === 'z' ? z - 0.3 : x + (f === 'x' ? -0.3 : 0.3), f === 'z' ? x : z, y + h / 2 - 0.5, w - 2, h - 2, pic(n), [1.5, 1.5, 1.5]); }
}

/** Flying car seen from afar: dark body, white lights ahead, red behind, a glow underneath. */
function car() {
  const bits = [[0, 0, 0, 4, 0.5, 1.7, [0.03, 0.035, 0.06]], [-0.3, 0.4, 0, 2, 0.4, 1.3, [0.12, 0.2, 0.3]], [2.05, 0, 0, 0.12, 0.2, 1.5, [3, 2.7, 2.2]], [-2.05, 0, 0, 0.12, 0.2, 1.5, [3, 0.15, 0.2]], [0, -0.3, 0, 3, 0.08, 1, [0.2, 1.2, 1.9]]];
  return mergeGeometries(bits.map(([x, y, z, w, h, d, c]) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: 72 }, (_, i) => c[i % 3]), 3)); return g; }));
}
/** Things that move: dragon, petals, pads, balloons and birds by day, flying traffic and the hologram's beam by night. */
function live(world, level, day) {
  const { root, time } = world, up = [dragon(root, day, time)], flat = { fog: false, depthWrite: false, transparent: true };
  const petals = new THREE.InstancedBufferGeometry(), N = 420, seed = new Float32Array(N * 4), r = dice(12); petals.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); petals.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < N * 4; i++) seed[i] = r(); petals.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); petals.instanceCount = N;
  const pm = new THREE.ShaderMaterial({ uniforms: { t: time }, side: THREE.DoubleSide, fog: false, vertexShader: `uniform float t; attribute vec4 seed; varying vec2 q; varying float s; void main(){ vec3 p = vec3( seed.x*76. + t*(.45+seed.w*.5) + sin(t*.9+seed.w*40.)*.6, seed.y*9.5 - t*(.32+seed.w*.4), seed.z*52. + sin(t*.7+seed.x*40.)*.8 ); p = vec3( mod(p.x,76.)-38., mod(p.y,9.5), mod(p.z,52.)-26. );
      float a = t*(1.+seed.w*1.6)+seed.x*50., b = t*.8+seed.y*40.; vec3 u = vec3(cos(a),sin(a)*.5,sin(a)*.8), v = normalize(cross(u,vec3(sin(b),.4,cos(b)))); q = position.xy; s = abs(normalize(cross(u,v)).y); gl_Position = projectionMatrix*viewMatrix*vec4(p+(u*position.x+v*position.y*.7)*(.035+.025*seed.w),1.); }`,
    fragmentShader: `varying vec2 q; varying float s; void main(){ float e = length(q*vec2(1.,1.+.35*q.x)); if(e>1.||(q.x>.72&&abs(q.y)<.12)) discard; gl_FragColor = linearToOutputTexel(vec4(${day ? 'mix(vec3(.95,.5,.62),vec3(1.,.82,.88),s)' : 'mix(vec3(.55,.12,.4),vec3(1.1,.4,.8),s)'},1.)); }` }), pe = new THREE.Mesh(petals, pm); pe.frustumCulled = false; root.add(pe);
  // launch pads: rings of light racing upwards
  const beam = (body, add) => new THREE.ShaderMaterial({ ...flat, uniforms: { t: time }, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: 'varying vec2 w; void main(){ w = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float t; varying vec2 w; void main(){ ${body} }` });
  const tubes = level.pads.map(p => new THREE.CylinderGeometry(p.r * 1.04, p.r * 0.9, 2.5, 30, 1, true).translate(p.x, 1.3, p.z)), pads = new THREE.Mesh(mergeGeometries(tubes), beam(day ? 'float a = 1.-w.y, r = smoothstep(.72,1.,fract(w.y*4.-t*1.7)); gl_FragColor = linearToOutputTexel(vec4(mix(vec3(1.,.62,.05),vec3(1.,.95,.7),r), a*(.12+r*.62)));' : 'float a = 1.-w.y, r = smoothstep(.75,1.,fract(w.y*4.-t*1.8)); gl_FragColor = vec4(vec3(.12,.9,1.)*a*(a*.35+r*.9),1.);', !day)); pads.renderOrder = 4; pads.matrixAutoUpdate = false; root.add(pads);
  if (day) {
    up.push(birds(root, 14, [0, 20, -70], 46, 0xffffff, 0.9));
    const parts = [], paint = (g, f) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(f(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }, W = [0.97, 0.96, 0.92];
    for (const [x, y, z, s, a, b] of [[-70, 16, -150, 1, rgb(0xff5a3c), W], [30, 34, -230, 1.2, rgb(0x1f9fb0), rgb(0xffc247)], [120, 22, -190, 1, rgb(0xffb52e), rgb(0xe8452f)], [-150, 44, -90, 1.1, rgb(0x2f7fd0), W], [165, 52, 60, 1.2, rgb(0x7a4be0), rgb(0xffd23c)], [-10, 60, 190, 1.1, rgb(0x25b06a), W], [70, 12, -330, 1.3, rgb(0xef5a94), W]]) {
      const env = new THREE.LatheGeometry([[0.9, 0], [1.9, 2], [4, 5], [5.9, 8.4], [6.3, 10.8], [5.6, 13.4], [3.7, 15.4], [1.6, 16.3], [0, 16.6]].map(p => new THREE.Vector2(...p)), 24); paint(env, (X, Yy, Z) => { const k = Math.floor((Math.atan2(X, Z) + Math.PI + 0.13) / Math.PI * 6 - 0.001); return Yy > 13.6 || Yy < 1 ? b : k % 2 ? a : b; }); parts.push(env.applyMatrix4(mat4(x, y, z, 0, x, 0, s)));
      parts.push(paint(new THREE.BoxGeometry(1.7, 1.3, 1.7), () => [0.42, 0.24, 0.1]).applyMatrix4(mat4(x, y - 2.6 * s, z, 0, x, 0, s))); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) parts.push(paint(new THREE.BoxGeometry(0.06, 2.4, 0.06), () => [0.3, 0.2, 0.12]).applyMatrix4(mat4(x, y, z, 0, x, 0, s).multiply(mat4(u * 0.72, -1, v * 0.72))));
    }
    const m = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true })); m.frustumCulled = false; root.add(m); up.push(t => m.position.set(Math.sin(t * 0.03) * 9, Math.sin(t * 0.21) * 1.6, Math.cos(t * 0.03) * 7));
  } else {
    const CARS = 90, cars = new THREE.InstancedMesh(car(), new THREE.MeshBasicMaterial({ vertexColors: true }), CARS), M = new THREE.Matrix4(), rr = dice(6), lanes = Array.from({ length: CARS }, (_, i) => { const k = i % 8; return { ax: k % 2, off: (k < 4 ? 1 : -1) * [52, 60, 98, 110][k % 4] * (k % 2 ? 1.1 : 1), y: [-22, 9, -46, 19, -12, 24, -34, 13][k], dir: k % 3 ? 1 : -1, s: rr(16, 27), p: rr(0, 480) }; });
    cars.frustumCulled = false; root.add(cars); up.push(t => { lanes.forEach((l, i) => { const u = ((l.p + t * l.s) % 480 - 240) * l.dir; M.makeRotationY((l.ax ? -Math.PI / 2 : 0) + (l.dir < 0 ? Math.PI : 0)); l.ax ? M.setPosition(l.off, l.y, u) : M.setPosition(u, l.y, l.off); cars.setMatrixAt(i, M); }); cars.instanceMatrix.needsUpdate = true; });
    const h = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 1.1, 7.6, 40, 1, true).translate(0, 7.3, 0), beam('float a = 1.-w.y; gl_FragColor = vec4(vec3(.1,.75,1.)*a*a*.13*(.8+.2*sin(w.y*60.-t*5.)),1.);', true)); h.renderOrder = 4; root.add(h);
  }
  return t => { for (const f of up) f(t); };
}

function paint(p, level, day) {
  // guide lines from each base to its launch pads, and a ring of tiles around the deck
  p.lineCap = 'round'; const line = (c, w, pts) => { p.strokeStyle = c; p.lineWidth = w; p.beginPath(); pts.forEach(([x, z], i) => (i ? p.lineTo(x, z) : p.moveTo(x, z))); p.stroke(); };
  for (const s of [1, -1]) { const c = s > 0 ? (day ? '#ff7a35' : '#ff6a2b') : day ? '#2a93dc' : '#28a4e8'; line(c, 0.12, [[-29.6, 0.6], [-24, 0.6], [-24, 7.6], [-19, 7.6], [-14.2, 2.6], [-12.8, 2.6]].map(q => q.map(v => v * s))); line(c, 0.12, [[-29.6, -0.6], [-25, -0.6], [-25, -13], [-23.4, -14.6], [-23.4, -20], [-22.9, -20.8]].map(q => q.map(v => v * s))); }
  for (const { x, z } of level.pads) { p.fillStyle = day ? '#fffaf0' : '#10131f'; p.beginPath(); p.arc(x, z, 1.55, 0, 7); p.fill(); p.fillStyle = day ? '#ff9f1c' : '#21d6ee'; for (let k = 0; k < 4; k++) { p.save(); p.translate(x, z); p.rotate(k * Math.PI / 2); p.beginPath(); p.moveTo(-0.22, -1.44); p.lineTo(0.22, -1.44); p.lineTo(0, -1.18); p.fill(); p.restore(); } }
  p.globalCompositeOperation = 'destination-out'; const r = dice(5); for (let i = 0; i < 5000; i++) { p.globalAlpha = r(0, 0.6); p.beginPath(); p.arc(r(-40, 40), r(-28, 28), r(0, 0.08), 0, 7); p.fill(); }
}

const DAY_C = { deck: [0.5, 0.36, 0.22], stair: [0.6, 0.5, 0.4], walk: [0.5, 0.36, 0.22], planter: [0.45, 0.4, 0.28], crate: [0.35, 0.2, 0.09], signwall: b => (b.sign ? [0.55, 0.5, 0.42] : [0.16, 0.28, 0.08]), core: [0.3, 0.36, 0.22], billboard: [0.45, 0.5, 0.5], hvac: [0.5, 0.48, 0.44], stall: b => times(DAY.shops[b.sign - 3], 0.6), vend: [0.3, 0.4, 0.4], rack: [0.4, 0.42, 0.3], projector: [0.55, 0.42, 0.3] };
/** Light given off by signs and shop windows, for the light baker. */
function emit(b, n, x, y) {
  const side = Math.abs(n[1]) < 0.5; switch (b.m) {
    case 'signwall': return !side ? null : b.sign ? (Math.abs(n[2]) > 0.5 ? (b.flip ? times(TIDE, 0.6) : times(EMBER, 0.62)) : null) : Math.abs(n[0]) > 0.5 ? (b.flip ? times(CYAN, 0.75) : times(PINK, 0.75)) : null;
    case 'billboard': return Math.sign(n[2]) === -Math.sign(b.z) ? (b.flip ? [0.6, 1, 1.5] : [1.5, 0.45, 1.3]) : null;
    case 'stall': { const f = Math.abs(b.z) > 18 ? -Math.sign(b.z) : Math.sign(b.z); return n[2] * f > 0.5 && y > 1 ? (b.sign === 4 ? [2.2, 0.6, 2.1] : [2.6, 1.5, 0.6]) : n[2] * f < -0.5 && y > 1.2 && y < 2.3 ? [0.5, 0.35, 0.3] : null; }
    case 'vend': return n[0] * -Math.sign(b.x) > 0.5 ? [1.1, 1.5, 1.9] : null; case 'hut': return side && y > 0.5 && y < 2.4 && Math.abs(n[0]) > 0.5 ? [1.4, 0.95, 0.5] : null;
    case 'core': return side && Math.abs(n[2]) > 0.5 ? [0.1, 1.2, 1.6] : null; case 'projector': return n[1] > 0.5 ? [0.35, 1.6, 2] : null; case 'deck': return n[1] < -0.5 ? [0.42, 0.24, 0.1] : null; case 'parapet': return side && y > 0.75 ? (Math.abs(n[2]) > 0.5 ? [0.06, 0.5, 0.66] : [0.75, 0.09, 0.38]) : null; default: return null;
  }
}
export const rooftop = (level, day) => ({
  id: level.id, level, draw: (kit, l) => draw(kit, l, day), paint: (p, l) => paint(p, l, day), signs: k => murals(day, k), live: world => live(world, level, day),
  albedo: b => { if (!day) return b.m === 'deck' || b.m === 'stair' ? [0.2, 0.14, 0.14] : [0.17, 0.18, 0.24]; const c = DAY_C[b.m]; return typeof c === 'function' ? c(b) : c || [0.72, 0.7, 0.66]; }, emit: day ? (b, n) => (b.m === 'deck' && n[1] < -0.5 ? [0.34, 0.31, 0.26] : null) : emit, rays: day ? 1 : 3, floor: day ? [0.42, 0.4, 0.33] : [0.14, 0.14, 0.19],
  ...(day ? {
    sun: { dir: [-0.5, 0.82, 0.46], color: [1, 0.94, 0.83], power: 4.6 }, sky: { zenith: [0.05, 0.19, 0.58], mid: [0.17, 0.42, 0.85], horizon: [0.66, 0.82, 0.95], ground: [0.34, 0.4, 0.44], glow: [1, 0.96, 0.88], clouds: { cover: 0.46, seed: 5.7, scale: 0.95 } }, fog: [0xc6e2f5, 220, 2600], top: 10.5, dirt: '64,54,42',
  } : {
    sun: { dir: [-0.42, 0.62, -0.62], color: [0.55, 0.68, 1], power: 2.3 }, sky: { night: 1, zenith: [0.012, 0.02, 0.075], mid: [0.05, 0.05, 0.19], horizon: [0.3, 0.12, 0.38], ground: [0.07, 0.04, 0.11], glow: [0.62, 0.7, 1], clouds: { cover: 0.34, seed: 2.2, scale: 0.95, shadow: [0.05, 0.035, 0.12] } }, fog: [0x2a1440, 110, 900], top: 9.5, dirt: '4,4,8', shade: 0.25, open: 0.22, exposure: 1.35, envIntensity: 1.4,
  }),
});
