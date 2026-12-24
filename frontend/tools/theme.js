// Menu and lobby theme: an original 16-bar battle march in D minor. It is written as notes below and
// saved as src/assets/theme.mp3 (this file is only the source; the game does not load it).
// To rebuild: run compose() in a browser, save the samples as 32 kHz stereo and encode with ffmpeg.
const SR = 32000, BPM = 104, BEAT = 60 / BPM, BAR = BEAT * 4, BARS = 16, LOOP = BAR * BARS, TAIL = 4;
const hz = n => 440 * 2 ** ((n - 69) / 12);
// one chord per bar: bass note, then the notes above it
const Dm = [38, 62, 65, 69], Bb = [34, 62, 65, 70], F = [41, 60, 65, 69], C = [36, 60, 64, 67], Gm = [31, 62, 67, 70], A = [33, 61, 64, 69];
const CHORDS = [Dm, Dm, Bb, C, Dm, Bb, F, C, Dm, Bb, F, C, Gm, Dm, Bb, A];
// brass tune as [bar, beat, length in beats, note]
const TUNE = [
  [4, 0, 1.5, 62], [4, 1.5, 0.5, 65], [4, 2, 2, 69], [5, 0, 1.5, 70], [5, 1.5, 0.5, 69], [5, 2, 2, 65], [6, 0, 1.5, 69], [6, 1.5, 0.5, 67], [6, 2, 2, 65], [7, 0, 3, 67], [7, 3, 1, 64],
  [8, 0, 1.5, 69], [8, 1.5, 0.5, 72], [8, 2, 2, 74], [9, 0, 1.5, 77], [9, 1.5, 0.5, 74], [9, 2, 2, 70], [10, 0, 1.5, 72], [10, 1.5, 0.5, 74], [10, 2, 2, 69], [11, 0, 2, 67], [11, 2, 2, 72],
  [12, 0, 1.5, 70], [12, 1.5, 0.5, 74], [12, 2, 2, 79], [13, 0, 1.5, 77], [13, 1.5, 0.5, 76], [13, 2, 2, 74], [14, 0, 2, 74], [14, 2, 1, 72], [14, 3, 1, 70], [15, 0, 4, 73],
];

