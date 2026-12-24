// AZURE BAY: white houses, blue domes and open sea in the midday sun.
import * as THREE from 'three';
import { azure } from '../../shared/azure.js';
import { rgb, mat4, dice, times } from '../world/geo.js';
import { signSheet, signUV, board } from '../world/signs.js';
import { tree, bed, drape, crown } from '../world/plants.js';
import { onWall, archTop, archPanel, pane, door, awning, umbrella, boat, bunting, birds, land } from '../world/parts.js';

const WHITE = [0.93, 0.925, 0.91], CAP = [0.97, 0.965, 0.95], BLUE = rgb(0x1660bd), SKY = rgb(0x2f93d6), TEAL = rgb(0x17908a), SUN = rgb(0xf0a526), CORAL = rgb(0xe0523a), CLAY = rgb(0xc4693f), DARK = [0.03, 0.05, 0.07], CLOTH = [0.95, 0.95, 0.92];
const TINT = [WHITE, WHITE, [0.86, 0.76, 0.56], WHITE, [0.86, 0.6, 0.5], WHITE, [0.52, 0.7, 0.84]], DOORS = [BLUE, SKY, TEAL, rgb(0xd07a22), rgb(0xb63a35)];
const ROWS = [140, 140, 140, 140, 140, 140], NAMES = ['CAFÉ AZURE', 'BAKERY', 'FRESH FISH', 'GELATO', 'MARKET', 'BOAT TRIPS'];

