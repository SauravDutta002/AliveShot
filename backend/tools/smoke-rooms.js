// Dev check: friend rooms (no bots, uneven teams, switching sides). Run the server first. Usage: node tools/smoke-rooms.js [port]
import WebSocket from 'ws';
const url = `ws://localhost:${process.argv[2] || 3000}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const mk = first => new Promise(r => {
  const ws = new WebSocket(url), c = { msgs: {}, last: {}, ws, send: m => ws.send(JSON.stringify(m)) };
  ws.on('message', d => { const m = JSON.parse(d); c.msgs[m.t] = (c.msgs[m.t] || 0) + 1; c.last[m.t] = m; });
  ws.on('open', () => { c.send(first); setTimeout(() => r(c), 300); });
});
const ok = (n, v) => { console.log(v ? 'ok  ' : 'FAIL', n); if (!v) process.exitCode = 1; };
const a = await mk({ t: 'create', name: 'A' }), code = a.last.joined.code, id = c => c.last.joined.id;
const split = () => [0, 1].map(t => a.last.lobby.players.filter(p => p.team === t).length).join('v');
ok('new room has only its creator', a.last.lobby.players.length === 1);
a.send({ t: 'opt', k: 'size', v: 4 }); a.send({ t: 'start' }); await sleep(150);
ok('bots cannot be added, no start with an empty side', a.last.lobby.players.length === 1 && !a.msgs.start);
a.send({ t: 'opt', k: 'minutes', v: 999 }); await sleep(100);
ok('only valid match times', a.last.lobby.opt.minutes === 5);
a.send({ t: 'opt', k: 'minutes', v: 1 });
const [b, c, d] = await Promise.all(['B', 'C', 'D'].map(name => mk({ t: 'join', code, name })));
b.send({ t: 'opt', k: 'minutes', v: 3 });
for (const x of [b, c, d]) x.send({ t: 'team', team: 1 });
a.send({ t: 'team', team: 0 }); await sleep(150);
ok('1 v 3 in the lobby, guests cannot change rules', split() === '1v3' && a.last.lobby.opt.minutes === 1);
a.send({ t: 'start' }); await sleep(300);
ok('1 v 3 starts, no bots', a.msgs.start === 1 && a.last.lobby.players.length === 4 && a.last.lobby.players.every(p => !p.bot));
a.send({ t: 'team', team: 1 }); await sleep(150);
ok('last player cannot empty a team mid-match', split() === '1v3' && a.last.note);
b.send({ t: 'team', team: 0 }); await sleep(200);
ok('mid-match switch gives 2 v 2 and a new spawn', split() === '2v2' && a.last.spawn.id === id(b));
b.send({ t: 'team', team: 1 }); await sleep(150);
ok('switching has a cooldown', split() === '2v2' && /again in/.test(b.last.note?.m));
c.ws.close(); await sleep(200);
ok('leaver is not replaced by a bot', a.last.lobby.players.length === 3);
await sleep(3500);
// one point from a self-inflicted grenade, so the match does not go to overtime
const at = d.last.n.p.find(p => p[0] === id(d));
for (let i = 0; i < 2; i++) { d.send({ t: 'nade', o: [at[1], 1.6, at[3]], v: [0, 0.5, 0] }); await sleep(650); }
for (let i = 0; i < 260 && !a.last.end; i++) await sleep(250);
ok('match ends on time with a winner', a.last.end?.win === 0);
b.send({ t: 'team', team: 1 }); await sleep(150);
ok('sides can change after the match', split() === '1v2');
a.send({ t: 'start' }); await sleep(200);
ok('rematch starts', a.msgs.start === 2);
[a, b, d].forEach(x => x.ws.close());
