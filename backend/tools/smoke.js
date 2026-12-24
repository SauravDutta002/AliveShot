// Dev check: practice match against bots over WebSocket (friend rooms: smoke-rooms.js). Run the server first. Usage: node tools/smoke.js [port]
import WebSocket from 'ws';
const url = `ws://localhost:${process.argv[2] || 3000}`;
const mk = first => new Promise(r => {
  const ws = new WebSocket(url), c = { ws, msgs: {}, last: {}, send: m => ws.send(JSON.stringify(m)) };
  ws.on('message', d => { const m = JSON.parse(d); c.msgs[m.t] = (c.msgs[m.t] || 0) + 1; c.last[m.t] = m; });
  ws.on('open', () => { c.send(first); setTimeout(() => r(c), 300); });
});
const ok = (n, v) => { console.log(v ? 'ok  ' : 'FAIL', n); if (!v) process.exitCode = 1; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const a = await mk({ t: 'create', quick: true, name: 'Host<b>' });
const code = a.last.joined.code;
const b = await mk({ t: 'join', code: code.toLowerCase(), name: 'Guest' });
const bad = await mk({ t: 'join', code: 'ZZZZZ' });
ok('bad code is refused', bad.last.err);
ok('name sanitised', a.last.lobby.players[0].name === 'Hostb');
ok('4v4 with bots, humans on opposite teams', a.last.lobby.players.length === 8 && a.last.lobby.players.filter(p => !p.bot).length === 2 && b.last.lobby.players.find(p => p.id === b.last.joined.id).team === 1);
await sleep(4300);
ok('match started, snapshots flow', b.msgs.start === 1 && b.msgs.n > 100);
a.send({ t: 's', p: [30, 0, 20], y: 0, x: 0, f: 0, w: 0 }); await sleep(100);
ok('teleport rejected', a.last.fix);
a.send({ t: 'nade', o: [a.last.fix.p[0], 1.6, a.last.fix.p[2]], v: [0, 3, 0] }); await sleep(2400);
ok('grenade explodes', a.msgs.g >= 1 && a.msgs.x >= 1);
for (let i = 0; i < 180 && !(a.msgs.k > 5); i++) await sleep(250);
console.log('kills', a.msgs.k, 'score', a.last.k?.sc);
ok('bots fought', a.msgs.k > 5);
[a, b, bad].forEach(c => c.ws.close());
