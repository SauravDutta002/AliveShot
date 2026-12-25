// Small JSON API next to the WebSocket: accounts and the admin panel.
import { dbReady, q } from './db.js';
import { register, login, google, fromToken, logout, logoutOthers, freshLogin, note, isAdmin, view, UserError } from './accounts.js';

const tries = new Map(); // address -> recent attempts; slows down password guessing
setInterval(() => tries.clear(), 5 * 60000).unref();
const calls = new Map(); setInterval(() => calls.clear(), 60000).unref(); // all requests, per minute
export const address = req => (process.env.RENDER && req.headers['cf-connecting-ip']) || req.socket.remoteAddress;
function limit(req) { const k = address(req), n = (tries.get(k) || 0) + 1; tries.set(k, n); if (n > 25) throw new UserError('Too many attempts. Wait a few minutes and try again.', 429); }

function body(req) {
  return new Promise((ok, no) => {
    let s = '';
    req.setEncoding('utf8');
    req.on('data', d => { s += d; if (s.length > 6000) { no(new UserError('Request too large.', 413)); req.destroy(); } });
    req.on('end', () => { try { const v = JSON.parse(s || '{}'); if (!v || typeof v !== 'object') throw 0; ok(v); } catch { no(new UserError('Bad request.')); } });
    req.on('error', no);
  });
}
const bearer = req => (req.headers.authorization || '').replace(/^Bearer /, '');

/** live() describes what is happening on the server right now. Returns true if the request was for the API. */
export function handleApi(req, res, url, origins, live) {
  if (!url.startsWith('/api/')) return false;
  const origin = req.headers.origin, allow = !origins.length ? '*' : origins.includes(origin) ? origin : null;
  const head = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; frame-ancestors 'none'" };
  if (allow) Object.assign(head, { 'access-control-allow-origin': allow, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST', 'access-control-max-age': '86400' });
  const send = (status, v) => { res.writeHead(status, head); res.end(v === undefined ? '' : JSON.stringify(v)); };
  if (req.method === 'OPTIONS') { send(204); return true; }
  (async () => {
    const from = address(req), count = (calls.get(from) || 0) + 1; calls.set(from, count); if (count > 240) throw new UserError('Too many requests. Wait a minute and try again.', 429);
    const route = `${req.method} ${url}`;
    if (route === 'GET /api/config') return send(200, { accounts: dbReady(), google: dbReady() ? process.env.GOOGLE_CLIENT_ID || null : null });
    if (!dbReady()) throw new UserError('Accounts are not available right now. You can still play as a guest.', 503);
    if (route === 'POST /api/register') { limit(req); return send(200, await register(await body(req))); }
    if (route === 'POST /api/login') { limit(req); return send(200, await login(await body(req), from)); }
    if (route === 'POST /api/google') { limit(req); return send(200, await google(await body(req))); }
    if (route === 'POST /api/logout') { await logout(bearer(req).slice(0, 200)); return send(200, {}); }
    const user = await fromToken(bearer(req));
    if (!user) throw new UserError('Please log in again.', 401);
    if (route === 'GET /api/me') return send(200, { user: view(user) });
    if (route === 'POST /api/logout-others') { await logoutOthers(user, bearer(req)); return send(200, {}); }
    if (route === 'GET /api/admin') {
      if (!isAdmin(user)) { seen(user, from, 'Admin panel refused'); throw new UserError('This account is not an admin.', 403); }
      if (!freshLogin(user)) return send(403, { error: 'For safety, the admin panel needs a login from the last 12 hours. Log out and log in again.', relogin: true });
      seen(user, from, 'Admin panel opened'); return send(200, await adminData(req, live()));
    }
    throw new UserError('Not found.', 404);
  })().catch(e => { if (!(e instanceof UserError)) console.error('api', url, e.message); send(e.status || 500, { error: e instanceof UserError ? e.message : 'Something went wrong on the server. Please try again.' }); });
  return true;
}

const noted = new Map(); // the panel refreshes every few seconds, so note each visitor once an hour
function seen(user, from, event) { const k = event + user.id + from, t = Date.now(); if (t - (noted.get(k) || 0) < 3600000) return; if (noted.size > 5000) noted.clear(); noted.set(k, t); note(event, user.username, from); }

export async function adminData(req, live) {
  let tz = new URL(req.url, 'http://x').searchParams.get('tz') || 'UTC';
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); } catch { tz = 'UTC'; }
  const [days, totals, peaks, accounts, hours, matches, security] = await Promise.all([
    q(`with d as (select generate_series((now() at time zone $1)::date - 13, (now() at time zone $1)::date, interval '1 day')::date as day),
       v as (select (hour at time zone $1)::date as day, count(distinct visitor)::int visitors, (count(distinct visitor) filter (where played))::int players from visits where hour > now() - interval '15 days' group by 1),
       m as (select (ended_at at time zone $1)::date as day, count(*)::int matches from matches where ended_at > now() - interval '15 days' group by 1)
       select to_char(d.day, 'YYYY-MM-DD') as day, coalesce(players, 0) players, coalesce(visitors, 0) visitors, coalesce(matches, 0) matches from d left join v using (day) left join m using (day) order by d.day`, [tz]),
    q(`select (select count(*)::int from users) accounts, (select count(*)::int from users where created_at >= date_trunc('day', now() at time zone $1) at time zone $1) "newAccounts", (select count(*)::int from matches) matches, (select count(distinct visitor)::int from visits where played) players`, [tz]),
    q(`select coalesce(max(playing), 0)::int peak, coalesce(max(playing) filter (where at >= date_trunc('day', now() at time zone $1) at time zone $1), 0)::int today from samples`, [tz]),
    q(`select username as name, case when google_sub is null then 'Password' else 'Google' end as via, kills, deaths, wins, matches, play_seconds as seconds, created_at as created, last_seen as seen from users order by last_seen desc limit 500`),
    q(`with h as (select generate_series(date_trunc('hour', now()) - interval '23 hours', date_trunc('hour', now()), interval '1 hour') as hour)
       select h.hour, count(distinct visitor)::int visitors, (count(distinct visitor) filter (where played))::int players from h left join visits using (hour) group by 1 order by 1`),
    q(`select id::int, code, humans, bots, ember, tide, seconds, ended_at as ended from matches order by ended_at desc limit 50`),
    q(`select id::int, at, event, who, address from security_log order by at desc limit 60`),
  ]);
  const now = live.playing; // samples are taken once a minute, so include this moment
  return { live, days: days.rows, totals: totals.rows[0], peak: { ever: Math.max(now, peaks.rows[0].peak), today: Math.max(now, peaks.rows[0].today) }, accounts: accounts.rows, hours: hours.rows, matches: matches.rows, security: security.rows };
}
