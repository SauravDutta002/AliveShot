// HARBOR 9 - every solid in the level is an axis-aligned box, used for rendering,
// movement, bullets, bot navigation and the minimap.
export const ARENA = { x: 42, z: 28 };

export const boxes = [];
/** x,z = centre, y = bottom. opt.noshot: bullets pass. opt.clip: invisible. */
function add(x, y, z, w, h, d, m, opt = {}) {
  boxes.push({
    x, y, z, w, h, d, m, ...opt,
    x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2,
  });
}
/** Adds the box and its copy rotated 180 degrees, so both teams get the same map. */
function pair(x, y, z, w, h, d, m, opt = {}) {
  add(x, y, z, w, h, d, m, opt);
  add(-x, y, -z, w, h, d, m, { ...opt, c: opt.c2 ?? opt.c, flip: true });
}
const CH = 2.6, CW = 2.5;
const cont = (x, y, z, len, axis, c, c2) =>
  pair(x, y, z, axis === 'x' ? len : CW, CH, axis === 'x' ? CW : len, 'container', { c, c2, axis });
const crate = (x, z, s = 1.3, y = 0) => pair(x, y, z, s, s, s, 'crate');

/** Wall along an axis with rectangular openings [from, to, y0, y1]. */
function wall(axis, at, a0, a1, height, openings, m = 'panel', t = 0.4) {
  const cuts = [...new Set([a0, a1, ...openings.flatMap(o => [o[0], o[1]])])].sort((p, q) => p - q);
  const put = (a, b, y0, y1) => {
    if (b - a < 0.01 || y1 - y0 < 0.01) return;
    const mid = (a + b) / 2, len = b - a;
    axis === 'x' ? add(mid, y0, at, len, y1 - y0, t, m) : add(at, y0, mid, t, y1 - y0, len, m);
  };
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], b = cuts[i + 1], mid = (a + b) / 2;
    const holes = openings.filter(o => mid > o[0] && mid < o[1]).sort((p, q) => p[2] - q[2]);
    let y = 0;
    for (const o of holes) { put(a, b, y, o[2]); y = o[3]; }
    put(a, b, y, height);
  }
}

// ---- perimeter -------------------------------------------------------------
add(0, 0, -28.4, 85, 1.1, 0.8, 'quay');                                  // sea side: low wall
add(0, 1.1, -28.4, 85, 20, 0.8, 'clip', { clip: true, noshot: true });
add(0, 0, 28.4, 85, 5, 0.8, 'concrete');
add(0, 5, 28.4, 85, 16, 0.8, 'clip', { clip: true, noshot: true });
for (const s of [-1, 1]) {
  add(42.4 * s, 0, 0, 0.8, 5, 57.6, 'concrete');
  add(42.4 * s, 5, 0, 0.8, 16, 57.6, 'clip', { clip: true, noshot: true });
}

// ---- central warehouse (22 x 18, open steel roof) ---------------------------
const H = 6.2, MZ = 2.8;
wall('z', -11, -9, 9, H, [[-2.6, 2.6, 0, 3.4], [-8, -6, 3.9, 5.3], [6, 8, 3.9, 5.3]]);
wall('z', 11, -9, 9, H, [[-2.6, 2.6, 0, 3.4], [-8, -6, 3.9, 5.3], [6, 8, 3.9, 5.3]]);
wall('x', -9, -11, 11, H, [[-8.5, -5.5, 0, 2.5], [1, 4.4, 1.1, 2.3], [-8, -3, 3.9, 5.3], [2, 8, 3.9, 5.3]]);
wall('x', 9, -11, 11, H, [[5.5, 8.5, 0, 2.5], [-4.4, -1, 1.1, 2.3], [3, 8, 3.9, 5.3], [-8, -2, 3.9, 5.3]]);
for (let x = -8; x <= 8; x += 4) add(x, H - 0.45, 0, 0.3, 0.45, 18, 'steel');
for (const z of [-4.5, 4.5]) add(0, H - 0.2, z, 22, 0.2, 0.3, 'steel');
pair(0, MZ - 0.2, -7.1, 21.6, 0.2, 3.4, 'grate');                        // mezzanines
add(0, MZ - 0.2, 0, 2.6, 0.2, 10.8, 'grate');                             // bridge
for (let i = 0; i < 8; i++)                                               // stairs up
  pair(4.2 + i * 0.46, 0, -4.7, 0.46, (i + 1) * 0.35, 1.4, 'step');
