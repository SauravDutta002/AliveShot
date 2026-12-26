// Live voice for everybody in a room. Sound goes straight from player to player (WebRTC). Where a network does not allow that,
// it takes a detour through the game server as small packets. The microphone is off until the player turns it on.
import { set, get } from './store.js';
import { net } from './net.js';

const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }], WAIT = 9000, sleep = ms => new Promise(r => setTimeout(r, ms));
const peers = new Map(); // id -> { pc, audio, relay, born, tries, last }
let mic = null, ctx = null, tap = null, listeners = 0, holding = false, timer = null, quiet = 0;

// 8-bit sound the way telephones pack it
const pack = v => { const s = v < 0 ? 0x80 : 0, m = Math.min(32635, Math.abs(v) * 32767) + 132; let e = 7; for (let k = 0x4000; e > 0 && !(m & k); k >>= 1) e--; return ~(s | (e << 4) | ((m >> (e + 3)) & 15)) & 255; };
const OPEN = Float32Array.from({ length: 256 }, (_, i) => { const u = ~i & 255, e = (u >> 4) & 7, m = (((u & 15) << 3) + 132 << e) - 132; return (u & 128 ? -m : m) / 32768; });

const people = () => (get().lobby?.players || []).filter(p => !p.bot && p.id !== get().me);
const volume = id => (get().muted.includes(id) ? 0 : get().settings.voice);
const track = () => mic?.getAudioTracks()[0] || null;
const context = () => { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); return ctx; };
/** All connection details in one message, instead of dozens of little ones. */
const gathered = pc => (pc.iceGatheringState === 'complete' ? null : Promise.race([new Promise(r => pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r())), sleep(1500)]));

function drop(id) { const p = peers.get(id); if (!p) return; peers.delete(id); p.pc?.close(); if (p.audio) p.audio.srcObject = null; if (p.relay) net.send({ t: 'need', id, on: false }); }
function detour(id, p, on) { if (p.relay === on) return; p.relay = on; net.send({ t: 'need', id, on }); }
function connect(id, p) {
  p.pc?.close(); p.tries++; const pc = p.pc = new RTCPeerConnection({ iceServers: ICE }); p.born = performance.now(); // counted from here, because making one can be slow
  pc.ontrack = e => { const a = p.audio ??= new Audio(); a.srcObject = e.streams[0] || new MediaStream([e.track]); a.volume = volume(id); a.play().catch(() => addEventListener('pointerdown', () => a.play().catch(() => {}), { once: true })); };
  pc.onconnectionstatechange = () => { if (p.pc !== pc) return; if (pc.connectionState === 'connected') { p.tries = 0; detour(id, p, false); } else if (pc.connectionState === 'failed') p.born = -1e9; };
  return pc;
}
const post = (id, d) => net.send({ t: 'rtc', to: id, d: JSON.stringify(d) });
async function offer(id, p) {
  const pc = connect(id, p); try { p.send = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender; await p.send.replaceTrack(track()); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); if (p.pc === pc) { post(id, pc.localDescription); p.born = performance.now(); } } catch (e) { console.warn('voice', e.message); }
}
/** Connects to whoever should be heard, retries what broke, and shows who is talking. */
function look() {
  const S = get(), now = performance.now(), here = people().filter(p => p.v), talking = {};
  for (const id of peers.keys()) if (!here.some(p => p.id === id)) drop(id);
  for (const q of here) {
    if (q.v < 2 && mic === null && !peers.has(q.id)) continue; // nobody has anything to say yet
    let p = peers.get(q.id); if (!p) peers.set(q.id, p = { tries: 0, born: -1e9, relay: false, last: 0 });
    const ok = p.pc?.connectionState === 'connected';
    if (!ok && window.RTCPeerConnection && S.me < q.id && now - p.born > WAIT && p.tries < 4) offer(q.id, p);
    if (!ok && q.v > 1) detour(q.id, p, true); // until the direct way is open the server carries the voice, so first words are not lost
    if (p.audio) p.audio.volume = volume(q.id);
    // browsers keep repeating the last loudness after the sound has stopped, so check that new sound is arriving
    const src = ok ? p.pc.getReceivers()[0]?.getSynchronizationSources?.()[0] : null; if (src && src.rtpTimestamp !== p.rtp) { p.rtp = src.rtpTimestamp; p.fresh = now; }
    const level = src && now - p.fresh < 300 ? src.audioLevel || 0 : 0; if (level > 0.012) p.last = now; if (now - p.last < 350 && volume(q.id)) talking[q.id] = true;
  }
  if (Object.keys(talking).join() !== Object.keys(S.talking).join()) set({ talking });
}
const live = () => S0().mic === 'on' || holding, S0 = get;
/** Feeds the detour, only while somebody needs it. */
async function feed() {
  if (!mic || !listeners) { tap?.disconnect(); tap = null; return; } if (tap) return; const c = context(), own = mic;
  try { if (!feed.ready) { await c.audioWorklet.addModule('/voice-worklet.js'); feed.ready = true; } } catch (e) { console.warn('voice', e.message); return; }
  if (own !== mic || tap) return; tap = c.createMediaStreamSource(mic); const node = new AudioWorkletNode(c, 'packer', { numberOfOutputs: 0 }); tap.connect(node);
  node.port.onmessage = ({ data }) => { if (!live() || !listeners) return; let e = 0; for (const v of data) e += v * v; quiet = Math.sqrt(e / data.length) > 0.006 ? 0 : quiet + 1; if (quiet > 8) return; net.raw(Uint8Array.from(data, pack)); }; // silence is not sent
}
async function openMic() {
  if (mic) return true; if (!navigator.mediaDevices?.getUserMedia) { set({ mic: 'none' }); return false; }
  set({ mic: 'asking' });
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
  catch (e) { set({ mic: e.name === 'NotFoundError' ? 'none' : 'blocked' }); return false; }
  if (get().phase === 'menu') { closeMic(); set({ mic: 'off' }); return false; }
  track().onended = () => { closeMic(); set({ mic: 'off' }); tell(); }; for (const p of peers.values()) p.send?.replaceTrack(track()).catch(() => {}); return true;
}
function closeMic() { mic?.getTracks().forEach(t => { t.onended = null; t.stop(); }); mic = null; tap?.disconnect(); tap = null; for (const p of peers.values()) p.send?.replaceTrack(null).catch(() => {}); }
const tell = () => net.send({ t: 'voice', v: mic ? 2 : 1 });

