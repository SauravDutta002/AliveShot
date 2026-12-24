// Every sound is synthesised into buffers at start-up; no audio files.
let ctx, master, verb, buf = {}, vol = 0.7;
let SR = 44100; // replaced by the sound card's own rate
/** Renders fn(t, i) into a mono buffer. */
function render(len, fn) { const b = ctx.createBuffer(1, len * SR, SR), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fn(i / SR, i); return b; }
const N = () => Math.random() * 2 - 1;
const lp = f => { let y = 0; const a = 1 - Math.exp(-2 * Math.PI * f / SR); return x => (y += a * (x - y)); };
const hp = f => { const l = lp(f); return x => x - l(x); };
const clip = x => Math.tanh(x);
function shot({ len = 0.9, crack, body, bodyF, thump, f0, f1, tail, tailF, tailD, drive }) {
  const h = hp(2400), l = lp(bodyF), l2 = lp(bodyF * 1.6), t1 = lp(tailF); let ph = 0;
  return render(len, t => { const f = f1 + (f0 - f1) * Math.exp(-t * 38); ph += 2 * Math.PI * f / SR; return clip(drive * (h(N()) * crack * Math.exp(-t * 120) + l2(l(N())) * body * 3 * Math.exp(-t * 26) + Math.sin(ph) * thump * Math.exp(-t * 20) + t1(N()) * tail * 2.2 * Math.exp(-t * tailD) * Math.min(1, t * 60))) * 0.8 * Math.min(1, (len - t) * 12); });
}
const clicks = (len, list) => { const h = list.map(c => [c, hp(c[2]), lp(c[3])]); return render(len, t => { let s = 0; for (const [[at, g, , , d, ring], a, b] of h) if (t >= at) { const u = t - at; s += b(a(N())) * g * Math.exp(-u * d) + (ring ? Math.sin(u * ring * 6.283) * g * 0.22 * Math.exp(-u * d * 0.6) : 0); } return clip(s); }); };
const tone = (len, f, d, g = 0.5, type = 0) => { let p = 0; return render(len, t => { const q = typeof f === 'function' ? f(t) : f; p += q * 6.283 / SR; const s = type ? Math.sin(p) * 0.7 + Math.sin(p * 2.01) * 0.3 : Math.sin(p); return s * g * Math.exp(-t * d) * Math.min(1, t * 400); }); };

