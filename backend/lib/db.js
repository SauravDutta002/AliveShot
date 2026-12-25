// Postgres access. The game keeps working for guests if the database is missing or down.
import pg from 'pg';

let pool = null, ready = false;
export const dbReady = () => ready;
export const q = (text, args) => pool.query(text, args);
/** For background writes that must never affect a match. */
export const later = (text, args) => { if (ready) pool.query(text, args).catch(e => console.error('db write failed:', e.message)); };

const SCHEMA = `
create table if not exists users (
  id bigint generated always as identity primary key,
  username text not null, pass_hash text, google_sub text unique, email text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(), last_seen timestamptz not null default now(),
  kills int not null default 0, deaths int not null default 0, assists int not null default 0,
  wins int not null default 0, matches int not null default 0, play_seconds int not null default 0);
create unique index if not exists users_username on users (lower(username));
create table if not exists sessions (
  token_hash text primary key, user_id bigint not null references users(id) on delete cascade, expires_at timestamptz not null);
alter table sessions add column if not exists created_at timestamptz not null default now();
create index if not exists sessions_user on sessions (user_id);
create table if not exists security_log (
  id bigint generated always as identity primary key, at timestamptz not null default now(), event text not null, who text, address text);
create index if not exists security_log_at on security_log (at);
create table if not exists visits (
  hour timestamptz not null, visitor text not null, played boolean not null default false, primary key (hour, visitor));
create table if not exists samples (at timestamptz primary key default now(), online int not null, playing int not null);
create table if not exists matches (
  id bigint generated always as identity primary key, ended_at timestamptz not null default now(),
  code text not null, humans int not null, bots int not null, ember int not null, tide int not null, seconds int not null);
create index if not exists matches_ended on matches (ended_at);`;

export async function initDb() {
  if (!process.env.DATABASE_URL) { console.log('No DATABASE_URL: accounts and admin panel are off.'); return; }
  const url = new URL(process.env.DATABASE_URL), local = ['localhost', '127.0.0.1'].includes(url.hostname);
  url.search = ''; // TLS is set explicitly below, with certificate checks on
  pool = new pg.Pool({ connectionString: url.href, ssl: local ? false : { rejectUnauthorized: true }, max: 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 15000, query_timeout: 15000 });
  pool.on('error', e => console.error('db connection dropped:', e.message));
  const go = async () => {
    try { await pool.query(SCHEMA); await pool.query('delete from sessions where expires_at < now()'); await pool.query("delete from security_log where at < now() - interval '90 days'"); ready = true; console.log('Database ready'); }
    catch (e) { console.error('Database not reachable, retrying:', e.message); setTimeout(go, 20000).unref(); }
  };
  await go();
}