pair(8.6, 0, -4.7, 1.5, MZ, 1.4, 'step');
pair(-6.05, MZ, -5.45, 9.4, 1, 0.08, 'rail', { noshot: true, axis: 'x' });
pair(2.6, MZ, -5.45, 2.4, 1, 0.08, 'rail', { noshot: true, axis: 'x' });
pair(-1.26, MZ, 0, 0.08, 1, 10.4, 'rail', { noshot: true, axis: 'z' });
for (const [x, z] of [[-10.5, -5.6], [-1.1, -5.6]]) pair(x, 0, z, 0.24, MZ - 0.2, 0.24, 'steel');
crate(-4.6, 0.6); crate(-4.6, 1.9); crate(-4.6, 1.2, 1.1, 1.3);
crate(-8.6, 5.4, 1.1);
pair(0, 0, -2.4, 2.2, 1.5, 1.2, 'machine');
pair(-9.6, 0, -4.4, 1.2, 1.2, 2.2, 'machine');

// ---- spawn yards -----------------------------------------------------------
cont(-31, 0, 0, 12, 'z', 0xb8501f, 0x1f6f96);
cont(-31, CH, 2.9, 6, 'z', 0x8d8a80, 0x8d8a80);
crate(-28.9, -4.6); crate(-28.9, -3.3, 1.1);
pair(-26, 0, 0, 0.6, 1.05, 4, 'barrier', { axis: 'z' });
pair(-36.5, 0, 9.4, 3.6, 1.05, 0.7, 'sandbag', { axis: 'x' });
pair(-36.5, 0, -9.4, 3.6, 1.05, 0.7, 'sandbag', { axis: 'x' });

// ---- lane by the water -------------------------------------------------------
cont(-20, 0, -24.8, 12, 'x', 0x2e5d4b, 0x8c2f2a);
cont(-17, CH, -24.8, 6, 'x', 0xc99a2e, 0xc99a2e);
cont(-20.5, 0, -14.6, 6, 'x', 0x7c2f2c, 0x34536e);
crate(-24.3, -14.9); crate(-26.7, -24.7, 1.2); crate(-16.3, -20.2);
pair(-9.6, 0, -19.4, 0.6, 1.05, 3.6, 'barrier', { axis: 'z' });
pair(-9, 0, -13.2, 3.4, 1.05, 0.7, 'sandbag', { axis: 'x' });
cont(-5.6, 0, -24.4, 6, 'z', 0x34536e, 0x6d4a7a);
pair(-13.2, 0, -26.6, 0.62, 0.92, 0.62, 'barrel', { c: 0x9c3b22 });
pair(-12.5, 0, -26.2, 0.62, 0.92, 0.62, 'barrel', { c: 0x2f6a8a });
pair(-12.9, 0, -12.2, 0.62, 0.92, 0.62, 'barrel', { c: 0xb98a2a });

// flatbed truck parked across the middle of each lane
pair(1.6, 0.55, -18.6, 7.4, 0.35, 2.4, 'truckbed');
pair(-3.2, 0.45, -18.6, 2.1, 2.2, 2.3, 'truckcab');
pair(3.4, 0.9, -18.6, 1.9, 1.7, 2.1, 'cargo');

// ---- container maze lane (the mirrored half of the lane above) -----------------
cont(-24.6, 0, 13.6, 6, 'z', 0xc99a2e, 0x2e5d4b);
cont(-18.6, 0, 21.6, 12, 'x', 0x34536e, 0x7c2f2c);
cont(-21.4, CH, 21.6, 6, 'x', 0x8c2f2a, 0x34536e);
cont(-17.2, 0, 12.4, 6, 'x', 0x8d8a80, 0x8d8a80);
crate(-13.4, 12.6); crate(-27.4, 21); crate(-13.8, 25.8, 1.2); crate(-21.8, 17.2, 1.1);
pair(-10.2, 0, 15.4, 3.6, 1.05, 0.6, 'barrier', { axis: 'x' });
pair(-31.6, 0, 18.4, 0.7, 1.05, 3.4, 'sandbag', { axis: 'z' });
pair(-26.2, 0, 9, 0.62, 0.92, 0.62, 'barrel', { c: 0x9c3b22 });
pair(-25.4, 0, 26.6, 0.62, 0.92, 0.62, 'barrel', { c: 0x2f6a8a });

