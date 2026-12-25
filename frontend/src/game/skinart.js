// The drawing behind the Koi skin. The lower half of the canvas is the picture; the upper half says where gold (red) and white glaze (green) go.
import * as THREE from 'three';

const TAU = Math.PI * 2, dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Where fish fit on each gun: [middle along the gun, middle height, length, heading, bend, colours]. */
const SPOTS = [
  [[0.045, 0.040, 0.165, 0.04, 0.55, 0], [-0.165, 0.040, 0.125, -0.10, -0.6, 1], [0.127, -0.085, 0.115, -1.42, 0.5, 1], [0.335, 0.052, 0.16, 0.03, -0.5, 0]],
  [[0.055, 0.043, 0.165, 0.03, 0.5, 0], [0.275, 0.042, 0.115, -0.05, -0.5, 1], [0.133, -0.085, 0.10, -1.42, 0.4, 0], [-0.018, -0.034, 0.085, 1.2, 0.4, 1]],
  [[-0.235, 0.005, 0.165, 0.10, 0.5, 1], [0.235, 0.018, 0.18, 0.02, 0.45, 0], [0.395, 0.021, 0.11, 0, -0.4, 1], [-0.07, 0.03, 0.10, 0.1, -0.5, 0], [0.138, -0.045, 0.075, 0.1, 0.4, 1]],
  [[0.062, 0.034, 0.125, 0.02, 0.4, 0], [-0.022, -0.050, 0.095, 1.28, 0.45, 1]],
  [[0.045, 0.040, 0.165, 0.04, 0.55, 0], [-0.165, 0.037, 0.125, -0.10, -0.6, 1], [0.127, -0.085, 0.115, -1.42, 0.5, 1], [0.305, 0.052, 0.15, 0.03, -0.5, 0]],
  [[0.052, 0.046, 0.19, 0.03, 0.45, 0], [-0.003, -0.100, 0.13, -1.5, 0.4, 1], [0.136, 0.0, 0.07, 0, 0.4, 0]],
];
/** One koi swimming along a curved spine. x, y: head in metres; len: length; a: heading; bend: how much the body curves. */
function koi(both, x, y, len, a, bend, cols) {
  const n = 26, spine = [], w = t => len * 0.135 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.10 + t * 0.93)), 0.72) * (1 - t * 0.42); let px = x, py = y, d = a;
  for (let i = 0; i <= n; i++) { const t = i / n; spine.push([px, py, d, w(t)]); d += Math.sin(t * Math.PI * 1.55 - 0.4) * bend / n * 3.4; px -= Math.cos(d) * len * 0.78 / n; py -= Math.sin(d) * len * 0.78 / n; }
  const at = (i, s) => { const [X, Y, D, W] = spine[i]; return [X - Math.sin(D) * W * s, Y + Math.cos(D) * W * s]; }, body = g => { g.beginPath(); g.moveTo(...at(0, 0)); const [hx, hy, hd] = spine[0]; g.lineTo(hx + Math.cos(hd) * len * 0.035, hy + Math.sin(hd) * len * 0.035); for (let i = 0; i <= n; i++) g.lineTo(...at(i, 1)); for (let i = n; i >= 0; i--) g.lineTo(...at(i, -1)); g.closePath(); };
  const fin = (i, side, L, sweep, wide) => { const [X, Y] = at(i, side * 0.8), D = spine[i][2]; both((g, mask) => { const m = 11, tip = k => { const q = D + Math.PI - side * (sweep + (k / m - 0.5) * wide), l = L * (0.72 + 0.28 * Math.sin(k / m * Math.PI)) * (1 + 0.05 * Math.sin(k * 2.6)); return [X + Math.cos(q) * l, Y + Math.sin(q) * l]; }; g.beginPath(); g.moveTo(X, Y); for (let k = 0; k <= m; k++) g.lineTo(...tip(k)); g.closePath(); const f = g.createRadialGradient(X, Y, 0, X, Y, L); f.addColorStop(0, mask ? '#00ff00' : cols[1]); f.addColorStop(1, mask ? '#006000' : cols[2]); g.fillStyle = f; g.globalAlpha = mask ? 1 : 0.92; g.fill(); g.globalAlpha = 1; g.strokeStyle = mask ? '#ff0000' : '#e8b860'; g.lineWidth = len * 0.0045; g.beginPath(); for (let k = 0; k <= m; k += 1) { g.moveTo(X, Y); g.lineTo(...tip(k)); } g.stroke(); }); };
  // tail: two long streaming lobes
  const [tx, ty, td] = spine[n]; for (const s of [-1, 1]) both((g, mask) => { const L = len * 0.36, q = td + Math.PI + s * 0.34, c = (l, o) => [tx + Math.cos(q + o) * L * l, ty + Math.sin(q + o) * L * l]; g.beginPath(); g.moveTo(tx, ty); g.bezierCurveTo(...c(0.4, s * 0.55), ...c(0.8, s * 0.42), ...c(1.12, s * 0.18)); g.bezierCurveTo(...c(0.86, 0), ...c(0.6, -s * 0.18), tx, ty); const f = g.createRadialGradient(tx, ty, 0, tx, ty, L); f.addColorStop(0, mask ? '#00ff00' : cols[1]); f.addColorStop(1, mask ? '#005000' : cols[2]); g.fillStyle = f; g.fill(); g.strokeStyle = mask ? '#ff0000' : '#e8b860'; g.lineWidth = len * 0.0045; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(...c(0.5, s * (0.5 - k * 0.11)), ...c(1.02 - k * 0.05, s * (0.24 - k * 0.075))); g.stroke(); } });
  fin(7, 1, len * 0.22, 0.85, 0.95); fin(7, -1, len * 0.22, 0.85, 0.95); fin(16, 1, len * 0.12, 0.75, 0.8); fin(16, -1, len * 0.12, 0.75, 0.8);
  both((g, mask) => {
    g.save(); body(g); g.fillStyle = mask ? '#00ff00' : cols[1]; g.fill(); g.clip(); const spots = [[2, 0.1, 0.9], [8, -0.25, 1.35], [9, 0.5, 0.8], [15, 0.2, 1.2], [21, -0.1, 0.9]];
    if (!mask) { for (const [i, o, k] of spots) { const [X, Y] = at(i, o), R = len * 0.085 * k; g.fillStyle = cols[0]; g.beginPath(); for (let q = 0; q <= 22; q++) { const an = q / 22 * TAU, l = R * (1 + 0.16 * Math.sin(an * 3 + i) + 0.09 * Math.sin(an * 5 + o * 9)); g.lineTo(X + Math.cos(an) * l * 1.25, Y + Math.sin(an) * l); } g.fill(); } }
    // rows of scales
    g.strokeStyle = mask ? '#c00000' : 'rgba(120, 52, 16, .42)'; g.lineWidth = len * 0.0032; for (let i = 5; i < n; i++) for (let o = -1; o <= 1.01; o += 0.25) { const [X, Y] = at(i, o + (i % 2) * 0.125), D = spine[i][2], R = len * 0.018; g.beginPath(); g.arc(X, Y, R, D + 1.75, D + 4.55); g.stroke(); }
    if (!mask) { for (const s of [-1, 1]) { g.beginPath(); for (let i = 0; i <= n; i++) g.lineTo(...at(i, s * 0.98)); g.strokeStyle = s < 0 ? 'rgba(20, 20, 60, .34)' : 'rgba(255, 255, 255, .55)'; g.lineWidth = len * 0.022; g.stroke(); } }
    g.restore(); body(g); g.strokeStyle = mask ? '#ff0000' : '#f0c26a'; g.lineWidth = len * 0.0085; g.lineJoin = 'round'; g.stroke();
    for (const s of [-1, 1]) { const [X, Y] = at(1, s * 0.62), [, , D] = spine[0]; g.fillStyle = mask ? '#008000' : '#10131c'; g.beginPath(); g.arc(X, Y, len * 0.0125, 0, TAU); g.fill(); if (!mask) { g.fillStyle = '#fff'; g.beginPath(); g.arc(X + len * 0.004, Y + len * 0.004, len * 0.004, 0, TAU); g.fill(); } g.strokeStyle = mask ? '#ff0000' : '#f0c26a'; g.lineWidth = len * 0.006; g.beginPath(); const [mx, my] = [spine[0][0] + Math.cos(D) * len * 0.02, spine[0][1] + Math.sin(D) * len * 0.02]; g.moveTo(mx, my); g.quadraticCurveTo(mx + Math.cos(D + s * 0.7) * len * 0.05, my + Math.sin(D + s * 0.7) * len * 0.05, mx + Math.cos(D + s * 1.5) * len * 0.075, my + Math.sin(D + s * 1.5) * len * 0.075); g.stroke(); }
    // fin along the back
    g.beginPath(); for (let i = 8; i <= 17; i++) { const k = (i - 8) / 9; g.lineTo(...at(i, 0.12 + 0.42 * Math.sin(k * Math.PI))); } for (let i = 17; i >= 8; i--) g.lineTo(...at(i, 0.08)); g.closePath(); g.fillStyle = mask ? '#00a000' : cols[2]; g.fill(); g.lineWidth = len * 0.004; g.stroke();
  });
}
export function koiArt(W, H, box, w) {
  const c = document.createElement('canvas'); c.width = W; c.height = H * 2; const g = c.getContext('2d'), k = W / box.z, X0 = box.x, Y0 = box.y, L = box.z, T = box.w, r = dice(41);
  /** Draws once as colour and once as the gold and glaze map. Metres, y up. */
  const both = f => { for (const mask of [false, true]) { g.save(); g.beginPath(); g.rect(0, mask ? H : 0, W, H); g.clip(); g.translate(0, mask ? H * 2 : H); g.scale(k, -k); g.translate(-X0, -Y0); f(g, mask); g.restore(); } };
  both((g, mask) => { if (mask) { g.fillStyle = '#000'; g.fillRect(X0, Y0, L, T); return; } const q = g.createLinearGradient(0, Y0, 0, Y0 + T); q.addColorStop(0, '#07173f'); q.addColorStop(0.55, '#0f3a86'); q.addColorStop(1, '#1b62b8'); g.fillStyle = q; g.fillRect(X0, Y0, L, T); });
  const R = 0.0135; let row = 0; // waves: fans of rings, each row over the last
  both((g, mask) => { row = 0; for (let y = Y0 + T; y > Y0 - R; y -= R * 0.5, row++) for (let x = X0 - R + (row % 2) * R; x < X0 + L + R; x += R * 2) for (let i = 0; i < 4; i++) { const l = R * (1 - i * 0.25) * 0.985; g.beginPath(); g.arc(x, y, l, 0, TAU); if (mask) { g.fillStyle = '#000'; } else { const t = Math.max(0, Math.min(1, (y - Y0) / T)); g.fillStyle = i % 2 ? `rgb(${12 + 20 * t},${46 + 60 * t},${112 + 84 * t})` : `rgb(${8 + 14 * t},${30 + 48 * t},${86 + 82 * t})`; } g.fill(); g.strokeStyle = mask ? (i ? '#700000' : '#ff0000') : i ? 'rgba(150, 196, 236, .42)' : '#d9a650'; g.lineWidth = i ? 0.00035 : 0.0006; g.stroke(); } });
  const RED = ['#e02a12', '#fffaf2', '#ffd9c4'], GOLD = ['#f28a0a', '#fff6df', '#ffe2a6']; for (const [x, y, l, a, b, c] of SPOTS[w] || SPOTS[4]) koi(both, x + Math.cos(a) * l * 0.36, y + Math.sin(a) * l * 0.36, l, a, b, c ? GOLD : RED);
  for (let i = 0; i < L * T * 900; i++) { const x = X0 + r() * L, y = Y0 + r() * T, s = 0.0026 + r() * 0.0026, a = r() * TAU, whole = r() < 0.4; both((g, mask) => { g.fillStyle = mask ? '#00ff00' : ['#ffd3e0', '#ffb6cc', '#fff1f5'][Math.floor(a * 10) % 3]; for (let k = 0; k < (whole ? 5 : 1); k++) { const q = a + k / 5 * TAU; g.beginPath(); g.ellipse(x + Math.cos(q) * s * 0.75, y + Math.sin(q) * s * 0.75, s * 0.78, s * 0.52, q, 0, TAU); g.fill(); } if (whole) { g.fillStyle = mask ? '#ff0000' : '#f2b740'; g.beginPath(); g.arc(x, y, s * 0.3, 0, TAU); g.fill(); } }); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; // colours are read as drawn; the painter converts them
}
