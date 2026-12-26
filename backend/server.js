// AliveShot game server: rooms over WebSocket, plus (for LAN play) the built frontend if it is there.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { Room } from './game/room.js';
import { navFor } from './game/bots.js';
import { initDb, later, dbReady } from './lib/db.js';
import { handleApi, address } from './lib/api.js';
import { fromToken } from './lib/accounts.js';

try { process.loadEnvFile(fileURLToPath(new URL('.env', import.meta.url))); } catch { /* hosted: real environment variables */ }

const PORT = Number(process.env.PORT) || 3000;
const HOSTED = !!process.env.RENDER || process.env.NODE_ENV === 'production';
// Optional comma-separated allow list, e.g. https://aliveshot.vercel.app
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'frontend', 'dist');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const MAX_ROOMS = 200, MAX_SOCKETS = 1200;
const SAFE = {
  'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin', 'cross-origin-opener-policy': 'same-origin-allow-popups', 'permissions-policy': 'camera=(), microphone=(self), geolocation=()',
  'content-security-policy': "default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' ws: wss: https:; frame-src https://accounts.google.com/gsi/; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};
/** Counts something per address and says whether it is still within the limit for the time window. */
function limiter(max, ms) { const seen = new Map(); setInterval(() => seen.clear(), ms).unref(); return k => { const n = (seen.get(k) || 0) + 1; seen.set(k, n); return n <= max; }; }
const mayCreate = limiter(12, 60000), mayGuess = limiter(20, 60000), mayVisit = limiter(60, 3600000), mayReport = limiter(40, 3600000), sockets = new Map(); // address -> open connections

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
    res.writeHead(200, { ...SAFE, 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
    res.end(data);
  });
});
function decodeURIComponentSafe(s) { try { return decodeURIComponent(s); } catch { return '/'; } }

const wss = new WebSocketServer({
  server, maxPayload: 16384, perMessageDeflate: false,
  verifyClient: ({ origin, req }) => (!ORIGINS.length || ORIGINS.includes(origin)) && wss.clients.size < MAX_SOCKETS && (sockets.get(address(req)) || 0) < 40,
});

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() {
  let c;
  do c = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(c));
  return c;
}

// ---- who is here, for the admin panel ----
const seen = (ws, played) => { if (ws.vid) later(`insert into visits (hour, visitor, played) values (date_trunc('hour', now()), $1, $2) on conflict (hour, visitor) do update set played = visits.played or excluded.played`, [ws.vid, played]); };
/** Connections of everybody in a match: in rooms here, or against bots on their own device. */
const playingNow = () => [...rooms.values()].filter(r => r.state === 'play').flatMap(r => r.humans.map(p => p.ws)).concat([...wss.clients].filter(ws => ws.solo));
function live() {
  return {
    online: wss.clients.size, playing: playingNow().length, solo: [...wss.clients].filter(ws => ws.solo).length, uptime: Math.round(process.uptime()),
    rooms: [...rooms.values()].map(r => ({ code: r.code, map: r.level.name, state: r.state, score: r.score, bots: r.players.size - r.humans.length, left: r.state === 'play' ? Math.max(0, Math.round((r.endAt - performance.now()) / 1000)) : 0, players: r.humans.map(p => ({ name: p.name, team: p.team, account: !!p.ws.user, kills: p.kills, ping: p.ping })) })),
  };
}
// only written while someone is playing, so an idle game lets the database sleep
setInterval(() => { const ps = playingNow(); if (!ps.length) return; later('insert into samples (online, playing) values ($1, $2) on conflict do nothing', [wss.clients.size, ps.length]); ps.forEach(ws => seen(ws, true)); }, 60000).unref();
/** Lists a bot match that a player's device has finished: [ember, tide, seconds, bots]. It is the device's word, so it only shows in the admin panel and never counts for an account. */
const botMatch = (end, passed) => {
  if (!Array.isArray(end) || end.length !== 4 || !end.every(v => Number.isInteger(v) && v >= 0 && v < 3600)) return false;
  const [ember, tide, seconds, bots] = end; if (bots > 11 || ember > 500 || tide > 500 || seconds < 20 || seconds > passed + 5) return false;
  later('insert into matches (code, humans, bots, ember, tide, seconds) values ($1, 1, $2, $3, $4, $5)', ['BOTS', bots, ember, tide, seconds]); return true;
};
const hooks = {
  started: room => { room.humans.forEach(p => seen(p.ws, true)); if (room.bots) setTimeout(() => navFor(room.level), 60); }, // the bots' route map is worked out during the countdown
  stats: (p, r) => { if (p.ws?.user) later('update users set kills = kills + $2, deaths = deaths + $3, assists = assists + $4, wins = wins + $5, matches = matches + $6, play_seconds = play_seconds + $7, last_seen = now() where id = $1', [p.ws.user, p.kills, p.deaths, p.assists, r.won ? 1 : 0, r.finished ? 1 : 0, r.seconds]); },
  ended: (room, seconds) => later('insert into matches (code, humans, bots, ember, tide, seconds) values ($1, $2, $3, $4, $5, $6)', [room.code, room.humans.length, room.players.size - room.humans.length, room.score[0], room.score[1], seconds]),
};

