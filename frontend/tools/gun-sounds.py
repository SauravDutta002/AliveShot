"""Builds src/assets/guns.mp3 and src/game/gunsounds.js from real recordings.

Source: The Free Firearm Sound Library by Ben Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney, released as CC0 (public domain),
https://opengameart.org/content/the-free-firearm-sound-library ("Prepared SFX Library", 194 MB, not kept in this project).

Each shot mixes a close recording (the sharp crack) with one of the same gun from further away (body and echo), plus the click of the bolt.
Needs Python with numpy and scipy, and ffmpeg.   Usage: python tools/gun-sounds.py "<folder>/Prepared SFX Library"
"""
import json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, resample

SR, HERE = 44100, os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(7)

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(sys.argv[1], path + '.wav'), '-ar', str(SR), '-ac', '2', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, 2).astype(np.float64)

def cut(a, t, length, loud=0.12, back=0.05):
    """One shot, starting 1 ms before it gets loud. loud: which part of the peak counts as the start."""
    i = int((t - back) * SR); s = np.abs(a[i:i + int(0.13 * SR)]).max(1); o = i + int(np.argmax(s > s.max() * loud)) - SR // 1000
    out = np.zeros((int(length * SR), 2)); part = a[o:o + len(out)]; out[:len(part)] = part; return out

def filt(x, kind, hz, order=2): return sosfilt(butter(order, hz, kind, fs=SR, output='sos'), x, axis=0)
def boost(x, lo, hi, gain): return x + filt(x, 'bandpass', [lo, hi], 1) * gain
def pitch(x, k): return resample(x, int(len(x) / k))
def env(n, points): return np.interp(np.arange(n) / SR, [p[0] for p in points], [p[1] for p in points])[:, None]

def bolt(n, at, gain, notes=(2150, 3370, 4710, 6130), gap=0.031):
    """The action slamming back and forward: struck metal is a few notes that do not fit together."""
    t = np.arange(n) / SR; out = np.zeros(n)
    for when, g in ((at, 1.0), (at + gap, 0.75)):
        u = t - when; on = u > 0; k = rng.uniform(0.97, 1.03)
        out[on] += g * sum(np.sin(2 * np.pi * f * k * u[on]) * np.exp(-u[on] * (62 + 22 * i)) / (1 + 0.4 * i) for i, f in enumerate(notes)) * 0.5 + g * rng.normal(size=on.sum()) * np.exp(-u[on] * 170) * 0.35
    return np.stack([out, np.roll(out, 9)], 1) * gain

