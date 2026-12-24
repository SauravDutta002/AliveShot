// Dev check: spawns/pickups are not inside solids, every one is reachable, and pads clear the ceiling.
import { MAPS } from '../shared/maps.js';
import { overlap } from '../shared/physics.js';
import { navFor } from '../game/bots.js';
for (const level of MAPS) {
  const { boxes, spawns, pickups, pads, name } = level, nav = navFor(level), from = spawns[0][3];
  let bad = 0; const say = m => { bad++; process.exitCode = 1; console.log('BAD', name, m); };
  spawns.flat().forEach(([x, z]) => overlap(level, x, 0, z, 1.8) >= 0 && say(`spawn ${x},${z} in solid`));
  pickups.forEach(p => overlap(level, p.x, p.y, p.z, 1.8) >= 0 && say(`pickup ${p.x},${p.z}`));
  pads.forEach(p => overlap(level, p.x, 0, p.z, p.v ** 2 / 44 + 1.8, 0.9) >= 0 && say(`pad ${p.x},${p.z} blocked`));
  for (const [x, y, z] of [...spawns.flat().map(([x, z]) => [x, 0, z]), ...pickups.map(p => [p.x, p.y, p.z])]) if (!nav.path(from[0], 0, from[1], x, y, z)) say(`unreachable ${x},${y},${z}`);
  // the grid lookup must give exactly what a plain search over all boxes gives
  const slow = (o, d) => { let best = d[1] < -1e-6 ? -o[1] / d[1] : 200; for (const b of boxes) { if (b.noshot) continue; let lo = -Infinity, hi = Infinity; for (const [k, a, c] of [[0, b.x0, b.x1], [1, b.y0, b.y1], [2, b.z0, b.z1]]) { const p = (a - o[k]) / d[k], q = (c - o[k]) / d[k]; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); } if (lo <= hi && lo >= 0 && lo < best) best = lo; } return best; };
  let off = 0; for (let i = 0; i < 20000; i++) { const o = [(Math.random() - 0.5) * 2 * level.ARENA.x, Math.random() * 6, (Math.random() - 0.5) * 2 * level.ARENA.z], v = [Math.random() - 0.5, (Math.random() - 0.5) * 0.7, Math.random() - 0.5], l = Math.hypot(...v), d = v.map(x => x / l); if (Math.abs((level.raycast(...o, ...d)?.t ?? 200) - Math.min(200, slow(o, d))) > 1e-6) off++; } if (off) say(`${off} rays differ`);
  console.log(name, nav.nodes.length, 'spots,', nav.nodes.filter(n => n.y > 1).length, 'raised,', boxes.length, 'boxes,', bad, 'problems'); if (process.argv[2]) console.log(nav.ascii());
}
