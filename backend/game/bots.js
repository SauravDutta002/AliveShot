import { ARENA, boxes, clear } from '../shared/map.js';
import { MOVE, WEAPONS, F } from '../shared/config.js';
import { moveBody } from '../shared/physics.js';

// ---- ground navigation grid (1 m cells) ------------------------------------------
const W = ARENA.x * 2, D = ARENA.z * 2;
const cx = x => Math.max(0, Math.min(W - 1, Math.floor(x + ARENA.x)));
const cz = z => Math.max(0, Math.min(D - 1, Math.floor(z + ARENA.z)));
const blocked = new Uint8Array(W * D);
for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
  const x = i + 0.5 - ARENA.x, z = j + 0.5 - ARENA.z, r = 0.42;
  blocked[j * W + i] = boxes.some(b => b.y0 < 1.8 && b.y1 > 0.1 && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) ? 1 : 0;
}
function nearestFree(i, j) {
  for (let r = 0; r < 6; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    const a = i + di, b = j + dj;
    if (a >= 0 && b >= 0 && a < W && b < D && !blocked[b * W + a]) return b * W + a;
  }
  return -1;
}
const g = new Float32Array(W * D), from = new Int32Array(W * D), noise = new Float32Array(W * D);
function path(x0, z0, x1, z1, vary = false) {
  const s = nearestFree(cx(x0), cz(z0)), e = nearestFree(cx(x1), cz(z1));
  if (s < 0 || e < 0) return null;
  g.fill(Infinity); from.fill(-1); g[s] = 0;
  // random regional costs make bots pick different lanes
  if (vary) {
    const lane = [Math.random() * 1.6, Math.random() * 1.6, Math.random() * 1.6];
    for (let j = 0; j < D; j++) noise.fill(lane[j < 19 ? 0 : j < 37 ? 1 : 2], j * W, (j + 1) * W);
  } else noise.fill(0);
  const ex = e % W, ez = (e / W) | 0, heap = [[0, s]];
  const push = n => { let i = heap.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; }
    }
    return top[1];
  };
  const done = new Uint8Array(W * D);
  while (heap.length) {
    const c = pop();
    if (c === e) break;
    if (done[c]) continue;
    done[c] = 1;
    const x = c % W, z = (c / W) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const a = x + dx, b = z + dz;
      if (a < 0 || b < 0 || a >= W || b >= D) continue;
      const n = b * W + a;
      if (blocked[n] || (dx && dz && (blocked[z * W + a] || blocked[b * W + x]))) continue;
      const cost = g[c] + (dx && dz ? 1.414 : 1) * (1 + noise[n]);
      if (cost < g[n]) { g[n] = cost; from[n] = c; push([cost + Math.hypot(a - ex, b - ez), n]); }
    }
  }
  if (e !== s && from[e] < 0) return null;
  const out = [];
  for (let c = e; c !== s && c >= 0; c = from[c]) out.push([(c % W) + 0.5 - ARENA.x, ((c / W) | 0) + 0.5 - ARENA.z]);
  return out.reverse();
}
export const nav = {
  path,
  ascii: () => Array.from({ length: D }, (_, j) => Array.from({ length: W }, (_, i) => blocked[j * W + i] ? '#' : '.').join('')).join('\n'),
};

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
  const ai = p.ai, sk = SKILL[room.opt.skill], wep = WEAPONS[p.w];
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
      if (score < bd && clear(p.x, eye, p.z, e.x, e.y + 1.2, e.z)) { best = e; bd = score; }
    }
    if (best) {
      if (best !== ai.target) { ai.react = now + sk.react * 1000 * rnd(0.7, 1.4); ai.burst = 0; }
      ai.last = [best.x, best.z]; ai.seen = now;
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
      let gx, gz;
      if (ai.last && now - ai.seen < 4000) { [gx, gz] = ai.last; ai.last = null; }
      else {
        const foes = [...room.players.values()].filter(e => e.team !== p.team && e.alive);
        const f = foes[Math.floor(Math.random() * foes.length)];
        if (f && Math.random() < 0.75) { gx = f.x + rnd(-6, 6); gz = f.z + rnd(-6, 6); }
        else { gx = rnd(-34, 34); gz = rnd(-24, 24); }
      }
      ai.path = path(p.x, p.z, gx, gz, true); ai.i = 0; ai.repath = now + rnd(6000, 11000);
    }
    const wp = ai.path && ai.path[ai.i];
    if (wp) {
      const dx = wp[0] - p.x, dz = wp[1] - p.z, d = Math.hypot(dx, dz);
      if (d < 0.45) ai.i++;
      if (d > 0.01) { mx = dx / d; mz = dz / d; }
      const la = ai.path[Math.min(ai.i + 4, ai.path.length - 1)];
      if (Math.hypot(la[0] - p.x, la[1] - p.z) > 0.5) wantYaw = Math.atan2(-(la[0] - p.x), -(la[1] - p.z));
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
  moveBody(p, dt, MOVE.stand);
  // unstick: hop, then forget the path
  ai.stuck += dt;
  if (ai.stuck > 0.6) {
    const moved = Math.hypot(p.x - ai.lx, p.z - ai.lz);
    if (moved < 0.25 && ml > 0.3) { ai.path = null; ai.strafe *= -1; if (p.grounded) { p.vy = MOVE.jump; p.grounded = false; } }
    ai.stuck = 0; ai.lx = p.x; ai.lz = p.z;
  }
  p.flags = (t ? F.ads : 0) | (p.grounded ? 0 : F.air) | (!t && Math.hypot(p.vx, p.vz) > 5.6 ? F.sprint : 0);
}