// ---- sniper towers -----------------------------------------------------------
const TX = -37.4, TZ = -23.4, TH = 3.85;
pair(TX, TH - 0.2, TZ, 4.2, 0.2, 4.2, 'grate');
for (const [dx, dz] of [[-1.95, -1.95], [1.95, -1.95], [-1.95, 1.95], [1.95, 1.95]])
  pair(TX + dx, 0, TZ + dz, 0.26, TH + 2.7, 0.26, 'steel');
pair(TX, TH + 2.7, TZ, 4.8, 0.16, 4.8, 'panel');
pair(TX + 2.05, TH, TZ, 0.12, 1.02, 4.2, 'plate');
pair(TX, TH, TZ - 2.05, 4.2, 1.02, 0.12, 'plate');
pair(TX - 2.05, TH, TZ, 0.12, 1.02, 4.2, 'plate');
for (let i = 0; i < 11; i++)
  pair(TX - 1, 0, TZ + 2.33 + (10 - i) * 0.46, 1.5, (i + 1) * 0.35, 0.46, 'step');

// ---- pickups and spawns --------------------------------------------------------
export const pickups = [
  { k: 'hp', x: 0, y: MZ, z: 0 }, { k: 'ammo', x: 7.6, y: 0, z: 0 }, { k: 'ammo', x: -7.6, y: 0, z: 0 },
  { k: 'hp', x: -13, y: 0, z: -22.4 }, { k: 'hp', x: 13, y: 0, z: 22.4 },
  { k: 'ammo', x: -21, y: 0, z: 25.4 }, { k: 'ammo', x: 21, y: 0, z: -25.4 },
  { k: 'hp', x: -28, y: 0, z: 16.5 }, { k: 'hp', x: 28, y: 0, z: -16.5 },
];
const left = [
  [-39, -14], [-39, -7], [-39, -2.5], [-39, 2.5], [-39, 7], [-39, 14], [-39, 20], [-35, -5], [-35, 0], [-35, 5],
  [-35, 13], [-35, 24], [-29, -20], [-29, -10],
];
export const spawns = [left, left.map(([x, z]) => [-x, -z])];

// ---- queries --------------------------------------------------------------------
const solidShot = boxes.filter(b => !b.noshot);

/** Nearest hit of a ray with the level: { t, n:[x,y,z], box } or null. d must be unit length. */
export function raycast(ox, oy, oz, dx, dy, dz, max = 200) {
  let best = max, bn = null, bb = null;
  if (dy < -1e-6) { const t = -oy / dy; if (t >= 0 && t < best) { best = t; bn = [0, 1, 0]; } }
  const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
  for (const b of solidShot) {
    let a = (b.x0 - ox) * ix, c = (b.x1 - ox) * ix, axis = 0, lo, hi;
    if (a > c) { const s = a; a = c; c = s; }
    if (a !== a || c !== c) { if (ox < b.x0 || ox > b.x1) continue; a = -Infinity; c = Infinity; }
    lo = a; hi = c;
    a = (b.y0 - oy) * iy; c = (b.y1 - oy) * iy;
    if (a > c) { const s = a; a = c; c = s; }
    if (a !== a || c !== c) { if (oy < b.y0 || oy > b.y1) continue; a = -Infinity; c = Infinity; }
    if (a > lo) { lo = a; axis = 1; } if (c < hi) hi = c;
    if (lo > hi) continue;
    a = (b.z0 - oz) * iz; c = (b.z1 - oz) * iz;
    if (a > c) { const s = a; a = c; c = s; }
    if (a !== a || c !== c) { if (oz < b.z0 || oz > b.z1) continue; a = -Infinity; c = Infinity; }
    if (a > lo) { lo = a; axis = 2; } if (c < hi) hi = c;
    if (lo > hi || lo < 0 || lo >= best) continue;
    best = lo; bb = b;
    bn = axis === 0 ? [dx > 0 ? -1 : 1, 0, 0] : axis === 1 ? [0, dy > 0 ? -1 : 1, 0] : [0, 0, dz > 0 ? -1 : 1];
  }
  return bn ? { t: best, n: bn, box: bb } : null;
}
export function clear(ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1e-6;
  return !raycast(ax, ay, az, dx / l, dy / l, dz / l, l - 0.05);
}