export const audio = {
  init() { try { this.setup(); } catch (e) { console.warn('Sound is off:', e.message); buf = {}; } },
  setup() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); SR = ctx.sampleRate;
    master = ctx.createGain(); master.gain.value = vol; const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.14; master.connect(comp).connect(ctx.destination);
    // outdoor slap-back made from decaying noise
    verb = ctx.createConvolver(); const ir = ctx.createBuffer(2, SR * 1.5, SR); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c), l = lp(1800); for (let i = 0; i < d.length; i++) { const t = i / SR; d[i] = l(N()) * Math.exp(-t * 4.2) * (t < 0.05 ? t * 6 : 1) * (1 + 1.6 * Math.exp(-Math.pow((t - 0.16 - c * 0.03) * 40, 2))); } } verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = 0.85; verb.connect(vg).connect(master);
    buf = {
      ar: shot({ crack: 1.1, body: 1.1, bodyF: 1500, thump: 0.95, f0: 190, f1: 52, tail: 0.3, tailF: 900, tailD: 7, drive: 1.5 }),
      smg: shot({ len: 0.5, crack: 0.45, body: 1.15, bodyF: 1050, thump: 0.6, f0: 230, f1: 80, tail: 0.14, tailF: 700, tailD: 11, drive: 1.25 }),
      sniper: shot({ len: 1.9, crack: 1.6, body: 1.5, bodyF: 1300, thump: 1.5, f0: 150, f1: 34, tail: 0.75, tailF: 620, tailD: 2.6, drive: 2.1 }),
      pistol: shot({ len: 0.7, crack: 1.2, body: 0.9, bodyF: 2100, thump: 0.7, f0: 240, f1: 70, tail: 0.22, tailF: 1200, tailD: 9, drive: 1.35 }),
      m416: shot({ crack: 1.25, body: 1.0, bodyF: 1750, thump: 0.85, f0: 215, f1: 60, tail: 0.26, tailF: 1050, tailD: 8, drive: 1.45 }),
      uzi: shot({ len: 0.45, crack: 0.85, body: 1.0, bodyF: 1500, thump: 0.6, f0: 260, f1: 90, tail: 0.14, tailF: 950, tailD: 13, drive: 1.25 }),
      boom: (() => { const l = lp(420), l2 = lp(1600); let p = 0; return render(2.6, t => { p += (28 + 90 * Math.exp(-t * 9)) * 6.283 / SR; return clip(2.4 * (l(N()) * 3 * Math.exp(-t * 2.6) + l2(N()) * 1.6 * Math.exp(-t * 9) + Math.sin(p) * 1.2 * Math.exp(-t * 3.5))) * 0.95 * Math.min(1, (2.6 - t) * 4); }); })(),
      out: clicks(0.25, [[0, 0.9, 900, 5200, 70, 1700], [0.07, 0.5, 500, 2600, 45]]), in: clicks(0.28, [[0, 0.5, 700, 3000, 50], [0.06, 1.3, 600, 5200, 55, 1250]]), rack: clicks(0.36, [[0, 0.9, 1000, 6000, 42, 2100], [0.13, 1.35, 700, 6500, 48, 1500]]), dry: clicks(0.1, [[0, 0.7, 1800, 7000, 110, 3100]]), swap: clicks(0.25, [[0, 0.35, 300, 1700, 28], [0.09, 0.55, 700, 3800, 60]]),
      step: clicks(0.16, [[0, 1.1, 60, 520, 38], [0.035, 0.35, 400, 2100, 55]]), land: clicks(0.3, [[0, 1.8, 40, 380, 22], [0.03, 0.5, 300, 1500, 40]]), slide: (() => { const l = lp(1500), h = hp(260); return render(0.75, t => h(l(N())) * 1.1 * Math.exp(-t * 3.4) * Math.min(1, t * 40) * Math.min(1, (0.75 - t) * 10)); })(),
      pad: (() => { const l = lp(1400), h = hp(180); let p = 0; return render(0.7, t => { p += (150 + 620 * Math.min(1, t * 2.4)) * 6.283 / SR; return (h(l(N())) * 1.3 + Math.sin(p) * 0.3) * Math.exp(-t * 4.5) * Math.min(1, t * 60) * Math.min(1, (0.7 - t) * 10); }); })(),
      hit: clicks(0.08, [[0, 0.75, 1500, 7800, 75, 1900]]), head: (() => { const a = tone(0.32, 2350, 14, 0.42, 1), c = clicks(0.32, [[0, 0.8, 1500, 9000, 60]]), x = a.getChannelData(0), y = c.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] += y[i] * 0.6; return a; })(),
      kill: (() => { let p = 0; return render(0.5, t => { const f = t < 0.075 ? 620 : 930; p += f * 6.283 / SR; return (Math.sin(p) + Math.sin(p * 2) * 0.35) * 0.4 * Math.exp(-(t < 0.075 ? t : t - 0.075) * 11) * Math.min(1, t * 300); }); })(),
      hurt: clicks(0.22, [[0, 1.6, 70, 700, 26], [0, 0.4, 600, 3000, 60]]), whiz: (() => { const b = hp(1500), l = lp(5000); return render(0.18, t => l(b(N())) * 0.8 * Math.exp(-Math.pow((t - 0.05) * 34, 2))); })(), ping: tone(0.4, 1500, 12, 0.3, 1), bounce: clicks(0.12, [[0, 0.8, 900, 4500, 60, 2600]]),
      pick: (() => { let p = 0; return render(0.4, t => { p += (520 + Math.floor(t / 0.07) * 180) * 6.283 / SR; return Math.sin(p) * 0.32 * Math.exp(-t * 7); }); })(), beep: tone(0.16, 760, 15, 0.45), go: tone(0.6, 1140, 6, 0.5, 1),
      win: (() => { const n = [392, 494, 587, 784]; const ph = [0, 0, 0, 0]; return render(2.4, t => n.reduce((s, f, i) => { const at = i * 0.14; if (t < at) return s; ph[i] += f * 6.283 / SR; return s + (Math.sin(ph[i]) + 0.4 * Math.sin(ph[i] * 2) + 0.2 * Math.sin(ph[i] * 3)) * 0.17 * Math.exp(-(t - at) * 1.7); }, 0)); })(),
      lose: (() => { const n = [392, 349, 311, 233]; const ph = [0, 0, 0, 0]; return render(2.4, t => n.reduce((s, f, i) => { const at = i * 0.24; if (t < at) return s; ph[i] += f * 6.283 / SR; return s + (Math.sin(ph[i]) + 0.4 * Math.sin(ph[i] * 2)) * 0.17 * Math.exp(-(t - at) * 1.8); }, 0)); })(),
    };
    const sea = (() => { const a = lp(420), b = lp(140); return render(8, t => (a(N()) * 0.6 * (0.55 + 0.45 * Math.sin(t / 8 * 6.283 * 2)) + b(N()) * 1.3) * Math.min(1, t * 2, (8 - t) * 2)); })(); const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = sea; s.loop = true; g.gain.value = 0.1; s.connect(g).connect(master); s.start();
  },
  volume(v) { vol = v; if (master) master.gain.value = v; },
  play(name, { gain = 1, rate = 1, echo = 0, at = null, ref = 6, vary = 0.04 } = {}) {
    if (!ctx || !buf[name] || ctx.state !== 'running') return;
    const s = ctx.createBufferSource(); s.buffer = buf[name]; s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * vary); const g = ctx.createGain(); g.gain.value = gain; s.connect(g); let out = g;
    if (at) { const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.25; p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; g.connect(p); out = p; }
    out.connect(master); if (echo) { const e = ctx.createGain(); e.gain.value = echo; out.connect(e).connect(verb); } s.start();
  },
  listen(p, f) { if (!ctx) return; const l = ctx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } },
};