export const voice = {
  join() { listeners = 0; tell(); timer ??= setInterval(look, 150); },
  /** Turns the microphone on or off. Off really lets go of it, so the browser's recording sign disappears. */
  async toggle() {
    if (get().mic === 'asking') return; if (get().mic === 'on') { closeMic(); set({ mic: 'off' }); return tell(); }
    context(); if (await openMic()) { track().enabled = true; set({ mic: 'on' }); tell(); feed(); }
  },
  /** Talk only while a key is held. */
  async hold(on) {
    if (get().mic === 'on' || get().mic === 'asking') { holding = false; return; } holding = on; if (!on && !mic) return; context();
    if (on && !mic) { if (!await openMic()) { holding = false; return; } set({ mic: 'off' }); tell(); } if (track()) track().enabled = holding; set({ held: holding }); feed();
  },
  mute(id) { const l = get().muted; set({ muted: l.includes(id) ? l.filter(v => v !== id) : [...l, id] }); look(); },
  async signal({ from, d }) {
    if (!window.RTCPeerConnection || !people().some(p => p.id === from)) return; let p = peers.get(from); if (!p) peers.set(from, p = { tries: 0, born: -1e9, relay: false, last: 0 });
    try {
      const s = JSON.parse(d);
      if (s.type === 'offer' && get().me > from) { const pc = connect(from, p); await pc.setRemoteDescription(s); const t = pc.getTransceivers()[0]; t.direction = 'sendrecv'; p.send = t.sender; await p.send.replaceTrack(track()); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); if (p.pc === pc) post(from, pc.localDescription); }
      else if (s.type === 'answer' && p.pc?.signalingState === 'have-local-offer') { p.born = performance.now(); await p.pc.setRemoteDescription(s); }
    } catch (e) { console.warn('voice', e.message); }
  },
  /** How many players hear us through the server. */
  detours(n) { listeners = n; feed(); },
  packet(buf) {
    const id = new DataView(buf).getUint32(0), p = peers.get(id), vol = volume(id); if (!p?.relay || !vol || p.pc?.connectionState === 'connected') return; const c = context(), d = new Uint8Array(buf, 4), b = c.createBuffer(1, d.length, 8000), ch = b.getChannelData(0); let e = 0; for (let i = 0; i < d.length; i++) { ch[i] = OPEN[d[i]]; e += ch[i] * ch[i]; }
    if (Math.sqrt(e / d.length) > 0.01) p.last = performance.now(); const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g).connect(c.destination); if (!(p.next > c.currentTime + 0.005) || p.next > c.currentTime + 0.6) p.next = c.currentTime + 0.12; s.start(p.next); p.next += b.duration;
  },
  close() { for (const id of [...peers.keys()]) drop(id); closeMic(); holding = false; listeners = 0; clearInterval(timer); timer = null; set({ mic: 'off', held: false, talking: {}, muted: [] }); },
  get state() { return { mic: !!mic, listeners, peers: [...peers].map(([id, p]) => ({ id, state: p.pc?.connectionState, relay: p.relay })) }; },
};