// each bar is rendered on its own, with its ringing tail, because one graph for the whole song is far too slow
async function bar(b) {
  const ctx = new OfflineAudioContext(2, Math.ceil((BAR + TAIL) * SR), SR), now = ctx.createGain(); now.connect(ctx.destination);
  const noise = ctx.createBuffer(1, SR * 2, SR), nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const hall = ctx.createConvolver(), ir = ctx.createBuffer(2, SR * 2.8, SR);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < d.length; i++) { y += 0.35 * (Math.random() * 2 - 1 - y); d[i] = y * Math.exp(-i / SR * 2.3); } }
  hall.buffer = ir; hall.connect(now);
  const bus = (gain, wet, pan = 0) => { const g = ctx.createGain(), w = ctx.createGain(), p = ctx.createStereoPanner(); g.gain.value = gain; w.gain.value = wet; p.pan.value = pan; g.connect(p).connect(now); p.connect(w).connect(hall); return g; };
  const env = (to, t, a, len, r, peak) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, Math.max(t + a, t + len)); g.gain.linearRampToValueAtTime(0, Math.max(t + a, t + len) + r); g.connect(to); return g; };
  const osc = (to, type, f, t, end, cents = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = cents; o.connect(to); o.start(t); o.stop(end); return o; };
  const low = (to, f) => { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = f; l.connect(to); return l; };
  const hiss = (to, type, f, t, a, d, peak) => { const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; l.type = type; l.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); s.connect(l).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + a + d); };

  const cello = bus(0.3, 0.16, -0.25), viola = bus(0.17, 0.2, 0.3), choir = bus(0.12, 0.6), brass = bus(0.27, 0.42, 0.08), horns = bus(0.14, 0.4, -0.2), sub = bus(0.26, 0), drums = bus(0.95, 0.3), snare = bus(0.8, 0.25, 0.12), metal = bus(0.55, 0.4);
  const strings = (to, n, t, len, peak, bright) => { const g = env(to, t, 0.008, len * 0.45, len * 0.4, peak), l = low(g, bright); l.frequency.setValueAtTime(bright, t); l.frequency.exponentialRampToValueAtTime(bright * 0.35, t + len); osc(l, 'sawtooth', hz(n), t, t + len, -7); osc(l, 'sawtooth', hz(n), t, t + len, 8); };
  const horn = (to, n, t, len, peak) => { const g = env(to, t, 0.05, len - 0.08, 0.16, peak), l = low(g, 500), end = t + len + 0.2; l.frequency.setValueAtTime(400, t); l.frequency.linearRampToValueAtTime(2300, t + 0.1); l.frequency.linearRampToValueAtTime(1300, end); for (const c of [-9, 0, 10]) osc(l, 'sawtooth', hz(n), t, end, c); };
  const taiko = (t, v, f = 78) => { const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.75); g.connect(drums); const o = osc(g, 'sine', f, t, t + 0.8); o.frequency.setValueAtTime(f * 2.1, t); o.frequency.exponentialRampToValueAtTime(f * 0.62, t + 0.22); hiss(drums, 'lowpass', 900, t, 0.002, 0.09, v * 0.55); };
  const tap = (t, v) => { hiss(snare, 'highpass', 1500, t, 0.002, 0.11, v); hiss(snare, 'bandpass', 240, t, 0.002, 0.07, v); };

  {
    const [root, ...up] = CHORDS[b], t = 0, full = b >= 8, s = BEAT / 4;
    // galloping strings: root and fifth low, chord tones above
    for (let i = 0; i < 16; i++) { if (i % 4 === 1) continue; const hard = i % 4 === 0; strings(cello, root + 12 + (i === 6 || i === 14 ? 7 : 0), t + i * s, s * 1.6, hard ? 1 : 0.62, hard ? 1500 : 950); if (b >= 2) strings(viola, up[[0, 1, 2, 1][i % 4]], t + i * s, s * 1.4, hard ? 0.9 : 0.55, 2100); }
    { const g = env(sub, t, 0.03, BAR - 0.1, 0.1, 0.8); osc(g, 'sine', hz(root < 34 ? root + 12 : root), t, t + BAR + 0.1); }
    for (const n of up) { const g = env(choir, t, 0.35, BAR - 0.1, 0.5, full ? 0.9 : 0.6), l = low(g, full ? 1500 : 850), e = t + BAR + 0.5; for (const c of [-12, 11]) osc(l, 'sawtooth', hz(n), t, e, c); if (full) osc(l, 'triangle', hz(n + 12), t, e, 4); }
    // war drums, busier as the piece builds
    for (const [at, v] of b < 2 ? [[0, 0.9], [2.5, 0.5]] : full ? [[0, 1], [0.75, 0.55], [1.5, 0.75], [2, 0.95], [2.75, 0.55], [3.25, 0.6], [3.5, 0.8]] : [[0, 1], [1.5, 0.6], [2, 0.8], [3.5, 0.6]]) taiko(t + at * BEAT, v, at % 2 ? 98 : 74);
    if (b >= 4) for (let i = 0; i < 16; i++) { const v = i === 4 || i === 12 ? 1 : [2, 7, 10, 14, 15].includes(i) ? 0.3 : 0; if (v) tap(t + i * s, v); }
    if (b % 4 === 3) { for (let i = 0; i < 16; i++) tap(t + 2 * BEAT + i * s / 2, 0.12 + i * 0.045); hiss(metal, 'highpass', 3500, t + BEAT * 2, BEAT * 2, 0.05, 0.6); }
    if (b % 4 === 0) hiss(metal, 'highpass', 3000, t, 0.004, 2.4, b ? 1 : 0.6);
  }
  for (const [at, len, n] of TUNE.filter(x => x[0] === b).map(x => x.slice(1))) { const t = at * BEAT; horn(brass, n, t, len * BEAT, 0.9); horn(horns, n - 12, t, len * BEAT, 0.9); if (b >= 8) horn(horns, n - 5 - (CHORDS[b].some(c => (c - n + 5) % 12 === 0) ? 0 : 7), t, len * BEAT, 0.4); }

  return ctx.startRendering();
}
export async function compose() {
  const n = Math.round(LOOP * SR), song = [new Float32Array(n), new Float32Array(n)];
  for (let b = 0; b < BARS; b += 4) {
    const part = await Promise.all([b, b + 1, b + 2, b + 3].map(bar));
    // tails ring into the next bar, and the last ones wrap round to the start so the loop has no gap
    part.forEach((raw, k) => { const at = Math.round((b + k) * BAR * SR); for (let c = 0; c < 2; c++) { const d = raw.getChannelData(c); for (let i = 0; i < d.length; i++) song[c][(at + i) % n] += d[i]; } });
  }
  return { song, SR };
}
