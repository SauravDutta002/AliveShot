// A level is a list of axis-aligned boxes, used for rendering, movement, bullets, bot navigation and the minimap.
// makeLevel gives a map file the tools to place boxes, and returns the level with its ray and collision queries.
const CELL = 4; // metres per side of the lookup grid

export function makeLevel({ id, name, arena }, build) {
  const boxes = [], pads = [];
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
  /** Wall along an axis with rectangular openings [from, to, y0, y1]. */
  function wall(axis, at, a0, a1, height, openings, m = 'panel', t = 0.4, opt = {}) {
    const cuts = [...new Set([a0, a1, ...openings.flatMap(o => [o[0], o[1]])])].sort((p, q) => p - q);
    const put = (a, b, y0, y1) => {
      if (b - a < 0.01 || y1 - y0 < 0.01) return;
      const mid = (a + b) / 2, len = b - a;
      axis === 'x' ? add(mid, y0, at, len, y1 - y0, t, m, opt) : add(at, y0, mid, t, y1 - y0, len, m, opt);
    };
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1], mid = (a + b) / 2;
      const holes = openings.filter(o => mid > o[0] && mid < o[1]).sort((p, q) => p[2] - q[2]);
      let y = 0;
      for (const o of holes) { put(a, b, y, o[2]); y = o[3]; }
      put(a, b, y, height);
    }
  }
  /** Round pillar, pot, well or tree trunk (and its copy): three boxes whose outline follows a circle. The first is drawn. */
  function round(x, y, z, r, h, m, opt = {}) {
    pair(x, y, z, r * 1.9, h, r * 0.84, m, { ...opt, r });
    pair(x, y, z, r * 0.84, h, r * 1.9, 'hull'); pair(x, y, z, r * 1.5, h, r * 1.5, 'hull');
  }
  /** Stairs (and their copy) climbing from x,z in direction [dx, dz]: n steps of 0.35 m. */
  function stairs(x, z, dx, dz, n, width, m = 'stair', run = 0.46) {
    for (let i = 0; i < n; i++) pair(x + dx * (i + 0.5) * run, 0, z + dz * (i + 0.5) * run, dx ? run : width, (i + 1) * 0.35, dx ? width : run, m, { dir: [dx, dz], i });
  }
  /** Launch pad (and its mirrored copy): throws anyone who steps on it upwards at speed v. */
  function pad(x, z, v) { for (const s of [1, -1]) pads.push({ x: x * s, z: z * s, r: 0.95, v }); }
  const { pickups, left } = build({ add, pair, wall, round, stairs, pad });
  const spawns = [left, left.map(([x, z]) => [-x, -z])];

  // ---- lookup grid: each cell lists the boxes that touch it ----
  const X = arena.x + CELL, Z = arena.z + CELL, NX = Math.ceil(X * 2 / CELL), NZ = Math.ceil(Z * 2 / CELL);
  const fill = (list, pad) => {
    const cells = Array.from({ length: NX * NZ }, () => []);
    for (const b of list) {
      const i1 = Math.min(NX - 1, Math.floor((b.x1 + pad + X) / CELL)), j0 = Math.max(0, Math.floor((b.z0 - pad + Z) / CELL)), j1 = Math.min(NZ - 1, Math.floor((b.z1 + pad + Z) / CELL));
      for (let i = Math.max(0, Math.floor((b.x0 - pad + X) / CELL)); i <= i1; i++) for (let j = j0; j <= j1; j++) cells[j * NX + i].push(b);
    }
    return cells;
  };
  const solidShot = boxes.filter(b => !b.noshot), body = fill(boxes, 1), shot = fill(solidShot, 0.01), NONE = [];
  /** Boxes that anything within a metre of x,z could touch. */
  const near = (x, z) => body[Math.floor((z + Z) / CELL) * NX + Math.floor((x + X) / CELL)] || NONE;

  /** Nearest hit of a ray with the level: { t, n:[x,y,z], box } or null. d must be unit length. */
  function raycast(ox, oy, oz, dx, dy, dz, max = 200) {
    let best = max, axisHit = -1, bb = null;
    if (dy < -1e-6) { const t = -oy / dy; if (t >= 0 && t < best) { best = t; axisHit = 1; } }
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    const test = list => {
      for (let q = 0; q < list.length; q++) {
        const b = list[q];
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
        best = lo; bb = b; axisHit = axis;
      }
    };
    let i = Math.floor((ox + X) / CELL), j = Math.floor((oz + Z) / CELL);
    if (i < 0 || j < 0 || i >= NX || j >= NZ) test(solidShot);
    else {
      // walk the grid cells under the ray, nearest first, and stop once a hit is closer than the next cell
      const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, stepX = Math.abs(CELL * ix), stepZ = Math.abs(CELL * iz);
      let tx = Math.abs(dx) < 1e-9 ? Infinity : ((i + (dx > 0 ? 1 : 0)) * CELL - X - ox) * ix, tz = Math.abs(dz) < 1e-9 ? Infinity : ((j + (dz > 0 ? 1 : 0)) * CELL - Z - oz) * iz;
      for (;;) {
        test(shot[j * NX + i]);
        const t = tx < tz ? tx : tz; if (t > best) break;
        if (tx < tz) { i += si; tx += stepX; if (i < 0 || i >= NX) break; } else { j += sj; tz += stepZ; if (j < 0 || j >= NZ) break; }
      }
    }
    if (axisHit < 0) return null;
    return { t: best, n: axisHit === 0 ? [dx > 0 ? -1 : 1, 0, 0] : axisHit === 1 ? [0, dy > 0 ? -1 : 1, 0] : [0, 0, dz > 0 ? -1 : 1], box: bb };
  }
  function clear(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1e-6;
    return !raycast(ax, ay, az, dx / l, dy / l, dz / l, l - 0.05);
  }
  return { id, name, ARENA: arena, boxes, pads, pickups, spawns, near, raycast, clear };
}
