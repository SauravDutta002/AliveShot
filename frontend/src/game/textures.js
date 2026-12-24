// All surface textures are painted in code at load time, so there is nothing to download.
import * as THREE from 'three';

let seed = 7;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const rr = (a, b) => a + rand() * (b - a);

function canvas(w, h = w) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}
/** Tileable value noise 0..1. */
function noise(size, cells, octaves = 4) {
  const out = new Float32Array(size * size);
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++, cells *= 2, amp *= 0.5) {
    const g = Float32Array.from({ length: cells * cells }, rand);
    total += amp;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = x / size * cells, fy = y / size * cells, i = fx | 0, j = fy | 0;
      let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const i1 = (i + 1) % cells, j1 = (j + 1) % cells;
      out[y * size + x] += amp * ((g[j * cells + i] * (1 - u) + g[j * cells + i1] * u) * (1 - v) + (g[j1 * cells + i] * (1 - u) + g[j1 * cells + i1] * u) * v);
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Builds albedo + normal + roughness from per-pixel functions of (x, y, index). */
function surface(size, { color, height, rough, strength = 2 }) {
  const hs = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) hs[y * size + x] = height(x, y, y * size + x);
  const [ca, a] = canvas(size), [cn, n] = canvas(size), [cr, r] = canvas(size);
  const ia = a.createImageData(size, size), im = n.createImageData(size, size), ir = r.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, k = i * 4;
    const c = color(x, y, i, hs[i]);
    ia.data[k] = c[0]; ia.data[k + 1] = c[1]; ia.data[k + 2] = c[2]; ia.data[k + 3] = 255;
    const dx = (hs[y * size + (x + size - 1) % size] - hs[y * size + (x + 1) % size]) * strength;
    const dy = (hs[((y + 1) % size) * size + x] - hs[((y + size - 1) % size) * size + x]) * strength;
    const l = Math.hypot(dx, dy, 1);
    im.data[k] = (dx / l * 0.5 + 0.5) * 255; im.data[k + 1] = (dy / l * 0.5 + 0.5) * 255; im.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[k + 3] = 255;
    const q = rough(x, y, i, hs[i]) * 255;
    ir.data[k] = ir.data[k + 1] = ir.data[k + 2] = q; ir.data[k + 3] = 255;
  }
  a.putImageData(ia, 0, 0); n.putImageData(im, 0, 0); r.putImageData(ir, 0, 0);
  return { map: tex(ca), normalMap: tex(cn, false), roughnessMap: tex(cr, false), ctx: a, canvas: ca };
}
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const smooth = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };

