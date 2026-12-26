import { WEAPONS, RULES, MOVE, F, OPTIONS, DEFAULTS, GRENADE, TICK, SKINS, cleanSkins, reloadTime } from '../shared/config.js';
import { MAPS } from '../shared/maps.js';
import { overlap, floorBelow, rayPlayer, stepNade, NADE_DT } from '../shared/physics.js';
import { thinkBot, resetBot } from './bots.js';

const BOT_NAMES = ['Havoc', 'Mako', 'Bishop', 'Juno', 'Static', 'Rook', 'Cinder', 'Nyx', 'Dingo', 'Vega', 'Tusk', 'Echo', 'Slate', 'Pike', 'Onyx', 'Fable'];
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
const num = v => typeof v === 'number' && Number.isFinite(v);
const vec = (a, max) => Array.isArray(a) && a.length === 3 && a.every(v => num(v) && Math.abs(v) <= max);

let nextId = 1;
export const cleanName = n => String(n ?? '').replace(/[^\p{L}\p{N} _\-.]/gu, '').trim().slice(0, 14) || 'Player';

export class Room {
  constructor(code, onEmpty, hooks = {}, map = 0, ammo = 0) {
    this.hooks = hooks;
    this.code = code; this.onEmpty = onEmpty;
    this.players = new Map();
    // friend rooms hold real players only; the solo practice button turns bots on
    this.bots = false; this.opt = { ...DEFAULTS, size: 0, map: OPTIONS.map.includes(map) ? map : 0, ammo: OPTIONS.ammo.includes(ammo) ? ammo : 0 };
    this.state = 'lobby'; this.host = 0;
    this.score = [0, 0]; this.goAt = 0; this.endAt = 0; this.over = false;
    this.nades = []; this.nadeId = 1;
    this.picks = [];
    this.last = performance.now();
    this.due = this.last;
    this.schedule();
  }
  /** A match against bots. size: players on each side, counting the person playing. */
  practice(size, skill) { this.bots = true; this.opt.size = size && OPTIONS.size.includes(size) ? size : DEFAULTS.size; this.opt.skill = OPTIONS.skill.includes(skill) ? skill : DEFAULTS.skill; this.start(); }
  /** Any split works (1 v 3, 2 v 5), but someone has to be on each side. */
  get ready() { return this.bots && this.opt.size > 0 || [0, 1].every(t => [...this.players.values()].some(p => p.team === t)); }
  get level() { return MAPS[this.opt.map]; }
  get humans() { return [...this.players.values()].filter(p => p.ws); }