def finish(x, drive, loud, peak=0.93):
    """Saturates like a loud recording does, then sets how loud the first tenth of a second is."""
    x = x / np.abs(x).max(); x = np.tanh(x * drive); x = filt(x, 'highpass', 38); n = len(x); f = int(0.12 * SR); x[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
    x *= loud / np.sqrt((x[:SR // 10] ** 2).mean()); m = np.abs(x).max(); return x if m <= peak else np.tanh(x / peak * 0.98) * peak

def shot(near, mid, length, drive, loud, body=0.8, k=1.0, echo=0.6, low=0.8, bite=0.35, click=None, muffle=None):
    n = int(length * SR); a = cut(near[0], near[1], length * k + 0.05); b = cut(mid[0], mid[1], length * k + 0.05, 0.45)
    a = filt(a / np.abs(a).max(), 'highpass', 55, 3); b = filt(b / np.abs(b).max(), 'highpass', 45, 2)
    x = a + b * body * env(len(b), [(0, 1), (0.055, 1), (0.085, echo), (0.2, echo), (0.3, 1), (9, 1)])
    if k != 1: x = pitch(x, 1 / k)
    x = x[:n]; x = boost(x, 70, 170, low); x = boost(x, 2200, 5200, bite)
    if muffle: x = filt(x, 'lowpass', muffle, 2) + filt(x, 'highpass', 5000) * 0.05
    x /= np.abs(x).max()
    if click: x = x + bolt(len(x), *click)
    return finish(x, drive, loud)

def blast(near, mid, length, loud):
    """A grenade: a shotgun slowed down until it is huge, with a rumble rolling away under it."""
    n = int(length * SR); a, b = pitch(cut(near[0], near[1], length), 1 / 1.9), pitch(cut(mid[0], mid[1], length, 0.4), 1 / 1.6); x = a[:n] / np.abs(a).max() + b[:n] / np.abs(b).max() * 0.9
    r = filt(rng.normal(size=(n, 2)), 'lowpass', 95, 2); t = np.arange(n)[:, None] / SR; x = x + r / np.abs(r).max() * 0.5 * np.exp(-t * 2.1) * np.minimum(1, t * 60); return finish(boost(filt(x, 'highpass', 42), 250, 1400, 1.1), 3.2, loud, 0.95)

def far(mid, length, loud, k=1.0):
    x = cut(mid[0], mid[1], length * k + 0.05, 0.3); x = filt(x / np.abs(x).max(), 'highpass', 50)
    if k != 1: x = pitch(x, 1 / k)
    return finish(filt(x[:int(length * SR)], 'lowpass', 9000, 1), 1.8, loud, 0.85)

sg, sgb, m4, m4b, ak, akb, kg, kgb, ppq, ppqb, tk, tkb = (load(p) for p in ('Nova/O_21P', 'Nova/O_17P', 'AR-15/D_32P', 'AR-15/D_24P', 'AK-47/C_28P', 'AK-47/C_31P', 'Carl Gustav M45/G_31P', 'Carl Gustav M45/G_20P', 'Walther PPQ/X_39P', 'Walther PPQ/X_31P', 'Tikka/W_29P', 'Tikka/W_24P'))
def starts(a):
    e = np.abs(a).max(1); e = e[:len(e) // 441 * 441].reshape(-1, 441).max(1); out = []
    for i, v in enumerate(e):
        if v > e.max() * 0.4 and (not out or i / 100 - out[-1] > 1.5): out.append(i / 100)
    return out
SG = list(zip(starts(sg)[:2], starts(sgb)[:2]))
OUT = {
    'm416': [shot((m4, a), (m4b, b), 1.05, 2.9, 0.36, body=0.95, k=k, echo=0.42, low=0.9, bite=0.7, click=(0.036, 0.055)) for a, b, k in ((0.7, 0.545, 1), (5.645, 3.91, 1.012), (0.7, 3.91, 0.99), (5.645, 0.545, 1.004))],
    'ar': [shot((ak, a), (akb, b), 1.15, 2.8, 0.38, body=1.0, k=k, echo=0.5, low=1.4, bite=0.2, click=(0.044, 0.05)) for a, b, k in ((0.61, 0.335, 1.04), (3.255, 4.4, 1.05), (6.02, 0.335, 1.03), (9.155, 4.4, 1.045))],
    'uzi': [shot((kg, a), (kgb, b), 0.85, 2.7, 0.31, body=1.0, k=k, echo=0.6, low=2.4, bite=0.1, click=(0.03, 0.035)) for a, b, k in ((0.31, 0.345, 0.97), (3.5, 2.255, 0.96), (6.725, 5.265, 0.98))],
    'smg': [shot((kg, a), (kgb, b), 0.55, 2.4, 0.21, body=0.8, k=1.1, echo=0.4, low=2.6, bite=0, click=(0.026, 0.05), muffle=1300) for a, b in ((0.31, 0.345), (3.5, 2.255), (6.725, 5.265))],
    'pistol': [shot((ppq, a), (ppqb, b), 0.95, 2.9, 0.32, body=1.1, k=k, echo=0.7, low=2.2, bite=0.25, click=(0.034, 0.022)) for a, b, k in ((1.405, 1.085, 1), (6.44, 5.24, 1.01), (10.66, 1.085, 0.99))],
    'sniper': [shot((tk, a), (tkb, b), 2.7, 3.4, 0.45, body=1.25, k=1.13, echo=1.0, low=1.2, bite=0.8) for a, b in ((0.575, 0.75), (5.66, 5.375))],
    'boom': [blast((sg, a), (sgb, b), 2.6, 0.5) for a, b in SG],
    'm416-far': [far((m4b, t), 1.0, 0.24) for t in (0.545, 3.91)], 'ar-far': [far((akb, t), 1.0, 0.24, 1.04) for t in (0.335, 4.4)], 'uzi-far': [far((kgb, t), 0.8, 0.2, 0.97) for t in (0.345, 2.255)], 'pistol-far': [far((ppqb, t), 0.8, 0.2) for t in (1.085, 5.24)], 'sniper-far': [far((tkb, t), 2.3, 0.3, 1.13) for t in (0.75, 5.375)],
}
# everything in one file: a short marker first, so the page can tell how much silence its MP3 decoder adds
gap, tape, index = np.zeros((int(0.1 * SR), 2)), [np.zeros((int(0.1 * SR), 2)), np.full((44, 2), 0.9), np.zeros((int(0.15 * SR), 2))], {}
for name, shots in OUT.items():
    for x in shots: index.setdefault(name, []).append([round(sum(map(len, tape)) / SR, 5), round(len(x) / SR, 3)]); tape += [x, gap]
tape = np.concatenate(tape); mp3 = os.path.join(HERE, '../src/assets/guns.mp3')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '128k', mp3], input=tape.astype('<f4').tobytes(), check=True)
with open(os.path.join(HERE, '../src/game/gunsounds.js'), 'w', newline='\n') as f:
    f.write('// Where each shot is in assets/guns.mp3: [start, length] in seconds. Made by tools/gun-sounds.py from public-domain (CC0) recordings.\nexport const MARK = 0.1;\nexport const SHOTS = ' + json.dumps(index) + ';\n')
print('%.1f s, %d KB' % (len(tape) / SR, os.path.getsize(mp3) // 1024))
if len(sys.argv) > 2: tape.astype('<f4').tofile(sys.argv[2])
