// Dev check: tries to cheat, and checks that honest play is left alone. Run the server first. Usage: node tools/smoke-cheat.js [port]
import WebSocket from 'ws';
import { MAPS } from '../shared/maps.js';
import { navFor } from '../game/bots.js';
import { floorBelow } from '../shared/physics.js';
const url = `ws://localhost:${process.argv[2] || 3000}`, sleep = ms => new Promise(r => setTimeout(r, ms));
const mk = first => new Promise(r => { const ws = new WebSocket(url), c = { n: {}, last: {}, ws, send: m => ws.send(JSON.stringify(m)) }; ws.on('message', d => { const m = JSON.parse(d); c.n[m.t] = (c.n[m.t] || 0) + 1; c.last[m.t] = m; }); ws.on('open', () => { c.send(first); setTimeout(() => r(c), 250); }); });
const ok = (n, v, x = '') => { console.log(v ? 'ok  ' : 'FAIL', n, x); if (!v) process.exitCode = 1; };
const a = await mk({ t: 'create', name: 'A', map: 0 }), b = await mk({ t: 'join', code: a.last.joined.code, name: 'B' }), id = a.last.joined.id;
const spawnA = () => a.last.spawnMine; a.ws.on('message', d => { const m = JSON.parse(d); if (m.t === 'spawn' && m.id === id) a.last.spawnMine = m; });
a.send({ t: 'start' }); await sleep(4400);
let asked; const why = () => (a.n.fix ? `corrections ${a.n.fix}, last asked for ${asked?.map(v => v.toFixed(2))} and was put at ${a.last.fix.p.map(v => v.toFixed(2))}` : '');
const me = () => b.last.n.p.find(p => p[0] === id), start = spawnA().p, move = (x, y, z, w = 0) => { asked = [x, y, z]; a.send({ t: 's', p: [x, y, z], y: 0, x: 0, f: 0, w }); };
// honest sprinting along a real route, sent at 30 a second, then the same in late bundles
const nav = navFor(MAPS[0]), way = nav.path(start[0], 0, start[2], 0, 0, 0); let [x, , z] = start, i = 0; const go = d => { while (i < way.length && d > 0) { const l = Math.hypot(way[i][0] - x, way[i][2] - z); if (l <= d) { x = way[i][0]; z = way[i][2]; d -= l; i++; } else { x += (way[i][0] - x) / l * d; z += (way[i][2] - z) / l * d; d = 0; } } return floorBelow(MAPS[0], x, Math.max(way[Math.min(i, way.length - 1)][1], way[Math.max(0, i - 1)][1]), z); };
const step = () => { const y = go(8.6 / 30); move(x, y, z); }; // go() moves x and z, so it has to run first
for (let k = 0; k < 45; k++) { step(); await sleep(33); } ok('honest sprint is accepted', !a.n.fix, why());
for (let k = 0; k < 4; k++) { await sleep(k === 2 ? 1900 : 330); for (let j = 0; j < (k === 2 ? 50 : 10); j++) step(); } await sleep(60); ok('laggy bundles are accepted', !a.n.fix, why());
// speed hack: many small steps
{ const p = me(), n0 = a.n.fix || 0; let X = p[1]; const Z = p[3], dir = X > 0 ? -1 : 1; for (let k = 0; k < 60; k++) { X += dir * 0.9; move(X, p[2], Z); } await sleep(120); const q = me(); ok('flooding small steps does not make you fast', Math.hypot(q[1] - p[1], q[3] - p[3]) < 17 && a.n.fix > n0, `moved ${Math.hypot(q[1] - p[1], q[3] - p[3]).toFixed(1)} m of 54`); }
await sleep(900); { const p = me(), n0 = a.n.fix; for (let k = 1; k < 30; k++) move(p[1], p[2] + k, p[3]); await sleep(100); ok('flying up is refused', a.n.fix > n0 && me()[2] < 6, `height ${me()[2]}`); }
await sleep(700); // fire rate: swapping guns between shots, and shots from the wrong place
{ const shots = () => b.n.f || 0, p = me(), o = [p[1], p[2] + 1.6, p[3]], f = (w, at = o) => { move(p[1], p[2], p[3], w); a.send({ t: 'fire', o: at, d: [0, 1, 0], rt: 0 }); }; let s = shots(); for (let k = 0; k < 40; k++) f(k % 2 ? 0 : 3); await sleep(100); ok('swapping guns does not fire faster', shots() - s <= 1, `${shots() - s} of 40`);
  move(p[1], p[2], p[3], 0); await sleep(400); s = shots(); f(0, [o[0] + 2, o[1], o[2]]); f(0, [o[0], o[1] + 3, o[2]]); await sleep(80); ok('shots from beside or above you are refused', shots() === s); for (let k = 0; k < 10; k++) { f(0); await sleep(92); } await sleep(80); ok('normal shooting works', shots() - s >= 9, `${shots() - s} of 10`); }
{ const r = await Promise.all(Array.from({ length: 24 }, () => mk({ t: 'join', code: 'ZZZZZ' }))); ok('guessing room codes is slowed down', r.some(c => /Too many wrong/.test(c.last.err?.m))); r.forEach(c => c.ws.close()); }
[a, b].forEach(c => c.ws.close());