  // ---- messaging ----
  send(p, m) { if (p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(m)); }
  cast(m, except) {
    const s = JSON.stringify(m);
    for (const p of this.players.values()) if (p.ws && p !== except && p.ws.readyState === 1) p.ws.send(s);
  }
  castLobby() {
    this.cast({
      t: 'lobby', code: this.code, host: this.host, state: this.state, opt: this.opt, bots: this.bots,
      players: [...this.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team, bot: !p.ws, sk: p.skins, v: p.voice || 0 })),
    });
  }

  // ---- membership ----
  makePlayer(name, team, ws, skins) {
    const p = {
      skins: skins || WEAPONS.map(() => Math.floor(Math.random() * SKINS.length)), // bots wear whatever they like
      id: nextId++, name, team, ws, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, grounded: true, flags: 0,
      w: 0, hp: 0, alive: false, kills: 0, deaths: 0, assists: 0, ammo: [], nades: 0, reloadUntil: 0, lastFire: 0, budget: 0,
      respawnAt: 0, protect: 0, hurtAt: 0, hurtBy: 0, damagers: new Map(), hist: [], lastMove: 0, streak: 0, multi: 0, multiAt: 0, ping: 0,
    };
    this.players.set(p.id, p);
    return p;
  }
  join(ws, name, skins) {
    if (this.humans.length >= RULES.maxPlayers) return null;
    const count = t => this.humans.filter(p => p.team === t).length;
    const p = this.makePlayer(cleanName(name), count(0) <= count(1) ? 0 : 1, ws, cleanSkins(skins));
    if (!this.host) this.host = p.id;
    this.send(p, { t: 'joined', id: p.id, code: this.code });
    this.fillBots(); this.castLobby();
    if (this.state !== 'lobby') {
      this.send(p, this.startMsg());
      if (this.state === 'play') { p.since = performance.now(); this.hooks.started?.(this); this.spawn(p); }
      else this.send(p, this.endMsg);
    }
    return p;
  }
  leave(p) {
    if (this.state === 'play') this.saveStats(p, false, false);
    this.players.delete(p.id); for (const id of p.needs || []) this.needed(id);
    const h = this.humans;
    if (!h.length) { this.closed = true; clearTimeout(this.timer); this.onEmpty(this); return; }
    if (this.host === p.id) this.host = h[0].id;
    this.fillBots(); this.castLobby();
  }
  fillBots() {
    for (const team of [0, 1]) {
      const mates = [...this.players.values()].filter(p => p.team === team);
      const bots = mates.filter(p => !p.ws);
      let need = this.opt.size - mates.length;
      while (need < 0 && bots.length) { this.players.delete(bots.pop().id); need++; }
      for (; need > 0; need--) {
        const used = new Set([...this.players.values()].map(p => p.name));
        const free = BOT_NAMES.filter(n => !used.has(n));
        const b = this.makePlayer(free[Math.floor(Math.random() * free.length)] || 'Bot ' + nextId, team, null);
        if (this.state === 'play') this.spawn(b);
      }
    }
  }

  // ---- match flow ----
  startMsg() {
    return { t: 'start', now: this.last, goAt: this.goAt, endAt: this.endAt, over: this.over, score: this.score, limit: this.opt.limit, picks: this.picks.map(v => (v ? 0 : 1)), stats: this.stats() };
  }
  stats() { return [...this.players.values()].map(p => [p.id, p.kills, p.deaths, p.assists, p.ping]); }
  start() {
    const now = performance.now();
    this.last = now;
    this.state = 'play'; this.over = false; this.score = [0, 0]; this.nades = [];
    this.goAt = now + RULES.countdown * 1000; this.endAt = this.goAt + this.opt.minutes * 60000;
    this.picks = this.level.pickups.map(() => 0);
    this.fillBots();
    for (const p of this.players.values()) Object.assign(p, { kills: 0, deaths: 0, assists: 0, streak: 0, multi: 0, alive: false, since: 0, switchAt: 0 });
    this.hooks.started?.(this);
    this.castLobby();
    this.cast(this.startMsg());
    for (const p of this.players.values()) this.spawn(p);
  }
  finish() {
    if (this.state !== 'play') return;
    const [a, b] = this.score, all = [...this.players.values()];
    const win = a === b ? -1 : a > b ? 0 : 1;
    const mvp = all.sort((p, q) => q.kills - p.kills || p.deaths - q.deaths || q.assists - p.assists)[0];
    this.state = 'end'; this.nades = [];
    for (const p of this.humans) this.saveStats(p, true, p.team === win);
    this.hooks.ended?.(this, Math.round((performance.now() - this.goAt) / 1000));
    this.endMsg = { t: 'end', win, score: this.score, mvp: mvp && mvp.kills ? mvp.id : 0, stats: this.stats() };
    this.cast(this.endMsg); this.castLobby();
  }
  /** Accounts keep their kills even if they leave early; matches and wins need the final whistle. */
  saveStats(p, finished, won) { if (p.ws) this.hooks.stats?.(p, { finished, won, seconds: Math.max(0, Math.round((performance.now() - Math.max(this.goAt, p.since || 0)) / 1000)) }); }
  switchTeam(p, team, now) {
    if ((team !== 0 && team !== 1) || team === p.team || (this.state !== 'play' && now - (p.flipAt || 0) < 100)) return; p.flipAt = now;
    if (this.state === 'play') {
      const no = m => this.send(p, { t: 'note', m });
      const wait = Math.ceil(((p.switchAt || 0) + RULES.switchWait * 1000 - now) / 1000);
      if (p.switchAt && wait > 0) return no(`You can switch again in ${wait} seconds.`);
      if (p.alive && p.hurtAt && now - p.hurtAt < 5000) return no('You were just hit. Try again in a few seconds.');
      if (!this.bots && ![...this.players.values()].some(o => o !== p && o.team === p.team)) return no('You are the last player on this team, so you cannot leave it now.');
      p.switchAt = now;
    }
    p.team = team; this.fillBots(); this.castLobby();
    // a living player restarts at the new base; a dead one respawns there when the timer ends
    if (this.state === 'play' && p.alive) this.spawn(p);
  }
  toLobby() { this.state = 'lobby'; this.castLobby(); }

  spawn(p) {
    const now = performance.now();
    let best = null, bs = -1e9;
    for (const [x, z] of this.level.spawns[p.team]) {
      let s = Math.random() * 6;
      for (const o of this.players.values()) {
        if (o === p || !o.alive) continue;
        const d = Math.hypot(o.x - x, o.z - z);
        if (o.team === p.team) { if (d < 1.5) s -= 100; }
        else { if (d < 24) s -= (24 - d) * 2; if (d < 60 && this.level.clear(x, 1.6, z, o.x, o.y + 1.5, o.z)) s -= 14; }
      }
      if (s > bs) { bs = s; best = [x, z]; }
    }
    Object.assign(p, {
      x: best[0], y: 0, z: best[1], vx: 0, vy: 0, vz: 0, grounded: true, yaw: p.team ? Math.PI / 2 : -Math.PI / 2, pitch: 0,
      hp: RULES.hp, alive: true, flags: 0, ammo: WEAPONS.map(w => ({ mag: w.mag, res: w.reserve })), nades: RULES.nades,
      reloadUntil: 0, lastFire: 0, budget: 0, travel: 2, climb: 2, airSince: 0, readyAt: 0, protect: Math.max(now, this.goAt) + RULES.protect * 1000, hurtBy: 0, hurtAt: 0, hist: [], lastMove: now,
    });
    p.damagers.clear();
    if (!p.ws) resetBot(p);
    this.cast({ t: 'spawn', id: p.id, p: [p.x, p.y, p.z], yaw: p.yaw, w: p.w });
  }

  // ---- combat ----
  heightOf(p) { return p.flags & (F.crouch | F.slide) ? MOVE.crouch : MOVE.stand; }
  past(p, t) {
    const h = p.hist;
    for (let i = h.length - 1; i > 0; i--) {
      const a = h[i - 1], b = h[i];
      if (a.t <= t) {
        const k = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t || 1)));
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, h: b.h, yaw: b.yaw };
      }
    }
    return { x: p.x, y: p.y, z: p.z, h: this.heightOf(p), yaw: p.yaw };
  }
  shoot(p, o, d, t, now) {
    const w = WEAPONS[p.w];
    p.protect = 0; p.lastFire = now;
    const wall = this.level.raycast(...o, ...d, 200);
    let dist = wall ? wall.t : 200, victim = null, part = 1;
    for (const e of this.players.values()) {
      if (e === p || e.team === p.team || !e.alive) continue;
      const q = this.past(e, t), h = rayPlayer(...o, ...d, q, q.h, q.yaw);
      if (h && h.t < dist) { dist = h.t; victim = e; part = h.part; }
    }
    this.cast({ t: 'f', id: p.id, w: p.w, e: o.map((v, i) => r2(v + d[i] * dist)), h: victim ? 2 : wall ? 1 : 0 }, p);
    if (victim) {
      const fall = dist <= w.near ? 1 : Math.max(w.min, 1 - (1 - w.min) * (dist - w.near) / (w.far - w.near));
      this.hurt(victim, w.dmg * fall * (part === 2 ? w.head : part === 0 ? 0.85 : 1), p, p.w, part === 2, now);
    }
  }
  onFire(p, m, now) {
    if (this.state !== 'play' || !p.alive || now < this.goAt || now < p.readyAt || !vec(m.o, 60) || !vec(m.d, 1.01)) return;
    const w = WEAPONS[p.w], a = p.ammo[p.w];
    if (p.reloadUntil && now < p.reloadUntil - 120) return;
    this.finishReload(p, now, true);
    if (a.mag <= 0) return;
    // allow network jitter to bunch shots together, but not to exceed the fire rate over time
    const gap = 60000 / w.rpm;
    p.budget = Math.min(gap * 1.6 + 90, p.budget + now - p.lastFire);
    if (p.budget < gap * 0.92) return;
    p.budget -= gap;
    const len = Math.hypot(...m.d);
    if (len < 0.9 || !this.fromHands(p, m.o, 0.8)) return;
    if (this.opt.ammo < 2) a.mag--;
    this.shoot(p, m.o, m.d.map(v => v / len), Math.max(now - 450, Math.min(now, num(m.rt) ? m.rt : now)), now);
  }
  /** Shots and throws have to start at the player, not around a corner or behind a wall. */
  fromHands(p, o, far) { return Math.hypot(o[0] - p.x, o[2] - p.z) < far && o[1] > p.y + 0.6 && o[1] < p.y + 2.3 && this.level.clear(p.x, p.y + 1.05, p.z, o[0], o[1], o[2]); }
  botFire(p, now) {
    const w = WEAPONS[p.w], a = p.ammo[p.w];
    if (now - p.lastFire < 60000 / w.rpm) return false;
    if (a.mag <= 0) { this.reload(p, now); return false; }
    if (this.opt.ammo < 2) a.mag--; a.res = w.reserve;
    const sp = w.ads + 0.008, y = p.yaw + (Math.random() - 0.5) * sp, q = p.pitch + (Math.random() - 0.5) * sp;
    this.shoot(p, [p.x, p.y + MOVE.eyeStand, p.z], [-Math.sin(y) * Math.cos(q), Math.sin(q), -Math.cos(y) * Math.cos(q)], now, now);
    return true;
  }
  hurt(v, dmg, by, w, head, now) {
    if (!v.alive || now < v.protect || this.state !== 'play') return;
    dmg = Math.min(v.hp, dmg);
    v.hp -= dmg; v.hurtAt = now;
    if (by !== v) { v.hurtBy = by.id; v.damagers.set(by.id, (v.damagers.get(by.id) || 0) + dmg); }
    const dead = v.hp <= 0.5;
    this.send(v, { t: 'd', hp: Math.ceil(v.hp), n: Math.round(dmg), from: [r2(by.x), r2(by.y), r2(by.z)] });
    if (by !== v) this.send(by, { t: 'h', v: v.id, n: Math.round(dmg), head, kill: dead, p: [r2(v.x), r2(v.y), r2(v.z)] });
    if (!dead) return;
    v.hp = 0; v.alive = false; v.deaths++; v.streak = 0; v.reloadUntil = 0; v.respawnAt = now + RULES.respawn * 1000;
    const helpers = [];
    for (const [id, n] of v.damagers) if (id !== by.id && n >= 30) { const h = this.players.get(id); if (h) { h.assists++; helpers.push(id); } }
    if (by !== v) {
      by.kills++; by.streak++;
      by.multi = now - by.multiAt < 4500 ? by.multi + 1 : 1; by.multiAt = now;
      this.score[by.team]++;
    } else this.score[1 - v.team]++;
    this.cast({ t: 'k', k: by.id, v: v.id, w, head, a: helpers, sc: this.score, multi: by.multi, streak: by.streak, dir: [r2(v.x - by.x), r2(v.z - by.z)], hp: Math.ceil(by.hp) });
    if (this.over || (this.opt.limit && this.score[by === v ? 1 - v.team : by.team] >= this.opt.limit)) this.finish();
  }
  reload(p, now) {
    const w = WEAPONS[p.w], a = p.ammo[p.w];
    if (p.reloadUntil || a.mag >= w.mag || (a.res <= 0 && !this.opt.ammo)) return;
    p.reloadUntil = now + reloadTime(p.w, a.mag) * 1000;
  }
  finishReload(p, now, early) {
    if (!p.reloadUntil || (now < p.reloadUntil && !early)) return;
    const w = WEAPONS[p.w], a = p.ammo[p.w], n = this.opt.ammo ? w.mag - a.mag : Math.min(w.mag - a.mag, a.res);
    a.mag += n; if (!this.opt.ammo) a.res -= n; p.reloadUntil = 0;
  }
  throwNade(p, o, v, now) {
    if (p.nades <= 0) return;
    p.nades--; p.protect = 0;
    const g = { id: this.nadeId++, by: p, x: o[0], y: o[1], z: o[2], vx: v[0], vy: v[1], vz: v[2], at: now + RULES.fuse * 1000, acc: 0 };
    this.nades.push(g);
    this.cast({ t: 'g', id: g.id, by: p.id, o: o.map(r3), v: v.map(r3) });
  }
  explode(g, now) {
    this.cast({ t: 'x', id: g.id, p: [r2(g.x), r2(g.y), r2(g.z)] });
    for (const e of this.players.values()) {
      if (!e.alive || (e.team === g.by.team && e !== g.by)) continue;
      const d = Math.hypot(e.x - g.x, e.y + 0.9 - g.y, e.z - g.z);
      if (d > RULES.blast || !(this.level.clear(g.x, g.y + 0.25, g.z, e.x, e.y + 1.2, e.z) || this.level.clear(g.x, g.y + 0.25, g.z, e.x, e.y + 0.4, e.z))) continue;
      this.hurt(e, RULES.blastDmg * Math.pow(1 - d / RULES.blast, 0.8) * (e === g.by ? 0.6 : 1), g.by, GRENADE, false, now);
    }
  }

  // ---- client messages ----
  onMove(p, m, now) {
    if (!p.alive || this.state !== 'play' || !vec(m.p, 90) || !num(m.y) || !num(m.x)) return;
    // switch first, so a corrected position never swallows a weapon change
    if (Number.isInteger(m.w) && WEAPONS[m.w] && m.w !== p.w) { p.w = m.w; p.reloadUntil = 0; p.budget = 1000; p.readyAt = now + 200; }
    const [x, y, z] = m.p, dt = Math.min(2, (now - p.lastMove) / 1000), up = y - p.y;
    // Distance is saved up over time and spent by moving. Moves that arrive late in one bundle are fine (up to two seconds, as on a shaky phone connection), but nobody is faster than the rules on average.
    p.travel = Math.min(18, p.travel + MOVE.slide * 1.08 * dt); p.climb = Math.min(5, p.climb + (this.level.pads.length ? 15 : 9) * dt); p.lastMove = now;
    const flat = Math.hypot(x - p.x, z - p.z), frozen = now < this.goAt && flat > 0.6 + 0.2 * dt;
    // time off the ground: the longest jump or launch lands well before this
    const high = y > 0.6 && y - floorBelow(this.level, x, y + 0.1, z) > 0.6; if (!high) p.airSince = 0; else p.airSince ||= now;
    if (p.airSince && now - p.airSince > 4000) { const f = floorBelow(this.level, p.x, p.y, p.z); p.airSince = 0; p.y = f; p.fixAt = now; return this.send(p, { t: 'fix', p: [p.x, f, p.z] }); }
    if (frozen || flat > p.travel || up > p.climb || this.blocked(p, x, y, z, flat) || y < -0.1 || Math.abs(x) > this.level.ARENA.x || Math.abs(z) > this.level.ARENA.z || overlap(this.level, x, y + 0.05, z, 1.0, MOVE.radius - 0.1) >= 0) {
      if (now - (p.fixAt || 0) > 250) { p.fixAt = now; this.send(p, { t: 'fix', p: [p.x, p.y, p.z] }); }
      return;
    }
    p.travel -= flat; if (up > 0) p.climb -= up;
    p.vx = dt ? (x - p.x) / Math.max(dt, 0.01) : 0; p.vz = dt ? (z - p.z) / Math.max(dt, 0.01) : 0;
    p.x = x; p.y = Math.max(0, y); p.z = z; p.yaw = m.y; p.pitch = Math.max(-1.57, Math.min(1.57, m.x));
    p.flags = (m.f | 0) & 31;
  }
  /** Looks for a wall between the last spot and the new one. */
  blocked(p, x, y, z, flat) { const n = Math.ceil(flat / 0.3), h = Math.max(p.y, y) + 0.5; for (let i = 1; i < n; i++) if (overlap(this.level, p.x + (x - p.x) * i / n, h, p.z + (z - p.z) * i / n, 0.6, 0.12) >= 0) return true; return false; }
  // ---- voice: the server introduces players to each other, and carries sound only for pairs that cannot connect directly ----
  needed(id) { const q = this.players.get(id); if (q) this.send(q, { t: 'relay', n: this.humans.filter(o => o.needs?.has(id)).length }); }
  /** One 40 ms piece of speech. */
  onVoice(p, raw) {
    const now = performance.now(); if (now - (p.talkAt || 0) > 1000) { p.talkAt = now; p.talkN = 0; } if (raw.length < 20 || raw.length > 400 || ++p.talkN > 32 || p.voice !== 2) return;
    const out = Buffer.allocUnsafe(4 + raw.length); out.writeUInt32BE(p.id); raw.copy(out, 4);
    for (const o of this.humans) if (o !== p && o.needs?.has(p.id) && o.ws.readyState === 1 && o.ws.bufferedAmount < 40000) o.ws.send(out); // a slow connection keeps its room for the game
  }
  onMessage(p, m) {
    const now = performance.now();
    switch (m.t) {
      case 's': return this.onMove(p, m, now);
      case 'fire': return this.onFire(p, m, now);
      case 'reload': if (p.alive) this.reload(p, now); return;
      case 'nade':
        if (this.state === 'play' && p.alive && now >= this.goAt && vec(m.o, 60) && vec(m.v, 30) && Math.hypot(...m.v) < 30 && this.fromHands(p, m.o, 1.6) && now - (p.tossAt || 0) > 500) p.tossAt = now, this.throwNade(p, m.o, m.v, now);
        return;
      case 'ping': if (num(m.r)) p.ping = Math.max(0, Math.min(999, Math.round(m.r))); return this.send(p, { t: 'pong', c: m.c, s: now });
      case 'chat': {
        const text = String(m.m ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
        if (text && now - (p.chatAt || 0) > 400) { p.chatAt = now; this.cast({ t: 'chat', id: p.id, name: p.name, team: p.team, m: text }); }
        return;
      }
      case 'team': return this.switchTeam(p, m.team, now);
      case 'voice': if ([0, 1, 2].includes(m.v)) { p.voice = m.v; this.voiceTimer ??= setTimeout(() => { this.voiceTimer = null; if (!this.closed) this.castLobby(); }, 120); } return;
      case 'rtc': {
        if (now - (p.rtcAt || 0) > 10000) { p.rtcAt = now; p.rtcN = 0; } const q = this.players.get(m.to);
        if (q?.ws && q !== p && p.voice && q.voice && typeof m.d === 'string' && m.d.length < 12000 && ++p.rtcN <= 60) this.send(q, { t: 'rtc', from: p.id, d: m.d }); return;
      }
      case 'need': if (this.players.get(m.id)?.ws && m.id !== p.id && !!m.on !== !!p.needs?.has(m.id)) { p.needs ??= new Set(); if (m.on) p.needs.add(m.id); else p.needs.delete(m.id); this.needed(m.id); } return;
      case 'skin': if (now - (p.skinAt || 0) > 250) { p.skinAt = now; p.skins = cleanSkins(m.v); this.castLobby(); } return;
    }
    if (p.id !== this.host) return;
    if (m.t === 'opt' && (this.state === 'lobby' || (this.state === 'end' && m.k === 'map')) && Object.hasOwn(OPTIONS, m.k) && OPTIONS[m.k].includes(m.v) && (this.bots || (m.k !== 'size' && m.k !== 'skill'))) { this.opt[m.k] = m.v; this.fillBots(); this.castLobby(); }
    else if (m.t === 'start' && this.state !== 'play' && this.ready) this.start();
    else if (m.t === 'tolobby' && this.state === 'end') this.toLobby();
  }

  // ---- simulation ----
  // OS timers fire late (up to 16 ms on Windows), so aim at absolute due times to hold a true 30 Hz
  schedule() {
    const now = performance.now();
    this.due = Math.max(this.due + 1000 / TICK, now - 50);
    this.timer = setTimeout(() => { this.safeTick(); if (!this.closed) this.schedule(); }, Math.max(0, this.due - now));
  }
  safeTick() { try { this.tick(); } catch (e) { console.error(`[${this.code}]`, e); } }
  tick() {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.state !== 'play') return;
    if (now >= this.endAt) {
      if (this.score[0] === this.score[1] && !this.over) {
        this.over = true; this.endAt = now + RULES.overtime * 1000;
        this.cast({ t: 'over', endAt: this.endAt });
      } else return this.finish();
    }
    for (const p of [...this.players.values()]) {
      if (this.state !== 'play') return;
      if (!p.alive) { if (now >= p.respawnAt) this.spawn(p); continue; }
      if (!p.ws) thinkBot(this, p, now, dt);
      this.finishReload(p, now);
      if (p.hp < RULES.hp && now - p.hurtAt > RULES.regenDelay * 1000) p.hp = Math.min(RULES.hp, p.hp + RULES.regenRate * dt);
      p.hist.push({ t: now, x: p.x, y: p.y, z: p.z, h: this.heightOf(p), yaw: p.yaw });
      if (p.hist.length > 20) p.hist.shift();
      this.tryPickup(p, now);
    }
    this.picks.forEach((at, i) => { if (at && now >= at) { this.picks[i] = 0; this.cast({ t: 'pk', i, on: 1 }); } });
    for (const g of [...this.nades]) {
      for (g.acc += dt; g.acc >= NADE_DT; g.acc -= NADE_DT) stepNade(g, this.level.raycast);
      if (now >= g.at) { this.nades = this.nades.filter(n => n !== g); this.explode(g, now); }
    }
    if (this.state !== 'play') return;
    const snap = [];
    for (const p of this.players.values()) if (p.alive)
      snap.push([p.id, r2(p.x), r2(p.y), r2(p.z), r3(p.yaw), r3(p.pitch), p.flags | (p.reloadUntil ? F.reload : 0) | (now < p.protect ? F.protect : 0), p.w, Math.ceil(p.hp)]);
    this.cast({ t: 'n', s: r2(now), p: snap });
    if (now - (this.statAt || 0) > 2000) { this.statAt = now; this.cast({ t: 'st', stats: this.stats(), endAt: this.endAt }); }
  }
  tryPickup(p, now) {
    this.level.pickups.forEach((k, i) => {
      if (this.picks[i] || Math.abs(p.y - k.y) > 1 || Math.hypot(p.x - k.x, p.z - k.z) > 1.15) return;
      if (k.k === 'hp') { if (p.hp >= RULES.hp) return; p.hp = Math.min(RULES.hp, p.hp + 60); }
      else {
        if (p.nades >= RULES.nades && p.ammo.every((a, j) => a.res >= WEAPONS[j].reserve)) return;
        p.ammo.forEach((a, j) => { a.res = WEAPONS[j].reserve; }); p.nades = RULES.nades;
      }
      this.picks[i] = now + RULES.pickupTime * 1000;
      this.cast({ t: 'pk', i, on: 0, by: p.id });
    });
  }
}
