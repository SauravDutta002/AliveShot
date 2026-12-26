// A match against bots, run on the player's own device in a thread of its own, by the same code the server uses for rooms.
// There is no distance to cross, so everything answers at once, and it works while the server is asleep.
import { Room } from './match/room.js';
import { navFor } from './match/bots.js';

let room = null, me = null, out = null;
/** What happens in the same moment travels together. */
const say = s => { if (out) out.push(s); else { out = [s]; queueMicrotask(() => { postMessage(out); out = null; }); } };
const link = { readyState: 1, send: say };
const hooks = {
  started: r => setTimeout(() => navFor(r.level), 60), // the bots' route map is worked out during the countdown
  ended: (r, seconds) => say(JSON.stringify({ t: 'sum', end: [...r.score, seconds, r.players.size - 1] })), // for the list in the admin panel
};
onmessage = ({ data: m }) => {
  if (room) room.onMessage(me, m);
  else if (m.t === 'ping') say(JSON.stringify({ t: 'pong', c: m.c, s: performance.now() }));
  else if (m.t === 'create') { room = new Room('BOTS', () => {}, hooks, m.map, m.ammo); me = room.join(link, m.name, m.sk); room.practice(m.size, m.skill); }
};
