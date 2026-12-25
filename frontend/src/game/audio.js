// Plays the sounds made in synth.js: which one, how loud, from where, and how far away.
let ctx, master, voices = 0, vol = 0.7, made = null; const raw = [], buf = {}, last = {};
const LOOPS = { harbor: { sea: 0.11 }, azure: { sea: 0.12, birds: 0.05 }, garden: { wind: 0.06, birds: 0.09 }, fort: { wind: 0.11, birds: 0.05 }, neon: { city: 0.13, wind: 0.05 } }; let place = null, around = [];
const toBuffer = ([name, rate, chans]) => { const b = ctx.createBuffer(chans.length, chans[0].length, rate); chans.forEach((c, i) => b.copyToChannel(c, i)); (buf[name] ??= []).push(b); };
const add = s => { if (!s) { made = 'done'; return; } if (ctx) toBuffer(s); else raw.push(s); if (ctx && LOOPS[place]?.[s[0]]) audio.ambience(place, true); };

export const audio = {
  /** Starts calculating the sounds in the background. */
  prepare() {
    if (made) return; made = 'busy';
    const plain = async () => { for (const s of (await import('./synth.js')).sounds()) { add(s); await new Promise(r => setTimeout(r, 12)); } add(null); }; // without a second thread: one at a time
    try { const w = new Worker(new URL('./synth.js', import.meta.url), { type: 'module' }); w.onmessage = e => { add(e.data); if (!e.data) w.terminate(); }; w.onerror = () => { w.terminate(); if (made !== 'done' && !raw.length && !Object.keys(buf).length) plain(); }; } catch { plain(); }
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
    const list = buf[name]; if (!ctx || !list || ctx.state !== 'running') return; const l = ctx.listener; let far = 0;
    if (at) { far = l.positionX ? Math.hypot(at.x - l.positionX.value, at.y - l.positionY.value, at.z - l.positionZ.value) : 0; if (voices > 48 && far > ref * 2) return; if (voices > 72) return; }
    let i = Math.floor(Math.random() * list.length); if (list.length > 1 && i === last[name]) i = (i + 1) % list.length; last[name] = i;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = list[i]; s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * vary); g.gain.value = gain; s.connect(g); let out = g;
    if (at) { if (far > 9) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.2; f.frequency.value = Math.max(1100, 17000 * Math.exp(-(far - 9) / 26)); out = out.connect(f); } const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.25; p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; out = out.connect(p); }
    out.connect(master); voices++; s.onended = () => { voices--; out.disconnect(); }; s.start(far > 9 ? ctx.currentTime + Math.min(0.13, far / 343) : 0);
  },
  listen(p, f) { if (!ctx || ctx.state !== 'running') return; const l = ctx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } },
  get state() { return { ctx: ctx?.state, made, names: Object.fromEntries(Object.entries(buf).map(([k, v]) => [k, v.length])), voices, place }; },
};
