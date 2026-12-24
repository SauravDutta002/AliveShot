import { MOVE } from './config.js';

const EPS = 0.001;
export function overlap(level, x, y, z, h, r = MOVE.radius) {
  let top = -1;
  for (const b of level.near(x, z)) {
    if (x + r > b.x0 + EPS && x - r < b.x1 - EPS && z + r > b.z0 + EPS && z - r < b.z1 - EPS &&
        y + h > b.y0 + EPS && y < b.y1 - EPS && b.y1 > top) top = b.y1;
  }
  return top; // highest top among overlapped boxes, or -1
}
/** Height of the highest floor at or under y. */
export function floorBelow(level, x, y, z, r = MOVE.radius) {
  let top = 0;
  for (const b of level.near(x, z)) {
    if (b.y1 <= y + EPS && b.y1 > top && x + r > b.x0 + EPS && x - r < b.x1 - EPS && z + r > b.z0 + EPS && z - r < b.z1 - EPS) top = b.y1;
  }
  return top;
}
function slideAxis(level, b, k, v, dist, h) {
  if (!dist) return;
  const old = b[k];
  b[k] += dist;
  const top = overlap(level, b.x, b.y, b.z, h);
  if (top < 0) return;
  if (b.grounded && top - b.y <= MOVE.step && overlap(level, b.x, top, b.z, h) < 0) { b.y = top; return; }
  b[k] = old;
  // creep up to the surface so fast bodies do not stop short of it
  let step = dist / 2;
  for (let i = 0; i < 5; i++, step /= 2) {
    b[k] += step;
    if (overlap(level, b.x, b.y, b.z, h) >= 0) b[k] -= step;
  }
  b[v] = 0;
}
/** Advances body {x,y,z,vx,vy,vz,grounded} through a level by dt with collision, stair stepping and gravity. */
export function moveBody(level, b, dt, h) {
  const n = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy, b.vz) * dt / 0.25)), s = dt / n;
  b.landed = 0; b.launched = false;
  for (let i = 0; i < n; i++) {
    const was = b.grounded && b.vy <= 0;
    slideAxis(level, b, 'x', 'vx', b.vx * s, h);
    slideAxis(level, b, 'z', 'vz', b.vz * s, h);
    b.vy -= MOVE.gravity * s;
    const fl = floorBelow(level, b.x, b.y, b.z);
    const ny = b.y + b.vy * s;
    if (b.vy <= 0 && (ny <= fl || (was && b.y - fl <= MOVE.step))) {
      if (!b.grounded) b.landed = -b.vy;
      b.y = fl; b.vy = 0; b.grounded = true;
      const pad = b.y < 0.1 && level.pads.find(q => Math.hypot(b.x - q.x, b.z - q.z) < q.r);
      if (pad) { b.vy = pad.v; b.grounded = false; b.launched = true; }
    } else {
      b.grounded = false;
      if (b.vy > 0 && overlap(level, b.x, ny, b.z, h) >= 0) b.vy = 0; else b.y = ny;
    }
  }
}

/** Ray vs player at feet position. Returns { t, part } (part: 0 legs, 1 body, 2 head) or null. */
export function rayPlayer(ox, oy, oz, dx, dy, dz, p, h, yaw) {
  const k = h / MOVE.stand;
  // the head sits slightly ahead of the feet because the pose leans into the gun
  const hx = p.x - Math.sin(yaw) * 0.06 - ox, hy = p.y + 1.63 * k - oy, hz = p.z - Math.cos(yaw) * 0.06 - oz;
  const m = hx * dx + hy * dy + hz * dz, d2 = hx * hx + hy * hy + hz * hz - m * m, R = 0.185;
  let best = null;
  if (m > 0 && d2 < R * R) best = { t: m - Math.sqrt(R * R - d2), part: 2 };
  // body: vertical cylinder
  const r = 0.31, px = ox - p.x, pz = oz - p.z, a = dx * dx + dz * dz;
  if (a > 1e-8) {
    const bq = px * dx + pz * dz, c = px * px + pz * pz - r * r, disc = bq * bq - a * c;
    if (disc >= 0) {
      const t = (-bq - Math.sqrt(disc)) / a, y = oy + dy * t - p.y;
      if (t > 0 && y > 0 && y < 1.47 * k && (!best || t < best.t)) best = { t, part: y < 0.8 * k ? 0 : 1 };
    }
  }
  return best;
}

/** One fixed step of grenade flight, identical on server and clients. */
export const NADE_DT = 1 / 60;
export function stepNade(g, raycast) {
  g.vy -= 17 * NADE_DT;
  const sp = Math.hypot(g.vx, g.vy, g.vz);
  if (sp < 0.05) return false;
  const hit = raycast(g.x, g.y, g.z, g.vx / sp, g.vy / sp, g.vz / sp, sp * NADE_DT + 0.08);
  if (hit) {
    const [nx, ny, nz] = hit.n, dot = g.vx * nx + g.vy * ny + g.vz * nz;
    g.vx = (g.vx - 2 * dot * nx) * 0.55 ; g.vz = (g.vz - 2 * dot * nz) * 0.55;
    g.vy = (g.vy - 2 * dot * ny) * 0.42;
    return -dot > 1.2; // audible bounce
  }
  g.x += g.vx * NADE_DT; g.y += g.vy * NADE_DT; g.z += g.vz * NADE_DT;
  return false;
}
