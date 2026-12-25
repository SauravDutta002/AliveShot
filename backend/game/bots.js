import { MOVE, WEAPONS, F } from '../shared/config.js';
import { moveBody, overlap, floorBelow } from '../shared/physics.js';

// ---- navigation: standing spots on a 1 m grid, on every floor, linked by walks, stairs, drops and launch pads ----
function makeNav(level) {
  const { ARENA, pads } = level, W = Math.floor(ARENA.x * 2), D = Math.floor(ARENA.z * 2), R = 0.36;
  const cells = Array.from({ length: W * D }, () => []), nodes = []; // node: { x, y, z, to: [[index, cost]], pad }
  const at = (i, j) => (i < 0 || j < 0 || i >= W || j >= D ? null : cells[j * W + i]);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const x = i + 0.5 - ARENA.x, z = j + 0.5 - ARENA.z, pad = pads.find(p => Math.hypot(x - p.x, z - p.z) < p.r + 0.55);
    const tops = new Set([0]); for (const b of level.near(x, z)) if (!b.clip && b.y1 < 5 && x + R > b.x0 && x - R < b.x1 && z + R > b.z0 && z - R < b.z1) tops.add(b.y1);
    for (const y of tops) if (overlap(level, x, y, z, MOVE.stand, R) < 0) { cells[j * W + i].push(nodes.length); nodes.push({ x, y, z, i, j, to: [], pad: y < 0.1 ? pad : null }); }
  }
  const landing = (i, j, y) => (at(i, j) || []).find(n => Math.abs(nodes[n].y - y) < 0.1);
  /** Walks a straight line from a node to a neighbouring cell. Returns the node it ends on, or -1. */
  const walk = (a, i, j) => {
    const tx = i + 0.5 - ARENA.x, tz = j + 0.5 - ARENA.z; let y = a.y, drop = 0;
    for (let k = 1; k <= 5; k++) {
      const x = a.x + (tx - a.x) * k / 5, z = a.z + (tz - a.z) * k / 5, f = floorBelow(level, x, y + MOVE.step, z, R);
      if (overlap(level, x, Math.max(f, drop ? y : 0), z, MOVE.stand, R) >= 0) return -1;
      if (f < y - MOVE.step) drop = Math.max(drop, y - f); else y = f;
    }
    if (drop) y = floorBelow(level, tx, y, tz, R);
    return a.y - y > 4 ? -1 : landing(i, j, y) ?? -1;
  };
  nodes.forEach((a, n) => {
    if (a.pad) { // stepping on a pad always launches: the only way on is up
      const top = a.pad.v ** 2 / 44 - 0.7;
      nodes.forEach((b, m) => { const d = Math.hypot(b.x - a.x, b.z - a.z); if (b.y > 1.8 && b.y < top && d < 5 && d > 1.4) a.to.push([m, d + 1]); });
      return;
    }
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const m = walk(a, a.i + di, a.j + dj); if (m >= 0 && m !== n) a.to.push([m, (di && dj ? 1.414 : 1) + Math.max(0, a.y - nodes[m].y - 0.5) * 0.6]);
    }
  });
  function nearest(x, y, z) {
    const ci = Math.floor(x + ARENA.x), cj = Math.floor(z + ARENA.z); let best = -1, bd = Infinity;
    for (let r = 0; r < 7 && best < 0; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
      for (const n of at(i, j) || []) { const d = Math.hypot(nodes[n].x - x, (nodes[n].y - y) * 3, nodes[n].z - z); if (d < bd) { bd = d; best = n; } }
    }
    return best;
  }
  // the links again as flat lists, which are much quicker to walk through
  const N = nodes.length, first = new Int32Array(N + 1); nodes.forEach((n, i) => { first[i + 1] = first[i] + n.to.length; }); const L = first[N], next = new Int32Array(L), step = new Float32Array(L), px = new Float32Array(N), pz = new Float32Array(N), row = new Uint8Array(N), up = new Uint8Array(N);
  nodes.forEach((n, i) => { px[i] = n.x; pz[i] = n.z; row[i] = Math.min(2, Math.floor(n.j / D * 3)); up[i] = n.y > 1.8 ? 1 : 0; n.to.forEach(([m, c], k) => { next[first[i] + k] = m; step[first[i] + k] = c; }); });
  const g = new Float32Array(N), from = new Int32Array(N), done = new Uint8Array(N), hk = new Float32Array(L + 8), hv = new Int32Array(L + 8);
  /** Waypoints [x, y, z] from a to b, or null. vary makes bots choose different lanes and floors. */
  function path(ax, ay, az, bx, by, bz, vary = false) {
    const s = nearest(ax, ay, az), e = nearest(bx, by, bz); if (s < 0 || e < 0) return null;
    g.fill(Infinity); from.fill(-1); done.fill(0); g[s] = 0;
    const lane = vary ? [Math.random() * 1.6, Math.random() * 1.6, Math.random() * 1.6] : [0, 0, 0], high = vary ? Math.random() * 1.4 - 0.4 : 0, ex = px[e], ez = pz[e]; let size = 0;
    const push = (k, v) => { let i = size++; while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
    const pop = () => { const top = hv[0], k = hk[--size], v = hv[size]; for (let i = 0; ;) { let c = 2 * i + 1; if (c >= size) { hk[i] = k; hv[i] = v; break; } if (c + 1 < size && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) { hk[i] = k; hv[i] = v; break; } hk[i] = hk[c]; hv[i] = hv[c]; i = c; } return top; };
    push(0, s);
    while (size) {
      const c = pop(); if (c === e) break;
      if (done[c]) continue; done[c] = 1;
      for (let k = first[c]; k < first[c + 1]; k++) {
        const n = next[k], cost = g[c] + step[k] * (1 + lane[row[n]] + (up[n] ? high : 0));
        if (cost < g[n]) { g[n] = cost; from[n] = c; const dx = px[n] - ex, dz = pz[n] - ez; push(cost + Math.sqrt(dx * dx + dz * dz) * 0.6, n); }
      }
    }
    if (e !== s && from[e] < 0) return null;
    const out = []; for (let c = e; c !== s && c >= 0; c = from[c]) out.push([nodes[c].x, nodes[c].y, nodes[c].z]);
    return out.reverse();
  }
  return {
    path, nodes,
    ascii: () => Array.from({ length: D }, (_, j) => Array.from({ length: W }, (_, i) => { const c = cells[j * W + i]; return !c.length ? '#' : nodes[c[0]].pad ? 'o' : c.length > 1 ? '+' : nodes[c[0]].y > 0.1 ? '^' : '.'; }).join('')).join('\n'),
  };
}
const navs = new Map();
export const navFor = level => navs.get(level) || navs.set(level, makeNav(level)).get(level);

