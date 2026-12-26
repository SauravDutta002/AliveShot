// WebSocket link to the game server. Set VITE_SERVER_URL when the backend lives on another host.
import { set, get } from './store.js';

function serverUrl() {
  const env = (import.meta.env.VITE_SERVER_URL || '').trim().replace(/\/+$/, '');
  if (env) return /^(ws|http)/.test(env) ? env.replace(/^http/, 'ws') : 'wss://' + env;
  const ws = location.protocol === 'https:' ? 'wss://' : 'ws://';
  return ws + location.host + (import.meta.env.DEV ? '/ws' : '');
}
export const apiUrl = () => (import.meta.env.VITE_SERVER_URL ? serverUrl().replace(/^ws/, 'http') : '');
class Net {
  constructor() { this.sound = () => {}; this.early = []; this.on = m => this.early.push(m); /* kept until the game has loaded */ this.opened = () => {}; this.queue = []; this.offset = 0; this.best = Infinity; this.rtt = 0; this.tries = 0; }
  connect() {
    set({ conn: this.tries ? 'waking' : 'connecting' });
    const ws = this.ws = new WebSocket(serverUrl());
    ws.onopen = () => { this.tries = 0; this.best = Infinity; set({ conn: 'open' }); this.opened(); this.queue.splice(0).forEach(m => this.send(m)); this.ping(); };
    ws.binaryType = 'arraybuffer';
    ws.onmessage = e => {
      if (typeof e.data !== 'string') return this.sound(e.data);
      const m = JSON.parse(e.data);
      if (m.t === 'pong') {
        const now = performance.now(), rtt = now - m.c; this.rtt = this.rtt ? this.rtt * 0.8 + rtt * 0.2 : rtt;
        // the fastest round trip gives the truest clock; let it age so route changes are picked up
        this.best += 0.5; if (rtt <= this.best) { this.best = rtt; this.offset = m.s - now + rtt / 2; }
      } else if (m.t === 'hello') set({ lan: m.lan });
      else if (m.t === 'err') set({ error: m.m });
      else this.on(m);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      const inRoom = get().phase !== 'menu';
      if (inRoom) this.on({ t: 'lost' });
      this.tries++; set({ conn: 'waking' });
      setTimeout(() => this.connect(), Math.min(4000, 600 * this.tries));
    };
    if (!this.timer) this.timer = setInterval(() => this.ping(), 1000);
  }
  ping() { if (this.ws?.readyState === 1) { this.send({ t: 'ping', c: performance.now(), r: Math.round(this.rtt) }); set({ ping: Math.round(this.rtt) }); } }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  raw(b) { if (this.ws?.readyState === 1 && this.ws.bufferedAmount < 20000) this.ws.send(b); }
  /** For menu actions: waits for the connection if the server is still waking up. */
  request(m) { set({ error: '' }); if (this.ws?.readyState === 1) this.send(m); else this.queue = [m]; }
  now() { return performance.now() + this.offset; }
}
export const net = new Net();
