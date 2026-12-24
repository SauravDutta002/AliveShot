// Dev check: spawns/pickups are not inside solids and every one is reachable on foot.
import { boxes, spawns, pickups } from '../shared/map.js';
import { overlap } from '../shared/physics.js';
import { nav } from '../game/bots.js';
let bad = 0;
const say = m => { bad++; console.log('BAD', m); };
spawns.flat().forEach(([x, z]) => overlap(x, 0, z, 1.8) >= 0 && say(`spawn ${x},${z} in solid`));
pickups.forEach(p => overlap(p.x, p.y, p.z, 1.8) >= 0 && say(`pickup ${p.x},${p.z}`));
const from = spawns[0][3];
for (const [x, z] of [...spawns.flat(), ...pickups.map(p => [p.x, p.z])])
  if (!nav.path(from[0], from[1], x, z)) say(`unreachable ${x},${z}`);
console.log(boxes.length, 'boxes,', bad, 'problems');
console.log(nav.ascii());