function draw(kit, level) {
  const P = kit.b('plaster'), F = kit.b('flag'), G = kit.b('gloss'), C = kit.b('paint'), W = kit.b('wood'), S = kit.b('sign', { cast: false }), rnd = dice(11), O = { cast: false, fine: false, grime: false };
  const cap = (x0, y, z0, x1, z1, h = 0.1, o = 0.05) => P.box(x0 - o, y, z0 - o, x1 + o, y + h, z1 + o, 4, CAP, { fine: false });
  const pot = (x, y, z, r, h, kind, seed) => {
    kit.b('paint').lathe([[0.55 * r, 0], [0.85 * r, 0.2 * h], [r, 0.62 * h], [0.84 * r, 0.86 * h], [0.98 * r, 0.9 * h], [0.98 * r, h], [0.8 * r, h], [0.74 * r, 0.86 * h], [0, 0.86 * h]], x, y, z, CLAY, { seg: 14 });
    if (kind === 'flowers') bed(kit, x - r * 0.7, z - r * 0.7, x + r * 0.7, z + r * 0.7, y + h * 0.9, { h: 0.42, gap: 0.24, seed }); else crown(kit, x, y + h + r * 0.75, z, r * 1.15, r * 1.05, { n: 26, size: r * 1.3, cell: kind, seed, shade: false, sway: 0.4 });
  };
  const slab = (a, col = WHITE) => { P.box(...a, 4, col, { skip: 'Y' }); F.box(a[0], a[4] - 0.02, a[2], a[3], a[4], a[5], 5, [1, 1, 1], { skip: 'xXzZy', cast: false }); };
  const vault = (x0, x1, z0, z1, y, col) => { const r = (z1 - z0) / 2, g = new THREE.CylinderGeometry(r, r, x1 - x0, 16, 1, false, 0, Math.PI); P.geo(g, mat4((x0 + x1) / 2, y, (z0 + z1) / 2, 0, 0, Math.PI / 2, 1, 1, 1).multiply(mat4(0, 0, 0, 0, 0, 0, 0.62, 1, 1)), col, { tile: 4 }); };

  level.boxes.forEach((b, i) => {
    const a = [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1], sea = b.z < 0;
    switch (b.m) {
      case 'parapet': P.box(...a, 4, WHITE); cap(b.x0, b.y1, b.z0, b.x1, b.z1, 0.09, 0.07); for (let x = -35; x < 37; x += 7.3) pot(x, b.y1 + 0.09, b.z, 0.26, 0.36, 'flowers', x + 50); break;
      case 'row': {
        let x = -38.9, n = 0; while (x < 38.8) {
          let w = rnd(5.2, 7.6); if (38.9 - x - w < 4.5) w = 38.9 - x; const h = rnd(5.6, 8.4), c = TINT[n % TINT.length], k = DOORS[(n * 2 + 1) % 5], m = x + w / 2, z = 26;
          P.box(x, 0, z, x + w, h, 31, 4, c); cap(x, h, z, x + w, 31, 0.24, 0.07);
          const du = x + w * (n % 2 ? 0.3 : 0.7), wu = x + w * (n % 2 ? 0.7 : 0.3); door(kit, 'z', z, du, 1.15, 2.25, k); pane(kit, 'z', z, wu, 1.55, 1, 1.15, k);
          for (const f of w > 6.4 ? [0.22, 0.5, 0.78] : [0.28, 0.72]) pane(kit, 'z', z, x + w * f, h - 1.6, 0.8, 1.2, k);
          if (n % 3 === 1) { const put = onWall('z', z); put(P, m - 1.7, h - 2.62, 0, m + 1.7, h - 2.48, 0.95, CAP, { fine: false }); for (let q = 0; q <= 12; q++) put(C, m - 1.66 + q * 0.274, h - 2.48, 0.86, m - 1.63 + q * 0.274, h - 1.6, 0.89, k); put(C, m - 1.7, h - 1.62, 0.84, m + 1.7, h - 1.56, 0.92, k); }
          if (n % 2 === 0) { awning(kit, 'z', z, wu - 1.3, wu + 1.3, 3.05, 1.25, 0.5, CLOTH, DOORS[n % 5]); board(S, 'z', z - 0.02, wu, 3.42, 2.4, 0.33, signUV(ROWS, (n / 2) % 6), k); }
          if (n % 4 === 2) { P.cyl(m, h + 0.2, 28.7, 1.75, 0.7, WHITE, { seg: 20 }); G.lathe([[1.72, 0], [1.66, 0.55], [1.42, 1.08], [0.98, 1.5], [0.5, 1.7], [0, 1.76]], m, h + 0.9, 28.7, BLUE, { seg: 22 }); C.cyl(m, h + 2.6, 28.7, 0.04, 0.5, CAP, { seg: 6 }); }
          if (n % 3 === 0) drape(kit, [x + 0.2, h + 0.15, z], [1, 0, 0], w * 0.55, 3, [0, 0, -1], { cell: 'magenta', seed: n + 3, size: 0.75 });
          if (n % 2) pot(du + (n % 4 === 1 ? 1.05 : -1.05), 0, z - 0.34, 0.24, 0.42, 'flowers', n);
          x += w; n++;
        } break;
      }
      case 'edge': {
        P.box(...a, 4, WHITE); cap(b.x0, b.y1, b.z0, b.x1, b.z1, 0.16, 0.06); const f = b.x < 0 ? 'X' : 'x', at = b.x < 0 ? b.x1 : b.x0;
        for (let k = 0; k < 6; k++) { const u = -21.5 + k * 8.6, v = DOORS[(k * 2 + (b.x > 0 ? 1 : 0)) % 5]; if (k % 2) { archPanel(P, f, at, u, 0, 2.5, 3.1, 0.1, CAP); archPanel(C, f, at, u, 0, 2.05, 2.85, 0.13, v); for (const q of [-0.5, 0, 0.5]) onWall(f, at)(C, u + q - 0.015, 0.05, 0.13, u + q + 0.015, 2.5, 0.14, times(v, 0.5)); } else { pane(kit, f, at, u, 2, 1, 1.25, v); pot(b.x < 0 ? at + 0.4 : at - 0.4, 0, u + 1.6, 0.28, 0.5, 'hedge', k); } }
        for (const u of [-17, -1, 15]) drape(kit, [at, b.y1 + 0.2, u], [0, 0, 1], 5, 2.7, [b.x < 0 ? 1 : -1, 0, 0], { cell: 'magenta', seed: u + 40 + b.x, size: 0.8 }); break;
      }
      case 'chapel': P.box(...a, 4, CAP); if (b.x < 0) { pane(kit, 'x', b.x0, b.z - 0.2, 1.6, 0.7, 1.4, BLUE, { shut: false }); } else pane(kit, 'X', b.x1, b.z + 0.2, 1.6, 0.7, 1.4, BLUE, { shut: false }); break;
      case 'terrace': {
        slab(a); if (b.w < 10) break; // the chapel's roof also carries the arches of the passages below
        for (const s of [-1, 1]) { archTop(P, 'x', s * 5.25, 0, 3.2, 2.86, 1.15, 0.5, CAP); archTop(P, 'z', s * 6.25, 0, 3.2, 2.86, 1.15, 0.5, CAP); }
        for (const z of [b.z0 - 0.03, b.z1 - 0.03]) C.box(b.x0 - 0.02, b.y0 + 0.02, z, b.x1 + 0.02, b.y0 + 0.14, z + 0.06, 1, BLUE, O); break;
      }
      case 'pier': P.box(...a, 4, CAP); break;
      case 'dome': {
        const y = b.y0; P.cyl(0, y, 0, 2.36, 1.02, CAP, { seg: 32, tile: 4 }); P.cyl(0, y + 1.02, 0, 2.5, 0.14, CAP, { seg: 32, cast: false });
        for (let k = 0; k < 12; k++) { const t = k / 12 * 6.2832, x = Math.cos(t) * 2.35, z = Math.sin(t) * 2.35; G.geo(new THREE.BoxGeometry(0.34, 0.6, 0.06), mat4(x, y + 0.56, z, 0, Math.PI / 2 - t), BLUE, O); G.geo(new THREE.BoxGeometry(0.24, 0.5, 0.07), mat4(x, y + 0.56, z, 0, Math.PI / 2 - t), DARK, O); }
        const p = []; for (let k = 0; k <= 12; k++) { const t = k / 12 * Math.PI / 2; p.push([Math.cos(t) * 2.34, Math.sin(t) * 2.2]); } G.lathe(p, 0, y + 1.14, 0, BLUE, { seg: 36 });
        for (let k = 0; k < 12; k++) { const t = k / 12 * 6.2832; for (let q = 0; q < 6; q++) { const u = (q + 0.5) / 6 * 1.45, v = 2.35; G.geo(new THREE.BoxGeometry(0.045, 0.6, 0.05), mat4(Math.cos(t) * Math.cos(u) * v, y + 1.14 + Math.sin(u) * 2.21, Math.sin(t) * Math.cos(u) * v, 0, -t, 0).multiply(mat4(0, 0, 0, 0, 0, u)), times(BLUE, 1.5), O); } }
        P.cyl(0, y + 3.3, 0, 0.26, 0.5, CAP, { seg: 12 }); G.ball(0, y + 3.98, 0, 0.2, rgb(0xe8b53a), { seg: 12 }); break;
      }
      case 'belfry': {
        P.box(...a, 4, CAP); const f = b.x > 0 ? 'X' : 'x'; for (const [ff, at] of [['X', b.x1], ['x', b.x0]]) { archPanel(C, ff, at, b.z, b.y0 + 0.85, 0.95, 1.35, 0.03, BLUE); }
        for (const s of [-1, 1]) { const x = s > 0 ? b.x1 + 0.03 : b.x0 - 0.03; G.lathe([[0.3, 0], [0.24, 0.1], [0.17, 0.32], [0.08, 0.42], [0, 0.44]], x + s * 0.1, b.y0 + 1.2, b.z, rgb(0xc99432), { seg: 14, cast: false }); C.cyl(x + s * 0.1, b.y0 + 1.6, b.z, 0.025, 0.4, DARK, { seg: 6, cast: false }); } void f;
        P.slab(new THREE.Shape([[-1.05, 0], [1.05, 0], [0, 0.62]].map(p => new THREE.Vector2(...p))), 0.8, mat4(b.x, b.y1, b.z, 0, Math.PI / 2), CAP, { tile: 4 }); break;
      }
      case 'house': {
        slab(a); const w = !b.flip, put = (f, at, u, v, ...q) => pane(kit, f, at, u, v, ...q);
        put(w ? 'z' : 'Z', w ? b.z0 : b.z1, b.x - 1.7, 1.75, 0.9, 1.2, BLUE); put(w ? 'z' : 'Z', w ? b.z0 : b.z1, b.x + 1.9, 1.75, 0.9, 1.2, BLUE); door(kit, w ? 'z' : 'Z', w ? b.z0 : b.z1, b.x + 0.1, 1.15, 2.25, BLUE);
        put(w ? 'X' : 'x', w ? b.x1 : b.x0, b.z - (w ? 1.4 : -1.4), 1.75, 0.9, 1.2, TEAL); put(w ? 'Z' : 'z', w ? b.z1 : b.z0, b.x - 1.6, 1.75, 0.9, 1.2, BLUE); put(w ? 'Z' : 'z', w ? b.z1 : b.z0, b.x + 1.2, 1.75, 0.9, 1.2, BLUE);
        drape(kit, [w ? b.x1 : b.x0, b.y1 + 0.95, w ? b.z0 + 0.3 : b.z1 - 3.4], [0, 0, 1], 3.1, 2.6, [w ? 1 : -1, 0, 0], { seed: i, size: 0.75 }); break;
      }
      case 'landing': slab(a); break;
      case 'stair': P.box(b.x0, b.y0, b.z0, b.x1, b.y1 - 0.05, b.z1, 4, WHITE, { fine: false }); P.box(b.x0 - (b.dir[0] > 0 ? 0.03 : 0), b.y1 - 0.05, b.z0 - (b.dir[1] > 0 ? 0.03 : 0), b.x1 + (b.dir[0] < 0 ? 0.03 : 0), b.y1, b.z1 + (b.dir[1] < 0 ? 0.03 : 0), 4, b.i % 2 ? CAP : CAP, { fine: false, cast: false }); break;
      case 'bridge': {
        slab(a, CAP); const s = b.flip ? -1 : 1; for (const [m, w, k] of [[-18.4, 3.2, 0.9], [-13.3, 5.4, 1], [-8.15, 3.3, 0.9]]) archTop(P, 'x', b.z, m * s, w, b.y0 + 0.01, k, 1.8, CAP, { seg: 18 }); break;
      }
      case 'curb': P.box(...a, 4, WHITE); cap(b.x0, b.y1, b.z0, b.x1, b.z1, 0.06, 0.03); break;
      case 'wall': { P.box(...a, 4, WHITE); break; }
      case 'chest': W.box(...a, 2, [0.75, 0.55, 0.4]); C.box(b.x0 - 0.02, b.y1 - 0.3, b.z0 - 0.02, b.x1 + 0.02, b.y1 - 0.24, b.z1 + 0.02, 1, SUN, O); break;
      case 'fountain': {
        const r = b.r; P.lathe([[r, 0], [r, 0.55], [r + 0.1, 0.6], [r + 0.1, b.h], [r - 0.2, b.h], [r - 0.2, 0.3], [0, 0.3]], b.x, 0, b.z, CAP, { seg: 32 });
        G.cyl(b.x, 0.5, b.z, r - 0.2, 0.04, [0.05, 0.42, 0.52], { seg: 28, cast: false }); for (let k = 0; k < 20; k++) { const t = k / 20 * 6.2832; C.geo(new THREE.BoxGeometry(0.3, 0.2, 0.03), mat4(b.x + Math.cos(t) * (r + 0.005), 0.33, b.z + Math.sin(t) * (r + 0.005), 0, Math.PI / 2 - t, Math.PI / 4, 0.7), k % 2 ? BLUE : SKY, O); } break;
      }
      case 'spout': P.lathe([[0.3, 0], [0.2, 0.15], [0.17, 0.7], [0.26, 0.8], [0.7, 1.02], [0.74, 1.1], [0.62, 1.1], [0.2, 0.98], [0.12, 1.3], [0.16, 1.42], [0, 1.5]], b.x, b.y0 - 0.2, b.z, CAP, { seg: 20 }); break;
      case 'treepot': { const r = b.r; P.lathe([[r * 0.92, 0], [r, b.h - 0.12], [r + 0.06, b.h - 0.1], [r + 0.06, b.h], [r - 0.14, b.h], [r - 0.14, b.h - 0.1], [0, b.h - 0.1]], b.x, 0, b.z, CAP, { seg: 28 }); tree(kit, b.x, b.h - 0.1, b.z, { h: 2.3, r: 1.9, cell: 'olive', seed: i, n: 120, size: 0.8, bark: [0.4, 0.34, 0.27] }); bed(kit, b.x - 0.7, b.z - 0.7, b.x + 0.7, b.z + 0.7, b.h - 0.1, { h: 0.26, gap: 0.3, seed: i }); break; }
      case 'pot': pot(b.x, b.y0, b.z, b.r, b.h, b.r > 0.45 ? 'magenta' : 'hedge', i); break;
      case 'lowwall': P.box(...a, 4, WHITE); cap(b.x0, b.y1, b.z0, b.x1, b.z1, 0.07, 0.05); break;
      case 'boat': case 'cart': {
        if (b.m === 'boat' && sea) { const c = [CORAL, SKY, SUN][i % 3]; boat(kit, b.x, 0.1, b.z, b.w, b.d, b.h - 0.05, 0, c, CLOTH); W.geo(new THREE.CylinderGeometry(0.03, 0.03, b.w * 0.7, 6), mat4(b.x, b.h * 0.72, b.z + 0.3, 0, 0.1, Math.PI / 2), [0.9, 0.75, 0.55], O); break; }
        // market stand: crates of fruit under a striped roof
        const c = [CORAL, SKY, TEAL, SUN][i % 4]; W.box(b.x0 + 0.05, 0.62, b.z0 + 0.05, b.x1 - 0.05, 0.72, b.z1 - 0.05, 2, [0.9, 0.8, 0.65]); C.box(b.x0 + 0.02, 0.16, b.z0 + 0.03, b.x1 - 0.02, 0.62, b.z1 - 0.03, 1, c); C.box(b.x0 + 0.12, 0, b.z0 + 0.12, b.x1 - 0.12, 0.16, b.z1 - 0.12, 1, DARK, O);
        const n = Math.round(b.w / 0.78); for (let k = 0; k < n; k++) for (const s of [-1, 1]) { const x = b.x0 + 0.1 + (k + 0.5) * (b.w - 0.2) / n, z = b.z + s * 0.34, f = [rgb(0xf08a1c), rgb(0xc9261f), rgb(0xe9c431), rgb(0x5a9b2e), rgb(0x7a2f6b)][(k * 2 + (s > 0 ? 1 : 0) + i) % 5]; W.box(x - 0.33, 0.72, z - 0.29, x + 0.33, 0.86, z + 0.29, 1, [0.85, 0.68, 0.48], { ...O, skip: 'y' }); for (let q = 0; q < 9; q++) G.ball(x - 0.2 + (q % 3) * 0.2, 0.9 + (q % 2) * 0.02, z - 0.18 + Math.floor(q / 3) * 0.18, 0.1, times(f, rnd(0.8, 1.1)), { seg: 6, rows: 3, to: 1.9, cast: false }); }
        for (const x of [b.x0 + 0.08, b.x1 - 0.08]) for (const z of [b.z0 + 0.08, b.z1 - 0.08]) C.cyl(x, 0.7, z, 0.025, 1.75, CLOTH, { seg: 6 });
        for (const s of [-1, 1]) awning(kit, s > 0 ? 'Z' : 'z', b.z, b.x0 - 0.15, b.x1 + 0.15, 2.75, b.d / 2 + 0.3, 0.42, CLOTH, c, { val: 0.2 }); break;
      }
      case 'table': {
        const t = 0.74, c = sea ? SKY : CORAL; kit.b('cloth').cyl(b.x, t, b.z, 0.62, 0.03, CLOTH, { seg: 24 }); for (let k = 0; k < 4; k++) { const an = k * 1.571 + 0.78, x = b.x + Math.cos(an) * 0.61, z = b.z + Math.sin(an) * 0.61, m = mat4(x, 0, z, 0, Math.PI / 2 - an + Math.PI), put = (w, h, d, px, py, pz, col) => C.geo(new THREE.BoxGeometry(w, h, d), mat4(px, py, pz).premultiply(m), col, { cast: h > 0.3 }); put(0.42, 0.04, 0.4, 0, 0.46, 0, c); for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(0.035, 0.46, 0.035, u * 0.18, 0.23, v * 0.17, times(c, 0.8)); for (const y of [0.62, 0.76, 0.9]) put(0.42, 0.06, 0.03, 0, y, -0.19, c); for (const u of [-1, 1]) put(0.035, 0.48, 0.035, u * 0.18, 0.7, -0.19, times(c, 0.8)); }
        umbrella(kit, b.x, b.z, 1.75, 2.75, CLOTH, c); G.cyl(b.x + 0.25, t + 0.03, b.z + 0.1, 0.045, 0.12, [0.85, 0.5, 0.1], { seg: 8, cast: false }); G.cyl(b.x - 0.2, t + 0.03, b.z - 0.15, 0.045, 0.12, [0.2, 0.6, 0.65], { seg: 8, cast: false }); break;
      }
      case 'kiosk': {
        const f = sea ? 'Z' : 'z', at = sea ? b.z1 : b.z0, c = sea ? SKY : CORAL; C.box(b.x0, 0, b.z0, b.x1, 1.06, b.z1, 1, c); P.box(b.x0 + 0.05, 1.06, b.z0 + 0.05, b.x1 - 0.05, b.y1 - 0.12, b.z1 - 0.05, 4, CAP); cap(b.x0, b.y1 - 0.12, b.z0, b.x1, b.z1, 0.12, 0.08); const put = onWall(f, at); put(G, b.x0 + 0.3, 1.12, -0.04, b.x1 - 0.3, 2.05, -0.03, DARK); W.box(b.x0 + 0.1, 1.06, sea ? b.z1 - 0.1 : b.z0 - 0.22, b.x1 - 0.1, 1.12, sea ? b.z1 + 0.22 : b.z0 + 0.1, 2, [1, 0.9, 0.75], O);
        for (let k = 0; k < Math.floor(b.w / 0.42); k++) put(C, b.x0 + 0.08 + k * 0.42, 0.1, 0, b.x0 + 0.29 + k * 0.42, 0.98, 0.012, CLOTH); awning(kit, f, sea ? at : at, b.x0 - 0.1, b.x1 + 0.1, 2.46, 1.1, 0.34, CLOTH, c); board(S, f, sea ? at + 0.02 : at - 0.02, b.x, 2.24, 2.3, 0.31, signUV(ROWS, sea ? 3 : 4), c); break;
      }
      case 'shed': case 'hut': {
        P.box(b.x0, 0, b.z0, b.x1, b.y1 - 0.75, b.z1, 4, b.m === 'hut' ? [0.86, 0.72, 0.5] : WHITE); const y = b.y1 - 0.75, r = b.d / 2; P.geo(new THREE.CylinderGeometry(1, 1, b.w, 20, 1, false, -Math.PI / 2, Math.PI), mat4(b.x, y, b.z, 0, 0, Math.PI / 2).multiply(mat4(0, 0, 0, 0, 0, 0, 0.75, 1, r)), CAP, { tile: 4 });
        const k = DOORS[i % 5]; for (const s of [-1, 1]) { const f = s > 0 ? 'X' : 'x', at = s > 0 ? b.x1 : b.x0; archPanel(C, f, at, b.z, 0, 1.2, 2.05, 0.05, s > 0 ? k : times(k, 0.95)); } for (const s of [-1, 1]) pane(kit, s > 0 ? 'Z' : 'z', s > 0 ? b.z1 : b.z0, b.x, 1.2, 0.7, 0.8, k); break;
      }
      case 'crate': kit.b('crate').box(...a, 0); break;
      case 'planter': P.box(...a, 4, CAP, { skip: 'Y' }); P.box(b.x0 - 0.04, b.y1 - 0.12, b.z0 - 0.04, b.x1 + 0.04, b.y1, b.z1 + 0.04, 4, CAP, { fine: false }); bed(kit, b.x0 + 0.08, b.z0 + 0.08, b.x1 - 0.08, b.z1 - 0.08, b.y1, { h: 0.42, gap: 0.3, seed: i }); break;
      case 'well': { const r = b.r; kit.b('rock').lathe([[r, 0], [r, b.h], [r - 0.22, b.h], [r - 0.22, 0.2], [0, 0.2]], b.x, 0, b.z, [1.1, 1.08, 1.02], { seg: 22, uv: [3, 1] }); for (const s of [-1, 1]) W.box(b.x + s * (r - 0.12) - 0.06, b.h, b.z - 0.06, b.x + s * (r - 0.12) + 0.06, 2.2, b.z + 0.06, 1, [0.7, 0.5, 0.35]); W.box(b.x - r, 2.1, b.z - 0.07, b.x + r, 2.24, b.z + 0.07, 1, [0.7, 0.5, 0.35]); G.cyl(b.x, b.h + 0.02, b.z, 0.16, 0.3, SKY, { seg: 12 }); break; }
    }
  });
  // rounded doorways of the walk-through house
  for (const s of [1, -1]) { for (const [ax, at, m, w] of [['z', -25.8, 9.45, 1.7], ['x', 6.2, -23.75, 1.7], ['x', 12.8, -20.95, 1.7]]) archTop(P, ax, at * s, m * s, w, 2.31, 0.6, 0.42, CAP); for (const [f, at, u] of [['z', 6, -20.5], ['Z', 6.4, -20.5]]) { const ff = s > 0 ? f : f === 'z' ? 'Z' : 'z'; onWall(ff, at * s)(C, u * s - 1.05, 1.02, 0, u * s + 1.05, 1.1, 0.1, BLUE); onWall(ff, at * s)(C, u * s - 1.05, 2.2, 0, u * s + 1.05, 2.28, 0.05, BLUE); } }
  // flags over the squares and the street
  const FL = [CORAL, CLOTH, SKY, SUN, CLOTH, TEAL]; bunting(kit, [-18, 3.9, 13], [-14.5, 5.6, 26], 0.7, FL); bunting(kit, [-4.5, 4, 5.6], [-2, 5.8, 26], 1, FL); bunting(kit, [18, 4.6, 6], [14, 5.8, 26], 0.9, FL); bunting(kit, [-26, 5.4, 26], [-30, 5.2, 26], 0.4, FL); bunting(kit, [27, 4, 3], [38, 4.3, 6], 0.7, FL); bunting(kit, [-27, 4, -3], [-38, 4.3, -6], 0.7, FL);

  kit.floors = [{ surf: 'flag', tile: 5, rect: [-39, -27, 39, 27] }];

  // ---- the island around the arena ----
  const FP = kit.f('plaster'), FC = kit.f('paint'), r2 = dice(23), noise = (x, z) => Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.09) * 1.8 + Math.sin(x * 0.19 + z * 0.13) * 0.8, up = (x, z) => Math.max(0, z - 33) * 0.5 - Math.max(0, z - 92) * 0.42;
  const height = (x, z) => { const ax = Math.abs(x), n = noise(x, z); if (ax < 41 && z > -28 && z < 33) return -0.4; let h = up(x, z) + n * (z > 33 || ax > 46 ? 1 : 0.2) + 0.2; const coast = 74 + Math.sin(z * 0.06) * 12 + (z > 0 ? z * 0.4 : 0); if (ax > coast) h -= (ax - coast) * 0.9; if (z < -27) h -= (-27 - z) * 2.2; return Math.max(-8, h); };
  land(kit, 'rock', [-170, -40, 170, 170], 68, 42, height, (x, y) => (y > 1.5 + noise(z0(x), y) ? [0.92, 0.9, 0.78] : [0.95, 0.84, 0.7]), 9);
  kit.f('rock').box(-41, -7, -28.4, 41, -0.06, -26.62, 9, [0.9, 0.82, 0.7], { skip: 'y' });
  const cube = (x, y, z, w, h, d, c) => { FP.box(x - w / 2, y - 3, z - d / 2, x + w / 2, y + h, z + d / 2, 4, c); FP.box(x - w / 2 - 0.1, y + h, z - d / 2 - 0.1, x + w / 2 + 0.1, y + h + 0.25, z + d / 2 + 0.1, 4, CAP); const k = DOORS[Math.floor(r2() * 5)]; for (let u = -w / 2 + 1.1; u < w / 2 - 0.6; u += r2(1.7, 2.6)) for (let v = 1.2; v < h - 0.8; v += 2.7) if (r2() > 0.25) FC.box(x + u - 0.4, y + v, z - d / 2 - 0.05, x + u + 0.4, y + v + 1.2, z - d / 2, 1, r2() > 0.45 ? k : DARK, { skip: 'Zxy' }); };
  for (let q = 0; q < 7; q++) for (let x = -88 + (q % 2) * 4; x < 90; x += r2(7.5, 10.5)) { const z = 37 + q * 8.4 + r2(-1.5, 1.5), y = height(x, z), w = r2(5, 8), h = r2(3.4, 6.4); if (r2() < 0.1) { if (r2() < 0.8) for (let k = 0; k < 2; k++) crown(kit, x + k * 2.4, y + 2.6, z, 0.8, 3, { n: 18, size: 1.5, cell: 'hedge', far: true, seed: x + k }); continue; } cube(x, y, z, w, h, r2(5, 7), TINT[Math.floor(r2() * 7)]); if (r2() < 0.16) { FP.cyl(x, y + h, z, 2.1, 1, CAP, { seg: 16 }); FC.ball(x, y + h + 1, z, 2.05, BLUE, { seg: 16, rows: 7, to: Math.PI / 2 }); FC.cyl(x, y + h + 3, z, 0.05, 0.9, CAP, { seg: 5 }); } }
  for (const s of [-1, 1]) for (let q = 0; q < 3; q++) for (let z = -18; z < 34; z += r2(8, 11)) { const x = s * (45 + q * 8.6), y = height(x, z); cube(x, y, z, 6.4, r2(3.5, 6.5) + (q ? 0 : 1.2), r2(5, 7), TINT[Math.floor(r2() * 7)]); }
  // windmills on the ridge; their sails turn (see live)
  kit.mills = []; for (const [x, z] of [[-46, 98], [-20, 104], [8, 99]]) { const y = height(x, z) - 0.5; FP.cyl(x, y, z, 4, 9, CAP, { seg: 20, top: 3.3 }); FC.cyl(x, y + 9, z, 3.9, 3.4, rgb(0x9a6b3f), { seg: 20, top: 0.2 }); for (const a of [0, 2.1, 4.2]) FC.box(x + Math.cos(a) * 1.6 - 0.4, y + 4, z - 4.1, x + Math.cos(a) * 1.6 + 0.4, y + 5.3, z - 3, 1, BLUE); kit.mills.push([x, y + 8.6, z - 4.6]); }
  // jetty, moored boats, sails and far islands
  const FW = kit.f('wood'); FW.box(-26, -1.2, -50, -22.6, -0.95, -28, 2, [1, 0.9, 0.75]); for (let z = -30; z > -51; z -= 4) for (const x of [-26, -22.6]) FW.box(x - 0.14, -5, z - 0.14, x + 0.14, -0.2, z + 0.14, 1, [0.7, 0.55, 0.4]);
  for (const [x, z, a, c, t] of [[-29.4, -36, 1.5, CORAL, CLOTH], [-19.6, -33, 1.62, SUN, BLUE], [-19.4, -43, 1.5, CLOTH, SKY], [4, -38, 0.3, SKY, CLOTH], [20, -34, -0.2, TEAL, CLOTH], [33, -45, 0.6, CORAL, CLOTH]]) { boat(kit, x, -2.75, z, 5.6, 2, 1.5, a, c, t, { far: true }); FC.cyl(x, -2, z, 0.05, 3.4, [0.8, 0.7, 0.55], { seg: 5 }); }
  for (const [x, z, k] of [[-70, -170, 1], [30, -210, 1.3], [96, -150, 0.9], [-150, -260, 1.4], [170, -290, 1.3]]) { boat(kit, x, -2.9, z, 13 * k, 4 * k, 3 * k, 0.1, CLOTH, BLUE, { far: true }); const m = new THREE.Shape([[0, 0], [5.4 * k, 0], [0, 15 * k]].map(p => new THREE.Vector2(...p))); FC.cyl(x - 0.1, 0, z, 0.12, 16.5 * k, [0.9, 0.9, 0.88], { seg: 5 }); FC.slab(m, 0.1, mat4(x + 0.3, 1.4, z), [0.98, 0.98, 0.95]); FC.slab(m, 0.1, mat4(x - 0.5, 1.4, z, 0, 0, 0, -0.72, 0.88, 1), [0.98, 0.98, 0.95]); }
  for (const [x, z, w, h, d] of [[-300, -430, 130, 58, 60], [60, -520, 190, 74, 70], [380, -400, 110, 50, 60], [-520, -330, 90, 46, 70]]) { const isl = new THREE.SphereGeometry(1, 26, 10, 0, Math.PI * 2, 0, Math.PI / 2), pp = isl.attributes.position; for (let i = 0; i < pp.count; i++) { const n = 1 + Math.sin(pp.getX(i) * 7 + pp.getZ(i) * 5) * 0.1 + Math.sin(pp.getX(i) * 17) * 0.05; pp.setXYZ(i, pp.getX(i) * n, Math.min(0.72, pp.getY(i) * n), pp.getZ(i) * n); } isl.computeVertexNormals(); kit.f('rock').geo(isl, mat4(x, -4, z, 0, 0, 0, w, h, d), [0.8, 0.62, 0.48], { tile: 60 }); for (let k = 0; k < 26; k++) { const u = r2(-0.62, 0.62); FC.box(x + u * w - 1.6, -4 + h * 0.7, z + r2(0, 0.3) * d, x + u * w + 1.6, -4 + h * 0.72 + r2(2.4, 5), z + d * 0.5, 1, CAP); } }
  kit.waters = [{ x0: -800, z0: -700, x1: 800, z1: 220, y: -2.4, nx: 40, nz: 46, wave: 15, deep: [0.004, 0.085, 0.2], bright: [0.02, 0.36, 0.42], shallow: (x, z) => { const d = Math.min(1, Math.max(0, (-26 - z) / 90)) + Math.max(0, Math.abs(x) - 95) / 110; return Math.max(0, 1 - d * 1.15); } }];
}
const z0 = x => x * 0.4;