export function makeTextures() {
  const S = 512, big = noise(S, 4, 5), fine = noise(S, 32, 4), grit = noise(S, 128, 2);

  // asphalt / concrete yard, 8 m tile with slab joints
  const joint = (x, y) => Math.min(x % 256, 256 - x % 256, y % 256, 256 - y % 256);
  const crack = i => Math.abs(big[i] - 0.5) < 0.003 && fine[i] > 0.52;
  const ground = surface(S, {
    height: (x, y, i) => fine[i] * 0.5 + grit[i] * 0.5 - (joint(x, y) < 2 ? 1.2 : 0) - (crack(i) ? 0.7 : 0),
    color: (x, y, i) => {
      let v = 118 + (big[i] - 0.5) * 70 + (grit[i] - 0.5) * 44;
      if (joint(x, y) < 2) v *= 0.55; else if (crack(i)) v *= 0.7;
      const stain = smooth(0.58, 0.72, big[(i + 77777) % (S * S)]);
      return [v * 1.03 * (1 - stain * 0.35), v * (1 - stain * 0.36), v * 0.94 * (1 - stain * 0.34)];
    },
    rough: (x, y, i) => 0.96 - smooth(0.55, 0.7, big[(i + 77777) % (S * S)]) * 0.45, strength: 1.5,
  });
  const concrete = surface(S, {
    height: (x, y, i) => fine[i] * 0.6 + grit[i] * 0.25 - (y % 256 < 3 || x % 256 < 3 ? 1 : 0) - (Math.hypot(x % 128 - 64, y % 128 - 64) < 5 ? 1.2 : 0),
    color: (x, y, i) => {
      let v = 158 + (big[i] - 0.5) * 60 + (grit[i] - 0.5) * 26;
      if (y % 256 < 3 || x % 256 < 3 || Math.hypot(x % 128 - 64, y % 128 - 64) < 5) v *= 0.68;
      const drip = smooth(0.55, 0.75, big[(x * 3) % S + ((y >> 3) % S) * S]) * 0.25;
      return [v * (1 - drip), v * 0.97 * (1 - drip), v * 0.9 * (1 - drip)];
    },
    rough: () => 0.92, strength: 1.4,
  });
  // corrugated steel; white base, tinted per container by vertex colour. 4 m tile, 16 ribs
  const rib = x => { const u = (x % 32) / 32; return smooth(0.06, 0.2, u) - smooth(0.52, 0.66, u); };
  const rust = i => smooth(0.63, 0.8, big[i] * 0.72 + fine[i] * 0.28);
  const container = surface(S, {
    height: (x, y, i) => rib(x) * 6 + grit[i] * 0.2 - rust(i) * 0.4,
    color: (x, y, i) => {
      const v = 216 + (fine[i] - 0.5) * 46 + rib(x) * 10 - (1 - rib(x)) * 18;
      return mix3([v, v, v], [120, 70, 44], rust(i) * 0.6);
    },
    rough: (x, y, i) => 0.5 + rust(i) * 0.42 + (grit[i] - 0.5) * 0.12, strength: 0.5,
  });
  // painted cladding for the warehouse, narrow ribs, 4 m tile
  const panel = surface(S, {
    height: (x, y, i) => (x % 32 < 5 ? 3 : 0) - (y % 256 < 3 ? 2 : 0) + fine[i] * 0.4,
    color: (x, y, i) => {
      let v = 1 + (big[i] - 0.5) * 0.28 + (grit[i] - 0.5) * 0.1; if (y % 256 < 3) v *= 0.6;
      return mix3([150 * v, 160 * v, 152 * v], [116, 74, 50], smooth(0.64, 0.82, big[(i + 9999) % (S * S)] * 0.8 + fine[i] * 0.2) * 0.6);
    },
    rough: (x, y, i) => 0.62 + (fine[i] - 0.5) * 0.3, strength: 1.1,
  });
  const steel = surface(256, {
    height: (x, y) => grit[(y * 2) * S + x * 2],
    color: (x, y) => { const v = 92 + (fine[(y * 2) * S + x * 2] - 0.5) * 60; return [v * 1.02, v, v * 0.96]; },
    rough: (x, y) => 0.5 + (big[(y * 2) * S + x * 2] - 0.5) * 0.5, strength: 0.7,
  });
  // diamond tread plate
  const tread = (x, y) => { const cx = x % 64, cy = y % 64, a = (cx < 32) === (cy < 32); const u = (cx % 32) - 16, v = (cy % 32) - 16; const p = a ? u + v : u - v, q = a ? u - v : u + v; return Math.abs(p) < 4 && Math.abs(q) < 17 ? 1 : 0; };
  const grate = surface(256, {
    height: (x, y) => tread(x, y) * 3,
    color: (x, y) => { const v = 104 + tread(x, y) * 34 + (fine[(y * 2) * S + x * 2] - 0.5) * 50; return [v, v * 0.97, v * 0.9]; },
    rough: (x, y) => 0.55 - tread(x, y) * 0.15, strength: 0.9,
  });
  // shipping crate, one face per tile
  const frame = (x, y) => Math.min(x, y, 511 - x, 511 - y) < 52;
  const diag = (x, y) => Math.abs(x - y) < 34;
  const plank = (x, y) => (frame(x, y) || diag(x, y) ? 1 : 0);
  const crate = surface(S, {
    height: (x, y, i) => plank(x, y) * 5 - (!plank(x, y) && y % 74 < 4 ? 4 : 0) + big[((y * 7) % S) * S + (x >> 2)] * 0.9,
    color: (x, y, i) => {
      const along = frame(x, y) && Math.min(x, 511 - x) < 52 ? big[((x * 7) % S) * S + (y >> 2)] : big[((y * 7) % S) * S + (x >> 2)];
      let v = 0.72 + along * 0.5 + (grit[i] - 0.5) * 0.14;
      if (!plank(x, y)) v *= y % 74 < 4 ? 0.4 : 0.8;
      const e = Math.min(x, y, 511 - x, 511 - y); if (Math.abs(e - 52) < 4) v *= 0.55;
      if (Math.hypot((x < 256 ? x : 511 - x) - 26, (y < 256 ? y : 511 - y) - 26) < 7) return [70, 66, 62];
      return [178 * v, 134 * v, 84 * v];
    },
    rough: () => 0.85, strength: 0.8,
  });
  const burlap = surface(128, {
    height: (x, y) => ((x >> 1) + (y >> 1)) % 2 + grit[(y * 4) * S + x * 4],
    color: (x, y) => { const v = 0.8 + fine[(y * 4) * S + x * 4] * 0.4; return [156 * v, 136 * v, 98 * v]; },
    rough: () => 0.98, strength: 0.6,
  });

  return { ground, concrete, container, panel, steel, grate, crate, burlap, ...sprites() };
}