// ---- brain -------------------------------------------------------------------------
const SKILL = [
  { react: 0.75, err: 0.085, turn: 3.2, rest: 0.55 },
  { react: 0.42, err: 0.048, turn: 5.5, rest: 0.32 },
  { react: 0.22, err: 0.024, turn: 9, rest: 0.16 },
];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const rnd = (a, b) => a + Math.random() * (b - a);

export function resetBot(p) {
  p.ai = { look: 0, target: null, react: 0, seen: 0, path: null, i: 0, repath: 0, strafe: 1, strafeT: 0, ex: 0, ey: 0, errT: 0, burst: 0, rest: 0, stuck: 0, lx: p.x, lz: p.z, last: null, nade: rnd(4, 14) };
  p.w = [0, 0, 1, 1, 2, 3, 4, 4, 5][Math.floor(Math.random() * 9)];
}

export function thinkBot(room, p, now, dt) {
  const { level } = room, ai = p.ai, sk = SKILL[room.opt.skill], wep = WEAPONS[p.w];
  if (now < room.goAt) return;
  const eye = p.y + MOVE.eyeStand;

  if (now > ai.look) {
    ai.look = now + 140 + Math.random() * 60;
    let best = null, bd = 1e9;
    for (const e of room.players.values()) {
      if (e.team === p.team || !e.alive || now < e.protect) continue;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
      const off = Math.abs(wrap(Math.atan2(-dx, -dz) - p.yaw));
      if (off > 1.15 && !(p.hurtBy === e.id && now - p.hurtAt < 2500) && d > 4) continue;
      const score = d * (e === ai.target ? 0.7 : 1);
      if (score < bd && level.clear(p.x, eye, p.z, e.x, e.y + 1.2, e.z)) { best = e; bd = score; }
    }
    if (best) {
      if (best !== ai.target) { ai.react = now + sk.react * 1000 * rnd(0.7, 1.4); ai.burst = 0; }
      ai.last = [best.x, best.y, best.z]; ai.seen = now;
      ai.target = best;
    } else if (now - ai.seen > 350) {
      if (ai.target) ai.path = null; // go and check where they were
      ai.target = null;
    }
  }

  let mx = 0, mz = 0, speed = MOVE.walk * wep.speed, wantYaw = p.yaw, wantPitch = 0;
  const t = ai.target && ai.target.alive ? ai.target : null;
  if (t) {
    const dx = t.x - p.x, dz = t.z - p.z, dist = Math.hypot(dx, dz) || 1;
    if (now > ai.errT) {
      ai.errT = now + rnd(180, 420);
      const e = sk.err * (1 + Math.hypot(t.vx || 0, t.vz || 0) * 0.08);
      ai.ex = rnd(-e, e); ai.ey = rnd(-e, e) * 0.6;
    }
    wantYaw = Math.atan2(-dx, -dz) + ai.ex;
    wantPitch = Math.atan2(t.y + 1.15 - eye, dist) + ai.ey;
    if (now > ai.strafeT) { ai.strafeT = now + rnd(450, 1300); ai.strafe = [-1, 1, 0][Math.floor(Math.random() * 3)]; }
    const fx = dx / dist, fz = dz / dist, ideal = [16, 8, 30, 12, 18, 6][p.w];
    const adv = dist > ideal * 1.4 ? 0.8 : dist < ideal * 0.5 ? -0.6 : 0;
    mx = fx * adv - fz * ai.strafe; mz = fz * adv + fx * ai.strafe;
    speed *= 0.72;
    const off = Math.abs(wrap(wantYaw - p.yaw));
    if (now > ai.react && off < 0.09 && now > ai.rest && !p.reloadUntil && now - ai.seen < 300) {
      if (room.botFire(p, now) && wep.auto) {
        if (++ai.burst > rnd(4, 11)) { ai.burst = 0; ai.rest = now + sk.rest * 1000 * rnd(0.7, 1.5); }
      } else if (!wep.auto && p.lastFire === now) ai.rest = now + sk.rest * 700;
    }
    if ((ai.nade -= dt) < 0 && p.nades > 0 && dist > 9 && dist < 24) {
      ai.nade = rnd(9, 22);
      const v = Math.min(19, dist * 0.95), up = 0.42;
      room.throwNade(p, [p.x, eye, p.z], [fx * Math.cos(up) * v, Math.sin(up) * v, fz * Math.cos(up) * v], now);
    }
  } else {
    if (!ai.path || ai.i >= ai.path.length || now > ai.repath) {
      const nav = navFor(level); let gx, gy = 0, gz;
      if (ai.last && now - ai.seen < 4000) { [gx, gy, gz] = ai.last; ai.last = null; }
      else {
        const foes = [...room.players.values()].filter(e => e.team !== p.team && e.alive);
        const f = foes[Math.floor(Math.random() * foes.length)];
        if (f && Math.random() < 0.75) { gx = f.x + rnd(-6, 6); gy = f.y; gz = f.z + rnd(-6, 6); }
        else ({ x: gx, y: gy, z: gz } = nav.nodes[Math.floor(Math.random() * nav.nodes.length)]);
      }
      ai.path = nav.path(p.x, p.y, p.z, gx, gy, gz, true); ai.i = 0; ai.repath = now + rnd(6000, 11000);
    }
    const wp = ai.path && ai.path[ai.i];
    if (wp) {
      const dx = wp[0] - p.x, dz = wp[2] - p.z, d = Math.hypot(dx, dz);
      if (d < 0.45 && p.y > wp[1] - 0.6) ai.i++;
      if (d > 0.01) { mx = dx / d; mz = dz / d; }
      const la = ai.path[Math.min(ai.i + 4, ai.path.length - 1)];
      if (Math.hypot(la[0] - p.x, la[2] - p.z) > 0.5) wantYaw = Math.atan2(-(la[0] - p.x), -(la[2] - p.z));
    }
    if (p.hurtBy && now - p.hurtAt < 1200) {
      const e = room.players.get(p.hurtBy);
      if (e) wantYaw = Math.atan2(-(e.x - p.x), -(e.z - p.z));
    }
    if (p.w !== 2) speed = MOVE.sprint * 0.86;
    if (p.ammo[p.w].mag < wep.mag * 0.5) room.reload(p, now);
  }

  const turn = sk.turn * dt * (t ? 1 : 0.8), dy = wrap(wantYaw - p.yaw);
  p.yaw = wrap(p.yaw + Math.max(-turn, Math.min(turn, dy * Math.min(1, dt * 14))));
  p.pitch += (wantPitch - p.pitch) * Math.min(1, dt * 9);

  const ml = Math.hypot(mx, mz), k = Math.min(1, dt * 10);
  if (ml > 1) { mx /= ml; mz /= ml; }
  p.vx += (mx * speed - p.vx) * k; p.vz += (mz * speed - p.vz) * k;
  moveBody(level, p, dt, MOVE.stand);
  // unstick: hop, then forget the path
  ai.stuck += dt;
  if (ai.stuck > 0.6) {
    const moved = Math.hypot(p.x - ai.lx, p.z - ai.lz);
    if (moved < 0.25 && ml > 0.3) { ai.path = null; ai.strafe *= -1; if (p.grounded) { p.vy = MOVE.jump; p.grounded = false; } }
    ai.stuck = 0; ai.lx = p.x; ai.lz = p.z;
  }
  p.flags = (t ? F.ads : 0) | (p.grounded ? 0 : F.air) | (!t && Math.hypot(p.vx, p.vz) > 5.6 ? F.sprint : 0);
}