function paint(p) {
  // pebble mosaics around the fountains and in front of the chapel
  const ring = (x, z, r) => { const pet = (n, r0, r1, c) => { p.fillStyle = c; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, w = 3.1416 / n; p.beginPath(); p.moveTo(x + Math.cos(a - w) * r0, z + Math.sin(a - w) * r0); p.quadraticCurveTo(x + Math.cos(a) * r1 * 1.12, z + Math.sin(a) * r1 * 1.12, x + Math.cos(a + w) * r0, z + Math.sin(a + w) * r0); p.fill(); } }, band = (r0, w, c) => { p.strokeStyle = c; p.lineWidth = w; p.beginPath(); p.arc(x, z, r0, 0, 7); p.stroke(); }; p.fillStyle = '#e9e3d5'; p.beginPath(); p.arc(x, z, r, 0, 7); p.fill(); band(r - 0.12, 0.24, '#2d6fae'); band(r - 0.5, 0.1, '#34424f'); pet(18, r * 0.62, r * 0.86, '#3f5a70'); pet(18, r * 0.62, r * 0.76, '#e9e3d5'); band(r * 0.6, 0.12, '#2d6fae'); };
  p.globalAlpha = 0.9; ring(-22.6, 1.5, 3.5); ring(22.6, -1.5, 3.5); ring(-13.4, 1.9, 2.3); ring(13.4, -1.9, 2.3);
  for (const s of [-1, 1]) { p.fillStyle = '#efe9db'; p.fillRect(-1.6, s > 0 ? 5.5 : -8.4, 3.2, 2.9); p.strokeStyle = '#2d6fae'; p.lineWidth = 0.12; p.strokeRect(-1.4, s > 0 ? 5.7 : -8.2, 2.8, 2.5); }
  p.globalCompositeOperation = 'destination-out'; const r = dice(5); for (let i = 0; i < 9000; i++) { p.globalAlpha = r(0, 0.6); p.beginPath(); p.arc(r(-40, 40), r(-28, 28), r(0, 0.09), 0, 7); p.fill(); }
}
const C = { chapel: WHITE, house: WHITE, terrace: WHITE, landing: WHITE, row: [0.68, 0.62, 0.55], boat: [0.4, 0.3, 0.25], cart: [0.4, 0.3, 0.2], kiosk: [0.45, 0.45, 0.45], crate: [0.35, 0.2, 0.09], table: [0.6, 0.62, 0.6], dome: b => (b.y0 > 3 ? [0.3, 0.42, 0.65] : WHITE), fountain: [0.5, 0.6, 0.6], pot: [0.4, 0.2, 0.12], planter: [0.6, 0.6, 0.5], well: [0.5, 0.45, 0.36], treepot: [0.6, 0.6, 0.55] };
export default {
  id: 'azure', level: azure, draw, paint,
  signs: () => signSheet(NAMES.map((n, i) => [ROWS[i], (g, w, h) => { g.font = '700 104px "Saira Condensed", Impact, sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, h / 2 + 4, 980); }])),
  albedo: b => { const c = C[b.m]; return typeof c === 'function' ? c(b) : c || times(WHITE, 0.92); }, floor: [0.5, 0.46, 0.4],
  sun: { dir: [-0.52, 0.8, -0.5], color: [1, 0.95, 0.85], power: 4.3 },
  sky: { zenith: [0.05, 0.19, 0.6], mid: [0.16, 0.42, 0.86], horizon: [0.6, 0.79, 0.95], ground: [0.32, 0.42, 0.46], glow: [1, 0.97, 0.9], clouds: { cover: 0.3, seed: 8.4, scale: 0.9 } },
  fog: [0xbfe0f4, 130, 1100], top: 9.5, dirt: '70,58,44',
  live(world, kit) {
    const s = new THREE.Shape(); s.moveTo(0.1, 0); s.lineTo(6.2, -0.4); s.lineTo(5.9, 1.5); s.lineTo(1.2, 0.5); const g = new THREE.BufferGeometry(), p = []; const blade = new THREE.ShapeGeometry(s), bp = blade.attributes.position, bi = blade.index.array; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; for (const i of bi) p.push(bp.getX(i) * Math.cos(a) - bp.getY(i) * Math.sin(a), bp.getX(i) * Math.sin(a) + bp.getY(i) * Math.cos(a), 0); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xf6f3ea, side: THREE.DoubleSide }), 3), M = new THREE.Matrix4(); m.frustumCulled = false; world.root.add(m); const fly = birds(world.root, 12, [0, 24, -34], 30);
    return t => { kit.mills.forEach(([x, y, z], i) => m.setMatrixAt(i, M.makeRotationZ(t * 0.35 + i).setPosition(x, y, z))); m.instanceMatrix.needsUpdate = true; fly(t); };
  },
};
