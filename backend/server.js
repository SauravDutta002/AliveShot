// AliveShot game server: rooms over WebSocket, plus (for LAN play) the built frontend if it is there.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { Room } from './game/room.js';
import { initDb, later, dbReady } from './lib/db.js';
import { handleApi } from './lib/api.js';
import { fromToken } from './lib/accounts.js';

try { process.loadEnvFile(fileURLToPath(new URL('.env', import.meta.url))); } catch { /* hosted: real environment variables */ }

const PORT = Number(process.env.PORT) || 3000;
const HOSTED = !!process.env.RENDER || process.env.NODE_ENV === 'production';
// Optional comma-separated allow list, e.g. https://aliveshot.vercel.app
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'frontend', 'dist');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const MAX_ROOMS = 200;

const rooms = new Map();
const lan = () => Object.values(os.networkInterfaces()).flat()
  .filter(i => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254'))
  // real LAN ranges first, virtual adapters (WSL, Docker) usually live in 172.x
  .sort((a, b) => a.address.startsWith('172.') - b.address.startsWith('172.')).map(i => i.address);

const server = http.createServer((req, res) => {
  const url = decodeURIComponentSafe(req.url.split('?')[0]);
  if (url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    return res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
  }
  if (handleApi(req, res, url, ORIGINS, live)) return;
  let file = path.join(DIST, url === '/' ? 'index.html' : url);
  if (!file.startsWith(DIST + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(url === '/' ? 200 : 404, { 'content-type': 'text/plain' }); return res.end(url === '/' ? 'AliveShot server is running.' : 'Not found'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
    res.end(data);
  });
});
function decodeURIComponentSafe(s) { try { return decodeURIComponent(s); } catch { return '/'; } }

const wss = new WebSocketServer({
  server, maxPayload: 2048, perMessageDeflate: false,
  verifyClient: ({ origin }) => !ORIGINS.length || ORIGINS.includes(origin),
});

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() {
  let c;
  do c = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(c));
  return c;
}

// ---- who is here, for the admin panel ----
const seen = (ws, played) => { if (ws.vid) later(`insert into visits (hour, visitor, played) values (date_trunc('hour', now()), $1, $2) on conflict (hour, visitor) do update set played = visits.played or excluded.played`, [ws.vid, played]); };
const playingNow = () => [...rooms.values()].filter(r => r.state === 'play').flatMap(r => r.humans);
function live() {
  return {
    online: wss.clients.size, playing: playingNow().length, uptime: Math.round(process.uptime()),
    rooms: [...rooms.values()].map(r => ({ code: r.code, map: r.level.name, state: r.state, score: r.score, bots: r.players.size - r.humans.length, left: r.state === 'play' ? Math.max(0, Math.round((r.endAt - performance.now()) / 1000)) : 0, players: r.humans.map(p => ({ name: p.name, team: p.team, account: !!p.ws.user, kills: p.kills, ping: p.ping })) })),
  };
}
// only written while someone is playing, so an idle game lets the database sleep
setInterval(() => { const ps = playingNow(); if (!ps.length) return; later('insert into samples (online, playing) values ($1, $2) on conflict do nothing', [wss.clients.size, ps.length]); ps.forEach(p => seen(p.ws, true)); }, 60000).unref();
const hooks = {
  started: room => room.humans.forEach(p => seen(p.ws, true)),
  stats: (p, r) => { if (p.ws?.user) later('update users set kills = kills + $2, deaths = deaths + $3, assists = assists + $4, wins = wins + $5, matches = matches + $6, play_seconds = play_seconds + $7, last_seen = now() where id = $1', [p.ws.user, p.kills, p.deaths, p.assists, r.won ? 1 : 0, r.finished ? 1 : 0, r.seconds]); },
  ended: (room, seconds) => later('insert into matches (code, humans, bots, ember, tide, seconds) values ($1, $2, $3, $4, $5, $6)', [room.code, room.humans.length, room.players.size - room.humans.length, room.score[0], room.score[1], seconds]),
};

wss.on('connection', ws => {
  let room = null, player = null, count = 0, windowAt = Date.now();
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('error', () => {});
  const fail = m => ws.send(JSON.stringify({ t: 'err', m }));
  const leave = () => { if (room && player) room.leave(player); room = player = null; };
  ws.send(JSON.stringify({ t: 'hello', lan: HOSTED ? null : lan()[0] || null }));

  ws.on('message', raw => {
    const now = Date.now();
    if (now - windowAt > 1000) { windowAt = now; count = 0; }
    if (++count > 200) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') { // visitor id (random, made by the browser) and login, sent on every connect
      if (typeof m.vid === 'string' && /^[\w-]{8,40}$/.test(m.vid)) { ws.vid = m.vid; seen(ws, false); }
      ws.user = null;
      if (m.token && dbReady()) fromToken(m.token).then(u => { ws.user = u ? u.id : null; }).catch(() => {});
      return;
    }
    if (m.t === 'create') {
      if (rooms.size >= MAX_ROOMS) return fail('The server is full right now. Try again in a few minutes.');
      leave();
      room = new Room(newCode(), r => rooms.delete(r.code), hooks, m.map);
      rooms.set(room.code, room);
      player = room.join(ws, m.name);
      if (m.quick) room.practice();
    } else if (m.t === 'join') {
      const r = rooms.get(String(m.code ?? '').toUpperCase().trim());
      if (!r) return fail('No room with that code. Check the code, or ask for a new invite.');
      if (r === room) return;
      const p = r.join(ws, m.name);
      if (!p) return fail('That room is full.');
      leave(); room = r; player = p;
    } else if (m.t === 'leave') leave();
    else if (room) room.onMessage(player, m);
  });
  ws.on('close', leave);
});
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); }
}, 15000);

await initDb();
server.listen(PORT, '0.0.0.0', () => {
  console.log(`AliveShot server listening on port ${PORT}`);
  if (!HOSTED && fs.existsSync(DIST)) console.log(`  Play here:     http://localhost:${PORT}\n  Same Wi-Fi:    ${lan().map(a => `http://${a}:${PORT}`).join('  ')}`);
});
