// The link to whoever runs the match: the game server, or for bot matches the same code on this device (solo.js).
// Set VITE_SERVER_URL when the backend lives on another host.
import { set, get } from './store.js';

function serverUrl() {
  const env = (import.meta.env.VITE_SERVER_URL || '').trim().replace(/\/+$/, '');
  if (env) return /^(ws|http)/.test(env) ? env.replace(/^http/, 'ws') : 'wss://' + env;
  const ws = location.protocol === 'https:' ? 'wss://' : 'ws://';
  return ws + location.host + (import.meta.env.DEV ? '/ws' : '');
}
export const apiUrl = () => (import.meta.env.VITE_SERVER_URL ? serverUrl().replace(/^ws/, 'http') : '');
class Net {
  constructor() { this.sound = () => {}; this.early = []; this.on = m => this.early.push(m); /* kept until the game has loaded */ this.opened = () => {}; this.queue = []; this.tries = 0; this.local = null; this.fresh(); }
  /** Every host has a clock of its own, so start measuring again. */
  fresh() { this.offset = 0; this.best = Infinity; this.rtt = 0; this.trips = []; }
  connect() {
    set({ conn: this.tries ? 'waking' : 'connecting' });
    const ws = this.ws = new WebSocket(serverUrl());
    ws.onopen = () => {
      this.tries = 0; set({ conn: 'open' }); this.opened(); this.queue.splice(0).forEach(m => this.tell(m));
      if (this.local) this.tell({ t: 'solo', on: true }); else { this.fresh(); this.ping(); }
    };
    ws.binaryType = 'arraybuffer';
    ws.onmessage = e => {
      if (typeof e.data !== 'string') return this.sound(e.data);
      const m = JSON.parse(e.data);
      if (m.t === 'hello') set({ lan: m.lan }); else if (!this.local) this.take(m);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      if (!this.local) { if (get().phase !== 'menu') this.on({ t: 'lost' }); this.fresh(); set({ ping: 0 }); }
      this.tries++; set({ conn: 'waking' });
      setTimeout(() => this.connect(), Math.min(4000, 600 * this.tries));
    };
    if (!this.timer) this.timer = setInterval(() => this.ping(), 1000);
  }
  take(m) {
    if (m.t === 'pong') {
      const now = performance.now(), rtt = now - m.c, l = this.trips; l.push(rtt); if (l.length > 5) l.shift(); this.rtt = [...l].sort((a, b) => a - b)[(l.length - 1) >> 1]; set({ ping: Math.max(1, Math.round(this.rtt)) }); // the middle one of the last five, so a busy moment on this page does not count
      // the fastest round trip gives the truest clock; let it age so route changes are picked up
      this.best += 0.5; if (rtt <= this.best) { this.best = rtt; this.offset = m.s - now + rtt / 2; }
    } else if (m.t === 'err') set({ error: m.m });
    else if (m.t === 'sum') this.tell({ t: 'solo', on: true, end: m.end });
    else this.on(m);
  }
  ping() { this.send({ t: 'ping', c: performance.now(), r: Math.round(this.rtt) }); }
  /** To the server, even during a bot match. */
  tell(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  /** To whoever runs the match. */
  send(m) { if (this.local) this.local.postMessage(m); else this.tell(m); }
  raw(b) { if (this.ws?.readyState === 1 && this.ws.bufferedAmount < 20000) this.ws.send(b); }
  /** For menu actions. Bot matches start right here; rooms wait for the connection if the server is still waking up. */
  request(m) { set({ error: '' }); if (m.quick) return this.solo(m); this.quit(); this.reach(m); }
  reach(m) { if (this.ws?.readyState === 1) this.tell(m); else this.queue = [m]; }
  solo(m) {
    this.queue = []; this.quit(); let w, up = false; const instead = () => { if (up || this.local !== w) return; this.quit(); this.reach(m); }; // a browser that cannot do it plays on the server
    try { w = this.local = new Worker(new URL('./solo.js', import.meta.url), { type: 'module' }); } catch { this.local = null; return this.reach(m); }
    w.onerror = instead; w.onmessage = e => { up = true; for (const s of e.data) if (this.local === w) this.take(JSON.parse(s)); };
    this.fresh(); set({ solo: true, ping: 0 }); this.ping(); this.send(m); this.tell({ t: 'solo', on: true });
  }
  /** Leaves the room, or ends the bot match and goes back to the server. */
  leave() { if (this.local) this.quit(); else this.tell({ t: 'leave' }); }
  quit() { if (!this.local) return; this.local.terminate(); this.local = null; this.fresh(); set({ solo: false, ping: 0 }); this.tell({ t: 'solo', on: false }); this.ping(); }
  now() { return performance.now() + this.offset; }
}
export const net = new Net();