function sprites() {
  const out = {};
  const radial = (n, stops) => { const [c, g] = canvas(n), q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); stops.forEach(([o, col]) => q.addColorStop(o, col)); g.fillStyle = q; g.fillRect(0, 0, n, n); return tex(c); };
  out.glow = radial(64, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]);
  { // smoke puff
    const n = 128, [c, g] = canvas(n), ns = noise(n, 4, 4), im = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, d = Math.hypot(x - 64, y - 64) / 64, a = smooth(1, 0.15, d) * smooth(0.25, 0.75, ns[i] + (1 - d) * 0.25);
      im.data.set([255, 255, 255, a * 255], i * 4);
    }
    g.putImageData(im, 0, 0); out.smoke = tex(c);
  }
  { // muzzle star
    const n = 256, [c, g] = canvas(n);
    g.translate(128, 128); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 11; i++) {
      g.save(); g.rotate(i / 11 * Math.PI * 2 + rr(-0.2, 0.2));
      const L = rr(55, 124), q = g.createLinearGradient(0, 0, L, 0);
      q.addColorStop(0, 'rgba(255,236,190,.95)'); q.addColorStop(0.4, 'rgba(255,170,70,.6)'); q.addColorStop(1, 'rgba(255,90,20,0)');
      g.fillStyle = q; g.beginPath(); g.moveTo(0, -9); g.quadraticCurveTo(L * 0.5, -rr(6, 14), L, 0); g.quadraticCurveTo(L * 0.5, rr(6, 14), 0, 9); g.fill(); g.restore();
    }
    const q = g.createRadialGradient(0, 0, 0, 0, 0, 50); q.addColorStop(0, 'rgba(255,255,240,1)'); q.addColorStop(1, 'rgba(255,170,60,0)');
    g.fillStyle = q; g.fillRect(-60, -60, 120, 120); out.flash = tex(c);
  }
  { // bullet hole
    const [c, g] = canvas(64);
    let q = g.createRadialGradient(32, 32, 2, 32, 32, 28); q.addColorStop(0, 'rgba(20,18,16,.9)'); q.addColorStop(0.35, 'rgba(40,36,32,.55)'); q.addColorStop(1, 'rgba(60,54,48,0)');
    g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#080706'; g.beginPath(); g.arc(32, 32, 6.5, 0, 7); g.fill();
    g.strokeStyle = 'rgba(190,180,165,.5)'; g.lineWidth = 1.6; g.beginPath(); g.arc(32, 32, 8.5, 0.4, 3.4); g.stroke(); out.hole = tex(c);
  }
  return out;
}

/** Stencil lettering painted on container sides. */
export function decalAtlas() {
  const [c, g] = canvas(1024, 1024);
  g.fillStyle = '#fff'; g.textBaseline = 'middle';
  const rows = [['ALIVE LINE', 900], ['KESTREL', 900], ['NORDHAVN', 800], ['PACIFIC 9', 900], ['OCTANT', 900], ['HALCYON SEA', 800]];
  rows.forEach(([s, w], i) => { g.font = `${w} 118px "Saira Condensed", Impact, sans-serif`; g.textAlign = 'center'; g.fillText(s, 512, i * 170 + 85, 980); });
  g.globalCompositeOperation = 'destination-out'; // wear
  for (let i = 0; i < 1500; i++) { g.globalAlpha = rr(0.2, 0.9); g.beginPath(); g.arc(rr(0, 1024), rr(0, 1024), rr(0.5, 4), 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.rows = rows.length;
  return t;
}
