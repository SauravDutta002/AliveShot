import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { q, later } from './db.js';

const kdf = promisify(scrypt), sha = s => createHash('sha256').update(s).digest('hex');
export class UserError extends Error { constructor(m, status = 400) { super(m); this.status = status; } }

async function hash(password) { const salt = randomBytes(16), key = await kdf(password, salt, 32); return `${salt.toString('base64')}:${key.toString('base64')}`; }
async function matches(password, stored) { const [salt, key] = stored.split(':').map(s => Buffer.from(s, 'base64')); return timingSafeEqual(await kdf(password, salt, key.length), key); }
const DUMMY = await hash('not a real password');

async function open(user) {
  const token = randomBytes(32).toString('base64url'); // only its hash is stored
  await q("insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '30 days')", [sha(token), user.id]);
  // five devices at most: the oldest logins end first
  await q('delete from sessions where user_id = $1 and token_hash not in (select token_hash from sessions where user_id = $1 order by created_at desc limit 5)', [user.id]);
  await q('update users set last_seen = now() where id = $1', [user.id]);
  return { token, user: view(user) };
}
function check(username, password) {
  if (typeof username !== 'string' || !/^[A-Za-z0-9_]{3,14}$/.test(username)) throw new UserError('Usernames are 3 to 14 letters, numbers or underscores.');
  if (typeof password !== 'string' || password.length < 8 || password.length > 100) throw new UserError('Passwords need at least 8 characters.');
}
export async function register({ username, password }) {
  check(username, password);
  const r = await q('insert into users (username, pass_hash) values ($1, $2) on conflict do nothing returning *', [username, await hash(password)]);
  if (!r.rowCount) throw new UserError('That username is taken. Try another one.', 409);
  return open(r.rows[0]);
}
// Wrong guesses per name, and per name from one address. The second limit is lower, so a stranger cannot easily lock somebody else out.
const wrong = new Map(); setInterval(() => wrong.clear(), 15 * 60000).unref();
const miss = k => wrong.set(k, (wrong.get(k) || 0) + 1);
export async function login({ username, password }, from = '') {
  const name = String(username).trim().toLowerCase().slice(0, 40), keys = [name, name + '|' + from];
  if ((wrong.get(keys[0]) || 0) >= 40 || (wrong.get(keys[1]) || 0) >= 8) throw new UserError('Too many wrong passwords for this name. Wait 15 minutes and try again.', 429);
  const bad = () => { if (wrong.size < 20000) keys.forEach(miss); if (wrong.get(keys[1]) === 8) note('Password guessing stopped', name, from); return new UserError('Wrong username or password.', 401); };
  if (typeof username !== 'string' || typeof password !== 'string' || password.length > 100) throw bad();
  const user = (await q('select * from users where lower(username) = lower($1)', [username.trim()])).rows[0];
  const ok = await matches(password, user?.pass_hash || DUMMY); // same work whether or not the name exists
  if (!user?.pass_hash || !ok) throw bad();
  return open(user);
}
const used = new Map(); // Google logins already handed in: each works once
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
export async function google({ credential }) {
  const audience = process.env.GOOGLE_CLIENT_ID;
  if (!audience) throw new UserError('Google login is not set up yet.', 503);
  let p;
  try { p = (await jwtVerify(String(credential), googleKeys, { audience, issuer: ['https://accounts.google.com', 'accounts.google.com'], algorithms: ['RS256'], maxTokenAge: '15m', clockTolerance: 30 })).payload; }
  catch { throw new UserError('Google login did not work. Please try again.', 401); }
  const id = sha(String(credential)), now = Date.now(); for (const [k, t] of used) if (t < now) used.delete(k);
  if (used.has(id)) throw new UserError('That Google login was already used. Please try again.', 401);
  used.set(id, now + 20 * 60000);
  const email = p.email_verified ? String(p.email).toLowerCase() : null;
  const known = await q('update users set email = $2 where google_sub = $1 returning *', [p.sub, email]);
  if (known.rowCount) return open(known.rows[0]);
  const base = (String(p.given_name || p.name || '').normalize('NFKD').replace(/[^A-Za-z0-9_]/g, '').slice(0, 10) || 'Player').padEnd(3, '_');
  for (let i = 0; i < 12; i++) {
    const name = i ? base + Math.floor(Math.random() * 9000 + 1000) : base;
    const r = await q('insert into users (username, google_sub, email) values ($1, $2, $3) on conflict do nothing returning *', [name, p.sub, email]);
    if (r.rowCount) return open(r.rows[0]);
  }
  throw new UserError('Could not create the account. Please try again.', 500);
}
const admins = () => (process.env.ADMIN_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
export const isAdmin = u => !!u && (u.is_admin || (!!u.google_sub && !!u.email && admins().includes(u.email)));
export const view = u => ({ id: Number(u.id), name: u.username, admin: isAdmin(u), kills: u.kills, deaths: u.deaths, wins: u.wins, matches: u.matches });
export async function fromToken(token) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
  return (await q('select u.*, s.created_at as login_at from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()', [sha(token)])).rows[0] || null;
}
/** The admin panel wants a login from the last 12 hours, so a forgotten or stolen old one does not open it. */
export const freshLogin = u => Date.now() - new Date(u.login_at) < 12 * 3600000;
/** Security events for the admin panel. Only part of the address is kept. */
export const note = (event, who, from) => later('insert into security_log (event, who, address) values ($1, $2, $3)', [event, String(who || '').slice(0, 40), mask(from)]);
const mask = a => { const v = String(a || '').replace(/^::ffff:/, ''); return v.includes('.') ? v.split('.').slice(0, 2).join('.') + '.x.x' : v.split(':').slice(0, 3).join(':') + ':…'; };
export const logoutOthers = (user, token) => q('delete from sessions where user_id = $1 and token_hash <> $2', [user.id, sha(String(token))]);
export const logout = token => q('delete from sessions where token_hash = $1', [sha(String(token))]);
