// Plays the sounds from synth.js and the recorded gunshots: which one, how loud, from where, and how far away.
import shots from '../assets/guns.mp3';
import { SHOTS, MARK } from './gunsounds.js';

let ctx, master, voices = 0, vol = 0.7, made = null; const ear = { x: 0, y: 0, z: 0 }; const raw = [], buf = {}, last = {};
const LOOPS = { harbor: { sea: 0.11 }, azure: { sea: 0.12, birds: 0.05 }, garden: { wind: 0.06, birds: 0.09 }, fort: { wind: 0.11, birds: 0.05 }, neon: { city: 0.13, wind: 0.05 } }; let place = null, around = [];
const toBuffer = ([name, rate, chans]) => { const b = ctx.createBuffer(chans.length, chans[0].length, rate); chans.forEach((c, i) => b.copyToChannel(c, i)); (buf[name] ??= []).push(b); };
const add = s => { if (ctx) toBuffer(s); else raw.push(s); if (ctx && LOOPS[place]?.[s[0]]) audio.ambience(place, true); };

export const audio = {
  /** Gets every sound ready in the background. */
  prepare() { if (made) return; made = 'busy'; this.calculate('rest'); this.recordings().catch(e => { console.warn('Recorded gunshots did not load, using calculated ones:', e.message); this.calculate('shots'); }); },
  calculate(what) {
    const plain = async () => { for (const s of (await import('./synth.js')).sounds(what === 'shots')) { add(s); await new Promise(r => setTimeout(r, 12)); } }; // without a second thread: one at a time
    try { let any = false; const w = new Worker(new URL('./synth.js', import.meta.url), { type: 'module' }); w.onmessage = e => { any = true; if (e.data) add(e.data); else w.terminate(); }; w.onerror = () => { w.terminate(); if (!any) plain(); }; w.postMessage(what); } catch { plain(); }
  },
  /** Cuts the file with all recorded shots into single ones. */
  async recordings() {
    const r = await fetch(shots); if (!r.ok) throw new Error(r.status); const data = await r.arrayBuffer(), O = window.OfflineAudioContext || window.webkitOfflineAudioContext, all = await new Promise((ok, no) => new O(2, 1, 44100).decodeAudioData(data, ok, no)), ch = [0, 1].map(c => all.getChannelData(Math.min(c, all.numberOfChannels - 1))), rate = all.sampleRate;
    // MP3 decoders put a little silence in front; the marker at the start shows how much
    const mark = ch[0].findIndex(v => Math.abs(v) > 0.25), late = mark < 0 || mark > rate * 0.24 ? 0 : mark / rate - MARK;
    for (const [name, list] of Object.entries(SHOTS)) for (const [at, len] of list) { const a = Math.max(0, Math.round((at + late) * rate)); add([name, rate, ch.map(c => c.slice(a, a + Math.round(len * rate)))]); } made = 'done';
  },
  /** Browsers only allow sound after a click, tap or key press, so this runs on the first one. */
  init() {
    this.prepare(); if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC({ latencyHint: 'interactive' });
      master = ctx.createGain(); master.gain.value = vol; const c = ctx.createDynamicsCompressor(); c.threshold.value = -13; c.knee.value = 10; c.ratio.value = 5; c.attack.value = 0.002; c.release.value = 0.15; master.connect(c).connect(ctx.destination);
      raw.splice(0).forEach(toBuffer); if (place) this.ambience(place, true);
    } catch (e) { console.warn('Sound is off:', e.message); ctx = null; }
  },
  volume(v) { vol = v; if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.03); },
  /** Quiet background of the map being played; null for silence. */
  ambience(id, again) {
    if (id === place && !again) return; place = id; if (!ctx) return; const t = ctx.currentTime; for (const { g, s } of around.splice(0)) { g.gain.setTargetAtTime(0, t, 0.3); s.stop(t + 1.5); }
    for (const [k, v] of Object.entries(LOOPS[id] || {})) { if (!buf[k]) continue; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[k][0]; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(v, t, 0.8); s.connect(g).connect(master); s.start(0, Math.random() * 5); around.push({ s, g }); }
  },
  /** at: where it happens. ref: metres at which it still sounds at full loudness. Far sounds arrive later and duller, as in real life. */
  play(name, { gain = 1, rate = 1, at = null, ref = 6, vary = 0.04 } = {}) {
    if (!ctx || ctx.state !== 'running') return; let far = 0, away = false;
    if (at) { far = Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z); if (far > ref * 11) return; /* too far to be heard */ if (voices > 48 && far > ref * 2) return; if (voices > 72) return; away = far > 22 && !!buf[name + '-far']; }
    const list = buf[away ? name + '-far' : name]; if (!list) return;
    let i = Math.floor(Math.random() * list.length); if (list.length > 1 && i === last[name]) i = (i + 1) % list.length; last[name] = i;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = list[i]; s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * vary); g.gain.value = gain; s.connect(g); let out = g;
    if (at) { if (far > 9) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.2; f.frequency.value = away ? Math.max(3000, 20000 * Math.exp(-(far - 22) / 45)) : Math.max(1100, 17000 * Math.exp(-(far - 9) / 26)); out = out.connect(f); } const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.25; p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; out = out.connect(p); }
    out.connect(master); voices++; s.onended = () => { voices--; out.disconnect(); }; s.start(far > 9 ? ctx.currentTime + Math.min(0.13, far / 343) : 0);
  },
  listen(p, f) { ear.x = p.x; ear.y = p.y; ear.z = p.z; if (!ctx || ctx.state !== 'running') return; const l = ctx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } },
  get state() { return { ctx: ctx?.state, made, names: Object.fromEntries(Object.entries(buf).map(([k, v]) => [k, v.length])), voices, place }; },
};