wss.on('connection', (ws, req) => {
  const from = address(req); sockets.set(from, (sockets.get(from) || 0) + 1); let hellos = 0;
  ws.on('close', () => { const n = sockets.get(from) - 1; if (n > 0) sockets.set(from, n); else sockets.delete(from); });
  let room = null, player = null, count = 0, windowAt = Date.now();
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('error', () => {});
  const fail = m => ws.send(JSON.stringify({ t: 'err', m }));
  const leave = () => { if (room && player) room.leave(player); room = player = null; };
  ws.send(JSON.stringify({ t: 'hello', lan: HOSTED ? null : lan()[0] || null }));

  ws.on('message', (raw, binary) => {
    const now = Date.now();
    if (now - windowAt > 1000) { windowAt = now; count = 0; }
    if (++count > 200) { if (count > 600) ws.terminate(); return; }
    if (binary) { if (room) room.onVoice(player, raw); return; }
    if (raw.length > 2048 && !raw.subarray(0, 12).includes('"rtc"')) return; // only connection details for voice are this long
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') { // visitor id (random, made by the browser) and login, sent on every connect
      if (++hellos > 20) return;
      if (typeof m.vid === 'string' && /^[\w-]{8,40}$/.test(m.vid) && (ws.vid === m.vid || mayVisit(from))) { ws.vid = m.vid; seen(ws, false); }
      ws.user = null;
      if (m.token && dbReady()) fromToken(m.token).then(u => { ws.user = u ? u.id : null; }).catch(() => {});
      return;
    }
    if (m.t === 'solo') { // a match against bots started, finished or was left on this player's device
      if (ws.solo && m.end && mayReport(from) && botMatch(m.end, (now - ws.soloFrom) / 1000)) ws.soloFrom = now;
      const on = m.on === true && !room; if (on && !ws.solo) ws.soloFrom = now; ws.solo = on; if (on && now - (ws.soloAt || 0) > 60000) { ws.soloAt = now; seen(ws, true); } return;
    }
    if (m.t === 'create') {
      if (!mayCreate(from)) return fail('You are making rooms very quickly. Wait a minute and try again.');
      if (rooms.size >= MAX_ROOMS) return fail('The server is full right now. Try again in a few minutes.');
      leave();
      room = new Room(newCode(), r => rooms.delete(r.code), hooks, m.map, m.ammo);
      rooms.set(room.code, room); ws.solo = false;
      player = room.join(ws, m.name, m.sk);
      if (m.quick) room.practice(m.size, m.skill);
    } else if (m.t === 'join') {
      const r = rooms.get(String(m.code ?? '').toUpperCase().trim());
      if (!r && !mayGuess(from)) return fail('Too many wrong codes. Wait a minute and try again.');
      if (!r) return fail('No room with that code. Check the code, or ask for a new invite.');
      if (r === room) return;
      const p = r.join(ws, m.name, m.sk);
      if (!p) return fail('That room is full.');
      leave(); room = r; player = p; ws.solo = false;
    } else if (m.t === 'leave') leave();
    else if (room) room.onMessage(player, m);
    else if (m.t === 'ping' && typeof m.c === 'number') ws.send(JSON.stringify({ t: 'pong', c: m.c, s: performance.now() })); // the menu shows the ping too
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
