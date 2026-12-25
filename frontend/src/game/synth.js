// Calculates sound effects in a background thread, so making them never holds up the picture. Gunshots are recordings (see gunsounds.js).
const SR = 44100, TAU = Math.PI * 2, { sin, exp, tanh, min, max, floor, random } = Math;
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, N = () => rnd() * 2 - 1;
const lp = f => { let y = 0; const a = 1 - exp(-TAU * f / SR); return x => (y += a * (x - y)); };
const hp = f => { const l = lp(f); return x => x - l(x); };
/** Lets through a band around f; a higher q rings more. */
const band = (f, q) => { const w = TAU * f / SR, al = sin(w) / (2 * q), a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x => { const y = b * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
const mono = (len, fn) => { const d = new Float32Array(Math.ceil(len * SR)); for (let i = 0; i < d.length; i++) d[i] = fn(i / SR, i); return [d]; };
/** Brings the loudest moment to a set level and fades the last bit, so nothing clicks. */
const level = (chans, peak) => { let m = 0; for (const c of chans) for (const v of c) m = max(m, Math.abs(v)); const k = peak / (m || 1), n = chans[0].length, f = min(n, SR * 0.03); for (const c of chans) for (let i = 0; i < n; i++) c[i] *= k * min(1, (n - i) / f); return chans; };
/** Small metal parts: a click of noise plus a few notes that do not fit together, the way struck steel sounds. */
const metal = (u, hz, g, d) => { let s = 0; for (let i = 0; i < hz.length; i++) s += sin(u * hz[i] * TAU) * exp(-u * d * (1 + i * 0.35)) / (1 + i * 0.4); return s * g; };

/**
 * A gunshot in layers: the sharp crack, the bark of the muzzle, a low thump you feel, the action cycling, then the echo rolling off the surroundings.
 * bark: [frequency, ring, loudness]. taps: echoes as [seconds, loudness].
 */
function shot({ len, crack, bark, barkD, thump, f0, f1, thumpD, drive, tail, dark, tailD, taps, mech = 0, mechAt = 0.05, peak = 0.85 }, s) {
  seed = s; const n = floor(len * SR), out = [new Float32Array(n), new Float32Array(n)], h = hp(2600), low = lp(9500), bs = bark.map(([f, q, g]) => [band(f * (0.96 + rnd() * 0.08), q), g * 4.2]), body = min(n, floor(SR * 0.42)), pitch = 0.97 + rnd() * 0.06, mz = [2150, 3370, 4710, 6130].map(f => f * (0.97 + rnd() * 0.06)); let ph = 0;
  for (let i = 0; i < body; i++) {
    const t = i / SR, w = N(), e = exp(-t * barkD); ph += TAU * pitch * (f1 + (f0 - f1) * exp(-t * 34)) / SR; let x = h(w) * crack * exp(-t * 170) + sin(ph) * thump * exp(-t * thumpD) * min(1, t * 900); for (const [b, g] of bs) x += b(w) * g * e;
    x = low(tanh(x * drive)); const u = t - mechAt; if (mech && u > 0) x += mech * (metal(u, mz, 0.5, 60) + h(w) * exp(-u * 130) * 0.7) + (u > 0.032 ? mech * 0.7 * metal(u - 0.032, mz, 0.5, 75) : 0); x *= min(1, (body - i) / (SR * 0.1)); out[0][i] = out[1][i] = x;
  }
  for (const [c, d] of out.entries()) {
    let a = 0, b = 0; const T = taps.map(([at, g]) => [at * (1 + (c ? 0.09 : -0.05) + rnd() * 0.05), g]);
    for (let i = 0; i < n; i++) { const t = i / SR, k = 1 - exp(-TAU * dark * (0.1 + 0.9 * exp(-t * 3)) / SR); let e = exp(-t * tailD) * min(1, t * 28); for (const [at, g] of T) if (t > at) e += g * exp(-(t - at) * 17) * min(1, (t - at) * 260); a += k * (N() - a); b += k * (a - b); d[i] += b * 5 * tail * e; }
  }
  return level(out, peak);
}
const NEAR = [[0.085, 0.5], [0.15, 0.36], [0.24, 0.26], [0.36, 0.16]], FAR = [[0.13, 0.55], [0.27, 0.5], [0.46, 0.4], [0.74, 0.28], [1.1, 0.16]];
const GUN = {
  ar: { len: 1.35, crack: 1.3, bark: [[480, 1, 1], [1100, 1.2, 1], [2300, 1.4, 0.5]], barkD: 30, thump: 1.15, f0: 165, f1: 50, thumpD: 20, drive: 1.7, tail: 0.3, dark: 2700, tailD: 4.4, taps: NEAR, mech: 0.1, mechAt: 0.045 },
  smg: { len: 0.7, crack: 0.22, bark: [[340, 1.1, 1.1], [820, 1, 0.75], [1500, 1.2, 0.25]], barkD: 34, thump: 0.8, f0: 175, f1: 66, thumpD: 26, drive: 1.3, tail: 0.09, dark: 1500, tailD: 7, taps: [[0.07, 0.4], [0.13, 0.2]], mech: 0.24, mechAt: 0.028, peak: 0.6 }, // silenced: the bolt is half of what you hear
  sniper: { len: 3, crack: 1.7, bark: [[260, 0.9, 1.2], [700, 1, 1.05], [1700, 1.2, 0.7]], barkD: 16, thump: 1.7, f0: 125, f1: 32, thumpD: 9, drive: 2.4, tail: 0.62, dark: 2300, tailD: 1.7, taps: FAR, peak: 0.95 },
  pistol: { len: 1, crack: 1.3, bark: [[720, 1.1, 0.95], [1750, 1.2, 0.9], [3100, 1.4, 0.4]], barkD: 42, thump: 0.8, f0: 215, f1: 74, thumpD: 26, drive: 1.55, tail: 0.24, dark: 2900, tailD: 5.5, taps: NEAR, mech: 0.13, mechAt: 0.036, peak: 0.78 },
  m416: { len: 1.25, crack: 1.45, bark: [[600, 1.1, 0.95], [1380, 1.2, 1], [2700, 1.4, 0.6]], barkD: 35, thump: 0.95, f0: 185, f1: 58, thumpD: 23, drive: 1.65, tail: 0.27, dark: 3000, tailD: 4.8, taps: NEAR, mech: 0.12, mechAt: 0.04 },
  uzi: { len: 0.85, crack: 1, bark: [[640, 1.1, 1], [1500, 1.2, 0.85]], barkD: 44, thump: 0.7, f0: 205, f1: 80, thumpD: 30, drive: 1.45, tail: 0.18, dark: 2400, tailD: 6.5, taps: NEAR.slice(0, 3), mech: 0.3, mechAt: 0.03, peak: 0.72 },
};
/** Handling sounds. list: [time, loudness, notes, how fast they fade, muffled below this frequency] */
const handle = (len, list, peak, s = 3) => { seed = s; const f = list.map(c => [...c, lp(c[4]), hp(500)]); return level(mono(len, t => { let x = 0; for (const [at, g, hz, d, , l, h] of f) if (t >= at) { const u = t - at; x += l(h(N()) * exp(-u * d * 1.7) * g + metal(u, hz, g * 0.55, d)); } return x; }), peak); };
const clicks = (len, list, peak) => { const h = list.map(c => [c, hp(c[2]), lp(c[3])]); return level(mono(len, t => { let s = 0; for (const [[at, g, , , d, ring], a, b] of h) if (t >= at) { const u = t - at; s += b(a(N())) * g * exp(-u * d) + (ring ? sin(u * ring * 6.283) * g * 0.22 * exp(-u * d * 0.6) : 0); } return tanh(s); }), peak); };
const note = (len, f, d, peak, type = 0) => { let p = 0; return level(mono(len, t => { p += (typeof f === 'function' ? f(t) : f) * TAU / SR; return (type ? sin(p) * 0.7 + sin(p * 2.01) * 0.3 : sin(p)) * exp(-t * d) * min(1, t * 400); }), peak); };
const chord = (n, gap, fade, peak) => { const ph = n.map(() => 0); return level(mono(2.4, t => n.reduce((s, f, i) => { const at = i * gap; if (t < at) return s; ph[i] += f * TAU / SR; return s + (sin(ph[i]) + 0.4 * sin(ph[i] * 2) + 0.18 * sin(ph[i] * 3)) * exp(-(t - at) * fade); }, 0)), peak); };
const breath = (len, from, to, s) => { seed = s; let a = 0, b = 0; return level(mono(len, t => { const q = t / len, k = 1 - exp(-TAU * (from + (to - from) * q) / SR); a += k * (N() - a); b += k * (a - b); return (a - b) * sin(q * Math.PI) ** 1.4; }), 0.3); };
/** Background sounds need no high notes, so they are stored at half the detail. */
const half = ([d]) => { const o = new Float32Array(d.length >> 1); for (let i = 0; i < o.length; i++) o[i] = (d[i * 2] + d[i * 2 + 1]) / 2; o.rate = SR / 2; return [o]; };
/** Loops: the end is blended into the start so the join cannot be heard. */
const loop = (len, fade, fn, peak) => { const n = Math.round(len * SR), f = Math.round(fade * SR), src = mono(len + fade, fn)[0], d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = i < f ? src[i] * (i / f) ** 0.5 + src[n + i] * (1 - i / f) ** 0.5 : src[i]; return half(level([d], peak)); };

const STEEL = [1650, 2780, 4120], HEAVY = [980, 1730, 2890, 4300], step = s => { seed = s; const a = lp(480 + rnd() * 160), b = hp(60), c = band(1500 + rnd() * 900, 0.8), d = 32 + rnd() * 10, at = 0.03 + rnd() * 0.014; return level(mono(0.19, t => b(a(N())) * 2 * exp(-t * d) + (t > at ? c(N()) * 0.42 * exp(-(t - at) * 48) : 0) + sin(t * 74 * TAU) * exp(-t * 46) * 0.35), 0.62); };
/** Shots, only calculated if the recordings in assets/guns.mp3 cannot be loaded. */
const SHOTS = [...Object.entries(GUN).map(([k, g]) => [k, [11, 23, 37].slice(0, k === 'sniper' ? 2 : 3).map(s => () => shot(g, s))]), ['boom', [() => shot({ len: 3.4, crack: 1.4, bark: [[120, 0.8, 1.6], [380, 0.8, 1.2], [1100, 0.9, 0.6]], barkD: 7, thump: 2, f0: 95, f1: 24, thumpD: 4.5, drive: 2.2, tail: 0.9, dark: 1500, tailD: 1.5, taps: FAR, peak: 0.98 }, 91)]]];
/** name: list of ways to make it (one is picked each time it plays). */
const LIST = [
  ['step', [5, 6, 7, 8].map(s => () => step(s))],
  ['out', [() => handle(0.3, [[0, 0.7, STEEL, 85, 5200], [0.06, 0.4, [700, 1240], 60, 2600]], 0.6)]], ['in', [() => handle(0.34, [[0, 0.35, [820, 1510], 55, 3000], [0.075, 1.2, HEAVY, 62, 6500]], 0.8)]], ['rack', [() => handle(0.44, [[0, 0.8, STEEL, 58, 6500], [0.06, 0.25, [900, 1600], 40, 3000], [0.16, 1.25, HEAVY, 56, 7500]], 0.8)]], ['dry', [() => handle(0.12, [[0, 0.7, [3100, 4650], 120, 9000]], 0.4)]], ['swap', [() => handle(0.28, [[0, 0.35, [310, 530], 65, 1700], [0.1, 0.55, STEEL, 70, 4200]], 0.45)]],
  ['hit', [() => clicks(0.08, [[0, 0.75, 1500, 7800, 75, 1900]], 0.6)]], ['head', [() => { const a = note(0.34, 2350, 13, 0.42, 1), c = clicks(0.34, [[0, 0.8, 1500, 9000, 60]], 0.45); a[0].forEach((v, i) => { a[0][i] = v + c[0][i]; }); return a; }]], ['kill', [() => { let p = 0; return level(mono(0.5, t => { p += (t < 0.075 ? 620 : 930) * TAU / SR; return (sin(p) + sin(p * 2) * 0.35) * exp(-(t < 0.075 ? t : t - 0.075) * 11) * min(1, t * 300); }), 0.5); }]],
  ['hurt', [() => clicks(0.22, [[0, 1.6, 70, 700, 26], [0, 0.4, 600, 3000, 60]], 0.8)]], ['whiz', [1, 2].map(s => () => { seed = s; const b = band(3400, 1.4), c = band(1900, 1.2); return level(mono(0.2, t => (b(N()) + c(N()) * 0.6) * exp(-(((t - 0.05) * 32) ** 2))), 0.6); })],
  ['bounce', [() => handle(0.16, [[0, 0.8, [2350, 3900], 60, 6000]], 0.5)]], ['ping', [() => note(0.4, 1500, 12, 0.3, 1)]],
  ['land', [() => clicks(0.3, [[0, 1.8, 40, 380, 22], [0.03, 0.5, 300, 1500, 40]], 0.8)]], ['slide', [() => { const l = lp(1500), h = hp(260); return level(mono(0.75, t => h(l(N())) * exp(-t * 3.4) * min(1, t * 40)), 0.5); }]], ['pad', [() => { const l = lp(1400), h = hp(180); let p = 0; return level(mono(0.7, t => { p += (150 + 620 * min(1, t * 2.4)) * TAU / SR; return (h(l(N())) * 1.3 + sin(p) * 0.3) * exp(-t * 4.5) * min(1, t * 60); }), 0.6); }]],
  ['pick', [() => { let p = 0; return level(mono(0.4, t => { p += (520 + floor(t / 0.07) * 180) * TAU / SR; return sin(p) * exp(-t * 7); }), 0.32); }]], ['beep', [() => note(0.16, 760, 15, 0.4)]], ['go', [() => note(0.6, 1140, 6, 0.45, 1)]], ['inhale', [() => breath(0.7, 700, 2600, 4)]], ['exhale', [() => breath(0.8, 2000, 500, 9)]], ['beat', [() => level(mono(0.5, t => sin(t * 52 * TAU) * (exp(-t * 26) + (t > 0.19 ? 0.7 * exp(-(t - 0.19) * 28) : 0)) * min(1, t * 200)), 0.7)]],
  ['win', [() => chord([392, 494, 587, 784], 0.14, 1.7, 0.5)]], ['lose', [() => chord([392, 349, 311, 233], 0.24, 1.8, 0.5)]],
  // what each place sounds like when nobody is shooting
  ['sea', [() => { seed = 77; const a = lp(480), b = lp(140); return loop(9, 1, t => a(N()) * 0.6 * (0.55 + 0.45 * sin(t / 9 * TAU * 2)) + b(N()) * 1.3, 0.5); }]],
  ['wind', [() => { seed = 78; let a = 0, b = 0; return loop(10, 1.2, t => { const k = 1 - exp(-TAU * (260 + 150 * sin(t / 10 * TAU) + 90 * sin(t / 10 * TAU * 3 + 1)) / SR); a += k * (N() - a); b += k * (a - b); return b * (0.6 + 0.3 * sin(t / 10 * TAU * 2 + 2)); }, 0.45); }]],
  ['birds', [() => { seed = 79; const d = new Float32Array(SR * 14); for (let i = 0; i < 15; i++) { const at = rnd() * 12.6, base = 2600 + rnd() * 2400, n = 2 + floor(rnd() * 4), g = 0.25 + rnd() * 0.75, gap = 0.09 + rnd() * 0.07, bend = (rnd() - 0.35) * 1500; for (let k = 0; k < n; k++) { let p = 0; const o = floor((at + k * gap) * SR), m = floor(SR * (0.045 + rnd() * 0.04)); for (let j = 0; j < m && o + j < d.length; j++) { const q = j / m; p += (base + bend * q + sin(q * 40) * 90) * TAU / SR; d[o + j] += sin(p) * sin(q * Math.PI) ** 2 * g; } } } return half(level([d], 0.4)); }]],
  ['city', [() => { seed = 80; const a = lp(190), b = lp(700); return loop(9, 1, t => a(N()) * 1.6 + b(N()) * 0.12 + sin(t * 55 * TAU) * 0.012 + sin(t * 110.2 * TAU) * 0.006, 0.45); }]],
];
export function* sounds(shots) { for (const [name, makers] of shots ? SHOTS : LIST) for (const make of makers) { const c = make(); yield [name, c[0].rate || SR, c]; } }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = e => { for (const s of sounds(e.data === 'shots')) postMessage(s, s[2].map(c => c.buffer)); postMessage(null); };
